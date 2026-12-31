using System.Diagnostics;
using System.Runtime.InteropServices;

namespace AlexWindows;

/// <summary>
/// Manages the global Start hotkey (RegisterHotKey) AND a low-level keyboard hook (WH_KEYBOARD_LL)
/// so releasing the initial Alt from Alt+A does NOT stop recording, while a lone Alt tap DOES stop.
/// </summary>
public sealed class HotkeyHook : IDisposable
{
    public event Action? StartOrToggleTriggered;
    public event Action? LoneAltStopTriggered;

    private const int HOTKEY_ID = 0x414C;
    private const int WM_HOTKEY = 0x0312;
    private const int WH_KEYBOARD_LL = 13;
    private const int WM_KEYDOWN = 0x0100;
    private const int WM_KEYUP = 0x0101;
    private const int WM_SYSKEYDOWN = 0x0104;
    private const int WM_SYSKEYUP = 0x0105;

    private const int VK_LMENU = 0xA4;
    private const int VK_RMENU = 0xA5;
    private const int VK_MENU = 0x12;

    private const uint MOD_ALT = 0x0001;
    private const uint MOD_CONTROL = 0x0002;
    private const uint MOD_SHIFT = 0x0004;
    private const uint MOD_WIN = 0x0008;
    private const uint MOD_NOREPEAT = 0x4000;

    private readonly IntPtr _windowHandle;
    private IntPtr _hookId = IntPtr.Zero;
    private readonly LowLevelKeyboardProc _proc;
    private bool _registered;
    private bool _isListeningActive;
    private bool _ignoreNextAltRelease;
    private bool _altDownAlone;
    private HotkeyConfig? _currentHotkey;

    public HotkeyHook(IntPtr windowHandle)
    {
        _windowHandle = windowHandle;
        _proc = HookCallback;
        _hookId = SetHook(_proc);
    }

    public void SetListeningState(bool isListening)
    {
        _isListeningActive = isListening;
    }

    public bool TryRegister(HotkeyConfig config, out string? errorMessage)
    {
        errorMessage = null;
        if (!TryParseVirtualKey(config.Key, out var vk))
        {
            errorMessage = "Use A–Z or 0–9 with Ctrl/Alt/Shift/Win, or a function key F1–F12.";
            return false;
        }

        uint mods = MOD_NOREPEAT;
        if (config.Ctrl) mods |= MOD_CONTROL;
        if (config.Alt) mods |= MOD_ALT;
        if (config.Shift) mods |= MOD_SHIFT;
        if (config.Win) mods |= MOD_WIN;

        var isFuncKey = config.Key.StartsWith("F", StringComparison.OrdinalIgnoreCase) && config.Key.Length >= 2;
        if (!isFuncKey && (mods & ~MOD_NOREPEAT) == 0)
        {
            errorMessage = "Add Ctrl, Alt, Shift, or Win before a letter or number.";
            return false;
        }

        // Save old hotkey in case registration fails due to conflict
        var oldHotkey = _currentHotkey?.Clone();
        UnregisterCurrent();

        if (RegisterHotKey(_windowHandle, HOTKEY_ID, mods, vk))
        {
            _registered = true;
            _currentHotkey = config.Clone();
            return true;
        }

        errorMessage = $"{config} is already used by another app. Kept your previous hotkey.";
        if (oldHotkey != null)
        {
            TryRegister(oldHotkey, out _);
        }
        return false;
    }

    public void HandleWndProc(ref Message m)
    {
        if (m.Msg == WM_HOTKEY && m.WParam.ToInt32() == HOTKEY_ID)
        {
            if (_currentHotkey?.Alt == true)
            {
                _ignoreNextAltRelease = true;
                _altDownAlone = false;
            }
            StartOrToggleTriggered?.Invoke();
        }
    }

    private IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0)
        {
            var msg = wParam.ToInt32();
            var vkCode = Marshal.ReadInt32(lParam);
            var isAlt = vkCode is VK_MENU or VK_LMENU or VK_RMENU;

            if (msg is WM_KEYDOWN or WM_SYSKEYDOWN)
            {
                if (isAlt)
                {
                    if (!_altDownAlone && !_ignoreNextAltRelease)
                        _altDownAlone = true;
                }
                else
                {
                    _altDownAlone = false;
                }
            }
            else if (msg is WM_KEYUP or WM_SYSKEYUP)
            {
                if (isAlt)
                {
                    if (_ignoreNextAltRelease)
                    {
                        _ignoreNextAltRelease = false;
                        _altDownAlone = false;
                        SuppressAltMenuActivation();
                    }
                    else if (_altDownAlone && _isListeningActive)
                    {
                        _altDownAlone = false;
                        SuppressAltMenuActivation();
                        LoneAltStopTriggered?.Invoke();
                    }
                    else
                    {
                        _altDownAlone = false;
                    }
                }
            }
        }
        return CallNextHookEx(_hookId, nCode, wParam, lParam);
    }

    private static void SuppressAltMenuActivation()
    {
        // Send unassigned VK_NONAME (0xFC) key up so Windows apps do not focus their menu bar after lone Alt
        const byte VK_NONAME = 0xFC;
        const uint KEYEVENTF_KEYUP = 0x0002;
        keybd_event(VK_NONAME, 0, 0, UIntPtr.Zero);
        keybd_event(VK_NONAME, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
    }

    private static bool TryParseVirtualKey(string key, out uint vk)
    {
        vk = 0;
        var k = key.Trim().ToUpperInvariant();
        if (k.Length == 1 && ((k[0] >= 'A' && k[0] <= 'Z') || (k[0] >= '0' && k[0] <= '9')))
        {
            vk = k[0];
            return true;
        }
        if (k.StartsWith('F') && int.TryParse(k[1..], out var num) && num is >= 1 and <= 12)
        {
            vk = (uint)(0x70 + num - 1); // VK_F1..VK_F12
            return true;
        }
        return false;
    }

    private void UnregisterCurrent()
    {
        if (_registered)
        {
            UnregisterHotKey(_windowHandle, HOTKEY_ID);
            _registered = false;
        }
    }

    private static IntPtr SetHook(LowLevelKeyboardProc proc)
    {
        using var curProcess = Process.GetCurrentProcess();
        using var curModule = curProcess.MainModule!;
        return SetWindowsHookEx(WH_KEYBOARD_LL, proc, GetModuleHandle(curModule.ModuleName), 0);
    }

    public void Dispose()
    {
        UnregisterCurrent();
        if (_hookId != IntPtr.Zero)
        {
            UnhookWindowsHookEx(_hookId);
            _hookId = IntPtr.Zero;
        }
    }

    private delegate IntPtr LowLevelKeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnregisterHotKey(IntPtr hWnd, int id);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelKeyboardProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr GetModuleHandle(string? lpModuleName);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
}
