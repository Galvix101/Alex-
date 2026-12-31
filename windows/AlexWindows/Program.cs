namespace AlexWindows;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        using var mutex = new Mutex(true, "AlexVoiceTypingSingleInstance", out var createdNew);
        if (!createdNew)
        {
            MessageBox.Show("Alex is already running. Check your system tray.", "Alex", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }

        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm());
    }
}
