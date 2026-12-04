# Chta GJK — App Identity

This document is the source of truth for the product identity used by the web app, Android package, and future store listing.

## Confirmed project identity

| Field | Current value | Notes |
|---|---|---|
| Public app name | Chta GJK | Existing product name; preserve capitalization and spacing. |
| Android application ID | `com.chtagjk.app` | Existing Capacitor configuration. Treat as permanent after public release because changing it creates a different Android app. |
| Web app name | Chta GJK | Matches the existing manifest and UI brand. |
| Current source version | 3.15.0 | Version recorded in `package.json` on the source branch used for this setup. |
| Brand icon | `assets/app-icon.svg` | Existing 512 × 512 source artwork. |
| Brand mark | `assets/brand-mark.svg` | Existing in-app mark. |
| Full logo | `assets/logo.svg` | Existing repository artwork. |
| Android packaging | Capacitor 8 | Android project is generated in the CI workflow from the Capacitor configuration. |

## Public publisher details — must be supplied by the owner

These values are intentionally not invented. Fill them in before a public store release.

- Developer / publisher display name: **Not supplied**
- Public support email: **Not supplied**
- Public support website: **Not supplied**
- Copyright holder / legal entity: **Not supplied**
- Public privacy-policy URL: **Not supplied**
- Public terms URL: **Not supplied**
- Public mailing address (only if legally required for the chosen distribution): **Not supplied**

A GitHub account handle is not automatically the correct public developer name or legal copyright holder.

## Release identity rules

1. Keep the application ID `com.chtagjk.app` unchanged for upgrades to the same app.
2. Use a monotonically increasing Android `versionCode`; use a human-readable `versionName` such as `3.16.0`.
3. Keep the app label, web manifest name, store listing name, and branding consistent.
4. Keep release signing keys and passwords out of Git. Store them only as protected GitHub Actions secrets.
5. A debug APK is for testing. A public release requires a release-signed APK/AAB and successful device testing.
6. Do not describe placeholder screens or unconnected services as live product features.
7. Publish a privacy policy that accurately explains local browser storage, server-side chat processing, the configured AI provider, and attachment text sent as chat context.

## Current status

- Existing app name and icon assets: present.
- Existing Android application ID in Capacitor config: present.
- PWA manifest: being aligned with the product identity.
- Public publisher/legal details: awaiting owner input.
- Release keystore: not configured in the repository (correctly kept out of source control).
- Public Play Store listing and privacy-policy URL: not yet published.
