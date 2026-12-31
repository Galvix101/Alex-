using System.Diagnostics;
using System.Reflection;

namespace AlexWindows;

public sealed class MainForm : Form
{
    private readonly Color BgColor = ColorTranslator.FromHtml("#11111B");
    private readonly Color NavyColor = ColorTranslator.FromHtml("#171B2B");
    private readonly Color CardColor = ColorTranslator.FromHtml("#202943");
    private readonly Color CardDeepColor = ColorTranslator.FromHtml("#1B2138");
    private readonly Color InputColor = ColorTranslator.FromHtml("#12152A");
    private readonly Color PeriColor = ColorTranslator.FromHtml("#A5B4FC");
    private readonly Color AccentColor = ColorTranslator.FromHtml("#818CF8");
    private readonly Color MintColor = ColorTranslator.FromHtml("#86EFAC");
    private readonly Color PinkColor = ColorTranslator.FromHtml("#F9A8D4");
    private readonly Color YellowColor = ColorTranslator.FromHtml("#FDE68A");
    private readonly Color RedColor = ColorTranslator.FromHtml("#FCA5A5");
    private readonly Color TextMain = ColorTranslator.FromHtml("#F8FAFC");
    private readonly Color TextSub = ColorTranslator.FromHtml("#A5B0C5");
    private readonly Color TextMuted = ColorTranslator.FromHtml("#718096");

    private AppSettings _settings;
    private ApiKeys _keys;
    private List<DictationEntry> _history;
    private readonly AudioRecorder _recorder = new();
    private readonly TranscriptionClient _client = new();
    private HotkeyHook? _hotkeyHook;
    private readonly FloatingPillForm _floatingPill;
    private readonly NotifyIcon _trayIcon;
    private Icon? _appIcon;
    private Image? _logoImage;

    // Navigation panels
    private readonly Panel _homePanel = new();
    private readonly Panel _historyPanel = new();
    private readonly Panel _settingsPanel = new();
    private readonly Button _navHome;
    private readonly Button _navHistory;
    private readonly Button _navSettings;
    private readonly Label _lblSideStatus;

    // Home controls
    private readonly Button _btnMic;
    private readonly Label _lblRecState;
    private readonly Label _lblHotkeyHint;
    private readonly Button _btnOnline;
    private readonly Button _btnOffline;
    private readonly ComboBox _cmbLang;
    private readonly ComboBox _cmbMic;
    private readonly ProgressBar _micMeter;
    private readonly TextBox _txtRaw;
    private readonly TextBox _txtCorrected;
    private readonly Label _lblFooter;
    private readonly Label _lblError;
    private List<DictationEntry> _displayedHistory = new();

    // History controls
    private readonly TextBox _txtHistorySearch;
    private readonly ListBox _lstHistory;
    private readonly Label _lblHistoryStats;
    private readonly CheckBox _chkSaveHistoryTop;

    // Settings controls
    private readonly ComboBox _cmbProvider;
    private readonly TextBox _txtGoogleKey;
    private readonly TextBox _txtOpenAiKey;
    private readonly TextBox _txtGoogleTranscribeModel;
    private readonly ComboBox _cmbGoogleCorrectionModel;
    private readonly TextBox _txtOpenAiModel;
    private readonly TextBox _txtHotkeyDisplay;
    private readonly CheckBox _chkAiCorrection;
    private readonly CheckBox _chkInstantCleanup;
    private readonly CheckBox _chkAutoSwitchOffline;
    private readonly CheckBox _chkSaveHistory;
    private readonly ComboBox _cmbHistoryLimit;
    private readonly ComboBox _cmbHistoryRetention;
    private readonly CheckBox _chkFloatingPill;
    private readonly CheckBox _chkMinimizeTray;
    private readonly CheckBox _chkStartWithWindows;

    private bool _isProcessing;

