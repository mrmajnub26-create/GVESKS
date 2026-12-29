# Keep JavaScriptInterface methods for PDF/Blob download & Print bridge
-keepclassmembers class in.gvesks.official.MainActivity$DownloadBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class in.gvesks.official.MainActivity$PrintBridge {
    @android.webkit.JavascriptInterface <methods>;
}
