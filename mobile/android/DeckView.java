package com.t3tools.t3code.preview;

import android.content.Context;
import android.net.Uri;
import android.webkit.*;
import java.io.*;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

// The WebView never receives the T3 address, authorization data or a filesystem URL.
// Give each view a different, non-routable origin and intercept every resource locally.
public final class DeckView extends WebView {
    private final String origin = "https://" + UUID.randomUUID() + ".invalid";
    private volatile File file;

    @SuppressWarnings("SetJavaScriptEnabled")
    public DeckView(Context context) {
        super(context);
        WebSettings s = getSettings();
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setTextZoom(100);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setSupportZoom(true);
        s.setUseWideViewPort(true);
        setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return resource(r.getUrl(),r.getMethod());
            }
        });
    }

    public void present(String uri, boolean zh) {
        if (uri == null) return;
        Uri local = Uri.parse(uri);
        if (!"file".equals(local.getScheme()) || local.getPath() == null) return;
        file = new File(local.getPath());
        loadUrl(origin + "/viewer.html" + (zh ? "#zh" : "#en"));
    }

    private WebResourceResponse response(int status, String type, InputStream body) {
        Map<String,String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        headers.put("X-Content-Type-Options", "nosniff");
        headers.put("Content-Security-Policy", "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src blob: data:; font-src 'self' blob:; base-uri 'none'; form-action 'none'");
        return new WebResourceResponse(type,type.startsWith("text/") ? "UTF-8" : null,
            status,status == 200 ? "OK" : "Unavailable",headers,body);
    }

    private WebResourceResponse resource(Uri url, String method) {
        String path = url.getEncodedPath();
        try {
            if ("GET".equals(method) && path != null && (origin+path).equals(url.toString().split("#",2)[0])) {
                if (path.equals("/slides.pptx")) return presentation(file);
                if (path.equals("/viewer.html") || path.equals("/viewer.js") ||
                    path.matches("/assets/[A-Za-z0-9_][A-Za-z0-9_.-]*\\.(js|wasm|zst)")) {
                    String type = path.endsWith(".js") ? "text/javascript" :
                        path.endsWith(".wasm") ? "application/wasm" :
                        path.endsWith(".html") ? "text/html" : "application/octet-stream";
                    return response(200,type,getContext().getAssets().open("t3slides"+path));
                }
            }
        } catch (Exception ignored) { }
        return response(404,"text/plain",new ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse presentation(File input) throws IOException {
        File f = input.getCanonicalFile();
        String root = new File(getContext().getCacheDir(),"t3-attachment-downloads").getCanonicalPath();
        if (!f.getPath().startsWith(root + File.separator) || !f.getName().equals("preview.pptx") || !f.isFile())
            throw new IOException();
        if (f.length() > (64L<<20)) return response(413,"text/plain",null);
        // Never unpack untrusted entry names to disk. Reject large or malformed decks before WASM.
        try (ZipFile archive = new ZipFile(f)) {
            if (archive.size() > 12000) return response(413,"text/plain",null);
            if (archive.getEntry("[Content_Types].xml")==null || archive.getEntry("ppt/presentation.xml")==null)
                throw new IOException();
            long total=0;
            int slides=0;
            Enumeration<? extends ZipEntry> entries=archive.entries();
            while(entries.hasMoreElements()) {
                ZipEntry entry=entries.nextElement();
                long bytes=entry.getSize();
                if (bytes<0 || bytes>(64L<<20) || (total+=bytes)>(256L<<20)) return response(413,"text/plain",null);
                if (entry.getName().matches("ppt/slides/slide[0-9]+\\.xml") && ++slides>500)
                    return response(413,"text/plain",null);
            }
        }
        return response(200,"application/octet-stream",new FileInputStream(f));
    }
}
