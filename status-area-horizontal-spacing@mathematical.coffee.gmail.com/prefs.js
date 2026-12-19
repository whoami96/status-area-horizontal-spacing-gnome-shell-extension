import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import { ExtensionPreferences, gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class Prefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window._settings = settings;

        const adjustment = new Gtk.Adjustment({
            lower: 0,
            upper: 12,
            step_increment: 1,
            page_increment: 1,
        });
        settings.bind('hpadding', adjustment, 'value', Gio.SettingsBindFlags.DEFAULT);

        const scale = new Gtk.Scale({
            digits: 0,
            adjustment,
            draw_value: true,
            value_pos: Gtk.PositionType.RIGHT,
            hexpand: true,
            halign: Gtk.Align.END,
            width_request: 220,
        });

        const paddingRow = new Adw.ActionRow({
            title: _('Horizontal Padding'),
            subtitle: _('Horizontal padding around status area buttons in pixels (GNOME default is 12)'),
        });
        paddingRow.add_suffix(scale);

        const normalizeRow = new Adw.SwitchRow({
            title: _('Normalize Standalone Icon Padding'),
            subtitle: _('Remove extra inner padding on standalone status icons so right-side icons align evenly'),
        });
        settings.bind('normalize-icon-padding', normalizeRow, 'active', Gio.SettingsBindFlags.DEFAULT);

        const flatPillsRow = new Adw.SwitchRow({
            title: _('Flat Screen Sharing and Recording Indicators'),
            subtitle: _('Render screen sharing and recording indicators as colored icons without a pill background'),
        });
        settings.bind('flat-privacy-pills', flatPillsRow, 'active', Gio.SettingsBindFlags.DEFAULT);

        const group = new Adw.PreferencesGroup({
            title: _('Status Area Appearance'),
        });
        group.add(paddingRow);
        group.add(normalizeRow);
        group.add(flatPillsRow);

        const page = new Adw.PreferencesPage();
        page.add(group);

        window.set_default_size(580, 360);
        window.add(page);
        window.set_focus(scale);
    }
}
