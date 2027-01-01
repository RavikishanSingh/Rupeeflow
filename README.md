<div align="center">

<img src="docs/assets/rupeeflow-banner.png" alt="RupeeFlow Banner" width="100%" />

<br/>

# RupeeFlow

**Never forget money you paid on someone else's behalf.**

A fast, calm, **100% offline** Android expense tracker &amp; friend repayment ledger built with **bare React Native 0.89 (no Expo)**, **Kotlin**, **Google ML Kit OCR**, and **local-first SQLite**.

<br/>

[![Download Android APK](https://img.shields.io/badge/Download%20APK-RupeeFlow%20v1.0%20(34.2%20MB)-144231?style=for-the-badge&logo=android&logoColor=white)](https://raw.githubusercontent.com/RavikishanSingh/Rupeeflow/main/apk/RupeeFlow.apk)

![React Native](https://img.shields.io/badge/React%20Native-0.89.1-144231?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-2563EB?style=flat-square&logo=typescript&logoColor=white)
![Kotlin](https://img.shields.io/badge/Android-Kotlin-7C3AED?style=flat-square&logo=kotlin&logoColor=white)
![ML Kit](https://img.shields.io/badge/OCR-ML%20Kit%20Offline-0E6B46?style=flat-square)
![SQLite](https://img.shields.io/badge/Storage-Local%20SQLite-0891B2?style=flat-square)
![Privacy](https://img.shields.io/badge/Privacy-100%25%20Offline-144231?style=flat-square)

</div>

---

## Download Android APK

<div align="center">

<table>
<tr>
<td align="center" width="760">

<h3>Get RupeeFlow for Android</h3>

<p>Standalone, 100% offline release APK — no server, USB cable, Metro, or sign-up required.</p>

<a href="https://raw.githubusercontent.com/RavikishanSingh/Rupeeflow/main/apk/RupeeFlow.apk">
  <img src="https://img.shields.io/badge/⬇%20%20DOWNLOAD%20RUPEEFLOW.APK-34.2%20MB%20%E2%80%A2%20DIRECT%20DOWNLOAD-144231?style=for-the-badge&logo=android&logoColor=white" alt="Download RupeeFlow.apk" height="44" />
</a>
&nbsp;&nbsp;
<a href="apk/RupeeFlow.apk">
  <img src="https://img.shields.io/badge/View%20File-apk%2FRupeeFlow.apk-0E6B46?style=for-the-badge&logo=github&logoColor=white" alt="Browse apk/RupeeFlow.apk" height="44" />
</a>

<br/><br/>

| Version | Size | Architecture | Compatibility | Mode |
| :---: | :---: | :---: | :---: | :---: |
| `v1.0` Release | `34.2 MB` | `arm64-v8a` | Android `10–16` | `100% Offline` |

</td>
</tr>
</table>

</div>

### Quick Install (4 Steps)

| Step | Action |
| :---: | :--- |
| **1** | Tap the **Download RupeeFlow.apk** button above to save it straight to your phone. |
| **2** | Open the downloaded **`RupeeFlow.apk`** from your browser downloads or **Files / My Files** app. |
| **3** | If Android asks, enable **Install unknown apps** once for that browser/Files app, then tap **Install**. |
| **4** | Open **RupeeFlow** and follow [How to Set Up](#how-to-set-up-first-launch-on-phone) below. |

> [!TIP]
> **Already installed an earlier build?** This release APK uses the same signing key, so it installs cleanly right over your existing app without deleting your saved payments or friends.

---

## Why RupeeFlow?

Most expense trackers categorize spending, but miss the everyday UPI problem:

> *You pay ₹1,500 on Google Pay for dinner, a cab, or groceries for friends — and forget to collect it back by the weekend.*

RupeeFlow answers three simple questions in **3 seconds**:
1. **What did I pay, and through which app?**
2. **Who was it for — Myself, Home, Family, or a Friend?**
3. **Has my friend paid me back yet?**

---

## Screenshots

### Core Flow

| Share Receipt OCR Auto-Fill | Home Dashboard (Light) | Home Dashboard (Dark) |
| :---: | :---: | :---: |
| <img src="docs/assets/screen-receipt-ocr.png" alt="Share Receipt OCR Screen" width="245" /> | <img src="docs/assets/screen-home.png" alt="RupeeFlow Home Screen Light" width="245" /> | <img src="docs/assets/screen-dark-home.png" alt="RupeeFlow Home Screen Dark" width="245" /> |

### Ledger, Analytics & Settings

| Friends & Got Paid | Searchable History | Weekly / Monthly / Yearly Analysis | Settings & Built-In Tutorial |
| :---: | :---: | :---: | :---: |
| <img src="docs/assets/screen-friends.png" alt="Friends Screen" width="195" /> | <img src="docs/assets/screen-history.png" alt="History Screen" width="195" /> | <img src="docs/assets/screen-analysis.png" alt="Analysis Screen" width="195" /> | <img src="docs/assets/screen-settings.png" alt="Settings Screen" width="195" /> |

<details>
<summary><b>View full 1:1 launch showcase graphic</b></summary>
<br/>
<img src="docs/assets/rupeeflow-showcase.png" alt="RupeeFlow Launch Showcase" width="600" />
</details>

---

## Features

### Fast 3-Second Capture
- **Simple 4-tab layout:** `Home`, `History`, `Friends`, `Analysis` — no confusing split calculators or clutter.
- Pick **Myself**, **Home**, **Family**, or **Friend** with one tap.
- iOS-inspired **Liquid Glass UI** with crisp Lucide vector icons, **Light & Dark** aurora themes, animated splash screen, spring-animated floating tab dock, and full Android edge-to-edge / camera cutout safe-area handling.

### Multi-App Share & Offline Receipt OCR
- Share any payment receipt screenshot (`image/*`) or text/SMS (`text/plain`) from **Google Pay**, **BHIM**, **PhonePe**, **Paytm**, **Amazon Pay**, **CRED**, or **WhatsApp Pay** straight to **Add to RupeeFlow**.
- **Bundled Google ML Kit Text Recognition** (100% offline — zero image uploads) extracts:
  - **Amount** (multi-pass pipeline with `ImageDecoder` software bitmaps, downscaling for oversized stylized `₹` numerals, top-half high-contrast crops, and dark/light auto-inversion; skips cashback/reward lines)
  - **Shop or Person name** (distinguishes businesses & merchant QR VPAs like `paytmqr` / `bharatpe` from real people)
  - **Source app** (detected via receipt labels & UPI handle suffixes like `@okicici`, `@paytm`, `@apl`, `@waaxis`, `@upi`)
  - **UPI ID**, **Ref ID / UTR** (`T...`, `PTM...`, `CIC...`, 12-digit), **Date & Time** (DMY, MDY, numeric, time-first), **User note**, and **Payment status** (`success`, `pending`, `failed`, `received`)
- **In-app “Scan receipt” Photo Picker:** Forgot to share right after paying? Tap **Scan receipt** inside the Add sheet to pick any screenshot from Gallery (zero storage permissions needed).
- **One-tap Save on new friends:** If a receipt detects a new person’s name, tap **Save** once — RupeeFlow creates the friend and logs the payment together.

### 6-Layer Smart Auto-Categories
RupeeFlow predicts the right category automatically on shared receipts, gallery scans, notification drafts, friend picks, **and live as you type**:
1. **UPI ID memory** — remembers categories across apps (`Remembered from UPI ID`)
2. **Normalized shop frequency** — strips noise like `PVT LTD` / `PAYTMQR` and weights frequency + recency (`Usually at this shop`)
3. **Friend frequency** — predicts the most common category paid for each friend
4. **Custom user categories** — matches any custom category created in Settings
5. **120+ Indian brands & everyday keywords** — Swiggy, Zomato, Chaayos, Blinkit, Zepto, DMart, Reliance Smart, Uber, Ola, Rapido, IRCTC, HPCL, Jio, Airtel, CRED, Apollo, 1mg, Cult.fit, Rent, Urban Company, BookMyShow, Zudio, Udemy, FNP, and more
6. **Manual override lock** — tapping any category chip locks your choice and teaches RupeeFlow for next time

### Duplicate Guard, Repayments & Reminders
- **Integer-paise arithmetic** everywhere (`₹125.50` = `12550` paise) — zero floating-point rounding errors.
- **Duplicate Ref ID warning:** Flags receipts whose UPI Ref ID is already saved with a `Skip` / `Save duplicate anyway` guard.
- **Friends & `Got Paid` ledger:** Partial or full repayments reduce pending balances while keeping immutable settlement history.
- **Private local reminders:** Schedules on-device `AlarmManager` notifications + optional polite message preview you can manually share via WhatsApp/SMS (never auto-messages anyone).

### History, Analysis & Export
- Search **History** by friend, shop, note, category, date, or amount, and filter by `All / Friends / Home & Family / Myself / Drafts / App`.
- **Weekly, Monthly, Yearly & All-Time Analysis** with previous-period arrows, stacked `Me & Home` vs `For Friends` bar chart, category donut chart, and top friends breakdown.
- Export **CSV reports** (share or save to `Downloads/RupeeFlow`) and **full JSON backups**.

### Home Widget, Quick Settings Tile, Shortcuts & Tutorial
- **Home Screen Widget:** Live SQLite *“Friends owe you”* balance + 1-tap `+` quick-add button.
- **Quick Settings Tile:** Pull down notification shade → tap **RupeeFlow** to log a payment from anywhere.
- **App Shortcuts:** Press & hold the app icon for **Add payment** or **Friends**.
- **Built-in Tutorial:** Open **Settings → How to use RupeeFlow** for a filterable step-by-step guide inside the app.

---

## How to Set Up (First Launch on Phone)

1. **Install & open** `RupeeFlow.apk` and complete onboarding (optional sample records available).
2. Open **Settings → GPay & BHIM Payment Detection**:
   - Enable **Notification access** for RupeeFlow.
   - *(Sideloaded APK on Android 13–16)* If Android blocks it with *Restricted setting*: go to **App Info → ⋮ (top right) → Allow restricted settings**, then return and enable Notification access.
   - Allow **Post notifications** (needed for draft prompts & reminders).
   - Keep **Include other bank/UPI notifications** **ON** — Google Pay rarely posts outgoing payment notifications, so bank debit SMS alerts (via Google/Samsung Messages) are the most reliable automatic trigger.
   - Set **Battery → Unrestricted** (on Samsung One UI, also add RupeeFlow under **Never sleeping apps**).
   - *(Optional)* Turn on **Floating overlay popup** and grant **Display over other apps**.
3. Run the **Test Payment Detector** buttons in Settings (`Simulate GPay ₹500`, `Bank SMS ₹250`, `BHIM ₹420`, `Test dedup`) to verify detection & duplicate guarding without spending real money.
4. *(Optional)* Add quick-access shortcuts:
   - **Widget:** Long-press home screen → **Widgets → RupeeFlow**
   - **Quick Settings Tile:** Swipe down twice → **Edit buttons → drag RupeeFlow into panel**
   - **App Shortcuts:** Press & hold the RupeeFlow icon for **Add payment** / **Friends**

---

## How to Use

| Action | Steps |
| :--- | :--- |
| **Log a payment manually** | Tap **Add a payment** on Home (or `+` on other tabs) → enter amount → pick app & who (`Myself / Home / Family / Friend`) → tap **Save**. |
| **Auto-fill from a receipt** | After paying in GPay, BHIM, PhonePe, Paytm, Amazon Pay, CRED, or WhatsApp Pay → tap **Share receipt** (or take a screenshot) → select **Add to RupeeFlow** → verify → tap **Save**. |
| **Scan a saved screenshot** | Open **Add payment** → tap **Scan receipt** → pick the screenshot from Gallery. |
| **Record a repayment** | Open **Friends** → tap **Got Paid** next to a friend → enter full or partial amount → confirm. |
| **Set a private reminder** | Open **Friends** → tap **Remind** → choose `1 hour / Tomorrow / 3 days / 1 week` (or manually share the polite message preview). |
| **Switch theme** | Open **Settings → Appearance → Dark theme**. |
| **Export data / backups** | Open **Analysis → Export CSV report**, or **Settings → Data, Export & Privacy** for CSV/JSON exports. |
| **Read in-app tutorial** | Open **Settings → How to use RupeeFlow** anytime. |

---

## Architecture

```mermaid
flowchart LR
    U[GPay / BHIM / PhonePe / Paytm / Bank Apps] -->|Share Screenshot / Text| O[Offline ML Kit Multi-Pass OCR]
    U -.->|Debit Alert / Bank SMS| N[Android NotificationListenerService]
    O --> P[ReceiptTextParser.kt]
    N --> D[PaymentNotificationParser.kt]
    P --> C[CaptureSheetModal + Smart Auto-Category]
    D --> C
    M[Manual / Widget / QS Tile / Shortcut] --> C
    C --> DB[(Local SQLite - Shared JS & Kotlin)]
    DB --> R[Friends & Repayments Ledger]
    DB --> A[Weekly / Monthly / Yearly Analysis]
    DB --> W[Home Screen Widget]
    R --> L[Local Reminders - AlarmManager]
```

### Privacy & Security
- **100% local-first SQLite** — zero cloud servers, zero analytics trackers.
- **No bank credentials, no UPI PINs, no `READ_SMS` permission.**
- Notification text is parsed strictly in memory; raw receipt images and raw notification bodies are **never persisted**.
- `RupeeFlowShare` diagnostics log only boolean flags and masked shapes (`A`/`a`/`d`) — zero personal names, amounts, or IDs.
- All repository queries are scoped by `owner_user_id`.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Mobile App** | React Native `0.89.1` (bare CLI, no Expo), React `19.3`, TypeScript `6.0` |
| **UI & Icons** | Custom Liquid Glass theme (`Light` + `Dark`), `lucide-react-native`, `react-native-svg`, `react-native-safe-area-context` |
| **Native Android** | Kotlin (`NotificationListenerService`, `PaymentOverlayService`, `AppWidgetProvider`, `TileService`, Photo Picker, `AlarmManager`, `FileProvider`) |
| **Offline OCR** | Google ML Kit Text Recognition (`com.google.mlkit:text-recognition:16.0.1`) |
| **Database** | Local SQLite (`RupeeFlowDbHelper.kt` shared with JS via `RupeeFlowDbModule.kt`) |
| **Testing** | Jest `29`, Node 22 `node:sqlite` real SQLite integration tests, ESLint, `tsc` |

---

## Project Structure

```text
├── App.tsx                       # Shell, deep-link routing, modals, splash & dock
├── src/
│   ├── domain/                   # Pure business logic (paise, split, receivables, analysis,
│   │                             #   multi-app receipt parser, 6-layer categoryMatcher, CSV)
│   ├── data/                     # SQLite schema, DB adapter, owner-scoped repositories
│   ├── components/               # CaptureSheet, TutorialModal, AnimatedTabDock, Charts,
│   │                             #   GlassBackground, Motion, Lucide Icon, ui primitives
│   ├── screens/                  # Home, History (Transactions), Friends, Analysis,
│   │                             #   Settings, Onboarding, LoadingScreen
│   ├── native/                   # Typed bridge for RupeeFlowNativeModule
│   └── theme/                    # Light & Dark Liquid Glass design tokens
├── android/app/src/main/
│   ├── java/com/rupeeflow/app/   # MainActivity (Share + OCR + Photo Picker), NativeModule,
│   │                             #   ReceiptTextParser, NotificationListener, Overlay,
│   │                             #   WidgetProvider, TileService, ReminderReceiver, DbHelper
│   └── res/                      # Launcher icon, widget layout, shortcuts XML, cutout styles
├── __tests__/                    # Unit + real SQLite integration tests (9 suites, 39 tests)
└── docs/assets/                  # Banner, showcase, logo & 7 real-UI screen graphics
```

---

## Build from Source

### Prerequisites
- **Node.js** `>= 22.11` & npm
- **JDK 17** (`JAVA_HOME` configured)
- **Android Studio / Android SDK** (API `36`, build-tools `37.0.0`, **NDK `28.2.13676358`**, CMake `3.22.1`)

### Commands

```bash
# 1. Clone & install dependencies
git clone https://github.com/RavikishanSingh/Rupeeflow.git
cd Rupeeflow
npm install

# 2. Verify TypeScript, unit + SQLite tests (9 suites / 39 tests), and lint
npx tsc --noEmit
npm test -- --watchAll=false
npx eslint App.tsx src __tests__ --quiet

# 3. Bundle JS & build standalone offline Android APK (arm64-v8a)
npx react-native bundle --platform android --dev false --entry-file index.js \
  --bundle-output android/app/src/main/assets/index.android.bundle \
  --assets-dest android/app/src/main/res
cd android && ./gradlew :app:packageDebug -PreactNativeArchitectures=arm64-v8a
```

### Windows / OneDrive Note
If Ninja 1.10 hits the 260-character path limit under OneDrive, build through a temporary drive alias:
```powershell
subst R: "C:\path\to\Rupeeflow"
cd R:\android
.\gradlew.bat :app:packageDebug -PreactNativeArchitectures=arm64-v8a --no-daemon
subst R: /D
```

Output APKs:
- Release (`34.2 MB`): `android/app/build/outputs/apk/release/app-release.apk` (also published at [`apk/RupeeFlow.apk`](apk/RupeeFlow.apk))
- Debug: `android/app/build/outputs/apk/debug/app-debug.apk`

---

## License

Built for personal use. Feel free to explore, fork, or adapt with attribution.
