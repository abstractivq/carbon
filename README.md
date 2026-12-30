<div align="center">

<img src="desktop/icon.png" width="82" alt="">

# carbon

An infinite canvas for notes, sketches and connected ideas.<br>
**Windows & Linux** · Works offline · No account required

[**Download for Windows**](https://github.com/abstractivq/carbon/releases/latest/download/carbon-windows-x64.exe)　·　[**Linux .deb**](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.deb)　·　[**Linux AppImage**](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.AppImage)

[По-русски](#установка)　·　[Release notes](https://github.com/abstractivq/carbon/releases)　·　[Report an issue](https://github.com/abstractivq/carbon/issues)

</div>

![A travel notebook in carbon with a route, an elevation sketch and a packing list](docs/canvas.png)

## Start with a blank board

Press **T** to write anywhere. Add a note with **N**, a checklist with **C**, or drop a file on the canvas. Drag with the right mouse button to draw an arrow.

Type `[[` to link another board. Press **G** to place linked boards as movable nodes and explore their connections. **Shift + 1** brings the whole board back into view.

## Install

The interface is in Russian. All three builds are for **x86-64** and include Electron.

| Platform | Get started |
| --- | --- |
| Windows | Run the [setup wizard](https://github.com/abstractivq/carbon/releases/latest/download/carbon-windows-x64.exe). The installer is unsigned. |
| Debian / Ubuntu | Open the [.deb package](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.deb) with your package manager. |
| Other Linux | Download the [AppImage](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.AppImage), allow execution in file properties and open it. FUSE may be required. |

Projects stay on your device. Each desktop installation has a local library and plugin catalog. Exchange boards via JSON and plugins via files. For a full transfer including attachments, use **Настройки → Резервные копии**. Installed plugins need to be transferred separately.

## Установка

[Windows](https://github.com/abstractivq/carbon/releases/latest/download/carbon-windows-x64.exe) · [Debian и Ubuntu](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.deb) · [Другие дистрибутивы Linux](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.AppImage)

На Windows запусти установщик. У него нет цифровой подписи. На Debian и Ubuntu открой пакет через менеджер приложений. Для AppImage разреши запуск в свойствах файла.

Доски хранятся на устройстве. Чтобы перенести проекты из браузера вместе с вложениями, открой **Настройки → Резервные копии**, экспортируй данные и импортируй их в приложении. Плагины перенеси отдельно.

[Руководство и горячие клавиши](docs/guide.ru.md) · [Сообщить об ошибке](https://github.com/abstractivq/carbon/issues)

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
