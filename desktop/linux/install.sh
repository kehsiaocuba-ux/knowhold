#!/bin/sh
# Installs Knowhold for this user only (no password needed): the program in ~/.local/bin, and its icon and menu
# entry in ~/.local/share, so it shows in the applications menu (also on a Chromebook's Linux).
# Run it from this folder:   ./install.sh          To remove Knowhold again:   ./install.sh --remove
set -e
here=$(cd "$(dirname "$0")" && pwd)
bin="$HOME/.local/bin"
apps="$HOME/.local/share/applications"
icons="$HOME/.local/share/icons/hicolor"

if [ "$1" = "--remove" ]; then
  rm -f "$bin/knowhold" "$apps/knowhold.desktop"
  for size in 16 24 32 48 64 128 256 512; do rm -f "$icons/${size}x${size}/apps/knowhold.png"; done
  echo "Knowhold was removed. (Your saved games stay in your web browser.)"
  exit 0
fi

mkdir -p "$bin" "$apps"
cp "$here/knowhold" "$bin/knowhold"
chmod 755 "$bin/knowhold"
for size in 16 24 32 48 64 128 256 512; do
  mkdir -p "$icons/${size}x${size}/apps"
  cp "$here/icons/knowhold-$size.png" "$icons/${size}x${size}/apps/knowhold.png"
done
sed "s|^Exec=knowhold|Exec=$bin/knowhold|" "$here/knowhold.desktop" > "$apps/knowhold.desktop"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$apps" >/dev/null 2>&1 || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -q "$icons" >/dev/null 2>&1 || true
echo "Knowhold is installed. Open it from your applications menu, or type: knowhold"
