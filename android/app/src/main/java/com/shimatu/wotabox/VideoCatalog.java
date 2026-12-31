package com.shimatu.wotabox;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.net.URI;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import static com.shimatu.wotabox.VideoPages.*;

/** Public playlist metadata only. An entry is resolved again at selection time, never in this pass. */
final class VideoCatalog {
    private static final int LIMIT=500;
    private static final Pattern SPACE=Pattern.compile("^/(\\d{1,20})/(?:lists/(\\d{1,20})|channel/(collectiondetail|seriesdetail))/?$");
    private static final Pattern INITIAL=Pattern.compile("(?:\\bytInitialData\\s*=|window\\[['\"]ytInitialData['\"]\\]\\s*=)\\s*");
    private static final Pattern SCRIPT_JSON=Pattern.compile("(?i)<script\\b[^>]{0,800}application/json[^>]{0,500}>\\s*");
    private static final Pattern LD=Pattern.compile("(?i)<script\\b[^>]{0,800}application/ld\\+json[^>]{0,500}>\\s*");
    final JsonArray items=new JsonArray();
    private final Set<String> keys=new HashSet<>();
    private final String kind;
    private String title;
    private int selected=-1, position;
    private boolean partial;

    private VideoCatalog(String kind,String title) {
        this.kind=kind;
        this.title=shortText(title.isEmpty()?"视频合集":title);
    }

    JsonObject result() throws VideoSource.Problem {
        if (items.size()==0) throw new VideoSource.Problem("没有找到可导入的视频分集，请换用单条作品链接或本地视频");
        JsonObject data=new JsonObject();
        data.addProperty("title",title);
        data.addProperty("kind",kind);
        data.addProperty("selected",selected);
        data.addProperty("partial",partial);
        data.add("items",items);
        return data;
    }

    private static String shortText(String s) {
        return s.substring(0,Math.min(180,s.length())).trim();
    }
    private static JsonArray list(JsonElement e,String path) {
        JsonElement a=get(e,path);
        return a!=null && a.isJsonArray()?a.getAsJsonArray():new JsonArray();
    }
    private static String first(String... values) {
        for (String value:values) if (!value.isEmpty()) return value;
        return "";
    }
    private static int number(String value,int fallback) {
        if (!value.matches("[0-9]{1,8}")) return fallback;
        return Integer.parseInt(value);
    }
    private static String query(URI uri,String key) {
        if (uri.getRawQuery()!=null) for (String pair:uri.getRawQuery().split("&"))
            if (pair.startsWith(key+"=")) return pair.substring(key.length()+1);
        return "";
    }
    private static String https(URI base,String candidate) {
        if (candidate.isEmpty() || candidate.length()>4096) return "";
        try {
            return VideoSource.checked(base.resolve(candidate.replace("&amp;","&").replaceFirst("^http://","https://")).toASCIIString()).toASCIIString();
        } catch (IllegalArgumentException | VideoSource.Problem ignored) { return ""; }
    }

    private void add(int num,String name,int seconds,String url,String cover,String cid,boolean focus) {
        if (items.size()>=LIMIT) { partial=true; return; }
        if (url.isEmpty() || !keys.add(num+"|"+url+"|"+cid)) return;
        JsonObject row=new JsonObject();
        row.addProperty("number",num);
        row.addProperty("title",shortText(name.isEmpty()?"第 "+num+" 集":name));
        row.addProperty("duration",seconds);
        row.addProperty("url",url);
        if (!cid.isEmpty()) row.addProperty("cid",cid);
        if (!cover.isEmpty()) row.addProperty("cover",cover);
        if (focus) selected=items.size();
        items.add(row);
    }

    private static String videoId(JsonElement e) {
        String bvid=str(e,"bvid");
        if (bvid.matches("BV[0-9A-Za-z]{10}")) return bvid;
        String aid=str(e,"aid");
        return aid.matches("[0-9]{1,18}")?"av"+aid:"";
    }
    private static String watch(String video) { return "https://www.bilibili.com/video/"+video; }

