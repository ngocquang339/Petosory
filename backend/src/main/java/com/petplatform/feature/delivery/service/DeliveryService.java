package com.petplatform.feature.delivery.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.feature.delivery.entity.Delivery;
import com.petplatform.feature.delivery.repository.DeliveryRepository;
import com.petplatform.feature.order.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DeliveryService {

    private final DeliveryRepository deliveryRepository;
    private final OrderRepository orderRepository;

    @Transactional
    public Delivery assignShipper(String orderId, String shipperId, String shipperName, String shipperPhone) {
        orderRepository.findById(orderId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy đơn hàng"));

        Delivery delivery = deliveryRepository.findByOrderId(orderId)
                .orElseGet(() -> Delivery.builder().orderId(orderId).build());

        delivery.setShipperId(shipperId);
        delivery.setShipperName(shipperName);
        delivery.setShipperPhone(shipperPhone);
        delivery.setStatus("ASSIGNED");
        return deliveryRepository.save(delivery);
    }

    public List<Delivery> getShipperTasks(String shipperId) {
        return deliveryRepository.findByShipperIdOrderByAssignedAtDesc(shipperId);
    }

    public Delivery getByOrderId(String orderId) {
        return deliveryRepository.findByOrderId(orderId)
                .orElseThrow(() -> ApiException.notFound("Đơn hàng chưa có thông tin giao vận"));
    }

    @Transactional
    public Delivery updateStatus(Long id, String shipperId, String status, String proofImageUrl, String note) {
        Delivery delivery = deliveryRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy chuyến giao"));

        String nextStatus = status != null ? status.trim().toUpperCase() : "IN_TRANSIT";
        delivery.setStatus(nextStatus);
        if (proofImageUrl != null && !proofImageUrl.isBlank()) {
            delivery.setProofImageUrl(proofImageUrl);
        }
        if (note != null) {
            delivery.setNote(note);
        }

        if ("DELIVERED".equals(nextStatus)) {
            delivery.setDeliveredAt(LocalDateTime.now());
            orderRepository.findById(delivery.getOrderId()).ifPresent(order -> {
                order.setStatus("DELIVERED");
                order.setPaymentStatus("PAID");
                orderRepository.save(order);
            });
        } else if ("IN_TRANSIT".equals(nextStatus) || "PICKED_UP".equals(nextStatus)) {
            orderRepository.findById(delivery.getOrderId()).ifPresent(order -> {
                order.setStatus("SHIPPING");
                orderRepository.save(order);
            });
        } else if ("FAILED".equals(nextStatus)) {
            orderRepository.findById(delivery.getOrderId()).ifPresent(order -> {
                order.setStatus("DELIVERY_FAILED");
                orderRepository.save(order);
            });
        }

        return deliveryRepository.save(delivery);
    }
}
