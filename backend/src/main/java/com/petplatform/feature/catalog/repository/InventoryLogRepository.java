package com.petplatform.feature.catalog.repository;

import com.petplatform.feature.catalog.entity.InventoryLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface InventoryLogRepository extends JpaRepository<InventoryLog, Long> {
    List<InventoryLog> findByVariantIdOrderByCreatedAtDesc(Long variantId);
    List<InventoryLog> findByExpiredFalseAndExpiresAtBefore(LocalDateTime cutoff);
}