    /** Prefer the individual parts when the current episode is itself a multi-part video. */
    static VideoCatalog bili(URI url,JsonObject view,boolean episode) throws VideoSource.Problem {
        JsonArray pages=list(view,"pages");
        int p=VideoSource.part(url);
        if (pages.size()>1 && (!episode || query(url,"p").isEmpty())) {
            VideoCatalog cat=new VideoCatalog("parts",str(view,"title"));
            String video=first(videoId(view),url.getPath().split("/")[2]);
            for (JsonElement part:pages) {
                int n=number(str(part,"page"),++cat.position);
                String cid=str(part,"cid");
                if (!cid.matches("[1-9][0-9]{0,19}")) continue;
                cat.add(n,str(part,"part"),number(str(part,"duration"),0),watch(video)+"?p="+n,
                    https(url,first(str(part,"first_frame"),str(view,"pic"))),cid,n==p);
            }
            if (cat.selected<0 && !query(url,"p").isEmpty())
                throw new VideoSource.Problem("未找到指定的分 P，请检查链接中的 p 参数");
            return cat;
        }
        if (episode) return null;
        JsonElement season=get(view,"ugc_season");
        JsonArray sections=list(season,"sections");
        if (sections.size()==0) return null;
        VideoCatalog cat=new VideoCatalog("season",first(str(season,"title"),str(view,"title")));
        for (JsonElement section:sections) for (JsonElement ep:list(section,"episodes")) {
            int n=++cat.position;
            String vid=first(videoId(ep),videoId(get(ep,"arc")));
            if (vid.isEmpty() || str(ep,"arc.state").startsWith("-")) continue;
            String cid=first(str(ep,"cid"),str(ep,"page.cid"));
            if (!cid.matches("[1-9][0-9]{0,19}")) cid="";
            boolean current=vid.equals(videoId(view)) || (!cid.isEmpty() && cid.equals(str(view,"cid")));
            int part=number(str(ep,"page.page"),1);
            cat.add(n,first(str(ep,"title"),str(ep,"arc.title"),str(ep,"page.part")),
                number(first(str(ep,"page.duration"),str(ep,"arc.duration")),0),
                watch(vid)+(cid.isEmpty()?"":"?p="+part),
                https(url,first(str(ep,"arc.pic"),str(ep,"page.first_frame"),str(season,"cover"))),cid,current);
        }
        cat.partial=cat.partial || number(str(season,"ep_count"),0)>cat.position;
        return cat.items.size()>1?cat:null;
    }

    static String spacePath(URI uri,int page) {
        if (!"space.bilibili.com".equalsIgnoreCase(uri.getHost())) return null;
        Matcher m=SPACE.matcher(uri.getPath());
        if (!m.matches()) return null;
        boolean series="series".equals(query(uri,"type")) || "seriesdetail".equals(m.group(3));
        String id=m.group(2)==null?query(uri,"sid"):m.group(2);
        if (!id.matches("[0-9]{1,20}")) return null;
        return series ? "series/archives?mid="+m.group(1)+"&series_id="+id+"&ps=30&pn="+page
                : "polymer/web-space/seasons_archives_list?mid="+m.group(1)+"&season_id="+id+"&page_size=30&page_num="+page;
    }

    interface SpacePage { JsonObject fetch(String path) throws Exception; }
    static VideoCatalog space(URI uri,SpacePage fetcher) throws Exception {
        VideoCatalog cat=new VideoCatalog("season","B 站视频合集");
        Set<String> seen=new HashSet<>();
        for (int pn=1; pn<=17; pn++) {
            JsonObject data;
            try { data=fetcher.fetch(spacePath(uri,pn)); }
            catch (Exception ex) {
                if (cat.items.size()==0) throw ex;
                cat.partial=true;
                break;
            }
            if (pn==1) cat.title=shortText(first(str(data,"meta.name"),str(data,"meta.title"),cat.title));
            JsonArray rows=list(data,"archives");
            int prev=cat.items.size();
            for (JsonElement row:rows) {
                int n=++cat.position;
                String id=videoId(row);
                if (id.isEmpty() || !seen.add(id) || str(row,"state").startsWith("-")) continue;
                cat.add(n,str(row,"title"),number(str(row,"duration"),0),watch(id),
                    https(uri,str(row,"pic")),"",false);
            }
            int total=number(str(data,"page.total"),0);
            if (total==0 ? rows.size()<30 : cat.position>=total) break;
            if (prev==cat.items.size() || cat.items.size()>=LIMIT || pn==17) { cat.partial=true; break; }
        }
        return cat;
    }

    static URI playlist(URI uri) {
        if (!site(uri,"youtube.com","youtu.be","youtube-nocookie.com")) return null;
        String id=query(uri,"list");
        if (!id.matches("[A-Za-z0-9_-]{2,120}")) return null;
        return URI.create("https://www.youtube.com/playlist?list="+id);
    }

