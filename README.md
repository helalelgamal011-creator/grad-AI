# Grad AI — Local Educational Assistant

**Grad AI** is a local-first, privacy-focused bilingual (Egyptian Arabic & English) educational AI assistant built for university students. It runs entirely on local hardware (including 8 GB RAM CPU-only machines), grounds answers in course textbooks and uploaded lecture PDFs via hybrid Retrieval-Augmented Generation (RAG), and supports colloquial Egyptian Arabic, voice queries, image OCR, and on-demand PDF diagram explanations.

> This repository is designed to run **locally only** (no cloud deployment or external inference APIs required).

| [Features (`docs/FEATURES.md`)](docs/FEATURES.md) | [Schedule (`docs/PLAN.md`)](docs/PLAN.md) | [Task Checklist (`docs/TASKS.md`)](docs/TASKS.md) | [Team & Ownership (`docs/TEAM.md`)](docs/TEAM.md) |
| :---: | :---: | :---: | :---: |

---

## Implemented Features

- **Core Agent & Hybrid RAG (`src/agent.mjs`, `src/ingest.mjs`, `src/rag/chunker.mjs`)**
  - Combines dense vector search (`bge-m3` cosine similarity) with BM25 keyword search across local college textbooks (`data/college/`) and user-uploaded PDFs (`data/uploads/`).
  - Automatically appends verified source citations (book/document name and page number) when retrieval confidence meets the threshold.
  - Supports **Fast** (`fast`) and **Deep** (`deep`) answering modes, interactive terminal chat (`npm run chat`), and batch evaluation (`node src/agent.mjs --file <path>`).
  - Streams responses over NDJSON (`POST /api/chat`) with live abort/stop support and a single heavy-job lock in `src/server.mjs` to stay within 8 GB RAM limits.
- **Bilingual Web UI (`src/client/`)**
  - React + Vite RTL/LTR chat interface with live token streaming, markdown formatting, collapsible retrieved-passage inspection, and stop-generation controls.
  - Header with live Ollama status check (`/api/status`), local model selector, Fast/Deep mode toggle, and clear-chat button.
  - Welcome screen with starter prompt cards, auto-resizing composer, image OCR modal (`VisionModal`), and PDF document manager (`PdfModal`) with scope switching (uploaded PDFs vs. uploaded + college books).
  - Includes a zero-build fallback HTML page (`public/index.html`) served automatically if `dist/` has not been built.
- **Egyptian Dialect Adaptation (`src/dialect/`)**
  - Zero-dependency Egyptian Arabic query cleaner (`cleaner.mjs`) and colloquial/transliteration lexicon (`dictionary.mjs`) that normalizes informal phrasing while preserving English technical terms verbatim.
  - Automatically detects input language/dialect and replies in matching Egyptian Arabic, Modern Standard Arabic, or English.
  - Evaluated with a 100-sentence benchmark (`eval/dialect-eval.mjs`, `eval/dialect-testset.json`).
- **Local Voice Input (`src/voice/transcribe.mjs`)**
  - Browser microphone recording with live timer and cancellation (`POST /api/transcribe/cancel`).
  - Converts recorded audio to 16 kHz mono PCM WAV via `ffmpeg`, unloads active Ollama models to free RAM, transcribes locally with `whisper-cli` (`POST /api/transcribe`), and passes the transcript through the Egyptian dialect cleaner.
- **Image OCR & Local PDF Pipeline (`src/vision/`, `src/pdf/`)**
  - Two-pass bilingual (`ara+eng`) `tesseract.js` OCR with `ffmpeg` downscaling (max 1024 px) and adaptive preprocessing (`src/vision/preprocess.mjs`) via `POST /api/vision`.
  - Multi-page PDF upload (`POST /api/pdf/upload`, default limits: 25 MB, 50 pages, up to 20 OCR pages), native `pdfjs-dist` extraction with selective per-page Tesseract OCR rendered via `@napi-rs/canvas`, `bge-m3` chunk indexing, page previews (`GET /api/pdf/:id/page/:page/preview`), and on-demand single-page diagram explanation using a local Ollama vision model (`POST /api/pdf/:id/explain-diagram`, default `qwen3.5:2b`).
  - Verified with automated evaluation scripts (`eval/vision-eval.mjs`, `eval/pdf-eval.mjs`).

### Planned Features (Not Yet Implemented)

- Optional spoken audio response playback (local Text-to-Speech / TTS).
- Formal 20-sentence Egyptian Arabic spoken benchmark and WER/CER accuracy report.
- Full end-to-end multimodal regression suite across all integrated tracks.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend & Agent** | Node.js (ESM, native `node:http` server, zero web framework dependencies) |
| **Frontend** | React 19, Vite 8, Framer Motion, Lucide React, custom RTL/LTR CSS |
| **Local LLMs & Embeddings** | Ollama (`qwen3.5:2b`, `qwen3.5:4b`, `bge-m3`) |
| **PDF & Vision / OCR** | `pdfjs-dist`, `@napi-rs/canvas`, `tesseract.js` (`ara` + `eng`) |
| **Voice & Media** | `ffmpeg` / `ffprobe` (CLI), `whisper.cpp` (`whisper-cli` + GGML model) |

