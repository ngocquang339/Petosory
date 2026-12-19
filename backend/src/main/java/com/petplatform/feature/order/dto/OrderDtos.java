package com.petplatform.feature.order.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public final class OrderDtos {
    private OrderDtos() {}

    public record CheckoutItemRequest(
            @NotBlank(message = "Thiếu productId") String productId,
            Long variantId,
            String productName,
            String variantLabel,
            Double price,
            Integer quantity,
            String imageUrl
    ) {}

    public record CreateOrderRequest(
            @NotEmpty(message = "Giỏ hàng trống") List<CheckoutItemRequest> items,
            @NotBlank(message = "Thiếu tên người nhận") String receiverName,
            @NotBlank(message = "Thiếu số điện thoại người nhận") String receiverPhone,
            @NotBlank(message = "Thiếu địa chỉ nhận hàng") String receiverAddress,
            String receiverNote,
            String paymentMethod, // COD | CK
            String promoCode
    ) {}
}
