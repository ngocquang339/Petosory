package com.petplatform.feature.user.controller;

import com.petplatform.feature.user.dto.AddressDtos.AddressRequest;
import com.petplatform.feature.user.entity.UserAddress;
import com.petplatform.feature.user.service.UserAddressService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/user/addresses")
@RequiredArgsConstructor
public class UserAddressController {

    private final UserAddressService addressService;

    @GetMapping
    public ResponseEntity<List<UserAddress>> list(Authentication authentication) {
        return ResponseEntity.ok(addressService.getAddresses(authentication.getName()));
    }

    @PostMapping
    public ResponseEntity<UserAddress> create(
            Authentication authentication,
            @Valid @RequestBody AddressRequest request) {
        return ResponseEntity.ok(addressService.createAddress(authentication.getName(), request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<UserAddress> update(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody AddressRequest request) {
        return ResponseEntity.ok(addressService.updateAddress(authentication.getName(), id, request));
    }

    @PutMapping("/{id}/default")
    public ResponseEntity<UserAddress> setDefault(
            Authentication authentication,
            @PathVariable Long id) {
        return ResponseEntity.ok(addressService.setDefault(authentication.getName(), id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> delete(
            Authentication authentication,
            @PathVariable Long id) {
        addressService.deleteAddress(authentication.getName(), id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa địa chỉ"));
    }
}
