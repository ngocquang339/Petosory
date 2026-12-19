package com.petplatform.feature.cart.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.feature.cart.entity.CartItemEntity;
import com.petplatform.feature.cart.repository.CartItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CartService {

    private final CartItemRepository cartItemRepository;

    public List<CartItemEntity> getCart(String userId) {
        return cartItemRepository.findByUserIdOrderByUpdatedAtDesc(userId);
    }

    @Transactional
    public CartItemEntity addOrIncrement(String userId, CartItemEntity item) {
        int qty = item.getQuantity() != null && item.getQuantity() > 0 ? item.getQuantity() : 1;
        return cartItemRepository.findByUserIdAndProductIdAndVariantId(
                        userId, item.getProductId(), item.getVariantId())
                .map(existing -> {
                    existing.setQuantity(existing.getQuantity() + qty);
                    existing.setPrice(item.getPrice());
                    return cartItemRepository.save(existing);
                })
                .orElseGet(() -> {
                    item.setId(null);
                    item.setUserId(userId);
                    item.setQuantity(qty);
                    return cartItemRepository.save(item);
                });
    }

    @Transactional
    public List<CartItemEntity> syncGuestCart(String userId, List<CartItemEntity> guestItems) {
        if (guestItems != null) {
            for (CartItemEntity item : guestItems) {
                if (item.getProductId() != null && !item.getProductId().isBlank()) {
                    addOrIncrement(userId, item);
                }
            }
        }
        return getCart(userId);
    }

    @Transactional
    public CartItemEntity updateQuantity(String userId, Long itemId, int quantity) {
        CartItemEntity item = cartItemRepository.findById(itemId)
                .filter(i -> userId.equals(i.getUserId()))
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy sản phẩm trong giỏ"));

        if (quantity <= 0) {
            cartItemRepository.delete(item);
            return null;
        }
        item.setQuantity(quantity);
        return cartItemRepository.save(item);
    }

    @Transactional
    public void removeItem(String userId, Long itemId) {
        cartItemRepository.findById(itemId)
                .filter(i -> userId.equals(i.getUserId()))
                .ifPresent(cartItemRepository::delete);
    }

    @Transactional
    public void clearCart(String userId) {
        cartItemRepository.deleteByUserId(userId);
    }
}
