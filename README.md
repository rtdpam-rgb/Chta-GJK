# Chta GJK

**A premium, original AI chat experience.**

> Current phase — frontend prototype and browser-local chat experience. A secure AI backend, accounts, and cloud sync are still future work.

## Project status

- [x] GitHub repository setup
- [x] Frontend chat interface prototype
- [ ] Phase 2: AI assistant and user avatars
- [ ] Phase 3: Colour system
- [ ] Phase 4: Main chat screen
- [x] Sidebar and chat history UI\n- [x] Browser-local conversation saving and restore
- [ ] Phase 6: Buttons and icons
- [ ] Phase 7: Profile and settings
- [ ] Phase 8: Motion and transitions
- [ ] Phase 9: Responsive review and UI testing

## Brand concept — first proposal

- **Personality:** thoughtful, capable, calm, premium.
- **Visual motif:** an abstract four-point conversation spark — a meeting of intelligence and dialogue.
- **Primary palette:** midnight ink, electric violet, and a cool cyan highlight.
- **Typography direction:** modern geometric sans-serif for headings, highly legible sans-serif for interface text.
- **Design principle:** familiar chat usability with original Chta GJK identity; no copied ChatGPT logo or proprietary artwork.

## Design files

- `assets/logo.svg` — proposed primary wordmark.
- `assets/app-icon.svg` — proposed app icon.
- `docs/brand-direction.md` — palette, typography, and usage notes.

## Approval workflow

Each design phase is presented for review. Work on the next phase starts only after approval. These files are proposals, not final approved brand assets.

## Planned experience

Desktop, tablet, and mobile layouts; light and dark themes; chat, history, attachment, voice, profile, settings, and connected-app surfaces.

## Current scope boundary

The repository contains a working static frontend prototype. Conversations are stored in the current browser using localStorage; they are not synced to a server or account. AI responses are still preview placeholders, and no backend or authentication service is connected.


## Run the app locally

Requirements: Node.js 20 or newer.

1. Copy `.env.example` to `.env`.
2. Add your provider key to `AI_API_KEY` in `.env`. Keep this file private.
3. Optionally set `AI_BASE_URL` and `AI_MODEL` for your OpenAI-compatible provider.
4. Run `npm start`.
5. Open `http://localhost:3000`.

Run the automated server checks with `npm test`.

### AI connection and security

The browser sends chat messages to the same-origin `/api/chat` route. The Node server forwards them to the configured OpenAI-compatible chat-completions endpoint. The API key stays on the server and is never sent to the browser. The server includes request-size and message validation, a basic per-IP rate limit, a provider timeout, and same-origin checks.

The app can still show its interface without a configured key, but sending a message will return a clear setup error until `AI_API_KEY` is configured. This is a starter backend: before public deployment, add production-grade rate limiting, user authentication, abuse monitoring, and an appropriate privacy policy. Browser-local chat history is not cloud synced.
