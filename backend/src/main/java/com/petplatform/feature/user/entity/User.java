package com.petplatform.feature.user.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {
    @Id
    private String id;

    @Column(nullable = false)
    private String fullName;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String passwordHash;

    private String phone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private Role role = Role.CUSTOMER;

    private String address;
    private String avatarUrl;

    @Builder.Default
    private Boolean emailVerified = false;

    @Builder.Default
    private String status = "ACTIVE"; // ACTIVE, LOCKED, SUSPENDED

    @Builder.Default
    private Integer failedLoginCount = 0;

    private LocalDateTime lockedUntil;

    private String googleId;

    @Builder.Default
    private String authProvider = "LOCAL"; // LOCAL, GOOGLE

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
