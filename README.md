# JanShayak AI (जनसहायक AI)

> **"Report it. Together we fix it."**  
> An AI-assisted, multilingual civic issue reporting and municipal grievance tracking platform built on the **MERN Stack + local Python FastAPI Multimodal AI**.

[![License: ISC](https://img.shields.io/badge/License-ISC-2563EB.svg?style=for-the-badge)](LICENSE)
[![React](https://img.shields.io/badge/React-18.3-61DAFB.svg?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-4.19-000000.svg?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208.4-47A248.svg?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Multimodal%20AI-009688.svg?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)

---

## Table of Contents
1. [Key Features](#key-features)
2. [System Architecture](#system-architecture)
3. [Project Structure](#project-structure)
4. [Prerequisites & Local Setup](#prerequisites--local-setup)
5. [Running the Project](#running-the-project)
6. [Testing & Evaluation](#testing--evaluation)
7. [Implemented vs. Future Roadmap](#implemented-vs-future-roadmap)
8. [Environment Variables](#environment-variables)
9. [License](#license)

---

## Key Features

### Citizen Reporting Experience
- **Zero-Barrier Reporting:** Report anonymously without creating an account, or sign in and toggle **Anonymous (Private)** vs. **Public** identity mode.
- **Trilingual UI & Voice Dictation (`English` | `हिंदी` | `বাংলা`):** Unified **Speak or Type** complaint description box that automatically syncs Web Speech API recognition (`en-IN`, `hi-IN`, `bn-IN`) with the top navbar language selector.
- **Automatic Local Multimodal AI (100% Free, No Paid APIs):** Uploading or capturing a photo (or typing/speaking) automatically runs **YOLOv8n** + **CLIP (`openai/clip-vit-base-patch32`)** + **Multilingual MiniLM (`paraphrase-multilingual-MiniLM-L12-v2`)** to auto-select the issue category, score severity (`High` / `Medium` / `Low`), identify the municipal department, and display explainable AI reasons (with graceful rule-based fallback if the Python service is offline).
- **GPS + Interactive Map Picker:** One-tap device GPS geolocation **plus** an interactive Leaflet + OpenStreetMap modal to place the pin directly at intersections, backed by Nominatim reverse geocoding.
- **Live Duplicate Detection:** Warns citizens in real time if an open complaint in the same category already exists within **100m** (last 14 days), linking duplicates and boosting priority.
- **Instant Complaint Email Draft & Full Submission:** Generates a ready-to-send complaint email (`Open in Email App` / Gmail compose + map link + photo clipboard paste) and supports saving to MongoDB with a unique Tracking ID (`JS-YYYY-XXXXXX`).

### Tracking & Admin Operations
- **Public 5-Stage Tracking (`/track`):** Citizens track status (`submitted`, `forwarded`, `under_review`, `resolved`, `rejected`) with public phone masking.
- **Two-Sided Resolution Verification:** Admins can upload an after-repair proof photo when marking `resolved`; citizens can **Confirm Fixed** or **Reopen** unresolved issues (reopening elevates severity by `+15`).
- **Admin Dashboard (`/admin`):** Protected by JWT + role-based access control (`requireRole('admin')`), featuring analytics charts (`Chart.js`), Explainable AI review (`Accept` / `Override`), grievance dispatch modal, and status escalation controls.

---

## System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                       CLIENT (React 18 + Vite)                          │
│  • ReportForm (Camera/Upload + Unified Voice/Text + Auto-AI + Leaflet)  │
│  • EmailDraftReview (Pre-filled Gmail / mailto: + Clipboard Photo)      │
│  • Track (5-Stage Timeline + Citizen Confirm/Reopen)                    │
│  • Admin (Charts + XAI Review + Grievance Dispatch + Escalation)        │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTP / JSON / Multipart (/api/v1)
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                  API SERVER (Node.js + Express + Mongoose)              │
│  • Auth & RBAC (JWT + bcryptjs)                                         │
│  • Reports Module (Joi validation, Multer upload, Tracking IDs)         │
│  • Services: DepartmentRouter, SeverityScorer, DuplicateDetector,       │
│              Location (Nominatim), Image (Cloudinary / fallback)        │
└──────────────────┬─────────────────────────────┬────────────────────────┘
                   │                             │
                   ▼                             ▼
┌──────────────────────────────────┐  ┌───────────────────────────────────┐
│         MongoDB Database         │  │   AI Microservice (FastAPI/CPU)   │
│  • Reports, Users, Escalation    │  │  • YOLOv8n (Scene object detect)  │
│  • XAI Metadata & Verification   │  │  • CLIP ViT-B/32 (Zero-shot vis)  │
└──────────────────────────────────┘  │  • Multilingual MiniLM-L12-v2     │
                                      └───────────────────────────────────┘
```

---

## Project Structure

```text
JanSahayak Ai/
├── client/                         # React 18 + Vite frontend
│   ├── src/
│   │   ├── app/                    # App shell & router
│   │   ├── components/             # Common UI & Navbar/Footer/LanguageSelector
│   │   ├── constants/              # Issue categories & EN/HI/BN translations
│   │   ├── context/                # AuthContext & LanguageContext
│   │   ├── features/reports/       # ReportForm, VoiceInput, LocationCapture, EmailDraftReview
│   │   ├── pages/                  # Home, Track, Admin, Auth, About, NotFound
│   │   └── services/               # Axios client (api.js)
│   └── package.json
├── server/                         # Node.js + Express backend
│   ├── src/
│   │   ├── config/                 # db.js, env.js, cloudinary.js
│   │   ├── middleware/             # authMiddleware (JWT + RBAC), upload, rateLimiter, errors
│   │   ├── modules/auth/           # Auth model, routes, controller, service
│   │   ├── modules/reports/        # Report model, routes, controller, service, validation
│   │   ├── services/               # aiClient, departmentRouter, severityScorer, duplicateDetector, image, location
│   │   └── utils/                  # ApiError, asyncHandler, generateTrackingId
│   ├── .env.example
│   └── package.json
├── ai-service/                     # Python FastAPI multimodal AI microservice
│   ├── app/
│   │   ├── main.py                 # /health, /analyze, /similarity endpoints
│   │   ├── models_loader.py        # YOLOv8n + CLIP + Multilingual MiniLM loader
│   │   └── fusion_engine.py        # Multimodal score fusion & XAI reasons
│   └── requirements.txt
├── tests/                          # Automated unit, integration & AI eval suites
│   ├── unit/
│   ├── integration/
│   ├── eval/
│   └── runAllTests.js
├── docs/api-spec.md                # REST API documentation
├── .gitignore
├── .gitattributes
├── LICENSE
└── package.json                    # Workspace & root scripts
```

---

## Prerequisites & Local Setup

- **Node.js** v18+ and **npm**
- **MongoDB** running locally (`mongodb://localhost:27017/janshayak_ai`) or MongoDB Atlas URI
- **Python 3.10–3.12** (for the optional local AI microservice)

### 1. Install Node Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
```bash
cp server/.env.example server/.env
```
Update `server/.env` with your MongoDB URI, JWT secret, and (optionally) free Cloudinary credentials.

### 3. Set Up Python AI Microservice
```bash
cd ai-service
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate
pip install -r requirements.txt
cd ..
```
> Pretrained weights (`yolov8n.pt`, CLIP, and `paraphrase-multilingual-MiniLM-L12-v2`) download automatically on first startup.

---

## Running the Project

| Command | Description | URL |
|---|---|---|
| `npm run dev` | Starts Express API + React Vite client | Client: http://localhost:5173 <br> API: http://localhost:5000 |
| `npm run dev:ai` | Starts Python FastAPI AI microservice | AI: http://127.0.0.1:8000 |
| `npm run dev:all` | Starts Server, Client, and AI microservice together | All 3 services |
| `npm run build:client` | Builds production frontend bundle | `client/dist/` |

### Application Links & Default Admin Access
- **Citizen Report Form:** http://localhost:5173/
- **Track Report Status:** http://localhost:5173/track
- **Sign In / Register:** http://localhost:5173/login
- **Admin Dashboard:** http://localhost:5173/admin
- **Backend Health Check:** http://localhost:5000/api/v1/health
- **AI Health Check:** http://127.0.0.1:8000/health

Default seeded Admin credentials (configured via `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`):
- **Admin Email:** `admin@janshayak.gov.in`
- **Admin Password:** `Admin@123`

---

## Testing & Evaluation

Run all unit, integration, and multilingual evaluation test suites from the repository root:

```bash
npm test
```

Test suites live in [tests/runAllTests.js](tests/runAllTests.js) and cover:
- **Unit:** tracking ID entropy, Nominatim location fallback, Joi validation, EN/HI/BN translation parity, email templates & dispatch dossiers, department/severity/duplicate helpers, AI fallback & XAI metadata.
- **Integration:** health check, auth & RBAC, reports API, verified public vs. anonymous modes, 5-stage escalation lifecycle.
- **Eval:** real-world multilingual text benchmark across English, Hindi, Bengali, Hinglish, and Banglish samples (`tests/eval/realWorldDataset.json`).

---

## Implemented vs. Future Roadmap

### Currently Implemented
- [x] Citizen 30-second reporting (anonymous & authenticated public/private toggle)
- [x] Trilingual UI (`English` / `हिंदी` / `বাংলা`) + unified Speak/Type box synced to active language
- [x] Automatic local Multimodal AI (`YOLOv8n` + `CLIP` + `MiniLM`) with XAI reasons & admin review
- [x] GPS + Leaflet map pin picker + Nominatim reverse geocoding
- [x] Geospatial + lexical duplicate detection (`100m` / `14 days`) & rule/ML severity scoring
- [x] Two-sided resolution verification (admin proof upload + citizen confirm/reopen)
- [x] Stage 1 pre-filled complaint email draft (`Open in Email App` / Gmail + clipboard image helper)

### Planned Future Enhancements
- [ ] **MongoDB `Department` Directory & Prioritized Emails:** Replace static presets with an admin-managed database mapping wards/pincodes (e.g., KMC vs. Bidhannagar vs. CESC/WBSEDCL) and Priority 1/2/3 `To:`/`CC:` escalation contacts
- [ ] **Cloudinary Photo URL in Email + Direct `Nodemailer` Sending:** Inject HTTPS Cloudinary photo links directly into email drafts and support 1-click backend SMTP sending with photo attachments
- [ ] **Intersection Road-Snapping:** Snap coordinates to nearby road names at multi-road crossings
- [ ] **Custom Civic Defect YOLO Training & Visual Verification:** Fine-tune YOLOv8 on Indian civic defects and automate before/after resolution photo comparison

---

## Environment Variables

Copy [server/.env.example](server/.env.example) to `server/.env` (note that `server/.env` is ignored by `.gitignore` and never committed):

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://localhost:27017/janshayak_ai
JWT_SECRET=replace_with_a_strong_random_jwt_secret
AI_SERVICE_URL=http://127.0.0.1:8000
ADMIN_EMAIL=admin@janshayak.gov.in
ADMIN_PASSWORD=Admin@123
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

---

## License

Licensed under the **ISC License** — see [LICENSE](LICENSE).
