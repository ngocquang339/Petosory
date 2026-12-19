package com.petplatform.feature.catalog.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;

public final class CatalogDtos {
    private CatalogDtos() {}

    public record VariantRequest(
            @NotBlank(message = "SKU không được để trống") String sku,
            @NotBlank(message = "Tên biến thể không được để trống") String variantLabel,
            @NotNull @Positive(message = "Giá phải lớn hơn 0") Double price,
            Double discountPrice,
            LocalDateTime discountStart,
            LocalDateTime discountEnd,
            Integer stockQuantity,
            Double weightKg
    ) {}

    public record InventoryAdjustRequest(
            @NotNull(message = "Thiếu variantId") Long variantId,
            @NotNull(message = "Thiếu số lượng thay đổi") Integer quantityDelta,
            String changeType,
            String batchCode,
            LocalDateTime expiresAt,
            String note
    ) {}
}
