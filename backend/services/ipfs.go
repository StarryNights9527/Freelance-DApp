package services

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"path/filepath"
	"freelancer-backend/config"
)

const maxFileSize = 50 * 1024 * 1024 // 50MB

type IPFSService struct {
	cfg *config.Config
}

func NewIPFSService(cfg *config.Config) *IPFSService {
	return &IPFSService{cfg: cfg}
}

func (s *IPFSService) UploadFile(file multipart.File, header *multipart.FileHeader) (cid string, err error) {
	if s.cfg.PinataJWT == "" {
		return "", fmt.Errorf("PINATA_JWT not configured")
	}

	if header.Size > maxFileSize {
		return "", fmt.Errorf("文件大小超出限制 (最大 50MB)")
	}

	ext := filepath.Ext(header.Filename)
	allowed := map[string]bool{
		".jpg": true, ".jpeg": true, ".png": true, ".gif": true, ".svg": true,
		".pdf": true, ".doc": true, ".docx": true, ".txt": true, ".md": true,
		".zip": true, ".rar": true, ".mp4": true, ".mov": true,
		".py": true, ".js": true, ".ts": true, ".sol": true, ".go": true,
		".json": true, ".html": true, ".css": true,
	}
	if !allowed[ext] {
		return "", fmt.Errorf("不支持的文件类型: %s", ext)
	}

	body := &bytes.Buffer{}
	writer := multipart.NewWriter(body)

	part, err := writer.CreateFormFile("file", header.Filename)
	if err != nil {
		return "", err
	}

	if _, err := io.Copy(part, file); err != nil {
		return "", err
	}
	writer.Close()

	req, err := http.NewRequest("POST", "https://api.pinata.cloud/pinning/pinFileToIPFS", body)
	if err != nil {
		return "", err
	}

	req.Header.Set("Authorization", "Bearer "+s.cfg.PinataJWT)
	req.Header.Set("Content-Type", writer.FormDataContentType())

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("上传到 Pinata 失败: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		respBody, _ := io.ReadAll(resp.Body)
		return "", fmt.Errorf("Pinata API 错误 (%d): %s", resp.StatusCode, string(respBody))
	}

	var result PinataResponse
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", err
	}

	return result.IPFSHash, nil
}

func (s *IPFSService) GatewayURL(cid string) string {
	return fmt.Sprintf("%s/ipfs/%s", s.cfg.PinataGateway, cid)
}

func (s *IPFSService) IPFSURL(cid string) string {
	return fmt.Sprintf("ipfs://%s", cid)
}
