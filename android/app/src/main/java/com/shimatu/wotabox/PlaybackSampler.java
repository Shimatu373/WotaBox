package com.shimatu.wotabox;

/** One eighth of a second per packet. The tempo worker expects 12 kHz mono. */
final class PlaybackSampler {
    static final int RATE = 48000;
    static final int PACKETS_PER_SECOND = 8;
    static final int INPUT_SHORTS = RATE * 2 / PACKETS_PER_SECOND;
    static final int MAX_PACKETS = 20 * PACKETS_PER_SECOND;
    static final int WAIT_PACKETS = 7 * PACKETS_PER_SECOND;

    private boolean started;

    /** Trim only leading silence. Preserve rests and guard against anti-phase stereo. */
    byte[] convert(short[] samples) {
        long left = 0, right = 0, cross = 0;
        for (int i = 0; i < samples.length; i += 2) {
            int l = samples[i], r = samples[i + 1];
            left += l * l;
            right += r * r;
            cross += l * r;
        }
        if (!started && Math.max(left, right) < 16L * samples.length / 2) return null;
        started = true;
        boolean mix = cross >= -0.7 * Math.sqrt((double) left * right);
        int channel = left >= right ? 0 : 1;
        byte[] pcm = new byte[samples.length / 4];
        int pos = 0;
        for (int i = 0; i < samples.length; i += 8) {
            int sum = 0;
            for (int j = i; j < i + 8; j += 2) {
                sum += mix ? samples[j] + samples[j + 1] : samples[j + channel] * 2;
            }
            int value = sum / 8;
            pcm[pos++] = (byte) value;
            pcm[pos++] = (byte) (value >> 8);
        }
        return pcm;
    }
}
