package com.allitcare.android

import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.view.View
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast

class AlarmActivity : Activity() {
    private var alarmView: WebView? = null
    private var actionPending = false

    override fun onDestroy() {
        releaseAlarmView()
        super.onDestroy()
    }

    private fun releaseAlarmView() {
        alarmView?.let {
            (it.parent as? android.view.ViewGroup)?.removeView(it)
            it.destroy()
        }
        alarmView = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.statusBars())
            isAppearanceLightNavigationBars = true
        }
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) }
        else @Suppress("DEPRECATION") window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        render()
    }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); render() }

    private fun render() {
        val alarm = AlarmService.current ?: run { finish(); return }
        val keyguard = getSystemService(KeyguardManager::class.java)
        releaseAlarmView()
        val title = if (keyguard.isKeyguardLocked) "올잇 알람" else alarm.title.trim().ifEmpty { "올잇 알람" }
        val time = DateTimeFormatter.ofPattern("H:mm", Locale.KOREA)
            .format(Instant.ofEpochMilli(alarm.due).atOffset(ZoneOffset.ofHours(9)))
        val loader = WebViewAssetLoader.Builder().setDomain(ALARM_HOST)
            .addPathHandler("/", object : WebViewAssetLoader.PathHandler {
                override fun handle(path: String): WebResourceResponse? {
                    if (path.split('/').any { it.isEmpty() || it == "." || it == ".." }) return null
                    if (path != "index.html" && !path.startsWith("_expo/") && !path.startsWith("assets/")) return null
                    val mime = when (path.substringAfterLast('.')) {
                        "html" -> "text/html"
                        "js" -> "application/javascript"
                        "css" -> "text/css"
                        "png" -> "image/png"
                        "jpg", "jpeg" -> "image/jpeg"
                        "otf" -> "font/otf"
                        else -> return null
                    }
                    return runCatching { WebResourceResponse(mime, null, assets.open("public/$path")) }.getOrNull()
                }
            }).build()
        val web = WebView(this)
        alarmView = web
        web.setBackgroundColor(Color.rgb(250, 252, 251))
        web.settings.javaScriptEnabled = true
        web.settings.useWideViewPort = true
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = false
        web.settings.blockNetworkLoads = true
        val url = Uri.parse("https://$ALARM_HOST/index.html").buildUpon()
            .appendQueryParameter("time", time).appendQueryParameter("title", title)
            .appendQueryParameter("kind", if (alarm.videoCall) "video-call" else "alarm")
            .appendQueryParameter("character", alarm.character).build()
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
                val uri = request.url
                if (uri.scheme == "https" && uri.authority == ALARM_HOST &&
                    request.method == "GET" && (!request.isForMainFrame || uri == url)) {
                    loader.shouldInterceptRequest(uri)?.let { return it }
                }
                return WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", emptyMap(), null)
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (view === alarmView && request.isForMainFrame && request.hasGesture() &&
                    request.url.scheme == "https" && request.url.authority == ALARM_HOST) {
                    when (request.url.path) {
                        "/alarm-action/photo" -> if (!alarm.videoCall) finishAlarm(alarm, "photo") else Unit
                        "/alarm-action/accept" -> if (alarm.videoCall) finishAlarm(alarm, "call") else Unit
                        "/alarm-action/skip" -> finishAlarm(alarm, "skip")
                    }
                }
                return true
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) fallback(view)
            }

            override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
                if (request.isForMainFrame) fallback(view)
            }

            private fun fallback(view: WebView) {
                if (view === alarmView) renderFallback(alarm, time, title)
            }
        }
        setAlarmContent(web)
        web.loadUrl(url.toString())
        web.postDelayed({
            if (web === alarmView) web.evaluateJavascript(
                "Boolean(document.querySelector('[data-testid=ringing-alarm]'))"
            ) { ready ->
                if (ready != "true" && web === alarmView) renderFallback(alarm, time, title)
            }
        }, 3500)
    }

    private fun renderFallback(alarm: Occurrence, time: String, title: String) {
        releaseAlarmView()
        val stack = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            val margin = (24 * resources.displayMetrics.density).toInt()
            setPadding(margin, margin, margin, margin)
            setBackgroundColor(Color.rgb(248, 252, 247))
        }
        stack.addView(TextView(this).apply {
            text = "$time\n$title"
            textSize = 30f
            gravity = Gravity.CENTER
            setTextColor(Color.rgb(0, 60, 64))
        })
        fun action(label: String, action: () -> Unit) {
            stack.addView(Button(this).apply { text = label; textSize = 19f; setOnClickListener { action() } })
        }
        if (alarm.videoCall) {
            action("받기") { finishAlarm(alarm, "call") }
            action("거절") { finishAlarm(alarm, "skip") }
        } else {
            action("오늘은 건너뛰기") { finishAlarm(alarm, "skip") }
            action("완료 사진 기록하기") { finishAlarm(alarm, "photo") }
        }
        setAlarmContent(stack)
    }

    private fun setAlarmContent(content: View) {
        val frame = FrameLayout(this).apply {
            setBackgroundColor(Color.rgb(238, 238, 238))
            addView(content, FrameLayout.LayoutParams(-1, -1))
        }
        ViewCompat.setOnApplyWindowInsetsListener(frame) { view, insets ->
            val safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom)
            insets
        }
        setContentView(frame)
        ViewCompat.requestApplyInsets(frame)
    }

    private fun finishAlarm(alarm: Occurrence, action: String) {
        if (actionPending) return
        if (AlarmService.current?.key != alarm.key) { render(); return }
        try { AlarmActions.add(this, alarm.id, alarm.date, action, alarm.due, alarm.character) }
        catch (error: Exception) { Toast.makeText(this, "확인 내용을 저장하지 못했어요.", Toast.LENGTH_LONG).show(); return }
        actionPending = true
        AlarmService.stop(this, alarm.key)
        fun open() {
            startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP))
            finish()
        }
        val keyguard = getSystemService(KeyguardManager::class.java)
        if (Build.VERSION.SDK_INT >= 26 && keyguard.isKeyguardLocked) {
            keyguard.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
                override fun onDismissSucceeded() = open()
                override fun onDismissCancelled() = finish()
                override fun onDismissError() = finish()
            })
        } else if (!keyguard.isKeyguardLocked) open() else finish()
    }
    private companion object {
        const val ALARM_HOST = "alarm.allit.invalid"
    }
}
