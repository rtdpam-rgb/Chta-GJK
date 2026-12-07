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
- `src/bpe_tokenizer.py` — UTF-8 byte-level BPE tokenizer v1 with lossless Unicode byte fallback.
- `src/tokenizer_factory.py` — versioned tokenizer metadata and backward-compatible checkpoint loading.
- `src/train.py` — causal language-model training or assistant-only supervised instruction tuning (`--objective instruction`), with character or BPE tokens.
- `src/instruction_data.py` — validates instruction/chat JSONL and masks user/system prompt tokens so only assistant responses contribute to SFT loss.
- `src/evaluate.py` — measures held-out token-level loss and perplexity for supported checkpoint tokenizers.\n- `src/benchmark.py` — greedy-generation task benchmark with normalized exact match, token F1 and category breakdown.
- `src/retrieval.py` — Hindi/English hybrid retrieval using word TF-IDF and character n-grams (not semantic search).
- `src/chat.py` — local command-line generation from a saved checkpoint, rolling chat context and `/lookup QUESTION` for stored examples.
- `data/seed.jsonl` — a small hand-written Hindi/English starter corpus.
- `data/curriculum.jsonl` — generated foundational examples for counting (1–1000), tables (1–100), Hindi number names (0–100), alphabets and arithmetic.
- `data/language_and_dialogue.jsonl` — starter vocabulary, grammar, general-knowledge and conversation examples.
- `data/instructions.v1.jsonl` — small hand-written starter set for Hindi/English instruction behavior, uncertainty, clarification, privacy and safe responses.
- `data/instructions.evaluation.v1.jsonl` — separate held-out instruction examples for the first candidate experiment.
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
# Optional BPE experiment:
python -m src.train --tokenizer bpe --vocab-size 1024 --steps 1000
# Assistant-only supervised instruction tuning:
python -m src.train --objective instruction --tokenizer bpe --data data/instructions.v1.jsonl --steps 1000
python -m src.evaluate --checkpoint checkpoints/model.pt
python -m src.chat --checkpoint checkpoints/model.pt
# In chat: /lookup पानी का रासायनिक सूत्र क्या है?
```

The causal trainer reads the three text JSONL datasets by default. The optional instruction objective accepts `instruction`/`output` records or role-based `messages` and masks user/system prompt tokens so only assistant completion tokens contribute to loss. The chat loop keeps the last four exchanges as temporary context; use `/reset` to clear it and `/exit` to quit. Change the context window with `--history-turns`, and generation with `--temperature` and `--top-k`. Run `python -m unittest discover -s tests -v` to check curriculum arithmetic, JSONL loading, tokenizer behavior, model basics and lexical retrieval. This is an educational baseline, not yet a useful general-purpose assistant. The starter corpus is intentionally tiny; it cannot teach the model all of mathematics, Hindi, English or general knowledge. Use `/lookup QUESTION` to retrieve similar saved question-answer examples. This combines word TF-IDF and character n-gram overlap to tolerate some spelling and word-form differences; it is still not semantic understanding. The held-out evaluator reports tokenizer-dependent next-token loss and perplexity; these do not prove factual accuracy or answer quality. Loss/perplexity values from different tokenizers are not directly comparable. A small task-level smoke benchmark is now available at `data/benchmark.smoke.v1.jsonl`; run it against a checkpoint with `python -m scripts.evaluate_benchmark --checkpoint PATH --benchmark data/benchmark.smoke.v1.jsonl`. It reports greedy exact match and token F1 by category. This tiny set is diagnostic only, not a reliable capability score; inspect predictions and expand a contamination-controlled benchmark before making quality claims. Next work is to build verified, substantially larger datasets and stronger expert-reviewed evaluations. The existing browser frontend remains a separate local demo until a secure backend is implemented.

## Automated AI experiment loop

Chta GJK now has a one-command autopilot that validates datasets/configuration, trains an isolated instruction candidate, runs held-out token evaluation plus task-level benchmark scoring, and bundles a reproducible report:

```bash
python -m scripts.autopilot --steps 10 --output-dir artifacts/autopilot/local-smoke
```

The GitHub Actions workflow `.github/workflows/ai-autopilot.yml` also runs on relevant instruction-data/config changes in `foundation/**` and can be started manually from Actions. It uploads the candidate checkpoint, metrics and run manifest as an artifact. Autopilot never auto-promotes a model or uses user conversations. See `docs/AI_AUTOPILOT.md`.

## AI Platform Foundation

A separate, modular platform layer is being added around the existing experimental model so future training runs and model updates are traceable and safer:
- `ai_platform/config.py` validates model and training configuration.
- `ai_platform/datasets.py` validates JSONL data and records SHA-256 fingerprints and duplicate counts.
- `ai_platform/experiments.py` creates a versioned run manifest without starting training.
- `configs/` contains explicit baseline model and training settings.
- `scripts/validate_dataset.py` and `scripts/prepare_run.py` provide pre-training checks.
- `docs/AI_PLATFORM_ARCHITECTURE.md` describes the update, evaluation and rollback lifecycle.
- `.github/workflows/ai-platform-ci.yml` runs foundation tests and configuration/data validation on GitHub Actions.

Run the foundation checks:

```bash
python -m unittest discover -s tests -p "test_ai_platform.py" -v
python -m scripts.validate_dataset data/seed.jsonl data/curriculum.jsonl data/language_and_dialogue.jsonl
python -m scripts.prepare_run
```

This platform foundation does not replace the current model or automatically train on user conversations. Candidate model updates must be trained, evaluated and approved separately before promotion.

## Model lifecycle platform

The platform foundation now includes a local model registry with explicit candidate registration, promotion and rollback. See `docs/MODEL_LIFECYCLE.md`.

Run all tests and prepare a validated training run:

```bash
python -m unittest discover -s tests -v
python -m scripts.prepare_run
```

Register and promote a candidate only after a real evaluation report has passed:

```bash
python -m scripts.model_registry register --version v0.1.0 --checkpoint artifacts/checkpoints/v0.1.0/model.pt --evaluation artifacts/evaluations/v0.1.0.json --run-manifest runs/<run-id>/run.json
python -m scripts.model_registry promote --version v0.1.0
python -m scripts.model_registry list
python -m scripts.model_registry rollback
```

Registry operations never train weights or overwrite checkpoints. The current model remains an educational character-level baseline; a capable general-purpose language model still requires substantial training data, compute, evaluation and safety work.

### Train and evaluate an isolated candidate

The platform pipeline connects the existing TinyGPT model to reproducible run manifests and held-out evaluation:

```bash
python -m scripts.train_candidate \
  --model-config configs/model.base.json \
  --training-config configs/training.base.json
# Assistant-only supervised instruction candidate:
python -m scripts.train_candidate \
  --model-config configs/model.instruction.json \
  --training-config configs/training.instruction.json
```

It writes a unique checkpoint under `artifacts/checkpoints/` and an evaluation report under the run directory. It refuses to overwrite an existing checkpoint and does not change the active registry model. The pass gate checks finite held-out loss and non-empty targets; instruction candidates also report assistant-token accuracy. These metrics do not prove broad factual correctness, reasoning, safety or production quality. Review `docs/CANDIDATE_TRAINING.md` before registering and promoting a candidate.

### Experimental BPE tokenizer v1

A standalone UTF-8 byte-level BPE tokenizer is now available while the original character tokenizer remains unchanged for existing checkpoints:

```bash
python -m scripts.train_tokenizer --vocab-size 1024 --out artifacts/tokenizers/bpe-v1.json
```

Load it with `BPETokenizer.load(...)` from `src.bpe_tokenizer`. It supports Hindi, English, numbers, symbols and unseen Unicode text through byte fallback. It is integrated into TinyGPT training, candidate checkpoints, evaluation and inference; see `docs/BPE_TOKENIZER.md` for the versioned checkpoint format.


See `docs/MODEL_TRAINING_RUNTIME.md` for model training runtime controls.