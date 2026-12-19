package com.petplatform.feature.chat.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "chat_sessions")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChatSession {
    @Id
    private String id;

    @Column(nullable = false)
    private String customerId;

    private String partnerId; // shop/spa owner userId or "ADMIN"
    private String partnerName;

    @Column(nullable = false)
    @Builder.Default
    private String sessionType = "SHOP"; // SHOP | ADMIN

    @Column(nullable = false)
    @Builder.Default
    private String status = "ACTIVE"; // ACTIVE | CLOSED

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
