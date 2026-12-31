package com.shimatu.wotabox;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Only read public playback metadata. Do not execute a page, use cookies or decipher protected streams. */
final class VideoPages {
    private static final Pattern DATA = Pattern.compile(
        "(?i)\\b(_ROUTER_DATA|__INITIAL_STATE__|__APOLLO_STATE__|INIT_STATE|__INIT_PROPS__|ytInitialPlayerResponse|__INITIAL_DATA__|__playinfo__|__NEXT_DATA__)\\s*=\\s*"
        + "|<script\\b([^>]{0,1024})>\\s*");
    private static final Pattern DIRECT_FIELD = Pattern.compile(
        "\"(video_url|playable_url_quality_hd|playable_url|browser_native_hd_url|browser_native_sd_url|playback_url)\"\\s*:\\s*\"((?:[^\"\\\\]++|\\\\.){1,8192}+)\"");
    private static final Pattern DY = Pattern.compile("^/(?:share/)?video/(\\d{6,24})(?:/|$)");
    private static final Pattern YT = Pattern.compile("^/(?:shorts/|embed/)?([\\w-]{11})(?:/|$)");
    private static final Pattern TWEET = Pattern.compile("/status/(\\d{5,24})(?:/|$)");
    private static final Pattern VIMEO = Pattern.compile("^/(?:video/)?(\\d{4,15})/?$");
    private static final Pattern WEIBO = Pattern.compile("^/(?:detail|status|\\d+)/([A-Za-z0-9]{5,24})/?$");
    private static final Pattern KS_ID=Pattern.compile("(?:/(?:short-video|photo|long-video)/|[?&]photoId=)([\\w-]{1,60})(?:[/?&#]|$)");
    private final URI page;
    private final Set<URI> sources = new LinkedHashSet<>();
    private boolean nonVideo, wrongPost;
    private String title;

    static boolean site(URI url,String... hosts) {
        String h=url.getHost().toLowerCase(Locale.ROOT);
        for (String host:hosts) if (h.equals(host) || h.endsWith("."+host)) return true;
        return false;
    }

    /** Normalize full-length watch pages as well as short-link destinations. */
    static URI entry(URI url) {
        String path=url.getPath();
        Matcher m=DY.matcher(path);
        if (site(url,"douyin.com") && m.find())
            return URI.create("https://www.iesdouyin.com/share/video/"+m.group(1)+"/");
        m=YT.matcher(path);
        if (site(url,"youtube.com","youtu.be","youtube-nocookie.com") && m.find())
            return URI.create("https://www.youtube.com/watch?v="+m.group(1));
        m=VIMEO.matcher(path);
        if (site(url,"vimeo.com") && m.matches() && url.getQuery()==null)
            return URI.create("https://player.vimeo.com/video/"+m.group(1)+"/config");
        return url;
    }

    /** Public post metadata for sites whose landing page contains only an app shell. */
    static URI details(URI url) {
        Matcher m=TWEET.matcher(url.getPath());
        if (site(url,"x.com","twitter.com") && m.find())
            return URI.create("https://cdn.syndication.twimg.com/tweet-result?id="+m.group(1));
        m=WEIBO.matcher(url.getPath());
        if (site(url,"weibo.com","weibo.cn") && m.matches())
            return URI.create("https://m.weibo.cn/statuses/show?id="+m.group(1));
        return null;
    }

    static boolean desktop(URI url) {
        return site(url,"xiaohongshu.com","kuaishou.com","instagram.com","youtube.com","tiktok.com");
    }

    private VideoPages(URI page) { this.page=page; title=page.getHost(); }
    String title() { return title; }
    List<URI> urls() { return new ArrayList<>(sources); }

