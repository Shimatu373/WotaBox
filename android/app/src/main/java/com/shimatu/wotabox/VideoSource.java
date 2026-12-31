package com.shimatu.wotabox;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;

/** One user-initiated transfer. Redirects and media links go through the same URL checks. */
final class VideoSource {
    static final long LIMIT = 300L * 1024 * 1024;
    private static final int TEXT_LIMIT = 1024 * 1024;
    private static final Pattern BILI = Pattern.compile("^/video/(BV[A-Za-z0-9]{10}|av[0-9]{1,18})(?:/|$)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PART = Pattern.compile("(?:^|&)p=(\\d{1,5})(?:&|$)");
    private static final Pattern TAG = Pattern.compile("(?is)<(meta|video|source)\\b([^>]{1,8192})>");
    private static final Pattern ATTR = Pattern.compile("(?is)\\s+(property|name|content|src)\\s*=\\s*([\"'])(.*?)\\2");
    private volatile boolean cancelled;
    private volatile HttpsURLConnection active;
    private final Progress progress;
    interface Progress { void report(long bytes, long total); }

    VideoSource(Progress progress) { this.progress = progress; }

    static final class Problem extends IOException {
        Problem(String message) { super(message); }
    }

    static URI checked(String input) throws Problem {
        try {
            if (input == null || input.length() > 8192) throw new IllegalArgumentException();
            URI uri = URI.create(input);
            String host = uri.getHost();
            if (!"https".equalsIgnoreCase(uri.getScheme()) || host == null || uri.getRawUserInfo() != null ||
                (uri.getPort() != -1 && uri.getPort() != 443) || host.indexOf('.') < 1 ||
                host.endsWith(".") || host.toLowerCase(Locale.ROOT).matches(".*\\.(local|internal|localhost|home|lan)")) {
                throw new IllegalArgumentException();
            }
            return uri;
        } catch (IllegalArgumentException ex) {
            throw new Problem("请使用公开的 HTTPS 视频链接");
        }
    }

    static boolean publicAddress(InetAddress addr) {
        if (addr.isAnyLocalAddress() || addr.isLoopbackAddress() || addr.isSiteLocalAddress() ||
            addr.isLinkLocalAddress() || addr.isMulticastAddress()) return false;
        byte[] ip = addr.getAddress();
        if (ip.length == 16) return (ip[0] & 0xe0) == 0x20;
        int a = ip[0] & 255, b = ip[1] & 255;
        return a > 0 && a < 224 && !(a == 100 && b >= 64 && b < 128) && !(a == 198 && (b==18 || b==19));
    }

    static String biliId(URI url) {
        String host = url.getHost().toLowerCase(Locale.ROOT);
        if (!host.equals("bilibili.com") && !host.equals("www.bilibili.com") && !host.equals("m.bilibili.com")) return null;
        Matcher m = BILI.matcher(url.getPath());
        if (!m.find()) return null;
        String id = m.group(1);
        return id.regionMatches(true,0,"av",0,2) ? "aid=" + id.substring(2) : "bvid=BV" + id.substring(2);
    }

    static int part(URI url) {
        Matcher m = PART.matcher(url.getRawQuery() == null ? "" : url.getRawQuery());
        return m.find() ? Math.max(1, Integer.parseInt(m.group(1))) : 1;
    }

    /** Read inert metadata only, without invoking scripts or mounting remote HTML. */
    static URI media(URI page, String html) throws Problem {
        Matcher tags = TAG.matcher(html);
        URI fallback = null;
        int count = 0;
        while (tags.find() && count++ < 512) {
            String tag = tags.group(1).toLowerCase(Locale.ROOT);
            String key = "", content = "", src = "";
            Matcher attrs = ATTR.matcher(tags.group(2));
            while (attrs.find()) {
                String name = attrs.group(1).toLowerCase(Locale.ROOT);
                String value = attrs.group(3).trim();
                if (name.equals("content")) content = value;
                else if (name.equals("src")) src = value;
                else key = value.toLowerCase(Locale.ROOT);
            }
            boolean meta = tag.equals("meta");
            if (meta && !(key.equals("og:video") || key.equals("og:video:url") ||
                key.equals("og:video:secure_url") || key.equals("twitter:player:stream"))) continue;
            String value = (meta ? content : src).replace("&amp;", "&").replace("&#38;", "&");
            if (value.isEmpty()) continue;
            try {
                URI candidate = checked(page.resolve(value).toASCIIString());
                String path = candidate.getPath().toLowerCase(Locale.ROOT);
                if (path.matches(".*\\.(mp4|webm|m4v|mov)")) return candidate;
                if (path.matches(".*\\.(m3u8|mpd|m4s|html?|mp3|wav|ogg|aac)")) continue;
                if (fallback == null && !candidate.equals(page)) fallback = candidate;
            } catch (IllegalArgumentException | Problem ignored) { }
        }
        if (fallback != null) return fallback;
        throw new Problem("网页没有提供可直接播放的视频，可改用链接解析下载器");
    }

    void cancel() {
        cancelled = true;
        HttpsURLConnection conn = active;
        if (conn != null) conn.disconnect();
    }

    void check() throws Problem {
        if (cancelled || Thread.currentThread().isInterrupted()) throw new Problem("已取消导入");
    }

    interface Response<T> {
        T receive(URI url, String mime, long size, InputStream stream) throws Exception;
    }

    <T> T get(URI start, boolean biliReferer, Response<T> sink) throws Exception {
        return get(start,biliReferer ? "https://www.bilibili.com/" : null,false,sink);
    }

    <T> T get(URI start, String referer, boolean isEntry, Response<T> sink) throws Exception {
        URI url = start;
        for (int hop = 0; hop <= 5; hop++) {
            check();
            url = checked(url.toASCIIString());
            // Short links can land on a playlist. Dispatch it before normalizing the watch URL.
            if (hop>0 && isEntry && (biliId(url)!=null || VideoCatalog.spacePath(url,1)!=null ||
                    VideoCatalog.playlist(url)!=null)) {
                return sink.receive(url, "", 0, new ByteArrayInputStream(new byte[0]));
            }
            if (isEntry) url=VideoPages.entry(url);
            for (InetAddress ip : InetAddress.getAllByName(url.getHost())) {
                if (!publicAddress(ip)) throw new Problem("仅支持公网视频，不能访问本地地址");
            }
            HttpsURLConnection conn = (HttpsURLConnection) url.toURL().openConnection();
            active = conn;
            try {
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(12000);
                conn.setReadTimeout(20000);
                conn.setUseCaches(false);
                conn.setRequestProperty("Accept-Encoding", "identity");
                conn.setRequestProperty("User-Agent", VideoPages.desktop(url)
                    ? "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 WotaBox/23"
                    : "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36 WotaBox/23");
                if (referer!=null) conn.setRequestProperty("Referer",referer);
                check();
                int status = conn.getResponseCode();
                if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                    String next = conn.getHeaderField("Location");
                    if (next == null) throw new Problem("跳转地址无效");
                    url = url.resolve(next);
                    continue;
                }
                if (status != 200) throw new Problem("视频来源返回 " + status + "，请检查链接或使用下载器");
                String mime = conn.getContentType();
                mime = mime == null ? "" : mime.split(";",2)[0].trim().toLowerCase(Locale.ROOT);
                try (InputStream stream = new BufferedInputStream(conn.getInputStream())) {
                    return sink.receive(url, mime, conn.getContentLengthLong(), stream);
                }
            } finally {
                conn.disconnect();
                active = null;
            }
        }
        throw new Problem("链接跳转次数过多");
    }

