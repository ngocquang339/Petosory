package com.petplatform.feature.user.repository;

import com.petplatform.feature.user.entity.UserAddress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserAddressRepository extends JpaRepository<UserAddress, Long> {
    List<UserAddress> findByUserIdOrderByIsDefaultDescCreatedAtDesc(String userId);
    Optional<UserAddress> findByIdAndUserId(Long id, String userId);
}
