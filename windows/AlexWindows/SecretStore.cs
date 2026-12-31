using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace AlexWindows;

/// <summary>
/// Encrypts user-supplied API keys on the current PC only using Windows DPAPI.
/// Keys are never hardcoded and never leave the PC except to the chosen provider.
/// </summary>
public static class SecretStore
{
    private static readonly string AppDir =
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Alex");
    private static readonly string KeysPath = Path.Combine(AppDir, "keys.dat");

    public static ApiKeys Load()
    {
        try
        {
            if (!File.Exists(KeysPath)) return new ApiKeys();
            var encrypted = File.ReadAllBytes(KeysPath);
            var decrypted = ProtectedData.Unprotect(encrypted, null, DataProtectionScope.CurrentUser);
            var json = Encoding.UTF8.GetString(decrypted);
            return JsonSerializer.Deserialize<ApiKeys>(json) ?? new ApiKeys();
        }
        catch
        {
            return new ApiKeys();
        }
    }

    public static void Save(ApiKeys keys)
    {
        Directory.CreateDirectory(AppDir);
        var json = JsonSerializer.Serialize(keys);
        var plain = Encoding.UTF8.GetBytes(json);
        var encrypted = ProtectedData.Protect(plain, null, DataProtectionScope.CurrentUser);
        File.WriteAllBytes(KeysPath, encrypted);
    }
}
