using NAudio.Wave;

namespace AlexWindows;

public sealed class AudioRecorder : IDisposable
{
    public event Action<int>? LevelChanged; // 0..100

    private WaveInEvent? _waveIn;
    private MemoryStream? _wavBuffer;
    private WaveFileWriter? _wavWriter;
    private DateTime _startedAt;
    private readonly object _lock = new();

    public bool IsRecording { get; private set; }

    public static List<string> GetMicrophones()
    {
        var list = new List<string>();
        var count = WaveIn.DeviceCount;
        for (var i = 0; i < count; i++)
        {
            var caps = WaveIn.GetCapabilities(i);
            list.Add(string.IsNullOrWhiteSpace(caps.ProductName) ? $"Microphone {i + 1}" : caps.ProductName);
        }
        return list;
    }

    public void Start(int deviceIndex)
    {
        Stop();

        var count = WaveIn.DeviceCount;
        if (count == 0)
            throw new InvalidOperationException("No microphone detected. Plug in a microphone and try again.");

        var safeIndex = Math.Clamp(deviceIndex, 0, count - 1);
        _wavBuffer = new MemoryStream();
        var format = new WaveFormat(16000, 16, 1); // 16 kHz mono WAV — compact & ideal for speech
        _wavWriter = new WaveFileWriter(_wavBuffer, format);

        _waveIn = new WaveInEvent
        {
            DeviceNumber = safeIndex,
            WaveFormat = format,
            BufferMilliseconds = 80
        };

        _waveIn.DataAvailable += OnDataAvailable;
        _startedAt = DateTime.UtcNow;
        IsRecording = true;
        _waveIn.StartRecording();
    }

    public (byte[] WavBytes, double DurationSeconds) Stop()
    {
        if (!IsRecording) return (Array.Empty<byte>(), 0);

        IsRecording = false;
        var duration = (DateTime.UtcNow - _startedAt).TotalSeconds;

        lock (_lock)
        {
            try
            {
                _waveIn?.StopRecording();
            }
            catch { }

            if (_waveIn != null)
            {
                _waveIn.DataAvailable -= OnDataAvailable;
                _waveIn.Dispose();
                _waveIn = null;
            }

            _wavWriter?.Flush();
            var bytes = _wavBuffer?.ToArray() ?? Array.Empty<byte>();
            _wavWriter?.Dispose();
            _wavWriter = null;
            _wavBuffer?.Dispose();
            _wavBuffer = null;

            LevelChanged?.Invoke(0);
            return (bytes, duration);
        }
    }

    private void OnDataAvailable(object? sender, WaveInEventArgs e)
    {
        lock (_lock)
        {
            if (!IsRecording || _wavWriter == null) return;
            _wavWriter.Write(e.Buffer, 0, e.BytesRecorded);

            // Compute live RMS level 0..100 for meter & floating pill
            double sum = 0;
            var samples = e.BytesRecorded / 2;
            for (var i = 0; i < e.BytesRecorded - 1; i += 2)
            {
                short sample = (short)(e.Buffer[i] | (e.Buffer[i + 1] << 8));
                double norm = sample / 32768.0;
                sum += norm * norm;
            }
            var rms = samples > 0 ? Math.Sqrt(sum / samples) : 0;
            var level = Math.Clamp((int)(rms * 320), 0, 100);
            LevelChanged?.Invoke(level);
        }
    }

    public void Dispose()
    {
        Stop();
    }
}
