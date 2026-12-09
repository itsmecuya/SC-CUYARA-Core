# Pertahankan kontrak JavascriptInterface untuk WebView CUYARA Lite
-keepclassmembers class com.cuyara.lite.bridge.AndroidBotBridgeHost {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class com.cuyara.lite.bridge.SystemReliabilityBridge {
    @android.webkit.JavascriptInterface <methods>;
}
