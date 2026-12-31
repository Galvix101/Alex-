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

Note About This Web Preview Environment
---------------------------------------
This interactive web preview runs inside a Linux sandbox where native
Windows .NET compilation is unavailable:
- Alex.exe could not be compiled inside this browser sandbox.
- Windows-specific features to verify on a Windows 10/11 PC:
  * Global low-level keyboard hook (WH_KEYBOARD_LL) for lone-Alt tap
  * Suppressing Windows menu-bar activation after lone Alt
  * Clipboard + Ctrl+V paste into Notepad, Word, and elevated/admin apps
  * Windows Credential Manager encryption for user-supplied API keys
  * System tray minimize and Start with Windows registry entry
  * Local Whisper binary download and CPU/GPU inference

Packaging Command (When Building the Native .NET 8 WPF/WinForms App on Windows)
-------------------------------------------------------------------------------
dotnet publish -c Release -r win-x64 --self-contained true \\
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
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
