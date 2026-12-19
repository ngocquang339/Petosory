package com.petplatform.feature.order.entity;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Order {
    @Id
    private String id;

    private String userId;
    private LocalDateTime orderDate;
    private String status; // PENDING_PAYMENT | PENDING | PROCESSING | SHIPPING | DELIVERED | CANCELLED | REFUNDED
    private Double totalAmount;
    private Double shippingFee;
    private Double discountAmount;
    private String promoCode;

    private String receiverName;
    private String receiverPhone;
    private String receiverAddress;
    private String receiverNote;

    private String paymentMethod; // COD | CK
    private String paymentStatus; // UNPAID | PENDING | PAID | REFUNDED | EXPIRED
    private String sepayReference;
    private LocalDateTime paymentDeadline;
    private LocalDateTime paidAt;
    private String cancelReason;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @JsonManagedReference
    @Builder.Default
    private List<OrderItem> items = new ArrayList<>();
}
