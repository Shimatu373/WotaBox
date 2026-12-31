package com.shimatu.wotabox;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ResultReceiver;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(name = "WotaPlayback", permissions = {
    @Permission(alias = "audio", strings = { Manifest.permission.RECORD_AUDIO })
})
public class WotaPlayback extends Plugin {
    // All session state and permission callbacks run on the main looper.
    private final Handler main = new Handler(Looper.getMainLooper());
    private PluginCall active;
    private boolean launched;
    private int packets;
    private final Runnable timeout = () -> end("内音采集超时，请重试");

    @PluginMethod
    public void support(PluginCall call) {
        JSObject info = new JSObject();
        info.put("available", Build.VERSION.SDK_INT >= 29);
        call.resolve(info);
    }

    @PluginMethod
    public void listen(PluginCall call) {
        main.post(() -> {
            if (Build.VERSION.SDK_INT < 29) {
                call.unavailable("手机内音需要 Android 10 或以上版本");
                return;
            }
            if (active != null) {
                call.reject("已有内音测试正在进行");
                return;
            }
            active = call;
            packets = 0;
            try {
                if (getPermissionState("audio") == PermissionState.GRANTED) {
                    audioPermission(call);
                } else {
                    requestPermissionForAlias("audio", call, "audioPermission");
                }
            } catch (RuntimeException e) {
                end("无法申请录音权限，请检查系统设置");
            }
        });
    }

    @PermissionCallback
    private void audioPermission(PluginCall call) {
        if (call == null || call != active) return;
        if (getPermissionState("audio") != PermissionState.GRANTED) {
            end("未获得录音权限。请在系统设置中允许录音，或改用文件测试。");
            return;
        }
        try {
            MediaProjectionManager manager = getContext().getSystemService(MediaProjectionManager.class);
            startActivityForResult(call, manager.createScreenCaptureIntent(), "projectionPermission");
        } catch (RuntimeException e) {
            end("系统无法启动音频共享，请改用文件测试");
        }
    }

    @ActivityCallback
    private void projectionPermission(PluginCall call, ActivityResult result) {
        if (call == null || call != active) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            end("已取消系统共享授权");
            return;
        }
        ResultReceiver receiver = new ResultReceiver(main) {
            @Override
            protected void onReceiveResult(int code, Bundle data) {
                if (call != active) return;
                if (code == PlaybackCaptureService.FINISHED) {
                    end(null);
                } else if (code == PlaybackCaptureService.ERROR) {
                    end(data.getString("message", "内音采集已中断"));
                } else {
                    JSObject event = new JSObject();
                    event.put("session", call.getString("session"));
                    byte[] pcm = data.getByteArray("pcm");
                    if (pcm != null) {
                        event.put("index", packets++);
                        event.put("pcm", Base64.encodeToString(pcm, Base64.NO_WRAP));
                    }
                    notifyListeners("audioBlock", event);
                }
            }
        };
        try {
            Intent service = new Intent(getContext(), PlaybackCaptureService.class)
                .putExtra("consent", result.getData()).putExtra("receiver", receiver);
            getContext().startForegroundService(service);
            launched = true;
            main.postDelayed(timeout, 33000);
        } catch (RuntimeException e) {
            end("无法启动内音采集，请回到 WotaBox 后重试");
        }
    }

    private void end(String error) {
        if (active == null) return;
        PluginCall call = active;
        active = null;
        main.removeCallbacks(timeout);
        if (launched) {
            launched = false;
            getContext().stopService(new Intent(getContext(), PlaybackCaptureService.class));
        }
        if (error != null) {
            call.reject(error);
        } else {
            JSObject result = new JSObject();
            result.put("packets", packets);
            call.resolve(result);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> {
            if (active != null && call.getString("session", "").equals(active.getString("session"))) {
                end(call.getBoolean("analyze", false) ? null : "已停止内音测试");
            }
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        main.post(() -> end("已退出内音测试"));
    }
}
