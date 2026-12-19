package com.petplatform.feature.promotion.controller;

import com.petplatform.feature.promotion.entity.Promotion;
import com.petplatform.feature.promotion.service.PromotionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/promotions")
@RequiredArgsConstructor
public class PromotionController {

    private final PromotionService promotionService;

    @GetMapping("/active")
    public ResponseEntity<List<Promotion>> getActive() {
        return ResponseEntity.ok(promotionService.getActivePromotions());
    }

    @PostMapping("/validate")
    public ResponseEntity<Map<String, Object>> validate(@RequestBody Map<String, Object> body) {
        String code = String.valueOf(body.getOrDefault("code", ""));
        double subtotal = Double.parseDouble(String.valueOf(body.getOrDefault("subtotal", 0)));
        double discount = promotionService.calculateDiscount(code, subtotal);
        return ResponseEntity.ok(Map.of(
                "code", code.trim().toUpperCase(),
                "discountAmount", discount,
                "valid", true
        ));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SPA_OWNER', 'ADMIN')")
    public ResponseEntity<Promotion> create(@RequestBody Promotion promotion) {
        return ResponseEntity.ok(promotionService.createPromotion(promotion));
    }
}
