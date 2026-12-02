#!/bin/sh
set -e

DIR="$(cd "$(dirname "$0")" && pwd)"
EXT_UUID="thinkfan-toggle@local"
EXT_DIR="$HOME/.local/share/gnome-shell/extensions/$EXT_UUID"

if [ "$(id -u)" = 0 ]; then
    echo "Run this as your normal user, not root (it uses sudo where needed)." >&2
    exit 1
fi

echo "==> Enabling fan control in thinkpad_acpi"
sudo install -m 644 "$DIR/system/thinkpad_acpi.conf" /etc/modprobe.d/thinkpad_acpi.conf
sudo modprobe -r thinkpad_acpi && sudo modprobe thinkpad_acpi

echo "==> Installing helper script"
sudo install -m 755 -o root -g root "$DIR/system/thinkfan-set" /usr/local/bin/thinkfan-set

echo "==> Installing sudoers rule for $USER"
TMP="$(mktemp)"
sed "s/__USER__/$USER/" "$DIR/system/thinkfan-set.sudoers" > "$TMP"
# validate before installing, a broken sudoers file can lock you out of sudo
sudo visudo -cf "$TMP"
sudo install -m 440 -o root -g root "$TMP" /etc/sudoers.d/thinkfan-set
rm -f "$TMP"

echo "==> Installing GNOME extension"
mkdir -p "$EXT_DIR"
cp "$DIR/extension/extension.js" "$DIR/extension/metadata.json" "$EXT_DIR/"

echo "==> Enabling extension"
gnome-extensions enable "$EXT_UUID" || true

echo
echo "Done. Log out and back in (Wayland) so GNOME Shell picks up the new extension."
