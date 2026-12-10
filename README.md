# Pani Puri Tracker

A full-stack web application to log daily pani puri consumption across 5 flavours (**Meetha**, **Khajur Imli**, **Pudina**, **Hing**, and **Lemon**) with like/dislike feedback and live analytics histograms.

---

## Project Structure

```text
just-p/
├── .gitignore
├── README.md
├── api/                        # FastAPI + PyMySQL backend
│   ├── app.py                  # API server, DB auto-init, validation & error handlers
│   ├── requirements.txt        # Python dependencies
│   ├── schema.sql              # MySQL database & table definition
│   ├── .env                    # Local environment variables (gitignored)
│   └── .env.example            # Template for environment variables
└── client/                     # React + Vite frontend
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── .env                    # Frontend API base URL (gitignored)
    ├── .env.example            # Template for frontend env vars
    ├── .gitignore
    └── src/
        ├── App.jsx             # 5-flavour entry form, error banner & histograms
        ├── index.css
        └── main.jsx
```

---

## Tech Stack

- **Frontend**: React 19, Vite, ESLint
- **Backend**: FastAPI, Uvicorn, Pydantic, PyMySQL, python-dotenv
- **Database**: MySQL (`panipuri_db`)

---

## Features

1. **5-Flavour Entry Form**:
   - Displays all 5 flavours side-by-side (`Meetha`, `Khajur Imli`, `Pudina`, `Hing`, `Lemon`).
   - Individual number inputs (`0–100`) and `👍 Like` / `👎 Dislike` toggle buttons per flavour.
2. **Overview KPIs & Histograms**:
   - **Overview Cards**: Total Entries, Total Puris, Highest Consumed flavour, Lowest Consumed flavour.
   - **Puris Histogram by Flavour**: Bar chart of total puris and entry count per flavour.
   - **Likes vs Dislikes by Flavour**: Paired green/red bar chart comparing votes per flavour.
   - **Plate Size Histogram**: Distribution of total puris per submission (`1–5`, `6–10`, `11–15`, `16+`).
   - **Flavour Breakdown Table**: Tabular summary of consumed puris, likes, and dislikes.
3. **Strict Error Handling**:
   - Backend returns structured JSON errors (`400`, `422`, `500`, `503`) without leaking internal details.
   - When any API or database error occurs, the frontend hides all dashboard graphs/tables and displays only the error banner with a **Retry** button.

---

## Database Schema (`api/schema.sql`)

Each submission is stored as a single row in `panipuri_db.puri_logs`:

```sql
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
```

- When a flavour's `*_count` is `0`, its `*_status` is stored as `NULL` so unused flavours do not skew like/dislike counts.
- On startup, FastAPI (`init_db()` in `api/app.py`) automatically runs `CREATE DATABASE IF NOT EXISTS` and `CREATE TABLE IF NOT EXISTS` if MySQL is reachable.

---

## API Reference

Base URL: `http://localhost:8000` (or `http://<EC2_PUBLIC_IP>:8000`)

### 1. `GET /puris`

Returns aggregated stats and histogram data from MySQL.

**Response (`200 OK`)**:
```json
{
  "total_entries": 2,
  "total_puris": 29,
  "highest_consumed": {
    "flavour": "Pudina",
    "entries": 2,
    "total_consumed": 12,
    "likes": 2,
    "dislikes": 0
  },
  "lowest_consumed": {
    "flavour": "Hing",
    "entries": 0,
    "total_consumed": 0,
    "likes": 0,
    "dislikes": 0
  },
  "flavour_stats": [
    { "flavour": "Meetha", "entries": 2, "total_consumed": 6, "likes": 2, "dislikes": 0 },
    { "flavour": "Khajur Imli", "entries": 1, "total_consumed": 5, "likes": 1, "dislikes": 0 },
    { "flavour": "Pudina", "entries": 2, "total_consumed": 12, "likes": 2, "dislikes": 0 },
    { "flavour": "Hing", "entries": 0, "total_consumed": 0, "likes": 0, "dislikes": 0 },
    { "flavour": "Lemon", "entries": 2, "total_consumed": 6, "likes": 1, "dislikes": 1 }
  ],
  "plate_size_distribution": [
    { "label": "1–5", "count": 0 },
    { "label": "6–10", "count": 0 },
    { "label": "11–15", "count": 1 },
    { "label": "16+", "count": 1 }
  ]
}
```

