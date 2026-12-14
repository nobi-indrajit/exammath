plugins { id("com.android.application") }
android {
    namespace = "com.indrajit.exammath"
    compileSdk = 34
    defaultConfig { applicationId = "com.indrajit.exammath"; minSdk = 24; targetSdk = 34; versionCode = 134; versionName = "5.1" }
    buildTypes { getByName("release") { signingConfig = if (providers.gradleProperty("signRelease").orNull == "true") signingConfigs.getByName("debug") else null; isDebuggable = false } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}
dependencies {
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation("androidx.work:work-runtime:2.9.0")
    implementation("androidx.credentials:credentials:1.3.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.3.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
    implementation("com.google.android.gms:play-services-auth:21.1.1")
}

// Every build refuses stale or split bank inputs before Android bundles or signs them.
val approvedBankSha = "c6174f6b66dd9940071fe3375a5ad3218d5a4f3f829dfb3e1784058586fb6d77"
val assertApprovedBank by tasks.registering(Exec::class) {
    val root = layout.projectDirectory
    val nativeAsset = root.file("src/main/assets/app/practice.json")
    val compiledBundle = root.file("src/main/assets/app/main.js")
    val sourceBank = root.file("approved-practice.json")
    commandLine("node", root.file("assert-ankapath-bank.mjs").asFile.absolutePath,
        sourceBank.asFile.absolutePath, compiledBundle.asFile.absolutePath,
        nativeAsset.asFile.absolutePath, approvedBankSha)
}
tasks.named("preBuild") { dependsOn(assertApprovedBank) }
val assertApprovedFeatureAssets by tasks.registering(Exec::class) {
    val root = layout.projectDirectory
    commandLine("node", root.file("assert-ankapath-assets.mjs").asFile.absolutePath,
        root.file("src/main/assets/app/main.js").asFile.absolutePath, "f435aef78ab885657ba603275dcc21cd344e170ac503a96791b99d857c1f79e0",
        root.file("src/main/assets/app/main.css").asFile.absolutePath, "5e2be83615154b47c3d32a170d859aa750e7c2397a464cc3169d82180a16eebd")
}
tasks.named("preBuild") { dependsOn(assertApprovedFeatureAssets) }
