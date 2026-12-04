# Chta GJK — Android Release Signing

This guide prepares a private Android upload key for a future Google Play App Bundle (AAB). It does **not** create or upload a keystore automatically.

## Before you start

- Confirm the legal publisher / developer identity and keep it consistent with the Play Console account.
- Choose one trusted owner for the upload key and store an encrypted offline backup in a separate secure location.
- Keep the upload keystore for the lifetime of this Android application. Losing it can complicate future updates.
- Never commit a `.jks`, `.keystore`, password, signing properties file, or base64 keystore data to Git.

## 1. Generate the upload keystore locally

Install a current JDK so that `keytool` is available. Run this command in a private terminal on a trusted computer:

```sh
keytool -genkeypair -v \
  -keystore chta-gjk-upload.jks \
  -alias chta-gjk-upload \
  -keyalg RSA -keysize 4096 -validity 10000
```

Keytool prompts for the keystore password, key password, and certificate identity. Use unique strong passwords and store them in a password manager. Do not paste them into chat, source files, terminal history, or issue comments.

Create and verify a secure offline backup before using the key in CI. Record the alias exactly as entered.

## 2. Prepare GitHub Actions secrets

In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**. Add these secrets:

| Secret name | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 encoding of the complete `.jks` file |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | `chta-gjk-upload` (or the alias you chose) |
| `ANDROID_KEY_PASSWORD` | Key password |

To create the base64 value locally:

**macOS / Linux**
```sh
base64 < chta-gjk-upload.jks | tr -d '\\n'
```

**PowerShell**
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("chta-gjk-upload.jks"))
```

Copy the output directly into the GitHub secret field. Do not save the encoded output in the repository. Treat it as the private key itself.

## 3. Release build gate

The release workflow should run only after all four secrets exist. It should:

1. Decode the keystore into a temporary runner directory.
2. Configure Gradle signing from environment variables, never from committed files.
3. Build `bundleRelease` and upload the resulting `.aab` as a protected CI artifact.
4. Remove the temporary keystore even if the build fails.
5. Never print secret values or signing configuration to logs.

The debug APK workflow is separate and does not need the upload key.

## 4. Google Play App Signing

For a new Play app, enroll in Google Play App Signing and use this key as the upload key when prompted. Google Play manages the app-signing key for distribution; the local upload key authenticates bundles you submit. Follow the current Play Console guidance for key enrollment and any future upload-key reset.

## 5. Release checklist

- [ ] Verify the package ID is exactly `com.chtagjk.app`.
- [ ] Confirm the Play Console app entry uses that same package ID.
- [ ] Verify `versionName` and increment `versionCode` for every upload.
- [ ] Confirm all four GitHub Actions secrets are configured.
- [ ] Confirm the AAB is signed and accepted by Play Console's internal testing track.
- [ ] Test install and upgrade on real Android devices.
- [ ] Keep at least two secure offline backups of the keystore and recovery information.

**Current status:** no release keystore has been generated or stored by this project. No signed release AAB is claimed to exist. Complete the owner-controlled steps above before enabling a release build.
