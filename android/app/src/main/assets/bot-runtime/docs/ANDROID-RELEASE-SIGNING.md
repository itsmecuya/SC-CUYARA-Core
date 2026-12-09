# Android Release Signing, Key Custody & Distribution Guide — CUYARA Lite

- **Application ID / Namespace**: `com.cuyara.lite` (Debug builds install side-by-side as `com.cuyara.lite.debug`)
- **Target Version Baseline**: `versionCode = 5`, `versionName = "1.0.0"` (`minSdk = 26`, `targetSdk = 36`, ABI `arm64-v8a`)
- **Current Key Status**: **NO keystore binary or password is stored in this repository or workspace.** Permanent Release keystore is held securely by the owner and configured in GitHub Actions encrypted secrets (`CUYARA_LITE_*`). The build pipeline is **fail-closed** on Release builds when signing credentials are absent.

---

## 1. Audit Summary & Key Separation Rules

1. **No Embedded Secrets**: Zero `.jks`, `.keystore`, `.p12`, `.pfx`, `keystore.properties`, or signing passwords are stored in tracked source files, `project.zip`, or Android `assets/`.
2. **Debug vs Release Isolation**:
   - `debug` builds use `com.cuyara.lite.debug` (`-debug` version suffix) and Android's default debug key (or optional `CUYARA_DEBUG_KEYSTORE_*` CI secrets) and remain **100% independent** of Release credentials.
   - `release` builds use `com.cuyara.lite`, APK Signature Scheme **v2 & v3** (`enableV1Signing = false`, `enableV2Signing = true`, `enableV3Signing = true`), and **fail immediately** if Release keystore credentials are missing or the keystore file does not exist.
   - **Never** sign a Release APK with a temporary Debug key, and **never** regenerate or replace your permanent Release key without a formal migration plan.

---

## 2. Generating Your Permanent Release Keystore (Windows PowerShell)

Perform this step **only on your trusted personal machine**, never inside a shared or temporary cloud workspace.

### Step 2.1 — PowerShell Prechecks (JDK `keytool` & Secure Directory)

```powershell
# 1. Verify JDK keytool is installed (Android Studio JBR or Temurin JDK 17+)
$keytool = Get-Command keytool -ErrorAction SilentlyContinue
if (-not $keytool) {
    # Fallback to Android Studio bundled JBR if not on PATH
    $studioKeytool = "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe"
    if (Test-Path $studioKeytool) {
        $env:Path = "C:\Program Files\Android\Android Studio\jbr\bin;$env:Path"
        $keytool = Get-Command keytool
    } else {
        throw "keytool not found. Install JDK 17+ or Android Studio first."
    }
}
java -version
keytool -help | Select-String "genkeypair"

# 2. Create a private directory OUTSIDE the repository folder
$KeyDir = "$HOME\cuyara-release-keys"
New-Item -ItemType Directory -Force -Path $KeyDir | Out-Null
$KeystorePath = Join-Path $KeyDir "cuyara-release.jks"
if (Test-Path $KeystorePath) {
    throw "Refusing to overwrite existing keystore at $KeystorePath!"
}
```

### Step 2.2 — Generate Permanent RSA 4096-bit Keypair (Interactive Password Prompt)

Choose your own strong alias (example placeholder `<YOUR_KEY_ALIAS>`) and strong passwords stored in your password manager **before** running this command. Do **not** pass `-storepass` or `-keypass` on the command line so passwords never enter PowerShell command history (`ConsoleHost_history.txt`).

```powershell
# Recommended cryptographic parameters:
# - Keystore format: PKCS12 (modern standard supported by keytool & apksigner; .jks extension works seamlessly)
# - Algorithm / Size: RSA 4096-bit
# - Validity: 10000 days (~27 years, avoids certificate expiration during app lifetime)
# - Distinguished Name (dname): fill with your real maintainer identity

keytool -genkeypair `
  -v `
  -storetype PKCS12 `
  -keystore "$HOME\cuyara-release-keys\cuyara-release.jks" `
  -alias "<YOUR_KEY_ALIAS>" `
  -keyalg RSA `
  -keysize 4096 `
  -validity 10000 `
  -dname "CN=CUYARA Lite, OU=Mobile Engineering, O=CUYARA, L=Jakarta, ST=DKI Jakarta, C=ID"
```

