package com.petplatform.feature.catalog.entity;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "products")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Product {
    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    private String ownerId;
    private String category;
    private String petType;
    private Double price;
    private Double originalPrice;
    private Integer stock;
    private String imageUrl;

    @Column(columnDefinition = "TEXT")
    private String description;

    private String brand;
    private Double rating;
    private Integer reviewCount;

    @Builder.Default
    private String approvalStatus = "APPROVED";

    @OneToMany(mappedBy = "product", cascade = CascadeType.ALL, orphanRemoval = true)
    @JsonManagedReference
    @Builder.Default
    private List<ProductVariant> variants = new ArrayList<>();
}
