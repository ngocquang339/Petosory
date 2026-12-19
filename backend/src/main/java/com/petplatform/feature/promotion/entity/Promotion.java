package com.petplatform.feature.promotion.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "promotions")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Promotion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String code;

    @Column(nullable = false)
    @Builder.Default
    private String discountType = "FIXED"; // PERCENT | FIXED

    @Column(nullable = false)
    private Double discountValue;

    @Builder.Default
    private Double minOrderAmount = 0.0;

    private Double maxDiscountAmount;

    private Integer maxUses;

    @Builder.Default
    private Integer usedCount = 0;

    private LocalDateTime startAt;
    private LocalDateTime endAt;

    @Builder.Default
    private Boolean active = true;
}
