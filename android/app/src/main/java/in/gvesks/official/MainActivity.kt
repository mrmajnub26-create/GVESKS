package `in`.gvesks.official

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.Message
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.webkit.PermissionRequest
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.android.material.button.MaterialButton
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : AppCompatActivity() {

    companion object {
        private const val HOME_URL = "https://gvesks-official-bundu.netlify.app"
        private const val SITE_HOST = "gvesks-official-bundu.netlify.app"
        private const val SUPABASE_HOST_SUFFIX = ".supabase.co"
        private const val MAX_SPLASH_MS = 2800L

        private const val JS_BRIDGE_SCRIPT = """
            (function() {
                if (window.__gvesksNativeBridgeInstalled) return;
                window.__gvesksNativeBridgeInstalled = true;

                function guessExt(mime) {
                    if (!mime) return '';
                    mime = mime.toLowerCase();
                    if (mime.indexOf('pdf') !== -1) return '.pdf';
                    if (mime.indexOf('csv') !== -1) return '.csv';
                    if (mime.indexOf('json') !== -1) return '.json';
                    if (mime.indexOf('png') !== -1) return '.png';
                    if (mime.indexOf('jpeg') !== -1 || mime.indexOf('jpg') !== -1) return '.jpg';
                    if (mime.indexOf('webp') !== -1) return '.webp';
                    return '';
                }

                function handleBlobOrDataUrl(url, filename) {
                    try {
                        if (url.indexOf('data:') === 0) {
                            var parts = url.split(',');
                            var meta = parts[0] || '';
                            var b64 = parts[1] || '';
                            var mimeMatch = meta.match(/data:([^;]+)/);
                            var mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
                            var name = filename || ('GVESKS-Download-' + Date.now() + guessExt(mime));
                            window.AndroidDownloader.saveBase64File(b64, name, mime);
                            return true;
                        }
                        if (url.indexOf('blob:') === 0) {
                            fetch(url).then(function(r) { return r.blob(); }).then(function(blob) {
                                var reader = new FileReader();
                                reader.onloadend = function() {
                                    var res = String(reader.result || '');
                                    var b64 = res.split(',')[1] || '';
                                    var mime = blob.type || 'application/octet-stream';
                                    var name = filename || ('GVESKS-Download-' + Date.now() + guessExt(mime));
                                    window.AndroidDownloader.saveBase64File(b64, name, mime);
                                };
                                reader.readAsDataURL(blob);
                            }).catch(function() {});
                            return true;
                        }
                    } catch (e) {}
                    return false;
                }

                var origClick = HTMLAnchorElement.prototype.click;
                HTMLAnchorElement.prototype.click = function() {
                    var href = this.getAttribute('href') || this.href || '';
                    if (href.indexOf('blob:') === 0 || href.indexOf('data:') === 0) {
                        var fname = this.getAttribute('download') || '';
                        if (handleBlobOrDataUrl(href, fname)) return;
                    }
                    return origClick.apply(this, arguments);
                };

                document.addEventListener('click', function(ev) {
                    var el = ev.target;
                    while (el && el.tagName !== 'A') el = el.parentElement;
                    if (!el) return;
                    var href = el.getAttribute('href') || el.href || '';
                    if (href.indexOf('blob:') === 0 || href.indexOf('data:') === 0) {
                        var fname = el.getAttribute('download') || '';
                        if (handleBlobOrDataUrl(href, fname)) {
                            ev.preventDefault();
                        }
                    }
                }, true);

                window.print = function() {
                    if (window.AndroidPrint && window.AndroidPrint.printPage) {
                        window.AndroidPrint.printPage();
                    }
                };

                // Keep screen zoom fixed inside the Android app
                var vp = document.querySelector('meta[name="viewport"]');
                if (!vp) {
                    vp = document.createElement('meta');
                    vp.setAttribute('name', 'viewport');
                    document.head.appendChild(vp);
                }
                vp.setAttribute('content', 'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover');
            })();
        """
    }

    private lateinit var rootContainer: FrameLayout
    private lateinit var contentContainer: LinearLayout
    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var offlineView: LinearLayout
    private lateinit var splashOverlay: LinearLayout
    private lateinit var retryButton: MaterialButton

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingChooserParams: WebChromeClient.FileChooserParams? = null
    private var cameraImageUri: Uri? = null
    private var cameraVideoUri: Uri? = null
    private var pendingPermissionRequest: PermissionRequest? = null
    private var pendingLegacySave: Triple<String, String, String>? = null

    private var lastFailedUrl: String = HOME_URL
    private var mainFrameError = false
    private var splashHidden = false
    private var lastBackPressTime = 0L

    private val handler = Handler(Looper.getMainLooper())
    private val hideSplashRunnable = Runnable { hideSplashOverlay() }

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback ?: return@registerForActivityResult
            var results: Array<Uri>? = null

            if (result.resultCode == Activity.RESULT_OK) {
                val data = result.data
                val clipData = data?.clipData
                val dataUri = data?.data

                when {
                    clipData != null && clipData.itemCount > 0 -> {
                        val list = ArrayList<Uri>()
                        for (i in 0 until clipData.itemCount) {
                            clipData.getItemAt(i).uri?.let { list.add(it) }
                        }
                        if (list.isNotEmpty()) results = list.toTypedArray()
                    }
                    dataUri != null -> {
                        results = arrayOf(dataUri)
                    }
                    cameraImageUri != null && uriHasContent(cameraImageUri!!) -> {
                        results = arrayOf(cameraImageUri!!)
                    }
                    cameraVideoUri != null && uriHasContent(cameraVideoUri!!) -> {
                        results = arrayOf(cameraVideoUri!!)
                    }
                }
            }

            callback.onReceiveValue(results)
            filePathCallback = null
            cameraImageUri = null
            cameraVideoUri = null
            pendingChooserParams = null
        }

    private val cameraPermissionForChooserLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val params = pendingChooserParams ?: return@registerForActivityResult
            openFileAndCameraChooser(params, includeCamera = granted)
        }

    private val webMediaPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { results ->
            val request = pendingPermissionRequest ?: return@registerForActivityResult
            pendingPermissionRequest = null
            val grantedResources = ArrayList<String>()
            for (res in request.resources) {
                when (res) {
                    PermissionRequest.RESOURCE_VIDEO_CAPTURE -> {
                        if (results[Manifest.permission.CAMERA] == true ||
                            hasPermission(Manifest.permission.CAMERA)
                        ) {
                            grantedResources.add(res)
                        }
                    }
                    PermissionRequest.RESOURCE_AUDIO_CAPTURE -> {
                        if (results[Manifest.permission.RECORD_AUDIO] == true ||
                            hasPermission(Manifest.permission.RECORD_AUDIO)
                        ) {
                            grantedResources.add(res)
                        }
                    }
                }
            }
            if (grantedResources.isNotEmpty()) {
                request.grant(grantedResources.toTypedArray())
            } else {
                request.deny()
            }
        }

    private val legacyStoragePermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            val pending = pendingLegacySave ?: return@registerForActivityResult
            pendingLegacySave = null
            if (granted) {
                saveDecodedFileToDownloads(pending.first, pending.second, pending.third)
            } else {
                Toast.makeText(
                    this,
                    "File save karne ke liye Storage permission allow karein.",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = true
        }

        rootContainer = findViewById(R.id.rootContainer)
        contentContainer = findViewById(R.id.contentContainer)
        webView = findViewById(R.id.webView)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        progressBar = findViewById(R.id.progressBar)
        offlineView = findViewById(R.id.offlineView)
        splashOverlay = findViewById(R.id.splashOverlay)
        retryButton = findViewById(R.id.retryButton)

        applySafeAreaInsets()
        setupSwipeRefresh()
        setupWebView()
        setupBackNavigation()

        retryButton.setOnClickListener {
            if (isNetworkAvailable()) {
                showWebContent()
                mainFrameError = false
                webView.loadUrl(lastFailedUrl.ifBlank { HOME_URL })
            } else {
                Toast.makeText(
                    this,
                    "Abhi bhi internet nahi hai. Kripya Wi-Fi ya Mobile Data check karein.",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }

        handler.postDelayed(hideSplashRunnable, MAX_SPLASH_MS)

        val initialUrl = resolveStartUrl(intent)

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
            hideSplashOverlay()
        } else if (isNetworkAvailable()) {
            showWebContent()
            webView.loadUrl(initialUrl)
        } else {
            lastFailedUrl = initialUrl
            showOfflineScreen()
            hideSplashOverlay()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val targetPath = intent.getStringExtra("target_path")
        if (!targetPath.isNullOrBlank() && targetPath.startsWith("/") && !targetPath.startsWith("//")) {
            val targetUrl = "$HOME_URL$targetPath"
            if (isNetworkAvailable()) {
                showWebContent()
                webView.loadUrl(targetUrl)
            } else {
                lastFailedUrl = targetUrl
                showOfflineScreen()
            }
        }
    }

    private fun resolveStartUrl(incoming: Intent?): String {
        val targetPath = incoming?.getStringExtra("target_path")
        return if (!targetPath.isNullOrBlank() && targetPath.startsWith("/") && !targetPath.startsWith("//")) {
            "$HOME_URL$targetPath"
        } else {
            HOME_URL
        }
    }

    private fun applySafeAreaInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { _, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val bottom = maxOf(bars.bottom, ime.bottom)
            contentContainer.setPadding(bars.left, bars.top, bars.right, bottom)
            offlineView.setPadding(bars.left + 32, bars.top + 32, bars.right + 32, bars.bottom + 32)
            splashOverlay.setPadding(bars.left + 32, bars.top + 32, bars.right + 32, bars.bottom + 32)
            insets
        }
    }

    private fun setupSwipeRefresh() {
        swipeRefresh.setColorSchemeColors(
            ContextCompat.getColor(this, R.color.gold_500),
            ContextCompat.getColor(this, R.color.navy_900)
        )
        swipeRefresh.setOnRefreshListener {
            if (isNetworkAvailable()) {
                mainFrameError = false
                webView.reload()
            } else {
                swipeRefresh.isRefreshing = false
                lastFailedUrl = webView.url ?: HOME_URL
                showOfflineScreen()
            }
        }
        // Only enable pull-to-refresh when WebView is scrolled to top
        webView.viewTreeObserver.addOnScrollChangedListener {
            swipeRefresh.isEnabled = webView.scrollY == 0 && offlineView.visibility != View.VISIBLE
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            javaScriptCanOpenWindowsAutomatically = true
            setSupportMultipleWindows(true)
            allowFileAccess = false
            allowContentAccess = true
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            textZoom = 100
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
            userAgentString = "$userAgentString GVESKSOfficialApp/1.0"
        }

        webView.addJavascriptInterface(DownloadBridge(), "AndroidDownloader")
        webView.addJavascriptInterface(PrintBridge(), "AndroidPrint")
        webView.addJavascriptInterface(ShareBridge(), "AndroidShare")

        webView.setDownloadListener { url, userAgent, contentDisposition, mimetype, _ ->
            if (url.startsWith("blob:") || url.startsWith("data:")) {
                val safeName = URLUtil.guessFileName(url, contentDisposition, mimetype)
                webView.evaluateJavascript(
                    "(function(){var u=${quoteJs(url)};if(u.indexOf('blob:')===0){fetch(u).then(r=>r.blob()).then(b=>{var fr=new FileReader();fr.onloadend=function(){window.AndroidDownloader.saveBase64File((fr.result||'').split(',')[1]||'',${quoteJs(safeName)},b.type||${quoteJs(mimetype ?: "application/octet-stream")});};fr.readAsDataURL(b);});}else{var p=u.split(',');window.AndroidDownloader.saveBase64File(p[1]||'',${quoteJs(safeName)},${quoteJs(mimetype ?: "application/octet-stream")});}})();",
                    null
                )
            } else {
                downloadWithManager(url, userAgent, contentDisposition, mimetype)
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url.toString()
                return handleUrl(url)
            }

            override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
                super.onPageStarted(view, url, favicon)
                mainFrameError = false
                if (!url.startsWith("about:")) {
                    lastFailedUrl = url
                }
                progressBar.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView, url: String) {
                super.onPageFinished(view, url)
                swipeRefresh.isRefreshing = false
                progressBar.visibility = View.GONE
                CookieManager.getInstance().flush()
                view.evaluateJavascript(JS_BRIDGE_SCRIPT, null)
                if (!mainFrameError) {
                    showWebContent()
                }
                hideSplashOverlay()
            }

            override fun onReceivedError(
                view: WebView,
                request: WebResourceRequest,
                error: WebResourceError
            ) {
                super.onReceivedError(view, request, error)
                if (request.isForMainFrame) {
                    mainFrameError = true
                    lastFailedUrl = request.url.toString()
                    swipeRefresh.isRefreshing = false
                    progressBar.visibility = View.GONE
                    showOfflineScreen()
                    hideSplashOverlay()
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                super.onProgressChanged(view, newProgress)
                progressBar.progress = newProgress
                progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
            }

            override fun onCreateWindow(
                view: WebView,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
                val tempWebView = WebView(this@MainActivity)
                tempWebView.webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(
                        innerView: WebView,
                        request: WebResourceRequest
                    ): Boolean {
                        val url = request.url.toString()
                        if (!handleUrl(url)) {
                            webView.loadUrl(url)
                        }
                        innerView.destroy()
                        return true
                    }
                }
                transport.webView = tempWebView
                resultMsg.sendToTarget()
                return true
            }

            override fun onShowFileChooser(
                webView: WebView,
                filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: FileChooserParams
            ): Boolean {
                // Cancel any previously pending callback safely
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                pendingChooserParams = fileChooserParams

                val acceptsCamera = fileChooserParams.acceptTypes.isEmpty() ||
                    fileChooserParams.acceptTypes.any { t ->
                        t.isNullOrBlank() ||
                            t.startsWith("image/") ||
                            t.startsWith("video/") ||
                            t == "*/*"
                    }

                if (acceptsCamera && !hasPermission(Manifest.permission.CAMERA)) {
                    cameraPermissionForChooserLauncher.launch(Manifest.permission.CAMERA)
                } else {
                    openFileAndCameraChooser(fileChooserParams, includeCamera = acceptsCamera)
                }
                return true
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                val originHost = request.origin?.host?.lowercase(Locale.ROOT) ?: ""
                if (originHost != SITE_HOST) {
                    request.deny()
                    return
                }
                val permsNeeded = ArrayList<String>()
                if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                    !hasPermission(Manifest.permission.CAMERA)
                ) {
                    permsNeeded.add(Manifest.permission.CAMERA)
                }
                if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                    !hasPermission(Manifest.permission.RECORD_AUDIO)
                ) {
                    permsNeeded.add(Manifest.permission.RECORD_AUDIO)
                }
                if (permsNeeded.isEmpty()) {
                    request.grant(request.resources)
                } else {
                    pendingPermissionRequest = request
                    webMediaPermissionLauncher.launch(permsNeeded.toTypedArray())
                }
            }
        }
    }

    private fun handleUrl(url: String): Boolean {
        val uri = Uri.parse(url)
        val scheme = uri.scheme?.lowercase(Locale.ROOT) ?: ""
        val host = uri.host?.lowercase(Locale.ROOT) ?: ""

        // Direct phone, email, sms, WhatsApp, and geo links
        if (scheme == "tel" || scheme == "mailto" || scheme == "sms" || scheme == "geo" || scheme == "whatsapp") {
            openExternalIntent(uri)
            return true
        }

        // WhatsApp & Google Maps web links -> open in native app / browser
        val isWhatsApp = host == "wa.me" || host == "api.whatsapp.com" || host == "chat.whatsapp.com"
        val isMaps = host == "maps.app.goo.gl" ||
            host == "goo.gl" ||
            (host.contains("google.") && uri.path?.startsWith("/maps") == true) ||
            host.startsWith("maps.google.")

        if (isWhatsApp || isMaps) {
            openExternalIntent(uri)
            return true
        }

        // Keep app site and Supabase auth/storage inside WebView
        if (host == SITE_HOST || host.endsWith(SUPABASE_HOST_SUFFIX)) {
            return false
        }

        // PDF links from any host -> open/download cleanly
        if (uri.path?.lowercase(Locale.ROOT)?.endsWith(".pdf") == true) {
            downloadWithManager(url, webView.settings.userAgentString, null, "application/pdf")
            return true
        }

        // Other external websites -> open in user's browser
        if (scheme == "http" || scheme == "https") {
            openExternalIntent(uri)
            return true
        }

        return false
    }

    private fun openExternalIntent(uri: Uri) {
        val intent = if (uri.scheme.equals("tel", ignoreCase = true)) {
            Intent(Intent.ACTION_DIAL, uri)
        } else {
            Intent(Intent.ACTION_VIEW, uri)
        }
        try {
            startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(
                this,
                "Is link ko kholne ke liye phone mein app nahi mila.",
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    private fun openFileAndCameraChooser(
        params: WebChromeClient.FileChooserParams,
        includeCamera: Boolean
    ) {
        val acceptTypes = params.acceptTypes
            .filter { !it.isNullOrBlank() }
            .map { it.trim().lowercase(Locale.ROOT) }

        val wantsImage = acceptTypes.isEmpty() || acceptTypes.any { it.startsWith("image/") || it == "*/*" }
        val wantsVideo = acceptTypes.isEmpty() || acceptTypes.any { it.startsWith("video/") || it == "*/*" }
        val allowMultiple = params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE

        val contentIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple)
            when {
                acceptTypes.isEmpty() || acceptTypes.contains("*/*") -> type = "*/*"
                acceptTypes.size == 1 -> type = acceptTypes[0]
                else -> {
                    type = "*/*"
                    putExtra(Intent.EXTRA_MIME_TYPES, acceptTypes.toTypedArray())
                }
            }
        }

        val initialIntents = ArrayList<Intent>()

        if (includeCamera && wantsImage) {
            createTempCameraFile("IMG_", ".jpg")?.let { file ->
                val uri = FileProvider.getUriForFile(this, "${packageName}.fileprovider", file)
                cameraImageUri = uri
                val photoIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                    putExtra(MediaStore.EXTRA_OUTPUT, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                }
                initialIntents.add(photoIntent)
            }
        }

        if (includeCamera && wantsVideo) {
            createTempCameraFile("VID_", ".mp4")?.let { file ->
                val uri = FileProvider.getUriForFile(this, "${packageName}.fileprovider", file)
                cameraVideoUri = uri
                val videoIntent = Intent(MediaStore.ACTION_VIDEO_CAPTURE).apply {
                    putExtra(MediaStore.EXTRA_OUTPUT, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                }
                initialIntents.add(videoIntent)
            }
        }

        val chooserIntent = Intent(Intent.ACTION_CHOOSER).apply {
            putExtra(Intent.EXTRA_INTENT, contentIntent)
            putExtra(Intent.EXTRA_TITLE, "Photo, Video ya Document chunein")
            if (initialIntents.isNotEmpty()) {
                putExtra(Intent.EXTRA_INITIAL_INTENTS, initialIntents.toTypedArray())
            }
        }

        try {
            fileChooserLauncher.launch(chooserIntent)
        } catch (_: Exception) {
            filePathCallback?.onReceiveValue(null)
            filePathCallback = null
            cameraImageUri = null
            cameraVideoUri = null
            pendingChooserParams = null
            Toast.makeText(this, "File picker nahi khul saka.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun createTempCameraFile(prefix: String, suffix: String): File? {
        return try {
            val dir = File(cacheDir, "camera_uploads").apply { mkdirs() }
            val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
            File.createTempFile("${prefix}${stamp}_", suffix, dir)
        } catch (_: Exception) {
            null
        }
    }

    private fun uriHasContent(uri: Uri): Boolean {
        return try {
            contentResolver.openAssetFileDescriptor(uri, "r")?.use { it.length > 0 } ?: false
        } catch (_: Exception) {
            false
        }
    }

    private fun downloadWithManager(
        url: String,
        userAgent: String?,
        contentDisposition: String?,
        mimetype: String?
    ) {
        try {
            val fileName = URLUtil.guessFileName(url, contentDisposition, mimetype)
            val request = DownloadManager.Request(Uri.parse(url)).apply {
                setMimeType(mimetype)
                val cookies = CookieManager.getInstance().getCookie(url)
                if (!cookies.isNullOrBlank()) addRequestHeader("Cookie", cookies)
                if (!userAgent.isNullOrBlank()) addRequestHeader("User-Agent", userAgent)
                setTitle(fileName)
                setDescription("GVESKS Official download ho raha hai...")
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
            }
            val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            dm.enqueue(request)
            Toast.makeText(this, "Download shuru: $fileName", Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            openExternalIntent(Uri.parse(url))
        }
    }

    private fun saveDecodedFileToDownloads(base64Data: String, rawFileName: String, mimeType: String) {
        try {
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            val safeName = sanitizeFilename(rawFileName, mimeType)

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                    put(MediaStore.Downloads.MIME_TYPE, mimeType)
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val resolver = contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: throw IllegalStateException("Could not create download entry")
                resolver.openOutputStream(uri)?.use { it.write(bytes) }
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
            } else {
                if (!hasPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)) {
                    pendingLegacySave = Triple(base64Data, rawFileName, mimeType)
                    legacyStoragePermissionLauncher.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                    return
                }
                val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                downloadsDir.mkdirs()
                val outFile = File(downloadsDir, safeName)
                FileOutputStream(outFile).use { it.write(bytes) }
            }

            Toast.makeText(
                this,
                "Saved in Downloads: $safeName",
                Toast.LENGTH_LONG
            ).show()
        } catch (_: Exception) {
            Toast.makeText(
                this,
                "File save nahi ho saki. Kripya dobara try karein.",
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    private fun sanitizeFilename(raw: String, mimeType: String): String {
        var name = raw.replace(Regex("[\\\\/:*?\"<>|]"), "_").trim()
        if (name.isBlank()) {
            name = "GVESKS-File-${System.currentTimeMillis()}"
        }
        if (!name.contains(".")) {
            val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mimeType)
            if (!ext.isNullOrBlank()) {
                name = "$name.$ext"
            }
        }
        return name
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (offlineView.visibility != View.VISIBLE && webView.canGoBack()) {
                    webView.goBack()
                    return
                }
                val now = System.currentTimeMillis()
                if (now - lastBackPressTime < 2000) {
                    finish()
                } else {
                    lastBackPressTime = now
                    Toast.makeText(this@MainActivity, getString(R.string.press_back_again), Toast.LENGTH_SHORT).show()
                }
            }
        })
    }

    private fun showOfflineScreen() {
        offlineView.visibility = View.VISIBLE
        swipeRefresh.isEnabled = false
    }

    private fun showWebContent() {
        offlineView.visibility = View.GONE
        swipeRefresh.isEnabled = webView.scrollY == 0
    }

    private fun hideSplashOverlay() {
        if (splashHidden) return
        splashHidden = true
        handler.removeCallbacks(hideSplashRunnable)
        splashOverlay.animate()
            .alpha(0f)
            .setDuration(250)
            .withEndAction { splashOverlay.visibility = View.GONE }
            .start()
    }

    private fun isNetworkAvailable(): Boolean {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    private fun hasPermission(permission: String): Boolean =
        ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED

    private fun quoteJs(value: String): String {
        val escaped = value
            .replace("\\", "\\\\")
            .replace("\"", "\\\"")
            .replace("\n", "\\n")
            .replace("\r", "\\r")
        return "\"$escaped\""
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onStop() {
        super.onStop()
        CookieManager.getInstance().flush()
    }

    override fun onDestroy() {
        handler.removeCallbacks(hideSplashRunnable)
        webView.destroy()
        super.onDestroy()
    }

    inner class DownloadBridge {
        @JavascriptInterface
        fun saveBase64File(base64Data: String, fileName: String, mimeType: String) {
            runOnUiThread {
                saveDecodedFileToDownloads(base64Data, fileName, mimeType)
            }
        }
    }

    inner class PrintBridge {
        @JavascriptInterface
        fun printPage() {
            runOnUiThread {
                val printManager = getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return@runOnUiThread
                val adapter = webView.createPrintDocumentAdapter("GVESKS-Document")
                printManager.print("GVESKS-Document", adapter, PrintAttributes.Builder().build())
            }
        }
    }

    inner class ShareBridge {
        @JavascriptInterface
        fun shareBase64File(base64Data: String, rawFileName: String, mimeType: String, title: String) {
            runOnUiThread {
                try {
                    val bytes = Base64.decode(base64Data, Base64.DEFAULT)
                    val safeName = sanitizeFilename(rawFileName, mimeType)
                    val dir = File(cacheDir, "shared_exports").apply { mkdirs() }
                    val outFile = File(dir, safeName)
                    FileOutputStream(outFile).use { it.write(bytes) }
                    val contentUri = FileProvider.getUriForFile(
                        this@MainActivity,
                        "${packageName}.fileprovider",
                        outFile
                    )
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = mimeType.ifBlank { "application/pdf" }
                        putExtra(Intent.EXTRA_STREAM, contentUri)
                        putExtra(Intent.EXTRA_SUBJECT, title)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivity(Intent.createChooser(shareIntent, title.ifBlank { "Share Document" }))
                } catch (_: Exception) {
                    Toast.makeText(this@MainActivity, "File share nahi ho saki.", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun shareText(title: String, text: String) {
            runOnUiThread {
                try {
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_SUBJECT, title)
                        putExtra(Intent.EXTRA_TEXT, text)
                    }
                    startActivity(Intent.createChooser(shareIntent, title.ifBlank { "Share" }))
                } catch (_: Exception) {
                    Toast.makeText(this@MainActivity, "Share nahi ho saka.", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }
}
