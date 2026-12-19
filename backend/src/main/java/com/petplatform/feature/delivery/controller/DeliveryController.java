package com.petplatform.feature.delivery.controller;

import com.petplatform.feature.delivery.entity.Delivery;
import com.petplatform.feature.delivery.service.DeliveryService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/delivery")
@RequiredArgsConstructor
public class DeliveryController {

    private final DeliveryService deliveryService;

    @PostMapping("/assign")
    @PreAuthorize("hasAnyRole('SPA_OWNER', 'ADMIN')")
    public ResponseEntity<Delivery> assign(@RequestBody Map<String, String> body) {
        return ResponseEntity.ok(deliveryService.assignShipper(
                body.get("orderId"),
                body.get("shipperId"),
                body.get("shipperName"),
                body.get("shipperPhone")
        ));
    }

    @GetMapping("/my-tasks")
    @PreAuthorize("hasAnyRole('DELIVERY', 'ADMIN', 'SPA_OWNER')")
    public ResponseEntity<List<Delivery>> myTasks(Authentication authentication) {
        return ResponseEntity.ok(deliveryService.getShipperTasks(authentication.getName()));
    }

    @GetMapping("/order/{orderId}")
    public ResponseEntity<Delivery> getByOrder(@PathVariable String orderId) {
        return ResponseEntity.ok(deliveryService.getByOrderId(orderId));
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('DELIVERY', 'ADMIN', 'SPA_OWNER')")
    public ResponseEntity<Delivery> updateStatus(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(deliveryService.updateStatus(
                id,
                authentication.getName(),
                body.get("status"),
                body.get("proofImageUrl"),
                body.get("note")
        ));
    }
}
