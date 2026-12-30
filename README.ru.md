<div align="center">

<img src="desktop/icon.png" width="82" alt="">

# carbon · Демоверсия

Бесконечный холст для заметок, рисунков и связанных идей.<br>
**Windows и Linux** · Работает без интернета · Регистрация не нужна

[Скачать для Windows](https://github.com/abstractivq/carbon/releases/latest/download/carbon-windows-x64.exe)　·　[Linux .deb](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.deb)　·　[Linux AppImage](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.AppImage)

[English README](README.md)　·　[Все версии](https://github.com/abstractivq/carbon/releases)　·　[Сообщить об ошибке](https://github.com/abstractivq/carbon/issues)

</div>

> [!NOTE]
> **Это демоверсия.** Общая онлайн-библиотека досок и маркет плагинов пока недоступны. Досками и плагинами можно обмениваться через файлы. Вложения в JSON доски не входят.

![Граф проекта шрифта, заметка и чеклист в carbon](docs/canvas.ru.png)

**[▶ Смотреть демо на английском · MP4](https://raw.githubusercontent.com/abstractivq/carbon/main/docs/carbon.mp4)**

<details>
<summary>Развернуть демо прямо здесь</summary>

![Смотреть демо на английском · MP4](docs/demo.gif)

</details>

## Как включить русский язык

Открой **Settings → Appearance → Language** и выбери **Русский**. Интерфейс обновится, выбор сохранится после перезапуска. Названия досок и текст заметок останутся без изменений.

## Первые шаги

Нажми **T**, чтобы писать на холсте, **N** для заметки или **C** для чеклиста. Перетащи файл на доску. Чтобы нарисовать стрелку, зажми правую кнопку мыши и тяни.

В **Настройки → Холст и управление** можно отдельно включить привязку стрелок к узлам графа и другим объектам. Стрелки следуют за карточками при перемещении.

Введи `[[`, чтобы вставить ссылку на другую доску. Нажми **G**, чтобы добавить доски как узлы графа. **Shift + 1** покажет всё содержимое холста.

## Установка

Все три сборки предназначены для x86-64 и включают Electron.

[Windows](https://github.com/abstractivq/carbon/releases/latest/download/carbon-windows-x64.exe) · [Debian и Ubuntu](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.deb) · [Другие дистрибутивы Linux](https://github.com/abstractivq/carbon/releases/latest/download/carbon-linux-x64.AppImage)

На Windows запусти установщик. У него нет цифровой подписи. На Debian и Ubuntu открой пакет через менеджер приложений. Для AppImage разреши запуск в свойствах файла.

Доски, библиотека и каталог плагинов хранятся на устройстве. Для обмена используй файлы досок и плагинов. Чтобы перенести проекты из браузера вместе с вложениями, открой **Настройки → Резервные копии**, экспортируй данные и импортируй их в приложении. Плагины перенеси отдельно.

[Руководство и горячие клавиши](docs/guide.ru.md) · [Сообщить об ошибке](https://github.com/abstractivq/carbon/issues)

## Сборка из исходников

Понадобится Node.js 24 или 26. Выполни `npm ci`, затем `npm run dev` для браузера или `npm run desktop:build` для настольной версии.

[Сборка установщиков и проверка приложения](README.md#build-from-source)