    String text(InputStream in) throws IOException {
        return text(in, TEXT_LIMIT);
    }

    String page(InputStream in) throws IOException {
        return text(in, 3 * TEXT_LIMIT);
    }

    private String text(InputStream in, int limit) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16384];
        while (out.size() < limit) {
            check();
            int n = in.read(buffer, 0, Math.min(buffer.length, limit-out.size()));
            if (n < 0) break;
            out.write(buffer,0,n);
        }
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    static void requireMediaType(String mime) throws Problem {
        if (mime.startsWith("image/") || mime.startsWith("audio/") || mime.startsWith("text/") ||
                mime.contains("json") || mime.contains("mpegurl") || mime.equals("application/pdf") ||
                mime.equals("application/zip") || mime.equals("application/dash+xml")) {
            throw new Problem("解析结果不是可直接播放的视频文件");
        }
    }

    static String format(byte[] data, int length) throws Problem {
        if (length>=12 && data[4]=='f' && data[5]=='t' && data[6]=='y' && data[7]=='p') return "mp4";
        if (length>=4 && data[0]==0x1a && data[1]==0x45 && (data[2]&255)==0xdf && (data[3]&255)==0xa3) return "webm";
        throw new Problem("未检测到 MP4 或 WebM 视频，请检查文件类型");
    }

    String copy(InputStream in, long size, File dest) throws IOException {
        if (size > LIMIT) throw new Problem("单条导入上限为 300 MB，请选较低画质或用本地视频");
        byte[] buf = new byte[65536];
        long read = 0, last = 0;
        try (OutputStream out = new BufferedOutputStream(new FileOutputStream(dest))) {
            int header = 0;
            while (header < 12) {
                check();
                int n = in.read(buf,header,12-header);
                if (n < 0) break;
                header += n;
            }
            String format = format(buf,header);
            out.write(buf,0,header);
            read = header;
            while (true) {
                check();
                int n = in.read(buf);
                if (n < 0) break;
                if (read + n > LIMIT) throw new Problem("视频超过 300 MB，请选择较低画质");
                read += n;
                out.write(buf,0,n);
                long now = System.nanoTime();
                if (last == 0 || now-last > 250000000L) {
                    progress.report(read,size);
                    last = now;
                }
            }
            check();
            if (size>0 && read!=size) throw new Problem("视频没有下载完整，请重试");
            progress.report(read, size);
            return format;
        }
    }
}
