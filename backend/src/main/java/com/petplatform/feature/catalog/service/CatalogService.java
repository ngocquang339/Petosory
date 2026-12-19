package com.petplatform.feature.catalog.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.feature.catalog.dto.CatalogDtos.*;
import com.petplatform.feature.catalog.entity.*;
import com.petplatform.feature.catalog.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CatalogService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final ProductVariantRepository variantRepository;
    private final ProductImageRepository imageRepository;
    private final InventoryLogRepository inventoryLogRepository;

    public List<Category> getActiveCategories() {
        return categoryRepository.findByActiveTrueOrderByDisplayOrderAsc();
    }

    public List<ProductVariant> getVariantsByProduct(String productId) {
        return variantRepository.findByProductId(productId);
    }

    public List<ProductImage> getImagesByProduct(String productId) {
        return imageRepository.findByProductIdOrderByDisplayOrderAsc(productId);
    }

    @Transactional
    public ProductVariant addVariant(String productId, VariantRequest req) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy sản phẩm"));

        if (variantRepository.findBySku(req.sku().trim()).isPresent()) {
            throw ApiException.badRequest("SKU đã tồn tại");
        }

        ProductVariant variant = ProductVariant.builder()
                .product(product)
                .sku(req.sku().trim())
                .variantLabel(req.variantLabel().trim())
                .price(req.price())
                .discountPrice(req.discountPrice())
                .discountStart(req.discountStart())
                .discountEnd(req.discountEnd())
                .stockQuantity(req.stockQuantity() != null ? req.stockQuantity() : 0)
                .weightKg(req.weightKg())
                .build();

        return variantRepository.save(variant);
    }

    @Transactional
    public InventoryLog adjustInventory(String actorId, InventoryAdjustRequest req) {
        ProductVariant variant = variantRepository.findById(req.variantId())
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy biến thể sản phẩm"));

        int current = variant.getStockQuantity() != null ? variant.getStockQuantity() : 0;
        int next = current + req.quantityDelta();
        if (next < 0) {
            throw ApiException.badRequest("Số lượng tồn kho không thể âm");
        }

        variant.setStockQuantity(next);
        variantRepository.save(variant);

        String type = (req.changeType() != null && !req.changeType().isBlank())
                ? req.changeType().trim().toUpperCase()
                : "MANUAL_ADJUST";

        InventoryLog log = InventoryLog.builder()
                .variantId(variant.getId())
                .changedBy(actorId)
                .changeType(type)
                .quantityDelta(req.quantityDelta())
                .remainingQuantity(next)
                .batchCode(req.batchCode())
                .expiresAt(req.expiresAt())
                .expired(false)
                .note(req.note())
                .build();

        return inventoryLogRepository.save(log);
    }

    public List<InventoryLog> getInventoryLogs(Long variantId) {
        return inventoryLogRepository.findByVariantIdOrderByCreatedAtDesc(variantId);
    }

    public List<InventoryLog> getExpiringBatches(int withinDays) {
        LocalDateTime cutoff = LocalDateTime.now().plusDays(Math.max(1, withinDays));
        return inventoryLogRepository.findByExpiredFalseAndExpiresAtBefore(cutoff);
    }
}
