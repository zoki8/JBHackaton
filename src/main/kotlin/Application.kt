import io.ktor.http.HttpStatusCode
import io.ktor.serialization.kotlinx.json.json
import io.ktor.server.application.Application
import io.ktor.server.application.install
import io.ktor.server.engine.embeddedServer
import io.ktor.server.http.content.staticResources
import io.ktor.server.netty.Netty
import io.ktor.server.plugins.BadRequestException
import io.ktor.server.plugins.contentnegotiation.ContentNegotiation
import io.ktor.server.plugins.statuspages.StatusPages
import io.ktor.server.response.respond
import io.ktor.server.response.respondRedirect
import io.ktor.server.routing.get
import io.ktor.server.routing.routing
import java.net.Inet4Address
import java.net.NetworkInterface
import java.nio.file.Path
import java.time.format.DateTimeParseException

val PORT = System.getenv("PORT")?.toIntOrNull() ?: 8080

fun main() {
    val urls = localUrls()
    println("\n=== BoothBait: Air Hockey by JetBrains ===")
    println("Admin (laptop):  http://localhost:$PORT/admin")
    urls.forEach { println("Tablet:          $it") }
    if (urls.isEmpty()) println("Tablet: nema mrežne adrese. Uključi hotspot / Wi-Fi.")
    println()
    embeddedServer(Netty, port = PORT, host = "0.0.0.0") { module() }.start(wait = true)
}

fun Application.module(
    dataDir: Path = Path.of(System.getenv("BOOTHBAIT_DATA") ?: "data"),
    urls: () -> List<String> = { localUrls() },
) {
    val storage = Storage(dataDir)
    install(ContentNegotiation) { json(AppJson) }
    install(StatusPages) {
        exception<BadRequestException> { call, e -> call.respond(HttpStatusCode.BadRequest, ApiError(e.message ?: "Neispravan zahtev")) }
        exception<IllegalArgumentException> { call, e -> call.respond(HttpStatusCode.BadRequest, ApiError(e.message ?: "Neispravan zahtev")) }
        exception<DateTimeParseException> { call, _ -> call.respond(HttpStatusCode.BadRequest, ApiError("Datum mora biti YYYY-MM-DD")) }
        exception<Throwable> { call, e ->
            this@module.environment.log.error("Greška", e)
            call.respond(HttpStatusCode.InternalServerError, ApiError("Greška na serveru"))
        }
    }
    routing {
        get("/admin") { call.respondRedirect("/admin.html") }
        apiRoutes(storage, urls)
        staticResources("/", "static", index = "index.html")
    }
}

/** Sve lokalne IPv4 adrese, kao pun link za tablet. */
fun localUrls(): List<String> = runCatching {
    NetworkInterface.getNetworkInterfaces().toList()
        .filter { it.isUp && !it.isLoopback }
        .flatMap { it.inetAddresses.toList() }
        .filterIsInstance<Inet4Address>()
        .map { "http://${it.hostAddress}:$PORT" }
}.getOrDefault(emptyList())
