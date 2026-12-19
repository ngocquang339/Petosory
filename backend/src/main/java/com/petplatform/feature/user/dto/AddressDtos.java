package com.petplatform.feature.user.dto;

import jakarta.validation.constraints.NotBlank;

public final class AddressDtos {
    private AddressDtos() {}

    public record AddressRequest(
            @NotBlank(message = "Tên người nhận không được để trống") String recipientName,
            @NotBlank(message = "Số điện thoại không được để trống") String recipientPhone,
            String province,
            String district,
            String ward,
            @NotBlank(message = "Địa chỉ chi tiết không được để trống") String addressDetail,
            Boolean isDefault
    ) {}
}
