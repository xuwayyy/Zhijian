using System;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("纸间 · 论文阅读器")]
[assembly: AssemblyProduct("纸间")]
[assembly: AssemblyVersion("1.0.1.0")]
[assembly: AssemblyFileVersion("1.0.1.0")]

internal static class Program
{
    internal const string Caption = "纸间 · 论文阅读器 1.0.1 试用版";
    private static readonly string Root = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Zhijian");

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr FindWindow(string className, string title);
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr window, int command);

    [STAThread]
    public static void Main()
    {
        bool first;
        using (var instance = new Mutex(true, @"Local\Zhijian.Desktop.46aadb43", out first))
        {
            if (!first)
            {
                IntPtr window = FindWindow(null, Caption);
                if (window == IntPtr.Zero && FindWindow(null, "纸间 · 论文阅读器") != IntPtr.Zero)
                {
                    MessageBox.Show("旧版纸间正在运行。请先关闭旧版窗口，再打开此试用版。原有文献库和阅读记录会保留。",
                        Caption, MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }
                if (window != IntPtr.Zero)
                {
                    if (IsIconic(window)) ShowWindow(window, 9);
                    SetForegroundWindow(window);
                }
                return;
            }
            try
            {
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                string folder = Extract();
                AppDomain.CurrentDomain.AssemblyResolve += delegate(object sender, ResolveEventArgs args)
                {
                    string name = new AssemblyName(args.Name).Name;
                    if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms")
                        return null;
                    return Assembly.LoadFrom(Path.Combine(folder, name + ".dll"));
                };
                Run(folder);
            }
            catch (Exception e)
            {
                MessageBox.Show("纸间启动失败。请确认磁盘空间充足，且当前用户有权访问本地应用数据目录。\n\n" +
                    e.Message, Caption, MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            finally { instance.ReleaseMutex(); }
        }
    }

    // Extract once per payload, then atomically publish. The profile remains outside the cache.
    private static string Extract()
    {
        Assembly self = Assembly.GetExecutingAssembly();
        string resource = self.GetManifestResourceNames().Single(n => n.StartsWith("bundle."));
        string path = Path.Combine(Root, "Versions", resource.Substring("bundle.".Length));
        if (!Directory.Exists(path))
        {
            string staging = path + "." + Guid.NewGuid().ToString("N");
            Directory.CreateDirectory(staging);
            using (var archive = new ZipArchive(self.GetManifestResourceStream(resource), ZipArchiveMode.Read))
                archive.ExtractToDirectory(staging);
            Directory.Move(staging, path);
        }
        return path;
    }

    // Resolve the SDK only once our AssemblyResolve hook is active.
    [MethodImpl(MethodImplOptions.NoInlining)]
    private static void Run(string folder)
    {
        CoreWebView2Environment.SetLoaderDllFolderPath(folder);
        using (var reader = new Reader(Path.Combine(folder, "app"), Path.Combine(Root, "Profile")))
            Application.Run(reader);
    }
}

internal sealed class Reader : Form
{
    private const string Host = "zhijian.local";
    private const string Home = "https://" + Host + "/index.html";
    private readonly WebView2 view;
    private readonly string content;
    private readonly string profile;
    [DllImport("user32.dll")] private static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
    [DllImport("shcore.dll")] private static extern int GetDpiForMonitor(IntPtr monitor, int kind, out uint x, out uint y);

    public Reader(string appDirectory, string profileDirectory)
    {
        content = appDirectory;
        profile = profileDirectory;
        Text = Program.Caption;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(248, 250, 249);
        AutoScaleMode = AutoScaleMode.None;
        view = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = BackColor };
        Controls.Add(view);
    }

    protected override void OnLoad(EventArgs e)
    {
        base.OnLoad(e);
        var area = Screen.FromHandle(Handle).WorkingArea;
        // At startup the window still reports the primary display's DPI on mixed-DPI desktops.
        uint dpiX, dpiY;
        float scale = GetDpiForMonitor(MonitorFromWindow(Handle, 2), 0, out dpiX, out dpiY) == 0 ? dpiX / 96f : 1f;
        MinimumSize = new Size(Math.Min((int)(960 * scale), area.Width), Math.Min((int)(620 * scale), area.Height));
        Size = new Size(Math.Min((int)(1360 * scale), area.Width - 32), Math.Min((int)(910 * scale), area.Height - 32));
        Location = new Point(area.Left + (area.Width - Width) / 2, area.Top + (area.Height - Height) / 2);
        if (area.Width < 1110 * scale || area.Height < 750 * scale) WindowState = FormWindowState.Maximized;
    }

    private static bool Local(string url)
    {
        Uri parsed;
        return Uri.TryCreate(url, UriKind.Absolute, out parsed) && parsed.Scheme == Uri.UriSchemeHttps
            && parsed.Host == Host && parsed.IsDefaultPort && parsed.UserInfo.Length == 0;
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        try
        {
            var environment = await CoreWebView2Environment.CreateAsync(null, profile);
            if (IsDisposed) return;
            await view.EnsureCoreWebView2Async(environment);
            if (IsDisposed) return;
            view.AllowExternalDrop = true;
            var web = view.CoreWebView2;
            var settings = web.Settings;
            settings.AreDevToolsEnabled = false;
            settings.AreDefaultContextMenusEnabled = false;
            settings.AreBrowserAcceleratorKeysEnabled = false;
            settings.IsStatusBarEnabled = false;
            settings.IsZoomControlEnabled = false;
            settings.IsSwipeNavigationEnabled = false;
            settings.IsGeneralAutofillEnabled = false;
            settings.IsPasswordAutosaveEnabled = false;
            settings.AreHostObjectsAllowed = false;
            settings.IsWebMessageEnabled = false;

            // Everything the app needs is packaged locally. Do not expose an HTTP server.
            web.SetVirtualHostNameToFolderMapping(Host, content, CoreWebView2HostResourceAccessKind.Deny);
            web.NavigationStarting += (s, args) => args.Cancel = !Local(args.Uri);
            web.FrameNavigationStarting += (s, args) => args.Cancel = !Local(args.Uri);
            web.NewWindowRequested += (s, args) => args.Handled = true;
            web.LaunchingExternalUriScheme += (s, args) => args.Cancel = true;
            web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All,
                CoreWebView2WebResourceRequestSourceKinds.All);
            web.WebResourceRequested += (s, args) =>
            {
                var url = args.Request.Uri;
                if (Local(url) || url.StartsWith("blob:https://" + Host + "/", StringComparison.Ordinal)
                    || url.StartsWith("data:", StringComparison.OrdinalIgnoreCase)) return;
                args.Response = environment.CreateWebResourceResponse(null, 403, "Blocked", "");
            };
            web.Navigate(Home);
            view.Focus();
        }
        catch (Exception error)
        {
            if (IsDisposed) return;
            MessageBox.Show(this, "无法启动阅读器。请安装或更新 Microsoft Edge WebView2 运行时后重试。\n\n" +
                error.GetBaseException().Message, Program.Caption, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }
}