    static VideoCatalog youtube(URI original,String html) throws VideoSource.Problem {
        Matcher m=INITIAL.matcher(html);
        JsonElement root=null;
        if (html.trim().startsWith("{")) root=parseJson(html);
        else if (m.find()) {
            String json=objectAt(html,m.end());
            if (json!=null) root=parseJson(json);
        }
        JsonElement scope=get(root,"contents");
        JsonElement playlist=findList(scope,0,new int[]{5000});
        if (playlist==null || !playlist.isJsonObject()) throw new VideoSource.Problem("未能读取公开播放列表，请用单条视频链接或本地视频");
        VideoCatalog cat=new VideoCatalog("playlist",first(str(root,"metadata.playlistMetadataRenderer.title"),
            text(get(root,"header.playlistHeaderRenderer.title")),"YouTube 播放列表"));
        String vid=query(original,"v");
        if (vid.isEmpty() && (site(original,"youtu.be") || original.getPath().startsWith("/shorts/")))
            vid=original.getPath().replaceFirst("^/(?:shorts/)?","").split("/",-1)[0];
        int which=number(query(original,"index"),0);
        for (JsonElement child:list(playlist,"contents")) {
            if (get(child,"continuationItemRenderer")!=null) { cat.partial=true; continue; }
            JsonElement video=get(child,"playlistVideoRenderer");
            if (video==null) video=get(child,"playlistPanelVideoRenderer");
            if (video==null) continue;
            int n=number(text(get(video,"index")),++cat.position);
            String videoId=str(video,"videoId"),name=text(get(video,"title"));
            if (!videoId.matches("[A-Za-z0-9_-]{11}") || "false".equals(str(video,"isPlayable")) ||
                    get(video,"unplayableText")!=null || name.matches("(?i)\\[?(deleted|private) video\\]?")) continue;
            int seconds=number(str(video,"lengthSeconds"),time(text(get(video,"lengthText"))));
            String cover="";
            for (JsonElement thumb:list(video,"thumbnail.thumbnails")) {
                cover=https(original,str(thumb,"url"));
                if (number(str(thumb,"width"),0)>=160) break;
            }
            cat.add(n,name,seconds,"https://www.youtube.com/watch?v="+videoId,cover,"",
                which>0?n==which:videoId.equals(vid) && cat.selected<0);
        }
        return cat;
    }

    // Only traverse playlist containers, never sidebars or recommendation shelves.
    private static JsonElement findList(JsonElement e,int depth,int[] budget) {
        if (e==null || depth>25 || --budget[0]<0) return null;
        if (e.isJsonArray()) {
            for (JsonElement item:e.getAsJsonArray()) {
                JsonElement hit=findList(item,depth+1,budget);
                if (hit!=null) return hit;
            }
        } else if (e.isJsonObject()) {
            JsonObject obj=e.getAsJsonObject();
            for (String k:new String[]{"playlistVideoListRenderer","playlistPanelRenderer"})
                if (obj.has(k)) return obj.get(k);
            for (String k:new String[]{"twoColumnBrowseResultsRenderer","singleColumnBrowseResultsRenderer","tabs","tabRenderer",
                "content","sectionListRenderer","contents","itemSectionRenderer","twoColumnWatchNextResults","playlist"}) {
                if (!obj.has(k)) continue;
                JsonElement hit=findList(obj.get(k),depth+1,budget);
                if (hit!=null) return hit;
            }
        }
        return null;
    }
    private static String text(JsonElement e) {
        String simple=str(e,"simpleText");
        if (!simple.isEmpty()) return simple;
        StringBuilder out=new StringBuilder();
        for (JsonElement run:list(e,"runs")) out.append(str(run,"text"));
        return out.toString();
    }
    private static int time(String s) {
        int seconds=0;
        if (s.matches("(?i)PT(?:\\d{1,3}H)?(?:\\d{1,2}M)?(?:\\d{1,2}S)?")) {
            Matcher m=Pattern.compile("([0-9]+)([HMS])").matcher(s.toUpperCase(Locale.ROOT));
            while (m.find()) seconds+=Integer.parseInt(m.group(1))*("H".equals(m.group(2))?3600:"M".equals(m.group(2))?60:1);
        } else if (s.matches("[0-9]{1,3}(:[0-9]{1,2}){1,2}")) {
            for (String t:s.split(":")) seconds=seconds*60+Integer.parseInt(t);
        }
        return seconds;
    }

