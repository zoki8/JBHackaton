import io.ktor.client.request.delete
import io.ktor.client.request.get
import io.ktor.client.request.post
import io.ktor.client.request.put
import io.ktor.client.request.header
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsBytes
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import io.ktor.server.testing.testApplication
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.nio.file.Files
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class ApiTest {
    private val result = """{"id":"match-1","nick":"Ana","mode":"classic","goalsPlayer":2,"goalsJunie":1,"correct":1,"wrong":1,"tech":1,"fast":1,"symbols":1,"saves":1,"win":true,"points":999999,"ts":0}"""

    @Test
    fun `storage uses configured initial admin pin`() {
        val storage = Storage(Files.createTempDirectory("boothbait-pin"), defaultAdminPin = "my-private-pin")

        assertTrue(storage.checkPin("my-private-pin"))
        assertTrue(!storage.checkPin("1234"))
    }

    @Test
    fun `match is scored by server and appears on leaderboard`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-api")) }

        val response = client.post("/api/match") {
            contentType(ContentType.Application.Json)
            setBody(result)
        }

        assertEquals(HttpStatusCode.OK, response.status)
        assertTrue(response.bodyAsText().contains("\"points\":485"))
        val board = client.get("/api/leaderboard")
        assertEquals(HttpStatusCode.OK, board.status)
        assertTrue(board.bodyAsText().contains("\"nick\":\"Ana\""))
        assertTrue(board.bodyAsText().contains("\"correct\":1"))
    }

    @Test
    fun `match rejects implausible answer and goal counts`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-invalid-match")) }
        val forgedResults = listOf(
            result.replace("\"correct\":1", "\"correct\":999"),
            result.replace("\"correct\":1", "\"correct\":200").replace("\"wrong\":1", "\"wrong\":101"),
            result.replace("match-1", "match-2").replace("\"goalsPlayer\":2", "\"goalsPlayer\":999"),
        )

        forgedResults.forEach { forged ->
            val response = client.post("/api/match") {
                contentType(ContentType.Application.Json)
                setBody(forged)
            }
            assertEquals(HttpStatusCode.BadRequest, response.status)
        }

        assertTrue(client.get("/api/leaderboard").bodyAsText().contains("\"entries\":[]"))
    }

    @Test
    fun `leaderboard keeps every saved match for the same nickname`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-every-score")) }
        val first = client.post("/api/match") {
            contentType(ContentType.Application.Json)
            setBody(result.replace("\"correct\":1", "\"correct\":4"))
        }
        val second = client.post("/api/match") {
            contentType(ContentType.Application.Json)
            setBody(result.replace("match-1", "match-2"))
        }

        assertEquals(HttpStatusCode.OK, first.status)
        assertEquals(HttpStatusCode.OK, second.status)
        assertTrue(second.bodyAsText().contains("\"rank\":2"))
        val board = client.get("/api/leaderboard").bodyAsText()
        assertEquals(2, Regex("\"nick\":\"Ana\"").findAll(board).count())
        assertTrue(board.contains("\"correct\":1"))
        assertTrue(board.contains("\"correct\":4"))
    }

    @Test
    fun `repeated match id is idempotent`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-duplicate")) }
        repeat(2) {
            client.post("/api/match") {
                contentType(ContentType.Application.Json)
                setBody(result)
            }
        }

        val board = client.get("/api/leaderboard").bodyAsText()
        assertEquals(1, Regex("\"nick\":\"Ana\"").findAll(board).count())
        assertTrue(client.get("/api/stats").bodyAsText().contains("\"matches\":1"))
    }

    @Test
    fun `saved match survives application restart`() {
        val dataDir = Files.createTempDirectory("boothbait-restart")
        testApplication {
            application { module(dataDir) }
            val saved = client.post("/api/match") {
                contentType(ContentType.Application.Json)
                setBody(result)
            }
            assertEquals(HttpStatusCode.OK, saved.status)
        }

        testApplication {
            application { module(dataDir) }
            val board = client.get("/api/leaderboard").bodyAsText()
            val stats = client.get("/api/stats").bodyAsText()
            assertEquals(1, Regex("\"nick\":\"Ana\"").findAll(board).count())
            assertTrue(stats.contains("\"matches\":1"))
        }
    }


    @Test
    fun `obsolete prize flag does not exclude match from leaderboard`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-legacy-match")) }
        client.post("/api/match") {
            contentType(ContentType.Application.Json)
            setBody(result.replace("\"points\":999999", "\"prizeEligible\":false,\"points\":999999"))
        }

        assertTrue(client.get("/api/leaderboard").bodyAsText().contains("\"nick\":\"Ana\""))
        assertTrue(client.get("/api/stats").bodyAsText().contains("\"matches\":1"))
    }

    @Test
    fun `configuration is clamped and mutating route requires pin`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-config")) }
        assertEquals(HttpStatusCode.Forbidden, client.post("/api/admin/auth").status)
        assertEquals(HttpStatusCode.OK, client.post("/api/admin/auth") { header("X-Admin-Pin", "1234") }.status)
        val forbidden = client.put("/api/config") {
            contentType(ContentType.Application.Json)
            setBody("""{"dur":999,"aiLevel":0,"qMix":"sc","rewardPin":10000,"rewardStickers":-1,"rewardPen":0,"rewardMug":0}""")
        }
        assertEquals(HttpStatusCode.Forbidden, forbidden.status)

        val updated = client.put("/api/config") {
            header("X-Admin-Pin", "1234")
            contentType(ContentType.Application.Json)
            setBody("""{"dur":999,"aiLevel":0,"qMix":"sc","rewardPin":10000,"rewardStickers":-1,"rewardPen":0,"rewardMug":0}""")
        }
        assertEquals(HttpStatusCode.OK, updated.status)
        assertTrue(updated.bodyAsText().contains("\"dur\":300"))
        assertTrue(updated.bodyAsText().contains("\"aiLevel\":1"))
        assertTrue(updated.bodyAsText().contains("\"rewardPin\":10000"))
        assertTrue(updated.bodyAsText().contains("\"rewardStickers\":10001"))
        assertTrue(updated.bodyAsText().contains("\"rewardPen\":10002"))
        assertTrue(updated.bodyAsText().contains("\"rewardMug\":10003"))
        assertTrue(!updated.bodyAsText().contains("qMix"))
    }

    @Test
    fun `legacy config uses prize thresholds scaled from correct answer counts`() = testApplication {
        val dataDir = Files.createTempDirectory("boothbait-legacy-config")
        Files.writeString(dataDir.resolve("config.json"), """{"adminPin":"1234","game":{"dur":30,"t1":300,"t2":600},"round":0,"cfgVer":6}""")
        application { module(dataDir) }

        val config = client.get("/api/config").bodyAsText()
        assertTrue(config.contains("\"rewardPin\":100"))
        assertTrue(config.contains("\"rewardStickers\":300"))
        assertTrue(config.contains("\"rewardPen\":400"))
        assertTrue(config.contains("\"rewardMug\":500"))

        val saved = client.post("/api/match") {
            contentType(ContentType.Application.Json)
            setBody("""{"id":"small-score","nick":"Ana","goalsPlayer":0,"goalsJunie":0,"correct":1,"wrong":0,"tech":0,"fast":0,"symbols":0,"saves":0,"win":false,"ts":0}""")
        }
        assertEquals(HttpStatusCode.OK, saved.status)
        assertTrue(client.get("/api/leaderboard").bodyAsText().contains("\"prize\":\"Pin\""))
    }

    @Test
    fun `prize is calculated from total points and saved with the match thresholds`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-point-prize")) }
        val saved = client.post("/api/match") {
            contentType(ContentType.Application.Json)
            setBody(result
                .replace("\"correct\":1", "\"correct\":0")
                .replace("\"wrong\":1", "\"wrong\":0")
                .replace("\"tech\":1", "\"tech\":0")
                .replace("\"fast\":1", "\"fast\":0")
                .replace("\"ts\":0", "\"rewardPin\":100,\"rewardStickers\":300,\"rewardPen\":400,\"rewardMug\":500,\"ts\":0"))
        }
        assertEquals(HttpStatusCode.OK, saved.status)
        val board = client.get("/api/leaderboard").bodyAsText()
        assertTrue(board.contains("\"correct\":0"))
        assertTrue(board.contains("\"prize\":\"Nalepnice\""))

        client.put("/api/config") {
            header("X-Admin-Pin", "1234")
            contentType(ContentType.Application.Json)
            setBody("""{"rewardPin":500,"rewardStickers":600,"rewardPen":700,"rewardMug":900}""")
        }
        assertTrue(client.get("/api/leaderboard").bodyAsText().contains("\"prize\":\"Nalepnice\""))
    }

    @Test
    fun `saving settings updates config version without resetting the current round`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-config-next-match")) }
        val before = client.get("/api/health").bodyAsText()
        val updated = client.put("/api/config") {
            header("X-Admin-Pin", "1234")
            contentType(ContentType.Application.Json)
            setBody("""{"dur":120,"rewardPin":400,"rewardStickers":600,"rewardPen":800,"rewardMug":1000}""")
        }
        assertEquals(HttpStatusCode.OK, updated.status)
        val after = client.get("/api/health").bodyAsText()
        assertTrue(before.contains("\"round\":0"))
        assertTrue(after.contains("\"round\":0"))
        assertTrue(after.contains("\"cfgVer\":1"))
        val config = client.get("/api/config").bodyAsText()
        assertTrue(config.contains("\"dur\":120"))
        assertTrue(config.contains("\"rewardPin\":400"))
        assertTrue(config.contains("\"rewardMug\":1000"))
    }

    @Test
    fun `malformed config is backed up and server remains available`() = testApplication {
        val dataDir = Files.createTempDirectory("boothbait-corrupt")
        Files.writeString(dataDir.resolve("config.json"), "{broken")
        application { module(dataDir) }

        assertEquals(HttpStatusCode.OK, client.get("/api/config").status)
        val backups = Files.list(dataDir).use { files -> files.filter { it.fileName.toString().endsWith(".bak") }.count() }
        assertEquals(1, backups)
    }

    @Test
    fun `malformed match history is backed up and leaderboard remains available`() = testApplication {
        val dataDir = Files.createTempDirectory("boothbait-corrupt-matches")
        val day = Storage(dataDir).today()
        val matchesDir = dataDir.resolve("matches")
        Files.writeString(matchesDir.resolve("$day.json"), "{broken")
        application { module(dataDir) }

        assertEquals(HttpStatusCode.OK, client.get("/api/leaderboard").status)
        assertTrue(client.get("/api/leaderboard").bodyAsText().contains("\"entries\":[]"))
        val backups = Files.list(matchesDir).use { files -> files.filter { it.fileName.toString().endsWith(".bak") }.count() }
        assertEquals(1, backups)
    }

    @Test
    fun `leaderboard delete requires pin`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-delete")) }
        assertEquals(HttpStatusCode.Forbidden, client.delete("/api/leaderboard").status)
        assertEquals(HttpStatusCode.OK, client.delete("/api/leaderboard") { header("X-Admin-Pin", "1234") }.status)
    }

    @Test
    fun `question bank has complete validated categories`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-questions")) }

        val body = AppJson.parseToJsonElement(client.get("/api/questions").bodyAsText()).jsonObject
        val tech = body.getValue("tech").jsonArray
        val shortcuts = body.getValue("shortcuts").jsonArray
        val air = body.getValue("air").jsonArray

        assertEquals(123, tech.size)
        assertEquals(37, shortcuts.size)
        assertEquals(5, air.size)
        val categoryCounts = tech.groupingBy { it.jsonObject.getValue("cat").jsonPrimitive.content }.eachCount()
        categoryCounts.keys.forEach { category ->
            assertTrue((categoryCounts[category] ?: 0) >= 10, "$category should have at least 10 questions")
        }
        (tech + air).forEach { question ->
            val fields = question.jsonObject
            assertTrue(fields.getValue("q").jsonPrimitive.content.isNotBlank())
            assertTrue(fields.getValue("right").jsonPrimitive.content.isNotBlank())
            assertTrue(fields.getValue("wrong").jsonPrimitive.content.isNotBlank())
            assertTrue(fields.getValue("right").jsonPrimitive.content.trim() != fields.getValue("wrong").jsonPrimitive.content.trim())
        }
        shortcuts.forEach { shortcut -> assertTrue(shortcut.jsonObject.getValue("action").jsonPrimitive.content.isNotBlank()) }
        assertEquals(shortcuts.size, shortcuts.map { it.jsonObject.getValue("keys").jsonPrimitive.content }.toSet().size)
    }

    @Test
    fun `qr endpoint returns a local game link as png`() = testApplication {
        val gameUrl = "http://192.168.1.20:8080"
        application { module(Files.createTempDirectory("boothbait-qr"), { listOf(gameUrl) }) }

        val response = client.get("/api/qr?url=$gameUrl")
        assertEquals(HttpStatusCode.OK, response.status)
        assertEquals(ContentType.Image.PNG, response.contentType())
        val pngSignature = byteArrayOf(137.toByte(), 80, 78, 71, 13, 10, 26, 10).toList()
        assertTrue(response.bodyAsBytes().take(8) == pngSignature)
        assertEquals(HttpStatusCode.BadRequest, client.get("/api/qr?url=http://example.com").status)
    }

    @Test
    fun `live match is exposed to the big screen and removed when finished`() = testApplication {
        application { module(Files.createTempDirectory("boothbait-live")) }
        val state = """{"dev":"tablet-1","active":true,"nick":"Ana","phase":"play","t":42,"s":[1,0],"p":[[120,280],[880,280]],"k":[[500,280]],"i":null,"q":""}"""

        assertEquals(HttpStatusCode.OK, client.post("/api/live") { contentType(ContentType.Application.Json); setBody(state) }.status)
        val live = client.get("/api/live").bodyAsText()
        assertTrue(live.contains("\"nick\":\"Ana\""), live)

        client.post("/api/live") { contentType(ContentType.Application.Json); setBody("""{"dev":"tablet-1","active":false}""") }
        assertEquals("[]", client.get("/api/live").bodyAsText())
        assertEquals(HttpStatusCode.BadRequest, client.post("/api/live") { contentType(ContentType.Application.Json); setBody("{}") }.status)
    }
}
