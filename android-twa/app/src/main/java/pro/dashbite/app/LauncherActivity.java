package pro.dashbite.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.browser.customtabs.CustomTabsIntent;

public class LauncherActivity extends Activity {

    private static final String BASE_URL = "https://dashbite.pro";
    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_LOCATION = 1002;
    private static final int REQ_NOTIFICATIONS = 1003;

    private WebView webView;
    private ProgressBar topProgressBar;
    private LinearLayout splashOverlay;
    private LinearLayout errorOverlay;

    private ValueCallback<Uri[]> filePathCallback;
    private GeolocationPermissions.Callback pendingGeoCallback;
    private String pendingGeoOrigin;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable splashFallback = this::hideSplash;
    private boolean splashDismissed = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            getWindow().setStatusBarColor(Color.parseColor("#FF6B35"));
        }

        FrameLayout root = new FrameLayout(this);
        root.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        root.setBackgroundColor(Color.WHITE);

        webView = new WebView(this);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        topProgressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        FrameLayout.LayoutParams progressParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(3)
        );
        progressParams.gravity = Gravity.TOP;
        topProgressBar.setLayoutParams(progressParams);
        topProgressBar.setMax(100);
        topProgressBar.setVisibility(View.GONE);

        splashOverlay = buildSplashOverlay();
        errorOverlay = buildErrorOverlay();

        root.addView(webView);
        root.addView(topProgressBar);
        root.addView(errorOverlay);
        root.addView(splashOverlay);
        setContentView(root);

        configureWebView();
        requestNotificationPermissionIfNeeded();

        mainHandler.postDelayed(splashFallback, 3500);
        loadFromIntent(getIntent(), true);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        loadFromIntent(intent, false);
    }

    private LinearLayout buildSplashOverlay() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setBackgroundColor(Color.WHITE);
        layout.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher);
        LinearLayout.LayoutParams logoParams = new LinearLayout.LayoutParams(dp(92), dp(92));
        logoParams.bottomMargin = dp(16);
        logo.setLayoutParams(logoParams);

        TextView title = new TextView(this);
        title.setText("DashBite");
        title.setTextColor(Color.parseColor("#18181B"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        title.setTypeface(Typeface.DEFAULT_BOLD);

        ProgressBar spinner = new ProgressBar(this);
        LinearLayout.LayoutParams spinParams = new LinearLayout.LayoutParams(dp(28), dp(28));
        spinParams.topMargin = dp(18);
        spinner.setLayoutParams(spinParams);

        layout.addView(logo);
        layout.addView(title);
        layout.addView(spinner);
        return layout;
    }

    private LinearLayout buildErrorOverlay() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setBackgroundColor(Color.WHITE);
        int pad = dp(28);
        layout.setPadding(pad, pad, pad, pad);
        layout.setVisibility(View.GONE);
        layout.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        TextView heading = new TextView(this);
        heading.setText("Connection Problem");
        heading.setTextColor(Color.parseColor("#18181B"));
        heading.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        heading.setTypeface(Typeface.DEFAULT_BOLD);
        heading.setGravity(Gravity.CENTER);

        TextView subtitle = new TextView(this);
        subtitle.setText("Unable to reach DashBite right now. Please check your internet connection and try again.");
        subtitle.setTextColor(Color.parseColor("#64748B"));
        subtitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        subtitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        subParams.topMargin = dp(8);
        subParams.bottomMargin = dp(20);
        subtitle.setLayoutParams(subParams);

        Button retryBtn = new Button(this);
        retryBtn.setText("Try Again");
        retryBtn.setAllCaps(false);
        retryBtn.setTextColor(Color.WHITE);
        retryBtn.setBackgroundColor(Color.parseColor("#EA580C"));
        retryBtn.setPadding(dp(24), dp(12), dp(24), dp(12));
        retryBtn.setOnClickListener(v -> {
            errorOverlay.setVisibility(View.GONE);
            if (webView.getUrl() != null) {
                webView.reload();
            } else {
                webView.loadUrl(BASE_URL + "/");
            }
        });

        layout.addView(heading);
        layout.addView(subtitle);
        layout.addView(retryBtn);
        return layout;
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cookieManager.setAcceptThirdPartyCookies(webView, true);
        }

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) {
                    return false;
                }
                return handleUri(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url == null) return false;
                return handleUri(Uri.parse(url));
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                errorOverlay.setVisibility(View.GONE);
                topProgressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                hideSplash();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                topProgressBar.setVisibility(View.GONE);
                hideSplash();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    CookieManager.getInstance().flush();
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    topProgressBar.setVisibility(View.GONE);
                    hideSplash();
                    errorOverlay.setVisibility(View.VISIBLE);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                topProgressBar.setProgress(newProgress);
                if (newProgress >= 85) {
                    hideSplash();
                }
                if (newProgress >= 100) {
                    topProgressBar.setVisibility(View.GONE);
                }
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                boolean hasFine = checkSelfPermissionCompat(Manifest.permission.ACCESS_FINE_LOCATION);
                boolean hasCoarse = checkSelfPermissionCompat(Manifest.permission.ACCESS_COARSE_LOCATION);
                if (hasFine || hasCoarse) {
                    callback.invoke(origin, true, false);
                    return;
                }
                pendingGeoOrigin = origin;
                pendingGeoCallback = callback;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    requestPermissions(new String[]{
                            Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION
                    }, REQ_LOCATION);
                }
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> callback, FileChooserParams fileChooserParams) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent intent = fileChooserParams.createIntent();
                    startActivityForResult(intent, REQ_FILE_CHOOSER);
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }
        });
    }

    private boolean handleUri(Uri uri) {
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";
        String path = uri.getPath() != null ? uri.getPath() : "";

        if ("dashbite".equals(scheme) && "auth".equals(host)) {
            String appLoginUrl = buildAppLoginUrl(uri);
            webView.loadUrl(appLoginUrl);
            return true;
        }

        if (("https".equals(scheme) || "http".equals(scheme))
                && ("dashbite.pro".equals(host) || "www.dashbite.pro".equals(host))) {
            if ("/auth/google".equals(path) || path.startsWith("/auth/google/redirect")) {
                openGoogleOAuthInCustomTab();
                return true;
            }
            return false;
        }

        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception ignored) {
        }
        return true;
    }

    private void openGoogleOAuthInCustomTab() {
        Uri authUri = Uri.parse(BASE_URL + "/auth/google?app_redirect=1");
        try {
            CustomTabsIntent customTabsIntent = new CustomTabsIntent.Builder()
                    .setToolbarColor(Color.parseColor("#FF6B35"))
                    .setShowTitle(true)
                    .build();
            customTabsIntent.launchUrl(this, authUri);
        } catch (Exception e) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, authUri));
            } catch (Exception ignored) {
            }
        }
    }

    private void loadFromIntent(Intent intent, boolean loadDefaultIfEmpty) {
        Uri data = intent != null ? intent.getData() : null;
        if (data != null) {
            String scheme = data.getScheme() != null ? data.getScheme().toLowerCase() : "";
            String host = data.getHost() != null ? data.getHost().toLowerCase() : "";
            if ("dashbite".equals(scheme) && "auth".equals(host)) {
                webView.loadUrl(buildAppLoginUrl(data));
                return;
            }
            if ("https".equals(scheme) && ("dashbite.pro".equals(host) || "www.dashbite.pro".equals(host))) {
                webView.loadUrl(data.toString());
                return;
            }
            String dataStr = data.toString();
            if (dataStr.startsWith("/")) {
                webView.loadUrl(BASE_URL + dataStr);
                return;
            }
        }
        if (loadDefaultIfEmpty) {
            webView.loadUrl(BASE_URL + "/");
        }
    }

    private String buildAppLoginUrl(Uri deepLink) {
        Uri.Builder builder = Uri.parse(BASE_URL + "/auth/app-login").buildUpon();
        String token = deepLink.getQueryParameter("token");
        String error = deepLink.getQueryParameter("error");
        if (token != null) {
            builder.appendQueryParameter("token", token);
        }
        if (error != null) {
            builder.appendQueryParameter("error", error);
        }
        return builder.build().toString();
    }

    private void hideSplash() {
        if (splashDismissed) return;
        splashDismissed = true;
        mainHandler.removeCallbacks(splashFallback);
        if (splashOverlay != null && splashOverlay.getVisibility() == View.VISIBLE) {
            splashOverlay.animate()
                    .alpha(0f)
                    .setDuration(220)
                    .withEndAction(() -> splashOverlay.setVisibility(View.GONE))
                    .start();
        }
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33 && !checkSelfPermissionCompat("android.permission.POST_NOTIFICATIONS")) {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_NOTIFICATIONS);
        }
    }

    private boolean checkSelfPermissionCompat(String permission) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_LOCATION && pendingGeoCallback != null) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            pendingGeoCallback.invoke(pendingGeoOrigin, granted, false);
            pendingGeoCallback = null;
            pendingGeoOrigin = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER && filePathCallback != null) {
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        mainHandler.removeCallbacks(splashFallback);
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()
        ));
    }
}
