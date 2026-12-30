import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "ir.arush.jahat"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    val tinyAsrAndroid = rootProject.file("../../../packages/tinyasr_flutter/android")
    sourceSets.getByName("main") {
        jniLibs.srcDir(tinyAsrAndroid.resolve("jniLibs"))
        assets.srcDir(tinyAsrAndroid.resolve("assets"))
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        // Flag to enable support for the new language APIs
        isCoreLibraryDesugaringEnabled = true
        // Sets Java compatibility to Java 11
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "ir.arush.jahat"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        multiDexEnabled = true
    }

    val keystorePropertiesFile = rootProject.file("key.properties")
    val keystoreProperties = Properties()
    if (keystorePropertiesFile.exists()) {
        keystoreProperties.load(FileInputStream(keystorePropertiesFile))
    }

    signingConfigs {
        if (keystorePropertiesFile.exists()) {
            create("release") {
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
                storeFile = keystoreProperties.getProperty("storeFile")?.let { rootProject.file(it) }
                storePassword = keystoreProperties.getProperty("storePassword")
            }
        }
    }

    buildTypes {
        release {
            if (keystorePropertiesFile.exists()) {
                signingConfig = signingConfigs.getByName("release")
            } else {
                logger.warn("WARNING: key.properties not found. Release build will use debug keystore for local development only.")
                signingConfig = signingConfigs.getByName("debug")
            }
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_11)
    }
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
}

flutter {
    source = "../.."
}

tasks.register("reverseAdbPorts") {
    doLast {
        try {
            val adb = android.adbExecutable
            if (adb.exists()) {
                val ports = listOf(3000, 3001, 3002, 9000)
                ports.forEach { port ->
                    providers.exec {
                        commandLine(adb.absolutePath, "reverse", "tcp:$port", "tcp:$port")
                        isIgnoreExitValue = true
                    }.result.get()
                }
            }
        } catch (_: Exception) {}
    }
}

tasks.whenTaskAdded {
    if (name == "preDebugBuild" || name == "assembleDebug") {
        dependsOn("reverseAdbPorts")
    }
}

tasks.matching { it.name == "validateCompileSdkVersion" }.configureEach {
    enabled = false
}

