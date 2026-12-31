export function downloadWindowsReadme(): void {
  const content = `Alex — AI Voice Typing (Windows 10/11 64-bit & Web Preview)
==========================================================

Quick Start (Windows Single-File Build)
---------------------------------------
1. Download Alex.exe. No Python or .NET install required.
2. Double-click Alex.exe to launch.
3. Press Alt + A anywhere in Windows to start listening.
4. Speak naturally (English, Hinglish, or Hindi).
5. Tap Alt once to stop and paste clean text into the active app.
   (The Alt release right after Alt+A does not stop recording.
    Pressing Alt+A again also stops as a backup.)

Languages & Offline Packs
-------------------------
- English: Works both Online & Offline. Offline uses a lightweight
  whisper-base.en (~142 MB) model (no 809 MB file required).
- Hindi (Devanagari), Hinglish (Roman), & Auto:
  When selected in Offline mode, choose between:
  * Use Online Mode (instant, no download)
  * Download Hindi & Multilingual Pack (~809 MB) once so Hindi
    works in both Online & Offline modes.

Speed & Gemini Correction Models
--------------------------------
- Single streaming request shows Raw text immediately while Corrected
  text finishes right behind it.
- Fast mode (ON by default): 32 kbps speech-optimized audio upload.
- Instant cleanup (0 ms): Optional rule-based cleanup after speech-to-text.
- Gemini Correction Model options:
  * gemini-3.5-flash-lite (Default — lightest & fastest)
  * gemini-helium (Fast & balanced)
  * gemini-4-hydrogen (Extra grammar & Hinglish accuracy)
  * Custom Gemini model ID

Strict AI Correction Rules
--------------------------
- Fixes grammar, punctuation, and capitalization.
- Removes fillers ("um", "uh", "you know") and accidental repeats.
- Never adds words you did not say.
- Never changes names, numbers, dates, or technical words.
- Always keeps Raw and Corrected text visible side by side.

Privacy, History & Storage
--------------------------
- Online Mode sends voice only to your chosen provider. Free tiers have limits.
- Offline Mode keeps voice local with safe rule-based cleanup.
- History saves TEXT ONLY (audio is never saved):
  * Default cap: 50 entries (25 / 50 / 100 / 200)
  * Auto-delete: After 7 days (24h / 7d / 30d / Never)
  * Save history ON/OFF toggle on History, Home bar, and Settings
- No personal dictionary feature.
- GitHub-safe: API key is read from process.env.GEMINI_API_KEY only and
  never hardcoded or stored in the browser (.env* is gitignored).

Reference Designs Reviewed
--------------------------
- OpenWhispr (fast streaming + lightweight local)
- Handy (history limit / auto-delete / Save History OFF privacy controls)
- PipeVoice (lean 50-entry cap and small ~142 MB local English model)

How to Get Alex.exe (Included C#/.NET 8 Project)
------------------------------------------------
The standalone Windows project is in windows/AlexWindows/ with:
- Embedded multi-size alex.ico and alex-logo.png
- Global Alt+A start / lone-Alt stop hook (WH_KEYBOARD_LL)
- Windows DPAPI encrypted storage for your own Google/OpenAI API keys
- System tray, floating pill, and clipboard + Ctrl+V paste/restore
- Default gemini-3.5-flash-lite correction model & lean 50-entry history

Option 1 — GitHub Actions (Easiest, nothing to install):
1. Push this repo to GitHub.
2. Open the Actions tab -> Build Windows Alex.exe -> Run workflow.
3. Download the Alex-Windows-Exe artifact and unzip to get Alex.exe.

Option 2 — Build on your Windows PC (.NET 8 SDK):
Inside windows/AlexWindows/, run:
dotnet publish -c Release -r win-x64 --self-contained true \\
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true

Honest Notes
------------
- Written in a Linux sandbox without the .NET SDK, so Alex.exe could not
  be compiled or runtime-tested here. Please test on Windows 10/11:
  * Global Alt+A / lone-Alt hook and menu-bar suppression
  * Paste into Notepad, Word, browsers, and elevated/admin apps
  * DPAPI key encryption, system tray minimize, Start with Windows
- Offline local Whisper binary inference is not yet bundled in the C#
  client; offline mode currently uses safe rule-based cleanup.
`;

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Alex-Windows-README.txt';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
