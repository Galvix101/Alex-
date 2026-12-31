using System.Runtime.InteropServices;

namespace AlexWindows;

/// <summary>
/// Pastes text into the active Windows app via clipboard + Ctrl+V, then restores the previous clipboard text.
/// Handles elevated/admin window blocks gracefully.
/// </summary>
public static class PasteHelper
{
    public static (bool Ok, string Message) PasteWithRestore(string text)
    {
        string? previousText = null;
        var hadText = false;

        try
        {
            if (Clipboard.ContainsText())
            {
                previousText = Clipboard.GetText();
                hadText = true;
            }
            Clipboard.SetText(text);
        }
        catch
        {
            return (false, "Could not access the clipboard. Try copying the text manually.");
        }

        try
        {
            Thread.Sleep(40);
            SendCtrlV();
            Thread.Sleep(160);

            if (hadText && previousText != null)
            {
                Clipboard.SetText(previousText);
            }
            return (true, "Pasted corrected text.");
        }
        catch
        {
            return (false, "Paste was blocked (possibly an Admin window). Text is copied — press Ctrl+V there.");
        }
    }

    public static void SendUndo()
    {
        const byte VK_CONTROL = 0x11;
        const byte VK_Z = 0x5A;
        const uint KEYEVENTF_KEYUP = 0x0002;
        keybd_event(VK_CONTROL, 0, 0, UIntPtr.Zero);
        keybd_event(VK_Z, 0, 0, UIntPtr.Zero);
        keybd_event(VK_Z, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        keybd_event(VK_CONTROL, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
    }

    private static void SendCtrlV()
    {
        const byte VK_CONTROL = 0x11;
        const byte VK_V = 0x56;
        const uint KEYEVENTF_KEYUP = 0x0002;
        keybd_event(VK_CONTROL, 0, 0, UIntPtr.Zero);
        keybd_event(VK_V, 0, 0, UIntPtr.Zero);
        keybd_event(VK_V, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        keybd_event(VK_CONTROL, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
    }

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
}
