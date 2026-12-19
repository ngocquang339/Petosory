package com.petplatform.feature.cart.repository;

import com.petplatform.feature.cart.entity.CartItemEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CartItemRepository extends JpaRepository<CartItemEntity, Long> {
    List<CartItemEntity> findByUserIdOrderByUpdatedAtDesc(String userId);
    Optional<CartItemEntity> findByUserIdAndProductIdAndVariantId(String userId, String productId, Long variantId);
    void deleteByUserId(String userId);
}
