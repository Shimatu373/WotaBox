package com.shimatu.wotabox;

import org.junit.Test;
import org.junit.Rule;
import org.junit.rules.TemporaryFolder;

import java.io.*;
import java.net.*;
import java.nio.file.Files;
import java.util.Arrays;
import static org.junit.Assert.*;

public class VideoSourceTest {
    @Rule public TemporaryFolder folder = new TemporaryFolder();
    private final VideoSource source = new VideoSource((n,total) -> {});

    @Test public void restrictsNetwork() throws Exception {
        for (String url : new String[]{"file:///a","http://example.org","https://example.org:124/",
                "https://host.local","https://localhost","https://a@b.c/"}) {
            assertThrows(VideoSource.Problem.class, () -> VideoSource.checked(url));
        }
        for (String addr : new String[]{"127.0.0.1","192.168.10.0","10.1.2.3","172.20.1.1","169.254.0.1",
                "100.64.0.1","0.0.0.0","::1","fc00::1","fe80::1"}) {
            assertFalse(VideoSource.publicAddress(InetAddress.getByName(addr)));
        }
        assertTrue(VideoSource.publicAddress(InetAddress.getByName("8.8.8.8")));
        assertThrows(VideoSource.Problem.class, () -> source.get(URI.create("https://127.0.0.1/"),
            false,(url,mime,len,stream) -> null));
    }

    @Test public void platformParts() throws Exception {
        URI link = VideoSource.checked("https://www.bilibili.com/video/BV1abcdefghJ/?t=12&p=3");
        assertEquals("bvid=BV1abcdefghJ", VideoSource.biliId(link));
        assertEquals(3, VideoSource.part(link));
        assertEquals("aid=42", VideoSource.biliId(URI.create("https://m.bilibili.com/video/av42")));
        assertNull(VideoSource.biliId(URI.create("https://bilibili.com.example.org/video/av42")));
    }

    @Test public void mediaHints() throws Exception {
        URI page = URI.create("https://media.example.org/v/1");
        assertEquals("https://media.example.org/video.mp4?x=3&y=4",VideoSource.media(page,
                "<META content='/video.mp4?x=3&amp;y=4' property='og:video:secure_url'>").toString());
        assertEquals("https://cdn.example.org/demo.webm", VideoSource.media(page,
                "<video><source src='test.m3u8'><source src='//cdn.example.org/demo.webm'></video>").toString());
        assertEquals("https://media.example.org/v/f.mp4",VideoSource.media(page,"<video src='f.mp4'>").toString());
        assertThrows(VideoSource.Problem.class, () -> VideoSource.media(page,"<video src='file:///test.mp4'>"));
        assertThrows(VideoSource.Problem.class, () -> VideoSource.media(page,"<meta property='og:image' content='a.jpg'>"));
    }

    @Test public void validatesBeforeUse() throws Exception {
        File file = folder.newFile();
        byte[] mp4 = new byte[100000];
        System.arraycopy(new byte[]{'f','t','y','p'},0,mp4,4,4);
        assertEquals("mp4",source.copy(new ByteArrayInputStream(mp4),mp4.length,file));
        assertArrayEquals(mp4, Files.readAllBytes(file.toPath()));
        byte[] webm = {0x1a,0x45,(byte)0xdf,(byte)0xa3,0};
        assertEquals("webm",source.copy(new ByteArrayInputStream(webm),-1,file));
        assertThrows(VideoSource.Problem.class, () -> source.copy(new ByteArrayInputStream(webm),9,file));
        assertThrows(VideoSource.Problem.class, () -> source.copy(new ByteArrayInputStream(mp4),VideoSource.LIMIT+1,file));
        assertThrows(VideoSource.Problem.class, () -> source.copy(new ByteArrayInputStream(new byte[64]),-1,file));
        source.cancel();
        assertThrows(VideoSource.Problem.class, () -> source.copy(new ByteArrayInputStream(mp4),-1,file));
    }

    @Test public void stopsLargePage() throws Exception {
        byte[] page = new byte[1300000];
        Arrays.fill(page,(byte)'a');
        assertEquals(1048576, source.text(new ByteArrayInputStream(page)).length());
    }
}
