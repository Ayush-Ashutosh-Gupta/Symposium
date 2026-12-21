import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("app.cash.paparazzi") version "2.0.0-alpha06"
}

/** Reads a Gradle property or an environment variable with the same name. */
fun envOrProp(name: String): String =
    (project.findProperty(name) as String?)?.trim().orEmpty()
        .ifEmpty { System.getenv(name)?.trim().orEmpty() }

/** Signs with the local release key without ever committing it. */
val keystoreProps = Properties().apply {
    val file = rootProject.file("keystore.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}

fun signingValue(name: String): String =
    envOrProp(name).ifEmpty { keystoreProps.getProperty(name)?.trim().orEmpty() }

val supabaseUrl = envOrProp("SYMPOSIUM_SUPABASE_URL").ifEmpty { envOrProp("NEXT_PUBLIC_SUPABASE_URL") }
val supabaseAnonKey = envOrProp("SYMPOSIUM_SUPABASE_ANON_KEY").ifEmpty { envOrProp("NEXT_PUBLIC_SUPABASE_ANON_KEY") }
val websiteUrl = envOrProp("SYMPOSIUM_WEBSITE_URL").ifEmpty { "https://symposium-haha.vercel.app/" }

val releaseStorePath = signingValue("SYMPOSIUM_KEYSTORE_FILE")
val releaseStorePassword = signingValue("SYMPOSIUM_KEYSTORE_PASSWORD")
val releaseKeyAlias = signingValue("SYMPOSIUM_KEY_ALIAS")
val releaseKeyPassword = signingValue("SYMPOSIUM_KEY_PASSWORD")
val hasReleaseKey = releaseStorePath.isNotEmpty() && file(releaseStorePath).exists() &&
    releaseStorePassword.isNotEmpty() && releaseKeyAlias.isNotEmpty() && releaseKeyPassword.isNotEmpty()

android {
    namespace = "com.aagstudios.symposium"
    compileSdk = 37
    compileSdkMinor = 1

    defaultConfig {
        applicationId = "com.aagstudios.symposium"
        minSdk = 24
        targetSdk = 37
        versionCode = 801
        versionName = "0.8.1"

        // Public Supabase URL and anon key only. Never add a service key or an
        // AI provider key here: Symposium-AI is reached through the website route.
        buildConfigField("String", "SUPABASE_URL", "\"$supabaseUrl\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"$supabaseAnonKey\"")
        buildConfigField("String", "WEBSITE_URL", "\"$websiteUrl\"")
    }

    signingConfigs {
        if (hasReleaseKey) {
            create("release") {
                storeFile = file(releaseStorePath)
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (hasReleaseKey) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    val isRecordRun = gradle.startParameter.taskNames.any { it.contains("record", ignoreCase = true) }

tasks.withType<Test>().configureEach {
    systemProperty("paparazzi.record", isRecordRun.toString())
}

compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2026.12.00")
    implementation(composeBom)
    androidTestImplementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3:1.5.0")
    implementation("androidx.compose.material:material-icons-extended:1.7.8")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")

    implementation("androidx.activity:activity-compose:1.13.0")
    implementation("androidx.core:core-ktx:1.20.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.11.1")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.11.1")
    implementation("androidx.work:work-runtime-ktx:2.12.0")

    implementation("com.squareup.okhttp3:okhttp:5.5.1")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250517")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.11.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.7.0")
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}
