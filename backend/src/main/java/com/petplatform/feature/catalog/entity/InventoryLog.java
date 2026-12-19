package com.petplatform.feature.catalog.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "inventory_logs")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InventoryLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long variantId;

    private String changedBy;

    @Column(nullable = false)
    private String changeType; // MANUAL_ADJUST | ORDER_RESERVE | ORDER_RELEASE | ORDER_CONFIRM | RETURN | EXPIRED | SPOILED

    @Column(nullable = false)
    private Integer quantityDelta;

    private Integer remainingQuantity;
    private String batchCode;
    private LocalDateTime expiresAt;

    @Builder.Default
    private Boolean expired = false;

    private String note;
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
