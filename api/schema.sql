CREATE DATABASE IF NOT EXISTS panipuri_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE panipuri_db;

CREATE TABLE IF NOT EXISTS puri_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    meetha_count INT NOT NULL DEFAULT 0 CHECK (meetha_count >= 0 AND meetha_count <= 100),
    meetha_status BOOLEAN NULL,
    khajur_imli_count INT NOT NULL DEFAULT 0 CHECK (khajur_imli_count >= 0 AND khajur_imli_count <= 100),
    khajur_imli_status BOOLEAN NULL,
    pudina_count INT NOT NULL DEFAULT 0 CHECK (pudina_count >= 0 AND pudina_count <= 100),
    pudina_status BOOLEAN NULL,
    hing_count INT NOT NULL DEFAULT 0 CHECK (hing_count >= 0 AND hing_count <= 100),
    hing_status BOOLEAN NULL,
    lemon_count INT NOT NULL DEFAULT 0 CHECK (lemon_count >= 0 AND lemon_count <= 100),
    lemon_status BOOLEAN NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_created_at (created_at)
);
