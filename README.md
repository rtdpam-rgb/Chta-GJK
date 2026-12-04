# Chta GJK

**An original, chat-focused AI interface prototype.**

Chta GJK is an independent frontend project with its own visual identity and familiar conversational workflows. It is not affiliated with OpenAI and does not copy proprietary ChatGPT assets or source code.

## Current build: v3.16.0

The repository currently includes:
- ChatGPT-inspired responsive chat layout with a refined navigation rail, polished welcome screen, suggestion cards, and focused composer.
- Persistent collapsible sidebar with Ctrl/Cmd + B shortcut and keyboard-visible focus states.
- Dark/light theme and keyboard shortcuts.
- Message composer connected to the server-side AI chat route, Markdown formatting and code-copy controls.
- Regenerate assistant responses through the configured AI provider; failed requests are excluded from future AI context and saved conversation history.
- Local image preview gallery (preview only; files are not uploaded to a server).
- Slash commands for common interface actions.
- Multi-conversation history stored in the browser: create, switch, rename, pin, archive and delete.
- Organize conversations into local folders, filter the history by folder, move chats between folders, and keep chats when a folder is deleted.
- Bulk-manage selected conversations: archive, pin, unpin, move to a folder, or delete; select all visible chats and review the selection count.
- Organize chat history into Today, Yesterday, Previous 7 days and month/year groups; browse archived chats in a dedicated collapsible section and restore them with one tap.
- Duplicate conversations with their message history, or export an individual chat as a plain-text TXT file.
- Multi-word local conversation search across titles, tags and message text, with ranked results, snippets and matching-message counts.
- Refined dark/light visual themes, accessible focus states, improved message readability and mobile composer spacing.
- Added a clear animated assistant typing state, accessible generation status, and composer feedback while an AI response is being prepared.
- Added functional local Projects workspaces with create, open, active-state and delete controls.
- Deleting a Project now safely unassigns its chats instead of orphaning or deleting their history; chats remain available in the main history.
- Added a local Library for saving, searching, editing, categorizing, copying and deleting reusable notes, prompts, links and reference text.
- Projects and Library data persist in browser local storage; project cards can expand to browse and open their active chats, start a fresh chat directly inside a project, or assign the current chat. Cloud sync and uploaded-file storage remain future work.
- Assistant responses can be saved directly to the local Library from the message action bar, with duplicate detection and safe storage handling.
- Added one-click JSON backup export and validated import/merge for the local Library, with duplicate detection and file-size/entry limits.
- Local text attachments (TXT, MD, CSV, JSON, XML and LOG) plus PDF/DOCX text extraction can be included in chat context without uploading the original files.
- JSON backup export and restore/merge for local conversations.
- Editable local profile preferences (display name, language and response style), also configurable in Settings.
- Settings language and response-style controls stay synchronized with the local profile and affect AI requests.
- Persistent Light, Dark and System theme preference.
- Privacy data control to clear all locally saved conversations after confirmation.
- Edit user messages, refresh preview responses, copy/share responses and provide local feedback.
- Search supports multi-word queries, ranks title matches, shows matching-message counts and snippets, and opens matching or archived chats.
- Add or remove conversation tags; pin chats as favorites.


## App identity and release preparation

- Confirmed Android application ID: `com.chtagjk.app` (from `capacitor.config.json`).
- Product name and existing icon assets are documented in `docs/app-identity.md`.
- Draft Google Play listing copy is in `docs/store-listing.md`.
- Android signing, privacy, and store launch gates are tracked in `docs/release-readiness.md`.
- Public publisher identity, support contact, copyright holder, and privacy-policy URL still require owner confirmation; no personal/legal details are guessed.


## Android versioning

The Android debug build workflow now stamps the generated Gradle project with versionName `3.16.0` and versionCode `31600` before packaging. This is a CI-generated setting; the native `android/` folder is generated during the workflow and is not committed as source.

## Privacy and publisher setup

