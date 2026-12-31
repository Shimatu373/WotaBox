package com.shimatu.wotabox;

import android.app.Activity;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.database.Cursor;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.net.URI;
import java.net.SocketTimeoutException;
import java.util.UUID;
import java.util.concurrent.*;
import org.json.JSONArray;
import org.json.JSONObject;

/** Public links and explicit Android sharing. No account data, broad storage permission or remote resolver. */
@CapacitorPlugin(name = "WotaVideo")
public class WotaVideo extends Plugin {
    private static final String DOWNLOADER = "com.videodl.app";
    private final ExecutorService workers = Executors.newFixedThreadPool(2);
    private final ConcurrentMap<String,VideoSource> jobs = new ConcurrentHashMap<>();
    private final ConcurrentMap<String,File> ready = new ConcurrentHashMap<>();
    private volatile String pickerId;
    private File directory;

    @Override public void load() {
        directory = new File(getContext().getCacheDir(), "wota-compare");
        directory.mkdirs();
        File[] files = directory.listFiles();
        if (files != null) for (File f : files) {
            if (f.getName().startsWith("compare-")) f.delete();
        }
    }

    private Intent share(String url) {
        return new Intent(Intent.ACTION_SEND).setType("text/plain").setPackage(DOWNLOADER)
                .putExtra(Intent.EXTRA_TEXT, url);
    }

    @PluginMethod public void support(PluginCall call) {
        JSObject result = new JSObject();
        result.put("installed", share("").resolveActivity(getContext().getPackageManager()) != null);
        call.resolve(result);
    }

    @PluginMethod public void send(PluginCall call) {
        try {
            String url = VideoSource.checked(call.getString("url")).toASCIIString();
            getBridge().executeOnMainThread(() -> {
                try {
                    getActivity().startActivity(share(url));
                    call.resolve();
                } catch (RuntimeException ex) {
                    call.reject("未能打开链接解析下载器，请确认已安装并启用", "MISSING");
                }
            });
        } catch (VideoSource.Problem e) { call.reject(e.getMessage()); }
    }

