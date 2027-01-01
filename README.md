<div align="center">

<img src="docs/assets/rupeeflow-banner.png" alt="RupeeFlow Banner" width="100%" />

<br/>

# RupeeFlow

**Never forget money you paid on someone else's behalf.**

A fast, calm, **100% offline** Android expense tracker &amp; friend repayment ledger built with **bare React Native 0.89 (no Expo)**, **Kotlin**, **Google ML Kit OCR**, and **local-first SQLite**.

![React Native](https://img.shields.io/badge/React%20Native-0.89.1-144231?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-2563EB?style=flat-square&logo=typescript&logoColor=white)
![Kotlin](https://img.shields.io/badge/Android-Kotlin-7C3AED?style=flat-square&logo=kotlin&logoColor=white)
![ML Kit](https://img.shields.io/badge/OCR-ML%20Kit%20Offline-0E6B46?style=flat-square)
![SQLite](https://img.shields.io/badge/Storage-Local%20SQLite-0891B2?style=flat-square)
![Privacy](https://img.shields.io/badge/Privacy-Zero%20Cloud%20%7C%20No%20SMS%20Perm-144231?style=flat-square)

</div>

---

## Why RupeeFlow?

Most expense trackers categorize spending, but miss the everyday UPI problem:

> *You pay ₹1,500 on Google Pay for dinner, a cab, or groceries for friends — and forget to collect it back by the weekend.*

RupeeFlow focuses on answering three simple questions in **3 seconds**:
1. **What did I pay, and through which app?**
2. **Who was it for — Myself, Home, Family, or a Friend?**
3. **Has my friend paid me back yet?**

---

## Screenshots

| Share Receipt OCR Auto-Fill | Home Dashboard | Spending Analysis |
| :---: | :---: | :---: |
| <img src="docs/assets/screen-receipt-ocr.png" alt="Share Receipt OCR Screen" width="250" /> | <img src="docs/assets/screen-home.png" alt="RupeeFlow Home Screen" width="250" /> | <img src="docs/assets/screen-analysis.png" alt="RupeeFlow Analysis Screen" width="250" /> |

<details>
<summary><b>View full 1:1 launch showcase graphic</b></summary>
<br/>
<img src="docs/assets/rupeeflow-showcase.png" alt="RupeeFlow Launch Showcase" width="600" />
</details>

---

## Key Features

### ⚡ Fast 3-Second Capture
- **Simple 4-tab layout:** `Home`, `History`, `Friends`, `Analysis` — no confusing split calculators or clutter.
- Pick **Myself**, **Home**, **Family**, or **Friend** with one tap.
- iOS-inspired **Liquid Glass UI** with crisp Lucide vector icons, **Light & Dark** aurora themes, animated splash screen, spring-animated floating tab dock, and full Android 16 edge-to-edge / cutout safe-area handling.

### 📸 Multi-App Share & Offline Receipt OCR
- Share any payment receipt screenshot (`image/*`) or text/SMS (`text/plain`) from **Google Pay**, **BHIM**, **PhonePe**, **Paytm**, **Amazon Pay**, **CRED**, or **WhatsApp Pay** straight to **Add to RupeeFlow**.
- **On-device Google ML Kit Text Recognition** (100% offline — zero image uploads) extracts:
  - **Amount** (multi-pass pipeline with `ImageDecoder` software bitmaps, downscaling for oversized stylized `₹` numerals, top-half high-contrast crops, and dark/light auto-inversion; skips cashback/reward lines)
  - **Shop or Person name** (distinguishes businesses & merchant QR VPAs like `paytmqr` / `bharatpe` from real people)
  - **Source app** (detected via receipt text & UPI handle suffixes like `@okicici`, `@paytm`, `@apl`, `@waaxis`, `@upi`)
  - **UPI ID**, **Ref ID / UTR** (`T...`, `PTM...`, `CIC...`, 12-digit), **Date & Time** (DMY, MDY, numeric, time-first), **User note**, and **Payment status** (`success`, `pending`, `failed`, `received`)
- **In-app “Scan receipt” Photo Picker:** Forgot to share right after paying? Tap **Scan receipt** inside the Add sheet to pick any screenshot from Gallery (zero storage permissions needed).
- **One-tap Save on new friends:** If a receipt detects a new person’s name, just tap **Save** — RupeeFlow creates the friend and logs the payment in one tap.

### 🧠 6-Layer Smart Auto-Categories
RupeeFlow predicts the best category automatically (on shared receipts, gallery scans, notification drafts, friend picks, **and live as you type**):
1. **UPI ID memory** — remembers categories across apps (`Remembered from UPI ID`)
2. **Normalized shop frequency** — strips noise like `PVT LTD` / `PAYTMQR` and weights frequency + recency (`Usually at this shop`)
3. **Friend frequency** — predicts the category you most commonly pay for each friend
4. **Custom user categories** — matches any category you create in Settings
5. **120+ Indian brands & everyday keywords** — Swiggy, Zomato, Chaayos, Blinkit, Zepto, DMart, Reliance Smart, Uber, Ola, Rapido, IRCTC, HPCL, Jio, Airtel, CRED, Apollo, 1mg, Cult.fit, Rent, Urban Company, BookMyShow, Zudio, Udemy, FNP, and more
6. **Manual override lock** — tapping a category chip locks your choice and teaches RupeeFlow for next time

### 🛡️ Duplicate Guard & Accurate Accounting
- **Integer-paise arithmetic** everywhere (`₹125.50` = `12550` paise) — zero floating-point rounding bugs.
- **Duplicate Ref ID warning:** Flags receipts whose UPI Ref ID is already saved with a `Skip` / `Save duplicate anyway` confirmation.
- **Friends & `Got Paid` ledger:** Partial or full repayments reduce pending balances while keeping immutable settlement history.
- **Private local reminders:** Schedules on-device `AlarmManager` notifications + optional polite message preview you can manually share via WhatsApp/SMS (never auto-messages anyone).

### 📊 History, Analysis & Export
- Search **History** by friend, shop, note, category, date, or amount, and filter by `All / Friends / Home & Family / Myself / Drafts / App`.
- **Weekly, Monthly, Yearly & All-Time Analysis** with previous-period arrows, stacked `Me & Home` vs `For Friends` bar chart, category donut chart, and top friends breakdown.
- Export **CSV reports** (share or save to `Downloads/RupeeFlow`) and **full JSON backups**.

### 📲 Home Widget, Quick Settings Tile, Shortcuts & Tutorial
- **Home Screen Widget:** Live SQLite *“Friends owe you”* balance + 1-tap `+` quick-add button.
- **Quick Settings Tile:** Pull down notification shade → tap **RupeeFlow** to log a payment from anywhere.
- **App Shortcuts:** Press & hold the launcher icon for **Add payment** or **Friends**.
- **Built-in Tutorial:** Open **Settings → How to use RupeeFlow** for a filterable step-by-step guide inside the app.

---

## How to Use

| Action | Steps |
| :--- | :--- |
| **Log a payment manually** | Tap **Add a payment** on Home (or `+` on other tabs) → enter amount → pick app & who (`Myself / Home / Family / Friend`) → tap **Save**. |
| **Auto-fill from a receipt** | After paying in GPay, BHIM, PhonePe, Paytm, Amazon Pay, CRED, or WhatsApp Pay → tap **Share receipt** (or take a screenshot) → select **Add to RupeeFlow** → verify → tap **Save**. |
| **Scan a saved screenshot** | Open **Add payment** → tap **Scan receipt** → pick the screenshot from Gallery. |
| **Record a repayment** | Open **Friends** → tap **Got Paid** next to a friend → enter full or partial amount → confirm. |
| **Set a private reminder** | Open **Friends** → tap **Remind** → pick `1 hour / Tomorrow / 3 days / 1 week` (or manually share the polite message preview). |
| **Enable automatic alert drafts** | Open **Settings** → turn on **Notification access**, **Post notifications**, **Include other bank/UPI notifications**, and set **Battery → Unrestricted**. |
| **Add Home Widget / Tile** | Long-press home screen → **Widgets → RupeeFlow**; swipe down twice → **Edit buttons → RupeeFlow**. |
| **View Analytics / Export** | Open **Analysis** → switch **Weekly / Monthly / Yearly / All Time** → tap **Export CSV report**. |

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
- `RupeeFlowShare` OCR diagnostics log only boolean flags and masked character shapes (`A`/`a`/`d`) — zero personal names, amounts, or IDs.
- All repository queries are scoped by `owner_user_id` so future multi-user sync plugs in cleanly.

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
├── __tests__/                    # Unit + real SQLite integration test suites (9 suites, 39 tests)
└── docs/assets/                  # Banner, real-UI screen graphics, logo & LinkedIn visual
```

---

## Run, Test & Build Locally

```bash
# 1. Install dependencies
npm install

# 2. Type-check, run tests (9 suites / 39 tests), and lint
npx tsc --noEmit
npm test -- --watchAll=false
npx eslint App.tsx src __tests__ --quiet

# 3. Start Metro bundler (optional for dev)
npm start

# 4. Build standalone offline Android APK (arm64-v8a)
npx react-native bundle --platform android --dev false --entry-file index.js \
  --bundle-output android/app/src/main/assets/index.android.bundle \
  --assets-dest android/app/src/main/res
cd android && ./gradlew :app:packageDebug -PreactNativeArchitectures=arm64-v8a
```

### Windows / OneDrive Build Notes
- Uses `ndkVersion = "28.2.13676358"` (NDK r28c, required by React Native `0.89.1`'s `libc++_shared.so`).
- On Windows with long OneDrive paths, Ninja 1.10 can hit the 260-character path limit. Build via a temporary drive alias:
  ```powershell
  subst R: "C:\path\to\payment app"
  cd R:\android
  .\gradlew.bat :app:packageDebug -PreactNativeArchitectures=arm64-v8a --no-daemon
  subst R: /D
  ```

### Samsung One UI Notes (Android 13–16)
1. Google Pay rarely posts outgoing payment notifications on Android — keep **Include other bank/UPI notifications** ON so bank debit SMS alerts are caught automatically, or share the receipt screenshot straight into **Add to RupeeFlow**.
2. For sideloaded APKs, if **Notification access** shows *Restricted setting*: **App Info → ⋮ (top right) → Allow restricted settings**.
3. Set **Battery → Unrestricted** (and add RupeeFlow to *Never sleeping apps*).

---

## Roadmap
- [ ] Signed Android `release` APK & permanent keystore
- [ ] Import / Restore JSON backup
- [ ] Biometric / fingerprint app lock (`BiometricPrompt`)
- [ ] Haptic feedback & Android 12+ `RenderEffect` real optical blur
- [ ] Monthly spending budget bar & undo toast
- [ ] iOS Swift native bridges (SQLite + Apple Vision Share Extension) & macOS CI build

---

## License

Built for personal use. Feel free to explore, fork, or adapt with attribution.
