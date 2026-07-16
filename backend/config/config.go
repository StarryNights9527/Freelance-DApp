package config

import (
	"bufio"
	"os"
	"strings"
)

type Config struct {
	Port          string
	RPCURL        string
	ContractAddr  string
	PinataJWT     string
	PinataGateway string
	DBPath        string
}

func Load() *Config {
	loadEnvFile(".env")

	return &Config{
		Port:          getEnv("PORT", "8080"),
		RPCURL:        getEnv("SEPOLIA_RPC_URL", ""),
		ContractAddr:  getEnv("CONTRACT_ADDRESS", "0x3d223411D3AA725d54586E881e6cdf7D1711B453"),
		PinataJWT:     getEnv("PINATA_JWT", ""),
		PinataGateway: getEnv("PINATA_GATEWAY", "https://gateway.pinata.cloud"),
		DBPath:        getEnv("DB_PATH", "./data/freelance.db"),
	}
}

func loadEnvFile(filename string) {
	f, err := os.Open(filename)
	if err != nil {
		return
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		if len(parts) != 2 {
			continue
		}
		key := strings.TrimSpace(parts[0])
		val := strings.TrimSpace(parts[1])
		if os.Getenv(key) == "" {
			os.Setenv(key, val)
		}
	}
}

func getEnv(key, defaultVal string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return defaultVal
}
