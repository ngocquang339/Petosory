package com.petplatform.feature.order.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "return_requests")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReturnRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String orderId;

    @Column(nullable = false)
    private String userId;

    @Column(nullable = false)
    @Builder.Default
    private String requestType = "RETURN"; // CANCEL | RETURN | EXCHANGE

    @Column(nullable = false)
    private String reason;

    @Column(columnDefinition = "TEXT")
    private String detail;

    private Double requestedAmount;

    @Column(columnDefinition = "TEXT")
    private String evidenceUrls;

    @Column(nullable = false)
    @Builder.Default
    private String status = "REQUESTED"; // REQUESTED | APPROVED | REJECTED | COMPLETED

    private String resolutionNote;
    private String decidedBy;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
