package com.petplatform.feature.order.controller;

import com.petplatform.feature.order.dto.OrderDtos.CreateOrderRequest;
import com.petplatform.feature.order.entity.Order;
import com.petplatform.feature.order.repository.OrderRepository;
import com.petplatform.feature.order.service.OrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderRepository orderRepository;
    private final OrderService orderService;

    @PostMapping
    public ResponseEntity<Order> createOrder(
            Authentication authentication,
            @Valid @RequestBody CreateOrderRequest request) {
        return ResponseEntity.ok(orderService.createOrder(authentication.getName(), request));
    }

    @GetMapping("/my-orders")
    public ResponseEntity<List<Order>> getMyOrders(
            Authentication authentication,
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) String status) {
        String effectiveUserId = (authentication != null && authentication.getName() != null)
                ? authentication.getName()
                : userId;
        if (effectiveUserId == null) {
            return ResponseEntity.status(401).build();
        }
        if (status != null && !status.equalsIgnoreCase("ALL")) {
            return ResponseEntity.ok(orderRepository.findByUserIdAndStatus(effectiveUserId, status));
        }
        return ResponseEntity.ok(orderRepository.findByUserId(effectiveUserId));
    }

    @GetMapping("/{orderId}")
    public ResponseEntity<Order> getOrderById(@PathVariable String orderId) {
        return orderRepository.findById(orderId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{orderId}/receiver")
    public ResponseEntity<Order> updateSubmittedOrder(
            @PathVariable String orderId,
            @RequestBody Order updatedInfo) {
        return orderRepository.findById(orderId).map(order -> {
            if ("PENDING".equals(order.getStatus()) || "PENDING_PAYMENT".equals(order.getStatus())) {
                order.setReceiverName(updatedInfo.getReceiverName());
                order.setReceiverPhone(updatedInfo.getReceiverPhone());
                order.setReceiverAddress(updatedInfo.getReceiverAddress());
                order.setReceiverNote(updatedInfo.getReceiverNote());
                return ResponseEntity.ok(orderRepository.save(order));
            }
            return ResponseEntity.badRequest().<Order>build();
        }).orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{orderId}/cancel")
    public ResponseEntity<Order> cancelSubmittedOrder(
            Authentication authentication,
            @PathVariable String orderId,
            @RequestParam(defaultValue = "Đổi ý không mua nữa") String reason) {
        String actorId = authentication != null ? authentication.getName() : "CUSTOMER";
        return orderRepository.findById(orderId).map(order -> {
            if ("PENDING".equals(order.getStatus())
                    || "PENDING_PAYMENT".equals(order.getStatus())
                    || "PROCESSING".equals(order.getStatus())) {
                return ResponseEntity.ok(orderService.cancelOrderAndReleaseStock(order, actorId, reason));
            }
            return ResponseEntity.badRequest().<Order>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
