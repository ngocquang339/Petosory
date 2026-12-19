package com.petplatform.feature.catalog.controller;

import com.petplatform.feature.catalog.dto.CatalogDtos.*;
import com.petplatform.feature.catalog.entity.*;
import com.petplatform.feature.catalog.service.CatalogService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CatalogController {

    private final CatalogService catalogService;

    @GetMapping("/categories")
    public ResponseEntity<List<Category>> getCategories() {
        return ResponseEntity.ok(catalogService.getActiveCategories());
    }

    @GetMapping("/products/{productId}/variants")
    public ResponseEntity<List<ProductVariant>> getProductVariants(@PathVariable String productId) {
        return ResponseEntity.ok(catalogService.getVariantsByProduct(productId));
    }

    @PostMapping("/products/{productId}/variants")
    @PreAuthorize("hasAnyRole('SPA_OWNER', 'ADMIN')")
    public ResponseEntity<ProductVariant> addVariant(
            @PathVariable String productId,
            @Valid @RequestBody VariantRequest request) {
        return ResponseEntity.ok(catalogService.addVariant(productId, request));
    }

    @GetMapping("/products/{productId}/images")
    public ResponseEntity<List<ProductImage>> getProductImages(@PathVariable String productId) {
        return ResponseEntity.ok(catalogService.getImagesByProduct(productId));
    }

    @PostMapping("/inventory/adjust")
    @PreAuthorize("hasAnyRole('SPA_OWNER', 'ADMIN')")
    public ResponseEntity<InventoryLog> adjustInventory(
            Authentication authentication,
            @Valid @RequestBody InventoryAdjustRequest request) {
        return ResponseEntity.ok(catalogService.adjustInventory(authentication.getName(), request));
    }

    @GetMapping("/inventory/logs/{variantId}")
    @PreAuthorize("hasAnyRole('SPA_OWNER', 'ADMIN')")
    public ResponseEntity<List<InventoryLog>> getInventoryLogs(@PathVariable Long variantId) {
        return ResponseEntity.ok(catalogService.getInventoryLogs(variantId));
    }

    @GetMapping("/inventory/expiring")
    @PreAuthorize("hasAnyRole('SPA_OWNER', 'ADMIN')")
    public ResponseEntity<List<InventoryLog>> getExpiringBatches(
            @RequestParam(defaultValue = "30") int days) {
        return ResponseEntity.ok(catalogService.getExpiringBatches(days));
    }
}
