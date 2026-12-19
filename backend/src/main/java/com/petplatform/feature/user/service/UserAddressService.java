package com.petplatform.feature.user.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.feature.user.dto.AddressDtos.AddressRequest;
import com.petplatform.feature.user.entity.UserAddress;
import com.petplatform.feature.user.repository.UserAddressRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserAddressService {

    private final UserAddressRepository addressRepository;

    public List<UserAddress> getAddresses(String userId) {
        return addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(userId);
    }

    @Transactional
    public UserAddress createAddress(String userId, AddressRequest req) {
        List<UserAddress> existing = addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(userId);
        boolean shouldBeDefault = Boolean.TRUE.equals(req.isDefault()) || existing.isEmpty();

        if (shouldBeDefault) {
            clearDefault(existing);
        }

        UserAddress address = UserAddress.builder()
                .userId(userId)
                .recipientName(req.recipientName().trim())
                .recipientPhone(req.recipientPhone().trim())
                .province(req.province())
                .district(req.district())
                .ward(req.ward())
                .addressDetail(req.addressDetail().trim())
                .isDefault(shouldBeDefault)
                .build();

        return addressRepository.save(address);
    }

    @Transactional
    public UserAddress updateAddress(String userId, Long id, AddressRequest req) {
        UserAddress address = addressRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy địa chỉ"));

        if (Boolean.TRUE.equals(req.isDefault()) && !Boolean.TRUE.equals(address.getIsDefault())) {
            clearDefault(addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(userId));
        }

        address.setRecipientName(req.recipientName().trim());
        address.setRecipientPhone(req.recipientPhone().trim());
        address.setProvince(req.province());
        address.setDistrict(req.district());
        address.setWard(req.ward());
        address.setAddressDetail(req.addressDetail().trim());
        if (req.isDefault() != null) {
            address.setIsDefault(req.isDefault());
        }

        return addressRepository.save(address);
    }

    @Transactional
    public UserAddress setDefault(String userId, Long id) {
        UserAddress target = addressRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy địa chỉ"));

        clearDefault(addressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(userId));
        target.setIsDefault(true);
        return addressRepository.save(target);
    }

    @Transactional
    public void deleteAddress(String userId, Long id) {
        UserAddress address = addressRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy địa chỉ"));
        addressRepository.delete(address);
    }

    private void clearDefault(List<UserAddress> addresses) {
        for (UserAddress a : addresses) {
            if (Boolean.TRUE.equals(a.getIsDefault())) {
                a.setIsDefault(false);
                addressRepository.save(a);
            }
        }
    }
}
