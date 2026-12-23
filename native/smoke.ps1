param(
    [string]$AppDir = (Join-Path $PSScriptRoot '..\app'),
    [int]$Delay = 2400,
    [string]$ScriptPath = '',
    [int]$AfterScript = 800
)
# Build an isolated test executable. Its profile and static files live under harness.
$ErrorActionPreference = 'Stop'
$dir = Join-Path $PSScriptRoot 'harness'
New-Item -Path $dir -ItemType Directory -Force | Out-Null
foreach ($name in 'app.manifest','build.ps1','wv.zip','icon.ico') {
    $file = Join-Path $PSScriptRoot $name
    if (Test-Path -LiteralPath $file) { Copy-Item -LiteralPath $file -Destination $dir }
}
$test = @'
            await web.AddScriptToExecuteOnDocumentCreatedAsync(
                "window.testErrors=[];addEventListener('error',e=>testErrors.push(e.message));" +
                "addEventListener('unhandledrejection',e=>testErrors.push(String(e.reason)));");
            web.Navigate(Home);
            await System.Threading.Tasks.Task.Delay(DELAY_MS);
            var folder = Application.StartupPath;
            var lines = await web.ExecuteScriptAsync(File.ReadAllText(Path.Combine(folder, "probe.js")));
            await System.Threading.Tasks.Task.Delay(AFTER_SCRIPT_MS);
            var report = await web.ExecuteScriptAsync(
                "({errors:testErrors,url:location.href,text:document.body.innerText,width:innerWidth,height:innerHeight,canvas:document.querySelectorAll('canvas').length})");
            using (var picture = File.Create(Path.Combine(folder, "preview.png")))
                await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, picture);
            File.WriteAllText(Path.Combine(folder, "report.txt"), report + "\n" + lines);
            Close();
'@
$test = $test.Replace('DELAY_MS', [string]$Delay).Replace('AFTER_SCRIPT_MS', [string]$AfterScript)
$source = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'Program.cs') -Raw -Encoding utf8
$source = $source.Replace('Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)', 'Application.StartupPath')
$source = $source.Replace('Zhijian.Desktop.46aadb43','Zhijian.Desktop.Smoke')
$source = $source.Replace('Text = Program.Caption;', 'Opacity = 0; ShowInTaskbar = false; Text = "Test";')
$source = $source.Replace('web.Navigate(Home);', $test).Replace('view.Focus();','')
Set-Content -LiteralPath "$dir\Program.cs" -Encoding utf8 -Value $source
if ($ScriptPath) { Copy-Item -LiteralPath $ScriptPath -Destination "$dir\probe.js" }
else { Set-Content -LiteralPath "$dir\probe.js" -Encoding utf8 -Value 'document.title' }
& "$dir\build.ps1" -AppDir $AppDir -OutFile "$dir\smoke.exe"
$start = Get-Date
$process = Start-Process -FilePath "$dir\smoke.exe" -WindowStyle Hidden -PassThru
if (-not $process.WaitForExit($Delay+$AfterScript+15000)) { throw "Smoke test did not exit. PID $($process.Id)" }
if ($process.ExitCode -ne 0 -or (Get-Item -LiteralPath "$dir\report.txt").LastWriteTime -lt $start) {
    throw "Smoke test failed"
}
Get-Content -LiteralPath "$dir\report.txt" -Raw -Encoding utf8