### 2. `POST /puris`

Validates and inserts one submission row into `puri_logs`. At least one `*_count` must be greater than `0`.

**Request Body**:
```json
{
  "meetha_count": 4,
  "meetha_status": true,
  "khajur_imli_count": 0,
  "khajur_imli_status": null,
  "pudina_count": 6,
  "pudina_status": true,
  "hing_count": 2,
  "hing_status": false,
  "lemon_count": 3,
  "lemon_status": true
}
```

**Response (`201 Created`)**:
```json
{
  "id": 1,
  "total_puris": 15,
  "message": "Logged!"
}
```

**Error Responses**:
- `400 Bad Request`: `{"detail": "At least one puri count must be greater than 0."}`
- `422 Unprocessable Entity`: `{"detail": "..."}` (validation failure, e.g. count `< 0` or `> 100`)
- `503 Service Unavailable`: `{"detail": "Database unavailable. ..."}` (MySQL connection/query failure)
- `500 Internal Server Error`: `{"detail": "Internal server error. Please check server logs."}`

---

## Local Development Setup

### 1. Environment Variables

**Backend (`api/.env`)** — copy from `api/.env.example`:
```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=panipuri_db
CORS_ORIGINS=*
```

**Frontend (`client/.env`)** — copy from `client/.env.example`:
```env
VITE_API_BASE=http://localhost:8000
```

### 2. Run Backend (`PowerShell`)

```powershell
cd just-p\api
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

*(On Windows, if MSYS2/MinGW Python is first in `PATH`, use standard Windows CPython to create `venv`, e.g. `C:\Users\<user>\AppData\Local\Programs\Python\Python315\python.exe -m venv venv`.)*

- Swagger Docs: `http://localhost:8000/docs`

### 3. Run Frontend (`PowerShell`)

```powershell
cd just-p\client
npm install
npm run dev
```

Other frontend scripts:
```powershell
npm run lint    # Run ESLint
npm run build   # Build production bundle into client/dist/
```

---

## Hosting on AWS EC2 (Backend + MySQL)

### 1. EC2 Security Group Inbound Rules
- **TCP `22`**: SSH (restrict to your IP)
- **TCP `8000`**: FastAPI (or **TCP `80` / `443`** if proxied via Nginx)
- Keep **TCP `3306`** closed to the public; FastAPI connects to MySQL locally via `127.0.0.1`.

### 2. Install & Initialize MySQL on EC2 (Ubuntu)
```bash
sudo apt update
sudo apt install -y mysql-server python3-venv python3-pip
sudo systemctl enable --now mysql

sudo mysql -e "CREATE DATABASE IF NOT EXISTS panipuri_db;"
sudo mysql -e "CREATE USER IF NOT EXISTS 'panipuri_user'@'127.0.0.1' IDENTIFIED BY 'STRONG_PASSWORD';"
sudo mysql -e "GRANT ALL PRIVILEGES ON panipuri_db.* TO 'panipuri_user'@'127.0.0.1'; FLUSH PRIVILEGES;"
sudo mysql < just-p/api/schema.sql
```

### 3. Configure `api/.env` on EC2
```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=panipuri_user
DB_PASSWORD=STRONG_PASSWORD
DB_NAME=panipuri_db
CORS_ORIGINS=http://YOUR_FRONTEND_DOMAIN_OR_IP
```

### 4. Run Backend as a `systemd` Service
```bash
cd just-p/api
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Create `/etc/systemd/system/panipuri-api.service`:
```ini
[Unit]
Description=Pani Puri FastAPI Service
After=network.target mysql.service

[Service]
User=ubuntu
WorkingDirectory=/home/ubuntu/just-p/api
ExecStart=/home/ubuntu/just-p/api/venv/bin/uvicorn app:app --host 0.0.0.0 --port 8000
Restart=always

[Install]
WantedBy=multi-user.target
```

Enable and start the service:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now panipuri-api
sudo systemctl status panipuri-api
```

### 5. Build & Deploy Frontend
1. Update `client/.env` with your EC2 backend URL:
   ```env
   VITE_API_BASE=http://<EC2_PUBLIC_IP>:8000
   ```
2. Build static assets:
   ```bash
   cd just-p/client
   npm install
   npm run build
   ```
3. Serve `client/dist/` using Nginx on EC2, AWS S3 + CloudFront, or any static host.
