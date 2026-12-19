package com.petplatform.feature.petai.repository;

import com.petplatform.feature.petai.entity.PetHealthLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PetHealthLogRepository extends JpaRepository<PetHealthLog, Long> {
    List<PetHealthLog> findTop10ByUserIdAndPetNameIgnoreCaseOrderByCreatedAtDesc(String userId, String petName);
    List<PetHealthLog> findTop20ByUserIdOrderByCreatedAtDesc(String userId);
}
