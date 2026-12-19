package com.petplatform.feature.cart.controller;

import com.petplatform.feature.cart.entity.CartItemEntity;
import com.petplatform.feature.cart.service.CartService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/cart")
@RequiredArgsConstructor
public class CartController {

    private final CartService cartService;

    @GetMapping
    public ResponseEntity<List<CartItemEntity>> getCart(Authentication authentication) {
        return ResponseEntity.ok(cartService.getCart(authentication.getName()));
    }

    @PostMapping("/items")
    public ResponseEntity<CartItemEntity> addItem(
            Authentication authentication,
            @RequestBody CartItemEntity item) {
        return ResponseEntity.ok(cartService.addOrIncrement(authentication.getName(), item));
    }

    @PostMapping("/sync")
    public ResponseEntity<List<CartItemEntity>> syncCart(
            Authentication authentication,
            @RequestBody List<CartItemEntity> guestItems) {
        return ResponseEntity.ok(cartService.syncGuestCart(authentication.getName(), guestItems));
    }

    @PutMapping("/items/{id}")
    public ResponseEntity<?> updateQuantity(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody Map<String, Integer> body) {
        int quantity = body.getOrDefault("quantity", 1);
        CartItemEntity updated = cartService.updateQuantity(authentication.getName(), id, quantity);
        if (updated == null) {
            return ResponseEntity.ok(Map.of("deleted", true));
        }
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/items/{id}")
    public ResponseEntity<Map<String, Boolean>> removeItem(
            Authentication authentication,
            @PathVariable Long id) {
        cartService.removeItem(authentication.getName(), id);
        return ResponseEntity.ok(Map.of("deleted", true));
    }

    @DeleteMapping
    public ResponseEntity<Map<String, Boolean>> clearCart(Authentication authentication) {
        cartService.clearCart(authentication.getName());
        return ResponseEntity.ok(Map.of("cleared", true));
    }
}
