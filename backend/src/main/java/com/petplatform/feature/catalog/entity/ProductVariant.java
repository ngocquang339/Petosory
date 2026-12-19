package com.petplatform.feature.catalog.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "product_variants")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductVariant {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id", nullable = false)
    @JsonBackReference
    private Product product;

    @Column(nullable = false, unique = true)
    private String sku;

    @Column(nullable = false)
    private String variantLabel;

    @Column(nullable = false)
    private Double price;

    private Double discountPrice;
    private LocalDateTime discountStart;
    private LocalDateTime discountEnd;

    @Builder.Default
    private Integer stockQuantity = 0;

    private Double weightKg;

    public Double getEffectivePrice() {
        LocalDateTime now = LocalDateTime.now();
        if (discountPrice != null && discountPrice > 0) {
            boolean afterStart = discountStart == null || !now.isBefore(discountStart);
            boolean beforeEnd = discountEnd == null || !now.isAfter(discountEnd);
            if (afterStart && beforeEnd) {
                return discountPrice;
            }
        }
        return price;
    }
}
