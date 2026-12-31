package com.shimatu.wotabox;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(WotaSnap.class);
        registerPlugin(WotaPlayback.class);
        registerPlugin(WotaVideo.class);
        super.onCreate(state);
    }
}
