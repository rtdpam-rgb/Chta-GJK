# Chta GJK

**A mobile-first AI chat interface prototype with original neon branding.**

Chta GJK is an independent project with its own name and supplied visual identity. It uses familiar conversational-app interaction patterns; it is not affiliated with OpenAI and does not use OpenAI's proprietary assets or source code.

## Current interface build: v2.0

- Redesigned responsive chat shell with a compact header, collapsible desktop sidebar and mobile navigation drawer.
- The original neon Chta GJK logo supplied for this project is used in the app, assistant avatar and Android launcher icon.
- Dark and light themes with saved preference.
- Welcome screen, prompt cards, message composer, attachment picker and local image/file previews.
- Local conversation history with create, switch, search, rename, pin and delete actions.
- Message actions for copy, edit, feedback, regenerate-preview and share.
- Local profile preferences and conversation export.
- Android WebView shell with keyboard resize, file chooser and native confirmation/rename dialogs.
- GitHub Actions workflow builds a debug APK and publishes it as a 30-day workflow artifact.

## Run locally

Open `index.html` in a modern browser, or serve the repository with any static web server. No frontend build step is required.

## Important limitations

- This is still a frontend preview: messages are not sent to an AI model and the assistant response explicitly identifies the local-preview state.
- Conversations and profile preferences are stored locally on the device/browser; there is no sign-in or cloud sync.
- Selected files remain local and are not uploaded or analyzed by an AI service.
- Voice input depends on Android WebView/browser speech-recognition support.
- Connected apps, account security, cloud history and live AI responses are not implemented.

## Android APK

The `.github/workflows/android-apk.yml` workflow builds `app-debug.apk` on relevant pushes and manual dispatches. Download the `Chta-GJK-Android-APK` artifact from a successful workflow run in GitHub Actions. This is a debug/testing APK, not a Play Store release.

## Security direction

Do not place AI provider API keys or other secrets in frontend JavaScript. A future AI integration must use a secured backend with authentication, rate limits, input validation and appropriate privacy controls.

## Project documentation

- `docs/interface-scope.md` — product scope.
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
