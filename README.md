# 👁️ HiddenMedia X-Ray - Browser Extension

<div align="center">

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-10b981?style=for-the-badge&logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Version](https://img.shields.io/badge/Version-1.0.0-06b6d4?style=for-the-badge)](manifest.json)
[![Theme](https://img.shields.io/badge/Theme-Dark%20%7C%20Light-8b5cf6?style=for-the-badge)](popup/popup.css)
[![License](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-emerald?style=for-the-badge)](https://github.com)

**Instantly detect, reveal, unblur, and extract hidden images, CSS background pictures, and videos on any webpage.**

[Features](#-features-at-a-glance) • [Installation](#-how-to-install) • [Light & Dark Theme](#-light--dark-theme) • [Demo Playground](#-quick-test--demonstration) • [GitHub Setup & Names](#-suggested-github-repository-names)

</div>

---

## ⚡ Features at a Glance

- 🔍 **Universal Hidden Media Detection**:
  - Detects media hidden with `display: none`, `visibility: hidden`, `opacity: 0`, and HTML `hidden` attributes.
  - Catches elements displaced off-screen (e.g. `left: -9999px`, hidden tracking pixels, invisible badges).
  - Uncovers squashed elements with `width: 0`, `height: 0`, or parent `overflow: hidden`.
  - Discovers CSS `background-image` declarations on `<div>` tags, headers, and hero containers.
  - Detects `<video>`, `<source>`, and video `poster` thumbnails.
  - Pierces open **Shadow DOM** web components to extract encapsulated media.
  - Detects lazy-loaded images (`data-src`, `data-original`, `data-lazy-src`, etc.).
  - Uncovers paywalled, teaser, or spoiler media obscured by CSS `filter: blur(...)` or opaque overlay blocks.

- ☀️🌙 **Dynamic Light & Dark Themes**:
  - Seamless 1-click theme switcher in the extension popup header.
  - **Sleek Dark Mode**: Deep obsidian background (`#0a0e1a`) with glassmorphism and emerald/cyan accents.
  - **Crisp Light Mode**: Clean slate background (`#f8fafc`) with high-contrast text and subtle shadows.
  - Theme preference is remembered automatically using browser storage.

- ⚡ **In-Page X-Ray Mode (`Alt+Shift+H`)**:
  - Unhides all hidden images, videos, and backgrounds directly in place on the live webpage.
  - Outlines revealed elements with glowing neon borders (Emerald for images, Cyan for videos, Purple for backgrounds).
  - Injects a floating HUD toolbar in the top-right corner to jump through revealed items (`Next ⏩`) or pulse highlights (`Flash 💡`).
  - Automatically neutralizes blur filters and transparentizes obstruction overlays.

- 🎯 **Targeted Element Spotlight**:
  - Click **"🎯 Locate"** on any media card in the popup to smoothly scroll to its exact position on the page and illuminate it with a pulsing neon radar ring.

- 🖼️ **Full Lightbox & Inspector**:
  - Zoom and preview high-res media inside the popup.
  - Inspect exact dimensions, file type, hiding reason, and source URL.

- 📥 **1-Click Batch Downloads & URL Copy**:
  - Download individual media or batch download all filtered hidden media simultaneously.
  - Copy direct media URLs to your clipboard with a single click.

---

## 🌓 Light & Dark Theme

HiddenMedia X-Ray includes a fully custom, curated dual-theme system:

| Dark Mode (Default) | Light Mode |
| :--- | :--- |
| Deep space aesthetics with subtle glow effects | Ultra-clean, modern paper aesthetic |
| Glassmorphism overlays with low-glare card styling | High-contrast typography and subtle elevation shadows |
| Perfect for night browsing and dev work | Ideal for bright environments and daylight reading |

> **Tip:** Click the **☀️ / 🌙** icon in the top-right of the popup header to toggle anytime.

---

## 🚀 How to Install in Your Browser (Chrome / Edge / Brave / Opera)

You can install and run this extension in under 30 seconds:

1. **Open Extension Management in your browser**:
   - **Google Chrome**: Navigate to `chrome://extensions`
   - **Microsoft Edge**: Navigate to `edge://extensions`
   - **Brave Browser**: Navigate to `brave://extensions`
   - **Opera**: Navigate to `opera://extensions`

2. **Enable Developer Mode**:
   - Turn on the **"Developer mode"** toggle switch in the top-right corner.

3. **Load the Extension**:
   - Click the **"Load unpacked"** button in the top-left toolbar.
   - Select this extension folder:
     ```text
     c:\Users\shah_\OneDrive\Pictures\EXTENSION
     ```

4. **Pin to Toolbar**:
   - Click the puzzle icon 🧩 in your browser toolbar and click the pin icon next to **HiddenMedia X-Ray**.

---

## 🧪 Quick Test & Demonstration

A comprehensive test lab is included in the project:

1. Open [`demo/test-page.html`](demo/test-page.html) directly in your browser.
2. The page demonstrates 10 distinct real-world hidden media scenarios (display none, visibility hidden, opacity 0, offscreen coordinates, zero dimensions, blur filters, paywall overlays, background images, hidden HTML5 video, and lazy-loading).
3. Click the **HiddenMedia X-Ray** extension icon in your browser toolbar or press **`Alt+Shift+H`**.
4. Watch all 10 hidden items get detected, highlighted with neon outlines, unblurred, and cataloged in the gallery!
5. Try clicking the **☀️ Toggle Theme** button on the test page or in the extension popup to see both themes in action!

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action | Scope |
| :--- | :--- | :--- |
| **`Alt+Shift+H`** | Toggle In-Page X-Ray Reveal | Active Webpage |
| **`Esc`** | Close Lightbox Modal | Extension Popup |

*(You can customize this keyboard shortcut anytime at `chrome://extensions/shortcuts`)*

---

## 🌟 Suggested GitHub Repository Names

If you are publishing this project to GitHub, here are top recommended names categorized by vibe:

### 🏆 Top Recommendations
1. `hidden-media-xray` *(Recommended - matches the manifest and branding perfectly)*
2. `xray-media-detector`
3. `media-xray-extension`

### ⚡ Short & Punchy
- `media-xray`
- `unveil-media`
- `ghost-media`
- `pixel-xray`

### 🛠️ Developer & Tool Focused
- `reveal-hidden-media`
- `find-hidden-images`
- `webpage-media-extractor`
- `chrome-hidden-media-detector`

### 💎 Sleek & Brandable
- `Specter-X`
- `DeepLens-Extension`
- `MediaSight`

---

## 🚀 Quick GitHub Setup Commands

To publish this repository to your GitHub account:

```bash
# 1. Initialize git (if not already done)
git init

# 2. Add all files
git add .

# 3. Create your first commit
git commit -m "feat: initial commit for HiddenMedia X-Ray extension with light & dark theme"

# 4. Set default branch to main
git branch -M main

# 5. Add your remote (replace USERNAME and REPO-NAME with your choice)
git remote add origin https://github.com/USERNAME/hidden-media-xray.git

# 6. Push to GitHub
git push -u origin main
```

---

## 📁 Project Structure

```text
EXTENSION/
├── manifest.json         # Manifest V3 configuration & permissions
├── background.js         # Service worker: context menus, badges, shortcuts, downloads
├── generate-icons.js     # Script to generate crisp PNG icons
├── README.md             # Project documentation & GitHub guide
├── icons/
│   ├── icon16.png        # 16x16 icon
│   ├── icon32.png        # 32x32 icon
│   ├── icon48.png        # 48x48 icon
│   └── icon128.png       # 128x128 icon
├── content/
│   ├── content.js        # DOM scanner, Shadow DOM piercer, X-Ray in-page injector, HUD
│   └── content.css       # Neon glowing borders, revealed element overrides, HUD styles
├── popup/
│   ├── popup.html        # Modern popup user interface with theme switcher
│   ├── popup.css         # Curated Dark & Light theme styling, glassmorphism & micro-animations
│   └── popup.js          # Interactive controller: search, filters, zoom lightbox, locator, theme storage
└── demo/
    └── test-page.html    # Interactive test lab covering 10 hidden media scenarios with dual theme
```

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
