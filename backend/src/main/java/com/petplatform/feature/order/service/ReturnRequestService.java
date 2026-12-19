package com.petplatform.feature.order.service;

import com.petplatform.common.exception.ApiException;
import com.petplatform.feature.order.entity.Order;
import com.petplatform.feature.order.entity.ReturnRequest;
import com.petplatform.feature.order.repository.OrderRepository;
import com.petplatform.feature.order.repository.ReturnRequestRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ReturnRequestService {

    private final ReturnRequestRepository returnRepository;
    private final OrderRepository orderRepository;
    private final OrderService orderService;

    @Transactional
    public ReturnRequest createRequest(String userId, ReturnRequest req) {
        Order order = orderRepository.findById(req.getOrderId())
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy đơn hàng"));

        if (!userId.equals(order.getUserId())) {
            throw ApiException.forbidden("Bạn không có quyền gửi yêu cầu cho đơn này");
        }

        req.setId(null);
        req.setUserId(userId);
        req.setStatus("REQUESTED");
        if (req.getRequestedAmount() == null) {
            req.setRequestedAmount(order.getTotalAmount());
        }
        return returnRepository.save(req);
    }

    public List<ReturnRequest> getMyRequests(String userId) {
        return returnRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    public List<ReturnRequest> getAllRequests() {
        return returnRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public ReturnRequest decideRequest(Long id, String actorId, String decision, String note) {
        ReturnRequest req = returnRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy yêu cầu đổi/trả"));

        String normalized = decision != null ? decision.trim().toUpperCase() : "APPROVED";
        if (!"APPROVED".equals(normalized) && !"REJECTED".equals(normalized) && !"COMPLETED".equals(normalized)) {
            throw ApiException.badRequest("Trạng thái xử lý không hợp lệ");
        }

        req.setStatus(normalized);
        req.setDecidedBy(actorId);
        req.setResolutionNote(note);

        if ("APPROVED".equals(normalized) || "COMPLETED".equals(normalized)) {
            orderRepository.findById(req.getOrderId()).ifPresent(order -> {
                orderService.cancelOrderAndReleaseStock(order, actorId, "Chấp thuận hoàn trả: " + req.getReason());
                order.setStatus("REFUNDED");
                order.setPaymentStatus("REFUNDED");
                orderRepository.save(order);
            });
        }

        return returnRepository.save(req);
    }
}
