# Pertahankan atribut anotasi untuk WebView @JavascriptInterface, JNI, dan Javet @V8Function
-keepattributes JavascriptInterface,*Annotation*,Signature,InnerClasses,EnclosingMethod

# Kontrak WebView @JavascriptInterface untuk CUYARA Core
-keepclassmembers class com.cuyara.core.bridge.AndroidBotBridgeHost {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class com.cuyara.core.bridge.SystemReliabilityBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# Bridge Embedded Node.js (Javet) @V8Function & callback native Android
-keepclassmembers class com.cuyara.core.runtime.AndroidNativeMediaBridge {
    @com.caoccao.javet.annotations.V8Function <methods>;
    @com.caoccao.javet.annotations.V8Property <methods>;
}

# Pertahankan kelas JNI Javet & FFmpegKit agar refleksi / native lookup tidak terpangkas oleh R8
-keep class com.caoccao.javet.** { *; }
-keep class com.arthenica.ffmpegkit.** { *; }
