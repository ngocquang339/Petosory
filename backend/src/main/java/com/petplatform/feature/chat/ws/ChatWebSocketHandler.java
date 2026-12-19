package com.petplatform.feature.chat.ws;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.petplatform.common.security.JwtService;
import com.petplatform.feature.chat.entity.ChatMessage;
import com.petplatform.feature.chat.service.ChatService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.net.URI;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
@RequiredArgsConstructor
@Slf4j
public class ChatWebSocketHandler extends TextWebSocketHandler {

    private final ChatService chatService;
    private final JwtService jwtService;
    private final ObjectMapper objectMapper;

    private final Map<String, Set<WebSocketSession>> roomMap = new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        String chatSessionId = extractQueryParam(session.getUri(), "sessionId");
        String token = extractQueryParam(session.getUri(), "token");

        if (chatSessionId == null || token == null || !jwtService.isTokenValid(token)) {
            session.close(CloseStatus.POLICY_VIOLATION);
            return;
        }

        session.getAttributes().put("chatSessionId", chatSessionId);
        session.getAttributes().put("userId", jwtService.extractUserId(token));
        session.getAttributes().put("role", jwtService.extractRole(token));

        roomMap.computeIfAbsent(chatSessionId, k -> ConcurrentHashMap.newKeySet()).add(session);
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        String chatSessionId = (String) session.getAttributes().get("chatSessionId");
        String userId = (String) session.getAttributes().get("userId");
        String role = (String) session.getAttributes().get("role");
        if (chatSessionId == null || userId == null) return;

        @SuppressWarnings("unchecked")
        Map<String, String> payload = objectMapper.readValue(message.getPayload(), Map.class);
        ChatMessage saved = chatService.saveMessage(
                chatSessionId,
                userId,
                role,
                payload.get("content"),
                payload.get("mediaUrl"),
                payload.get("mediaType")
        );
        broadcastToSession(chatSessionId, saved);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        String chatSessionId = (String) session.getAttributes().get("chatSessionId");
        if (chatSessionId != null) {
            Set<WebSocketSession> peers = roomMap.get(chatSessionId);
            if (peers != null) {
                peers.remove(session);
            }
        }
    }

    public void broadcastToSession(String chatSessionId, ChatMessage msg) {
        Set<WebSocketSession> peers = roomMap.get(chatSessionId);
        if (peers == null || peers.isEmpty()) return;

        try {
            String json = objectMapper.writeValueAsString(msg);
            TextMessage textMessage = new TextMessage(json);
            for (WebSocketSession peer : peers) {
                if (peer.isOpen()) {
                    peer.sendMessage(textMessage);
                }
            }
        } catch (Exception ex) {
            log.error("Failed to broadcast chat message: {}", ex.getMessage());
        }
    }

    private String extractQueryParam(URI uri, String key) {
        if (uri == null || uri.getQuery() == null) return null;
        for (String pair : uri.getQuery().split("&")) {
            int idx = pair.indexOf('=');
            if (idx > 0 && key.equals(pair.substring(0, idx))) {
                return pair.substring(idx + 1);
            }
        }
        return null;
    }
}
