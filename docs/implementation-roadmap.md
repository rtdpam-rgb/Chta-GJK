## Version 3.23.0 progress
- Added a Backup History panel for all retained automatic snapshots.
- Each snapshot can be restored individually, downloaded as JSON, or deleted.
- Snapshot metadata includes creation time, chat/folder counts, and approximate serialized size.
- Restore creates a safety snapshot of current data before replacing chats and folders.
- Added a helper test ensuring deletion of one snapshot preserves the others.
- All backup history remains local to the browser.

## Version 3.22.0 progress
- Added automatic local snapshots when conversation data is saved, with a 60-second minimum interval.
- Retains up to three snapshots in browser storage and skips snapshots larger than 500 KB to avoid excessive local-storage use.
- Added an Auto Restore control that previews the latest snapshot date/chat count and asks for confirmation before replacing the current chat list.
- A safety snapshot of the current state is created before restoring when possible.
- Snapshots remain local to this browser and are not uploaded or synced.

## Version 3.21.0 progress
- Restore now shows backup type, format version, export date, and source chat/folder totals before import confirmation.
- Unsupported future or invalid backup versions are rejected before any imported data is written.
- Existing duplicate detection, invalid-chat skipping, and import caps remain in place.
- Corrected the restore confirmation to display readable line breaks.

## Version 3.20.0 progress
- Added bulk Markdown export for selected conversations, alongside the existing JSON backup export.
- Markdown exports include conversation titles, update timestamps, tags, folder names, message roles, message text and supported emoji reactions.
- Invalid message records are excluded from the generated transcript; empty conversations receive a clear placeholder.
- Exports are generated locally in the browser and are not uploaded to a server.

## Version 3.19.0 progress
- Expanded local chat search with speaker filters for user messages and assistant replies.
- Added inclusive start/end date filters based on each conversation's last-updated date.
- Highlighted matching words in result titles and snippets without injecting user text as HTML.
- Preserved multi-word, Unicode-normalized search, archived-chat inclusion and direct navigation to matching messages.

## Version 3.18.0 progress
- Persist each message's supported emoji reaction in the existing browser-local conversation record.
- Restore reactions when a conversation is reopened or the page is reloaded; keep reactions scoped to their message and conversation.
- Preserve backward compatibility with v3.17.0 conversation records that do not contain reaction metadata.
- Keep reaction data local to the current browser; cross-device/account sync is not implemented.

## Version 3.17.0 progress
- Added compact emoji reactions (👍, ❤️, 😂, 😮, 🎉) to user and assistant messages.
- Added accessible reaction picker controls, pressed-state feedback and one active reaction per message; choosing the same reaction toggles it off.
- Added unit tests for supported choices, toggling, replacement and invalid values.
- Reactions are currently attached to the rendered conversation view and are not synced or persisted across reloads.

## Version 3.16.1 quality fixes
- Fixed Unicode-safe transcript whitespace normalization so dictation no longer drops Latin characters or leaves repeated spaces.
- Updated the offline-shell regression assertion to track the current cache version.
- Added a follow-up CI validation pass for the voice dictation release.

## Version 3.16.0 progress
- Replaced the voice-interface placeholder with browser speech-recognition dictation for supported browsers.
- Added Hindi, English (India) and English (US) recognition language choices, start/stop controls, live status feedback and graceful unsupported/permission error handling.
- Dictated text is inserted into the existing composer; it is not sent until the user presses Send.
- Added transcript normalization and composer-append regression tests.
- Browser speech recognition availability and privacy behavior vary by browser/device; native-device and real-world microphone validation remain required.

## Version 3.5.0 progress
- Added Capacitor Keyboard and Status Bar plugins, configured for Android keyboard resizing and light status-bar icons.
- Enabled viewport-fit=cover and safe-area-aware layout padding to prevent content overlapping display cutouts and system navigation areas.
- Applied dynamic viewport sizing and added regression tests for native plugin and safe-area configuration.
- Real-device keyboard behavior and Android 16+ edge-to-edge visual validation remain to be checked.

## Version 3.4.0 progress
- Added an Android emulator smoke-test job that installs the generated debug APK, launches the native activity and verifies the app process remains alive.
- The smoke test runs only after the APK build and artifact upload succeed; failures include recent Android logcat output for diagnosis.
- Physical-device validation, backend deployment/authentication hardening and signed release packaging remain outstanding.

