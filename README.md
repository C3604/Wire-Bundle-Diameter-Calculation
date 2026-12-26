# 线束直径计算工具 · Wire Bundle Diameter Calculator

用于估算线束外径的 Edge／Chrome 扩展，支持简体中文和英文。

An Edge and Chrome extension for estimating wire bundle diameters, available in Simplified Chinese and English.

**当前版本 / Version:** `1.0.4.17`（以 `manifest.json` 为准 / source of truth is `manifest.json`）· Manifest V3 · 仅依赖 `storage` 权限

![界面截图 / Screenshot](docs/screenshots/screenshot-1280x800.png)

## 功能 / Features

- **标准导线**：按德标、美标、日标选择系列与线规，自动带出外径；支持保存自定义导线。
- **高速导线**：内置高速线型号库，选型号后自动填入类型与标称外径。
- **自定义线径**：直接输入任意外径与数量。
- **截面模拟**：按覆盖物厚度与制造公差模拟排布，输出截面图、最小／最大／平均线径与趋势曲线。
- **结果导出**：复制结果或下载为 PNG。
- **历史记录**：可选保存计算记录，支持导出 CSV 与清空。
- **配置与备份**：调整模拟参数、恢复默认、导入导出 JSON。
- **双语界面**：简体中文／英文一键切换，帮助文档内置搜索。

- **Standard wires**: pick series and gauge for German, US or Japanese standards, with OD filled in automatically. Custom wires can be saved.
- **High-speed wires**: a built-in model library fills in type and nominal OD once a model is selected.
- **Custom diameters**: enter any OD and quantity directly.
- **Cross-section simulation**: simulates the packing with covering thickness and tolerance, then reports the cross-section view, min/max/average diameters and a trend chart.
- **Export**: copy the result or download it as a PNG.
- **History**: optionally save calculations, export a CSV or clear the list.
- **Settings and backup**: adjust simulation parameters, restore defaults, import and export JSON.
- **Bilingual UI**: switch between Simplified Chinese and English, with a searchable built-in help page.

## 安装 / Install

1. 从 [Releases](https://github.com/C3604/Wire-Bundle-Diameter-Calculation/releases) 下载发布 ZIP，或在本地运行 `build.bat` 生成。
2. 解压后在 Edge 或 Chrome 打开扩展管理页，开启「开发者模式」。
3. 选择「加载已解压的扩展程序」，选中包含 `manifest.json` 的目录。
4. 点击工具栏中的扩展图标打开应用。

1. Download a release ZIP from [Releases](https://github.com/C3604/Wire-Bundle-Diameter-Calculation/releases), or generate one locally with `build.bat`.
2. Extract it, then open the Extensions page in Edge or Chrome and enable Developer Mode.
3. Choose Load unpacked and select the folder containing `manifest.json`.
4. Click the toolbar icon to open the app.

## 使用 / Usage

在计算页添加标准导线、高速导线或自定义线径，填写覆盖物厚度和制造公差，再计算截面与直径。结果可复制或下载为 PNG。配置页支持保存自定义导线、修改模拟参数、恢复默认以及导入导出 JSON。勾选保存历史后，可在历史页查看记录、导出 CSV 或清空历史。详细说明见扩展侧栏的帮助页面。

Add standard wires, high-speed wires or custom diameters, set covering and tolerance, then calculate the diameter and cross-section. Copy the result image or download a PNG. In Settings, save custom wires, adjust simulation parameters, restore defaults or import and export JSON. Enable Save History to review calculations, export a CSV or clear history. Open Help in the extension sidebar for instructions.

## 目录结构 / Project structure

```text
manifest.json              扩展入口与权限配置
popup.html                 主界面入口
src/
  background/              Service Worker（创建并聚焦主窗口）
  pages/                   计算 / 历史 / 配置 / 帮助页面
  logic/                   模拟引擎、参数规格与导线管理
  components/              图表、截面渲染与提示组件
  services/                存储访问层
  storage/Database/        导线目录（WireCatalog.json、highSpeedWireCatalog.js）
  i18n/                    多语言运行时
  styles/                  主题变量与样式
  utils/                   通用工具函数
  vendor/                  第三方库（Chart.js、html2canvas）
_locales/                  中英文案（messages.json、help.json）
icons/                     扩展图标与界面图标
docs/screenshots/          商店素材与界面截图
build.bat / build-core.ps1 Windows 打包脚本
```

## 本地开发与调试 / Development

无需构建工具或打包流程，直接加载源码调试：

1. 打开 `edge://extensions/` 或 `chrome://extensions/`，启用开发者模式。
2. 选择「加载已解压的扩展程序」，指向仓库根目录（包含 `manifest.json`）。
3. 修改代码后，在扩展管理页点击「刷新」重新加载。

修改文案时请同步 `_locales/zh_CN` 与 `_locales/en` 中的对应键，避免缺失。第三方库通过 `popup.html` 以 UMD 方式注入，页面脚本使用 ES6 模块。

No build step or bundler is required — load the source directly:

1. Open `edge://extensions/` or `chrome://extensions/` and enable Developer Mode.
2. Choose Load unpacked and point it at the repository root (the folder containing `manifest.json`).
3. After editing, click Reload on the Extensions page.

When changing UI text, update the matching keys in both `_locales/zh_CN` and `_locales/en`. Third-party libraries are injected as UMD builds from `popup.html`, while page scripts use ES6 modules.

## Windows 打包 / Build the release ZIP

```powershell
.\build.bat
.\build.bat --output C:\dist --clean
```

默认读取 `manifest.json` 版本并输出至 `release/`。可用 `--version` 覆盖包内版本，`--clean` 仅替换同名发布包。打包范围为扩展运行文件及更新日志。

The version defaults to `manifest.json` and the output directory to `release/`. Use `--version` to override the package version and `--clean` to replace an existing ZIP of the same name. The archive contains the runtime files and release notes.

## 数据与隐私 / Data & Privacy

扩展不发送任何网络请求：导线目录随包内置，用户配置、自定义导线与历史记录仅保存在浏览器本地（`localStorage` / `chrome.storage.local`）。除 `storage` 外不申请任何权限，卸载扩展即清除全部数据。

The extension makes no network requests. The wire catalog ships with the package, and settings, custom wires and history stay in local browser storage (`localStorage` / `chrome.storage.local`). No permission other than `storage` is requested, and uninstalling the extension removes all data.

## 版本与更新日志 / Version & Changelog

版本号采用 `a.b.c.d` 格式，当前版本以 `manifest.json` 的 `version` 字段为准。用户可感知的变更记录在 [CHANGELOG.md](CHANGELOG.md)（机器可读副本为 [`Change log.json`](Change%20log.json)）。

Versions follow the `a.b.c.d` format and the current version is defined by `version` in `manifest.json`. User-facing changes are tracked in [CHANGELOG.md](CHANGELOG.md) (a machine-readable copy lives in [`Change log.json`](Change%20log.json)).

## 许可证 / License

本项目基于 [MIT License](LICENSE) 开源。

Released under the [MIT License](LICENSE).
