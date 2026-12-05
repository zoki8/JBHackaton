import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    kotlin("jvm") version "2.5.0"
    kotlin("plugin.serialization") version "2.5.0"
    application
}

group = "com.jetbrains.boothbait"
version = "1.0.0"

repositories { mavenCentral() }

val ktor = "3.6.2"

dependencies {
    implementation("io.ktor:ktor-server-core:$ktor")
    implementation("io.ktor:ktor-server-netty:$ktor")
    implementation("io.ktor:ktor-server-content-negotiation:$ktor")
    implementation("io.ktor:ktor-serialization-kotlinx-json:$ktor")
    implementation("io.ktor:ktor-server-status-pages:$ktor")
    implementation("io.ktor:ktor-server-caching-headers:$ktor")
    implementation("ch.qos.logback:logback-classic:1.6.8")
    implementation("com.google.zxing:core:3.5.3")

    testImplementation(kotlin("test-junit5"))
    testImplementation("io.ktor:ktor-server-test-host:$ktor")
    testRuntimeOnly("org.junit.jupiter:junit-jupiter-engine:5.12.2")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher:1.12.2")
}

// Bytecode za JDK 21 (radi i na novijim JDK-ovima).
java {
    sourceCompatibility = JavaVersion.VERSION_21
    targetCompatibility = JavaVersion.VERSION_21
}
kotlin { compilerOptions { jvmTarget.set(JvmTarget.JVM_21) } }

application { mainClass.set("ApplicationKt") }

tasks.named<JavaExec>("run") {
    workingDir = rootDir // data/ uvek u korenu projekta
}

tasks.test { useJUnitPlatform() }