    public MainForm()
    {
        _settings = StorageService.LoadSettings();
        _keys = SecretStore.Load();
        _history = StorageService.LoadHistory(_settings);

        LoadEmbeddedAssets();

        Text = "Alex — AI Voice Typing";
        Size = new Size(1060, 700);
        MinimumSize = new Size(880, 580);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = BgColor;
        ForeColor = TextMain;
        Font = new Font("Segoe UI", 9.5f);
        if (_appIcon != null) Icon = _appIcon;

        _floatingPill = new FloatingPillForm(_appIcon);

        _trayIcon = new NotifyIcon
        {
            Icon = _appIcon ?? SystemIcons.Application,
            Text = "Alex — Voice Typing",
            Visible = true,
            ContextMenuStrip = BuildTrayMenu()
        };
        _trayIcon.DoubleClick += (_, _) => RestoreFromTray();

        // Root layout: sidebar + content
        var sidebar = new Panel
        {
            Dock = DockStyle.Left,
            Width = 216,
            BackColor = NavyColor,
            Padding = new Padding(14, 22, 14, 16)
        };

        if (_logoImage != null)
        {
            var picLogo = new PictureBox
            {
                Image = _logoImage,
                SizeMode = PictureBoxSizeMode.Zoom,
                Size = new Size(168, 42),
                Location = new Point(16, 18),
                BackColor = Color.Transparent
            };
            sidebar.Controls.Add(picLogo);
        }
        else
        {
            sidebar.Controls.Add(new Label
            {
                Text = "Alex",
                Font = new Font("Segoe UI", 18f, FontStyle.Bold),
                ForeColor = PeriColor,
                Location = new Point(18, 18),
                AutoSize = true
            });
        }

        sidebar.Controls.Add(new Label
        {
            Text = "LOCAL-FIRST AI VOICE TYPING",
            Font = new Font("Segoe UI", 6.8f, FontStyle.Bold),
            ForeColor = TextMuted,
            Location = new Point(18, 66),
            AutoSize = true
        });

        _navHome = CreateNavButton("Home", 104, () => SwitchTab("home"));
        _navHistory = CreateNavButton("History", 152, () => SwitchTab("history"));
        _navSettings = CreateNavButton("Settings", 200, () => SwitchTab("settings"));
        sidebar.Controls.Add(_navHome);
        sidebar.Controls.Add(_navHistory);
        sidebar.Controls.Add(_navSettings);

        _lblSideStatus = new Label
        {
            Text = "● Ready to listen",
            ForeColor = MintColor,
            Font = new Font("Segoe UI", 9f),
            Location = new Point(18, 595),
            Anchor = AnchorStyles.Bottom | AnchorStyles.Left,
            AutoSize = true
        };
        sidebar.Controls.Add(_lblSideStatus);

        var contentHost = new Panel
        {
            Dock = DockStyle.Fill,
            BackColor = BgColor,
            Padding = new Padding(22)
        };

        // Initialize tabs
        _btnMic = new Button();
        _lblRecState = new Label();
        _lblHotkeyHint = new Label();
        _btnOnline = new Button();
        _btnOffline = new Button();
        _cmbLang = new ComboBox();
        _cmbMic = new ComboBox();
        _micMeter = new ProgressBar();
        _txtRaw = new TextBox();
        _txtCorrected = new TextBox();
        _lblFooter = new Label();
        _lblError = new Label();

        _txtHistorySearch = new TextBox();
        _lstHistory = new ListBox();
        _lblHistoryStats = new Label();
        _chkSaveHistoryTop = new CheckBox();

        _cmbProvider = new ComboBox();
        _txtGoogleKey = new TextBox();
        _txtOpenAiKey = new TextBox();
        _txtGoogleTranscribeModel = new TextBox();
        _cmbGoogleCorrectionModel = new ComboBox();
        _txtOpenAiModel = new TextBox();
        _txtHotkeyDisplay = new TextBox();
        _chkAiCorrection = new CheckBox();
        _chkInstantCleanup = new CheckBox();
        _chkAutoSwitchOffline = new CheckBox();
        _chkSaveHistory = new CheckBox();
        _cmbHistoryLimit = new ComboBox();
        _cmbHistoryRetention = new ComboBox();
        _chkFloatingPill = new CheckBox();
        _chkMinimizeTray = new CheckBox();
        _chkStartWithWindows = new CheckBox();

        BuildHomePanel();
        BuildHistoryPanel();
        BuildSettingsPanel();

        contentHost.Controls.Add(_homePanel);
        contentHost.Controls.Add(_historyPanel);
        contentHost.Controls.Add(_settingsPanel);

        Controls.Add(contentHost);
        Controls.Add(sidebar);

        _recorder.LevelChanged += level =>
        {
            if (IsDisposed) return;
            BeginInvoke(() =>
            {
                _micMeter.Value = Math.Clamp(level, 0, 100);
                _floatingPill.UpdateLevel(level);
            });
        };

        RefreshMicrophones();
        ApplySettingsToUi();
        RefreshHistoryList();
        SwitchTab("home");
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        _hotkeyHook = new HotkeyHook(Handle);
        _hotkeyHook.StartOrToggleTriggered += () => BeginInvoke(ToggleRecording);
        _hotkeyHook.LoneAltStopTriggered += () =>
        {
            if (_recorder.IsRecording) BeginInvoke(StopAndProcessAsync);
        };
        if (!_hotkeyHook.TryRegister(_settings.StartHotkey, out var err) && err != null)
        {
            ShowError(err);
        }
    }

    protected override void WndProc(ref Message m)
    {
        _hotkeyHook?.HandleWndProc(ref m);
        base.WndProc(ref m);
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (e.CloseReason == CloseReason.UserClosing && _settings.MinimizeToTray)
        {
            e.Cancel = true;
            Hide();
            return;
        }
        _hotkeyHook?.Dispose();
        _recorder.Dispose();
        _floatingPill.Dispose();
        _trayIcon.Visible = false;
        _trayIcon.Dispose();
        base.OnFormClosing(e);
    }

    private void LoadEmbeddedAssets()
    {
        var asm = Assembly.GetExecutingAssembly();
        try
        {
            using var icoStream = asm.GetManifestResourceStream("Alex.alex.ico");
            if (icoStream != null) _appIcon = new Icon(icoStream);
        }
        catch { }
        try
        {
            using var logoStream = asm.GetManifestResourceStream("Alex.alex-logo.png");
            if (logoStream != null) _logoImage = Image.FromStream(logoStream);
        }
        catch { }
    }

