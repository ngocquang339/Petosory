package com.petplatform.feature.order.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.feature.cart.service.CartService;
import com.petplatform.feature.catalog.entity.InventoryLog;
import com.petplatform.feature.catalog.entity.Product;
import com.petplatform.feature.catalog.entity.ProductVariant;
import com.petplatform.feature.catalog.repository.InventoryLogRepository;
import com.petplatform.feature.catalog.repository.ProductRepository;
import com.petplatform.feature.catalog.repository.ProductVariantRepository;
import com.petplatform.feature.order.dto.OrderDtos.CheckoutItemRequest;
import com.petplatform.feature.order.dto.OrderDtos.CreateOrderRequest;
import com.petplatform.feature.order.entity.Order;
import com.petplatform.feature.order.entity.OrderItem;
import com.petplatform.feature.order.repository.OrderRepository;
import com.petplatform.feature.payment.entity.PaymentTransaction;
import com.petplatform.feature.payment.repository.PaymentTransactionRepository;
import com.petplatform.feature.promotion.service.PromotionService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final ProductVariantRepository variantRepository;
    private final InventoryLogRepository inventoryLogRepository;
    private final PromotionService promotionService;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final CartService cartService;

    @Value("${app.sepay.bank-id:MB}")
    private String sepayBankId;

    @Value("${app.sepay.account-no:0123456789}")
    private String sepayAccountNo;

    @Value("${app.sepay.account-name:PETOSORY}")
    private String sepayAccountName;

    @Value("${app.sepay.payment-timeout-minutes:15}")
    private int paymentTimeoutMinutes;

    @Transactional
    public Order createOrder(String userId, CreateOrderRequest req) {
        String orderId = "ORD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String method = (req.paymentMethod() != null && "CK".equalsIgnoreCase(req.paymentMethod().trim()))
                ? "CK"
                : "COD";

        List<OrderItem> orderItems = new ArrayList<>();
        double subtotal = 0.0;

        Order order = Order.builder()
                .id(orderId)
                .userId(userId)
                .orderDate(LocalDateTime.now())
                .receiverName(req.receiverName().trim())
                .receiverPhone(req.receiverPhone().trim())
                .receiverAddress(req.receiverAddress().trim())
                .receiverNote(req.receiverNote())
                .paymentMethod(method)
                .build();

        for (CheckoutItemRequest itemReq : req.items()) {
            int qty = itemReq.quantity() != null && itemReq.quantity() > 0 ? itemReq.quantity() : 1;
            double unitPrice = itemReq.price() != null ? itemReq.price() : 0.0;
            String name = itemReq.productName();
            String variantLabel = itemReq.variantLabel();
            String imageUrl = itemReq.imageUrl();

            if (itemReq.variantId() != null) {
                ProductVariant variant = variantRepository.findById(itemReq.variantId())
                        .orElseThrow(() -> ApiException.notFound("Không tìm thấy biến thể #" + itemReq.variantId()));
                int stock = variant.getStockQuantity() != null ? variant.getStockQuantity() : 0;
                if (stock < qty) {
                    throw ApiException.badRequest("Sản phẩm " + variant.getVariantLabel() + " không đủ tồn kho");
                }
                variant.setStockQuantity(stock - qty);
                variantRepository.save(variant);

                inventoryLogRepository.save(InventoryLog.builder()
                        .variantId(variant.getId())
                        .changedBy(userId)
                        .changeType("ORDER_RESERVE")
                        .quantityDelta(-qty)
                        .remainingQuantity(stock - qty)
                        .note("Giữ kho cho đơn " + orderId)
                        .build());

                unitPrice = variant.getEffectivePrice();
                variantLabel = variant.getVariantLabel();
                if (variant.getProduct() != null) {
                    name = variant.getProduct().getName();
                    if (imageUrl == null) imageUrl = variant.getProduct().getImageUrl();
                }
            } else {
                Product product = productRepository.findById(itemReq.productId()).orElse(null);
                if (product != null) {
                    int stock = product.getStock() != null ? product.getStock() : 0;
                    if (stock < qty) {
                        throw ApiException.badRequest("Sản phẩm " + product.getName() + " không đủ tồn kho");
                    }
                    product.setStock(stock - qty);
                    productRepository.save(product);
                    if (product.getPrice() != null) unitPrice = product.getPrice();
                    if (name == null) name = product.getName();
                    if (imageUrl == null) imageUrl = product.getImageUrl();
                }
            }

            subtotal += unitPrice * qty;
            orderItems.add(OrderItem.builder()
                    .order(order)
                    .productId(itemReq.productId())
                    .variantId(itemReq.variantId())
                    .productName(name != null ? name : "Sản phẩm")
                    .variantLabel(variantLabel)
                    .price(unitPrice)
                    .quantity(qty)
                    .imageUrl(imageUrl)
                    .build());
        }

        double shippingFee = subtotal >= 500_000 ? 0.0 : 25_000.0;
        double discount = 0.0;
        if (req.promoCode() != null && !req.promoCode().isBlank()) {
            discount = promotionService.consumePromotion(req.promoCode(), subtotal);
            order.setPromoCode(req.promoCode().trim().toUpperCase());
        }

        double totalAmount = Math.max(0.0, subtotal + shippingFee - discount);
        String sepayRef = "PET" + orderId.replace("ORD-", "");

        order.setItems(orderItems);
        order.setShippingFee(shippingFee);
        order.setDiscountAmount(discount);
        order.setTotalAmount(totalAmount);
        order.setSepayReference(sepayRef);

        if ("CK".equals(method)) {
            order.setStatus("PENDING_PAYMENT");
            order.setPaymentStatus("PENDING");
            order.setPaymentDeadline(LocalDateTime.now().plusMinutes(paymentTimeoutMinutes));
        } else {
            order.setStatus("PENDING");
            order.setPaymentStatus("UNPAID");
        }

        Order saved = orderRepository.save(order);

        if ("CK".equals(method)) {
            String qrUrl = buildVietQrUrl(totalAmount, sepayRef);
            paymentTransactionRepository.save(PaymentTransaction.builder()
                    .orderId(saved.getId())
                    .amount(totalAmount)
                    .method("CK")
                    .status("PENDING")
                    .sepayReference(sepayRef)
                    .qrImageUrl(qrUrl)
                    .build());
        }

        cartService.clearCart(userId);
        return saved;
    }

    @Transactional
    public Order cancelOrderAndReleaseStock(Order order, String actorId, String reason) {
        if ("CANCELLED".equals(order.getStatus()) || "REFUNDED".equals(order.getStatus())) {
            return order;
        }
        for (OrderItem item : order.getItems()) {
            int qty = item.getQuantity() != null ? item.getQuantity() : 0;
            if (qty <= 0) continue;
            if (item.getVariantId() != null) {
                variantRepository.findById(item.getVariantId()).ifPresent(variant -> {
                    int next = (variant.getStockQuantity() != null ? variant.getStockQuantity() : 0) + qty;
                    variant.setStockQuantity(next);
                    variantRepository.save(variant);
                    inventoryLogRepository.save(InventoryLog.builder()
                            .variantId(variant.getId())
                            .changedBy(actorId)
                            .changeType("ORDER_RELEASE")
                            .quantityDelta(qty)
                            .remainingQuantity(next)
                            .note("Hoàn kho hủy đơn " + order.getId() + ": " + reason)
                            .build());
                });
            } else if (item.getProductId() != null) {
                productRepository.findById(item.getProductId()).ifPresent(product -> {
                    int next = (product.getStock() != null ? product.getStock() : 0) + qty;
                    product.setStock(next);
                    productRepository.save(product);
                });
            }
        }
        order.setStatus("CANCELLED");
        order.setCancelReason(reason);
        if ("PENDING".equals(order.getPaymentStatus())) {
            order.setPaymentStatus("EXPIRED");
        }
        return orderRepository.save(order);
    }

    private String buildVietQrUrl(double amount, String reference) {
        long rounded = Math.round(amount);
        String encodedInfo = URLEncoder.encode(reference, StandardCharsets.UTF_8);
        String encodedName = URLEncoder.encode(sepayAccountName, StandardCharsets.UTF_8);
        return String.format(
                "https://img.vietqr.io/image/%s-%s-compact2.png?amount=%d&addInfo=%s&accountName=%s",
                sepayBankId, sepayAccountNo, rounded, encodedInfo, encodedName
        );
    }
}
