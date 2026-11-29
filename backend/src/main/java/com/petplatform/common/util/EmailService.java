package com.petplatform.common.util;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class EmailService {

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.host:}")
    private String mailHost;

    @Value("${spring.mail.username:noreply@petosory.vn}")
    private String fromEmail;

    public void sendOtpEmail(String toEmail, String otp, String purpose) {
        String subject = "REGISTER".equals(purpose)
                ? "[Petosory] Mã xác thực tài khoản của bạn"
                : "[Petosory] Mã OTP đặt lại mật khẩu";
        String body = String.format(
                "Xin chào,\n\nMã OTP của bạn là: %s\nMã có hiệu lực trong 10 phút.\n\nTrân trọng,\nĐội ngũ Petosory",
                otp
        );

        if (mailSender == null || mailHost == null || mailHost.isBlank()) {
            log.info("[DEV EMAIL] To: {} | Subject: {} | OTP: {}", toEmail, subject, otp);
            return;
        }

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromEmail);
            message.setTo(toEmail);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
        } catch (Exception ex) {
            log.error("Failed to send OTP email to {}: {}", toEmail, ex.getMessage());
        }
    }
}
