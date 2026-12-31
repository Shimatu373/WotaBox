package com.shimatu.wotabox;

import android.view.HapticFeedbackConstants;
import android.view.View;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** One haptic tick per timeline snap. Respect the user's system settings. */
@CapacitorPlugin(name = "WotaSnap")
public class WotaSnap extends Plugin {
    @PluginMethod
    public void tick(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            View view = getBridge().getWebView();
            if (view == null || !view.hasWindowFocus()) return;
            if (!view.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)) {
                view.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
            }
        });
        call.resolve();
    }
}
