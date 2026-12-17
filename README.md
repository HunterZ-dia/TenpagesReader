# 拾页浏览器阅读器

拾页是本地优先的浏览器电子书阅读器，支持 DRM-free EPUB 和 TXT。书籍、进度、书签和设置保存在当前浏览器站点的 IndexedDB 中，不会上传。清理站点数据或更换浏览器/站点地址会影响原书库。

## 本机运行

需要 Node.js 和 pnpm。

```powershell
pnpm install
pnpm dev
```

Vite 会输出本地地址（通常为 `http://localhost:5173`），在浏览器打开即可。要预览生产构建：

```powershell
pnpm build
pnpm preview
```

## 静态部署

将 `pnpm build` 生成的 `dist/` 目录部署到支持 HTTPS 的静态站点。不要配置接收或储存书籍文件的后端接口。浏览器通过 File API 获取用户明确选择的文件，数据留在该站点的 IndexedDB 中。

TXT 支持 UTF-8、UTF-16 BOM、GB18030；阅读进度在切换章节、离开阅读器时保存，并在页面隐藏/关闭事件中尽力补存。浏览器异常关闭时可能回退到最近一次成功保存的位置。
