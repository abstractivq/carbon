set -eu
runtime=$(command -v electron43 || command -v electron) || { echo 'Установи Electron 43'; exit 1; }
target="$HOME/.local/opt/carbon"
apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p "$target" "$apps" "$HOME/.local/bin"
cp -R dist/. "$target/"
cat > "$HOME/.local/bin/carbon" <<END
#!/bin/sh
exec "$runtime" --class=carbon "$target/main.cjs"
END
chmod +x "$HOME/.local/bin/carbon"
cat > "$apps/carbon.desktop" <<END
[Desktop Entry]
Type=Application
Name=carbon
Comment=Бесконечный холст для заметок
Exec="$HOME/.local/bin/carbon"
Icon=accessories-text-editor
StartupWMClass=carbon
Categories=Office;
END
