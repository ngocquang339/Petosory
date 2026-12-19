package com.petplatform.feature.petai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.petplatform.feature.petai.dto.PetAiDtos.*;
import com.petplatform.feature.petai.entity.PetHealthLog;
import com.petplatform.feature.petai.repository.PetHealthLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class PetAiService {

    private static final String DISCLAIMER =
            "Kết quả từ Trợ lý AI chỉ mang tính chất tham khảo, không thay thế chẩn đoán của bác sĩ thú y.";

    private final PetHealthLogRepository logRepository;
    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${app.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${app.gemini.model:gemini-2.0-flash}")
    private String geminiModel;

    @Transactional
    public PetAiAnalysisResult analyzeDailyHealth(String userId, PetDailyCheckInRequest req) {
        List<PetHealthLog> history = logRepository
                .findTop10ByUserIdAndPetNameIgnoreCaseOrderByCreatedAtDesc(userId, req.petName().trim());

        PetAiAnalysisResult analysis = callGeminiOrFallback(req, history);

        String serialized;
        try {
            serialized = objectMapper.writeValueAsString(analysis);
        } catch (Exception ex) {
            serialized = "{}";
        }

        PetHealthLog saved = logRepository.save(PetHealthLog.builder()
                .userId(userId)
                .petName(req.petName().trim())
                .species(req.species())
                .age(req.age())
                .appetite(req.appetite())
                .activity(req.activity())
                .sleepQuality(req.sleepQuality())
                .digestion(req.digestion())
                .mood(req.mood())
                .symptoms(req.symptoms())
                .notes(req.notes())
                .mentalHealthStatus(analysis.mentalHealthStatus())
                .riskLevel(analysis.riskLevel())
                .aiResultJson(serialized)
                .build());

        return new PetAiAnalysisResult(
                saved.getId(),
                saved.getPetName(),
                analysis.mentalHealthStatus(),
                analysis.mentalHealthSummary(),
                analysis.riskLevel(),
                analysis.physicalConditionSummary(),
                analysis.recommendations(),
                analysis.suggestedService(),
                DISCLAIMER,
                analysis.source()
        );
    }

    public List<PetHealthLog> getHistory(String userId) {
        return logRepository.findTop20ByUserIdOrderByCreatedAtDesc(userId);
    }

    private PetAiAnalysisResult callGeminiOrFallback(PetDailyCheckInRequest req, List<PetHealthLog> history) {
        if (geminiApiKey == null || geminiApiKey.isBlank()) {
            return buildRuleBasedAnalysis(req, history);
        }

        try {
            String prompt = buildPrompt(req, history);
            String url = String.format(
                    "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s",
                    geminiModel, geminiApiKey
            );

            Map<String, Object> body = Map.of(
                    "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                    "generationConfig", Map.of("responseMimeType", "application/json")
            );

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            ResponseEntity<String> res = restTemplate.postForEntity(
                    url, new HttpEntity<>(body, headers), String.class);

            JsonNode root = objectMapper.readTree(res.getBody());
            String text = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
            JsonNode parsed = objectMapper.readTree(text);

            List<String> recs = new ArrayList<>();
            if (parsed.has("recommendations") && parsed.get("recommendations").isArray()) {
                parsed.get("recommendations").forEach(n -> recs.add(n.asText()));
            }

            return new PetAiAnalysisResult(
                    null,
                    req.petName(),
                    parsed.path("mentalHealthStatus").asText("Ổn định"),
                    parsed.path("mentalHealthSummary").asText(""),
                    parsed.path("riskLevel").asText("LOW"),
                    parsed.path("physicalConditionSummary").asText(""),
                    recs,
                    parsed.path("suggestedService").asText("Tắm thư giãn & kiểm tra da lông định kỳ"),
                    DISCLAIMER,
                    "GEMINI"
            );
        } catch (Exception ex) {
            log.warn("Gemini call failed, using fallback analysis: {}", ex.getMessage());
            return buildRuleBasedAnalysis(req, history);
        }
    }

    private String buildPrompt(PetDailyCheckInRequest req, List<PetHealthLog> history) {
        StringBuilder sb = new StringBuilder();
        sb.append("Bạn là trợ lý bác sĩ thú y AI của Petosory. Hãy phân tích tình trạng hôm nay của thú cưng và trả về JSON với các field: ");
        sb.append("mentalHealthStatus, mentalHealthSummary, riskLevel (LOW|MONITOR|VET_URGENT), physicalConditionSummary, recommendations (array string), suggestedService.\n");
        sb.append(String.format("Thông tin hôm nay: Tên=%s, Loài=%s, Tuổi=%s, Ăn uống=%s, Vận động=%s, Giấc ngủ=%s, Tiêu hóa=%s, Tâm trạng=%s, Triệu chứng=%s, Ghi chú=%s.\n",
                req.petName(), req.species(), req.age(), req.appetite(), req.activity(),
                req.sleepQuality(), req.digestion(), req.mood(), req.symptoms(), req.notes()));

        if (!history.isEmpty()) {
            sb.append("Lịch sử gần đây:\n");
            for (int i = 0; i < Math.min(3, history.size()); i++) {
                PetHealthLog h = history.get(i);
                sb.append(String.format("- %s: mood=%s, risk=%s, symptoms=%s\n",
                        h.getCreatedAt(), h.getMood(), h.getRiskLevel(), h.getSymptoms()));
            }
        }
        return sb.toString();
    }

    private PetAiAnalysisResult buildRuleBasedAnalysis(PetDailyCheckInRequest req, List<PetHealthLog> history) {
        String symptoms = req.symptoms() != null ? req.symptoms().toLowerCase() : "";
        boolean urgent = "refused".equalsIgnoreCase(req.appetite())
                || "diarrhea".equalsIgnoreCase(req.digestion())
                || symptoms.contains("sốt")
                || symptoms.contains("nôn")
                || symptoms.contains("co giật")
                || symptoms.contains("khó thở");

        boolean monitor = !urgent && (
                "reduced".equalsIgnoreCase(req.appetite())
                || "lethargic".equalsIgnoreCase(req.activity())
                || "restless".equalsIgnoreCase(req.sleepQuality())
                || "soft".equalsIgnoreCase(req.digestion())
                || !symptoms.isBlank()
        );

        String riskLevel = urgent ? "VET_URGENT" : (monitor ? "MONITOR" : "LOW");

        String mentalStatus;
        String mentalSummary;
        if ("anxious".equalsIgnoreCase(req.mood()) || "stressed".equalsIgnoreCase(req.mood())) {
            mentalStatus = "Căng thẳng / Lo âu";
            mentalSummary = "Bé có dấu hiệu căng thẳng tâm lý; nên giữ không gian yên tĩnh, vuốt ve nhẹ và tránh thay đổi môi trường đột ngột.";
        } else if ("sad".equalsIgnoreCase(req.mood()) || "lethargic".equalsIgnoreCase(req.activity())) {
            mentalStatus = "Hơi ủ rũ";
            mentalSummary = "Mức độ tương tác giảm nhẹ; cần theo dõi thêm nhiệt độ cơ thể và cảm giác thèm ăn trong 24 giờ tới.";
        } else {
            mentalStatus = "Tích cực & Ổn định";
            mentalSummary = "Tinh thần của bé ổn định, phản hồi tốt với sinh hoạt hằng ngày.";
        }

        String physicalSummary = urgent
                ? "Phát hiện dấu hiệu cảnh báo cao (bỏ ăn, rối loạn tiêu hóa nặng hoặc triệu chứng cấp). Khuyến nghị đưa bé đến phòng khám thú y gần nhất để kiểm tra trực tiếp."
                : monitor
                ? "Thể trạng có vài chỉ số cần theo dõi thêm (ăn ít, hơi mệt hoặc triệu chứng nhẹ). Nên quan sát liên tục 24–48 giờ."
                : "Các chỉ số ăn uống, vận động, giấc ngủ và tiêu hóa hôm nay ở mức bình thường.";

        if (!history.isEmpty()) {
            physicalSummary += String.format(" (Đã đối chiếu với %d bản ghi gần nhất của bé %s.)", history.size(), req.petName());
        }

        List<String> recs = new ArrayList<>();
        recs.add("Đảm bảo nước sạch luôn sẵn sàng và theo dõi lượng nước uống trong ngày.");
        if (urgent) {
            recs.add("Đặt lịch khám thú y trên Pet Map ngay hoặc liên hệ bác sĩ nếu triệu chứng kéo dài.");
        } else if (monitor) {
            recs.add("Chia nhỏ bữa ăn dễ tiêu hóa và ghi nhận lại tình trạng bé vào cuối ngày.");
        } else {
            recs.add("Duy trì lịch vận động nhẹ nhàng và chăm sóc lông/da định kỳ.");
        }

        String suggestedService = urgent
                ? "Khám tổng quát tại Phòng khám Thú y gần bạn trên Pet Map"
                : "Tắm thư giãn & Kiểm tra da lông tại Spa Petosory";

        return new PetAiAnalysisResult(
                null,
                req.petName(),
                mentalStatus,
                mentalSummary,
                riskLevel,
                physicalSummary,
                recs,
                suggestedService,
                DISCLAIMER,
                "RULE_BASED_FALLBACK"
        );
    }
}
