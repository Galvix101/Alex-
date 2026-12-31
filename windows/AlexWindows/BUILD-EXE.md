# Build `Alex.exe` (Windows 10/11 64-bit)

This folder contains the complete standalone C#/.NET 8 WinForms desktop app for **Alex**, with your embedded `alex.ico` icon and `alex-logo.png` wordmark.

## Option 1 — Easiest (GitHub Actions, no installs needed)

1. Push this repository to GitHub (use the **GitHub** button in AI Studio).
2. Open your repo on GitHub → click the **Actions** tab.
3. Click **Build Windows Alex.exe** → click **Run workflow** (it also runs automatically on every push touching `windows/AlexWindows/`).
4. When it finishes (about 2 minutes), click the completed run and download **`Alex-Windows-Exe`** — unzip it to get your single **`Alex.exe`** file!

## Option 2 — Build locally on a Windows PC

1. Install the free **.NET 8 SDK** from Microsoft.
2. Open PowerShell inside `windows/AlexWindows/`.
3. Run:
   ```powershell
   dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
   ```
4. Your single self-contained executable will be at:
   `bin\Release\net8.0-windows\win-x64\publish\Alex.exe`

## API Key Privacy
- No API keys are included in this repo or inside `Alex.exe`.
- On first launch, open **Settings** inside `Alex.exe` and paste your own Google Gemini or OpenAI key.
- Keys are encrypted locally using **Windows DPAPI** (`%APPDATA%\Alex\keys.dat`) for your Windows user account only.

## Notes
- Because this Windows project was written in a Linux sandbox without the .NET SDK, test the compiled `Alex.exe` on Windows 10/11 for: `Alt+A` start / lone-`Alt` stop, menu-bar suppression, paste into Notepad/Word/admin apps, system tray, and API keys.
- Local Whisper binary inference is not yet bundled in the offline path; offline mode uses safe rule-based cleanup right out of the box.