    static VideoPages parse(URI url,String body) throws VideoSource.Problem {
        VideoPages result=new VideoPages(url);
        String trimmed=body.trim();
        if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
            result.read(parseJson(trimmed),"json");
        } else {
            Matcher m=DATA.matcher(body);
            int budget=80;
            List<JsonElement> schemaData=new ArrayList<>();
            while (m.find() && --budget>=0 && result.sources.isEmpty() && !result.nonVideo) {
                String kind=m.group(1)!=null ? m.group(1).toLowerCase(Locale.ROOT) : m.group(2).toLowerCase(Locale.ROOT);
                if (m.group(1)==null && !kind.contains("json") && !kind.contains("sigi_state") &&
                        !kind.contains("universal_data") && !kind.contains("__next_data__")) continue;
                String json=objectAt(body,m.end());
                if (json==null) continue;
                if (kind.contains("ld+json")) schemaData.add(parseJson(json));
                else result.read(parseJson(json),kind);
            }
            if (!result.nonVideo && !result.wrongPost && result.sources.isEmpty()) {
                for (JsonElement ld:schemaData) result.read(ld,"ld+json");
                if (result.sources.isEmpty()) result.embeddedField(body);
                if (result.sources.isEmpty()) {
                    try { result.add(VideoSource.media(url,body).toASCIIString()); }
                    catch (VideoSource.Problem ignored) { }
                }
            }
        }
        if (result.nonVideo) throw new VideoSource.Problem("这是图片或图文作品，没有可导入的视频");
        if (result.wrongPost && result.sources.isEmpty())
            throw new VideoSource.Problem("页面中没有与分享链接匹配的视频，请粘贴单条作品链接");
        if (result.sources.isEmpty()) throw new VideoSource.Problem("未找到公开的单文件视频，可换用下载器或本地视频");
        return result;
    }

    /** Scan a single JSON value, respecting escaped braces inside strings and limiting nesting. */
    static String objectAt(String html,int start) {
        if (start>=html.length() || "{[".indexOf(html.charAt(start))<0) return null;
        int depth=0;
        boolean quoted=false;
        for (int i=start;i<html.length();i++) {
            char c=html.charAt(i);
            if (quoted && c=='\\') { i++; continue; }
            if (c=='"') quoted=!quoted;
            else if (!quoted) {
                if ((c=='{' || c=='[') && ++depth>80) return null;
                if ((c=='}' || c==']') && --depth==0) return html.substring(start,i+1);
            }
        }
        return null;
    }
    static JsonElement parseJson(String raw) {
        try { return JsonParser.parseString(raw); }
        catch (RuntimeException ignored) { return null; }
    }
    static JsonElement get(JsonElement e,String path) {
        if (path.isEmpty()) return e;
        for (String key:path.split("\\.")) {
            if (e==null || !e.isJsonObject()) return null;
            e=e.getAsJsonObject().get(key);
        }
        return e;
    }
    static String str(JsonElement e,String path) {
        JsonElement v=get(e,path);
        return v!=null && v.isJsonPrimitive() ? v.getAsString() : "";
    }
    private static List<JsonElement> items(JsonElement e) {
        List<JsonElement> list=new ArrayList<>();
        if (e!=null && e.isJsonArray()) {
            for (JsonElement v:e.getAsJsonArray()) { list.add(v); if (list.size()>=64) break; }
        } else if (e!=null && e.isJsonObject()) {
            for (JsonElement v:e.getAsJsonObject().asMap().values()) { list.add(v); if (list.size()>=128) break; }
        }
        return list;
    }
    private void name(JsonElement e,String key) {
        String n=str(e,key).trim();
        if (!n.isEmpty()) title=n.substring(0,Math.min(n.length(),100));
    }
    private void add(String value) {
        if (value==null || value.isEmpty() || value.length()>8192 || sources.size()>=5) return;
        String link=value.replace("&amp;","&").replaceFirst("^http://","https://");
        if (!link.startsWith("https://") && !link.startsWith("/")) return;
        try {
            URI url=VideoSource.checked(page.resolve(link).toASCIIString());
            String path=url.getPath().toLowerCase(Locale.ROOT);
            if (url.equals(page) || path.matches(".*\\.(?:m3u8|mpd|m4s|aac|ogg|mp3|wav|flac|m4a|jpg|jpeg|png|gif|webp|html?)$")) return;
            sources.add(url);
        } catch (IllegalArgumentException | VideoSource.Problem ignored) { }
    }
    private static boolean playable(JsonElement v) {
        String type=(str(v,"mimeType")+str(v,"content_type")+str(v,"type")+str(v,"mime_type")).toLowerCase(Locale.ROOT);
        return !type.contains("audio/") && !type.contains("mpegurl") && !type.contains("image/") &&
            get(v,"drmFamilies")==null && get(v,"signatureCipher")==null;
    }
    private void variants(JsonElement list,String key) {
        // Prefer a complete medium-size video suitable for parallel playback on a phone.
        int best=-1;
        String bestUrl="";
        for (JsonElement v:items(list)) {
            String type=str(v,"mimeType")+str(v,"content_type")+str(v,"type")+str(v,"mime_type");
            if (!playable(v)) continue;
            String value=str(v,key);
            if (value.isEmpty()) continue;
            int height=0;
            try { height=Integer.parseInt(str(v,"height")); } catch (NumberFormatException ignored) {}
            int score=height>1080 ? 1 : height>720 ? 2 : 10+height;
            if (type.contains("avc1")) score+=1000;
            if (score>best) { best=score; bestUrl=value; }
        }
        add(bestUrl);
        for (JsonElement v:items(list)) {
            if (playable(v)) add(str(v,key));
        }
    }

    private void read(JsonElement root,String kind) {
        if (root==null || root.isJsonNull()) return;
        if (kind.contains("ld+json")) {
            for (JsonElement e:root.isJsonArray()?items(root):java.util.Collections.singletonList(root)) {
                schema(e);
                schema(get(e,"video"));
                schema(get(e,"mainEntity"));
                for (JsonElement item:items(get(e,"@graph"))) schema(item);
            }
            return;
        }
        if (site(page,"youtube.com","youtu.be","youtube-nocookie.com")) {
            if (!"OK".equals(str(root,"playabilityStatus.status"))) return;
            String vid=str(root,"videoDetails.videoId");
            if (!vid.isEmpty() && page.getRawQuery()!=null && !("&"+page.getRawQuery()+"&").contains("&v="+vid+"&")) {
                wrongPost=true;
                return;
            }
            name(root,"videoDetails.title");
            // Only progressive, already playable URLs. No cipher or separate audio tracks.
            variants(get(root,"streamingData.formats"),"url");
        } else if (site(page,"vimeo.com")) {
            name(root,"video.title");
            variants(get(root,"request.files.progressive"),"url");
        } else if (site(page,"douyin.com","iesdouyin.com")) {
            for (JsonElement data:items(get(root,"loaderData"))) {
                List<JsonElement> posts=items(get(data,"videoInfoRes.item_list"));
                if (posts.isEmpty()) continue;
                JsonElement item=posts.get(0);
                Matcher id=DY.matcher(page.getPath());
                String itemId=str(item,"aweme_id");
                if (!itemId.isEmpty() && id.find() && !id.group(1).equals(itemId)) { wrongPost=true; return; }
                if (!items(get(item,"images")).isEmpty()) { nonVideo=true; return; }
                name(item,"desc");
                for (JsonElement u:items(get(item,"video.play_addr.url_list"))) add(str(u,""));
                variants(get(item,"video.playAddr"),"src");
                return;
            }
        } else if (site(page,"tiktok.com")) {
            JsonElement item=null;
            JsonElement scope=get(root,"__DEFAULT_SCOPE__");
            if (scope!=null && scope.isJsonObject()) item=get(scope.getAsJsonObject().get("webapp.video-detail"),"itemInfo.itemStruct");
            if (item==null) {
                String id=page.getPath().replaceFirst("^.*/video/","").split("/",-1)[0];
                if (id.matches("\\d+")) item=get(root,"ItemModule."+id);
            }
            if (get(item,"imagePost")!=null && get(item,"imagePost").isJsonObject()) { nonVideo=true; return; }
            String itemId=str(item,"id");
            if (!itemId.isEmpty() && page.getPath().contains("/video/") &&
                    !(page.getPath()+"/").contains("/video/"+itemId+"/")) { wrongPost=true; return; }
            name(item,"desc");
            add(str(item,"video.playAddr"));
            add(str(item,"video.downloadAddr"));
        } else if (site(page,"xiaohongshu.com","xhslink.com")) {
            JsonElement map=get(root,"note.noteDetailMap");
            if (map==null || !map.isJsonObject()) return;
            String id=page.getPath().replaceFirst("/+$","").replaceFirst("^.*/","");
            JsonElement data=map.getAsJsonObject().get(id);
            if (data==null) {
                if (page.getPath().matches(".*/(explore|item|discovery/item)/[^/]+/?")) { wrongPost=true; return; }
                if (map.getAsJsonObject().size()==1) data=items(map).get(0);
            }
            JsonElement note=get(data,"note");
            if ("normal".equals(str(note,"type"))) { nonVideo=true; return; }
            name(note,"title");
            JsonElement streams=get(note,"video.media.stream");
            variants(get(streams,"h264"),"masterUrl");
            variants(get(streams,"h265"),"masterUrl");
            for (JsonElement v:items(get(streams,"h264")))
                for (JsonElement u:items(get(v,"backupUrls"))) add(str(u,""));
        } else if (site(page,"kuaishou.com","kuaishou.cn","gifshow.com","chenzhongtech.com")) {
            Matcher current=KS_ID.matcher(page.toASCIIString());
            String id=current.find()?current.group(1):"";
            JsonElement store=get(root,"defaultClient");
            if (store!=null && store.isJsonObject()) {
                JsonObject client=store.getAsJsonObject();
                JsonElement hit=client.get("VisionVideoDetailPhoto:"+id);
                if (hit!=null) { photo(hit); return; }
                for (String key:client.keySet()) {
                    if (key.startsWith("VisionVideoDetailPhoto:")) wrongPost=true;
                    if (!key.startsWith("$ROOT_QUERY.visionVideoDetail(")) continue;
                    JsonElement ref=get(client.get(key),"photo");
                    String target=str(ref,"id");
                    if (!id.isEmpty() && !target.endsWith(":"+id)) continue;
                    photo(client.has(target)?client.get(target):ref);
                    if (!sources.isEmpty()) return;
                }
            }
            List<JsonElement> posts=new ArrayList<>();
            if (get(root,"photo")!=null) posts.add(get(root,"photo"));
            for (JsonElement row:items(root)) if (get(row,"photo")!=null) posts.add(get(row,"photo"));
            for (JsonElement post:posts) {
                String pid=str(post,"photoId");
                Matcher alias=KS_ID.matcher("?"+str(post,"share_info").replaceFirst("^[?]",""));
                boolean hasAlias=alias.find();
                if (id.equals(pid) || (hasAlias && id.equals(alias.group(1))) ||
                        (posts.size()==1 && (id.isEmpty() || pid.isEmpty() ||
                        (!hasAlias && pid.matches("[0-9]+") && !id.matches("[0-9]+"))))) {
                    photo(post);
                    return;
                }
            }
            if (!posts.isEmpty()) wrongPost=true;
        } else if (site(page,"weibo.cn","weibo.com")) {
            JsonElement info=get(root,"data.page_info");
            if (info==null) info=get(root,"status.page_info");
            name(info,"page_title");
            for (String path:new String[]{"media_info.stream_url_hd","media_info.stream_url","urls.mp4_720p_mp4",
                    "urls.mp4_hd_mp4","urls.mp4_ld_mp4","urls.mp4_sd_mp4"}) add(str(info,path));
            if (info==null && !items(get(root,"data.pics")).isEmpty()) nonVideo=true;
        } else if (site(page,"x.com","twitter.com","twimg.com")) {
            variants(get(root,"video.variants"),"src");
            for (JsonElement media:items(get(root,"mediaDetails"))) variants(get(media,"video_info.variants"),"url");
            if (sources.isEmpty() && !items(get(root,"photos")).isEmpty()) nonVideo=true;
        } else if (site(page,"instagram.com","instagr.am")) {
            JsonElement item=get(root,"graphql.shortcode_media");
            if (item==null) item=get(root,"data.xdt_shortcode_media");
            if ("false".equals(str(item,"is_video")) && get(item,"edge_sidecar_to_children")==null) {
                nonVideo=true; return;
            }
            add(str(item,"video_url"));
            variants(get(item,"video_versions"),"url");
        }
    }
    private void photo(JsonElement item) {
        if (item==null) return;
        if (get(item,"atlas")!=null && !items(get(item,"atlas")).isEmpty()) { nonVideo=true; return; }
        name(item,"caption");
        add(str(item,"photoUrl"));
        variants(get(item,"mainMvUrls"),"url");
        JsonElement manifest=get(item,"manifest");
        if (manifest!=null && manifest.isJsonPrimitive()) manifest=parseJson(str(manifest,""));
        for (JsonElement set:items(get(manifest,"adaptationSet"))) variants(get(set,"representation"),"url");
    }
    private void schema(JsonElement e) {
        if (!"VideoObject".equalsIgnoreCase(str(e,"@type"))) return;
        name(e,"name");
        add(str(e,"contentUrl"));
        add(str(e,"contentURL"));
    }
    private void embeddedField(String html) {
        boolean ig=site(page,"instagram.com","instagr.am");
        if (!ig && !site(page,"facebook.com","fb.watch")) return;
        Matcher m=DIRECT_FIELD.matcher(html);
        while (m.find()) {
            if (ig!=m.group(1).equals("video_url")) continue;
            add(str(parseJson("\""+m.group(2)+"\""),""));
            if (!sources.isEmpty()) break;
        }
    }
}
