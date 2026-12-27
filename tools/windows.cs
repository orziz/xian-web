using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyTitle("云游录 · 星枢仙界")]
[assembly: System.Reflection.AssemblyVersion("1.2.0.0")]

internal sealed class LocalService : IDisposable
{
    internal static readonly string App = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app");
    private Process child;

    internal async Task<Uri> Start(bool test)
    {
        var info = new ProcessStartInfo(Path.Combine(App, "node.exe"),
            @"tools\windows-service.mjs" + (test ? " --self-test" : "")) {
            WorkingDirectory = App, UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardInput = true, RedirectStandardOutput = true
        };
        info.EnvironmentVariables.Remove("NODE_OPTIONS");
        info.EnvironmentVariables.Remove("NODE_PATH");
        child = Process.Start(info);
        var line = child.StandardOutput.ReadLineAsync();
        if (await Task.WhenAny(line, Task.Delay(12000)) != line) throw new TimeoutException();
        Uri address;
        if (!Uri.TryCreate(await line, UriKind.Absolute, out address)
            || address.AbsoluteUri != "http://127.0.0.1:" + address.Port + "/")
            throw new InvalidDataException();
        return address;
    }

    internal bool Exited { get { return child != null && child.HasExited; } }
    public void Dispose()
    {
        if (child == null) return;
        if (!child.HasExited) {
            child.StandardInput.Close();
            if (!child.WaitForExit(2000) && !child.HasExited) child.Kill();
        }
        child.Dispose();
        child = null;
    }
}

internal sealed class Launcher : Form
{
    private readonly LocalService service = new LocalService();
    private readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
    private readonly Color jade = Color.FromArgb(17, 83, 70);
    private readonly Label status;
    private readonly TextBox address;
    private readonly Button open;
    private Uri origin;

    private Label Caption(string text, int left, int top, int width, int height, float size, bool bold)
    {
        var label = new Label {
            Text = text, ForeColor = jade, TextAlign = ContentAlignment.MiddleLeft,
            Font = new Font("Microsoft YaHei UI", size, bold ? FontStyle.Bold : FontStyle.Regular)
        };
        label.SetBounds(left, top, width, height);
        Controls.Add(label);
        return label;
    }

    private Button ActionButton(string title, int x, bool primary, EventHandler clicked)
    {
        var button = new Button {
            Text = title, BackColor = primary ? jade : BackColor, Cursor = Cursors.Hand,
            ForeColor = primary ? Color.White : jade, FlatStyle = FlatStyle.Flat
        };
        button.FlatAppearance.BorderColor = jade;
        button.SetBounds(x, 169, 164, 39);
        button.Click += clicked;
        Controls.Add(button);
        return button;
    }

    private void OpenGame()
    {
        if (origin == null || service.Exited) return;
        try {
            Process.Start(new ProcessStartInfo(origin.AbsoluteUri) { UseShellExecute = true });
        } catch {
            status.Text = "浏览器未能打开，请复制下方地址到浏览器。";
            address.SelectAll();
            address.Focus();
        }
    }

    private Launcher(EventWaitHandle again)
    {
        SuspendLayout();
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        Font = new Font("Microsoft YaHei UI", 10);
        Text = "云游录 · 星枢仙界";
        ClientSize = new Size(400, 232);
        BackColor = Color.FromArgb(248, 247, 238);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        var symbol = new PictureBox { ImageLocation = Path.Combine(LocalService.App, "dist", "icon128.png"),
            SizeMode = PictureBoxSizeMode.Zoom };
        symbol.SetBounds(24, 22, 48, 48);
        Controls.Add(symbol);
        Caption("云游录", 84, 18, 120, 51, 19, true);
        Caption("星枢仙界  ·  玩家端", 228, 25, 159, 40, 10, false);
        status = Caption("正在准备本机服务…", 21, 75, 360, 37, 10, false);
        address = new TextBox { ReadOnly = true, TabStop = true, BackColor = BackColor,
            ForeColor = jade, BorderStyle = BorderStyle.None, Font = new Font("Consolas", 12) };
        address.SetBounds(24, 119, 350, 30);
        address.Click += delegate { address.SelectAll(); };
        Controls.Add(address);
        open = ActionButton("打开游戏", 24, true, delegate { OpenGame(); });
        open.Enabled = false;
        ActionButton("停止并退出", 212, false, delegate { Close(); });
        AcceptButton = open;
        ResumeLayout(false);
        timer.Interval = 500;
        timer.Tick += delegate {
            if (service.Exited) {
                open.Enabled = false;
                status.Text = "本机服务已停止，请关闭窗口并重新启动。";
                address.Text = "";
                timer.Stop();
            } else if (again.WaitOne(0)) {
                WindowState = FormWindowState.Normal;
                Activate();
                OpenGame();
            }
        };
        Shown += async delegate {
            try {
                origin = await service.Start(false);
                if (IsDisposed) return;
                address.Text = origin.AbsoluteUri;
                status.Text = origin.Port == 37127 ? "游戏已打开。游玩时请保留此窗口，可最小化。"
                    : "常用端口被占用，已改用临时地址，需重新登录。";
                open.Enabled = true;
                open.Focus();
                timer.Start();
                OpenGame();
            } catch {
                if (!IsDisposed) status.Text = "启动失败，请检查是否已完整解压，或使用备用启动。";
            }
        };
        FormClosed += delegate { timer.Dispose(); service.Dispose(); };
    }

    [DllImport("user32.dll")]
    private static extern bool SetProcessDPIAware();

    [STAThread]
    private static int Main(string[] args)
    {
        // Smoke test the packaged launcher and service without opening a browser.
        if (args.Length == 1 && args[0] == "--self-test") {
            try {
                using (var service = new LocalService()) {
                    var url = service.Start(true).GetAwaiter().GetResult();
                    using (var client = new WebClient { Proxy = null }) {
                        return client.DownloadString(new Uri(url, "healthz")) == "Yunyou/1"
                            && client.DownloadString(url).Contains("./app.js") ? 0 : 1;
                    }
                }
            } catch { return 2; }
        }
        bool first;
        using (var again = new EventWaitHandle(false, EventResetMode.AutoReset,
                @"Local\Yunyou.Xingshu.Open.v1", out first)) {
            if (!first) { again.Set(); return 0; }
            SetProcessDPIAware();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new Launcher(again));
        }
        return 0;
    }
}