- Review `docs/privacy-policy-draft.md` before publishing; it is a draft, not a live policy.
- Complete `docs/developer-profile-template.md` with the public publisher identity and support contact.
- Follow `docs/release-readiness.md` before producing a public release.

## Run locally

Requirements: Node.js 20 or newer.

1. Copy `.env.example` to `.env`.
2. Add your provider key as `AI_API_KEY` in `.env`. Keep this file private and never commit it.
3. Optionally set `AI_BASE_URL` and `AI_MODEL` for an OpenAI-compatible provider.
4. Run `npm start` and open `http://localhost:3000`.
5. Run the automated checks with `npm test` (45 tests).

The browser sends the last 20 messages from the active conversation to the same-origin `/api/chat` route. It also sends the locally saved language and response-style preferences. The Node server forwards this context to the configured provider; the API key stays on the server. Without a configured key, the interface loads but chat requests show a setup message.

## Version 3.14.0 — print-ready conversation export

- Added a clean, print-friendly transcript view for any conversation from its history menu.
- Users can choose Print or Save as PDF in the browser or Android print dialog; no PDF library or cloud upload is required.
- Conversation text is HTML-escaped before being placed in the print document.

## Version 3.13.0 — duplicate conversations and TXT export

- Added Duplicate conversation to the history context menu; it creates a separate local copy with the same messages and without pin/archive state.
- Added Export as TXT to download a readable transcript of the selected conversation.
- Added duplicateChat() and exportChatText() to the local history API.
- Improved archived-chat Restore controls so the action is a separate accessible button beside the chat row.

## Version 3.12.0 — organized history and archive management

- Grouped conversation history by local date: Today, Yesterday, Previous 7 days and month/year.
- Added a collapsible Archived section with per-chat Restore actions and archive counts.
- Made the sidebar search filter history results as the query changes, including archived conversations.
- Exposed listArchived() and restoreChat() in the local history API.

## Version 3.11.0 — bulk chat management

- Added a selection mode for conversation history with individual checkboxes and select-all-visible.
- Added bulk archive, pin, unpin, folder move and delete actions with a confirmation before deletion.
- Kept active conversation state coherent when a bulk action archives or deletes the currently open chat.

## Version 3.10.0 — chat folders and organization

- Added local chat folders with a folder list and per-folder conversation counts.
- Added folder filtering and a Move to folder action in each chat's context menu.
- Added a small public history API for creating, moving and deleting folders; deleting a folder safely returns its chats to All chats.
- Included folder assignment in conversation backups when the folder exists on the importing browser.

## Version 3.9.0 — import and restore Library backups

- Added Import backup beside Export backup in the Library.
- Validates backup format, version, note fields, file size and entry count before importing.
- Merges notes without overwriting existing entries; skips duplicate title/body pairs and safely re-keys conflicting IDs.

## Version 3.8.0 — export Library backups

- Added an Export backup action to the Library so saved notes can be downloaded as a portable JSON file.
- Backups include a format identifier, schema version, export timestamp and all saved Library entries.
- Updated the in-app About version label to match the current build.

## Version 3.7.0 — save assistant responses to Library

- Added a Save action to assistant messages so useful answers can be stored in the local Library without copy/paste.
- Added duplicate-response detection, a 6,000-character storage limit, and user feedback for successful or failed saves.
- Saved responses use the same local Library store and appear alongside manually created notes.

## Version 3.6.0 — create conversations directly inside Projects

- Added a dedicated New chat action to each Project card so a conversation can be created with the correct project association immediately.
- Added a shared, validated project-chat record helper and regression tests for missing IDs, safe defaults and field length limits.
- Included persistence.js in the automated syntax-check step.

## Version 3.5.0 — native Android keyboard and safe-area polish

