package com.shimatu.wotabox;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import org.junit.Test;
import static org.junit.Assert.*;

public class VideoCatalogTest {
    private static JsonObject obj(String s) { return JsonParser.parseString(s.replace('\'','"')).getAsJsonObject(); }
    private static final URI BV=URI.create("https://www.bilibili.com/video/BV1abcdefghJ?p=3");
    private static final URI YT=URI.create("https://youtu.be/abcdefghijk?list=PLdemo&index=3&t=10");

    @Test public void multipartCatalogOnlyOnDiscovery() throws Exception {
        JsonObject view=obj("{'title':'Demo','bvid':'BV1abcdefghJ','pic':'//i0.hdslb.com/demo.jpg','pages':["
            +"{'cid':123,'part':'A','duration':14},{'cid':124,'part':'B','duration':42},"
            +"{'page':3,'cid':125,'part':'C','duration':28,'first_frame':'https://i0.hdslb.com/3.jpg'}]}");
        JsonObject catalog=VideoCatalog.bili(BV,view,false).result();
        assertEquals(2,catalog.get("selected").getAsInt());
        assertEquals(3,catalog.getAsJsonArray("items").size());
        JsonObject item=catalog.getAsJsonArray("items").get(2).getAsJsonObject();
        assertEquals("C",item.get("title").getAsString());
        assertEquals("125",item.get("cid").getAsString());
        assertEquals(BV.toString(),item.get("url").getAsString());
        assertEquals("https://i0.hdslb.com/3.jpg",item.get("cover").getAsString());
        assertNull(VideoCatalog.bili(BV,view,true));
        assertNull(VideoCatalog.bili(BV,obj("{'pages':[{'cid':123}]}"),false));
        assertThrows(VideoSource.Problem.class,()->VideoCatalog.bili(URI.create(BV+"0"),view,false));
    }
    @Test public void seasonsAndSections() throws Exception {
        JsonObject view=obj("{'bvid':'BV1abcdefghJ','ugc_season':{'title':'Series','ep_count':4,'sections':["
            +"{'episodes':[{'bvid':'BV2abcdefghJ','title':'One','arc':{'pic':'https://i0.hdslb.com/one.jpg','duration':60}}]},"
            +"{'episodes':[{'title':'no video'},{'bvid':'BV1abcdefghJ','cid':55,'title':'Three','page':{'duration':90}}]}]}}");
        JsonObject data=VideoCatalog.bili(BV,view,false).result();
        assertEquals(2,data.getAsJsonArray("items").size());
        assertEquals(1,data.get("selected").getAsInt());
        assertEquals(3,data.getAsJsonArray("items").get(1).getAsJsonObject().get("number").getAsInt());
        assertTrue(data.get("partial").getAsBoolean());
        assertNull(VideoCatalog.bili(BV,view,true));
    }
    @Test public void spacePagesAndPartialNetworkFailure() throws Exception {
        URI uri=URI.create("https://space.bilibili.com/111/lists/234?type=season");
        URI series=URI.create("https://space.bilibili.com/111/lists/234?type=series");
        assertTrue(VideoCatalog.spacePath(uri,2).contains("season_id=234&page_size=30&page_num=2"));
        assertTrue(VideoCatalog.spacePath(series,2).contains("series_id=234&ps=30&pn=2"));
        assertNull(VideoCatalog.spacePath(URI.create("https://space.bilibili.com.bad.example/1/lists/2"),1));
        List<String> calls=new ArrayList<>();
        JsonObject first=obj("{'page':{'total':2},'meta':{'name':'Practice'},'archives':[{'aid':111,'title':'demo'}]}");
        JsonObject result=VideoCatalog.space(uri,path->{
            calls.add(path);
            if (calls.size()==1) return first;
            return obj("{'page':{'total':2},'archives':[{'aid':112,'title':'next'}]}");
        }).result();
        assertEquals(2,calls.size());
        assertEquals(2,result.getAsJsonArray("items").size());
        assertEquals("Practice",result.get("title").getAsString());
        assertFalse(result.get("partial").getAsBoolean());
        assertTrue(VideoCatalog.space(uri,path->{
            if (path.endsWith("=1")) return first;
            throw new java.io.IOException();
        }).result().get("partial").getAsBoolean());
    }
    @Test public void youtubePlaylist() throws Exception {
        String body="<script>var ytInitialData = "+obj("{'metadata':{'playlistMetadataRenderer':{'title':'Sample'}},"
           +"'contents':{'twoColumnBrowseResultsRenderer':{'tabs':[{'tabRenderer':{'content':{'sectionListRenderer':{'contents':["
           +"{'itemSectionRenderer':{'contents':[{'playlistVideoListRenderer':{'contents':["
           +"{'playlistVideoRenderer':{'index':{'simpleText':'1'},'videoId':'09876543210','title':{'runs':[{'text':'Test'}]},'lengthSeconds':'42'}},"
           +"{'playlistVideoRenderer':{'index':{'simpleText':'2'},'videoId':'12345678901','isPlayable':false}},"
           +"{'playlistVideoRenderer':{'index':{'simpleText':'3'},'videoId':'abcdefghijk','title':{'simpleText':'Practice'},'lengthText':{'simpleText':'1:07'}}},"
           +"{'continuationItemRenderer':{}}]}}]}}]}}}}]}}}")+";</script>";
        assertEquals("https://www.youtube.com/playlist?list=PLdemo",VideoCatalog.playlist(YT).toString());
        assertNull(VideoCatalog.playlist(URI.create("https://example.org/question?list=PLdemo")));
        JsonObject data=VideoCatalog.youtube(YT,body).result();
        assertEquals(1,data.get("selected").getAsInt());
        assertEquals(2,data.getAsJsonArray("items").size());
        assertTrue(data.get("partial").getAsBoolean());
        JsonObject chosen=data.getAsJsonArray("items").get(1).getAsJsonObject();
        assertEquals(67,chosen.get("duration").getAsInt());
        assertEquals(3,chosen.get("number").getAsInt());
        assertEquals("https://www.youtube.com/watch?v=abcdefghijk",chosen.get("url").getAsString());
        assertThrows(VideoSource.Problem.class,()->VideoCatalog.youtube(YT,"<html>no list</html>"));
    }
    @Test public void sidecarsKeepOnlyVideos() throws Exception {
        URI ig=URI.create("https://www.instagram.com/p/abc/");
        String html="<script type='application/json'>"+obj("{'graphql':{'shortcode_media':{'shortcode':'abc',"
            +"'edge_sidecar_to_children':{'edges':[{'node':{'is_video':false,'display_url':'/image.jpg'}},"
            +"{'node':{'is_video':true,'video_duration':12.5,'video_url':'https://media.example.org/2.mp4'}}]}}}}")+"</script>";
        JsonObject data=VideoCatalog.structured(ig,html).result();
        assertEquals(1,data.getAsJsonArray("items").size());
        assertEquals(2,data.getAsJsonArray("items").get(0).getAsJsonObject().get("number").getAsInt());
        assertNull(VideoCatalog.structured(ig,html.replace("abc","unrelated")));
        assertThrows(VideoSource.Problem.class,()->VideoCatalog.structured(ig,html.replace("true","false")).result());
        URI x=URI.create("https://cdn.syndication.twimg.com/tweet-result?id=111111");
        String post=obj("{'mediaDetails':[{'type':'photo'},{'type':'video','video_info':{'duration_millis':2200,"
            +"'variants':[{'url':'/list.m3u8'},{'url':'/demo.mp4','content_type':'video/mp4'}]}}]}").toString();
        JsonObject video=VideoCatalog.structured(x,post).result().getAsJsonArray("items").get(0).getAsJsonObject();
        assertTrue(video.get("url").getAsString().endsWith("/demo.mp4"));
        assertEquals(2,video.get("duration").getAsInt());
    }

