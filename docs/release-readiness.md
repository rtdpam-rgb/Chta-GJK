# Chta GJK — Android Release Readiness

## App identity
- [x] App display name: Chta GJK
- [x] Android application ID in Capacitor config: `com.chtagjk.app`
- [x] Existing brand icon and logo source files identified
- [x] Android CI generates a native adaptive launcher icon, legacy launcher icon, and Android 12+ splash-screen branding from the Chta GJK visual identity
- [ ] Confirm public developer / publisher name
- [ ] Confirm support email and website
- [ ] Confirm copyright holder

## Android build and signing
- [x] Capacitor Android build workflow exists for a debug APK.
- [x] CI stamps generated Android Gradle metadata with versionName 3.16.0 and versionCode 31600.
- [x] Automated tests cover the Android version-stamping helper.
- [x] CI workflow installs and launches the debug APK in an Android emulator.
- [x] Emulator smoke test checks the installed package ID's versionName (`3.16.0`) and versionCode (`31600`) after launch.
- [x] Set Android versionName to 3.16.0 and initial CI versionCode to 31600; increment versionCode for every subsequent Play release.
- [x] Add owner-only upload-key generation and GitHub Actions secret setup instructions in `docs/android-release-signing.md`.
- [ ] Generate and securely back up the release keystore.
- [ ] Add release signing values as protected GitHub Actions secrets.
- [ ] Build a release-signed APK for direct distribution, if required.
- [ ] Build a release-signed AAB for Google Play.
- [ ] Test install, upgrade, app icon, splash screen, back navigation, keyboard, status bar, network failures, and offline behavior on physical devices.

## Store and legal readiness
- [x] Add an in-app Data controls disclosure explaining local browser storage, the last-20-message AI request context, attachment text handling, and server/provider processing.
- [ ] Review and complete `docs/privacy-policy-draft.md`, then publish a policy that matches the deployed server and AI-provider data flow.
- [ ] Confirm whether terms of service are required and publish them if applicable.
- [ ] Complete Google Play Data safety and content-rating declarations.
- [ ] Capture phone screenshots and create the feature graphic.
- [ ] Confirm category, audience, countries, pricing, and distribution settings.
- [ ] Review the final listing copy against the actual shipped features.

## Security
- [x] Capacitor Android bridge scheme is explicitly HTTPS; automated tests guard the application ID, app name, web asset directory, and absence of a development server URL in release configuration.
- [x] API server settings reject non-localhost HTTP endpoints; remote API endpoints must use HTTPS.
- [x] No signing keystore or signing passwords are stored in the repository.
- [ ] Verify production API keys exist only in server-side secrets.
- [ ] Verify HTTPS is used for production API traffic.
- [ ] Review logging, retention, account deletion (if accounts are introduced), and AI-provider disclosures.
- [ ] Complete dependency and release-build security review.

## Release gates

A successful debug APK or emulator launch is not a public release. Mark the app ready only after all required identity, signing, privacy, store, and physical-device checks are complete.
