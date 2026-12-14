plugins { id("com.android.application") }
android {
    namespace = "com.indrajit.exammath"
    compileSdk = 34
    defaultConfig { applicationId = "com.indrajit.exammath"; minSdk = 24; targetSdk = 34; versionCode = 132; versionName = "5.0" }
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
val approvedBankSha = "15306b662a1cffc3a1e1d605c951f6fe76ce72e5166a6f5b593e9e98dd3947a3"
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
        root.file("src/main/assets/app/main.js").asFile.absolutePath, "cfc592c23c50281ea42fc1ae656b7978bf90cf886b7b8baca526425da8729bc6",
        root.file("src/main/assets/app/main.css").asFile.absolutePath, "280ac10c057b0c881ec50c08b8e31edab2ab6b41abb1cab1b9fcc9ca2f26bc78")
}
tasks.named("preBuild") { dependsOn(assertApprovedFeatureAssets) }
