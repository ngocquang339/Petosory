package com.petplatform.feature.chat.controller;

import com.petplatform.feature.chat.entity.ChatMessage;
import com.petplatform.feature.chat.entity.ChatSession;
import com.petplatform.feature.chat.service.ChatService;
import com.petplatform.feature.chat.ws.ChatWebSocketHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;
    private final ChatWebSocketHandler webSocketHandler;

    @PostMapping("/sessions")
    public ResponseEntity<ChatSession> openSession(
            Authentication authentication,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(chatService.getOrCreateSession(
                authentication.getName(),
                body.get("partnerId"),
                body.get("partnerName"),
                body.get("sessionType")
        ));
    }

    @GetMapping("/sessions")
    public ResponseEntity<List<ChatSession>> listSessions(Authentication authentication) {
        return ResponseEntity.ok(chatService.getUserSessions(authentication.getName()));
    }

    @GetMapping("/sessions/{sessionId}/messages")
    public ResponseEntity<List<ChatMessage>> getMessages(@PathVariable String sessionId) {
        return ResponseEntity.ok(chatService.getMessages(sessionId));
    }

    @PostMapping("/sessions/{sessionId}/messages")
    public ResponseEntity<ChatMessage> sendMessage(
            Authentication authentication,
            @PathVariable String sessionId,
            @RequestBody Map<String, String> body) {
        String role = authentication.getAuthorities().stream()
                .findFirst()
                .map(Object::toString)
                .orElse("ROLE_CUSTOMER");
        ChatMessage saved = chatService.saveMessage(
                sessionId,
                authentication.getName(),
                role,
                body.get("content"),
                body.get("mediaUrl"),
                body.get("mediaType")
        );
        webSocketHandler.broadcastToSession(sessionId, saved);
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/sessions/{sessionId}/read")
    public ResponseEntity<Map<String, Boolean>> markRead(
            Authentication authentication,
            @PathVariable String sessionId) {
        chatService.markSessionRead(sessionId, authentication.getName());
        return ResponseEntity.ok(Map.of("success", true));
    }
}
