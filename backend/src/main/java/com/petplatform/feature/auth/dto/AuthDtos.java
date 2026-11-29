package com.petplatform.feature.auth.dto;

import com.petplatform.feature.user.entity.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank(message = "Họ tên không được để trống") String fullName,
            @NotBlank(message = "Email không được để trống") @Email(message = "Email không hợp lệ") String email,
            @NotBlank(message = "Mật khẩu không được để trống") @Size(min = 6, message = "Mật khẩu tối thiểu 6 ký tự") String password,
            String phone
    ) {}

    public record VerifyOtpRequest(
            @NotBlank(message = "Email không được để trống") @Email String email,
            @NotBlank(message = "Mã OTP không được để trống") String otp
    ) {}

    public record ResendOtpRequest(
            @NotBlank(message = "Email không được để trống") @Email String email,
            String purpose
    ) {}

    public record LoginRequest(
            @NotBlank(message = "Email không được để trống") @Email String email,
            @NotBlank(message = "Mật khẩu không được để trống") String password
    ) {}

    public record RefreshTokenRequest(
            @NotBlank(message = "Refresh token không được để trống") String refreshToken
    ) {}

    public record GoogleLoginRequest(
            String idToken,
            String accessToken
    ) {}

    public record ForgotPasswordRequest(
            @NotBlank(message = "Email không được để trống") @Email String email
    ) {}

    public record ResetPasswordRequest(
            @NotBlank(message = "Email không được để trống") @Email String email,
            @NotBlank(message = "Mã OTP không được để trống") String otp,
            @NotBlank(message = "Mật khẩu mới không được để trống") @Size(min = 6, message = "Mật khẩu tối thiểu 6 ký tự") String newPassword
    ) {}

    public record ChangePasswordRequest(
            @NotBlank(message = "Mật khẩu hiện tại không được để trống") String currentPassword,
            @NotBlank(message = "Mật khẩu mới không được để trống") @Size(min = 6, message = "Mật khẩu tối thiểu 6 ký tự") String newPassword
    ) {}

    public record UserSummary(
            String id,
            String fullName,
            String email,
            String phone,
            String role,
            String address,
            String avatarUrl,
            Boolean emailVerified,
            String authProvider
    ) {
        public static UserSummary from(User u) {
            return new UserSummary(
                    u.getId(),
                    u.getFullName(),
                    u.getEmail(),
                    u.getPhone(),
                    u.getRole() != null ? u.getRole().name() : "CUSTOMER",
                    u.getAddress(),
                    u.getAvatarUrl(),
                    u.getEmailVerified(),
                    u.getAuthProvider()
            );
        }
    }

    public record AuthResponse(
            String accessToken,
            String refreshToken,
            String tokenType,
            long expiresInMs,
            UserSummary user
    ) {}

    public record MessageResponse(
            String message,
            boolean requiresVerification
    ) {}
}
