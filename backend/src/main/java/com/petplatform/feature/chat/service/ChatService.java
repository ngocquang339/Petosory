package com.petplatform.feature.chat.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.feature.chat.entity.ChatMessage;
import com.petplatform.feature.chat.entity.ChatSession;
import com.petplatform.feature.chat.repository.ChatMessageRepository;
import com.petplatform.feature.chat.repository.ChatSessionRepository;
import com.petplatform.feature.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ChatService {

    private final ChatSessionRepository sessionRepository;
    private final ChatMessageRepository messageRepository;
    private final NotificationService notificationService;

    @Transactional
    public ChatSession getOrCreateSession(String customerId, String partnerId, String partnerName, String sessionType) {
        String type = (sessionType != null && "ADMIN".equalsIgnoreCase(sessionType)) ? "ADMIN" : "SHOP";
        String targetPartner = "ADMIN".equals(type) ? "ADMIN" : (partnerId != null ? partnerId : "SHOP-DEFAULT");

        return sessionRepository.findByCustomerIdAndPartnerIdAndSessionType(customerId, targetPartner, type)
                .orElseGet(() -> sessionRepository.save(ChatSession.builder()
                        .id("chat-" + UUID.randomUUID().toString().substring(0, 8))
                        .customerId(customerId)
                        .partnerId(targetPartner)
                        .partnerName(partnerName != null ? partnerName : ("ADMIN".equals(type) ? "Hỗ trợ Petosory" : "Cửa hàng"))
                        .sessionType(type)
                        .status("ACTIVE")
                        .build()));
    }

    public List<ChatSession> getUserSessions(String userId) {
        return sessionRepository.findByCustomerIdOrPartnerIdOrderByUpdatedAtDesc(userId, userId);
    }

    public List<ChatMessage> getMessages(String sessionId) {
        return messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId);
    }

    @Transactional
    public ChatMessage saveMessage(String sessionId, String senderId, String senderRole, String content, String mediaUrl, String mediaType) {
        ChatSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy phiên chat"));

        ChatMessage saved = messageRepository.save(ChatMessage.builder()
                .sessionId(sessionId)
                .senderId(senderId)
                .senderRole(senderRole)
                .content(content)
                .mediaUrl(mediaUrl)
                .mediaType(mediaType)
                .isRead(false)
                .build());

        session.setUpdatedAt(LocalDateTime.now());
        sessionRepository.save(session);

        String recipientId = senderId.equals(session.getCustomerId())
                ? session.getPartnerId()
                : session.getCustomerId();
        if (recipientId != null && !"ADMIN".equals(recipientId) && !"SHOP-DEFAULT".equals(recipientId)) {
            notificationService.create(
                    recipientId,
                    "CHAT",
                    "Tin nhắn mới",
                    content != null && !content.isBlank() ? content : "Đã gửi tệp đính kèm",
                    "/chat"
            );
        }

        return saved;
    }

    @Transactional
    public void markSessionRead(String sessionId, String readerId) {
        List<ChatMessage> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId);
        for (ChatMessage msg : messages) {
            if (!readerId.equals(msg.getSenderId()) && !Boolean.TRUE.equals(msg.getIsRead())) {
                msg.setIsRead(true);
                messageRepository.save(msg);
            }
        }
    }
}
