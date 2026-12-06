import io.ktor.http.ContentType
import io.ktor.http.HttpStatusCode
import io.ktor.server.application.ApplicationCall
import io.ktor.server.request.receive
import io.ktor.server.response.respond
import io.ktor.server.response.respondBytes
import io.ktor.server.routing.Route
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.put
import io.ktor.server.routing.route
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import kotlinx.serialization.json.JsonObject
import java.awt.image.BufferedImage
import java.io.ByteArrayOutputStream
import java.time.LocalDate
import javax.imageio.ImageIO

/** API iz §3. Izmene (config, reset, brisanje liste, nova runda) traže header `X-Admin-Pin`. */
fun Route.apiRoutes(storage: Storage, urls: () -> List<String>) = route("/api") {

    suspend fun ApplicationCall.requirePin(): Boolean {
        if (storage.checkPin(request.headers["X-Admin-Pin"])) return true
        respond(HttpStatusCode.Forbidden, ApiError("Pogrešan PIN"))
        return false
    }

    get("/health") {
        storage.heartbeat(call.request.queryParameters["dev"])
        val c = storage.configFile()
        call.respond(Health(ok = true, round = c.round, cfgVer = c.cfgVer, time = System.currentTimeMillis()))
    }

    post("/admin/auth") {
        if (!call.requirePin()) return@post
        call.respond(mapOf("ok" to true))
    }

    get("/config") { call.respond(storage.game()) }

    put("/config") {
        if (!call.requirePin()) return@put
        val patch = call.receive<JsonObject>()
        call.respond(storage.updateGame(patch))
    }

    post("/config/reset") {
        if (!call.requirePin()) return@post
        call.respond(storage.resetGame())
    }

    post("/round") {
        if (!call.requirePin()) return@post
        call.respond(mapOf("round" to storage.newRound()))
    }

    get("/questions") { call.respond(storage.questions()) }

    get("/qr") {
        val requestedUrl = call.request.queryParameters["url"]?.trimEnd('/')
        val gameUrl = urls().firstOrNull { it.trimEnd('/') == requestedUrl }
        if (gameUrl == null) {
            call.respond(HttpStatusCode.BadRequest, ApiError("Izaberi lokalnu adresu servera"))
            return@get
        }

        val matrix = QRCodeWriter().encode(
            "${gameUrl.trimEnd('/')}/",
            BarcodeFormat.QR_CODE,
            320,
            320,
            mapOf(EncodeHintType.MARGIN to 2),
        )
        val image = BufferedImage(matrix.width, matrix.height, BufferedImage.TYPE_INT_RGB)
        for (x in 0 until matrix.width) for (y in 0 until matrix.height) {
            image.setRGB(x, y, if (matrix[x, y]) 0x000000 else 0xFFFFFF)
        }
        val output = ByteArrayOutputStream()
        ImageIO.write(image, "PNG", output)
        call.respondBytes(output.toByteArray(), ContentType.Image.PNG)
    }

    post("/match") {
        val m = call.receive<MatchResult>()
        call.respond(storage.submit(m))
    }

    get("/leaderboard") {
        val day = call.request.queryParameters["day"]?.let { LocalDate.parse(it) } ?: storage.today()
        call.respond(storage.leaderboard(day))
    }

    delete("/leaderboard") {
        if (!call.requirePin()) return@delete
        call.respond(mapOf("removed" to storage.clearLeaderboard()))
    }

    post("/live") {
        val state = call.receive<JsonObject>()
        val device = state["dev"]?.toString()?.trim('"')?.takeIf { it.isNotBlank() }
        require(device != null && state.toString().length <= 4096) { "Neispravno stanje meča" }
        storage.setLive(device, state)
        call.respond(mapOf("ok" to true))
    }

    get("/live") { call.respond(storage.liveMatches()) }

    get("/stats") { call.respond(storage.stats()) }

    get("/status") {
        val c = storage.configFile()
        val devices = storage.activeDevices()
        call.respond(ServerStatus(devices.size, devices, c.round, urls(), storage.today().toString()))
    }
}
