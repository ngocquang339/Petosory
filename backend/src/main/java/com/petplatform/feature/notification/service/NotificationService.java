package com.petplatform.feature.notification.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.feature.notification.entity.Notification;
import com.petplatform.feature.notification.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public List<Notification> getUserNotifications(String userId) {
        return notificationRepository.findTop30ByUserIdOrderByCreatedAtDesc(userId);
    }

    public long countUnread(String userId) {
        return notificationRepository.countByUserIdAndIsReadFalse(userId);
    }

    @Transactional
    public Notification create(String userId, String type, String title, String message, String actionUrl) {
        return notificationRepository.save(Notification.builder()
                .userId(userId)
                .type(type != null ? type : "SYSTEM")
                .title(title)
                .message(message)
                .actionUrl(actionUrl)
                .isRead(false)
                .build());
    }

    @Transactional
    public Notification markRead(String userId, Long id) {
        Notification n = notificationRepository.findById(id)
                .filter(item -> userId.equals(item.getUserId()))
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy thông báo"));
        n.setIsRead(true);
        return notificationRepository.save(n);
    }

    @Transactional
    public void markAllRead(String userId) {
        List<Notification> list = notificationRepository.findTop30ByUserIdOrderByCreatedAtDesc(userId);
        for (Notification n : list) {
            if (!Boolean.TRUE.equals(n.getIsRead())) {
                n.setIsRead(true);
                notificationRepository.save(n);
            }
        }
    }

    @Transactional
    public void delete(String userId, Long id) {
        notificationRepository.findById(id)
                .filter(item -> userId.equals(item.getUserId()))
                .ifPresent(notificationRepository::delete);
    }
}
