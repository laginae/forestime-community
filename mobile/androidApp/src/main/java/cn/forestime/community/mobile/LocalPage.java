package cn.forestime.community.mobile;
// SPDX-License-Identifier: MPL-2.0

import android.app.Activity;
import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.net.Uri;
import android.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

/** 应用没有 INTERNET 权限。这里还会逐项限制 WebView 的协议、域、方法、目录与文件格式。 */
final class LocalPage extends WebViewClient {
    static final String ORIGIN="https://mobile.community.forestime.invalid", START=ORIGIN+"/www/index.html";
    private final MainActivity owner;
    private final AssetManager files;
    private final String nonce=UUID.randomUUID().toString();
    LocalPage(MainActivity owner){this.owner=owner;this.files=owner.getAssets();}
    @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest r){
        // 不交给外部浏览器，也不允许在此 WebView 内跳去新的 HTML 主文档。
        return !r.isForMainFrame()||!START.equals(r.getUrl().toString());
    }
    @Override public void onPageStarted(WebView v,String u,Bitmap icon){
        owner.closeBridge();
        if(!START.equals(u)){v.stopLoading();owner.errorPage();}
    }
    @Override public void onPageFinished(WebView v,String u){
        if(START.equals(u)&&START.equals(v.getUrl()))owner.connect(v,nonce);
    }
    @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error){
        if(request.isForMainFrame())owner.errorPage();
    }
    @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse error){
        if(req.isForMainFrame())owner.errorPage();
    }
    @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail reason){
        owner.rendererGone(view);return true;
    }
    private static String contentType(String path){
        if(path.endsWith(".html"))return "text/html";
        if(path.endsWith(".js")||path.endsWith(".mjs"))return "text/javascript";
        if(path.endsWith(".css"))return "text/css";
        if(path.endsWith(".json"))return "application/json";
        if(path.endsWith(".webmanifest"))return "application/manifest+json";
        if(path.endsWith(".jpg")||path.endsWith(".jpeg"))return "image/jpeg";
        if(path.endsWith(".svg"))return "image/svg+xml";
        if(path.endsWith(".png"))return "image/png";
        if(path.endsWith(".webp"))return "image/webp";
        if(path.endsWith(".wav"))return "audio/wav";
        if(path.endsWith(".ogg"))return "audio/ogg";
        if(path.endsWith(".woff2"))return "font/woff2";
        if(path.endsWith(".txt"))return "text/plain";
        return null;
    }
    private static WebResourceResponse blocked(){
        return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
        Uri uri=req.getUrl();
        String path=uri.getEncodedPath();
        if(!"GET".equals(req.getMethod())||!"https".equals(uri.getScheme())||!"mobile.community.forestime.invalid".equals(uri.getEncodedAuthority())||
           path==null||path.length()>256||!path.matches("/www/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9][A-Za-z0-9._-]*")||
           (req.isForMainFrame()&&!START.equals(uri.toString())))return blocked();
        String mime=contentType(path);
        if(mime==null)return blocked();
        String encoding=(mime.startsWith("text/")||mime.contains("json")||mime.contains("xml"))?"UTF-8":null;
        Map<String,String> headers=new HashMap<>();
        headers.put("Cache-Control","no-store");
        headers.put("X-Content-Type-Options","nosniff");
        headers.put("Referrer-Policy","no-referrer");
        headers.put("Content-Security-Policy","default-src 'self'; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'none'; connect-src 'self'; form-action 'none'; frame-ancestors 'self'; base-uri 'none'");
        try{
            InputStream input;
            if(path.equals("/www/native-port.js")){
                String source;
                try(InputStream stream=files.open("native-port.js")){
                    source=new String(read(stream,8192),StandardCharsets.UTF_8).replace("{{channel}}",nonce);
                }
                input=new ByteArrayInputStream(source.getBytes(StandardCharsets.UTF_8));
            }else if(path.equals("/www/index.html")){
                String html;
                try(InputStream stream=files.open("www/index.html")){
                    html=new String(read(stream,2*1024*1024),StandardCharsets.UTF_8);
                }
                input=new ByteArrayInputStream(html.replace("</head>","<script src=\"native-port.js\"></script></head>").getBytes(StandardCharsets.UTF_8));
            }else input=files.open(path.substring(1),AssetManager.ACCESS_STREAMING);
            return new WebResourceResponse(mime,encoding,200,"OK",headers,input);
        }catch(IOException|RuntimeException ex){return blocked();}
    }
    static byte[] read(InputStream source,int limit)throws IOException{
        if(source==null)throw new IOException();
        ByteArrayOutputStream data=new ByteArrayOutputStream();
        byte[] block=new byte[16384];
        for(int n;(n=source.read(block))!=-1;){
            if(n>limit-data.size())throw new IOException("Too large");
            data.write(block,0,n);
        }
        return data.toByteArray();
    }
}
