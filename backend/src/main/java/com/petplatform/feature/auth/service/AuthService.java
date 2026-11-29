package com.petplatform.feature.auth.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.common.security.JwtService;
import com.petplatform.common.util.EmailService;
import com.petplatform.feature.auth.dto.AuthDtos.*;
import com.petplatform.feature.auth.entity.EmailOtpToken;
import com.petplatform.feature.auth.entity.UserSession;
import com.petplatform.feature.auth.repository.EmailOtpTokenRepository;
import com.petplatform.feature.auth.repository.UserSessionRepository;
import com.petplatform.feature.user.entity.Role;
import com.petplatform.feature.user.entity.User;
import com.petplatform.feature.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final UserSessionRepository sessionRepository;
    private final EmailOtpTokenRepository otpRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;

    private final SecureRandom secureRandom = new SecureRandom();
    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${jwt.expiration:900000}")
    private long jwtExpirationMs;

    @Value("${jwt.refresh-expiration:604800000}")
    private long refreshExpirationMs;

    @Value("${app.auth.max-failed-attempts:5}")
    private int maxFailedAttempts;

    @Value("${app.auth.lock-minutes:15}")
    private int lockMinutes;

    @Value("${app.auth.otp-expiry-minutes:10}")
    private int otpExpiryMinutes;

    @Value("${app.auth.otp-resend-cooldown-seconds:60}")
    private int otpResendCooldownSeconds;

    @Value("${app.google.client-id:}")
    private String googleClientId;

    @Transactional
    public MessageResponse register(RegisterRequest req) {
        String normalizedEmail = req.email().trim().toLowerCase();
        User existing = userRepository.findByEmail(normalizedEmail).orElse(null);

        if (existing != null && Boolean.TRUE.equals(existing.getEmailVerified())) {
            throw ApiException.badRequest("Email đã được đăng ký");
        }

        User user = existing != null ? existing : User.builder()
                .id("usr-" + UUID.randomUUID().toString().substring(0, 8))
                .email(normalizedEmail)
                .role(Role.CUSTOMER)
                .build();

        user.setFullName(req.fullName().trim());
        user.setPhone(req.phone() != null ? req.phone().trim() : null);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setEmailVerified(false);
        user.setAuthProvider("LOCAL");
        user.setStatus("ACTIVE");
        userRepository.save(user);

        issueOtp(normalizedEmail, "REGISTER");
        return new MessageResponse("Đăng ký thành công. Vui lòng nhập mã OTP đã gửi về email.", true);
    }

    @Transactional
    public AuthResponse verifyEmail(VerifyOtpRequest req) {
        String email = req.email().trim().toLowerCase();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy tài khoản"));

        verifyOtpInternal(email, "REGISTER", req.otp().trim());

        user.setEmailVerified(true);
        userRepository.save(user);
        return issueAuthTokens(user);
    }

    @Transactional
    public MessageResponse resendOtp(ResendOtpRequest req) {
        String email = req.email().trim().toLowerCase();
        String purpose = (req.purpose() != null && !req.purpose().isBlank())
                ? req.purpose().trim().toUpperCase()
                : "REGISTER";

        userRepository.findByEmail(email)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy tài khoản"));

        otpRepository.findTopByEmailAndPurposeAndUsedFalseOrderByCreatedAtDesc(email, purpose)
                .ifPresent(latest -> {
                    if (latest.getCreatedAt().plusSeconds(otpResendCooldownSeconds).isAfter(LocalDateTime.now())) {
                        throw ApiException.tooManyRequests("Vui lòng đợi " + otpResendCooldownSeconds + " giây trước khi gửi lại OTP");
                    }
                });

        issueOtp(email, purpose);
        return new MessageResponse("Mã OTP mới đã được gửi về email của bạn.", false);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse login(LoginRequest req) {
        String email = req.email().trim().toLowerCase();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> ApiException.unauthorized("Email hoặc mật khẩu không đúng"));

        if ("SUSPENDED".equalsIgnoreCase(user.getStatus())) {
            throw ApiException.forbidden("Tài khoản đã bị tạm khóa bởi quản trị viên");
        }

        LocalDateTime now = LocalDateTime.now();
        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(now)) {
            throw ApiException.tooManyRequests("Tài khoản tạm khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau " + lockMinutes + " phút.");
        }

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            int fails = (user.getFailedLoginCount() == null ? 0 : user.getFailedLoginCount()) + 1;
            user.setFailedLoginCount(fails);
            if (fails >= maxFailedAttempts) {
                user.setLockedUntil(now.plusMinutes(lockMinutes));
                user.setFailedLoginCount(0);
            }
            userRepository.save(user);
            throw ApiException.unauthorized("Email hoặc mật khẩu không đúng");
        }

        user.setFailedLoginCount(0);
        user.setLockedUntil(null);
        userRepository.save(user);

        if (!Boolean.TRUE.equals(user.getEmailVerified())) {
            issueOtp(email, "REGISTER");
            throw ApiException.forbidden("Tài khoản chưa xác thực email. Mã OTP mới đã được gửi.");
        }

        return issueAuthTokens(user);
    }

    @Transactional
    @SuppressWarnings("unchecked")
    public AuthResponse googleLogin(GoogleLoginRequest req) {
        Map<String, Object> profile;
        if (req.idToken() != null && !req.idToken().isBlank()) {
            ResponseEntity<Map> res = restTemplate.getForEntity(
                    "https://oauth2.googleapis.com/tokeninfo?id_token={token}",
                    Map.class,
                    req.idToken().trim()
            );
            profile = res.getBody();
            if (profile != null && googleClientId != null && !googleClientId.isBlank()) {
                Object aud = profile.get("aud");
                if (aud == null || !googleClientId.equals(aud.toString())) {
                    throw ApiException.unauthorized("Google Client ID không khớp");
                }
            }
        } else if (req.accessToken() != null && !req.accessToken().isBlank()) {
            HttpHeaders headers = new HttpHeaders();
            headers.setBearerAuth(req.accessToken().trim());
            ResponseEntity<Map> res = restTemplate.exchange(
                    "https://www.googleapis.com/oauth2/v3/userinfo",
                    HttpMethod.GET,
                    new HttpEntity<>(headers),
                    Map.class
            );
            profile = res.getBody();
        } else {
            throw ApiException.badRequest("Thiếu Google idToken hoặc accessToken");
        }

        if (profile == null || profile.get("email") == null) {
            throw ApiException.unauthorized("Không thể xác thực tài khoản Google");
        }

        String email = profile.get("email").toString().trim().toLowerCase();
        String googleId = profile.get("sub") != null ? profile.get("sub").toString() : null;
        String name = profile.get("name") != null ? profile.get("name").toString() : email.split("@")[0];
        String picture = profile.get("picture") != null ? profile.get("picture").toString() : null;

        User user = userRepository.findByEmail(email).orElseGet(() -> User.builder()
                .id("usr-" + UUID.randomUUID().toString().substring(0, 8))
                .email(email)
                .fullName(name)
                .passwordHash(passwordEncoder.encode(UUID.randomUUID().toString()))
                .role(Role.CUSTOMER)
                .status("ACTIVE")
                .build());

        if ("SUSPENDED".equalsIgnoreCase(user.getStatus())) {
            throw ApiException.forbidden("Tài khoản đã bị tạm khóa");
        }

        user.setEmailVerified(true);
        user.setGoogleId(googleId);
        if (user.getAvatarUrl() == null || user.getAvatarUrl().isBlank()) {
            user.setAvatarUrl(picture);
        }
        if (user.getAuthProvider() == null) {
            user.setAuthProvider("GOOGLE");
        }
        userRepository.save(user);

        return issueAuthTokens(user);
    }

    @Transactional
    public AuthResponse refreshToken(RefreshTokenRequest req) {
        String hash = sha256(req.refreshToken().trim());
        UserSession session = sessionRepository.findByTokenHash(hash)
                .orElseThrow(() -> ApiException.unauthorized("Refresh token không hợp lệ"));

        if (Boolean.TRUE.equals(session.getRevoked()) || session.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw ApiException.unauthorized("Phiên đăng nhập đã hết hạn");
        }

        User user = userRepository.findById(session.getUserId())
                .orElseThrow(() -> ApiException.unauthorized("Người dùng không tồn tại"));

        session.setRevoked(true);
        sessionRepository.save(session);

        return issueAuthTokens(user);
    }

    @Transactional
    public void logout(String refreshToken, String userId) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            sessionRepository.findByTokenHash(sha256(refreshToken.trim()))
                    .ifPresent(s -> {
                        s.setRevoked(true);
                        sessionRepository.save(s);
                    });
        } else if (userId != null) {
            sessionRepository.findByUserIdAndRevokedFalse(userId)
                    .forEach(s -> {
                        s.setRevoked(true);
                        sessionRepository.save(s);
                    });
        }
    }

    @Transactional
    public MessageResponse forgotPassword(ForgotPasswordRequest req) {
        String email = req.email().trim().toLowerCase();
        userRepository.findByEmail(email)
                .orElseThrow(() -> ApiException.notFound("Email chưa được đăng ký"));

        issueOtp(email, "RESET_PASSWORD");
        return new MessageResponse("Mã OTP đặt lại mật khẩu đã được gửi về email.", false);
    }

    @Transactional
    public MessageResponse resetPassword(ResetPasswordRequest req) {
        String email = req.email().trim().toLowerCase();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> ApiException.notFound("Email không tồn tại"));

        verifyOtpInternal(email, "RESET_PASSWORD", req.otp().trim());

        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        user.setFailedLoginCount(0);
        user.setLockedUntil(null);
        userRepository.save(user);

        sessionRepository.findByUserIdAndRevokedFalse(user.getId())
                .forEach(s -> {
                    s.setRevoked(true);
                    sessionRepository.save(s);
                });

        return new MessageResponse("Đặt lại mật khẩu thành công. Bạn có thể đăng nhập ngay.", false);
    }

    @Transactional
    public MessageResponse changePassword(String userId, ChangePasswordRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("Người dùng không tồn tại"));

        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Mật khẩu hiện tại không đúng");
        }

        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);
        return new MessageResponse("Đổi mật khẩu thành công.", false);
    }

    public UserSummary getCurrentUser(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("Người dùng không tồn tại"));
        return UserSummary.from(user);
    }

    private void issueOtp(String email, String purpose) {
        String otp = String.format("%06d", secureRandom.nextInt(1_000_000));
        EmailOtpToken token = EmailOtpToken.builder()
                .email(email)
                .otpHash(passwordEncoder.encode(otp))
                .purpose(purpose)
                .expiresAt(LocalDateTime.now().plusMinutes(otpExpiryMinutes))
                .used(false)
                .attempts(0)
                .build();
        otpRepository.save(token);
        emailService.sendOtpEmail(email, otp, purpose);
    }

    private void verifyOtpInternal(String email, String purpose, String rawOtp) {
        EmailOtpToken token = otpRepository
                .findTopByEmailAndPurposeAndUsedFalseOrderByCreatedAtDesc(email, purpose)
                .orElseThrow(() -> ApiException.badRequest("Không tìm thấy mã OTP hợp lệ"));

        if (token.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw ApiException.badRequest("Mã OTP đã hết hạn");
        }

        if (token.getAttempts() >= 5) {
            token.setUsed(true);
            otpRepository.save(token);
            throw ApiException.tooManyRequests("Nhập sai OTP quá nhiều lần. Vui lòng yêu cầu mã mới.");
        }

        if (!passwordEncoder.matches(rawOtp, token.getOtpHash())) {
            token.setAttempts(token.getAttempts() + 1);
            otpRepository.save(token);
            throw ApiException.badRequest("Mã OTP không chính xác");
        }

        token.setUsed(true);
        otpRepository.save(token);
    }

    private AuthResponse issueAuthTokens(User user) {
        String accessToken = jwtService.generateAccessToken(user);
        String rawRefreshToken = UUID.randomUUID() + "-" + UUID.randomUUID();

        UserSession session = UserSession.builder()
                .id("ses-" + UUID.randomUUID().toString().substring(0, 8))
                .userId(user.getId())
                .tokenHash(sha256(rawRefreshToken))
                .expiresAt(LocalDateTime.now().plusSeconds(refreshExpirationMs / 1000))
                .revoked(false)
                .build();
        sessionRepository.save(session);

        return new AuthResponse(
                accessToken,
                rawRefreshToken,
                "Bearer",
                jwtExpirationMs,
                UserSummary.from(user)
        );
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