## Version 3.3.0 progress
- Added a reproducible frontend-only web bundle step for native packaging.
- Added Capacitor 8 app configuration and Android platform dependencies.
- Added a GitHub Actions workflow to generate the Android project, build a debug APK and upload it as an artifact.
- Allowed the Capacitor Android WebView origin (https://localhost) through the restricted backend CORS policy.
- Automated emulator launch verification is added in v3.4.0; production signing and physical-device validation remain outstanding.

## Version 3.2.0 progress
- Added a device-local API server URL setting to support a separately hosted backend from a future Android wrapper.
- Added a backend health-check UI that distinguishes reachability from server-side AI provider configuration.
- Added restricted CORS support for the Capacitor Android origin and exact origins configured through APP_ORIGINS.
- Added preflight handling and tests proving the Android origin is allowed while unknown external origins remain blocked.
- Kept provider credentials on the backend; the mobile app stores only the backend URL.

## Version 3.1.0 progress
- Added a web app manifest with standalone display mode and branded app icon metadata.
- Added a service worker to pre-cache the local application shell and provide offline navigation after the first successful online load.
- Kept /api requests network-only so chat messages and AI responses are never served from the offline cache.
- Added Android Chrome install instructions and documented the remaining native APK build/signing work.

## Version 3.0.0 progress
- Added in-browser selectable-text extraction for PDF files and raw-text extraction for DOCX files.
- Kept original files local; only bounded extracted text is included in the next chat request.
- Added 5 MB per-document, 3-document, 10-total-file and shared 80,000-character context limits.
- Added clear feedback for scanned PDFs without selectable text and parser-load failures.
- Added unit tests for document validation and extraction behavior.

## Version 2.9.0 progress
- Added categories to Library notes, with built-in suggestions and support for custom category names.
- Added category filtering that combines with instant text search.
- Kept older saved notes compatible by treating missing categories as General.
- Added regression coverage for category updates, legacy-note fallback and combined filters.

## Version 2.8.0 progress
- Added in-place editing for saved Library notes while preserving stable IDs and original creation timestamps.
- Added instant local search across Library titles and note bodies.
- Added regression tests for valid note updates and missing or empty update attempts.

## Version 2.7.0 progress
- Project cards can expand to show active conversations assigned to that Project.
- Added direct navigation from a Project's chat list into the selected conversation.
- Added a tested filter helper that excludes archived chats and safely handles invalid project IDs.

## Version 2.6.0 progress
- Project deletion now detaches associated conversations while preserving their messages in local history.
- Added `workspace-utils.mjs` with a pure, reusable cleanup helper and automated regression tests.
- Included the new workspace utility in the JavaScript syntax-check step.

## Version 2.5.3 progress
- Extracted attachment validation and bounded prompt-context assembly into `attachment-utils.mjs`.
- Added automated tests for supported formats, file-size/file-count limits, context truncation and filename line-break handling.

## Version 2.5.2 progress
- Prevented duplicate submissions during asynchronous attachment reads.
- Kept the composer send/busy state consistent across attachment reading, API requests and errors.

## Version 2.5.1 progress
- Added drag-and-drop of supported text files directly onto the message composer.
- Added a visible drop-target state and clear feedback when unsupported file types are skipped.
- Kept the local-only file reading model and existing attachment limits.

## Version 2.5.0 progress
- Added browser-local text attachment support for TXT, Markdown, CSV, JSON, XML and LOG files.
- Added removable attachment chips, a 2 MB per-file limit, a 10-file limit and an 80,000-character combined context cap.
- Included selected file text in the next chat request while explicitly keeping binary upload and PDF/DOC parsing out of scope.

## Version 2.3 progress
- Added an animated, accessible assistant response activity indicator instead of a plain static waiting message.
- Improved the send button's disabled/active state and exposed response generation with `aria-busy`.
- Respects reduced-motion preferences for the typing animation.

# Chta GJK — Delivery Roadmap

## Version 2.4 workspace progress
- Added browser-local Projects with create, open, delete and active-project state.
- Added a Library for reusable text notes, prompts and references with copy/delete actions.
- New conversations inherit the active project; existing chats can be assigned from the Projects panel.
- Project cards show their associated non-archived chat counts.
- Project and Library data remain local to this browser; cloud sync and uploaded-file storage are not implemented.

## Implemented product foundation (v2.2)

The repository now contains a responsive, interactive frontend prototype with:
- Original Chta GJK chat-inspired brand mark based on the user-provided logo direction.
- Desktop sidebar and mobile slide-out drawer.
- Welcome screen and suggestion cards.
- Chat message layout connected to a server-side AI chat endpoint (provider key required).
- Message composer, attachment menu, search modal, and light/dark theme toggle.
- Responsive layout rules for phone and desktop widths.
- Markdown table rendering and local image preview gallery.
- Slash-command picker and keyboard shortcuts for common navigation actions.
- Browser-local multi-chat history: create, switch, rename, pin, archive, delete and restore.
- Multi-word search across local chat titles, tags and messages, with ranked results, context snippets and matching-message counts.
- Download a portable JSON backup and restore/merge conversations from a backup file.
- Browser-local profile editor for display name, preferred language and response-style preferences.
- Persisted Light/Dark/System appearance preference.
- Confirmed clear-all control for local conversation history.
- Message-level editing and local preview regeneration controls.
- Response copy, share and feedback actions.

## Version 2.2 interface polish
- Refined the dark and light themes, navigation rail, welcome hero, suggestion cards, chat bubbles and message composer.
- Improved responsive layout for smaller screens, button hover/focus feedback, and reduced-motion support.

## Important prototype limits

This is a frontend UI prototype, not a connected AI product yet. Messages are not sent to an AI model. Conversations can be saved in local browser storage and exported/imported as JSON backups; they are not synced to an account or server. The attachment options are visual placeholders. Voice, account sign-in, cloud history sync and connected-app integrations still need implementation. Local settings and browser history are implemented.

## Delivery sequence

1. Finalize brand mark and UI direction.
2. Complete screen designs and responsive states.
3. Add secure backend and AI model integration (never expose provider secrets in browser code).
4. Add authentication, chat persistence, file handling, and safety/error states.
5. Package the approved mobile experience for Android and test on real devices.
6. Produce a signed release APK and document installation.

## APK expectations

An APK is a compiled Android application package. GitHub source files alone are not an installable APK. A reliable release requires an Android build configuration, tested build environment, signing configuration, and device testing. The project can be prepared for a free-to-install APK; AI inference may still incur provider or hosting costs unless a genuinely free model/hosting option is selected.

## Build status

- UI prototype: implemented as a browser-local frontend
- Backend foundation: implemented on the `feature/ai-chat-backend-v1-7` branch; requires local configuration and testing
- AI chat route: wired to the composer; requires a valid server-side provider key to return real responses
- Conversation context: last 20 messages from the active local chat are sent with each request
- Response preferences: locally saved language and response style are forwarded as bounded server-side prompt preferences
- Cross-chat memory, account sync and server-side conversation storage: not implemented
- Authentication and cloud sync: not started
- Android packaging: PWA installability, offline shell, configurable backend connection, Capacitor project configuration and automated debug APK build pipeline implemented; release signing and device validation pending
- Release APK: not available yet; requires native Android build and signing

## Version 1.7 progress
- Added a Node.js server that serves the app and exposes `/api/health` and `/api/chat`.
- Connected the chat composer to the same-origin AI endpoint.
- Kept provider credentials server-side in `.env`; added `.env.example` and `.gitignore`.
- Added request validation, payload limits, basic per-IP throttling, same-origin checks and provider timeouts.
- Added automated server tests. Run `npm test` with Node.js 20+; browser/device and configured-provider tests are still required.


## Version 1.6 progress
- Added full-text search with snippets across local conversation titles, messages and tags.
- Added conversation tags and search navigation, including archived conversations.
- Pinned conversations continue to act as favorites; tag metadata travels with local backups.


## Version 2.1 progress
- Reworked local chat search to support multi-word queries across titles, tags and messages.
- Ranked exact title matches above weaker matches and surfaced snippets, match counts and match source.
- Added five automated tests for search matching, archived chats, ranking and empty queries.

## Version 2.0 progress
- Connected the Regenerate response action to the configured AI backend so the preceding user prompt is sent again.
- Marked failed AI response bubbles as non-context and excluded them from saved local conversation history.
- Added a provider-failure test to ensure internal provider diagnostics are not exposed to the browser.
- Expanded the automated server suite to 17 tests.

## Version 1.9 progress
- Added working language and response-style controls to General and Personalization settings.
- Kept settings controls synchronized with the local profile used by AI requests.
- Updated the About panel to identify the v1.8 AI backend foundation accurately.
- Added tests for malformed JSON, oversized request bodies, and missing user messages.

## Version 1.8 progress
- Connected the active conversation's recent message history to each AI request (up to 20 messages).
- Forwarded saved language and response-style preferences from the browser-local profile.
- Validated and allowlisted preference values on the server before adding them to the system prompt.
- Added a mocked provider integration test to verify the request payload and returned assistant reply.
- Clarified that there is no cross-chat memory or server-side chat database yet, and that chat content is forwarded to the configured provider.


## v2.5.4 — attachment context cap correction
- Corrected the attachment-context test to validate multiple file sections rather than assuming their contents are concatenated without headers.
- Enforced the 80,000-character cap against the complete prompt context, including labels and separators.
- Added coverage for the `.markdown` extension and total-context truncation.


## v2.5.5 — clean new-chat attachment state
- Starting a new conversation now clears any pending local attachments so files selected for one draft cannot accidentally carry into the next chat.
- Added the main app entry script to the automated JavaScript syntax checks.



## v2.5.6 — safer text decoding
- Strip a leading UTF-8 BOM and normalize CRLF/CR line endings before adding attachment text to prompts.
- Detect null-byte content and stop with a filename-specific message instead of sending binary-looking data as text.
- Add automated tests for text normalization and binary-content rejection.
