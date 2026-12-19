/**
 * StatusAreaHorizontalSpacing extension
 *
 * Modifies "-natural-hpadding" (and "-minimum-hpadding" when < 6px) of
 * panel-buttons in Main.panel._rightBox so status area icons sit closer
 * together, with optional CSS normalization for standalone status icons
 * and flat screen sharing / recording indicators.
 *
 * Original author: 2012 mathematical.coffee@gmail.com
 */

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const FLAT_PILLS_CLASS = 'sahs-flat-pills';
const NORMALIZE_ICONS_CLASS = 'sahs-normalize-icons';

export default class StatusAreaHorizontalSpacingExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._trackedActors = new Map();
        this._childAddedId = null;
        this._childRemovedId = null;
        this._hpaddingChangedId = null;
        this._flatPillsChangedId = null;
        this._normalizeIconsChangedId = null;
        this._padding = null;
        this._styleLine = null;

        this._updatePaddingStyleLine();
        this._syncRightBoxClasses();
        this._trackExistingActors();

        const rightBox = Main.panel._rightBox;
        this._childAddedId = rightBox.connect('child-added', (_container, actor) => {
            this._applyStyleToActor(actor);
        });
        this._childRemovedId = rightBox.connect('child-removed', (_container, actor) => {
            this._restoreActor(actor);
        });

        this._hpaddingChangedId = this._settings.connect('changed::hpadding', () => {
            this._updatePadding();
        });
        this._flatPillsChangedId = this._settings.connect('changed::flat-privacy-pills', () => {
            this._syncRightBoxClasses();
        });
        this._normalizeIconsChangedId = this._settings.connect('changed::normalize-icon-padding', () => {
            this._syncRightBoxClasses();
        });
    }

    disable() {
        /*
         * This extension uses unlock-dialog session-mode so status area spacing
         * remains consistent on the lock screen and avoids re-layout glitches
         * when locking/unlocking.
         */
        const rightBox = Main.panel._rightBox;

        if (this._childAddedId) {
            rightBox.disconnect(this._childAddedId);
            this._childAddedId = null;
        }
        if (this._childRemovedId) {
            rightBox.disconnect(this._childRemovedId);
            this._childRemovedId = null;
        }
        if (this._hpaddingChangedId) {
            this._settings.disconnect(this._hpaddingChangedId);
            this._hpaddingChangedId = null;
        }
        if (this._flatPillsChangedId) {
            this._settings.disconnect(this._flatPillsChangedId);
            this._flatPillsChangedId = null;
        }
        if (this._normalizeIconsChangedId) {
            this._settings.disconnect(this._normalizeIconsChangedId);
            this._normalizeIconsChangedId = null;
        }

        rightBox.remove_style_class_name(FLAT_PILLS_CLASS);
        rightBox.remove_style_class_name(NORMALIZE_ICONS_CLASS);

        if (this._trackedActors) {
            for (const button of [...this._trackedActors.keys()])
                this._restoreActor(button);
            this._trackedActors.clear();
            this._trackedActors = null;
        }

        this._padding = null;
        this._styleLine = null;
        this._settings = null;
    }

    _resolvePanelButton(actor) {
        if (!actor)
            return null;
        if (actor.has_style_class_name?.('panel-button'))
            return actor;

        const firstChild = actor.get_children?.()[0];
        if (firstChild?.has_style_class_name?.('panel-button'))
            return firstChild;

        return null;
    }

    _shouldSkipActor(button) {
        return button.has_style_class_name('clock-display');
    }

    _updatePaddingStyleLine() {
        this._padding = this._settings.get_int('hpadding');
        this._styleLine = `-natural-hpadding: ${this._padding}px`;
        if (this._padding < 6)
            this._styleLine += `; -minimum-hpadding: ${this._padding}px`;
    }

    _updatePadding() {
        this._updatePaddingStyleLine();
        for (const [button, entry] of this._trackedActors)
            this._setButtonInlineStyle(button, entry);
    }

    _syncRightBoxClasses() {
        const rightBox = Main.panel._rightBox;
        if (this._settings.get_boolean('flat-privacy-pills'))
            rightBox.add_style_class_name(FLAT_PILLS_CLASS);
        else
            rightBox.remove_style_class_name(FLAT_PILLS_CLASS);

        if (this._settings.get_boolean('normalize-icon-padding'))
            rightBox.add_style_class_name(NORMALIZE_ICONS_CLASS);
        else
            rightBox.remove_style_class_name(NORMALIZE_ICONS_CLASS);
    }

    _trackExistingActors() {
        for (const child of Main.panel._rightBox.get_children())
            this._applyStyleToActor(child);
    }

    _setButtonInlineStyle(button, entry) {
        const baseStyle = entry.originalStyle ? `${entry.originalStyle}; ` : '';
        entry.updating = true;
        try {
            button.set_style(`${baseStyle}${this._styleLine};`);
        } finally {
            entry.updating = false;
        }
    }

    _applyStyleToActor(actor) {
        const button = this._resolvePanelButton(actor);
        if (!button || this._shouldSkipActor(button))
            return;

        let entry = this._trackedActors.get(button);
        if (!entry) {
            entry = {
                originalStyle: button.get_style(),
                updating: false,
                styleChangedId: 0,
                destroyId: 0,
            };

            entry.styleChangedId = button.connect('style-changed', () => {
                if (entry.updating)
                    return;

                const currStyle = button.get_style();
                if (!currStyle || !currStyle.includes(this._styleLine)) {
                    entry.originalStyle = currStyle;
                    this._setButtonInlineStyle(button, entry);
                }
            });

            entry.destroyId = button.connect('destroy', () => {
                this._trackedActors?.delete(button);
            });

            this._trackedActors.set(button, entry);
        }

        this._setButtonInlineStyle(button, entry);
    }

    _restoreActor(actor) {
        const button = this._resolvePanelButton(actor);
        if (!button)
            return;

        const entry = this._trackedActors?.get(button);
        if (!entry)
            return;

        this._trackedActors.delete(button);

        if (entry.styleChangedId)
            button.disconnect(entry.styleChangedId);
        if (entry.destroyId)
            button.disconnect(entry.destroyId);

        entry.updating = true;
        try {
            button.set_style(entry.originalStyle ?? null);
        } finally {
            entry.updating = false;
        }
    }
}
