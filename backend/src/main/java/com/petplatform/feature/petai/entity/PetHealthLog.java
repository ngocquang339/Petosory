package com.petplatform.feature.petai.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "pet_health_logs")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PetHealthLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String userId;

    @Column(nullable = false)
    private String petName;

    private String species; // dog | cat
    private String age;
    private String appetite; // good | reduced | refused
    private String activity; // active | normal | lethargic
    private String sleepQuality; // normal | restless | excessive
    private String digestion; // normal | soft | diarrhea | constipation
    private String mood; // happy | anxious | stressed | sad
    private String symptoms;

    @Column(columnDefinition = "TEXT")
    private String notes;

    private String mentalHealthStatus;
    private String riskLevel; // LOW | MONITOR | VET_URGENT

    @Column(columnDefinition = "TEXT")
    private String aiResultJson;

    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