    private ContextMenuStrip BuildTrayMenu()
    {
        var menu = new ContextMenuStrip();
        menu.Items.Add("Open Alex", null, (_, _) => RestoreFromTray());
        menu.Items.Add("Start / Stop Listening", null, (_, _) => ToggleRecording());
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Exit", null, (_, _) =>
        {
            _settings.MinimizeToTray = false;
            Close();
        });
        return menu;
    }

    private void RestoreFromTray()
    {
        Show();
        WindowState = FormWindowState.Normal;
        Activate();
    }

    private Button CreateNavButton(string text, int top, Action onClick)
    {
        var btn = new Button
        {
            Text = "  " + text,
            TextAlign = ContentAlignment.MiddleLeft,
            Location = new Point(12, top),
            Size = new Size(192, 42),
            FlatStyle = FlatStyle.Flat,
            ForeColor = TextSub,
            BackColor = NavyColor,
            Font = new Font("Segoe UI Semibold", 10f),
            Cursor = Cursors.Hand
        };
        btn.FlatAppearance.BorderSize = 0;
        btn.Click += (_, _) => onClick();
        return btn;
    }

    private void SwitchTab(string tab)
    {
        _homePanel.Visible = tab == "home";
        _historyPanel.Visible = tab == "history";
        _settingsPanel.Visible = tab == "settings";

        StyleNav(_navHome, tab == "home");
        StyleNav(_navHistory, tab == "history");
        StyleNav(_navSettings, tab == "settings");

        if (tab == "history") RefreshHistoryList();
    }

    private void StyleNav(Button btn, bool active)
    {
        btn.BackColor = active ? Color.FromArgb(40, 129, 140, 248) : NavyColor;
        btn.ForeColor = active ? TextMain : TextSub;
    }

    private void BuildHomePanel()
    {
        _homePanel.Dock = DockStyle.Fill;
        _homePanel.Controls.Add(new Label
        {
            Text = "Voice Workspace",
            Font = new Font("Segoe UI", 19f, FontStyle.Bold),
            ForeColor = TextMain,
            Location = new Point(0, 0),
            AutoSize = true
        });
        _homePanel.Controls.Add(new Label
        {
            Text = "Speak naturally. Get accurate text.",
            Font = new Font("Segoe UI", 9.5f),
            ForeColor = TextSub,
            Location = new Point(2, 34),
            AutoSize = true
        });

        var recCard = new Panel
        {
            Location = new Point(0, 68),
            Size = new Size(790, 182),
            Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
            BackColor = CardColor
        };

        _btnMic.Text = "Start";
        _btnMic.Location = new Point(32, 32);
        _btnMic.Size = new Size(92, 92);
        _btnMic.FlatStyle = FlatStyle.Flat;
        _btnMic.BackColor = AccentColor;
        _btnMic.ForeColor = Color.White;
        _btnMic.Font = new Font("Segoe UI Semibold", 11f);
        _btnMic.FlatAppearance.BorderSize = 0;
        _btnMic.Cursor = Cursors.Hand;
        _btnMic.Click += (_, _) => ToggleRecording();

        _lblRecState.Text = "Ready to listen";
        _lblRecState.Font = new Font("Segoe UI Semibold", 11f);
        _lblRecState.ForeColor = TextMain;
        _lblRecState.Location = new Point(144, 34);
        _lblRecState.AutoSize = true;

        _lblHotkeyHint.Text = $"{_settings.StartHotkey} start · Alt stop";
        _lblHotkeyHint.Font = new Font("Consolas", 9f, FontStyle.Bold);
        _lblHotkeyHint.ForeColor = PeriColor;
        _lblHotkeyHint.Location = new Point(144, 62);
        _lblHotkeyHint.AutoSize = true;

        _btnOnline.Text = "Online";
        _btnOnline.Location = new Point(144, 92);
        _btnOnline.Size = new Size(110, 34);
        _btnOnline.FlatStyle = FlatStyle.Flat;
        _btnOnline.FlatAppearance.BorderSize = 0;
        _btnOnline.Cursor = Cursors.Hand;
        _btnOnline.Click += (_, _) =>
        {
            _settings.Mode = "online";
            StorageService.SaveSettings(_settings);
            ApplyModeButtons();
        };

        _btnOffline.Text = "Offline";
        _btnOffline.Location = new Point(260, 92);
        _btnOffline.Size = new Size(110, 34);
        _btnOffline.FlatStyle = FlatStyle.Flat;
        _btnOffline.FlatAppearance.BorderSize = 0;
        _btnOffline.Cursor = Cursors.Hand;
        _btnOffline.Click += (_, _) =>
        {
            if (!_settings.EnglishOfflineReady && !_settings.MultilingualOfflineReady)
            {
                var ok = MessageBox.Show(
                    "Enable lightweight English Offline mode (142 MB whisper-base.en)?\n\nFor Hindi & Hinglish, you can switch to Online mode or enable the optional 809 MB pack in Settings.",
                    "Enable English Offline",
                    MessageBoxButtons.OKCancel,
                    MessageBoxIcon.Information);
                if (ok != DialogResult.OK) return;
                _settings.EnglishOfflineReady = true;
            }
            _settings.Mode = "offline";
            if (!_settings.MultilingualOfflineReady && _settings.Language != "english")
                _settings.Language = "english";
            StorageService.SaveSettings(_settings);
            ApplySettingsToUi();
        };

        _cmbLang.Location = new Point(392, 95);
        _cmbLang.Size = new Size(140, 28);
        _cmbLang.DropDownStyle = ComboBoxStyle.DropDownList;
        _cmbLang.BackColor = InputColor;
        _cmbLang.ForeColor = TextMain;
        _cmbLang.Items.AddRange(["auto", "english", "hinglish", "hindi"]);
        _cmbLang.SelectedIndexChanged += (_, _) =>
        {
            var chosen = _cmbLang.SelectedItem?.ToString() ?? "auto";
            if (_settings.Mode == "offline" && chosen != "english" && !_settings.MultilingualOfflineReady)
            {
                var res = MessageBox.Show(
                    $"Choose how to use {chosen}:\n\nYes = Use Online Mode (instant, no download)\nNo = Enable 809 MB Offline Hindi pack\nCancel = Stay on English",
                    "Hindi & Hinglish Mode",
                    MessageBoxButtons.YesNoCancel,
                    MessageBoxIcon.Question);
                if (res == DialogResult.Yes)
                {
                    _settings.Mode = "online";
                    _settings.Language = chosen;
                }
                else if (res == DialogResult.No)
                {
                    _settings.MultilingualOfflineReady = true;
                    _settings.Language = chosen;
                }
                else
                {
                    _cmbLang.SelectedItem = "english";
                    return;
                }
                StorageService.SaveSettings(_settings);
                ApplySettingsToUi();
                return;
            }
            _settings.Language = chosen;
            StorageService.SaveSettings(_settings);
        };

        _cmbMic.Location = new Point(144, 138);
        _cmbMic.Size = new Size(280, 28);
        _cmbMic.DropDownStyle = ComboBoxStyle.DropDownList;
        _cmbMic.BackColor = InputColor;
        _cmbMic.ForeColor = TextMain;
        _cmbMic.SelectedIndexChanged += (_, _) =>
        {
            _settings.SelectedMicIndex = Math.Max(0, _cmbMic.SelectedIndex);
            StorageService.SaveSettings(_settings);
        };

        _micMeter.Location = new Point(440, 143);
        _micMeter.Size = new Size(160, 16);
        _micMeter.Minimum = 0;
        _micMeter.Maximum = 100;

        recCard.Controls.AddRange([_btnMic, _lblRecState, _lblHotkeyHint, _btnOnline, _btnOffline, _cmbLang, _cmbMic, _micMeter]);
        _homePanel.Controls.Add(recCard);

        _lblError.Location = new Point(0, 258);
        _lblError.Size = new Size(790, 26);
        _lblError.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
        _lblError.ForeColor = RedColor;
        _lblError.Visible = false;
        _homePanel.Controls.Add(_lblError);

        // Raw card
        var rawCard = new Panel
        {
            Location = new Point(0, 290),
            Size = new Size(385, 290),
            Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left,
            BackColor = CardDeepColor,
            Padding = new Padding(14)
        };
        rawCard.Controls.Add(new Label
        {
            Text = "RAW TRANSCRIPT",
            ForeColor = TextMuted,
            Font = new Font("Segoe UI Semibold", 8.5f),
            Location = new Point(14, 12),
            AutoSize = true
        });
        _txtRaw.Multiline = true;
        _txtRaw.ReadOnly = true;
        _txtRaw.ScrollBars = ScrollBars.Vertical;
        _txtRaw.BorderStyle = BorderStyle.None;
        _txtRaw.BackColor = CardDeepColor;
        _txtRaw.ForeColor = TextSub;
        _txtRaw.Font = new Font("Segoe UI", 11f);
        _txtRaw.Location = new Point(14, 38);
        _txtRaw.Size = new Size(356, 198);
        _txtRaw.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
        rawCard.Controls.Add(_txtRaw);

        var btnCopyRaw = CreateActionButton("Copy raw", new Point(256, 246), CardColor, PeriColor);
        btnCopyRaw.Anchor = AnchorStyles.Bottom | AnchorStyles.Right;
        btnCopyRaw.Click += (_, _) =>
        {
            if (!string.IsNullOrEmpty(_txtRaw.Text))
                Clipboard.SetText(_txtRaw.Text);
        };
        rawCard.Controls.Add(btnCopyRaw);
        _homePanel.Controls.Add(rawCard);

        // Corrected card
        var corrCard = new Panel
        {
            Location = new Point(402, 290),
            Size = new Size(388, 290),
            Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right,
            BackColor = CardColor,
            Padding = new Padding(14)
        };
        corrCard.Controls.Add(new Label
        {
            Text = "CORRECTED TEXT",
            ForeColor = PinkColor,
            Font = new Font("Segoe UI Semibold", 8.5f),
            Location = new Point(14, 12),
            AutoSize = true
        });
        _txtCorrected.Multiline = true;
        _txtCorrected.ReadOnly = true;
        _txtCorrected.ScrollBars = ScrollBars.Vertical;
        _txtCorrected.BorderStyle = BorderStyle.None;
        _txtCorrected.BackColor = CardColor;
        _txtCorrected.ForeColor = TextMain;
        _txtCorrected.Font = new Font("Segoe UI", 11.2f);
        _txtCorrected.Location = new Point(14, 38);
        _txtCorrected.Size = new Size(360, 198);
        _txtCorrected.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
        corrCard.Controls.Add(_txtCorrected);

        var btnUndo = CreateActionButton("Undo paste", new Point(134, 246), CardDeepColor, PeriColor);
        btnUndo.Anchor = AnchorStyles.Bottom | AnchorStyles.Right;
        btnUndo.Click += (_, _) => PasteHelper.SendUndo();
        corrCard.Controls.Add(btnUndo);

        var btnPaste = CreateActionButton("Paste corrected", new Point(250, 246), AccentColor, Color.White);
        btnPaste.Width = 124;
        btnPaste.Anchor = AnchorStyles.Bottom | AnchorStyles.Right;
        btnPaste.Click += (_, _) =>
        {
            if (string.IsNullOrEmpty(_txtCorrected.Text)) return;
            var (ok, msg) = PasteHelper.PasteWithRestore(_txtCorrected.Text);
            if (!ok) ShowError(msg);
        };
        corrCard.Controls.Add(btnPaste);
        _homePanel.Controls.Add(corrCard);

        _lblFooter.Location = new Point(2, 594);
        _lblFooter.Size = new Size(786, 24);
        _lblFooter.Anchor = AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
        _lblFooter.ForeColor = TextMuted;
        _lblFooter.Font = new Font("Segoe UI", 8.8f);
        _homePanel.Controls.Add(_lblFooter);
    }

    private Button CreateActionButton(string text, Point loc, Color bg, Color fg)
    {
        var b = new Button
        {
            Text = text,
            Location = loc,
            Size = new Size(108, 32),
            FlatStyle = FlatStyle.Flat,
            BackColor = bg,
            ForeColor = fg,
            Font = new Font("Segoe UI Semibold", 8.8f),
            Cursor = Cursors.Hand
        };
        b.FlatAppearance.BorderSize = 0;
        return b;
    }

    private void BuildHistoryPanel()
    {
        _historyPanel.Dock = DockStyle.Fill;
        _historyPanel.Controls.Add(new Label
        {
            Text = "History",
            Font = new Font("Segoe UI", 19f, FontStyle.Bold),
            ForeColor = TextMain,
            Location = new Point(0, 0),
            AutoSize = true
        });

        _chkSaveHistoryTop.Text = "Save history";
        _chkSaveHistoryTop.ForeColor = TextMain;
        _chkSaveHistoryTop.Location = new Point(530, 8);
        _chkSaveHistoryTop.AutoSize = true;
        _chkSaveHistoryTop.CheckedChanged += (_, _) =>
        {
            _settings.SaveHistory = _chkSaveHistoryTop.Checked;
            _chkSaveHistory.Checked = _settings.SaveHistory;
            StorageService.SaveSettings(_settings);
            RefreshHistoryList();
        };
        _historyPanel.Controls.Add(_chkSaveHistoryTop);

        var btnDeleteAll = CreateActionButton("Delete all", new Point(660, 4), Color.FromArgb(60, 252, 165, 165), RedColor);
        btnDeleteAll.Click += (_, _) =>
        {
            if (MessageBox.Show("Delete all saved history?", "Confirm", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) == DialogResult.Yes)
            {
                _history.Clear();
                StorageService.SaveHistory(_history, _settings);
                RefreshHistoryList();
            }
        };
        _historyPanel.Controls.Add(btnDeleteAll);

        _txtHistorySearch.PlaceholderText = "Search transcripts...";
        _txtHistorySearch.Location = new Point(0, 48);
        _txtHistorySearch.Size = new Size(520, 28);
        _txtHistorySearch.BackColor = CardColor;
        _txtHistorySearch.ForeColor = TextMain;
        _txtHistorySearch.BorderStyle = BorderStyle.FixedSingle;
        _txtHistorySearch.TextChanged += (_, _) => RefreshHistoryList();
        _historyPanel.Controls.Add(_txtHistorySearch);

        _lblHistoryStats.Location = new Point(532, 52);
        _lblHistoryStats.Size = new Size(256, 22);
        _lblHistoryStats.ForeColor = TextMuted;
        _historyPanel.Controls.Add(_lblHistoryStats);

        _lstHistory.Location = new Point(0, 90);
        _lstHistory.Size = new Size(786, 460);
        _lstHistory.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
        _lstHistory.BackColor = CardDeepColor;
        _lstHistory.ForeColor = TextMain;
        _lstHistory.BorderStyle = BorderStyle.None;
        _lstHistory.Font = new Font("Segoe UI", 10f);
        _historyPanel.Controls.Add(_lstHistory);

        var btnCopySel = CreateActionButton("Copy selected", new Point(0, 566), AccentColor, Color.White);
        btnCopySel.Width = 128;
        btnCopySel.Anchor = AnchorStyles.Bottom | AnchorStyles.Left;
        btnCopySel.Click += (_, _) =>
        {
            if (_lstHistory.SelectedIndex >= 0 && _lstHistory.SelectedIndex < _displayedHistory.Count)
                Clipboard.SetText(_displayedHistory[_lstHistory.SelectedIndex].CorrectedText);
        };
        _historyPanel.Controls.Add(btnCopySel);
    }

    private void BuildSettingsPanel()
    {
        _settingsPanel.Dock = DockStyle.Fill;
        _settingsPanel.AutoScroll = true;

        int y = 0;
        _settingsPanel.Controls.Add(new Label
        {
            Text = "Settings",
            Font = new Font("Segoe UI", 19f, FontStyle.Bold),
            ForeColor = TextMain,
            Location = new Point(0, y),
            AutoSize = true
        });
        y += 46;

        AddSettingRow(_settingsPanel, ref y, "Online Provider:", _cmbProvider, ["google", "openai"]);
        AddTextRow(_settingsPanel, ref y, "Google API Key (DPAPI encrypted):", _txtGoogleKey, masked: true);
        var lnkGoogle = new LinkLabel { Text = "Get Google key", Location = new Point(260, y - 4), AutoSize = true, LinkColor = ColorTranslator.FromHtml("#60A5FA") };
        lnkGoogle.Click += (_, _) => OpenUrl("https://aistudio.google.com/apikey");
        _settingsPanel.Controls.Add(lnkGoogle);
        y += 22;

        AddTextRow(_settingsPanel, ref y, "OpenAI API Key (DPAPI encrypted):", _txtOpenAiKey, masked: true);
        var lnkOpenAi = new LinkLabel { Text = "Get OpenAI key", Location = new Point(260, y - 4), AutoSize = true, LinkColor = ColorTranslator.FromHtml("#60A5FA") };
        lnkOpenAi.Click += (_, _) => OpenUrl("https://platform.openai.com/api-keys");
        _settingsPanel.Controls.Add(lnkOpenAi);
        y += 22;

        AddTextRow(_settingsPanel, ref y, "Gemini Speech Model:", _txtGoogleTranscribeModel, masked: false);
        AddSettingRow(_settingsPanel, ref y, "Gemini Correction Model:", _cmbGoogleCorrectionModel,
            ["gemini-3.5-flash-lite", "gemini-helium", "gemini-4-hydrogen"]);
        AddTextRow(_settingsPanel, ref y, "OpenAI Model:", _txtOpenAiModel, masked: false);
        AddTextRow(_settingsPanel, ref y, "Start Hotkey (e.g. Alt+A, F8):", _txtHotkeyDisplay, masked: false);

        AddCheckRow(_settingsPanel, ref y, "AI Correction ON/OFF", _chkAiCorrection);
        AddCheckRow(_settingsPanel, ref y, "Instant cleanup (0 ms rule-based after speech-to-text)", _chkInstantCleanup);
        AddCheckRow(_settingsPanel, ref y, "Auto-switch to Offline if internet stops", _chkAutoSwitchOffline);
        AddCheckRow(_settingsPanel, ref y, "Save dictation history (text only, never audio)", _chkSaveHistory);
        AddSettingRow(_settingsPanel, ref y, "Max History Entries:", _cmbHistoryLimit, ["25", "50", "100", "200"]);
        AddSettingRow(_settingsPanel, ref y, "Auto-delete History:", _cmbHistoryRetention, ["1d", "7d", "30d", "never"]);
        AddCheckRow(_settingsPanel, ref y, "Show floating pill while listening", _chkFloatingPill);
        AddCheckRow(_settingsPanel, ref y, "Minimize to system tray", _chkMinimizeTray);
        AddCheckRow(_settingsPanel, ref y, "Start with Windows", _chkStartWithWindows);

        var btnSave = CreateActionButton("Save Settings", new Point(0, y + 8), AccentColor, Color.White);
        btnSave.Width = 140;
        btnSave.Height = 38;
        btnSave.Click += (_, _) => SaveSettingsFromUi();
        _settingsPanel.Controls.Add(btnSave);
    }

    private void AddSettingRow(Panel parent, ref int y, string label, ComboBox cmb, object[] items)
    {
        parent.Controls.Add(new Label { Text = label, ForeColor = TextSub, Location = new Point(0, y + 4), Size = new Size(250, 22) });
        cmb.Location = new Point(260, y);
        cmb.Size = new Size(260, 26);
        cmb.DropDownStyle = ComboBoxStyle.DropDownList;
        cmb.BackColor = InputColor;
        cmb.ForeColor = TextMain;
        cmb.Items.AddRange(items);
        parent.Controls.Add(cmb);
        y += 34;
    }

    private void AddTextRow(Panel parent, ref int y, string label, TextBox txt, bool masked)
    {
        parent.Controls.Add(new Label { Text = label, ForeColor = TextSub, Location = new Point(0, y + 4), Size = new Size(250, 22) });
        txt.Location = new Point(260, y);
        txt.Size = new Size(340, 26);
        txt.BackColor = InputColor;
        txt.ForeColor = TextMain;
        txt.BorderStyle = BorderStyle.FixedSingle;
        if (masked) txt.UseSystemPasswordChar = true;
        parent.Controls.Add(txt);
        y += 34;
    }

    private void AddCheckRow(Panel parent, ref int y, string text, CheckBox chk)
    {
        chk.Text = text;
        chk.ForeColor = TextMain;
        chk.Location = new Point(0, y);
        chk.AutoSize = true;
        parent.Controls.Add(chk);
        y += 28;
    }

    private void ApplySettingsToUi()
    {
        ApplyModeButtons();
        _cmbLang.SelectedItem = _settings.Language;
        _lblHotkeyHint.Text = $"{_settings.StartHotkey} start · Alt stop";
        _cmbProvider.SelectedItem = _settings.Provider;
        _txtGoogleKey.Text = _keys.GoogleApiKey;
        _txtOpenAiKey.Text = _keys.OpenAiApiKey;
        _txtGoogleTranscribeModel.Text = _settings.GoogleTranscribeModel;
        _cmbGoogleCorrectionModel.SelectedItem = _settings.GoogleCorrectionModel;
        _txtOpenAiModel.Text = _settings.OpenAiModel;
        _txtHotkeyDisplay.Text = _settings.StartHotkey.ToString();
        _chkAiCorrection.Checked = _settings.AiCorrectionEnabled;
        _chkInstantCleanup.Checked = _settings.InstantCleanup;
        _chkAutoSwitchOffline.Checked = _settings.AutoSwitchOffline;
        _chkSaveHistory.Checked = _settings.SaveHistory;
        _chkSaveHistoryTop.Checked = _settings.SaveHistory;
        _cmbHistoryLimit.SelectedItem = _settings.HistoryLimit.ToString();
        _cmbHistoryRetention.SelectedItem = _settings.HistoryRetention;
        _chkFloatingPill.Checked = _settings.ShowFloatingPill;
        _chkMinimizeTray.Checked = _settings.MinimizeToTray;
        _chkStartWithWindows.Checked = _settings.StartWithWindows;
        _lblFooter.Text = $"Mode: {_settings.Mode}   ·   Provider: {_settings.Provider}   ·   Correction: {_settings.GoogleCorrectionModel}   ·   Save history: {(_settings.SaveHistory ? "ON" : "OFF")}";
    }

    private void ApplyModeButtons()
    {
        var online = _settings.Mode == "online";
        _btnOnline.BackColor = online ? AccentColor : InputColor;
        _btnOnline.ForeColor = online ? Color.White : TextMuted;
        _btnOffline.BackColor = !online ? AccentColor : InputColor;
        _btnOffline.ForeColor = !online ? Color.White : TextMuted;
    }

    private void SaveSettingsFromUi()
    {
        _settings.Provider = _cmbProvider.SelectedItem?.ToString() ?? "google";
        _settings.GoogleTranscribeModel = _txtGoogleTranscribeModel.Text.Trim();
        _settings.GoogleCorrectionModel = _cmbGoogleCorrectionModel.SelectedItem?.ToString() ?? "gemini-3.5-flash-lite";
        _settings.OpenAiModel = _txtOpenAiModel.Text.Trim();
        _settings.AiCorrectionEnabled = _chkAiCorrection.Checked;
        _settings.InstantCleanup = _chkInstantCleanup.Checked;
        _settings.AutoSwitchOffline = _chkAutoSwitchOffline.Checked;
        _settings.SaveHistory = _chkSaveHistory.Checked;
        _settings.HistoryLimit = int.TryParse(_cmbHistoryLimit.SelectedItem?.ToString(), out var lim) ? lim : 50;
        _settings.HistoryRetention = _cmbHistoryRetention.SelectedItem?.ToString() ?? "7d";
        _settings.ShowFloatingPill = _chkFloatingPill.Checked;
        _settings.MinimizeToTray = _chkMinimizeTray.Checked;
        _settings.StartWithWindows = _chkStartWithWindows.Checked;

        _keys.GoogleApiKey = _txtGoogleKey.Text.Trim();
        _keys.OpenAiApiKey = _txtOpenAiKey.Text.Trim();
        SecretStore.Save(_keys);

        var parsed = ParseHotkeyText(_txtHotkeyDisplay.Text.Trim());
        if (parsed != null && _hotkeyHook != null)
        {
            if (_hotkeyHook.TryRegister(parsed, out var err))
            {
                _settings.StartHotkey = parsed;
            }
            else if (err != null)
            {
                MessageBox.Show(err, "Hotkey Conflict", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        StorageService.SaveSettings(_settings);
        _history = StorageService.PruneHistory(_history, _settings);
        StorageService.SaveHistory(_history, _settings);
        ApplySettingsToUi();
        MessageBox.Show("Settings saved.", "Alex", MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    private static HotkeyConfig? ParseHotkeyText(string text)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;
        var parts = text.Split('+', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var cfg = new HotkeyConfig { Alt = false, Ctrl = false, Shift = false, Win = false, Key = "" };
        foreach (var p in parts)
        {
            switch (p.ToUpperInvariant())
            {
                case "CTRL": cfg.Ctrl = true; break;
                case "ALT": cfg.Alt = true; break;
                case "SHIFT": cfg.Shift = true; break;
                case "WIN": cfg.Win = true; break;
                default: cfg.Key = p.ToUpperInvariant(); break;
            }
        }
        return string.IsNullOrEmpty(cfg.Key) ? null : cfg;
    }

    private void RefreshMicrophones()
    {
        _cmbMic.Items.Clear();
        var mics = AudioRecorder.GetMicrophones();
        if (mics.Count == 0)
        {
            _cmbMic.Items.Add("No microphone detected");
            _cmbMic.SelectedIndex = 0;
            return;
        }
        foreach (var m in mics) _cmbMic.Items.Add(m);
        _cmbMic.SelectedIndex = Math.Clamp(_settings.SelectedMicIndex, 0, mics.Count - 1);
    }

    private void RefreshHistoryList()
    {
        var q = _txtHistorySearch.Text.Trim();
        _lstHistory.Items.Clear();
        _displayedHistory = string.IsNullOrEmpty(q)
            ? _history.ToList()
            : _history.Where(h =>
                h.CorrectedText.Contains(q, StringComparison.OrdinalIgnoreCase) ||
                h.RawText.Contains(q, StringComparison.OrdinalIgnoreCase)).ToList();

        foreach (var item in _displayedHistory)
        {
            var t = item.CreatedAtUtc.ToLocalTime().ToString("HH:mm");
            _lstHistory.Items.Add($"[{t}] ({item.Language}) {item.CorrectedText}");
        }

        var kb = StorageService.GetHistorySizeBytes() / 1024.0;
        _lblHistoryStats.Text = _settings.SaveHistory
            ? $"{_history.Count}/{_settings.HistoryLimit} ({kb:0.1} KB) · Text only"
            : "History OFF · Zero storage";
    }

    private void ToggleRecording()
    {
        if (_isProcessing) return;
        if (_recorder.IsRecording)
        {
            StopAndProcessAsync();
        }
        else
        {
            StartListening();
        }
    }

    private void StartListening()
    {
        _lblError.Visible = false;
        try
        {
            _recorder.Start(_settings.SelectedMicIndex);
            _hotkeyHook?.SetListeningState(true);
            _btnMic.Text = "Stop";
            _btnMic.BackColor = PinkColor;
            _lblRecState.Text = "Listening... Tap Alt to finish";
            _lblSideStatus.Text = "● Listening now";
            _lblSideStatus.ForeColor = PinkColor;
            if (_settings.ShowFloatingPill) _floatingPill.ShowListening();
        }
        catch (Exception ex)
        {
            ShowError(ex.Message);
        }
    }

    private async void StopAndProcessAsync()
    {
        if (!_recorder.IsRecording) return;
        _hotkeyHook?.SetListeningState(false);
        var (wavBytes, duration) = _recorder.Stop();
        if (wavBytes.Length < 4000)
        {
            ResetIdleUi();
            return;
        }

        _isProcessing = true;
        _btnMic.Text = "...";
        _btnMic.BackColor = Color.FromArgb(60, 70, 105);
        _lblRecState.Text = "Transcribing & cleaning...";
        _lblSideStatus.Text = "● Processing";
        _lblSideStatus.ForeColor = YellowColor;
        if (_settings.ShowFloatingPill) _floatingPill.ShowProcessing();

        try
        {
            var result = await _client.TranscribeAndCleanAsync(wavBytes, _settings, _keys);
            _txtRaw.Text = result.RawText;
            _txtCorrected.Text = result.CorrectedText;

            if (_settings.SaveHistory)
            {
                _history.Insert(0, new DictationEntry
                {
                    DurationSeconds = duration,
                    Language = _settings.Language,
                    Mode = _settings.Mode,
                    Engine = result.Engine,
                    RawText = result.RawText,
                    CorrectedText = result.CorrectedText
                });
                _history = StorageService.PruneHistory(_history, _settings);
                StorageService.SaveHistory(_history, _settings);
            }

            var (ok, msg) = PasteHelper.PasteWithRestore(result.CorrectedText);
            _lblFooter.Text = ok
                ? $"Last: {duration:0.1}s · {result.Engine} · {(result.Unchanged ? "No changes needed" : "Cleaned & pasted")}"
                : msg;
            if (!ok) ShowError(msg);
        }
        catch (Exception ex)
        {
            ShowError(ex.Message);
        }
        finally
        {
            _isProcessing = false;
            ResetIdleUi();
        }
    }

    private void ResetIdleUi()
    {
        _btnMic.Text = "Start";
        _btnMic.BackColor = AccentColor;
        _lblRecState.Text = "Ready to listen";
        _lblSideStatus.Text = "● Ready to listen";
        _lblSideStatus.ForeColor = MintColor;
        _floatingPill.HidePill();
    }

    private void ShowError(string msg)
    {
        _lblError.Text = msg;
        _lblError.Visible = true;
    }

    private static void OpenUrl(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch { }
    }
}
