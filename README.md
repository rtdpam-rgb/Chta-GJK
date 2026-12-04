# Chta GJK

**An original, chat-focused AI interface prototype.**

Chta GJK is an independent frontend project with its own visual identity and familiar conversational workflows. It is not affiliated with OpenAI and does not copy proprietary ChatGPT assets or source code.

## Current build: v1.7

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

Requirements: Node.js 20 or newer.

1. Copy `.env.example` to `.env`.
2. Add your provider key as `AI_API_KEY` in `.env`. Keep this file private and never commit it.
3. Optionally set `AI_BASE_URL` and `AI_MODEL` for an OpenAI-compatible provider.
4. Run `npm start` and open `http://localhost:3000`.
5. Run the server checks with `npm test`.

The browser sends messages to the same-origin `/api/chat` route. The Node server forwards them to the configured provider; the API key stays on the server. Without a configured key, the interface loads but chat requests show a setup message.

## Important limitations

- AI replies require a valid provider key and network access; provider usage may incur charges.
- The starter server has basic request validation, a request-size limit, same-origin checks, a simple per-IP rate limit and a provider timeout. Add production-grade rate limiting, authentication, abuse monitoring and privacy controls before public deployment.
- History is stored in browser local storage on the current device. It is not an account-based cloud sync.
- JSON backup files are user-managed; keep them private because they may contain conversation text.
- Attachments, voice, connected apps and login are currently interface previews, not production integrations. Profile preferences are saved locally on this browser only.
- No installable Android APK is available yet.

## Security direction

Do not place AI provider API keys or other secrets in frontend JavaScript. A future AI integration must use a secured backend with authentication, rate limits, input validation and appropriate privacy controls.

## Project documentation

- `docs/interface-scope.md` — implemented UI and remaining product scope.
- `docs/implementation-roadmap.md` — delivery plan and current build status.
