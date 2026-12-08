# 中越互译

面向 macOS 和 Windows 的中文、越南语桌面翻译工具。使用 Tauri + React 构建，并通过 OpenAI Responses API 翻译。

## 本地运行

需要 Node.js 20+、Rust（安装 Tauri 的平台前置依赖）。

```bash
npm install
npm run tauri dev
```

首次翻译时，在“设置”中填入自己的 OpenAI API Key。密钥只保存于当前电脑的应用数据目录，不会写入 Git 仓库。

## 打包

```bash
npm run tauri build
```

## 发布到 GitHub

推送标签即可触发 GitHub Actions，为 macOS Apple Silicon 和 Windows 构建安装包并创建草稿 Release：

```bash
git tag v0.1.0
git push origin v0.1.0
```

> macOS 应用未使用 Apple 开发者证书签名；首次打开可能需要在系统安全设置中确认。Windows 构建同样需要代码签名证书才能避免 SmartScreen 警告。