    @PluginMethod public void pick(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("video/*")
            .addCategory(Intent.CATEGORY_OPENABLE);
        if (Build.VERSION.SDK_INT >= 26) {
            intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUri(
                "com.android.externalstorage.documents","primary:Download/链接解析下载器"));
        }
        if (intent.resolveActivity(getContext().getPackageManager()) == null) {
            call.reject("请用「本地」选取下载好的视频");
            return;
        }
        if (pickerId!=null) { call.reject("请先完成上一次选择"); return; }
        pickerId=call.getString("id","");
        try {
            startActivityForResult(call, intent, "picked");
        } catch (RuntimeException ex) {
            pickerId=null;
            call.reject("请用「本地」选取下载好的视频");
        }
    }

    @ActivityCallback private void picked(PluginCall call, ActivityResult result) {
        String id = pickerId;
        pickerId = null;
        if (call == null) return;
        if (!call.getString("id","").equals(id)) { call.reject("已取消选择", "CANCELLED"); return; }
        Uri uri = result.getData()==null ? null : result.getData().getData();
        if (result.getResultCode()!=Activity.RESULT_OK || uri==null) {
            call.reject("未选择视频", "CANCELLED"); return;
        }
        if (!"content".equals(uri.getScheme())) { call.reject("请选择设备中的视频文件"); return; }
        run(call, uri);
    }

    @PluginMethod public void resolve(PluginCall call) { run(call,null); }

    private void run(PluginCall call, Uri picked) {
        String id = call.getString("id","");
        if (!id.matches("[AB]-[0-9]{1,18}") || jobs.size()>=2 || ready.size()>=2) {
            call.reject("请等当前导入完成后重试"); return;
        }
        VideoSource job = new VideoSource((bytes,total) -> {
            JSObject info = new JSObject();
            info.put("id",id); info.put("bytes",bytes); info.put("total",total);
            notifyListeners("progress",info);
        });
        if (jobs.putIfAbsent(id,job)!=null) { call.reject("已在导入"); return; }
        workers.execute(() -> {
            File tmp = null;
            try {
                tmp = File.createTempFile("compare-", ".part", directory);
                String[] info;
                if (picked==null) {
                    Result result=download(job,VideoSource.checked(call.getString("url")),tmp,
                        Boolean.TRUE.equals(call.getBoolean("episode")),call.getString("cid",""));
                    job.check();
                    if (result.directory!=null) {
                        JSObject data=new JSObject();
                        data.put("catalog", new JSONObject(result.directory.result().toString()));
                        call.resolve(data);
                        return;
                    }
                    info=result.file;
                } else info=selected(job,picked,tmp);
                job.check();
                verifyTrack(tmp);
                job.check();
                File target = new File(directory,"compare-"+UUID.randomUUID()+"."+info[1]);
                if (!tmp.renameTo(target)) throw new IOException();
                ready.put(id,target);
                try { job.check(); }
                catch (VideoSource.Problem e) {
                    ready.remove(id,target);
                    target.delete();
                    throw e;
                }
                JSObject data = new JSObject();
                data.put("path",target.getAbsolutePath());
                data.put("name",info[0]);
                data.put("type","video/"+info[1]);
                data.put("bytes",target.length());
                call.resolve(data);
            } catch (VideoSource.Problem e) { call.reject(e.getMessage()); }
            catch (SocketTimeoutException e) { call.reject("连接超时，请检查网络或换用下载器"); }
            catch (Exception e) {
                call.reject(picked==null ? "视频读取失败，请检查网络、可用空间或换用下载器" : "文件读取失败，请用「本地」重新选择");
            } finally {
                if (tmp!=null) tmp.delete();
                jobs.remove(id,job);
            }
        });
    }

    private String[] selected(VideoSource job, Uri uri, File file) throws IOException {
        String title = "已下载的视频";
        long size = -1;
        try (Cursor cursor = getContext().getContentResolver().query(uri,
                new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE}, null,null,null)) {
            if (cursor!=null && cursor.moveToFirst()) {
                if (!cursor.isNull(0)) title = cursor.getString(0);
                if (!cursor.isNull(1)) size = cursor.getLong(1);
            }
        } catch (RuntimeException ignored) { }
        try (InputStream stream = getContext().getContentResolver().openInputStream(uri)) {
            if (stream == null) throw new IOException();
            return new String[]{title,job.copy(stream,size,file)};
        }
    }

    /** ftyp/EBML, an extension or a reported MIME type alone cannot distinguish audio from video. */
    private static void verifyTrack(File file) throws VideoSource.Problem {
        MediaExtractor extractor = new MediaExtractor();
        try {
            extractor.setDataSource(file.getAbsolutePath());
            for (int i=0; i<extractor.getTrackCount(); i++) {
                MediaFormat track=extractor.getTrackFormat(i);
                String mime=track.getString(MediaFormat.KEY_MIME);
                if (mime==null || !mime.startsWith("video/") ||
                        track.getInteger(MediaFormat.KEY_WIDTH)<=0 || track.getInteger(MediaFormat.KEY_HEIGHT)<=0) continue;
                extractor.selectTrack(i);
                long first=extractor.getSampleTime();
                // Album artwork may look like an image track. Look for an actual timed sequence.
                for (int n=0; n<8 && extractor.advance(); n++) {
                    if (first>=0 && extractor.getSampleTime()>first) return;
                }
                extractor.unselectTrack(i);
            }
        } catch (IOException | RuntimeException ignored) {
            throw new VideoSource.Problem("视频轨道无法读取，文件可能损坏或格式不兼容");
        } finally {
            extractor.release();
        }
        throw new VideoSource.Problem("未检测到连续视频画面，无法导入音频、图片或空视频");
    }

    private static final class Result {
        final VideoCatalog directory;
        final String[] file;
        Result(VideoCatalog value) { directory=value; file=null; }
        Result(String[] value) { directory=null; file=value; }
    }

    private Result directoryOrBili(VideoSource job, URI link, File file, boolean episode, String cid) throws Exception {
        if (VideoSource.biliId(link)!=null) return bilibili(job,link,file,episode,cid);
        if (VideoCatalog.spacePath(link,1)!=null) {
            VideoCatalog directory=VideoCatalog.space(link,path -> {
                job.check();
                return com.google.gson.JsonParser.parseString(
                    biliData(job,path,"https://space.bilibili.com"+link.getPath()).toString()).getAsJsonObject();
            });
            return new Result(directory);
        }
        URI playlist=VideoCatalog.playlist(link);
        if (playlist!=null) return job.get(playlist,false,(url,mime,length,in) ->
            new Result(VideoCatalog.youtube(link,job.page(in))));
        return null;
    }

    private Result download(VideoSource job, URI link, File file, boolean episode, String cid) throws Exception {
        Result direct=directoryOrBili(job,link,file,episode,cid);
        if (direct!=null) return direct;
        return job.get(link,null,true,(url,mime,length,in) -> {
            Result redirected=directoryOrBili(job,url,file,episode,cid);
            if (redirected!=null) return redirected;
            if (mime.equals("text/html") || mime.equals("application/xhtml+xml") || mime.contains("json")) {
                String body=job.page(in);
                if (!episode) {
                    VideoCatalog directory=VideoCatalog.structured(url,body);
                    if (directory!=null) return new Result(directory);
                }
                VideoPages page;
                try {
                    page=VideoPages.parse(url,body);
                } catch (VideoSource.Problem e) {
                    URI details=VideoPages.details(url);
                    if (details==null) details=VideoPages.details(link);
                    if (details==null) throw e;
                    URI metadata=details;
                    String response=job.get(metadata,"https://"+url.getHost()+"/",false,
                        (endpoint,m,len,stream) -> {
                            if (!endpoint.getHost().equalsIgnoreCase(metadata.getHost())) throw new IOException();
                            return job.page(stream);
                        });
                    if (!episode) {
                        VideoCatalog directory=VideoCatalog.structured(metadata,response);
                        if (directory!=null) return new Result(directory);
                    }
                    page=VideoPages.parse(metadata,response);
                }
                return new Result(fetchCandidates(job,file,url,page));
            }
            VideoSource.requireMediaType(mime);
            String name = url.getPath().substring(url.getPath().lastIndexOf('/')+1);
            return new Result(new String[]{name.isEmpty() ? url.getHost() : name,job.copy(in,length,file)});
        });
    }

    private String[] fetchCandidates(VideoSource job, File file, URI page, VideoPages sources) throws Exception {
        IOException last = new VideoSource.Problem("未能读取该视频，可换用下载器解析");
        int attempts=0;
        for (URI media : sources.urls()) {
            job.check();
            if (++attempts>3) break;
            try {
                return job.get(media,"https://"+page.getHost()+"/",false,(actual,mime,length,in) -> {
                    VideoSource.requireMediaType(mime);
                    return new String[]{sources.title(),job.copy(in,length,file)};
                });
            } catch (IOException e) {
                last=e;
                // Do not repeatedly download a large, incomplete file.
                if (file.length()>1048576) break;
            }
        }
        throw last;
    }

    private JSONObject biliData(VideoSource job, String path) throws Exception {
        return biliData(job,path,"https://www.bilibili.com/");
    }

    private JSONObject biliData(VideoSource job, String path, String origin) throws Exception {
        return job.get(new URI("https://api.bilibili.com/x/"+path),origin,false,(url,mime,size,in) -> {
            if (!"api.bilibili.com".equalsIgnoreCase(url.getHost())) throw new IOException();
            JSONObject response = new JSONObject(job.page(in));
            JSONObject data = response.optJSONObject("data");
            if (response.optInt("code",-1)!=0 || data==null) {
                throw new VideoSource.Problem("B 站暂未提供公开播放信息，可改用下载器");
            }
            return data;
        });
    }

    private Result bilibili(VideoSource job, URI url, File file, boolean episode, String expected) throws Exception {
        String id = VideoSource.biliId(url);
        JSONObject data = biliData(job,"web-interface/view?"+id);
        VideoCatalog directory=VideoCatalog.bili(url,
            com.google.gson.JsonParser.parseString(data.toString()).getAsJsonObject(),episode);
        if (directory!=null) return new Result(directory);
        int page = VideoSource.part(url);
        JSONArray pages = data.optJSONArray("pages");
        JSONObject part = pages == null ? null : pages.optJSONObject(page-1);
        // The uploader may have reordered parts since this catalog was opened.
        if (episode && !expected.isEmpty() && pages!=null) {
            for (int i=0;i<pages.length();i++) {
                JSONObject candidate=pages.optJSONObject(i);
                if (candidate!=null && expected.equals(candidate.optString("cid"))) {
                    part=candidate;
                    page=i+1;
                    break;
                }
            }
        }
        if (part==null && page!=1) throw new VideoSource.Problem("未找到指定的 B 站分 P");
        long cid = part==null ? data.optLong("cid") : part.optLong("cid");
        if (episode && !expected.isEmpty() && !Long.toString(cid).equals(expected))
            throw new VideoSource.Problem("合集已更新，未找到这集，请重新解析合集");
        if (cid<=0) throw new VideoSource.Problem("没有可导入的 B 站视频分段");
        String title = data.optString("title","B 站视频") + (pages!=null && pages.length()>1 ? " P"+page : "");
        JSONObject player = biliData(job,"player/playurl?"+id+"&cid="+cid+"&fnval=1&fnver=0&qn=64&platform=html5");
        JSONArray files = player.optJSONArray("durl");
        if (files==null || files.length()!=1 || player.optBoolean("is_preview")) {
            throw new VideoSource.Problem("没有可直接导入的单文件 MP4，请使用下载器选择视频");
        }
        String media = files.getJSONObject(0).getString("url").replaceFirst("^http://","https://");
        return job.get(VideoSource.checked(media),true,(actual,mime,length,in) -> {
            VideoSource.requireMediaType(mime);
            return new Result(new String[]{title,job.copy(in,length,file)});
        });
    }

    @PluginMethod public void cancel(PluginCall call) {
        String id = call.getString("id","");
        if (id.equals(pickerId)) pickerId=null;
        VideoSource job = jobs.get(id);
        if (job != null) job.cancel();
        release(call);
    }

    @PluginMethod public void release(PluginCall call) {
        File target = ready.remove(call.getString("id",""));
        if (target!=null) target.delete();
        call.resolve();
    }

    @Override protected void handleOnDestroy() {
        for (VideoSource job : jobs.values()) job.cancel();
        workers.shutdownNow();
        for (File file : ready.values()) file.delete();
        ready.clear();
    }
}
