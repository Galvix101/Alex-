# Alex — AI Voice Typing

**Local-first AI voice-typing workspace for English, Hinglish, and Hindi.**

Speak naturally, keep your exact words in a **Raw transcript**, and get clean, punctuated text without added words or changed names, numbers, or dates.

---

## Quick Start (Web Preview)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your own Gemini API key:
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   ```
3. Run the app:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser.

---

## Hotkeys

- **`Alt + A`** — Start listening
- **Single `Alt` tap** — Stop listening & paste (the `Alt` release right after `Alt + A` is ignored)
- **`Alt + A` again** — Also stops as a backup
- You can customize the start hotkey anytime in **Settings → Recording & Hotkeys** (any `Ctrl` / `Alt` / `Shift` / `Win` + `A–Z` / `0–9`, or `F1–F12`).

---

## Languages & Offline Packs

- **English** — Works in **both Online and Offline** modes. Offline uses a lightweight **`whisper-base.en` (~142 MB)** model so you don't need to download a large file.
- **Hindi (Devanagari)** & **Hinglish (Roman letters)** & **Auto** — Whenever you pick them in Offline mode, Alex lets you choose:
  - **Use Online Mode** (instant, no download)
  - **Download Hindi & Multilingual Pack (~809 MB)** once so Hindi works in **both Online and Offline** modes.

---

## Speed & Correction Models

- **Single streaming request** (`POST /api/dictate`) — Shows your **Raw transcript** immediately while **Corrected text** finishes right behind it.
- **Fast mode** (on by default) — Speech-optimized 32 kbps Opus upload for faster turnaround.
- **Instant cleanup (0 ms)** — Optional toggle in **Settings → Speed & Text Processing** to use deterministic rule-based cleanup immediately after speech-to-text.
- **Gemini Correction Models** (in **Settings → AI & Online Providers**):
  - **`gemini-3.5-flash-lite`** *(Default — lightest & fastest)*
  - **`gemini-helium`** *(Fast & balanced proofreading)*
  - **`gemini-4-hydrogen`** *(Extra grammar & Hinglish accuracy)*
  - Custom Gemini model ID field supported.

### Strict Correction Rules
- Fixes grammar, punctuation, and capitalization.
- Removes fillers (`"um"`, `"uh"`, `"you know"`) and accidental duplicate words.
- **Never** adds words you did not say.
- **Never** changes names, numbers, dates, or technical words.
- Always keeps **Raw** and **Corrected** text visible side by side with diff highlights.

---

## History & Storage Privacy

Inspired by **Handy** and **PipeVoice** (lean storage, no audio cached):

- **Text only** — Audio is **never** saved to disk or history.
- **Default cap:** `50` entries (configurable: `25 / 50 / 100 / 200`).
- **Auto-delete:** `After 7 days` by default (configurable: `24 hours / 7 days / 30 days / Never`).
- **Save history ON/OFF** toggle directly on the **History** header, the **Home** footer bar, and **Settings → History & Storage** (turn OFF for zero storage).
- **No personal dictionary feature.**

---

## GitHub & API Key Security

- Your API key is **never** hardcoded or stored in the browser.
- The server reads `process.env.GEMINI_API_KEY` at runtime only.
- `.gitignore` excludes `.env*` files while keeping only the blank `.env.example` placeholder.
- Anyone who clones this repo from GitHub must add their own key.

---

## Building `Alex.exe` on Windows

The standalone C#/.NET 8 Windows desktop project is included in **`windows/AlexWindows/`** (with embedded **`alex.ico`**, **`alex-logo.png`**, global **`Alt+A` / lone-`Alt`** keyboard hook, Windows **DPAPI** key encryption, system tray, floating pill, and clipboard paste/restore).

### Option 1 — Easiest (GitHub Actions, no installs needed)
1. Push this repo to GitHub.
2. Open the **Actions** tab → select **Build Windows Alex.exe** → click **Run workflow** (also runs automatically on pushes touching `windows/AlexWindows/`).
3. Download the **`Alex-Windows-Exe`** artifact and unzip it to get **`Alex.exe`**.

### Option 2 — Build locally on a Windows PC
Install the free **.NET 8 SDK**, open PowerShell inside `windows/AlexWindows/`, and run:

```powershell
dotnet publish -c Release -r win-x64 --self-contained true \
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
```

Your single file appears at `bin\Release\net8.0-windows\win-x64\publish\Alex.exe`.

### Honest Notes (Not Tested on Linux Sandbox)
- Because this workspace runs on Linux without the .NET SDK, the C# Windows project could not be compiled or runtime-tested here.
- Please test on a Windows 10/11 PC: global `Alt+A` start / lone-`Alt` stop hook, menu-bar suppression, clipboard + `Ctrl+V` paste into Notepad/Word/admin windows, DPAPI-encrypted Google/OpenAI keys, system tray minimize, and Start with Windows.
- Offline local Whisper binary inference is not yet bundled in the C# client; offline mode currently provides safe rule-based cleanup out of the box.
