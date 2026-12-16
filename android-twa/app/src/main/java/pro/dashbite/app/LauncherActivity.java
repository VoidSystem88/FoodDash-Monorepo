package pro.dashbite.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;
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

    private static final long MIN_SPLASH_MS = 950L;

    private WebView webView;
    private ProgressBar topProgressBar;
    private FrameLayout splashOverlay;
    private LinearLayout errorOverlay;
    private LinearLayout offlineBanner;
    private ConnectivityManager connectivityManager;
    private ConnectivityManager.NetworkCallback networkCallback;

    private ValueCallback<Uri[]> filePathCallback;
    private GeolocationPermissions.Callback pendingGeoCallback;
    private String pendingGeoOrigin;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable splashFallback = this::dismissSplashNow;
    private final Runnable delayedSplashHide = this::dismissSplashNow;
    private long splashShownAtMs = 0L;
    private boolean splashDismissed = false;
    private boolean hasLoadedAnyPage = false;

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
        splashShownAtMs = System.currentTimeMillis();
        errorOverlay = buildErrorOverlay();
        offlineBanner = buildOfflineBanner();

        root.addView(webView);
        root.addView(topProgressBar);
        root.addView(offlineBanner);
        root.addView(errorOverlay);
        root.addView(splashOverlay);
        setContentView(root);

        configureWebView();
        requestNotificationPermissionIfNeeded();
        registerNetworkMonitor();

        mainHandler.postDelayed(splashFallback, 3500);
        if (!isNetworkAvailable()) {
            updateConnectivityUi(false);
        }
        loadFromIntent(getIntent(), true);
    }

    @Override
    protected void onResume() {
        super.onResume();
        updateConnectivityUi(isNetworkAvailable());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        loadFromIntent(intent, false);
    }

    private FrameLayout buildSplashOverlay() {
        FrameLayout container = new FrameLayout(this);
        container.setBackgroundColor(Color.WHITE);
        container.setClickable(true);
        container.setFocusable(true);
        container.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        ImageView illustration = new ImageView(this);
        illustration.setImageResource(R.drawable.loading_screen);
        illustration.setScaleType(ImageView.ScaleType.CENTER_CROP);
        illustration.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        illustration.setAlpha(0.75f);
        illustration.setScaleX(1.04f);
        illustration.setScaleY(1.04f);
        illustration.animate()
                .alpha(1f)
                .scaleX(1f)
                .scaleY(1f)
                .setDuration(480)
                .setInterpolator(new DecelerateInterpolator())
                .start();
        container.addView(illustration);

        LinearLayout pill = new LinearLayout(this);
        pill.setOrientation(LinearLayout.HORIZONTAL);
        pill.setGravity(Gravity.CENTER_VERTICAL);
        pill.setPadding(dp(16), dp(9), dp(18), dp(9));

        GradientDrawable pillBg = new GradientDrawable();
        pillBg.setColor(Color.parseColor("#F2FFFFFF"));
        pillBg.setCornerRadius(dp(99));
        pillBg.setStroke(dp(1), Color.parseColor("#FFE4D6"));
        pill.setBackground(pillBg);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            pill.setElevation(dp(6));
        }

        ProgressBar spinner = new ProgressBar(this);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            spinner.setIndeterminateTintList(ColorStateList.valueOf(Color.parseColor("#EA580C")));
        }
        LinearLayout.LayoutParams spinParams = new LinearLayout.LayoutParams(dp(18), dp(18));
        spinParams.rightMargin = dp(10);
        spinner.setLayoutParams(spinParams);

        TextView label = new TextView(this);
        label.setText("Loading DashBite...");
        label.setTextColor(Color.parseColor("#18181B"));
        label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        label.setTypeface(Typeface.DEFAULT_BOLD);

        pill.addView(spinner);
        pill.addView(label);

        FrameLayout.LayoutParams pillParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        pillParams.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        pillParams.bottomMargin = dp(38);
        pill.setLayoutParams(pillParams);
        pill.setAlpha(0f);
        pill.setTranslationY(dp(10));
        pill.animate()
                .alpha(1f)
                .translationY(0f)
                .setStartDelay(120)
                .setDuration(360)
                .setInterpolator(new DecelerateInterpolator())
                .start();

        container.addView(pill);
        return container;
    }

    private LinearLayout buildOfflineBanner() {
        LinearLayout wrapper = new LinearLayout(this);
        wrapper.setOrientation(LinearLayout.HORIZONTAL);
        wrapper.setGravity(Gravity.CENTER_VERTICAL);
        wrapper.setPadding(dp(14), dp(10), dp(14), dp(10));
        wrapper.setVisibility(View.GONE);
        wrapper.setClickable(true);

        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(Color.WHITE);
        cardBg.setCornerRadius(dp(16));
        cardBg.setStroke(dp(1), Color.parseColor("#FDBA74"));
        wrapper.setBackground(cardBg);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            wrapper.setElevation(dp(10));
        }

        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        params.gravity = Gravity.TOP;
        params.setMargins(dp(12), dp(12), dp(12), 0);
        wrapper.setLayoutParams(params);

        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.no_connection_icon);
        icon.setScaleType(ImageView.ScaleType.FIT_CENTER);
        LinearLayout.LayoutParams iconParams = new LinearLayout.LayoutParams(dp(36), dp(36));
        iconParams.rightMargin = dp(10);
        icon.setLayoutParams(iconParams);

        LinearLayout textCol = new LinearLayout(this);
        textCol.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams textParams = new LinearLayout.LayoutParams(
                0,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                1f
        );
        textCol.setLayoutParams(textParams);

        TextView title = new TextView(this);
        title.setText("No Connection");
        title.setTextColor(Color.parseColor("#18181B"));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        title.setTypeface(Typeface.DEFAULT_BOLD);

        TextView sub = new TextView(this);
        sub.setText("Check your Wi-Fi or mobile data");
        sub.setTextColor(Color.parseColor("#64748B"));
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);

        textCol.addView(title);
        textCol.addView(sub);

        TextView retryPill = new TextView(this);
        retryPill.setText("Retry");
        retryPill.setTextColor(Color.WHITE);
        retryPill.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        retryPill.setTypeface(Typeface.DEFAULT_BOLD);
        retryPill.setPadding(dp(14), dp(7), dp(14), dp(7));
        GradientDrawable btnBg = new GradientDrawable();
        btnBg.setColor(Color.parseColor("#EA580C"));
        btnBg.setCornerRadius(dp(99));
        retryPill.setBackground(btnBg);
        retryPill.setOnClickListener(v -> {
            if (isNetworkAvailable()) {
                updateConnectivityUi(true);
                if (webView.getUrl() != null) {
                    webView.reload();
                } else {
                    webView.loadUrl(BASE_URL + "/");
                }
            }
        });

        wrapper.addView(icon);
        wrapper.addView(textCol);
        wrapper.addView(retryPill);
        return wrapper;
    }

    private LinearLayout buildErrorOverlay() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setBackgroundColor(Color.WHITE);
        int pad = dp(28);
        layout.setPadding(pad, pad, pad, pad);
        layout.setVisibility(View.GONE);
        layout.setClickable(true);
        layout.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        FrameLayout iconWrap = new FrameLayout(this);
        GradientDrawable iconBg = new GradientDrawable();
        iconBg.setColor(Color.parseColor("#FFF7ED"));
        iconBg.setCornerRadius(dp(28));
        iconBg.setStroke(dp(1), Color.parseColor("#FED7AA"));
        iconWrap.setBackground(iconBg);
        int iconPad = dp(18);
        iconWrap.setPadding(iconPad, iconPad, iconPad, iconPad);
        LinearLayout.LayoutParams wrapParams = new LinearLayout.LayoutParams(dp(124), dp(124));
        wrapParams.bottomMargin = dp(20);
        iconWrap.setLayoutParams(wrapParams);

        ImageView noConnIcon = new ImageView(this);
        noConnIcon.setImageResource(R.drawable.no_connection_icon);
        noConnIcon.setScaleType(ImageView.ScaleType.FIT_CENTER);
        noConnIcon.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        iconWrap.addView(noConnIcon);

        TextView heading = new TextView(this);
        heading.setText("No Internet Connection");
        heading.setTextColor(Color.parseColor("#18181B"));
        heading.setTextSize(TypedValue.COMPLEX_UNIT_SP, 21);
        heading.setTypeface(Typeface.DEFAULT_BOLD);
        heading.setGravity(Gravity.CENTER);

        TextView subtitle = new TextView(this);
        subtitle.setText("Oops! Looks like you lost your internet connection. Please check your Wi-Fi or mobile data and try again.");
        subtitle.setTextColor(Color.parseColor("#64748B"));
        subtitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        subtitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        subParams.topMargin = dp(8);
        subParams.bottomMargin = dp(24);
        subtitle.setLayoutParams(subParams);

        Button retryBtn = new Button(this);
        retryBtn.setText("Try Again");
        retryBtn.setAllCaps(false);
        retryBtn.setTextColor(Color.WHITE);
        retryBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        retryBtn.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable retryBg = new GradientDrawable();
        retryBg.setColor(Color.parseColor("#EA580C"));
        retryBg.setCornerRadius(dp(14));
        retryBtn.setBackground(retryBg);
        retryBtn.setPadding(dp(28), dp(12), dp(28), dp(12));
        retryBtn.setOnClickListener(v -> {
            if (!isNetworkAvailable()) {
                return;
            }
            errorOverlay.setVisibility(View.GONE);
            if (webView.getUrl() != null) {
                webView.reload();
            } else {
                webView.loadUrl(BASE_URL + "/");
            }
        });

        layout.addView(iconWrap);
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
        String defaultUa = settings.getUserAgentString();
        if (defaultUa != null && !defaultUa.contains("DashBiteApp")) {
            settings.setUserAgentString(defaultUa + " DashBiteApp/1.0.4");
        }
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
                hasLoadedAnyPage = true;
                hideSplash();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                topProgressBar.setVisibility(View.GONE);
                if (errorOverlay.getVisibility() != View.VISIBLE) {
                    hasLoadedAnyPage = true;
                }
                hideSplash();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    CookieManager.getInstance().flush();
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    topProgressBar.setVisibility(View.GONE);
                    dismissSplashNow();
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
        long elapsed = System.currentTimeMillis() - splashShownAtMs;
        if (elapsed < MIN_SPLASH_MS) {
            mainHandler.removeCallbacks(delayedSplashHide);
            mainHandler.postDelayed(delayedSplashHide, MIN_SPLASH_MS - elapsed);
            return;
        }
        dismissSplashNow();
    }

    private void dismissSplashNow() {
        if (splashDismissed) return;
        splashDismissed = true;
        mainHandler.removeCallbacks(splashFallback);
        mainHandler.removeCallbacks(delayedSplashHide);
        if (splashOverlay != null && splashOverlay.getVisibility() == View.VISIBLE) {
            splashOverlay.animate()
                    .alpha(0f)
                    .setDuration(260)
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

    private boolean isNetworkAvailable() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Network active = cm.getActiveNetwork();
            if (active == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(active);
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        }
        android.net.NetworkInfo info = cm.getActiveNetworkInfo();
        return info != null && info.isConnected();
    }

    private void registerNetworkMonitor() {
        connectivityManager = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (connectivityManager == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) {
            return;
        }
        NetworkRequest request = new NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build();
        networkCallback = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(Network network) {
                mainHandler.post(() -> updateConnectivityUi(true));
            }

            @Override
            public void onLost(Network network) {
                mainHandler.postDelayed(() -> updateConnectivityUi(isNetworkAvailable()), 250);
            }

            @Override
            public void onUnavailable() {
                mainHandler.post(() -> updateConnectivityUi(false));
            }
        };
        try {
            connectivityManager.registerNetworkCallback(request, networkCallback);
        } catch (Exception ignored) {
        }
    }

    private void updateConnectivityUi(boolean connected) {
        if (connected) {
            if (offlineBanner != null && offlineBanner.getVisibility() == View.VISIBLE) {
                offlineBanner.animate()
                        .alpha(0f)
                        .translationY(-dp(16))
                        .setDuration(200)
                        .withEndAction(() -> offlineBanner.setVisibility(View.GONE))
                        .start();
            }
            if (errorOverlay != null && errorOverlay.getVisibility() == View.VISIBLE) {
                errorOverlay.setVisibility(View.GONE);
                if (webView != null) {
                    if (webView.getUrl() != null) {
                        webView.reload();
                    } else {
                        webView.loadUrl(BASE_URL + "/");
                    }
                }
            }
        } else {
            if (!hasLoadedAnyPage && errorOverlay != null) {
                dismissSplashNow();
                errorOverlay.setVisibility(View.VISIBLE);
            }
            if (offlineBanner != null && offlineBanner.getVisibility() != View.VISIBLE) {
                offlineBanner.setVisibility(View.VISIBLE);
                offlineBanner.setAlpha(0f);
                offlineBanner.setTranslationY(-dp(16));
                offlineBanner.animate()
                        .alpha(1f)
                        .translationY(0f)
                        .setDuration(240)
                        .setInterpolator(new DecelerateInterpolator())
                        .start();
            }
        }
    }

    @Override
    protected void onDestroy() {
        mainHandler.removeCallbacks(splashFallback);
        mainHandler.removeCallbacks(delayedSplashHide);
        if (connectivityManager != null && networkCallback != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            try {
                connectivityManager.unregisterNetworkCallback(networkCallback);
            } catch (Exception ignored) {
            }
        }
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
