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
        assertTrue(response.bodyAsText().contains("\"points\":460"))
        val board = client.get("/api/leaderboard")
        assertEquals(HttpStatusCode.OK, board.status)
        assertTrue(board.bodyAsText().contains("\"nick\":\"Ana\""))
        assertTrue(board.bodyAsText().contains("\"correct\":1"))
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
            setBody("""{"dur":999,"aiLevel":0,"qMix":"sc"}""")
        }
        assertEquals(HttpStatusCode.Forbidden, forbidden.status)

        val updated = client.put("/api/config") {
            header("X-Admin-Pin", "1234")
            contentType(ContentType.Application.Json)
            setBody("""{"dur":999,"aiLevel":0,"qMix":"sc"}""")
        }
        assertEquals(HttpStatusCode.OK, updated.status)
        assertTrue(updated.bodyAsText().contains("\"dur\":300"))
        assertTrue(updated.bodyAsText().contains("\"aiLevel\":1"))
        assertTrue(!updated.bodyAsText().contains("qMix"))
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
}