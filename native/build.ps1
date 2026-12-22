param(
    [string]$AppDir = (Join-Path $PSScriptRoot '..\app'),
    [string]$OutFile = (Join-Path $PSScriptRoot 'Zhijian.exe')
)
$ErrorActionPreference = 'Stop'
$AppDir = (Resolve-Path -LiteralPath $AppDir).ProviderPath.TrimEnd('\')
if (-not (Test-Path -LiteralPath (Join-Path $AppDir 'index.html') -PathType Leaf)) {
    throw "Missing $AppDir\index.html"
}
$OutFile = [System.IO.Path]::GetFullPath($OutFile)
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) { throw 'Requires .NET Framework 4.8 (x64)' }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

# The pinned package includes the managed WebView2 controls, the loader and their notices.
$sdk = Join-Path $PSScriptRoot 'sdk'
$download = Join-Path $PSScriptRoot 'wv.zip'
$url = 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3537.50/microsoft.web.webview2.1.0.3537.50.nupkg'
if (-not (Test-Path -LiteralPath $download)) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $download
}
if ((Get-FileHash -LiteralPath $download -Algorithm SHA256).Hash -ne '5EA526BBD728ADDA0DA4D31219267E96460494A427E4894C4E09D9F320F4B9AA') {
    throw "WebView2 SDK checksum mismatch. Check $download"
}
if (-not (Test-Path -LiteralPath "$sdk\lib\net462\Microsoft.Web.WebView2.Core.dll")) {
    Expand-Archive -LiteralPath $download -DestinationPath $sdk -Force
}
$core = "$sdk\lib\net462\Microsoft.Web.WebView2.Core.dll"
$forms = "$sdk\lib\net462\Microsoft.Web.WebView2.WinForms.dll"
$loader = "$sdk\runtimes\win-x64\native\WebView2Loader.dll"
$pack = Join-Path $PSScriptRoot 'bundle.zip'

function Add-ZhijianEntry([string]$Path, [string]$Entry) {
    $file = $archive.CreateEntry($Entry)
    $file.LastWriteTime = [DateTimeOffset]::new(2025,1,1,0,0,0,[TimeSpan]::Zero)
    $inputStream = [IO.File]::OpenRead($Path)
    try {
        $outputStream = $file.Open()
        try { $inputStream.CopyTo($outputStream) } finally { $outputStream.Dispose() }
    } finally { $inputStream.Dispose() }
}

$stream = [IO.File]::Open($pack, [IO.FileMode]::Create)
try {
    $archive = [IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($library in $core, $forms, $loader) {
            Add-ZhijianEntry $library ([IO.Path]::GetFileName($library))
        }
        Add-ZhijianEntry "$sdk\LICENSE.txt" 'WebView2-LICENSE.txt'
        Add-ZhijianEntry "$sdk\NOTICE.txt" 'WebView2-NOTICE.txt'
        Get-ChildItem -LiteralPath $AppDir -Recurse -File | Sort-Object FullName | ForEach-Object {
            $relative = $_.FullName.Substring($AppDir.Length+1).Replace('\','/')
            Add-ZhijianEntry $_.FullName "app/$relative"
        }
    } finally { $archive.Dispose() }
} finally { $stream.Dispose() }

$versionKey = (Get-FileHash -LiteralPath $pack -Algorithm SHA256).Hash.Substring(0,24)
$opts = @(
    '/nologo', '/optimize+', '/target:winexe', '/platform:x64', '/codepage:65001',
    "/win32manifest:$PSScriptRoot\app.manifest", "/out:$OutFile",
    "/resource:$pack,bundle.$versionKey", "/reference:$core", "/reference:$forms",
    '/reference:System.IO.Compression.dll', '/reference:System.IO.Compression.FileSystem.dll'
)
if (Test-Path -LiteralPath "$PSScriptRoot\icon.ico") { $opts += "/win32icon:$PSScriptRoot\icon.ico" }
& $compiler @opts "$PSScriptRoot\Program.cs"
if ($LASTEXITCODE -ne 0) { throw "Build failed ($LASTEXITCODE)" }
Write-Output "Built $OutFile ($versionKey)"
