using System.Text.Json.Serialization;

namespace AlexWindows;

public sealed class HotkeyConfig
{
    public bool Ctrl { get; set; }
    public bool Alt { get; set; } = true;
    public bool Shift { get; set; }
    public bool Win { get; set; }
    public string Key { get; set; } = "A";

    public override string ToString()
    {
        var parts = new List<string>();
        if (Ctrl) parts.Add("Ctrl");
        if (Alt) parts.Add("Alt");
        if (Shift) parts.Add("Shift");
        if (Win) parts.Add("Win");
        parts.Add(Key.ToUpperInvariant());
        return string.Join("+", parts);
    }

    public HotkeyConfig Clone() => new()
    {
        Ctrl = Ctrl,
        Alt = Alt,
        Shift = Shift,
        Win = Win,
        Key = Key
    };
}

public sealed class AppSettings
{
    public string Mode { get; set; } = "online"; // "online" | "offline"
    public bool AutoSwitchOffline { get; set; } = true;
    public string Provider { get; set; } = "google"; // "google" | "openai"
    public string GoogleTranscribeModel { get; set; } = "gemini-3.5-transcribe";
    public string GoogleCorrectionModel { get; set; } = "gemini-3.5-flash-lite";
    public string OpenAiModel { get; set; } = "gpt-4o-transcribe";
    public string OpenAiCorrectionModel { get; set; } = "gpt-4o-mini";
    public string Language { get; set; } = "auto"; // "auto" | "english" | "hinglish" | "hindi"
    public int SelectedMicIndex { get; set; } = 0;
    public HotkeyConfig StartHotkey { get; set; } = new();
    public bool AiCorrectionEnabled { get; set; } = true;
    public bool FixPunctuation { get; set; } = true;
    public bool FixCapitalization { get; set; } = true;
    public bool RemoveFillers { get; set; } = true;
    public bool PreserveEntities { get; set; } = true;
    public bool SaveHistory { get; set; } = true;
    public int HistoryLimit { get; set; } = 50; // 25 | 50 | 100 | 200
    public string HistoryRetention { get; set; } = "7d"; // "1d" | "7d" | "30d" | "never"
    public bool ShowFloatingPill { get; set; } = true;
    public bool MinimizeToTray { get; set; } = true;
    public bool StartWithWindows { get; set; } = false;
    public bool InstantCleanup { get; set; } = false;
    public bool EnglishOfflineReady { get; set; } = false;
    public bool MultilingualOfflineReady { get; set; } = false;
}

public sealed class DictationEntry
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public double DurationSeconds { get; set; }
    public string Language { get; set; } = "auto";
    public string Mode { get; set; } = "online";
    public string Engine { get; set; } = string.Empty;
    public string RawText { get; set; } = string.Empty;
    public string CorrectedText { get; set; } = string.Empty;

    [JsonIgnore]
    public bool Unchanged => string.Equals(RawText.Trim(), CorrectedText.Trim(), StringComparison.Ordinal);
}

public sealed class ApiKeys
{
    public string GoogleApiKey { get; set; } = string.Empty;
    public string OpenAiApiKey { get; set; } = string.Empty;
}

public sealed record TranscriptionResult(string RawText, string CorrectedText, string Engine, bool Unchanged);
