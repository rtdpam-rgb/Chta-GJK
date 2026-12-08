# Chta GJK

**An original, chat-focused AI interface prototype.**

Chta GJK is an independent frontend project with its own visual identity and familiar conversational workflows. It is not affiliated with OpenAI and does not copy proprietary ChatGPT assets or source code.

## Current build: v1.6

The repository currently includes:
- Responsive chat interface with desktop sidebar and mobile drawer.
- Dark/light theme and keyboard shortcuts.
- Message composer, local demo responses, Markdown formatting and code-copy controls.
- Local image preview gallery (preview only; files are not uploaded to a server).
- Slash commands for common interface actions.
- Multi-conversation history stored in the browser: create, switch, rename, pin, archive and delete.
- Search across locally saved conversation titles and messages.
- JSON backup export and restore/merge for local conversations.
- Editable local profile preferences (display name, language and response style).
- Persistent Light, Dark and System theme preference.
- Privacy data control to clear all locally saved conversations after confirmation.
- Edit user messages, refresh preview responses, copy/share responses and provide local feedback.
- Search conversation titles, message text and tags; open matching or archived chats from search results.
- Add or remove conversation tags; pin chats as favorites.

## Run locally

Open `index.html` in a modern browser, or serve the repository with any static web server. No build step is required for the current frontend prototype.

## Important limitations

- The chat assistant is a local demo. Messages are not sent to an AI model.
- History is stored in browser local storage on the current device. It is not an account-based cloud sync.
- JSON backup files are user-managed; keep them private because they may contain conversation text.
- Attachments, voice, connected apps and login are currently interface previews, not production integrations. Profile preferences are saved locally on this browser only.
- No installable Android APK is available yet.

## Security direction

Do not place AI provider API keys or other secrets in frontend JavaScript. A future AI integration must use a secured backend with authentication, rate limits, input validation and appropriate privacy controls.

## Project documentation

- `docs/interface-scope.md` — implemented UI and remaining product scope.
- `docs/implementation-roadmap.md` — delivery plan and current build status.


## Experimental language-model track

A separate Python training track now lives alongside the existing frontend:
- `src/model.py` — tiny decoder-only Transformer (character-level baseline).
- `src/tokenizer.py` — shared Unicode-safe character tokenizer for Hindi, English and symbols.
- `src/train.py` — trains from JSONL records using next-character prediction and reports train/validation loss.
- `src/evaluate.py` — measures held-out character-level loss and perplexity.
- `src/retrieval.py` — Hindi/English hybrid retrieval using word TF-IDF and character n-grams (not semantic search).
- `src/chat.py` — local command-line generation from a saved checkpoint, rolling chat context and `/lookup QUESTION` for stored examples.
- `data/seed.jsonl` — a small hand-written Hindi/English starter corpus.
- `data/curriculum.jsonl` — generated foundational examples for counting (1–1000), tables (1–100), Hindi number names (0–100), alphabets and arithmetic.
- `data/language_and_dialogue.jsonl` — starter vocabulary, grammar, general-knowledge and conversation examples.
- `data/evaluation.jsonl` — small held-out Hindi/English evaluation set; its examples are not included in default training.
- `data/generate_curriculum.py` — deterministic corpus generator.

### Train the experimental model

Install Python 3.10+ and PyTorch, then run:

```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
python data/generate_curriculum.py  # optional: regenerate the curriculum corpus
python -m src.train --steps 1000
python -m src.evaluate --checkpoint checkpoints/model.pt
python -m src.chat --checkpoint checkpoints/model.pt
# In chat: /lookup पानी का रासायनिक सूत्र क्या है?
```

The training script reads all three JSONL datasets by default and reports both training and validation loss. The chat loop keeps the last four exchanges as temporary context; use `/reset` to clear it and `/exit` to quit. Change the context window with `--history-turns`, and generation with `--temperature` and `--top-k`. Run `python -m unittest discover -s tests -v` to check curriculum arithmetic, JSONL loading, tokenizer behavior, model basics and lexical retrieval. This is an educational baseline, not yet a useful general-purpose assistant. The starter corpus is intentionally tiny; it cannot teach the model all of mathematics, Hindi, English or general knowledge. Use `/lookup QUESTION` to retrieve similar saved question-answer examples. This combines word TF-IDF and character n-gram overlap to tolerate some spelling and word-form differences; it is still not semantic understanding. The held-out evaluator reports character prediction loss and perplexity; these do not prove factual accuracy or answer quality. Next work is to build a verified, substantially larger dataset and add task-level answer-quality evaluation before claiming capability. The existing browser frontend remains a separate local demo until a secure backend is implemented.


## AI image generation and editing (v1.7 backend)

The image studio is now connected to a server-side image API. The browser never receives the provider API key.

### Requirements
- Node.js 20 or newer.
- An OpenAI API key with image API access and billing enabled.
- Keep the API key in the hosting provider's environment/secret settings. Never commit a real key.

### Run locally
```bash
npm install
cp .env.example .env
# Add your key to OPENAI_API_KEY in .env
npm run check
npm start
```
Open http://localhost:3000. The image studio button beside the chat attachment button supports prompt-to-image generation and uploaded-image editing. Generated PNGs and metadata are stored locally in `storage/generated` and SQLite at `storage/chta-gjk.sqlite`; both are excluded from Git.

### API routes
- `GET /api/health` — server health and whether the provider key is configured (never returns the key).
- `POST /api/images/generate` — JSON body: `{"prompt":"..."}`.
- `POST /api/images/edit` — multipart form fields `prompt` and `image`.
- `GET /api/images` — latest 50 saved image records.

The server applies request rate limits, validates prompts and upload MIME/size, sets security headers, uses parameterized SQLite statements, and returns provider errors to the UI rather than hiding them. Image generation incurs provider usage charges. The static-only preview workflow is no longer sufficient for image generation: deploy/run the Node server and configure its environment variables. Persistent disks are required on hosts where local filesystem storage is ephemeral.