- Added Capacitor Keyboard and Status Bar plugins with Android-friendly configuration: body resize when the keyboard opens, full-screen resize workaround, and light status-bar icons for the dark app shell.
- Enabled viewport cutout support and CSS safe-area padding for the top/bottom system insets and navigation gesture area.
- Switched the native app shell to dynamic viewport height where supported, improving layout behavior when Android browser/system chrome or the keyboard changes the available height.
- Added regression tests for native plugin configuration, viewport metadata and safe-area CSS.

## Version 3.4.0 — Android emulator launch verification

- Added a second GitHub Actions job that downloads the generated APK, boots an Android 15 emulator, installs the app and launches its native activity.
- The smoke test confirms the app process remains alive after launch and captures logcat output on failure.
- This is automated emulator validation, not a substitute for testing on a physical phone.

## Version 3.3.0 — native Android build pipeline

- Added a dedicated web build step that copies only the required frontend assets into `www/`, keeping backend files and environment secrets out of the native app bundle.
- Added Capacitor 8 configuration and Android platform dependencies.
- Added an Android GitHub Actions workflow that creates the native Android project, syncs the web app, builds a debug APK and uploads it as a workflow artifact.
- Added Android WebView CORS support for Capacitor's default `https://localhost` origin as well as `capacitor://localhost`.
- The generated debug APK is unsigned for Play Store release; it can be installed for testing after enabling installation from the chosen source. A production release needs a securely managed signing key. The Android workflow now also installs and launches the debug APK in an Android emulator.

### Build the Android debug APK

1. Install Node.js 22 and Java 21.
2. Run `npm install`.
3. Run `npm run build:web` to create the clean `www/` frontend bundle.
4. Run `npx cap add android` once, then `npm run android:sync`.
5. Open the `android/` project in Android Studio or run `cd android && ./gradlew assembleDebug`.
6. Find the APK at `android/app/build/outputs/apk/debug/app-debug.apk`.

You can also run the **Android debug APK** workflow from GitHub Actions and download its `chta-gjk-debug-apk` artifact. The workflow builds a debug APK and runs an emulator launch smoke test; it is not a signed Play Store release.

## Version 3.2.0 — Android API connection groundwork

- Added a Connection settings panel to configure an HTTPS Chta GJK backend URL on this device; a blank value uses the current website's same-origin API.
- Added a server health-check button that reports whether the backend is reachable and whether its server-side AI provider key is configured.
- Added restricted CORS support for the Capacitor Android origin and explicitly configured origins via `APP_ORIGINS` (comma-separated exact origins).
- Added API preflight handling for JSON POST requests. Unknown external origins remain blocked.
- The Android app never stores or sends the AI provider key; it stays in the backend environment.

### Android backend setup

1. Deploy the Node server behind HTTPS and configure its server-side `AI_API_KEY`.
2. Add `capacitor://localhost` (already allowed for the native shell) and any additional exact app origins to `APP_ORIGINS` only when needed.
3. In the app, open **Settings → Connection**, enter the backend base URL and save it.
4. Use **Test connection** to verify reachability and AI-key configuration.

This is the backend connection foundation for a future APK; it does not itself generate a native Android package. A public backend still needs authentication, production-grade rate limiting and abuse monitoring before wider release.

## Version 3.1.0 — installable Android-friendly PWA

- Added a web app manifest, standalone display mode, app icon metadata and mobile install hints.
- Added a service worker that pre-caches the local app shell, serves the interface offline after the first successful load, and refreshes cached navigation when online.
- API requests are deliberately never cached; sending chats still requires a network connection and a configured AI server.
- The static server serves the manifest with the correct web app manifest MIME type.

### Install on Android

1. Deploy Chta GJK to an HTTPS host (or open it on localhost during development).
2. Open the deployed app in Chrome on Android and wait for the first load to finish.
3. Open Chrome's menu and choose **Install app** or **Add to Home screen** (the wording varies by device).
4. Launch Chta GJK from the new home-screen icon. The interface shell can open offline after it has been cached; AI replies still need connectivity.

This PWA step does not create a signed APK. A native Android package still requires a Capacitor/Android build, Android SDK build environment, signing and real-device validation.