    @Test public void structuredMixedMedia() throws Exception {
        URI post=URI.create("https://media.example.org/album");
        String html="<script type='application/ld+json'>"+obj("{'@type':'ItemList','itemListElement':["
            +"{'item':{'@type':'ImageObject','url':'/a.jpg'}},"
            +"{'item':{'@type':'VideoObject','name':'abc','duration':'PT2M10S','contentUrl':'/demo.mp4'}},"
            +"{'item':{'@type':'AudioObject','url':'/audio.m4a'}},"
            +"{'item':{'@type':'VideoObject','contentUrl':'file:///untrusted.mp4'}}]}")+"</script>";
        JsonObject data=VideoCatalog.structured(post,html).result();
        assertEquals(1,data.getAsJsonArray("items").size());
        JsonObject item=data.getAsJsonArray("items").get(0).getAsJsonObject();
        assertEquals(130,item.get("duration").getAsInt());
        assertEquals(2,item.get("number").getAsInt());
        assertEquals("https://media.example.org/demo.mp4",item.get("url").getAsString());
        assertThrows(VideoSource.Problem.class,()->VideoCatalog.structured(post,html.replace("VideoObject","ImageObject")).result());
        assertNull(VideoCatalog.structured(post,html.replace("ItemList","BreadcrumbList")));
    }
}
