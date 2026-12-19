package com.petplatform.feature.petai.dto;

import jakarta.validation.constraints.NotBlank;

import java.util.List;

public final class PetAiDtos {
    private PetAiDtos() {}

    public record PetDailyCheckInRequest(
            @NotBlank(message = "Tên thú cưng không được để trống") String petName,
            String species,
            String age,
            String appetite,
            String activity,
            String sleepQuality,
            String digestion,
            String mood,
            String symptoms,
            String notes
    ) {}

    public record PetAiAnalysisResult(
            Long logId,
            String petName,
            String mentalHealthStatus,
            String mentalHealthSummary,
            String riskLevel, // LOW | MONITOR | VET_URGENT
            String physicalConditionSummary,
            List<String> recommendations,
            String suggestedService,
            String disclaimer,
            String source // GEMINI | RULE_BASED_FALLBACK
    ) {}
}
