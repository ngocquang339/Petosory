package com.petplatform.feature.payment.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "payment_transactions")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentTransaction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String orderId;

    @Column(nullable = false)
    private Double amount;

    @Column(nullable = false)
    @Builder.Default
    private String method = "CK"; // CK | COD

    @Column(nullable = false)
    @Builder.Default
    private String status = "PENDING"; // PENDING | COMPLETED | EXPIRED | CANCELLED | REFUNDED

    private String sepayTransactionId;
    private String sepayReference;

    @Column(columnDefinition = "TEXT")
    private String qrImageUrl;

    @Column(columnDefinition = "TEXT")
    private String providerResponse;

    private LocalDateTime createdAt;
    private LocalDateTime completedAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
