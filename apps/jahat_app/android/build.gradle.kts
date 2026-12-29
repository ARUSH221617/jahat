import org.gradle.api.tasks.compile.JavaCompile
import org.jetbrains.kotlin.gradle.tasks.KotlinCompile

allprojects {
    repositories {
//        maven { url = uri("https://maven.devneeds.ir") }
//        maven { url = uri("https://maven.myket.ir") }
//        maven { url = uri("https://maven.aliyun.com/repository/google") }
//        maven { url = uri("https://maven.aliyun.com/repository/public") }
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)

    val libsDir = File(project.projectDir, "libs")
    if (libsDir.exists()) {
        rootProject.allprojects {
            repositories {
                maven { url = uri(libsDir) }
            }
        }
    }
}
subprojects {
    project.evaluationDependsOn(":app")

    tasks.withType<JavaCompile>().configureEach {
        // Suppress obsolete source/target warnings from plugins pinned to Java 8.
        options.compilerArgs.add("-Xlint:-options")
    }

    tasks.withType<KotlinCompile>().configureEach {
        compilerOptions {
            // Some third-party plugins still trigger Kotlin deprecation warnings on
            // Android APIs (e.g. MediaStore thumbnail constants). Keep warnings as
            // warnings so release builds don't fail when a plugin emits them.
            allWarningsAsErrors.set(false)
        }
    }

    tasks.matching { it.name.contains("LintVital") || it.name.contains("lintVital") }.configureEach {
        enabled = false
    }
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
