package com.petplatform.common.storage;

import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class UploadsController {

    private final FileStorageService fileStorageService;

    @PostMapping("/api/uploads")
    public ResponseEntity<Map<String, String>> upload(@RequestParam("file") MultipartFile file) {
        String url = fileStorageService.storeFile(file);
        String contentType = file.getContentType() != null ? file.getContentType() : "";
        String mediaType = contentType.startsWith("video/") ? "VIDEO" : "IMAGE";
        return ResponseEntity.ok(Map.of("url", url, "mediaType", mediaType));
    }

    @GetMapping("/uploads/{filename:.+}")
    public ResponseEntity<Resource> serveFile(@PathVariable String filename) {
        Resource resource = fileStorageService.loadAsResource(filename);
        String mime = "application/octet-stream";
        try {
            String probed = Files.probeContentType(resource.getFile().toPath());
            if (probed != null) mime = probed;
        } catch (Exception ignored) {
        }
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(mime))
                .body(resource);
    }
}