When prompted interactively:
- Enter a unique, high-entropy **keystore password** (20+ characters).
- Enter a **key password** (or press Enter in PKCS12 mode where store and key passwords match; record both clearly in your password manager).

### Step 2.3 — Record the Permanent Certificate Fingerprint

```powershell
keytool -list -v `
  -keystore "$HOME\cuyara-release-keys\cuyara-release.jks" `
  -alias "<YOUR_KEY_ALIAS>" | Select-String -Pattern "Alias name:|Owner:|Issuer:|Valid from:|SHA1:|SHA256:"
```

Save the resulting **SHA-256** and **SHA-1** fingerprints into your offline password manager and fill in the non-secret verification ledger below:

- **Expected Local Keystore Path (outside repo)**: `%USERPROFILE%\cuyara-release-keys\cuyara-release.jks`
- **Dedicated CUYARA Lite Key Alias**: `cuyara-lite`
- **Expected Release Certificate SHA-256**: `27:3A:5E:0F:60:52:90:62:B0:A8:18:63:13:8C:A2:46:3B:49:14:D4:06:B2:D1:05:7B:E8:09:BE:8F:E0:75:FE`
- **Expected Release Certificate SHA-1**: Kept in owner custody ledger

---

## 3. Key Custody & Dual-Backup Policy

Losing your permanent Release keystore or forgetting its passwords is **irreversible**:
- Existing users on Android devices **cannot install APK updates** signed with a different key without uninstalling first (wiping local WhatsApp sessions, PINs, and offline Student Workspace data).
- Google Play distribution rejects updates signed with an unknown upload/signing key unless Play App Signing reset is completed.

### Mandatory Custody Checklist
1. **Password Manager**: Store the keystore password, key password, alias, and SHA-256 fingerprint in an encrypted password manager (e.g., Bitwarden / 1Password / KeePassXC).
2. **Backup Copy #1 (Offline Encrypted Storage)**: Copy `cuyara-release.jks` onto an encrypted external USB drive or hardware-encrypted volume stored in a physically safe place.
3. **Backup Copy #2 (Separate Location)**: Store a second encrypted backup (e.g., encrypted `.7z`/`.zip` archive with a separate passphrase or secure cloud vault separate from GitHub) at a **second independent physical/cloud location**.
4. **Never Commit**: Keep `cuyara-release.jks` and `android/keystore.properties` completely outside tracked Git directories. Both `/.gitignore`, `/android/.gitignore`, and `scripts/bundle-project-zip.mjs` actively block them.

---

## 4. Local Release Signing Setup

Choose **one** untracked method:

### Option A — Untracked `android/keystore.properties`
Copy `android/keystore.properties.example` to `android/keystore.properties` and fill in your local path and credentials (file stays ignored by Git):

```properties
storeFile=C:/Users/<USER>/cuyara-release-keys/cuyara-release.jks
storePassword=<YOUR_STORE_PASSWORD>
keyAlias=<YOUR_KEY_ALIAS>
keyPassword=<YOUR_KEY_PASSWORD>
```

### Option B — PowerShell Session Environment Variables
```powershell
$env:CUYARA_RELEASE_KEYSTORE_PATH = "$HOME\cuyara-release-keys\cuyara-release.jks"
$env:CUYARA_RELEASE_KEY_ALIAS = "<YOUR_KEY_ALIAS>"
# Prompt securely in memory without writing to terminal history:
$secStore = Read-Host "Keystore password" -AsSecureString
$env:CUYARA_RELEASE_STORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secStore)
)
$secKey = Read-Host "Key password" -AsSecureString
$env:CUYARA_RELEASE_KEY_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secKey)
)
```

