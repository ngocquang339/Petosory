package com.petplatform.feature.delivery.repository;

import com.petplatform.feature.delivery.entity.Delivery;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DeliveryRepository extends JpaRepository<Delivery, Long> {
    Optional<Delivery> findByOrderId(String orderId);
    List<Delivery> findByShipperIdOrderByAssignedAtDesc(String shipperId);
}
