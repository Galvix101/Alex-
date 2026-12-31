using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace AlexWindows;

public sealed class TranscriptionClient
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(60) };

    public async Task<TranscriptionResult> TranscribeAndCleanAsync(
        byte[] wavBytes,
        AppSettings settings,
        ApiKeys keys,
        CancellationToken ct = default)
    {
        if (settings.Mode == "offline")
        {
            throw new InvalidOperationException(
                "Offline Whisper binary is not bundled in this build yet. Switch to Online mode, or use Offline rule-based cleanup on pasted text.");
        }

        if (settings.Provider == "openai")
        {
            return await RunOpenAiAsync(wavBytes, settings, keys.OpenAiApiKey, ct);
        }

        return await RunGeminiAsync(wavBytes, settings, keys.GoogleApiKey, ct);
    }

    private async Task<TranscriptionResult> RunGeminiAsync(
        byte[] wavBytes,
        AppSettings s,
        string apiKey,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("Google API key is missing. Open Settings and paste your key.");

        var transcribeModel = string.IsNullOrWhiteSpace(s.GoogleTranscribeModel)
            ? "gemini-3.5-transcribe"
            : s.GoogleTranscribeModel.Trim();
        var correctModel = string.IsNullOrWhiteSpace(s.GoogleCorrectionModel)
            ? "gemini-3.5-flash-lite"
            : s.GoogleCorrectionModel.Trim();

        var audioBase64 = Convert.ToBase64String(wavBytes);
        var transcribeUrl = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(transcribeModel)}:generateContent?key={Uri.EscapeDataString(apiKey)}";

        var transcribeBody = new
        {
            contents = new[]
            {
                new
                {
                    parts = new object[]
                    {
                        new { inline_data = new { mime_type = "audio/wav", data = audioBase64 } },
                        new { text = BuildTranscribePrompt(s.Language) }
                    }
                }
            }
        };

        var rawText = await PostGeminiAsync(transcribeUrl, transcribeBody, ct);
        if (string.IsNullOrWhiteSpace(rawText))
            throw new InvalidOperationException("No clear speech was detected. Try speaking closer to the microphone.");

        string correctedText;
        if (!s.AiCorrectionEnabled)
        {
            correctedText = rawText;
        }
        else if (s.InstantCleanup)
        {
            correctedText = OfflineCleanup.Clean(rawText, s);
        }
        else
        {
            var correctUrl = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(correctModel)}:generateContent?key={Uri.EscapeDataString(apiKey)}";
            var correctBody = new
            {
                contents = new[]
                {
                    new
                    {
                        parts = new object[]
                        {
                            new { text = $"{BuildCorrectionPrompt(s)}\n\nRAW TRANSCRIPT:\n{rawText}" }
                        }
                    }
                }
            };
            correctedText = await PostGeminiAsync(correctUrl, correctBody, ct);
            if (string.IsNullOrWhiteSpace(correctedText)) correctedText = rawText;
        }

        return new TranscriptionResult(rawText, correctedText, transcribeModel, rawText.Trim() == correctedText.Trim());
    }

    private static async Task<string> PostGeminiAsync(string url, object payload, CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(payload);
        using var content = new StringContent(json, Encoding.UTF8, "application/json");
        HttpResponseMessage resp;
        try
        {
            resp = await Http.PostAsync(url, content, ct);
        }
        catch (HttpRequestException)
        {
            throw new InvalidOperationException("No internet connection or Google API unreachable.");
        }

        var body = await resp.Content.ReadAsStringAsync(ct);
        if (!resp.IsSuccessStatusCode)
        {
            throw MapHttpError(resp.StatusCode, "Google Gemini", body);
        }

        using var doc = JsonDocument.Parse(body);
        if (doc.RootElement.TryGetProperty("candidates", out var candidates) && candidates.GetArrayLength() > 0)
        {
            var cand = candidates[0];
            if (cand.TryGetProperty("content", out var contentEl) &&
                contentEl.TryGetProperty("parts", out var parts) &&
                parts.GetArrayLength() > 0 &&
                parts[0].TryGetProperty("text", out var textEl))
            {
                return (textEl.GetString() ?? string.Empty).Trim();
            }
        }
        return string.Empty;
    }

    private async Task<TranscriptionResult> RunOpenAiAsync(
        byte[] wavBytes,
        AppSettings s,
        string apiKey,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("OpenAI API key is missing. Open Settings and paste your key.");

        var model = string.IsNullOrWhiteSpace(s.OpenAiModel) ? "gpt-4o-transcribe" : s.OpenAiModel.Trim();

        using var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(wavBytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("audio/wav");
        form.Add(fileContent, "file", "speech.wav");
        form.Add(new StringContent(model), "model");
        if (s.Language == "english") form.Add(new StringContent("en"), "language");
        if (s.Language == "hindi") form.Add(new StringContent("hi"), "language");
        form.Add(new StringContent(BuildTranscribePrompt(s.Language)), "prompt");

        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.openai.com/v1/audio/transcriptions")
        {
            Content = form
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);

        HttpResponseMessage resp;
        try
        {
            resp = await Http.SendAsync(req, ct);
        }
        catch (HttpRequestException)
        {
            throw new InvalidOperationException("No internet connection or OpenAI API unreachable.");
        }

        var body = await resp.Content.ReadAsStringAsync(ct);
        if (!resp.IsSuccessStatusCode)
            throw MapHttpError(resp.StatusCode, "OpenAI", body);

        using var doc = JsonDocument.Parse(body);
        var rawText = doc.RootElement.TryGetProperty("text", out var textEl)
            ? (textEl.GetString() ?? string.Empty).Trim()
            : string.Empty;

        if (string.IsNullOrWhiteSpace(rawText))
            throw new InvalidOperationException("No clear speech was detected.");

        string correctedText;
        if (!s.AiCorrectionEnabled)
        {
            correctedText = rawText;
        }
        else if (s.InstantCleanup)
        {
            correctedText = OfflineCleanup.Clean(rawText, s);
        }
        else
        {
            var cModel = string.IsNullOrWhiteSpace(s.OpenAiCorrectionModel) ? "gpt-4o-mini" : s.OpenAiCorrectionModel.Trim();
            var chatBody = new
            {
                model = cModel,
                messages = new[]
                {
                    new { role = "system", content = BuildCorrectionPrompt(s) },
                    new { role = "user", content = rawText }
                }
            };
            using var chatReq = new HttpRequestMessage(HttpMethod.Post, "https://api.openai.com/v1/chat/completions")
            {
                Content = new StringContent(JsonSerializer.Serialize(chatBody), Encoding.UTF8, "application/json")
            };
            chatReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
            var chatResp = await Http.SendAsync(chatReq, ct);
            var chatJson = await chatResp.Content.ReadAsStringAsync(ct);
            if (!chatResp.IsSuccessStatusCode)
            {
                correctedText = OfflineCleanup.Clean(rawText, s);
            }
            else
            {
                using var cDoc = JsonDocument.Parse(chatJson);
                correctedText = cDoc.RootElement.GetProperty("choices")[0]
                    .GetProperty("message").GetProperty("content").GetString()?.Trim() ?? rawText;
            }
        }

        return new TranscriptionResult(rawText, correctedText, model, rawText.Trim() == correctedText.Trim());
    }

    private static InvalidOperationException MapHttpError(HttpStatusCode code, string provider, string body)
    {
        if (code is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
            return new InvalidOperationException($"Wrong or invalid {provider} API key. Check your key in Settings.");
        if ((int)code == 429)
            return new InvalidOperationException($"{provider} free limit finished or rate limited. Wait a moment or switch provider.");
        return new InvalidOperationException($"{provider} returned HTTP {(int)code}. {(body.Length > 120 ? body[..120] + "..." : body)}");
    }

    private static string BuildTranscribePrompt(string language) => language switch
    {
        "english" => "Transcribe verbatim with maximum accuracy. Speaker may have an Indian English accent and speak fast. Preserve all names, numbers, dates, and technical words. Do not add words. Output only the raw transcript.",
        "hinglish" => "Transcribe Hindi-English mixed (Hinglish) verbatim. Write Hindi words in Roman letters and keep English words in English. Do not translate or use Devanagari. Preserve names, numbers, and fillers.",
        "hindi" => "Transcribe Hindi verbatim strictly in Devanagari script. Preserve numbers, dates, names, and technical terms. Do not translate.",
        _ => "Transcribe verbatim. Auto-detect English, Hinglish (Roman letters), or Hindi (Devanagari). Preserve every spoken word, name, number, and date. Do not add words."
    };

    private static string BuildCorrectionPrompt(AppSettings s)
    {
        var sb = new StringBuilder();
        sb.AppendLine("You are Alex, a strict voice-typing proofreader.");
        sb.AppendLine("1. NEVER add words the speaker did not say.");
        sb.AppendLine("2. NEVER change meaning.");
        if (s.PreserveEntities) sb.AppendLine("3. NEVER change names, numbers, dates, or technical words.");
        if (s.RemoveFillers) sb.AppendLine("4. Remove fillers (um, uh, er, ah, you know) and accidental repeated words.");
        if (s.FixPunctuation) sb.AppendLine("5. Fix punctuation (use Devanagari danda '।' for pure Hindi).");
        if (s.FixCapitalization) sb.AppendLine("6. Fix capitalization.");
        if (s.Language == "hinglish") sb.AppendLine("7. Keep Hinglish strictly in Roman letters.");
        if (s.Language == "hindi") sb.AppendLine("7. Keep Hindi strictly in Devanagari script.");
        sb.AppendLine("8. Output ONLY the cleaned text with no quotes or explanation.");
        return sb.ToString();
    }
}