### Build Local Signed Release APK
```powershell
npm run build
npm run bundle:android-assets
cd android
gradle assembleRelease --no-daemon
```

> If Release credentials are missing or the keystore path is invalid, Gradle intentionally **fails immediately** with `GradleException` instead of producing an unsigned Release APK.

---

## 5. GitHub Actions CI Release Signing Setup

`.github/workflows/ci-build.yml` keeps Debug CI independent (`assembleDebug` always runs) and signs `assembleRelease` automatically when all 4 repository secrets are configured:

| GitHub Repository Secret Name | Description |
|---|---|
| `CUYARA_LITE_KEYSTORE_BASE64` | Single-line Base64 encoding of your `.jks` keystore file |
| `CUYARA_LITE_STORE_PASSWORD` | Release keystore password |
| `CUYARA_LITE_KEY_ALIAS` | Release key alias (`cuyara-lite`) |
| `CUYARA_LITE_KEY_PASSWORD` | Release key password |

### Generating `CUYARA_LITE_KEYSTORE_BASE64` Safely in PowerShell (Clipboard Only)
```powershell
$bytes = [System.IO.File]::ReadAllBytes("$HOME\cuyara-release-keys\cuyara-release.jks")
[Convert]::ToBase64String($bytes) | Set-Clipboard
Write-Host "Base64 keystore copied to clipboard (not printed to terminal)."
```

Then in GitHub → **Repository Settings → Secrets and variables → Actions → New repository secret**, paste the 4 secrets.
- CI decodes the keystore exclusively to `$RUNNER_TEMP/cuyara-signing/cuyara-release.jks` with `chmod 600`.
- CI never echoes secrets, never uploads the keystore as an artifact, and removes `$RUNNER_TEMP/cuyara-signing` under `if: always()`.
- Triggering **Run workflow (`workflow_dispatch`)** with `require_release_signing = true` enforces Release signing presence.

---

## 6. Signature Verification Procedure (Local Verification)

Before distributing any Release APK (`android/app/build/outputs/apk/release/app-release.apk`):

```powershell
$SdkRoot = "$env:LOCALAPPDATA\Android\Sdk"
$BuildTools = Get-ChildItem "$SdkRoot\build-tools" | Sort-Object Name -Descending | Select-Object -First 1
$ApkSigner = Join-Path $BuildTools.FullName "apksigner.bat"
$Aapt2 = Join-Path $BuildTools.FullName "aapt2.exe"
$ApkPath = ".\android\app\build\outputs\apk\release\app-release.apk"

# 1. Verify APK signature & signature schemes (must report v2=true and v3=true)
& $ApkSigner verify --verbose --print-certs $ApkPath

# 2. Verify Package ID is com.cuyara.lite (NOT com.cuyara.lite.debug)
& $Aapt2 dump packagename $ApkPath

# 3. Inspect certificate via keytool & compare SHA-256 against Section 2.3 record
keytool -printcert -jarfile $ApkPath

# 4. Confirm Release cert SHA-256 differs from Debug APK cert SHA-256
keytool -printcert -jarfile ".\android\app\build\outputs\apk\debug\app-debug.apk"
```

---

## 7. Play Protect & Distribution Considerations

- **Signing ≠ Play Protect Whitelist**: A permanent v2/v3 Release signature guarantees author identity and seamless upgrades, **but it does not automatically remove Google Play Protect sideload warnings** on new or unknown certificates.
- **No Bypass / No Protection Removal**: Never disable Android security flags, obfuscate to evade analysis, or ask users to turn off Play Protect.
- **Sideload & Play Store Guidance**:
  - When sideloading a newly signed Release APK directly, follow the official Google Play Protect App Appeal workflow documented in [`SECURITY_AND_PLAY_PROTECT_READINESS.md`](../SECURITY_AND_PLAY_PROTECT_READINESS.md).
  - For Google Play Console publishing, enroll in **Google Play App Signing**, upload an AAB (`gradle bundleRelease`), and keep your local permanent keystore safely archived as your upload/original key.
