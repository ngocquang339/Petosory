package com.petplatform.feature.chat.repository;

import com.petplatform.feature.chat.entity.ChatSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ChatSessionRepository extends JpaRepository<ChatSession, String> {
    List<ChatSession> findByCustomerIdOrPartnerIdOrderByUpdatedAtDesc(String customerId, String partnerId);
    Optional<ChatSession> findByCustomerIdAndPartnerIdAndSessionType(String customerId, String partnerId, String sessionType);
}
