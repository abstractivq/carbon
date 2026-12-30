<div align="center">

<img src="desktop/icon.png" width="82" alt="">

# carbon · Demo

An infinite canvas for notes, sketches and connected ideas.<br>
**Windows & Linux** · Works offline · No account required

[**Download for Windows**](https://github.com/abstractivq/carbon/releases/latest/download/carbon-windows-x64.exe)　·　[**Linux .deb**](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.deb)　·　[**Linux AppImage**](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.AppImage)

[Russian README](README.ru.md)　·　[Release notes](https://github.com/abstractivq/carbon/releases)　·　[Report an issue](https://github.com/abstractivq/carbon/issues)

</div>

> [!NOTE]
> **This is a demo release.** The shared online board library and plugin marketplace are not yet available. You can share boards and plugins as files. Board JSON files do not include attachments.

![Typeface design board with a graph, a creative brief and a checklist](docs/canvas.png)

**[▶ Watch the demo · MP4](https://raw.githubusercontent.com/abstractivq/carbon/main/docs/carbon.mp4)**

<details>
<summary>Play the demo here</summary>

![Watch the demo · MP4](docs/demo.gif)

</details>

## Start with a blank board

Press **T** to write anywhere. Add a note with **N**, a checklist with **C**, or drop a file on the canvas. Drag with the right mouse button to draw an arrow.

Arrows follow cards as you move them. In **Settings → Canvas and controls**, toggle **Snap lines to graph nodes** and **Snap lines to other objects** independently.

Type `[[` to link another board. Press **G** to place linked boards as movable nodes and explore their connections. **Shift + 1** brings the whole board back into view.

## Install

English is the default. Switch to Russian in **Settings → Appearance → Language**. All three builds are for **x86-64** and include Electron.

| Platform | Get started |
| --- | --- |
| Windows | Run the [setup wizard](https://github.com/abstractivq/carbon/releases/latest/download/carbon-windows-x64.exe). The installer is unsigned. |
| Debian / Ubuntu | Open the [.deb package](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.deb) with your package manager. |
| Other Linux | Download the [AppImage](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.AppImage), allow execution in file properties and open it. FUSE may be required. |

Projects stay on your device. Each desktop installation has a local library and plugin catalog. Exchange boards via JSON and plugins via files. For a full transfer including attachments, use **Settings → Backups**. Installed plugins need to be transferred separately.

## Build from source

Use Node.js 24 or 26. Run `npm ci`, then `npm run dev` for the browser version or `npm run desktop:build` for the desktop bundle.

To package a release on Linux with Wine, copy `desktop/package.json` into the freshly built `dist/` directory and run:

```sh
npx electron-builder@26.18.0 --projectDir dist --linux --win --x64 --publish never
```

The installers appear in `release/`. Close carbon before running the packaged Linux smoke test.

```sh
CARBON_PACKAGED=1 ELECTRON="$PWD/release/linux-unpacked/carbon" node desktop/test.mjs
```
