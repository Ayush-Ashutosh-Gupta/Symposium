plugins {
    id("com.android.application") version "9.5.3" apply true
    id("org.jetbrains.kotlin.android") version "2.5.0" apply true
}
android {
    compileSdk 34
    minSdk 24
    targetSdk 34
    versionCode 1
    versionName "1.0.0"
    defaultConfig {
        applicationId "com.aagstudios.symposium"
    }
    lintOptions {
        checkReleaseBuilds false
        abortOnError false
    }
}
repositories {
    google()
    mavenCentral()
}