---

## Screenshots

> Add screenshots to [`docs/screenshots/`](docs/screenshots/README.md) using the filenames below.

### Welcome Screen & Mode Controls
![Welcome screen and starter cards](docs/screenshots/welcome-home.png)

### Bilingual Chat & Textbook Citations
![Bilingual RAG chat with source citations](docs/screenshots/chat-rag-citations.png)

### PDF Upload Manager & Diagram Explanation
![Uploaded PDF manager and diagram explanation](docs/screenshots/pdf-upload-diagram.png)

### Voice Input & Image OCR
![Voice recording and image OCR attachment](docs/screenshots/voice-and-vision.png)

---

## Prerequisites & Local Models

1. **Node.js**: v18+ (v20+ recommended) and `npm`.
2. **Ollama**: Installed and running locally at `http://localhost:11434`. Pull the required local models:
   ```bash
   # Default chat model & on-demand PDF diagram vision model
   ollama pull qwen3.5:2b

   # Optional larger model for Deep mode
   ollama pull qwen3.5:4b

   # Dense vector embedding model for textbook & PDF RAG
   ollama pull bge-m3
   ```
3. **FFmpeg & FFprobe** (on `PATH`):
   - Required for voice audio conversion (`/api/transcribe`) and image downscaling (`/api/vision`).
   - Verify with `ffmpeg -version` and `ffprobe -version`.
4. **Whisper.cpp (`whisper-cli`) + GGML Model** *(required only for voice transcription)*:
   - Build or download `whisper-cli` from `whisper.cpp` and a GGML Whisper model (e.g., `ggml-medium-q5_0.bin`).
   - Set `WHISPER_BIN` and `WHISPER_MODEL` to their local paths before starting the server (the hardcoded fallback paths in `src/voice/transcribe.mjs` point to `E:\gradAI\whisper\Release\...`).
5. **Tesseract OCR Language Data** *(downloaded automatically on first OCR run)*:
   - `tesseract.js` fetches `ara.traineddata` and `eng.traineddata` on first use and caches them locally under `data/models/tesseract/` (override with `TESSERACT_CACHE_DIR`).

---

## Setup & Run Steps (Fresh Clone)

### 1. Clone and install dependencies

```bash
git clone <repo-url>
cd agent
npm install
```

### 2. Start Ollama and verify local models

```bash
curl http://localhost:11434/api/tags
```

Make sure `qwen3.5:2b` and `bge-m3` (and optionally `qwen3.5:4b`) appear in the response.

### 3. (Optional) Index college textbooks for RAG

Course textbooks are gitignored for copyright reasons. To enable textbook RAG:

1. Copy your textbook PDFs into `data/college/`.
2. Run the ingestion script:
   ```bash
   npm run ingest
   ```
   This builds `data/college/index.json`, `data/college/embeddings.f32`, and `data/college/embeddings.json`.
3. To rebuild embeddings only without re-parsing PDFs:
   ```bash
   node src/ingest.mjs --embed-only
   ```

See [`data/college/README.md`](data/college/README.md) for details.

### 4. Build and run the Web UI (Local Production Mode)

```bash
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Run in Development Mode (Vite HMR)

Run the backend and Vite dev server in two terminals:

```bash
# Terminal 1 — Backend API (http://127.0.0.1:3000)
npm run dev:server

# Terminal 2 — React + Vite frontend (http://localhost:5173, proxies /api -> :3000)
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### 6. Run the Terminal CLI Agent

```bash
npm run chat
```

Type `/bye` to exit.

### 7. Run Evaluation Scripts (Optional)

```bash
# Egyptian dialect normalization benchmark
node eval/dialect-eval.mjs qwen3.5:2b --cleaner

# Two-pass Tesseract vision OCR benchmark
node eval/vision-eval.mjs --two-pass

# End-to-end PDF extraction, OCR, and RAG verification (add --with-diagram for vision)
node eval/pdf-eval.mjs
```

---

## Configuration (Environment Variables)

