package com.petplatform.feature.delivery.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "deliveries")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Delivery {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String orderId;

    @Column(nullable = false)
    private String shipperId;

    private String shipperName;
    private String shipperPhone;

    @Column(nullable = false)
    @Builder.Default
    private String status = "ASSIGNED"; // ASSIGNED | PICKED_UP | IN_TRANSIT | DELIVERED | FAILED

    private String proofImageUrl;
    private String note;

    private LocalDateTime assignedAt;
    private LocalDateTime deliveredAt;
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (assignedAt == null) assignedAt = now;
        updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
