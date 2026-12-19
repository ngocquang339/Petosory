package com.petplatform.feature.petai.controller;

import com.petplatform.feature.petai.dto.PetAiDtos.*;
import com.petplatform.feature.petai.entity.PetHealthLog;
import com.petplatform.feature.petai.service.PetAiService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/pet-ai")
@RequiredArgsConstructor
public class PetAiController {

    private final PetAiService petAiService;

    @PostMapping("/analyze")
    public ResponseEntity<PetAiAnalysisResult> analyze(
            Authentication authentication,
            @Valid @RequestBody PetDailyCheckInRequest request) {
        return ResponseEntity.ok(petAiService.analyzeDailyHealth(authentication.getName(), request));
    }

    @GetMapping("/history")
    public ResponseEntity<List<PetHealthLog>> history(Authentication authentication) {
        return ResponseEntity.ok(petAiService.getHistory(authentication.getName()));
    }
}
