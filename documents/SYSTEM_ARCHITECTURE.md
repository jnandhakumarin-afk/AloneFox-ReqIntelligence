# System Architecture

- **Frontend (`frontend/`)**: HTML5, CSS3 (50% Dark / 50% Light design system), Vanilla JS, LocalStorage (`storage.js`), interactive evidence highlighter (`evidence.js`), validation modal (`validation.js`), brief editor (`brief.js`).
- **Backend (`backend/`)**: Node.js + Express (`server.js`) with Helmet CSP, CORS, rate limiting (`express-rate-limit`), and safe error redaction (`errorHandler.js`).
- **Core Services (`backend/services/`)**:
  - `aiProviderManager.js` — Provider orchestration & normalization
  - `geminiService.js` — Official `@google/genai` Interactions API
  - `adaptionService.js` — Adaption AI Chat Completions API
  - `huggingfaceService.js` — Hugging Face Inference Providers router
  - `sentenceProcessor.js`, `requirementExtractor.js`, `ambiguityDetector.js`, `conflictDetector.js`, `missingDecisionDetector.js`, `evidenceMapper.js`, `questionGenerator.js`, `completenessChecker.js`, `briefGenerator.js`
- **API Endpoints**:
  - `GET /api/health`
  - `GET /api/analyze/providers`
  - `POST /api/analyze`
  - `POST /api/brief/generate`
  - `POST /api/export/pdf`
  - `POST /api/export/json`
  - `POST /api/projects/validate-import`
