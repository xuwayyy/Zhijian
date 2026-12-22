# 纸间 · Windows 论文阅读器

在正文里点一下浅绿色的引用，题目、作者、年份和出处就会显示在旁边。读完按 Esc 收起，继续读原来那一行。

**[下载 Windows x64 版](https://github.com/xuwayyy/Zhijian/releases/latest)** · [使用和备份说明](使用说明.txt)

![纸间阅读器，点击正文中的引用后，论文信息在旁边展开](docs/reader.png)

## 开始阅读

1. 在发布页的 Assets 中下载 `Zhijian-v1.0.1-win-x64.exe`，双击运行。适用于 Windows 10 / 11 x64，需要 Microsoft Edge WebView2 Runtime 和 .NET Framework 4.8。
2. 第一次打开时，在示例论文摘要中试试 `[1]` 和 `[1, 3]`。组合引用可用弹窗右上角的箭头切换，还可查看、复制对应的参考文献条目。
3. 把自己的 PDF 拖入窗口，或按 Ctrl+O 批量导入。文献库支持分组、搜索、星标、重命名、去重和删除。删除文献库副本会保留磁盘上的原始文件。

工具栏提供纯白、暖杏、青瓷、雾蓝和夜读五种背景。按 Ctrl+F 查找正文，按 F11 进入专注模式。重新打开文献时会恢复阅读位置。

## 数据与识别范围

PDF、分组和阅读记录保存在当前 Windows 用户的 `%LOCALAPPDATA%\Zhijian\Profile`，引用识别在本机运行。备份前请关闭程序，保留原始 PDF。

支持常见数字编号、组合与范围、部分上标和作者年份格式。扫描件须先做 OCR，加密 PDF 暂不支持。特殊排版可能导致漏识别或误配，正式引用前请核对原文。

## 构建

在 Windows x64 上完整解压源码，用 PowerShell 进入包含此文件的目录。需要 .NET Framework 4.8 和系统中的 64 位 C# 编译器。首次构建会从 NuGet 下载固定版本的 WebView2 SDK 并检查摘要。运行应用需要 Microsoft Edge WebView2 Runtime。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\native\build.ps1
```

产物在 `native\Zhijian.exe`。运行时无需 Node、Python 或网络服务。前端依赖、中文字体映射、示例 PDF 均在 app 文件夹。构建器收录整个 app 目录，请勿向其中添加个人论文。

## 主要文件

- `native/Program.cs` 负责 Windows 窗口、DPI、资源解压、单实例与 WebView2 本地域名。WebView2 资料目录固定为 `%LOCALAPPDATA%\Zhijian\Profile`。版本资源按包内容分开保存。在升级时请保留域名、Profile 和数据库名称。
- `app/app.js` 负责文献库、文件导入和分组。`storage.js` 将索引、文件、分组和选项分开写入 IndexedDB。
- `app/reader.js` 负责按需渲染、文字层、引用定位、弹窗、搜索及阅读位置。`pdf.js` 连接 PDF.js，解析 PDF 内部链接并读取首页信息。
- `app/citations.js` 负责分栏、分行、参考文献字段和正文引用的匹配。`analyze.worker.js` 在后台线程运行。匹配结果携带原始字符串的偏移量，阅读器据此对齐文字层。
- `app/demo.pdf` 是自制示例文献，不作为正式论文发表。示例列有原论文的参考文献。

## 测试

可用 Node.js 22 或更新版本运行引用单元测试，无需安装依赖。

```powershell
node --test .\tests\cite-unit.mjs
```

下列可选检查会构建一个隔离的桌面测试版本，默认在 native/harness 下写入独立的测试资料、截图和报告。首次运行用全新的测试资料，可以看到示例论文的三条引用题目和 9 个正文点击区域。再次运行时可选用新的测试目录。

```powershell
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $PWD ("native\harness\Test-" + [Guid]::NewGuid().ToString("N"))
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\native\smoke.ps1 -Delay 3200 -ScriptPath .\tests\desktop.js
Remove-Item Env:\WEBVIEW2_USER_DATA_FOLDER
```

## 依赖

PDF.js 5.7.284 和 Lucide 0.577.0 的发布文件或所用图标放在 `app/vendor` 中。对应授权文件随附在该目录及其子目录。Microsoft.Web.WebView2 SDK 1.0.3537.50 的授权及声明由构建脚本嵌入应用。
