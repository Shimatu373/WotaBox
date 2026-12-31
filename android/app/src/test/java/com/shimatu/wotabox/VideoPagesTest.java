package com.shimatu.wotabox;

import java.net.URI;
import org.junit.Test;
import static org.junit.Assert.*;

/** Offline fixtures containing only invented post data and non-routable example hostnames. */
public class VideoPagesTest {
    private static final String CLIP="https://cdn.example.org/demo.mp4";
    private static VideoPages page(String hostPath,String data) throws Exception {
        return VideoPages.parse(URI.create("https://"+hostPath),data.replace("$CLIP",CLIP));
    }

    private static void accepts(String hostPath,String data) throws Exception {
        VideoPages parsed=page(hostPath,data);
        assertEquals(CLIP,parsed.urls().get(0).toString());
    }

    private static void rejects(String hostPath,String data) {
        assertThrows(VideoSource.Problem.class,()->page(hostPath,data));
    }

    @Test public void redirectsAndTargets() {
        assertEquals("https://www.iesdouyin.com/share/video/1234567/",
            VideoPages.entry(URI.create("https://www.douyin.com/video/1234567")).toASCIIString());
        assertEquals("https://www.youtube.com/watch?v=abcdefghijk",
            VideoPages.entry(URI.create("https://youtu.be/abcdefghijk?t=42")).toASCIIString());
        assertEquals("https://player.vimeo.com/video/123456/config",
            VideoPages.entry(URI.create("https://vimeo.com/123456")).toASCIIString());
        assertEquals("https://m.weibo.cn/statuses/show?id=123456",
            VideoPages.details(URI.create("https://m.weibo.cn/detail/123456")).toASCIIString());
        assertEquals("https://cdn.syndication.twimg.com/tweet-result?id=123456",
            VideoPages.details(URI.create("https://x.com/person/status/123456")).toASCIIString());
        assertNull(VideoPages.details(URI.create("https://x.com.example.org/user/status/123456")));
    }

    @Test public void douyinAndTikTok() throws Exception {
        String dy="<script>window._ROUTER_DATA = {\"loaderData\":{\"detail\":{\"videoInfoRes\":{\"item_list\":[{%s}]}}}};</script>";
        accepts("www.iesdouyin.com/share/video/1234567/",
            String.format(dy,"\"video\":{\"play_addr\":{\"url_list\":[\"$CLIP\"]}}"));
        rejects("www.iesdouyin.com/share/video/1234567/",
            String.format(dy,"\"images\":[{}]")+"<video src='$CLIP'>");
        accepts("www.tiktok.com/@author/video/123",
            "<script id='__UNIVERSAL_DATA_FOR_REHYDRATION__' type='application/json'>"
            +"{\"__DEFAULT_SCOPE__\":{\"webapp.video-detail\":{\"itemInfo\":{\"itemStruct\":{\"video\":{\"playAddr\":\"$CLIP\"}}}}}}</script>");
        accepts("www.tiktok.com/@author/video/123",
            "<script id='SIGI_STATE'>{\"ItemModule\":{\"123\":{\"video\":{\"playAddr\":\"$CLIP\"}}}}</script>");
    }

    @Test public void xhsAndKuaishou() throws Exception {
        String note="<script>window.__INITIAL_STATE__={\"note\":{\"noteDetailMap\":{\"n1\":{\"note\":{%s}}}}};</script>";
        accepts("www.xiaohongshu.com/explore/n1",
            String.format(note,"\"video\":{\"media\":{\"stream\":{\"h264\":[{\"masterUrl\":\"$CLIP\"}]}}}"));
        rejects("www.xiaohongshu.com/explore/n1",
            String.format(note,"\"type\":\"normal\"")+"<meta property='og:video' content='$CLIP'>");
        accepts("www.kuaishou.com/short-video/123",
            "<script>window.__APOLLO_STATE__={\"defaultClient\":{\"$ROOT_QUERY.visionVideoDetail(123)\":"
            +"{\"photo\":{\"id\":\"Photo:123\"}},\"Photo:123\":{\"photoUrl\":\"$CLIP\"}}}</script>");
        accepts("www.kuaishou.com/short-video/123",
            "{\"photo\":{\"mainMvUrls\":[{\"url\":\"$CLIP\"}]}}");
    }

