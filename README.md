# 拾页桌面阅读器

Windows 本地电子书阅读器，支持 DRM-free EPUB 和 TXT。书籍、阅读进度、书签和设置保存在本机，不依赖网络服务。

## 开发

需要 Node.js、pnpm、Rust stable MSVC 工具链、Visual Studio C++ Build Tools/Windows SDK，以及 WebView2 Runtime。

```powershell
pnpm install
pnpm tauri dev
```

## 检查与打包

```powershell
pnpm test
pnpm test:smoke
pnpm build
pnpm tauri build
```

Windows 打包目标为 NSIS，安装程序输出到 `src-tauri/target/release/bundle/nsis/`。

TXT 自动识别 UTF-8、UTF-16 BOM 和 GB18030；章节通过常见中文章节标题识别。进度在切换章节、离开阅读器或正常关闭应用时保存。异常退出时可能回退到最近一次保存的位置。

EPUB 由 foliate-js 在应用内渲染。应用 CSP 禁止书籍脚本执行；DRM 加密书籍不支持。
