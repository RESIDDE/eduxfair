package com.eduxfair.app

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        // Screen sharing's foreground service; see ScreenCaptureService.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, ScreenCaptureService.CHANNEL)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "start" -> ScreenCaptureService.start(this) { error ->
                        if (error == null) {
                            result.success(null)
                        } else {
                            result.error("screen_capture_service", error.message, null)
                        }
                    }
                    "stop" -> {
                        ScreenCaptureService.stop(this)
                        result.success(null)
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
