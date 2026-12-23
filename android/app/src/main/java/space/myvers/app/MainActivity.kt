package space.myvers.app

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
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
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.Socket
import java.net.SocketTimeoutException
import java.net.URL
import org.json.JSONArray
import org.json.JSONObject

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

            // "Test the connection" in the guide: only the MyVers port, only on a home network address. The answer goes to mvNet().
            @JavascriptInterface
            fun test(ip: String) {
                if (!Regex("(10|192\\.168|172\\.(1[6-9]|2[0-9]|3[01]))(\\.[0-9]{1,3}){2,3}").matches(ip) || ip.count { it == '.' } != 3) return
                Thread {
                    val o = try { netTest(ip) } catch (e: Exception) { JSONObject().put("lines", JSONArray().put("The test failed: $e")) }
                    web.post { web.evaluateJavascript("window.mvNet && mvNet($o)", null) }
                }.start()
            }

            // The log goes where you send it, through Android's own share menu.
            @JavascriptInterface
            fun share(text: String) {
                runOnUiThread { startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text.take(20000)), "Share the MyVers log")) }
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

    // One TCP knock, over the network Android picks itself or over a given one: ok, refused, timeout or error, and the details
    private fun knock(net: Network?, ip: String, port: Int, wait: Int): Pair<String, String> {
        val t0 = SystemClock.elapsedRealtime()
        return try {
            val s: Socket = net?.socketFactory?.createSocket() ?: Socket()
            s.use {
                it.connect(InetSocketAddress(ip, port), wait)
                Pair("ok", "connected in ${SystemClock.elapsedRealtime() - t0} ms, from ${it.localAddress.hostAddress}")
            }
        } catch (e: SocketTimeoutException) {
            Pair("timeout", "no answer in ${SystemClock.elapsedRealtime() - t0} ms")
        } catch (e: Exception) {
            val m = e.toString()
            Pair(if (m.contains("ECONNREFUSED")) "refused" else "error", "$m after ${SystemClock.elapsedRealtime() - t0} ms")
        }
    }

    // What the phone's networks look like and whether the PC answers: by the normal way, and past a VPN over Wi-Fi alone
    private fun netTest(ip: String): JSONObject {
        val o = JSONObject()
        val lines = JSONArray()
        val ips = JSONArray()
        lines.put("Android ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT}), app ${BuildConfig.VERSION_NAME}")
        val cm = getSystemService(ConnectivityManager::class.java)
        var wifi: Network? = null
        var gate: String? = null
        var vpn = false
        for (n in cm.allNetworks) {
            val caps = cm.getNetworkCapabilities(n) ?: continue
            val links = cm.getLinkProperties(n)
            val isVpn = caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)
            val isWifi = !isVpn && (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET))
            val main = if (n == cm.activeNetwork) ", in use" else ""
            if (!isVpn && !isWifi) { lines.put("Mobile data or other$main"); continue }
            val mine = links?.linkAddresses.orEmpty().filter { it.address is Inet4Address && it.address.isSiteLocalAddress }
            for (l in mine) ips.put(l.address.hostAddress)
            val routes = links?.routes.orEmpty().filter { it.destination.address is Inet4Address }
            val ways = routes.map { if (it.isDefaultRoute) "everything" else it.destination.toString() }.distinct().take(12)
            lines.put("${if (isVpn) "VPN" else "Wi-Fi"} ${links?.interfaceName}$main: ${mine.joinToString { it.toString() }}; carries ${ways.joinToString()}")
            if (isVpn) vpn = true
            if (isWifi) {
                wifi = n
                gate = routes.firstOrNull { it.isDefaultRoute && it.gateway is Inet4Address }?.gateway?.hostAddress ?: gate
            }
        }
        val any = knock(null, ip, 47801, 5000)
        lines.put("PC $ip, normal way: ${any.second}")
        if (any.first == "ok") {
            val http = try {
                val c = URL("http://$ip:47801/telemetry/pair").openConnection() as HttpURLConnection
                c.connectTimeout = 5000
                c.readTimeout = 5000
                "HTTP ${c.responseCode}".also { c.disconnect() }
            } catch (e: Exception) { e.toString() }
            lines.put("PC $ip, MyVers: $http")
        }
        if (wifi != null) {
            val w = knock(wifi, ip, 47801, 5000)
            o.put("wifi", w.first)
            lines.put("PC $ip, over Wi-Fi alone: ${w.second}")
        }
        val g = gate
        if (g != null) {
            // refused is an answer too: it shows that this phone can reach another device on the Wi-Fi
            val hit = intArrayOf(80, 443, 53).map { knock(wifi, g, it, 1500).first }
            o.put("gate", if (hit.any { it == "ok" || it == "refused" }) "ok" else "no")
            lines.put("Router $g: ${hit.joinToString()}")
        }
        return o.put("any", any.first).put("vpn", vpn).put("ips", ips).put("lines", lines)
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
