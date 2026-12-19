package com.petplatform.feature.order.controller;

import com.petplatform.feature.order.entity.ReturnRequest;
import com.petplatform.feature.order.service.ReturnRequestService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/returns")
@RequiredArgsConstructor
public class ReturnRequestController {

    private final ReturnRequestService returnRequestService;

    @PostMapping
    public ResponseEntity<ReturnRequest> create(
            Authentication authentication,
            @RequestBody ReturnRequest request) {
        return ResponseEntity.ok(returnRequestService.createRequest(authentication.getName(), request));
    }

    @GetMapping("/my")
    public ResponseEntity<List<ReturnRequest>> getMine(Authentication authentication) {
        return ResponseEntity.ok(returnRequestService.getMyRequests(authentication.getName()));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SPA_OWNER', 'ADMIN')")
    public ResponseEntity<List<ReturnRequest>> getAll() {
        return ResponseEntity.ok(returnRequestService.getAllRequests());
    }

    @PutMapping("/{id}/decide")
    @PreAuthorize("hasAnyRole('SPA_OWNER', 'ADMIN')")
    public ResponseEntity<ReturnRequest> decide(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(returnRequestService.decideRequest(
                id,
                authentication.getName(),
                body.get("decision"),
                body.get("resolutionNote")
        ));
    }
}
