package com.petplatform.feature.spa.controller;

import com.petplatform.feature.spa.entity.Spa;
import com.petplatform.feature.spa.repository.SpaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/pet-map")
@RequiredArgsConstructor
public class PetMapController {

    private final SpaRepository spaRepository;

    @GetMapping("/locations")
    public ResponseEntity<List<Spa>> getLocations(@RequestParam(defaultValue = "all") String city) {
        if (!city.equalsIgnoreCase("all")) {
            return ResponseEntity.ok(spaRepository.findByCity(city));
        }
        return ResponseEntity.ok(spaRepository.findAll());
    }
}
