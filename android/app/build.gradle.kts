// The MyVers Android app: the MyVers web app (../../myvers) packed inside, shown in a WebView.
// Built by .github/workflows/android.yml. Signing comes from environment variables there; without them
// the APK is signed with a throwaway debug key and cannot update an install made with the real key.
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val ks = System.getenv("MYVERS_KEYSTORE_FILE")

android {
    namespace = "space.myvers.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "space.myvers.app"
        minSdk = 24
        targetSdk = 35
        versionCode = (System.getenv("MYVERS_VERSION_CODE") ?: "1").toInt()
        versionName = System.getenv("MYVERS_VERSION_NAME") ?: "dev"
    }
    signingConfigs {
        create("release") {
            if (ks != null) {
                storeFile = file(ks)
                storeType = "pkcs12"
                storePassword = System.getenv("MYVERS_KEYSTORE_PASSWORD")
                keyAlias = "myvers"
                keyPassword = System.getenv("MYVERS_KEYSTORE_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (ks != null) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { buildConfig = true }
    sourceSets["main"].assets.srcDirs(layout.buildDirectory.dir("generated/myvers-assets"))
}

// Copy the web app into the APK at build time, so the repository keeps one copy of it.
val copyMyVers by tasks.registering(Copy::class) {
    from(rootProject.file("../myvers")) { exclude("models/**", "__*") } // ship models stay on your own PC
    into(layout.buildDirectory.dir("generated/myvers-assets/myvers"))
}
tasks.named("preBuild") { dependsOn(copyMyVers) }

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
}
