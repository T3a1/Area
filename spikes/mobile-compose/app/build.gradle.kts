plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.area.spike.compose"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.area.spike.compose"
        minSdk = 26
        targetSdk = 37
        versionCode = 1
        versionName = "0.1-spike"
        // Scheme of the OAuth redirect URI handled by AppAuth's RedirectUriReceiverActivity.
        manifestPlaceholders["appAuthRedirectScheme"] = "area-spike"
    }

    buildFeatures {
        compose = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2026.02.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.8.2")
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.datastore:datastore-preferences:1.1.7")
    implementation("com.squareup.retrofit2:retrofit:2.11.0")
    implementation("net.openid:appauth:0.11.1")
}
