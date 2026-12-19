package com.petplatform.feature.payment.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.feature.order.entity.Order;
import com.petplatform.feature.order.repository.OrderRepository;
import com.petplatform.feature.payment.entity.PaymentTransaction;
import com.petplatform.feature.payment.entity.SepayWebhookDedup;
import com.petplatform.feature.payment.repository.PaymentTransactionRepository;
import com.petplatform.feature.payment.repository.SepayWebhookDedupRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class PaymentService {

    private static final Pattern REF_PATTERN = Pattern.compile("PET[A-Z0-9]{6,12}", Pattern.CASE_INSENSITIVE);

    private final PaymentTransactionRepository paymentRepository;
    private final SepayWebhookDedupRepository dedupRepository;
    private final OrderRepository orderRepository;

    @Value("${app.sepay.webhook-secret:}")
    private String webhookSecret;

    public PaymentTransaction getByOrderId(String orderId) {
        return paymentRepository.findByOrderId(orderId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy giao dịch thanh toán cho đơn " + orderId));
    }

    @Transactional
    public Map<String, Object> handleSepayWebhook(String authHeader, Map<String, Object> payload) {
        if (webhookSecret != null && !webhookSecret.isBlank()) {
            String expected = "Apikey " + webhookSecret;
            if (authHeader == null || (!authHeader.equals(expected) && !authHeader.equals("Bearer " + webhookSecret))) {
                throw ApiException.unauthorized("SePay webhook authorization failed");
            }
        }

        String txId = String.valueOf(payload.getOrDefault("id", payload.getOrDefault("referenceCode", "")));
        if (txId.isBlank()) {
            throw ApiException.badRequest("Thiếu mã giao dịch SePay");
        }

        if (dedupRepository.existsBySepayTransactionId(txId)) {
            return Map.of("success", true, "duplicate", true);
        }

        String content = String.valueOf(payload.getOrDefault("content", payload.getOrDefault("description", "")));
        double transferAmount = Double.parseDouble(String.valueOf(payload.getOrDefault("transferAmount", 0)));

        Matcher matcher = REF_PATTERN.matcher(content);
        if (!matcher.find()) {
            dedupRepository.save(SepayWebhookDedup.builder().sepayTransactionId(txId).build());
            return Map.of("success", true, "matched", false, "reason", "No PET reference found");
        }

        String ref = matcher.group().toUpperCase();
        Order order = orderRepository.findBySepayReference(ref).orElse(null);
        if (order == null) {
            dedupRepository.save(SepayWebhookDedup.builder().sepayTransactionId(txId).build());
            return Map.of("success", true, "matched", false, "reason", "Order not found");
        }

        if (order.getTotalAmount() != null && transferAmount + 1000 < order.getTotalAmount()) {
            return Map.of("success", false, "matched", true, "reason", "Insufficient transfer amount");
        }

        order.setPaymentStatus("PAID");
        order.setPaidAt(LocalDateTime.now());
        if ("PENDING_PAYMENT".equals(order.getStatus())) {
            order.setStatus("PENDING");
        }
        orderRepository.save(order);

        paymentRepository.findByOrderId(order.getId()).ifPresent(tx -> {
            tx.setStatus("COMPLETED");
            tx.setSepayTransactionId(txId);
            tx.setCompletedAt(LocalDateTime.now());
            tx.setProviderResponse(payload.toString());
            paymentRepository.save(tx);
        });

        dedupRepository.save(SepayWebhookDedup.builder().sepayTransactionId(txId).build());
        return Map.of("success", true, "matched", true, "orderId", order.getId());
    }
}
