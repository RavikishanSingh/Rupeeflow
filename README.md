<div align="center">

<!-- ═══════════════ HERO BANNER ═══════════════ -->
<img src="docs/assets/rupeeflow-banner.png" alt="RupeeFlow — Never forget money you paid for friends" width="100%" />

<br/><br/>

[![Download APK](https://img.shields.io/badge/⬇%20Download%20APK-34.2%20MB-144231?style=for-the-badge&logo=android&logoColor=white)](https://raw.githubusercontent.com/RavikishanSingh/Rupeeflow/main/apk/RupeeFlow.apk)
&nbsp;
[![Features](https://img.shields.io/badge/Features-Bento%20Grid-0E6B46?style=for-the-badge)](#features)
&nbsp;
[![Screenshots](https://img.shields.io/badge/Screenshots-7%20Screens-2563EB?style=for-the-badge)](#screenshots)
&nbsp;
[![Setup](https://img.shields.io/badge/Setup-Checklist-4F46E5?style=for-the-badge)](#setup)
&nbsp;
[![Architecture](https://img.shields.io/badge/Architecture-Diagram-7C3AED?style=for-the-badge)](#architecture)

<br/>

<!-- ═══════════════ CLICKABLE DOWNLOAD HERO CARD ═══════════════ -->
<a href="https://raw.githubusercontent.com/RavikishanSingh/Rupeeflow/main/apk/RupeeFlow.apk">
  <img src="docs/assets/download-card.png" alt="Download RupeeFlow.apk v1.0 Release — 34.2 MB, arm64-v8a, Android 10–16, 100% Offline" width="100%" />
</a>

<br/>

<a href="https://raw.githubusercontent.com/RavikishanSingh/Rupeeflow/main/apk/RupeeFlow.apk">
  <img src="https://img.shields.io/badge/⬇%20%20DIRECT%20DOWNLOAD%20RUPEEFLOW.APK-34.2%20MB%20%E2%80%A2%20V1.0%20RELEASE-144231?style=for-the-badge&logo=android&logoColor=white" alt="Direct Download RupeeFlow.apk" height="40" />
</a>
&nbsp;&nbsp;
<a href="apk/RupeeFlow.apk">
  <img src="https://img.shields.io/badge/View%20APK%20File-apk%2FRupeeFlow.apk-0E6B46?style=for-the-badge&logo=github&logoColor=white" alt="View apk/RupeeFlow.apk" height="40" />
</a>

<br/><br/>

<!-- ═══════════════ 4-STEP WORKFLOW ═══════════════ -->
<img src="docs/assets/workflow-strip.png" alt="How RupeeFlow works in 3 seconds: Pay on UPI, Share Receipt, Auto-Filled, Collect Back" width="100%" />

<br/><br/>

<!-- ═══════════════ BENTO FEATURES ═══════════════ -->
<a id="features"></a>
<img src="docs/assets/features-grid.png" alt="RupeeFlow Features Bento Grid: Multi-App OCR, 6-Layer Smart Categories, Duplicate Guard, Widget/Tile/Shortcuts, 1-Tap Save" width="100%" />

<br/><br/>

<!-- ═══════════════ 7-SCREEN REAL UI GALLERY ═══════════════ -->
<a id="screenshots"></a>
<img src="docs/assets/screenshots-gallery.png" alt="RupeeFlow Real UI Gallery: Share Receipt OCR, Light & Dark Home, Friends, History, Analysis, Settings" width="100%" />

<br/><br/>

<!-- ═══════════════ PRIVACY TRUST BANNER ═══════════════ -->
<img src="docs/assets/privacy-banner.png" alt="Private by Design: 100% On-Device — zero bank passwords, UPI PINs, SMS permission, or cloud uploads" width="100%" />

<br/><br/>

<!-- ═══════════════ SETUP CHECKLIST ═══════════════ -->
<a id="setup"></a>
<img src="docs/assets/setup-guide.png" alt="How to Set Up RupeeFlow on Android: Notification access, Post notifications, Bank alerts, Battery Unrestricted, Overlay, Widget, Quick Settings Tile, App Shortcuts" width="100%" />

<br/><br/>

<!-- ═══════════════ HOW TO USE CHEAT-SHEET ═══════════════ -->
<img src="docs/assets/how-to-use.png" alt="How to Use RupeeFlow: Log manually, Share any receipt, Scan from Gallery, Collect repayment, Remind privately, Analyze & export, Built-in tutorial" width="100%" />

<br/><br/>

<!-- ═══════════════ ARCHITECTURE DIAGRAM ═══════════════ -->
<a id="architecture"></a>
<img src="docs/assets/architecture-diagram.png" alt="RupeeFlow Architecture and Multi-Pass Offline OCR Data Flow" width="100%" />

<br/><br/>

<!-- ═══════════════ PROJECT STRUCTURE & STATS ═══════════════ -->
<img src="docs/assets/project-structure.png" alt="RupeeFlow Project Structure, Language Mix and Test Stats" width="100%" />

<br/><br/>

<!-- ═══════════════ BUILD TERMINAL & BRAND FOOTER ═══════════════ -->
<img src="docs/assets/build-footer.png" alt="Build RupeeFlow from Source — Your money, accounted for." width="100%" />

<br/>

<details>
<summary><b>📋 Copy-Paste Commands &amp; Quick Showcase</b></summary>
<br/>

```bash
# Clone & install
git clone https://github.com/RavikishanSingh/Rupeeflow.git
cd Rupeeflow
npm install

# Type-check, test (9 suites / 39 tests), and lint
npx tsc --noEmit
npm test -- --watchAll=false
npx eslint App.tsx src __tests__ --quiet

# Build standalone offline release APK (arm64-v8a)
cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a
```

<img src="docs/assets/rupeeflow-showcase.png" alt="RupeeFlow 1:1 Launch Showcase" width="520" />

</details>

</div>
