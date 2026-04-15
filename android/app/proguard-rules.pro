# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# React Native
-keep class com.facebook.react.** { *; }
-keep class com.facebook.jni.** { *; }

# FastImage
-keep public class com.dylanvann.fastimage.* { *; }
-keep class com.dylanvann.fastimage.** { *; }

# Vector Icons
-keep class com.oblador.vectoricons.** { *; }

# React Native Video
-keep class com.brentvatne.react.** { *; }

# OkHttp3
-dontwarn com.squareup.okhttp3.**
-keep class com.squareup.okhttp3.** { *; }
-dontwarn okio.**

# General
-dontwarn javax.annotation.**
-keepattributes Signature
-keepattributes *Annotation*
