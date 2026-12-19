package com.petplatform.feature.order.service;

import com.petplatform.feature.order.entity.Order;
import com.petplatform.feature.order.repository.OrderRepository;
import com.petplatform.feature.payment.repository.PaymentTransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class AutoCancelOrderScheduler {

    private final OrderRepository orderRepository;
    private final OrderService orderService;
    private final PaymentTransactionRepository paymentTransactionRepository;

    @Scheduled(fixedDelay = 120_000, initialDelay = 30_000)
    @Transactional
    public void cancelExpiredUnpaidOrders() {
        List<Order> expiredOrders = orderRepository.findByStatusAndPaymentDeadlineBefore(
                "PENDING_PAYMENT", LocalDateTime.now());

        for (Order order : expiredOrders) {
            orderService.cancelOrderAndReleaseStock(
                    order, "SYSTEM", "Tự động hủy do quá hạn thanh toán SePay VietQR");
            paymentTransactionRepository.findByOrderId(order.getId()).ifPresent(tx -> {
                tx.setStatus("EXPIRED");
                paymentTransactionRepository.save(tx);
            });
            log.info("Auto-cancelled unpaid order {}", order.getId());
        }
    }
}