## Version 3.0.0 — PDF and DOCX attachments

- Extract selectable text from PDF documents and raw text from DOCX files locally in the browser.
- Keep the original files on-device; extracted text is added to the next chat prompt only.
- Enforce a 5 MB per-document limit, up to 3 PDF/DOCX documents, the existing 10-file overall limit and the shared 80,000-character prompt-context cap.
- Scanned PDFs without a selectable text layer are reported clearly; OCR is not included.
- PDF.js and Mammoth parser modules are loaded from public CDNs when a document is first read, so an internet connection is needed for PDF/DOCX extraction.

## Version 2.9.0 — Library categories

- Assign saved notes to General, Work, Study, Ideas, Reference or a custom category.
- Filter notes by category; category filtering combines with instant title/body search.
- Existing notes without a category remain visible under General.

## Version 2.8.0 — searchable, editable Library

- Search saved Library notes by title or body text.
- Edit saved notes in place while retaining their original IDs and creation dates.
- Added regression tests for valid updates and invalid or empty replacements.

## Version 2.7.0 — browse chats inside Projects

- Project cards now expand to show active conversations assigned to that Project.
- Open a listed conversation directly from its Project without losing the main history view.
- Added tested filtering that excludes archived chats from the Project list.

## Version 2.6.0 — safer project lifecycle

- Deleting a Project removes its workspace record and active-project selection while preserving every associated conversation in local history.
- Added a reusable project-chat cleanup utility and automated tests for matching, non-matching and invalid project IDs.

## Version 2.5.6 — tested attachment safeguards

- Extracted attachment validation and prompt-context assembly into a small reusable module.\n- Normalize UTF-8 BOM and Windows line endings; reject binary-looking text files with null bytes.
- Added automated tests for supported formats, file size/count limits, combined context truncation and safe file-name handling.

## Version 2.5.2 — reliable attachment sending

- Prevented duplicate sends while selected local files are being read.
- Kept the send button and busy state consistent through file reading and network requests.

## Version 2.5.1 — attachment workflow\n\n- Added drag-and-drop of supported text files into the composer with a visible drop target.\n- Added clearer feedback for unsupported file types.\n\n## Version 2.5.0 — local text attachments\n\n- Added local text-file context for TXT, MD, CSV, JSON, XML and LOG attachments, with drag-and-drop into the composer.\n- Added attachment chips with remove controls, per-file size limits and a total prompt-context cap.\n- Selected text is included with the next message; no file binary is uploaded or persisted.\n\n## Important limitations

- AI replies require a valid provider key and network access; provider usage may incur charges.
- The starter server has basic request validation, a request-size limit, same-origin checks, a simple per-IP rate limit and a provider timeout. Add production-grade rate limiting, authentication, abuse monitoring and privacy controls before public deployment.
- Conversation history is stored in browser local storage on the current device. Only the active chat's most recent 20 messages are included as context for a request; there is no cross-chat memory or server-side conversation database yet.
- Messages sent to `/api/chat` are forwarded to the configured AI provider. Review that provider's data-use and retention terms before sending sensitive information.
- JSON backup files are user-managed; keep them private because they may contain conversation text.
- Text attachments support TXT, MD, CSV, JSON, XML and LOG files up to 2 MB each (10 files maximum). Their text is read in the browser and included in the next chat prompt; files are not uploaded or stored by the app. PDF/DOC parsing, binary uploads, voice, connected apps and login are not connected. Profile preferences are saved locally on this browser only.
- An installable Android-friendly PWA and automated native Android debug APK build pipeline are available; a signed release APK still requires release signing.

## Security direction

Do not place AI provider API keys or other secrets in frontend JavaScript. A future AI integration must use a secured backend with authentication, rate limits, input validation and appropriate privacy controls.

## Project documentation

- `docs/interface-scope.md` — implemented UI and remaining product scope.
- `docs/implementation-roadmap.md` — delivery plan and current build status.
