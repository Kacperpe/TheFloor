package pl.kacperpe.podloga;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

import org.json.JSONObject;

/** Cienka powłoka: cała gra siedzi w assets i działa bez internetu. */
public class MainActivity extends Activity {
    private static final String HOST = "podloga.local";
    private static final int WYBOR_ZDJEC = 1;
    private WebView web;
    private ValueCallback<Uri[]> wybor;
    private Siec siec;
    private WifiManager.MulticastLock blokada;

    @Override
    protected void onCreate(Bundle stan) {
        super.onCreate(stan);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xFF1C1440);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);

        siec = new Siec((typ, dane) -> runOnUiThread(() -> web.evaluateJavascript(
                "window.naSiec&&window.naSiec(" + JSONObject.quote(typ) + "," + JSONObject.quote(dane) + ")", null)));
        web.addJavascriptInterface(new MostSieci(), "Siec");
        web.addJavascriptInterface(new MostTelefonu(), "Telefon");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String p = u.getPath() == null ? "" : u.getPath().substring(1);
                try {
                    return new WebResourceResponse(typ(p), tekst(p) ? "utf-8" : null, getAssets().open(p));
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                            new ByteArrayInputStream(new byte[0]));
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost());
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (wybor != null) wybor.onReceiveValue(null);
                wybor = cb;
                String[] typy = p.getAcceptTypes();
                boolean zdjecia = typy.length > 0 && typy[0].startsWith("image");
                Intent i = new Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(zdjecia ? "image/*" : "*/*")
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, zdjecia);
                try {
                    startActivityForResult(i, WYBOR_ZDJEC);
                } catch (Exception e) {
                    wybor = null;
                    return false;
                }
                return true;
            }

            @Override
            public boolean onJsAlert(WebView v, String url, String tresc, JsResult w) {
                new AlertDialog.Builder(MainActivity.this).setMessage(tresc)
                        .setPositiveButton("OK", null)
                        .setOnDismissListener(d -> w.confirm()).show();
                return true;
            }
        });

        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    /** Dwa telefony: wywołania z siec.js. */
    private class MostSieci {
        @JavascriptInterface
        public void zaloz(String nazwa) {
            // bez tej blokady część telefonów nie odbiera rozgłoszeń, czyli nie widać założonej gry
            if (blokada == null) {
                WifiManager w = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
                if (w != null) {
                    blokada = w.createMulticastLock("podloga");
                    blokada.setReferenceCounted(false);
                }
            }
            if (blokada != null) blokada.acquire();
            siec.zaloz(nazwa);
        }

        @JavascriptInterface
        public void szukaj() {
            siec.szukaj();
        }

        @JavascriptInterface
        public void dolacz(String adres) {
            siec.dolacz(adres);
        }

        @JavascriptInterface
        public void wyslij(String m) {
            siec.wyslij(m);
        }

        @JavascriptInterface
        public void zamknij() {
            siec.zamknij();
            if (blokada != null && blokada.isHeld()) blokada.release();
        }
    }

    /** Wersja, linki i pliki talii: wywołania z dodatki.js. */
    private class MostTelefonu {
        private StringBuilder plik = new StringBuilder();

        @JavascriptInterface
        public String wersja() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "0";
            }
        }

        @JavascriptInterface
        public void otworz(String url) {
            if (!url.startsWith("https://github.com/Kacperpe/TheFloor/")) return;
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception e) {
                    toast("Nie mogę otworzyć przeglądarki.");
                }
            });
        }

        @JavascriptInterface
        public void plikStart() {
            plik = new StringBuilder();
        }

        @JavascriptInterface
        public void plikCzesc(String s) {
            plik.append(s);
        }

        /** Zapisuje talię w Pobranych i otwiera systemowe „Udostępnij”. */
        @JavascriptInterface
        public void plikWyslij(String nazwa) {
            byte[] b = plik.toString().getBytes(StandardCharsets.UTF_8);
            plik = new StringBuilder();
            if (Build.VERSION.SDK_INT < 29) {
                toast("Wysyłanie talii wymaga Androida 10 lub nowszego.");
                return;
            }
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, nazwa);
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) throw new IOException();
                try (OutputStream o = getContentResolver().openOutputStream(u)) {
                    if (o == null) throw new IOException();
                    o.write(b);
                }
                Intent i = new Intent(Intent.ACTION_SEND).setType("application/json")
                        .putExtra(Intent.EXTRA_STREAM, u)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> {
                    toast("Zapisano w Pobranych");
                    startActivity(Intent.createChooser(i, "Wyślij talię"));
                });
            } catch (Exception e) {
                toast("Nie udało się zapisać talii.");
            }
        }
    }

    private void toast(String t) {
        runOnUiThread(() -> Toast.makeText(this, t, Toast.LENGTH_LONG).show());
    }

    private static boolean tekst(String p) {
        return p.endsWith(".html") || p.endsWith(".js") || p.endsWith(".css") || p.endsWith(".svg");
    }

    private static String typ(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    @Override
    protected void onActivityResult(int kod, int wynik, Intent dane) {
        super.onActivityResult(kod, wynik, dane);
        if (kod != WYBOR_ZDJEC || wybor == null) return;
        Uri[] u = null;
        if (wynik == RESULT_OK && dane != null) {
            if (dane.getClipData() != null) {
                u = new Uri[dane.getClipData().getItemCount()];
                for (int i = 0; i < u.length; i++) u[i] = dane.getClipData().getItemAt(i).getUri();
            } else if (dane.getData() != null) {
                u = new Uri[]{dane.getData()};
            }
        }
        wybor.onReceiveValue(u);
        wybor = null;
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.naWstecz ? window.naWstecz() : false", w -> {
            if (!"true".equals(w)) finish();
        });
    }

    @Override
    protected void onDestroy() {
        siec.zamknij();
        super.onDestroy();
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("pauza()", null);
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }
}
