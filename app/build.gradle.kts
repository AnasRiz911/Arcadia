import java.util.Properties

plugins { id("com.android.application"); id("org.jetbrains.kotlin.android"); id("org.jetbrains.kotlin.plugin.compose") }

val v = Properties().apply { rootProject.file("version.properties").inputStream().use { load(it) } }
val (major, minor, patch) = listOf("major", "minor", "patch").map { v.getProperty(it).toInt() }

android {
    namespace = "me.anasrizz.arcadia"
    compileSdk = 36
    defaultConfig {
        applicationId = "me.anasrizz.arcadia"
        minSdk = 26
        targetSdk = 35
        versionCode = major * 10000 + minor * 100 + patch
        versionName = "$major.$minor.$patch"
    }
    // The games live in /site and are bundled into the app, so the web and the app always match.
    sourceSets["main"].assets.srcDir(rootProject.file("site"))
    val keystore = rootProject.file("release.jks")
    signingConfigs { create("release") {
        if (keystore.exists()) {
            storeFile = keystore
            storePassword = System.getenv("KEY_PASS")
            keyAlias = "repodeck"
            keyPassword = System.getenv("KEY_PASS")
        }
    } }
    buildTypes { release { signingConfig = if (keystore.exists()) signingConfigs.getByName("release") else signingConfigs.getByName("debug") } }
    buildFeatures { compose = true }
    lint { checkReleaseBuilds = false }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation(platform("androidx.compose:compose-bom:2025.10.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3:1.5.0-alpha13")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.animation:animation")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
