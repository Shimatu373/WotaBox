package com.shimatu.wotabox;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.Process;
import android.os.ResultReceiver;

import androidx.annotation.RequiresApi;

/** Audio-only projection. Never opens a microphone, virtual display or output file. */
@RequiresApi(29)
public final class PlaybackCaptureService extends Service {
    static final int BLOCK = 1, FINISHED = 2, ERROR = 3;
    private static final String CHANNEL = "bpm_playback";
    private static final String CANCEL = "com.shimatu.wotabox.STOP_BPM";
    private final Handler main = new Handler(Looper.getMainLooper());
    private ResultReceiver receiver;
    private MediaProjection projection;
    private volatile boolean closed;
    private final Runnable timeout = () -> close("内音采集超时，请重试");
    private final MediaProjection.Callback revoked = new MediaProjection.Callback() {
        @Override public void onStop() {
            close("系统已停止共享，可重新授权后再测");
        }
    };

    @Override public IBinder onBind(Intent intent) {
        return null;
    }

    private Notification notification() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(
            CHANNEL, "BPM 内音测试", NotificationManager.IMPORTANCE_LOW));
        int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent stop = PendingIntent.getService(this, 0,
            new Intent(this, PlaybackCaptureService.class).setAction(CANCEL), flags);
        PendingIntent open = PendingIntent.getActivity(this, 0,
            new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), flags);
        Notification.Builder builder = new Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_playback_capture)
            .setContentTitle("WotaBox 正在测试 BPM")
            .setContentText("正在听取手机内音，采样完成后自动停止")
            .setContentIntent(open)
            .setOngoing(true);
        if (android.os.Build.VERSION.SDK_INT >= 31) {
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        }
        return builder.addAction(new Notification.Action.Builder(null, "停止测试", stop).build())
            .build();
    }

    @SuppressWarnings("deprecation")
    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || CANCEL.equals(intent.getAction())) {
            close("已停止内音测试");
            return START_NOT_STICKY;
        }
        ResultReceiver client = intent.getParcelableExtra("receiver");
        Intent consent = intent.getParcelableExtra("consent");
        if (receiver != null || closed) {
            if (client != null) reportError(client, "请稍后重新测试");
            if (closed) stopSelf();
            return START_NOT_STICKY;
        }
        receiver = client;
        try {
            startForeground(17, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
            if (receiver == null || consent == null) throw new IllegalStateException();
            projection = getSystemService(MediaProjectionManager.class)
                .getMediaProjection(Activity.RESULT_OK, consent);
            if (projection == null) throw new IllegalStateException();
            projection.registerCallback(revoked, main);
            AudioPlaybackCaptureConfiguration config =
                new AudioPlaybackCaptureConfiguration.Builder(projection)
                    .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                    .addMatchingUsage(AudioAttributes.USAGE_GAME)
                    .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                    .excludeUid(Process.myUid())
                    .build();
            main.postDelayed(timeout, 30000);
            receiver.send(BLOCK, new Bundle());
            new Thread(() -> record(config), "WotaBox-BPM").start();
        } catch (RuntimeException e) {
            close("内音共享未启动，请重新授权或改用文件测试");
        }
        return START_NOT_STICKY;
    }

    // RECORD_AUDIO is checked by WotaPlayback before every projection request.
    @SuppressLint("MissingPermission")
    private void record(AudioPlaybackCaptureConfiguration config) {
        AudioRecord audio = null;
        try {
            int channel = AudioFormat.CHANNEL_IN_STEREO;
            int format = AudioFormat.ENCODING_PCM_16BIT;
            int minBytes = AudioRecord.getMinBufferSize(PlaybackSampler.RATE, channel, format);
            if (minBytes <= 0) throw new IllegalStateException();
            audio = new AudioRecord.Builder()
                .setAudioFormat(new AudioFormat.Builder().setSampleRate(PlaybackSampler.RATE)
                    .setChannelMask(channel).setEncoding(format).build())
                .setBufferSizeInBytes(Math.max(minBytes * 2, PlaybackSampler.INPUT_SHORTS * 4))
                .setAudioPlaybackCaptureConfig(config)
                .build();
            if (closed) return;
            audio.startRecording();
            if (audio.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) {
                throw new IllegalStateException();
            }

            PlaybackSampler sampler = new PlaybackSampler();
            short[] block = new short[PlaybackSampler.INPUT_SHORTS];
            int packets = 0, waiting = 0, offset = 0;
            while (!closed && packets < PlaybackSampler.MAX_PACKETS) {
                int n = audio.read(block, offset, block.length - offset, AudioRecord.READ_NON_BLOCKING);
                if (n < 0) throw new IllegalStateException();
                if (n == 0) {
                    android.os.SystemClock.sleep(12);
                    continue;
                }
                offset += n;
                if (offset != block.length) continue;
                offset = 0;
                byte[] pcm = sampler.convert(block);
                if (pcm == null) {
                    if (++waiting >= PlaybackSampler.WAIT_PACKETS) {
                        main.post(() -> close("未检测到内音。请确认音乐正在播放，部分应用不允许内录。"));
                        return;
                    }
                    continue;
                }
                Bundle packet = new Bundle();
                packet.putByteArray("pcm", pcm);
                main.post(() -> { if (!closed) receiver.send(BLOCK, packet); });
                packets++;
            }
            main.post(() -> close(null));
        } catch (RuntimeException e) {
            main.post(() -> close("无法读取手机内音，请检查授权或改用文件测试"));
        } finally {
            if (audio != null) {
                try { audio.stop(); } catch (IllegalStateException ignored) {}
                audio.release();
            }
        }
    }

    private static void reportError(ResultReceiver client, String message) {
        Bundle data = new Bundle();
        data.putString("message", message);
        client.send(ERROR, data);
    }

    private void close(String error) {
        if (closed) return;
        closed = true;
        main.removeCallbacks(timeout);
        if (projection != null) {
            projection.unregisterCallback(revoked);
            projection.stop();
            projection = null;
        }
        if (receiver != null) {
            if (error == null) receiver.send(FINISHED, new Bundle());
            else reportError(receiver, error);
            receiver = null;
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override public void onDestroy() {
        close("内音采集已结束");
        super.onDestroy();
    }
}
