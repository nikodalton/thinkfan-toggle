import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as QuickSettings from 'resource:///org/gnome/shell/ui/quickSettings.js';

const FAN = '/proc/acpi/ibm/fan';
const LEVELS = [
    ['auto', 'Auto'],
    ['0', 'Off'],
    ['7', 'Full speed'],
];

const FanToggle = GObject.registerClass(
class FanToggle extends QuickSettings.QuickMenuToggle {
    _init() {
        super._init({title: 'Fan', iconName: 'weather-windy-symbolic', toggleMode: false});
        this.menu.setHeader('weather-windy-symbolic', 'Fan control');
        this._items = new Map();
        for (const [lvl, label] of LEVELS) {
            const item = new PopupMenu.PopupMenuItem(label);
            item.connect('activate', () => this._set(lvl));
            this.menu.addMenuItem(item);
            this._items.set(lvl, item);
        }
        // clicking the tile itself toggles Auto <-> Off
        this.connect('clicked', () => this._set(this._current === 'auto' ? '0' : 'auto'));
        this._refresh();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 5, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _set(level) {
        try {
            Gio.Subprocess.new(
                ['sudo', '-n', '/usr/local/bin/thinkfan-set', level],
                Gio.SubprocessFlags.NONE);
        } catch (e) {
            logError(e);
        }
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 600, () => {
            this._refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    _refresh() {
        let level = 'auto';
        try {
            const [, bytes] = GLib.file_get_contents(FAN);
            const m = new TextDecoder().decode(bytes).match(/^level:\s+(\S+)/m);
            if (m) level = m[1];
        } catch (e) { /* ignore */ }
        this._current = level;
        this.checked = level !== 'auto';
        this.subtitle = LEVELS.find(([l]) => l === level)?.[1] ?? level;
        for (const [l, item] of this._items)
            item.setOrnament(l === level ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
    }

    destroy() {
        if (this._timer) {
            GLib.source_remove(this._timer);
            this._timer = null;
        }
        super.destroy();
    }
});

const FanIndicator = GObject.registerClass(
class FanIndicator extends QuickSettings.SystemIndicator {
    _init() {
        super._init();
        this.quickSettingsItems.push(new FanToggle());
    }
    destroy() {
        this.quickSettingsItems.forEach(i => i.destroy());
        super.destroy();
    }
});

export default class ThinkFanExtension extends Extension {
    enable() {
        this._indicator = new FanIndicator();
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    }
    disable() {
        this._indicator.destroy();
        this._indicator = null;
    }
}
