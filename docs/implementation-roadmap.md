# Chta GJK — Delivery Roadmap

## What has been started (v1.6)

The repository now contains a responsive, interactive frontend prototype with:
- Original Chta GJK chat-inspired brand mark based on the user-provided logo direction.
- Desktop sidebar and mobile slide-out drawer.
- Welcome screen and suggestion cards.
- Chat message layout and local demo response.
- Message composer, attachment menu, search modal, and light/dark theme toggle.
- Responsive layout rules for phone and desktop widths.
- Markdown table rendering and local image preview gallery.
- Slash-command picker and keyboard shortcuts for common navigation actions.
- Browser-local multi-chat history: create, switch, rename, pin, archive, delete and restore.
- Search across locally saved chat titles and message text.
- Download a portable JSON backup and restore/merge conversations from a backup file.
- Browser-local profile editor for display name, preferred language and response-style preferences.
- Persisted Light/Dark/System appearance preference.
- Confirmed clear-all control for local conversation history.
- Message-level editing and local preview regeneration controls.
- Response copy, share and feedback actions.

## Important prototype limits

This is a frontend UI prototype, not a connected AI product yet. Messages are not sent to an AI model. Conversations can be saved in local browser storage and exported/imported as JSON backups; they are not synced to an account or server. The attachment options are visual placeholders. Voice, account sign-in, history storage, connected apps, and settings still need implementation.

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

- UI prototype: started
- Backend: not started
- AI integration: not started
- Android packaging: not started
- Release APK: not available yet


## Version 1.6 progress
- Added full-text search with snippets across local conversation titles, messages and tags.
- Added conversation tags and search navigation, including archived conversations.
- Pinned conversations continue to act as favorites; tag metadata travels with local backups.


## Version 1.17 — installable PWA and offline shell
- Added a web app manifest with standalone display mode and Chta GJK branding.
- Added a browser install action when the browser exposes the native install prompt.
- Added a service worker to cache the app shell, serve the interface offline, and clean up older Chta GJK caches.
- Added responsive styling and linked the PWA assets from the main document.
- Offline support covers the cached frontend and browser-local data only; no AI backend or cloud sync is implied.
- Validation performed in this change: source-level review only. Browser install and offline behavior still require testing on supported browsers and devices.


## Version 1.18 — browser voice tools
- Replaced the voice preview with speech-to-text capture using the browser's Web Speech API where available.
- Added transcript review and an explicit Add to message action so captured words are not sent automatically.
- Added language selection and text-to-speech playback for the current composer draft where supported.
- Added microphone stop/cancel handling, unsupported-browser messaging, and permission/network error states.
- Speech recognition availability and audio processing depend on browser support and browser-vendor policies; no Chta GJK voice backend is connected.
- Updated the service-worker cache version and precache list for the voice assets.
- Validation performed: source-level review only. Microphone, speech recognition, speech playback, and offline cache updates require browser/device testing.


## Version 1.19 — chat interaction polish
- Added a reduced-motion-aware loading indicator during the local demo response delay.
- Added copy, share, helpful/not-helpful feedback, and edit-to-composer behavior for message action buttons.
- Regenerate now clearly explains that a real backend is required instead of pretending to rerun an AI model.
- Added accessible live status semantics and disabled the send button while the local preview is pending.
- Updated service-worker cache version and precache list.
- Validation performed: source-level review only; browser interaction and screen-reader testing remain pending.


## Version 1.20 — file previews and PDF export
- Improved local attachment selection with an eight-file cap, 20 MB per-file cap, 40 MB aggregate cap, and duplicate detection.
- Added a remove-all action, file type labels, image preview, PDF preview where the browser supports it, and generic metadata preview for other document types.
- Added printable conversation export; users can select Save as PDF in the browser's print dialog.
- Updated the service-worker cache version and asset list.
- Attachments remain local only and are not uploaded or sent to an AI model.
- Validation performed: source-level review only. File picker, PDF rendering, mobile layout, popup/print flow, and offline cache update require browser/device testing.


## Version 1.21 — chat folders
- Added local folders with create, rename, delete, and per-folder chat counts.
- Added sidebar folder filters and a context-menu action to move a conversation into a folder or remove it from one.
- Deleting a folder leaves its conversations intact in All chats.
- Folder data is included in JSON backups and imported chats retain their folder assignment when the folder exists or is restored from backup.
- Validation performed: source-level review only; backup round-trip, folder operations, mobile sidebar behavior, and browser persistence require testing.


## Version 1.22 — favorites and advanced search
- Added a dedicated Favorites section and a favorite toggle in the conversation context menu.
- Added search filter chips for All, Favorites, Pinned, and Archived conversations.
- Search results show matching snippets and state metadata; archived results can be restored from the search panel.
- Added Ctrl/Cmd+F as a shortcut to open conversation search.
- Favorite state is preserved in local JSON backups.
- Validation performed: source-level review only; keyboard navigation, filter combinations, restore flow, and responsive search layout require browser/device testing.


## Version 1.23 — saved messages
- Added per-message save/remove controls for user and assistant messages.
- Added a dedicated Saved Messages collection with text search, copy, remove, and saved date.
- Bookmarks are stored in a separate browser-local key and capped at 500 items.
- Validation performed: source-level review only; bookmark persistence, duplicate-text behavior, clipboard permissions, modal accessibility, and mobile layout require browser/device testing.


## Version 1.24 — editing, reactions, and portable saved items
- Added inline editing for sent user messages; saving updates the local conversation history.
- Added quick assistant-message reactions (👍, ❤️, 🤔). These are session-only visual feedback and are not uploaded.
- Extended JSON backup export/import to include and merge up to 500 saved messages.
- Validation: source-level review only; test editing across chat switches, backup round-trip, reaction state, and mobile layouts in browsers.


## Version 1.25 — conversation notes and settings polish
- Added private notes per conversation, with autosave, character counter, and 5,000-character limit.
- Notes are stored with each local conversation and therefore travel with the existing JSON chat backup.
- Added a notes shortcut in the chat toolbar and a dedicated notes dialog.
- Validation: source-level review only; test autosave timing, chat switching, backup round-trip, modal focus, and responsive layout in browsers.
