package com.petplatform.feature.spa.repository;

import com.petplatform.feature.spa.entity.Spa;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SpaRepository extends JpaRepository<Spa, String> {
    List<Spa> findByCity(String city);
    List<Spa> findByNameContainingIgnoreCase(String name);
}
