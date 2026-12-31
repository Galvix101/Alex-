using System.Drawing.Drawing2D;

namespace AlexWindows;

public sealed class FloatingPillForm : Form
{
    private readonly Label _lblStatus;
    private readonly Label _lblTimer;
    private readonly ProgressBar _levelBar;
    private DateTime _startedAt;
    private readonly System.Windows.Forms.Timer _clockTimer;

    public FloatingPillForm(Icon? appIcon)
    {
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        Size = new Size(240, 52);
        BackColor = ColorTranslator.FromHtml("#171B2B");
        if (appIcon != null) Icon = appIcon;

        var screen = Screen.PrimaryScreen?.WorkingArea ?? new Rectangle(0, 0, 1280, 720);
        Location = new Point((screen.Width - Width) / 2, screen.Height - Height - 32);

        _lblStatus = new Label
        {
            Text = "● Listening",
            ForeColor = ColorTranslator.FromHtml("#F9A8D4"),
            Font = new Font("Segoe UI Semibold", 9.5f),
            Location = new Point(16, 15),
            AutoSize = true
        };

        _lblTimer = new Label
        {
            Text = "00:00",
            ForeColor = ColorTranslator.FromHtml("#F8FAFC"),
            Font = new Font("Consolas", 10.5f, FontStyle.Bold),
            Location = new Point(108, 15),
            AutoSize = true
        };

        _levelBar = new ProgressBar
        {
            Location = new Point(162, 20),
            Size = new Size(62, 12),
            Minimum = 0,
            Maximum = 100,
            Style = ProgressBarStyle.Continuous
        };

        Controls.Add(_lblStatus);
        Controls.Add(_lblTimer);
        Controls.Add(_levelBar);

        _clockTimer = new System.Windows.Forms.Timer { Interval = 200 };
        _clockTimer.Tick += (_, _) =>
        {
            var elapsed = DateTime.UtcNow - _startedAt;
            _lblTimer.Text = $"{(int)elapsed.TotalMinutes:00}:{elapsed.Seconds:00}";
        };

        ApplyRoundedRegion();
    }

    private void ApplyRoundedRegion()
    {
        using var path = new GraphicsPath();
        int r = Height;
        path.AddArc(0, 0, r, r, 90, 180);
        path.AddArc(Width - r, 0, r, r, 270, 180);
        path.CloseFigure();
        Region = new Region(path);
    }

    public void ShowListening()
    {
        _startedAt = DateTime.UtcNow;
        _lblStatus.Text = "● Listening";
        _lblStatus.ForeColor = ColorTranslator.FromHtml("#F9A8D4");
        _lblTimer.Text = "00:00";
        _levelBar.Value = 0;
        _clockTimer.Start();
        Show();
    }

    public void ShowProcessing()
    {
        _clockTimer.Stop();
        _lblStatus.Text = "Cleaning...";
        _lblStatus.ForeColor = ColorTranslator.FromHtml("#FDE68A");
        _levelBar.Value = 0;
        Show();
    }

    public void HidePill()
    {
        _clockTimer.Stop();
        Hide();
    }

    public void UpdateLevel(int level)
    {
        if (IsDisposed || !Visible) return;
        _levelBar.Value = Math.Clamp(level, 0, 100);
    }

    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            cp.ExStyle |= 0x08000000; // WS_EX_NOACTIVATE — never steal focus from Notepad/Word
            return cp;
        }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) _clockTimer.Dispose();
        base.Dispose(disposing);
    }
}
