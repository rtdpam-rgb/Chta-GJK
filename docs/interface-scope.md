# Chta GJK — Interface Scope and Build Status

This project is an original AI chat product with familiar conversational UX patterns. It is **not a pixel-for-pixel copy** of ChatGPT, and it does not use OpenAI branding, assets, or proprietary source code. The goal is feature parity where practical, with Chta GJK's own visual identity.

## Implemented in the current frontend prototype (v1.6)
- Responsive desktop/mobile shell with slide-out mobile sidebar.
- Chta GJK brand mark, welcome view, prompt suggestions and chat composer.
- Sidebar sections, recent conversation examples and chat search.
- Dark/light theme switch.
- Attachment picker UI and browser file selection.
- GitHub-style Markdown tables with horizontal scrolling.
- Local image thumbnail previews and full-screen image gallery (preview only; no upload processing).
- Slash-command picker for common actions and keyboard shortcuts.
- Browser-local multi-conversation history with create, switch, rename, pin, archive, delete and restore.
- Local chat search across conversation titles and message text.
- Export all local conversations to a JSON backup file and restore/merge chats from a valid backup.
- Editable browser-local profile with display name, preferred language and response-style preferences.
- Persistent Light, Dark and System theme selection.
- Data controls to clear all browser-local conversations after confirmation.
- Assistant response action controls (copy/feedback/share visual affordances).
- Settings modal with General, Appearance, Personalization, Data Controls, Connected Apps and About panels.
- Profile modal and voice conversation visual preview.
- Keyboard shortcut for chat search.

## Still required for a complete product
- Real AI model connection through a secure backend.
- Persistent account system and chat history database.
- Working rename, pin, archive, delete, share and saved-chat flows.
- Actual image/document upload processing and library storage.
- Real-time voice transcription and speech output.
- Connected-app OAuth and permissions.
- Full error, offline, loading, empty, login/signup and recovery screens.
- Accessibility audit, device/browser testing and Android packaging.

## Technical safety
Never put model-provider API keys in browser JavaScript. All AI calls must pass through a secured server-side endpoint with authentication, rate limits and appropriate data handling.

## Android deliverable
A web UI prototype is not an APK. Android packaging, signing, installation tests and a release build are separate tasks after the interface and backend are complete. The intended goal is a free-to-install APK; AI service and hosting costs depend on the eventual provider and deployment.


## Version 1.6 additions
- Full-text search across conversation titles, message text and tags, including archived conversations.
- Search results show message snippets and conversation status; selecting a result opens that conversation.
- Conversation tags can be added, changed or removed from the chat context menu. Tags are included in local JSON backups.
- Pinned conversations remain the built-in favorites workflow.


## Version 1.17 additions
- Web app manifest and standalone display configuration for supported browsers.
- Native install prompt handling with a responsive Install action when the browser supports it.
- Service-worker app-shell caching and offline navigation fallback.
- Offline mode keeps browser-local chats and workspace data available, but does not provide AI responses, account sync, or online integrations.


## Version 1.18 additions
- Browser-native speech-to-text tools with an explicit transcript review and insertion step.
- Text-to-speech playback of the typed draft, language selection, and stop controls.
- Graceful unsupported-browser, microphone-permission, and speech-service error messaging.
- Voice features are browser-dependent and may require a network connection; no server-side voice or AI conversation is implemented.


## Version 1.19 additions
- Animated local-preview loading state with reduced-motion support and live status announcement.
- Message copy/share actions, edit-to-composer, and local feedback notifications.
- Regeneration remains unavailable until a real AI backend is integrated; the interface communicates this explicitly.


## Version 1.20 additions
- Local attachment validation, duplicate detection, file count and size limits, remove-all control, image preview, and browser-based PDF preview.
- Printable conversation export with browser Print / Save as PDF; this uses the browser print dialog rather than a server-side PDF generator.
- Attachments remain local and are not transmitted to any AI service.


## Version 1.21 additions
- Sidebar folder navigation with All chats and per-folder filters.
- Create, rename, delete folders; move chats from the chat context menu.
- Deleting a folder never deletes its conversations.
- Folder metadata is stored locally and included in JSON backups.


## Version 1.22 additions
- Favorite conversation state and sidebar list.
- Search filters for All, Favorites, Pinned, and Archived.
- Search result snippets, status metadata, and restore action for archived chats.
- Ctrl/Cmd+F opens chat search.


## Version 1.23 additions
- Bookmark individual messages.
- Search, copy, and remove entries in a Saved Messages collection.
- Store bookmarks locally in the browser; no cross-device sync or cloud upload.


## Version 1.24 additions
- Inline editing of sent user messages with Save and Cancel controls.
- Quick emoji reactions on assistant messages (session-only, not persisted or sent).
- Saved Messages included in portable JSON backups and merged during restore.


## Version 1.25 additions
- Per-chat notes editor with autosave and character count.
- Notes are local-only and are included in conversation backup data.
