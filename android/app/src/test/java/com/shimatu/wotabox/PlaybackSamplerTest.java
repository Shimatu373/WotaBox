package com.shimatu.wotabox;

import static org.junit.Assert.*;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import org.junit.Test;

public class PlaybackSamplerTest {
    private static short[] stereo(int left, int right) {
        short[] frame = new short[PlaybackSampler.INPUT_SHORTS];
        for (int i = 0; i < frame.length; i += 2) {
            frame[i] = (short) left;
            frame[i + 1] = (short) right;
        }
        return frame;
    }

    private static void assertPcm(int expected, byte[] bytes) {
        assertEquals(12000 * 2 / PlaybackSampler.PACKETS_PER_SECOND, bytes.length);
        ByteBuffer data = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
        while (data.hasRemaining()) assertEquals(expected, data.getShort());
    }

    @Test public void trimsOnlyInitialSilence() {
        PlaybackSampler stream = new PlaybackSampler();
        assertNull(stream.convert(stereo(0, 0)));
        assertNull(stream.convert(stereo(1, -1)));
        assertPcm(5000, stream.convert(stereo(4000, 6000)));
        assertPcm(0, stream.convert(stereo(0, 0)));
    }

    @Test public void preservesAntiPhaseAndFullScalePcm() {
        PlaybackSampler stream = new PlaybackSampler();
        assertPcm(23456, stream.convert(stereo(23456, -23456)));
        assertPcm(-32768, stream.convert(stereo(-32768, -32768)));
        assertPcm(32767, stream.convert(stereo(32767, 32767)));
        assertPcm(-4096, stream.convert(stereo(0, -8192)));  // Equal channel weights even if one is silent.
    }

    @Test public void averagesFourStereoFramesPerOutputSample() {
        short[] frame = stereo(0, 0);
        for (int i = 0; i < frame.length; i += 8) frame[i] = 16000;
        assertPcm(2000, new PlaybackSampler().convert(frame));
    }
}
