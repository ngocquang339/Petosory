package com.petplatform.feature.catalog.repository;

import com.petplatform.feature.catalog.entity.ProductVariant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ProductVariantRepository extends JpaRepository<ProductVariant, Long> {
    List<ProductVariant> findByProductId(String productId);
    Optional<ProductVariant> findBySku(String sku);
}
