# Chta GJK — Privacy Policy (Draft for Owner Review)

**Status: NOT PUBLISHED.** This draft describes the current repository implementation as inspected on 4 December 2026. It is not a substitute for review by the app operator or legal counsel. Replace every bracketed field and verify the deployed server and AI provider before publishing.

- **App:** Chta GJK
- **Effective date:** [Set before publication]
- **Operator / data controller:** [Legal name or responsible operator]
- **Contact:** [Public privacy/support email]
- **Public policy URL:** [Publish this document at a stable HTTPS URL]

## 1. What the app currently does

Chta GJK is an AI chat interface with browser-local conversation and workspace features. The current repository does not implement user registration, sign-in, or a cloud account-history database. A display name in the profile is a local preference, not a verified identity or login.

## 2. Information stored on your device

The app stores certain preferences and workspace content in browser/app web storage on your device. Depending on the features you use, this can include your display name, language and response-style preferences, theme, conversations, chat organization, Projects, Library entries, and related local settings. This information is not automatically synchronized to an account or across devices in the current implementation.

You can use the app's available local data controls and browser/device storage controls to manage or clear locally stored information. Clearing app storage or uninstalling may remove local data. Exported backups are files under your control.

## 3. Information sent to the app server and AI provider

When you send a chat, the app sends the active conversation context (up to the most recent 20 messages, subject to per-message limits) and selected response preferences to the configured Chta GJK server. If you attach supported text or document files, extracted text from those files is added to the prompt context for that request. The current attachment interface reads selected files in the browser; it does not upload the original file binary as a separate file-storage feature.

The server forwards the validated chat messages and relevant preferences to the AI service configured by the operator. The provider may process the content under its own terms and privacy policy. The actual provider, model, processing region, retention practices, and contractual protections depend on the production server configuration and must be identified here before public release:

- **AI provider:** [Name the actual deployed provider]
- **Provider privacy policy:** [Link]
- **Provider data-processing terms:** [Link, if applicable]

Do not send sensitive personal information, passwords, payment details, or other confidential data unless the operator has explicitly confirmed that the service is suitable for that information.

## 4. Server security and operational data

The current server implementation keeps the AI provider API key on the server, validates request size and message shape, restricts browser origins, and applies a basic in-memory per-IP request limit. The code inspected does not intentionally write chat request bodies to an application database. However, the hosting provider, reverse proxy, infrastructure, monitoring tools, or AI provider may process operational metadata or retain information according to their own configuration and policies. The operator must document actual hosting logs, retention periods, backups, access controls, and incident procedures before launch.

## 5. Permissions and device access

The Android package and final permission list must be checked from the release build before publication. The app should request only permissions needed for features that are actually shipped. File selection is initiated by the user through the device/browser file picker.

## 6. Sharing and third parties

If you choose to export, copy, or share content, the destination service or person receives the content you choose to share and handles it under its own policies. The app's AI response service also involves the configured third-party AI provider described above.

## 7. Children

[Operator: specify the intended audience and age restrictions after reviewing applicable laws and Google Play requirements. Do not publish until this section is completed.]

## 8. Data retention and deletion

Local workspace data remains on the user's device until it is cleared by the user, removed by browser/device storage management, or otherwise lost with device/app data. The server and AI provider retention periods are controlled by the production hosting and provider arrangements and must be specified by the operator here:

- **Server logs and retention:** [Specify]
- **AI provider retention:** [Specify and link provider terms]
- **Support request retention:** [Specify, if support is offered]

## 9. Your choices and rights

Depending on your location, you may have rights to request access, correction, deletion, restriction, or other handling of personal information. Contact [privacy email] to submit a request. The operator must implement a process to verify and respond to requests where required by law.

## 10. Changes

The operator may update this policy when the app's features, providers, or data practices change. The published policy should show its effective date and a way to review material changes.

## 11. Contact

**Privacy contact:** [Name / organization]  
**Email:** [Public privacy/support email]  
**Website:** [Public support website, if available]

---

## Owner publication checklist

- [ ] Fill in the operator's legal/public identity and privacy contact.
- [ ] Confirm the production AI provider and publish its current privacy/data-processing links.
- [ ] Confirm hosting provider, server logs, monitoring, backups, retention, and access controls.
- [ ] Verify the actual Android permissions in the release APK/AAB.
- [ ] Decide age/audience eligibility and complete applicable disclosures.
- [ ] Have the policy reviewed for the countries where the app will be distributed.
- [ ] Publish at a stable public HTTPS URL and add that exact URL to the Play Console listing.
