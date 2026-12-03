# Chta GJK

**An original, chat-focused AI interface prototype.**

Chta GJK is an independent frontend project with its own visual identity and familiar conversational workflows. It is not affiliated with OpenAI and does not copy proprietary ChatGPT assets or source code.

## Current build: v1.23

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
- Projects workspace: create, open, rename and delete projects; save project-specific instructions; link Library files to a project.
- Library: add files up to 20 MB each, search and filter files, preview/download them, and delete them.
- Link existing unassigned Library files to a project, or unlink files without deleting them.
- Create project-specific chat threads, save messages locally, reopen, rename, search and delete them independently.
- Project chat threads are local conversation notes only; they can be synced into a linked main-history conversation. Repeated sync updates the same main-history copy instead of creating duplicates. Linked copies can also be synced back into their original project chat. Existing main-history chats can also be linked to a project and later unlinked without deleting the chat. Project associations are preserved in JSON backups. Generated AI responses still require a connected backend.
- Project metadata is stored in localStorage and file contents in IndexedDB on the current browser; no cloud sync is implied.
- Installable Progressive Web App (PWA) support with a web app manifest, browser install prompt, and cached offline app shell. Offline mode supports the cached interface and locally stored data; AI requests and online services are not available offline.
- Browser-native voice tools: speech-to-text draft capture, transcript review before insertion, language selection, and text-to-speech playback of the typed draft where supported. Microphone permission is requested only after the user starts recording.
- Message actions for copying, sharing, editing into the composer, and local feedback; loading animation while the local demo response is prepared. Regeneration is clearly marked as unavailable until the AI backend exists.
- Improved local attachment manager with per-file and total-size limits, duplicate detection, remove-all control, image/PDF previews, and clearer file metadata.
- Printable conversation export: use the PDF control to open a print-ready conversation and choose Save as PDF in the browser print dialog.
- Browser-local chat folders with create, rename, delete, filter, and move-chat actions. Folder metadata is included in local backups.
- Favorite conversations with a dedicated sidebar list, plus search filters for all, favorites, pinned, and archived chats.
- Save individual user or assistant messages to a searchable Saved Messages collection; copy or remove saved items. Saved messages remain local to the browser.

## Run locally

Open `index.html` in a modern browser, or serve the repository with any static web server. No build step is required for the current frontend prototype.

## Important limitations

- The chat assistant is a local demo. Messages are not sent to an AI model.
- History is stored in browser local storage on the current device. It is not an account-based cloud sync.
- JSON backup files are user-managed; keep them private because they may contain conversation text.
- Attachments are local previews only; they are not uploaded or included in an AI request. Voice uses browser-provided capabilities. Connected apps and login are not production integrations. Profile preferences are saved locally on this browser only.
- No installable Android APK is available yet.

## Security direction

Do not place AI provider API keys or other secrets in frontend JavaScript. A future AI integration must use a secured backend with authentication, rate limits, input validation and appropriate privacy controls.

## Project documentation

- `docs/interface-scope.md` — implemented UI and remaining product scope.
- `docs/implementation-roadmap.md` — delivery plan and current build status.
