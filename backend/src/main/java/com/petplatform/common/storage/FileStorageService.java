package com.petplatform.common.storage;

import com.petplatform.common.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

@Service
public class FileStorageService {

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".jpg", ".jpeg", ".png", ".webp", ".gif", ".mp4", ".webm", ".mov"
    );

    private final Path uploadRoot;

    public FileStorageService(@Value("${app.upload.dir:uploads}") String uploadDir) throws IOException {
        this.uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(this.uploadRoot);
    }

    public String storeFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("File tải lên trống");
        }
        String original = file.getOriginalFilename() != null ? file.getOriginalFilename() : "file";
        int dotIdx = original.lastIndexOf('.');
        String ext = dotIdx >= 0 ? original.substring(dotIdx).toLowerCase() : "";
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw ApiException.badRequest("Định dạng file không được hỗ trợ: " + ext);
        }

        String storedName = UUID.randomUUID().toString().replace("-", "") + ext;
        Path target = this.uploadRoot.resolve(storedName).normalize();
        if (!target.startsWith(this.uploadRoot)) {
            throw ApiException.badRequest("Đường dẫn file không hợp lệ");
        }

        try {
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            return "/uploads/" + storedName;
        } catch (IOException ex) {
            throw new IllegalStateException("Không thể lưu file: " + ex.getMessage(), ex);
        }
    }

    public Resource loadAsResource(String filename) {
        try {
            Path filePath = this.uploadRoot.resolve(filename).normalize();
            if (!filePath.startsWith(this.uploadRoot)) {
                throw ApiException.badRequest("Tên file không hợp lệ");
            }
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw ApiException.notFound("Không tìm thấy file");
            }
            return resource;
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw ApiException.notFound("Không thể đọc file");
        }
    }
}
