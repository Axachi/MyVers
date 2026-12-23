package space.myvers.app

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import java.net.Inet4Address
import java.net.InetAddress
import java.net.NetworkInterface

// MyVers in a WebView. The web app is served from the APK at https://appassets.androidplatform.net/assets/myvers/,
// so it works offline. It opens on the live screen, or on its connect guide until it has found the MyVers helper on your PC.
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private val host = "appassets.androidplatform.net"
    private val home = "https://$host/assets/myvers/index.html"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        web.setBackgroundColor(Color.rgb(0x0e, 0x17, 0x1d))
        setContentView(web)
        // A cockpit beside your keyboard: the screen stays on, and the phone's own bars hide until you swipe from the edge.
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= 28) window.attributes = window.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES }
        hideBars()
        // Keep clear of the camera hole and the keyboard. (Padding on a WebView does not move its page, so its parent gets it.)
        val frame = web.parent as android.view.View
        frame.setBackgroundColor(Color.rgb(0x0e, 0x17, 0x1d))
        ViewCompat.setOnApplyWindowInsetsListener(frame) { v, i ->
            val c = i.getInsets(WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime() or WindowInsetsCompat.Type.systemBars())
            v.setPadding(c.left, c.top, c.right, c.bottom)
            WindowInsetsCompat.CONSUMED
        }
        val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            // The app page is https; the helper on the PC is plain http on the home network.
            mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            userAgentString = "$userAgentString MyVersApp/${BuildConfig.VERSION_NAME}"
        }
        // The connect guide shows this phone's address on the home network, so you can let in just this phone on the PC.
        web.addJavascriptInterface(object {
            @JavascriptInterface
            fun ip(): String {
                val found = linkedSetOf<String>()
                // Wi-Fi first, then a VPN such as ZeroTier; never mobile data
                try {
                    val cm = getSystemService(ConnectivityManager::class.java)
                    for (type in intArrayOf(NetworkCapabilities.TRANSPORT_WIFI, NetworkCapabilities.TRANSPORT_ETHERNET, NetworkCapabilities.TRANSPORT_VPN)) {
                        for (n in cm.allNetworks) {
                            val caps = cm.getNetworkCapabilities(n) ?: continue
                            if (!caps.hasTransport(type)) continue
                            val links = cm.getLinkProperties(n) ?: continue
                            for (l in links.linkAddresses) add(found, l.address)
                        }
                    }
                } catch (e: Exception) { Log.w("MyVers", "networks", e) }
                try {
                    for (i in NetworkInterface.getNetworkInterfaces().toList()) {
                        if (listOf("wlan", "swlan", "eth", "tun").none { i.name.startsWith(it) }) continue
                        for (a in i.inetAddresses.toList()) add(found, a)
                    }
                } catch (e: Exception) { Log.w("MyVers", "interfaces", e) }
                return found.joinToString(" or ")
            }
        }, "MyVersPhone")
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            // Links to other sites (wiki, Erkul, UEX) open in the phone's browser.
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.host == host) return false
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u.toString())))
                return true
            }
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // The page closes what is open or goes back to the live screen; it answers 0 when there is nothing left to close.
                web.evaluateJavascript("window.mvBack ? mvBack() : 0") { if (it != "1") finish() }
            }
        })
        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(home)
    }

    private fun add(list: MutableSet<String>, a: InetAddress) {
        val ip = a.hostAddress
        if (a is Inet4Address && a.isSiteLocalAddress && ip != null) list.add(ip)
    }

    private fun hideBars() = WindowInsetsControllerCompat(window, web).apply {
        systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        hide(WindowInsetsCompat.Type.systemBars())
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideBars() // the keyboard and other apps bring the bars back
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }
}