    @Test public void ignoreRecommendations() throws Exception {
        accepts("www.kuaishou.com/short-video/testId",
            "<script>window.__APOLLO_STATE__={\"defaultClient\":{\"VisionVideoDetailPhoto:other\":{\"photoUrl\":\"/wrong.mp4\"},"
              +"\"VisionVideoDetailPhoto:testId\":{\"photoUrl\":\"$CLIP\"}}}</script>");
        accepts("m.kuaishou.com/photo/testId",
            "window.INIT_STATE={\"detail\":{\"photo\":{\"photoId\":\"101\",\"share_info\":\"?photoId=testId\",\"photoUrl\":\"$CLIP\"}}};");
        rejects("www.kuaishou.com/short-video/abc",
            "window.INIT_STATE={\"detail\":{\"photo\":{\"photoId\":\"101\",\"share_info\":\"?photoId=other\",\"photoUrl\":\"$CLIP\"}}};");
        rejects("www.xiaohongshu.com/explore/demo",
            "window.__INITIAL_STATE__={\"note\":{\"noteDetailMap\":{\"other\":{\"note\":{\"video\":{}}}}}};<video src='$CLIP'>");
        rejects("www.youtube.com/watch?v=abcdefghijk",
            "var ytInitialPlayerResponse={\"playabilityStatus\":{\"status\":\"OK\"},\"videoDetails\":{\"videoId\":\"other\"},"
               +"\"streamingData\":{\"formats\":[{\"url\":\"$CLIP\"}]}};");
    }

    @Test public void progressiveOnly() throws Exception {
        String yt="<script>var ytInitialPlayerResponse = {\"playabilityStatus\":{\"status\":\"OK\"},"
           +"\"videoDetails\":{\"title\":\"Practice } 1\"},\"streamingData\":{\"formats\":[%s]}};</script>";
        accepts("www.youtube.com/watch?v=abcdefghijk",String.format(yt,
            "{\"mimeType\":\"video/mp4\",\"url\":\"https://cdn.example.org/low.mp4\",\"height\":360},"
            +"{\"mimeType\":\"video/mp4\",\"url\":\"$CLIP\",\"height\":720}"));
        rejects("www.youtube.com/watch?v=abcdefghijk",String.format(yt,"{\"signatureCipher\":\"$CLIP\"}"));
        rejects("www.youtube.com/watch?v=abcdefghijk",String.format(yt,"{\"mimeType\":\"audio/mp4\",\"url\":\"$CLIP\"}"));
        accepts("player.vimeo.com/video/12345/config","{\"request\":{\"files\":{\"progressive\":[{\"url\":\"$CLIP\"}]}}}");
    }

    @Test public void socialSites() throws Exception {
        accepts("m.weibo.cn/statuses/show?id=123456",
            "{\"data\":{\"page_info\":{\"media_info\":{\"stream_url_hd\":\"$CLIP\"}}}}");
        accepts("cdn.syndication.twimg.com/tweet-result?id=123456",
            "{\"video\":{\"variants\":[{\"src\":\"/adaptive.m3u8\"},{\"src\":\"$CLIP\",\"type\":\"video/mp4\"}]}}");
        accepts("x.com/author/status/123456",
            "{\"mediaDetails\":[{\"video_info\":{\"variants\":[{\"url\":\"$CLIP\"}]}}]}");
        accepts("www.instagram.com/reel/demo/","<script type='application/json'>{\"graphql\":{\"shortcode_media\":{\"video_url\":\"$CLIP\"}}}</script>");
        accepts("www.facebook.com/reel/123","<script>var foo={\"browser_native_hd_url\":\"$CLIP\"};</script>");
        rejects("www.instagram.com/p/abc/","{\"graphql\":{\"shortcode_media\":{\"is_video\":false}}}");
    }

    @Test public void publicPageFallback() throws Exception {
        accepts("example.org/v/1","<script type='application/ld+json'>{\"@type\":\"VideoObject\",\"contentUrl\":\"$CLIP\"}</script>");
        accepts("example.org/v/1","<meta content='$CLIP' property='og:video'>");
        rejects("example.org/v/1","<script>var a={\"video_url\":\"$CLIP\"}</script>");
        rejects("example.org/v/1","<script type='application/ld+json'>{\"@type\":\"ImageObject\",\"contentUrl\":\"$CLIP\"}</script>");
        rejects("example.org/v/1","<source src='file:///data.mp4'>");
        rejects("example.org/v/1","<video src='https://media.example.org/image.jpg'>");
    }

    @Test public void rejectNonVideoResponses() throws Exception {
        for (String m:new String[]{"image/jpeg","audio/mp4","application/json","text/html","application/zip","application/pdf"})
            assertThrows(VideoSource.Problem.class,()->VideoSource.requireMediaType(m));
        VideoSource.requireMediaType("application/octet-stream");
        VideoSource.requireMediaType("video/mp4");
    }
}
