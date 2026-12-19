package com.petplatform.feature.order.repository;

import com.petplatform.feature.order.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, String> {
    List<Order> findByUserId(String userId);
    List<Order> findByUserIdAndStatus(String userId, String status);
    Optional<Order> findBySepayReference(String sepayReference);
    List<Order> findByStatusAndPaymentDeadlineBefore(String status, LocalDateTime cutoff);
}
