<div align="center">

<img src="docs/assets/rupeeflow-banner.png" alt="RupeeFlow — Never forget money you paid for friends" width="100%" />

<br/><br/>

[![Download APK](https://img.shields.io/badge/⬇%20Download%20APK-34.2%20MB-144231?style=for-the-badge&logo=android&logoColor=white)](https://raw.githubusercontent.com/RavikishanSingh/Rupeeflow/main/apk/RupeeFlow.apk)
&nbsp;
[![Features](https://img.shields.io/badge/✨%20Features-Bento%20Tour-0E6B46?style=for-the-badge)](#features)
&nbsp;
[![Screenshots](https://img.shields.io/badge/📱%20Screens-7%20Real%20UI-2563EB?style=for-the-badge)](#screenshots)
&nbsp;
[![Setup Guide](https://img.shields.io/badge/⚙%20Setup-Quick%20Start-4F46E5?style=for-the-badge)](#how-to-set-up)

<br/>

![React Native](https://img.shields.io/badge/React%20Native-0.89.1-144231?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-2563EB?style=flat-square&logo=typescript&logoColor=white)
![Kotlin](https://img.shields.io/badge/Android-Kotlin-7C3AED?style=flat-square&logo=kotlin&logoColor=white)
![ML Kit](https://img.shields.io/badge/OCR-ML%20Kit%20Offline-0E6B46?style=flat-square)
![SQLite](https://img.shields.io/badge/Storage-Local%20SQLite-0891B2?style=flat-square)
![Tests](https://img.shields.io/badge/Tests-9%20Suites%20%7C%2039%20Passing-16A34A?style=flat-square)

</div>

<br/>

<!-- ═══════════════ DOWNLOAD HERO CARD ═══════════════ -->
<a href="https://raw.githubusercontent.com/RavikishanSingh/Rupeeflow/main/apk/RupeeFlow.apk">
  <img src="docs/assets/download-card.png" alt="Download RupeeFlow.apk v1.0 Release (34.2 MB, arm64-v8a, Android 10–16, 100% Offline)" width="100%" />
</a>

<div align="center">

<br/>

<a href="https://raw.githubusercontent.com/RavikishanSingh/Rupeeflow/main/apk/RupeeFlow.apk">
  <img src="https://img.shields.io/badge/⬇%20%20DIRECT%20DOWNLOAD%20RUPEEFLOW.APK-34.2%20MB%20%E2%80%A2%20V1.0%20RELEASE-144231?style=for-the-badge&logo=android&logoColor=white" alt="Direct Download RupeeFlow.apk" height="40" />
</a>
&nbsp;&nbsp;
<a href="apk/RupeeFlow.apk">
  <img src="https://img.shields.io/badge/Inspect%20File-apk%2FRupeeFlow.apk-0E6B46?style=for-the-badge&logo=github&logoColor=white" alt="Browse apk/RupeeFlow.apk" height="40" />
</a>

</div>

<br/>

| Step | Quick Install on Android |
| :---: | :--- |
| **1** | Tap the **Download APK** banner or button above to save **`RupeeFlow.apk`** (`34.2 MB`) locally. |
| **2** | Open the downloaded file from your browser Downloads or **Files / My Files** app. |
| **3** | Allow **Install unknown apps** once if prompted, then tap **Install**. |
| **4** | Launch **RupeeFlow** and enable permissions under [How to Set Up](#how-to-set-up). |

> [!TIP]
> **Upgrading from an older build?** This APK uses the same signing key, so it installs cleanly right over your existing app without erasing saved payments or friends.

---

<!-- ═══════════════ HOW IT WORKS STRIP ═══════════════ -->
## How It Works

<img src="docs/assets/workflow-strip.png" alt="How RupeeFlow works in 3 seconds: Pay on UPI, Share Receipt, Auto-Filled, Collect Back" width="100%" />

---

<!-- ═══════════════ BENTO FEATURES GRID ═══════════════ -->
<a id="features"></a>
## Features at a Glance

<img src="docs/assets/features-grid.png" alt="RupeeFlow Features Bento Grid: Multi-App OCR, 6-Layer Smart Categories, Duplicate Guard, Widget/Tile/Shortcuts, 1-Tap Save" width="100%" />

<br/>

---

<!-- ═══════════════ REAL UI SCREENSHOTS ═══════════════ -->
<a id="screenshots"></a>
## Screenshots

<div align="center">

| Share Receipt OCR | Home (Light Glass) | Home (Dark Glass) |
| :---: | :---: | :---: |
| <img src="docs/assets/screen-receipt-ocr.png" alt="Share Receipt OCR Screen" width="245" /> | <img src="docs/assets/screen-home.png" alt="Home Screen Light" width="245" /> | <img src="docs/assets/screen-dark-home.png" alt="Home Screen Dark" width="245" /> |

<br/>

| Friends & Got Paid | Searchable History | Weekly / Monthly / Yearly | Settings & Tutorial |
| :---: | :---: | :---: | :---: |
| <img src="docs/assets/screen-friends.png" alt="Friends Screen" width="195" /> | <img src="docs/assets/screen-history.png" alt="History Screen" width="195" /> | <img src="docs/assets/screen-analysis.png" alt="Analysis Screen" width="195" /> | <img src="docs/assets/screen-settings.png" alt="Settings & Tutorial Screen" width="195" /> |

<br/>

<details>
<summary><b>🖼 View 1:1 Launch Showcase Graphic</b></summary>
<br/>
<img src="docs/assets/rupeeflow-showcase.png" alt="RupeeFlow Launch Showcase" width="580" />
</details>

</div>

---

<!-- ═══════════════ PRIVACY BANNER ═══════════════ -->
## Privacy & Local-First Trust

<img src="docs/assets/privacy-banner.png" alt="Private by Design: Never requests bank passwords, UPI PINs, SMS permission, or cloud uploads. Always local SQLite, offline ML Kit OCR, integer-paise math, CSV/JSON export." width="100%" />

---

<!-- ═══════════════ SETUP & USAGE ═══════════════ -->
<a id="how-to-set-up"></a>
## How to Set Up

| Setting | Where | Why |
| :--- | :--- | :--- |
| **Notification access** | `Settings → Payment Detection` | Reads GPay / BHIM / bank debit alerts locally in memory. *(On Android 13–16 sideloads: App Info → ⋮ → **Allow restricted settings** first.)* |
| **Post notifications** | `Settings → Payment Detection` | Shows draft confirmation prompts & private repayment reminders. |
| **Include bank/UPI alerts** | Keep toggle **ON** | Google Pay rarely posts outgoing notifications — bank debit SMS alerts (via Google/Samsung Messages) trigger drafts reliably. |
| **Battery → Unrestricted** | `App Info → Battery` | Prevents One UI / Android from stopping the listener in the background. |
| **Floating overlay popup** | Optional toggle | Displays a quick card over other apps (requires *Display over other apps*). |
| **Home Widget** | Long-press Home → `Widgets` | Live *Friends owe you* balance + 1-tap `+` quick-add button. |
| **Quick Settings Tile** | Shade → `Edit buttons` | Drag **RupeeFlow** into your panel to log payments from anywhere. |
| **App Shortcuts** | Long-press app icon | Jump straight to **Add payment** or **Friends**. |

## How to Use

| Action | 1-Line Workflow |
| :--- | :--- |
| **Log manually** | Home → **Add a payment** → enter `₹` amount → pick app & who (`Myself / Home / Family / Friend`) → **Save**. |
| **Share any receipt** | GPay / BHIM / PhonePe / Paytm / Amazon / CRED / WhatsApp → **Share receipt** → **Add to RupeeFlow** → **Save**. |
| **Scan from Gallery** | Open **Add payment** → tap **Scan receipt** → select any saved screenshot (zero storage permission needed). |
| **Collect repayment** | **Friends** tab → **Got Paid** → enter full or partial amount → confirm (history is preserved). |
| **Remind privately** | **Friends** tab → **Remind** → local notification or optional manual WhatsApp/SMS message preview. |
| **Analyze & export** | **Analysis** tab → switch **Weekly / Monthly / Yearly / All Time** → **Export CSV report**. |
| **Built-in guide** | **Settings → How to use RupeeFlow** opens an interactive filterable tutorial inside the app. |

---

<!-- ═══════════════ TECHNICAL DETAILS (CLEAN COLLAPSIBLE) ═══════════════ -->
<details>
<summary><b>🏗 Architecture & Data Flow</b></summary>
<br/>

```mermaid
flowchart LR
    U[GPay / BHIM / PhonePe / Paytm / Bank Apps] -->|Share Screenshot / Text| O[Offline ML Kit Multi-Pass OCR]
    U -.->|Debit Alert / Bank SMS| N[Android NotificationListenerService]
    O --> P[ReceiptTextParser.kt]
    N --> D[PaymentNotificationParser.kt]
    P --> C[CaptureSheetModal + 6-Layer Auto-Category]
    D --> C
    M[Manual / Widget / QS Tile / Shortcut] --> C
    C --> DB[(Local SQLite — Shared JS & Kotlin)]
    DB --> R[Friends & Repayments Ledger]
    DB --> A[Weekly / Monthly / Yearly Analysis]
    DB --> W[Home Screen Widget]
    R --> L[Local Reminders — AlarmManager]
```

- **Tech stack:** Bare React Native `0.89.1` (no Expo) • React `19.3` • TypeScript `6.0` • Kotlin • Google ML Kit Text Recognition `16.0.1` • Local SQLite • `lucide-react-native` • `react-native-svg` • Jest `29` + Node 22 `node:sqlite`.
- **Smart OCR pipeline:** Uses `ImageDecoder` software bitmaps + 5 fallback downscale/crop/high-contrast/inversion passes so oversized stylized `₹` numerals are extracted reliably in light or dark mode.
- **Diagnostics:** `RupeeFlowShare` logs only boolean flags and masked shapes (`A`/`a`/`d`) — never names, amounts, or IDs.

</details>

<details>
<summary><b>📂 Project Structure</b></summary>
<br/>

```text
├── apk/RupeeFlow.apk             # Direct-download standalone release APK (34.2 MB)
├── App.tsx                       # Shell, deep-link routing, modals, splash & dock
├── src/
│   ├── domain/                   # Pure logic: paise, split, receivables, analysis,
│   │                             #   multi-app receiptParser, 6-layer categoryMatcher, csv
│   ├── data/                     # SQLite schema, DB adapter, owner-scoped repositories
│   ├── components/               # CaptureSheet, TutorialModal, AnimatedTabDock, Charts,
│   │                             #   GlassBackground, Motion, Lucide Icon, ui primitives
│   ├── screens/                  # Home, History, Friends, Analysis, Settings, Onboarding
│   ├── native/                   # Typed bridge to RupeeFlowNativeModule
│   └── theme/                    # Light & Dark Liquid Glass design tokens
├── android/app/src/main/
│   ├── java/com/rupeeflow/app/   # MainActivity (Share + OCR + Photo Picker), NativeModule,
│   │                             #   ReceiptTextParser, NotificationListener, Overlay,
│   │                             #   WidgetProvider, TileService, ReminderReceiver, DbHelper
│   └── res/                      # App icon, widget layout, shortcuts XML, cutout styles
├── __tests__/                    # 9 Jest + real SQLite test suites (39 tests)
└── docs/assets/                  # Banner, download card, workflow, bento grid, privacy bar & UI screens
```

</details>

<details>
<summary><b>🛠 Build from Source</b></summary>
<br/>

**Prerequisites:** Node.js `>= 22.11` • JDK `17` • Android SDK `36` • build-tools `37.0.0` • **NDK `28.2.13676358`** • CMake `3.22.1`

```bash
# Clone & install
git clone https://github.com/RavikishanSingh/Rupeeflow.git
cd Rupeeflow
npm install

# Type-check, test (9 suites / 39 tests), and lint
npx tsc --noEmit
npm test -- --watchAll=false
npx eslint App.tsx src __tests__ --quiet

# Build standalone offline arm64-v8a release APK
cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

**Windows / OneDrive tip:** Map a short drive alias to avoid Ninja 1.10's 260-char path limit:
```powershell
subst R: "C:\path\to\Rupeeflow"
cd R:\android
.\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon
subst R: /D
```

Output APKs:
- Release (`34.2 MB`): `android/app/build/outputs/apk/release/app-release.apk` (published at [`apk/RupeeFlow.apk`](apk/RupeeFlow.apk))
- Debug: `android/app/build/outputs/apk/debug/app-debug.apk`

</details>

---

<div align="center">

<img src="docs/assets/rupeeflow-logo.png" alt="RupeeFlow Logo" width="52" />

<br/>

**RupeeFlow — Your money, accounted for.**

Built for personal use • Star the repo if you find it useful ⭐

</div>
