package com.petplatform.feature.promotion.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.feature.promotion.entity.Promotion;
import com.petplatform.feature.promotion.repository.PromotionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PromotionService {

    private final PromotionRepository promotionRepository;

    public List<Promotion> getActivePromotions() {
        LocalDateTime now = LocalDateTime.now();
        return promotionRepository.findByActiveTrue().stream()
                .filter(p -> (p.getStartAt() == null || !now.isBefore(p.getStartAt()))
                        && (p.getEndAt() == null || !now.isAfter(p.getEndAt())))
                .toList();
    }

    public double calculateDiscount(String code, double subtotal) {
        Promotion promo = validatePromo(code, subtotal);
        double discount;
        if ("PERCENT".equalsIgnoreCase(promo.getDiscountType())) {
            discount = subtotal * (promo.getDiscountValue() / 100.0);
            if (promo.getMaxDiscountAmount() != null && promo.getMaxDiscountAmount() > 0) {
                discount = Math.min(discount, promo.getMaxDiscountAmount());
            }
        } else {
            discount = promo.getDiscountValue();
        }
        return Math.min(discount, subtotal);
    }

    @Transactional
    public double consumePromotion(String code, double subtotal) {
        Promotion promo = validatePromo(code, subtotal);
        double discount = calculateDiscount(code, subtotal);
        promo.setUsedCount((promo.getUsedCount() != null ? promo.getUsedCount() : 0) + 1);
        promotionRepository.save(promo);
        return discount;
    }

    @Transactional
    public Promotion createPromotion(Promotion promo) {
        promo.setCode(promo.getCode().trim().toUpperCase());
        if (promotionRepository.findByCodeIgnoreCase(promo.getCode()).isPresent()) {
            throw ApiException.badRequest("Mã khuyến mãi đã tồn tại");
        }
        return promotionRepository.save(promo);
    }

    private Promotion validatePromo(String code, double subtotal) {
        Promotion promo = promotionRepository.findByCodeIgnoreCase(code.trim())
                .orElseThrow(() -> ApiException.badRequest("Mã giảm giá không tồn tại"));

        if (!Boolean.TRUE.equals(promo.getActive())) {
            throw ApiException.badRequest("Mã giảm giá đã ngừng áp dụng");
        }
        LocalDateTime now = LocalDateTime.now();
        if (promo.getStartAt() != null && now.isBefore(promo.getStartAt())) {
            throw ApiException.badRequest("Mã giảm giá chưa đến thời gian sử dụng");
        }
        if (promo.getEndAt() != null && now.isAfter(promo.getEndAt())) {
            throw ApiException.badRequest("Mã giảm giá đã hết hạn");
        }
        if (promo.getMaxUses() != null && promo.getUsedCount() != null && promo.getUsedCount() >= promo.getMaxUses()) {
            throw ApiException.badRequest("Mã giảm giá đã hết lượt sử dụng");
        }
        if (promo.getMinOrderAmount() != null && subtotal < promo.getMinOrderAmount()) {
            throw ApiException.badRequest("Đơn hàng chưa đạt giá trị tối thiểu để áp mã");
        }
        return promo;
    }
}
