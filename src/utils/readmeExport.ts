export function downloadWindowsReadme(): void {
  const content = `Alex — AI Voice Typing (Windows 10/11 64-bit)
==============================================

Quick Start (Windows Single-File Build)
---------------------------------------
1. Download Alex.exe. No Python or .NET install required.
2. Double-click Alex.exe to launch.
3. Press Alt + A anywhere in Windows to start listening.
4. Speak naturally (English, Hinglish, or Hindi).
5. Tap Alt once to stop and paste clean text into the active app.
   (The Alt release right after Alt+A does not stop recording.
    Pressing Alt+A again also stops as a backup.)

Languages Supported
-------------------
- Auto: Detects English, Hinglish, or Hindi automatically.
- English: Tuned for Indian English accents and fast speech.
- Hinglish: Hindi + English mixed, written in Roman letters.
- Hindi: Written in Devanagari script.

Strict AI Correction Rules
--------------------------
- Fixes grammar, punctuation, and capitalization.
- Removes fillers ("um", "uh", "you know") and accidental repeats.
- Never adds words you did not say.
- Never changes names, numbers, dates, or technical words.
- Always keeps Raw and Corrected text visible side by side.

Privacy & Modes
---------------
- Online Mode: Sends voice only to your chosen provider (Google Gemini or
  OpenAI ChatGPT). Free API tiers have rate limits.
- Offline Mode:
  * English Offline uses a lightweight local model (whisper-base.en, ~142 MB)
    so you do not need to download an 809 MB file for English.
  * For Hindi, Hinglish, or Auto detection, switch to Online mode — or
    optionally download the larger multilingual pack (~809 MB) in Settings.
  * Offline text cleanup is safe rule-based cleanup and voice stays local.
- History stays on your PC only (default max 50 text-only entries, auto-delete
  after 7 days, optional OFF toggle for zero storage — audio is never saved).
  Reference designs reviewed: OpenWhispr (fast streaming + lightweight local),
  Handy (history limit/auto-delete/off privacy controls), and PipeVoice
  (lean 50-entry cap and small ~142 MB local English model).

Note About This Web Preview Environment
---------------------------------------
This interactive web preview runs inside a Linux sandbox where native
Windows .NET compilation is unavailable. Therefore:
- Alex.exe could not be compiled inside this browser sandbox.
- Windows-specific features that require testing on a real Windows 10/11 PC:
  * Global low-level keyboard hook (WH_KEYBOARD_LL) for lone-Alt tap
  * Suppressing Windows menu-bar activation after lone Alt
  * Clipboard + Ctrl+V paste into Notepad, Word, and elevated/admin windows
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