    private static String progressive(JsonElement variants) {
        if (variants==null || !variants.isJsonArray()) return "";
        String link="";
        int score=-1;
        for (JsonElement row:variants.getAsJsonArray()) {
            String type=str(row,"content_type");
            String url=str(row,"url");
            if (url.isEmpty() || (!type.isEmpty() && !"video/mp4".equals(type)) || url.contains(".m3u8")) continue;
            int rate=number(str(row,"bitrate"),number(str(row,"width"),0));
            if (rate>score) { link=url; score=rate; }
        }
        return link;
    }

    /** Parse only a post's explicitly ordered media, never other posts in its feed. */
    private static VideoCatalog mixed(URI page,JsonElement root) {
        boolean ig=site(page,"instagram.com","instagr.am");
        JsonArray media;
        if (ig) {
            JsonElement post=get(root,"graphql.shortcode_media");
            if (post==null) post=get(root,"data.xdt_shortcode_media");
            if (post==null) return null;
            String code=str(post,"shortcode");
            if (!code.isEmpty() && !(page.getPath()+"/").contains("/"+code+"/")) return null;
            media=list(post,"edge_sidecar_to_children.edges");
        } else if (site(page,"x.com","twitter.com","cdn.syndication.twimg.com")) {
            media=list(root,"mediaDetails");
        } else return null;
        if (media.size()<2) return null;
        VideoCatalog cat=new VideoCatalog("list",ig?"Instagram 视频合集":"X 视频合集");
        for (JsonElement element:media) {
            int n=++cat.position;
            JsonElement m=ig?get(element,"node"):element;
            if (ig && !"true".equals(str(m,"is_video"))) continue;
            if (!ig && !"video".equals(str(m,"type")) && !"animated_gif".equals(str(m,"type"))) continue;
            String url=ig?first(str(m,"video_url"),progressive(get(m,"video_versions"))):
                    progressive(get(m,"video_info.variants"));
            String cover=ig?str(m,"display_url"):str(m,"media_url_https");
            int duration=ig?number(str(m,"video_duration").split("[.]",2)[0],0):
                    number(str(m,"video_info.duration_millis"),0)/1000;
            cat.add(n,"视频 "+n,duration,https(page,url),https(page,cover),"",false);
        }
        return cat;
    }

    /** A breadcrumb list, homepage links and carousels of suggested posts are not a playlist. */
    static VideoCatalog structured(URI page,String html) {
        String body=html.trim();
        if (body.startsWith("{")) {
            JsonElement root=parseJson(body);
            VideoCatalog media=mixed(page,root);
            return media!=null?media:schema(page,root);
        }
        Matcher m=LD.matcher(html);
        int tries=0;
        while (tries++<20 && m.find()) {
            String json=objectAt(html,m.end());
            if (json==null) continue;
            JsonElement root=parseJson(json);
            VideoCatalog cat=schema(page,root);
            if (cat!=null) return cat;
            for (JsonElement v:list(root,"@graph")) {
                cat=schema(page,v);
                if (cat!=null) return cat;
            }
        }
        if (site(page,"instagram.com","instagr.am","x.com","twitter.com")) {
            m=SCRIPT_JSON.matcher(html);
            tries=0;
            while (tries++<30 && m.find()) {
                String json=objectAt(html,m.end());
                if (json==null) continue;
                VideoCatalog cat=mixed(page,parseJson(json));
                if (cat!=null) return cat;
            }
        }
        return null;
    }

    private static VideoCatalog schema(URI page,JsonElement root) {
        JsonElement data="ItemList".equals(str(root,"@type"))?root:get(root,"mainEntity");
        if (!"ItemList".equals(str(data,"@type"))) return null;
        VideoCatalog cat=new VideoCatalog("list",str(data,"name"));
        boolean media=false;
        for (JsonElement row:list(data,"itemListElement")) {
            int n=number(str(row,"position"),++cat.position);
            JsonElement v=get(row,"item");
            if (v==null) v=row;
            String type=str(v,"@type");
            if ("ImageObject".equals(type) || "AudioObject".equals(type)) media=true;
            if (!"VideoObject".equals(type)) continue;
            media=true;
            String url=https(page,first(str(v,"contentUrl"),str(v,"contentURL"),str(v,"url")));
            if (url.isEmpty() || url.equals(page.toASCIIString())) continue;
            String image=str(v,"thumbnailUrl");
            JsonArray images=list(v,"thumbnailUrl");
            if (image.isEmpty() && images.size()>0) image=str(images.get(0),"");
            cat.add(n,str(v,"name"),time(str(v,"duration")),url,https(page,image),"",false);
        }
        return media?cat:null;
    }
}
