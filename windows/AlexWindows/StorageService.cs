using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace AlexWindows;

public static class StorageService
{
    public static readonly string AppDir =
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Alex");
    private static readonly string SettingsPath = Path.Combine(AppDir, "settings.json");
    private static readonly string HistoryPath = Path.Combine(AppDir, "history.json");
    private const string RunKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string RunValueName = "AlexVoiceTyping";

    private static readonly JsonSerializerOptions JsonOpts = new() { WriteIndented = true };

    public static AppSettings LoadSettings()
    {
        try
        {
            if (!File.Exists(SettingsPath)) return new AppSettings();
            var json = File.ReadAllText(SettingsPath);
            return JsonSerializer.Deserialize<AppSettings>(json) ?? new AppSettings();
        }
        catch
        {
            return new AppSettings();
        }
    }

    public static void SaveSettings(AppSettings settings)
    {
        Directory.CreateDirectory(AppDir);
        File.WriteAllText(SettingsPath, JsonSerializer.Serialize(settings, JsonOpts));
        ApplyStartWithWindows(settings.StartWithWindows);
    }

    public static List<DictationEntry> LoadHistory(AppSettings settings)
    {
        try
        {
            if (!File.Exists(HistoryPath)) return new List<DictationEntry>();
            var json = File.ReadAllText(HistoryPath);
            var list = JsonSerializer.Deserialize<List<DictationEntry>>(json) ?? new List<DictationEntry>();
            return PruneHistory(list, settings);
        }
        catch
        {
            return new List<DictationEntry>();
        }
    }

    public static void SaveHistory(List<DictationEntry> entries, AppSettings settings)
    {
        Directory.CreateDirectory(AppDir);
        var pruned = PruneHistory(entries, settings);
        File.WriteAllText(HistoryPath, JsonSerializer.Serialize(pruned, JsonOpts));
    }

    public static List<DictationEntry> PruneHistory(List<DictationEntry> entries, AppSettings settings)
    {
        var limit = Math.Clamp(settings.HistoryLimit, 1, 200);
        TimeSpan? maxAge = settings.HistoryRetention switch
        {
            "1d" => TimeSpan.FromDays(1),
            "7d" => TimeSpan.FromDays(7),
            "30d" => TimeSpan.FromDays(30),
            _ => null
        };

        var now = DateTime.UtcNow;
        var filtered = maxAge.HasValue
            ? entries.Where(e => (now - e.CreatedAtUtc) <= maxAge.Value)
            : entries;

        return filtered
            .OrderByDescending(e => e.CreatedAtUtc)
            .Take(limit)
            .ToList();
    }

    public static long GetHistorySizeBytes()
    {
        try
        {
            return File.Exists(HistoryPath) ? new FileInfo(HistoryPath).Length : 0;
        }
        catch
        {
            return 0;
        }
    }

    public static void ApplyStartWithWindows(bool enabled)
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, writable: true);
            if (key == null) return;
            if (enabled)
            {
                var exe = Environment.ProcessPath;
                if (!string.IsNullOrWhiteSpace(exe))
                    key.SetValue(RunValueName, $"\"{exe}\"");
            }
            else
            {
                key.DeleteValue(RunValueName, throwOnMissingValue: false);
            }
        }
        catch
        {
            // Ignore restricted registry errors gracefully
        }
    }
}

/// <summary>
/// Safe deterministic rule-based cleanup used for Offline mode and Instant cleanup.
/// Strictly never adds words and preserves names, numbers, dates, and technical terms.
/// </summary>
public static class OfflineCleanup
{
    private static readonly Regex[] FillerPatterns =
    [
        new(@"\byou know\b[,\s]*", RegexOptions.IgnoreCase | RegexOptions.Compiled),
        new(@"\bi mean\b[,\s]*", RegexOptions.IgnoreCase | RegexOptions.Compiled),
        new(@"\buh+\b[,\s]*", RegexOptions.IgnoreCase | RegexOptions.Compiled),
        new(@"\bum+\b[,\s]*", RegexOptions.IgnoreCase | RegexOptions.Compiled),
        new(@"\ber+\b[,\s]*", RegexOptions.IgnoreCase | RegexOptions.Compiled),
        new(@"\bah+\b[,\s]*", RegexOptions.IgnoreCase | RegexOptions.Compiled),
        new(@"\bhmm+\b[,\s]*", RegexOptions.IgnoreCase | RegexOptions.Compiled),
    ];

    private static readonly Regex DuplicateWord =
        new(@"\b([\p{L}\p{N}]+)(?:\s+\1)+\b", RegexOptions.IgnoreCase | RegexOptions.Compiled);

    public static string Clean(string raw, AppSettings s)
    {
        var original = raw.Trim();
        if (string.IsNullOrEmpty(original) || !s.AiCorrectionEnabled)
            return original;

        var text = original;

        if (s.RemoveFillers)
        {
            foreach (var p in FillerPatterns)
                text = p.Replace(text, "");
            text = DuplicateWord.Replace(text, "$1");
        }

        text = Regex.Replace(text, @"\s+,", ",");
        text = Regex.Replace(text, @",\s*,+", ",");
        text = Regex.Replace(text, @"^[,\s]+", "");
        text = Regex.Replace(text, @"\s{2,}", " ").Trim();

        if (string.IsNullOrEmpty(text))
            return original;

        if (s.FixCapitalization && s.Language != "hindi")
        {
            text = char.ToUpper(text[0]) + text[1..];
            text = Regex.Replace(text, @"([.!?]\s+)([a-z])", m => m.Groups[1].Value + m.Groups[2].Value.ToUpper());
            if (s.Language is "english" or "auto")
            {
                text = Regex.Replace(text, @"\bi\b", "I");
                text = Regex.Replace(text, @"\bi'([a-z]+)", m => "I'" + m.Groups[1].Value.ToLower(), RegexOptions.IgnoreCase);
            }
        }

        if (s.FixPunctuation)
        {
            if (!Regex.IsMatch(text, @"[.!?।]$"))
            {
                var hasDevanagari = text.Any(c => c >= '\u0900' && c <= '\u097F');
                text += (hasDevanagari && s.Language == "hindi") ? "।" : ".";
            }
            text = Regex.Replace(text, @"\s+([.!?।])", "$1");
        }

        return text;
    }
}
