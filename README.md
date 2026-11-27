# Vision Shield — AI-Powered Retinal Screening Platform

**Vision Shield** is an AI-assisted bilateral retinal fundus screening web application designed to evaluate Left Eye (OS) and Right Eye (OD) fundus photographs for potential signs of major vision-threatening conditions:

- **Diabetic Retinopathy (DR)** — Retinal vascular changes, hemorrhages, and exudates.
- **Age-related Macular Degeneration (AMD)** — Macular drusen deposits and pigmentary variations.
- **Glaucoma** — Optic nerve head morphology and cup-to-disc patterns.

> **Medical Disclaimer:** Vision Shield is a research and educational screening aid, not a cleared or approved diagnostic medical device. AI-generated probability scores are preliminary screening estimates only and do not replace a comprehensive eye examination by a qualified ophthalmologist.

---

## Features

- **Bilateral Retinal Screening Workflow:** Dedicated Left Eye (OS) and Right Eye (OD) drag-and-drop and file browser uploaders with live previews, file metadata, replace/remove controls, and a built-in sample fundus pair.
- **Independent Per-Eye AI Evaluation:** Three EfficientNet-B0 deep learning classifiers (exported to ONNX) evaluate each eye independently at `384×384` RGB resolution.
- **Clear Clinical Results & Risk Tiers:**
  - Overall **REFER / NORMAL** screening decision based on a `50%` (`0.50`) threshold.
  - Per-eye probability progress bars categorized into **Below Threshold** (`< 50%`), **Moderate Signal** (`50% – 74%`), and **High Signal** (`≥ 75%`).
  - **Screening Summary** highlighting peak condition probabilities across both eyes.
  - **Bilateral Image Review Modal** for side-by-side inspection of uploaded fundus photographs.
- **Care Recommendations & Precautions:** Condition-specific next steps, urgency indicators, and preventive eye care checklists.
- **Live Server Health & Preferences:** Built-in `/api/health` status check, customizable practitioner display profile, and probability precision settings.
- **Unified Local Server & Vercel Services Support:** Runs as a single Flask server locally (`http://localhost:5000`) and deploys cleanly to Vercel using multi-service routing (`frontend` + `backend`).

---

## Tech Stack

- **Frontend:** Vanilla HTML5, CSS3 (custom healthcare design system), JavaScript (ES Modules), `Inter` & `JetBrains Mono` typography
- **Backend:** Python, Flask, Flask-CORS
- **AI Inference:** ONNX Runtime (`onnxruntime`), NumPy, Pillow (`EfficientNet-B0` classifiers in `.onnx` format; original `.pth` PyTorch weights retained locally)
- **Deployment:** Vercel Services (`vercel.json`)

---

## Project Structure

```text
Vision_shield/
├── backend/
│   ├── app.py                  # Flask server & API routes (/api/analyze, /api/health)
│   ├── model_loader.py         # ONNX Runtime preprocessing, inference & guidance logic
│   ├── requirements.txt        # Backend Python dependencies
│   └── models/
│       ├── odir_dr_model.onnx
│       ├── odir_amd_model.onnx
│       ├── odir_glaucoma_model.onnx
│       └── *.pth               # Local PyTorch checkpoints (excluded from Vercel via .vercelignore)
├── frontend/
│   ├── index.html              # Application shell & all views
│   ├── styles.css              # Design tokens, components & responsive layout
│   ├── js/
│   │   ├── app.js              # Routing, upload handling, image resizing & API calls
│   │   ├── components.js       # Results, Recommendations & Dashboard renderers
│   │   └── state.js            # App state, clinical metadata & threshold helpers
│   └── assets/                 # Logo, practitioner avatar & sample fundus images
├── requirements.txt            # Root Python dependencies
├── vercel.json                 # Vercel Services routing (frontend + backend)
└── .vercelignore               # Excludes .pth weights and local dev files from Vercel builds
```

---

## API Endpoints

### `GET /api/health`
Returns server health and loaded model count.
```json
{
  "status": "healthy",
  "models_loaded": 3
}
```

### `POST /api/analyze`
Accepts `multipart/form-data` with `left_eye` and `right_eye` image files, processes them in memory, and returns per-eye probabilities, overall `REFER` / `NORMAL` diagnosis, recommendations, and precautions.

---

## Running Locally

1. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```
2. **Start the unified server:**
   ```bash
   python backend/app.py
   ```
3. **Open in browser:**
   Navigate to `http://localhost:5000`.

---

## Deploying to Vercel

This repository is configured for **Vercel Services** via [vercel.json](vercel.json):
- `frontend` serves the static UI at `/(.*)`.
- `backend` serves the Flask + ONNX Runtime API at `/api/(.*)`.
- `.vercelignore` excludes the `.pth` checkpoints so only the lightweight `.onnx` models (~45.8 MB total) are bundled, keeping the deployment well within Vercel's serverless size limits.
- Client-side resizing in `frontend/js/app.js` keeps image uploads well below Vercel's 4.5 MB request payload limit.

To deploy:
1. Import `shmungus05/VisionShield` in [vercel.com/new](https://vercel.com/new) (or run `vercel --prod` from the project root).
2. Click **Deploy**.
