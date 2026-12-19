package com.petplatform.feature.payment.repository;

import com.petplatform.feature.payment.entity.SepayWebhookDedup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SepayWebhookDedupRepository extends JpaRepository<SepayWebhookDedup, Long> {
    boolean existsBySepayTransactionId(String sepayTransactionId);
}
