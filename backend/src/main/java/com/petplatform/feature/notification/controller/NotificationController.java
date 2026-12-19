package com.petplatform.feature.notification.controller;

import com.petplatform.feature.notification.entity.Notification;
import com.petplatform.feature.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public ResponseEntity<List<Notification>> list(Authentication authentication) {
        return ResponseEntity.ok(notificationService.getUserNotifications(authentication.getName()));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> unreadCount(Authentication authentication) {
        return ResponseEntity.ok(Map.of("count", notificationService.countUnread(authentication.getName())));
    }

    @PutMapping("/{id}/read")
    public ResponseEntity<Notification> markRead(
            Authentication authentication,
            @PathVariable Long id) {
        return ResponseEntity.ok(notificationService.markRead(authentication.getName(), id));
    }

    @PutMapping("/read-all")
    public ResponseEntity<Map<String, Boolean>> markAllRead(Authentication authentication) {
        notificationService.markAllRead(authentication.getName());
        return ResponseEntity.ok(Map.of("success", true));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Boolean>> delete(
            Authentication authentication,
            @PathVariable Long id) {
        notificationService.delete(authentication.getName(), id);
        return ResponseEntity.ok(Map.of("deleted", true));
    }
}