Environment variables are read directly from `process.env` (set them in your shell or pass `--env-file=.env` on Node 20.6+).

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Local HTTP server port |
| `HOST` | `127.0.0.1` | Server bind address (`0.0.0.0` for LAN access) |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama API base URL |
| `OLLAMA_MODEL` | `qwen3.5:2b` | Default chat model |
| `EMBED_MODEL` | `bge-m3` | Ollama embedding model for RAG |
| `MIN_SIM` | `0.45` | Minimum cosine similarity for passage retrieval |
| `MIN_CITATION_SIM` | `0.55` | Minimum similarity to append a college book citation |
| `CHAT_KEEP_ALIVE` | *(Ollama default)* | Ollama `keep_alive` for chat requests |
| `EMBED_KEEP_ALIVE` | `2m` (low RAM) / `15m` | Ollama `keep_alive` for `bge-m3` |
| `LOW_RAM_MODE` | *(auto <= 9 GB)* | Force low-RAM batching & model unloading (`1` / `0`) |
| `WHISPER_BIN` | `E:\gradAI\whisper\Release\whisper-cli.exe` | Path to `whisper-cli` binary |
| `WHISPER_MODEL` | `E:\gradAI\whisper\Release\ggml-medium-q5_0.bin` | Path to GGML Whisper model file |
| `VISION_MODEL` | `qwen3.5:2b` | Ollama vision model (used for diagram explanation & optional Ollama vision eval) |
| `DIAGRAM_VISION_MODEL` | `VISION_MODEL` (`qwen3.5:2b`) | Override vision model for PDF diagram explanations |
| `TESSERACT_CACHE_DIR` | `data/models/tesseract` | Local cache directory for Tesseract `.traineddata` files |
| `MAX_PDF_BYTES` | `26214400` (25 MB) | Maximum uploaded PDF file size |
| `MAX_PDF_PAGES` | `50` | Maximum pages per uploaded PDF |
| `MAX_OCR_PAGES` | `20` | Maximum pages sent to Tesseract OCR per PDF |
| `PDF_UPLOADS_DIR` | `data/uploads` | Storage directory for uploaded PDFs and their indexes |

---

## Folder Structure

```text
agent/
├── index.html                      # Vite HTML entry point (RTL Arabic)
├── vite.config.mjs                 # Vite config (React plugin, /api proxy to :3000)
├── package.json                    # Scripts and dependencies
├── package-lock.json               # Dependency lockfile
├── .gitignore                      # Ignores node_modules, dist, .env, books, uploads, OCR cache
├── CONTRIBUTING.md                 # Branching & PR workflow
├── README.md                       # Project documentation
├── .github/
│   └── pull_request_template.md
├── public/
│   └── index.html                  # Standalone fallback HTML UI (used when dist/ is absent)
├── src/
│   ├── agent.mjs                   # Agent loop, hybrid RAG, dialect reply tuning, CLI
│   ├── server.mjs                  # Native HTTP server, NDJSON streaming, multimodal API routes
│   ├── ingest.mjs                  # College textbook PDF chunking & bge-m3 embedding script
│   ├── rag/
│   │   └── chunker.mjs             # Shared text chunker & Ollama embedding helpers
│   ├── dialect/
│   │   ├── cleaner.mjs             # Zero-dependency Egyptian Arabic query cleaner
│   │   ├── dictionary.mjs          # Colloquial & technical transliteration dictionary
│   │   └── README.md
│   ├── voice/
│   │   ├── transcribe.mjs          # FFmpeg + whisper-cli local STT pipeline
│   │   └── README.md
│   ├── vision/
│   │   ├── vision.mjs              # Two-pass Tesseract.js OCR & image downscaling
│   │   ├── preprocess.mjs          # Adaptive image preprocessing modes
│   │   └── README.md
│   ├── pdf/
│   │   ├── extract.mjs             # pdfjs-dist extraction, visual detection, canvas rendering
│   │   ├── ingest.mjs              # Selective per-page OCR merge & bge-m3 indexing
│   │   ├── diagram.mjs             # On-demand Ollama vision diagram explanation
│   │   ├── store.mjs               # Local upload storage & bilingual tokenizer
│   │   └── README.md
│   └── client/                     # React + Vite web frontend
│       ├── main.jsx
│       ├── App.jsx
│       ├── styles.css
│       ├── components/             # Header, WelcomeHero, ChatMessages, Composer, Modals, PdfModal, FlyingStars
│       ├── data/cards.js           # Starter prompt cards
│       └── utils/                  # markdown.js, pdf.js, vision.js
├── data/
│   ├── data.json                   # Sample JSON data
│   ├── lecture.txt                 # Sample lecture notes file
│   ├── college/                    # Course PDFs & generated RAG index (PDFs & indexes gitignored)
│   │   ├── .gitkeep
│   │   └── README.md
│   ├── uploads/                    # (Gitignored) User-uploaded PDFs & per-doc RAG indexes
│   └── models/                     # (Gitignored) Cached Tesseract ara/eng traineddata
├── eval/
│   ├── dialect-eval.mjs            # Dialect-to-MSA benchmark script
│   ├── dialect-testset.json        # 100-sentence Egyptian Arabic test set
│   ├── dialect-testset.backup.json
│   ├── vision-eval.mjs             # OCR & preprocessing comparison benchmark
│   ├── vision-testset/             # Slide, notes, and handwriting test images + expected text
│   ├── pdf-eval.mjs                # End-to-end PDF extraction, OCR, RAG & diagram test script
│   └── results/                    # Recorded JSON benchmark results
└── docs/
    ├── FEATURES.md                 # Feature overview
    ├── PLAN.md                     # Project schedule
    ├── TASKS.md                    # Implementation checklist
    ├── TEAM.md                     # Team roster & branch ownership
    ├── README-legacy.txt           # Historical legacy notes
    ├── features/                   # Per-track specifications (ui, dialect, voice, vision)
    └── screenshots/                # UI screenshot placeholders
```

---

## Contributing & Branch Workflow

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for branching conventions and pull request guidelines.
