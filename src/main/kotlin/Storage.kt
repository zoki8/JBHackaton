import kotlinx.serialization.KSerializer
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import org.slf4j.LoggerFactory
import java.nio.file.AtomicMoveNotSupportedException
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.StandardCopyOption.ATOMIC_MOVE
import java.nio.file.StandardCopyOption.REPLACE_EXISTING
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** JetBrainer poeni (§4.5). Server uvek računa sam, klijentski `points` se ignoriše. */
object Scoring {
    fun points(m: MatchResult): Int = maxOf(
        0,
        m.goalsPlayer * 100 + m.correct * 100 + m.fast * 25 +
            m.symbols * 20 + m.saves * 10 + (if (m.win) 150 else 0) - m.wrong * 20,
    )
}

object PrizeRules {
    fun forPoints(points: Int, pin: Int, stickers: Int, pen: Int, mug: Int): String = when {
        points >= mug -> "Šolja"
        points >= pen -> "Hemijska olovka"
        points >= stickers -> "Nalepnice"
        points >= pin -> "Pin"
        else -> "Nema nagrade"
    }
}

val AppJson = Json { ignoreUnknownKeys = true; encodeDefaults = true; isLenient = false }
private val FileJson = Json(AppJson) { prettyPrint = true }
private const val MAX_MATCH_GOALS = 300
private const val MAX_MATCH_QUESTIONS = 300
private const val MAX_MATCH_SYMBOLS = 100
private const val MAX_MATCH_SAVES = 3_000

/**
 * Sve stanje servera, u JSON fajlovima u [dir]:
 *  - `config.json`             podešavanja + admin PIN
 *  - `matches/YYYY-MM-DD.json` mečevi tog dana (iz njih se računaju rang lista i statistika)
 *  - `questions.json`          (opciono) zamena za ugrađena pitanja, bez rebuild-a
 *
 * Upis je atomski (`.tmp` pa `rename`). Pokvaren fajl se preimenuje u `.bak` i kreće se od praznog.
 * Sve javne metode su sinhronizovane: jedan laptop, par tableta, nema potrebe za bazom.
 */
class Storage(
    val dir: Path,
    private val zone: ZoneId = ZoneId.systemDefault(),
    private val now: () -> Long = System::currentTimeMillis,
    private val defaultAdminPin: String = System.getenv("BOOTHBAIT_ADMIN_PIN")?.takeIf { it.isNotBlank() } ?: "1234",
) {
    private val log = LoggerFactory.getLogger(Storage::class.java)
    private val lock = Any()
    private val configPath = dir.resolve("config.json")
    private val matchesDir = dir.resolve("matches")
    private val days = HashMap<LocalDate, MutableList<MatchRecord>>()
    private val heartbeats = HashMap<String, Long>()
    private var config: ConfigFile

    private var questionsCache: QuestionBank? = null
    private var questionsStamp: Long = Long.MIN_VALUE

    init {
        Files.createDirectories(matchesDir)
        config = read(configPath, ConfigFile.serializer()) { ConfigFile(adminPin = defaultAdminPin) }
            .let { it.copy(game = it.game.clamped()) }
        write(configPath, ConfigFile.serializer(), config)
    }

    // ---------- config ----------

    fun game(): GameConfig = synchronized(lock) { config.game }
    fun configFile(): ConfigFile = synchronized(lock) { config }
    fun checkPin(pin: String?): Boolean = synchronized(lock) { pin != null && pin == config.adminPin }

    /** Delimična izmena: nepoznata polja se ignorišu, vrednosti van opsega se seku na opseg. */
    fun updateGame(patch: JsonObject): GameConfig = synchronized(lock) {
        val merged = JsonObject(AppJson.encodeToJsonElement(GameConfig.serializer(), config.game).jsonObject + patch)
        val game = AppJson.decodeFromJsonElement(GameConfig.serializer(), merged).clamped()
        saveConfig(config.copy(game = game, cfgVer = config.cfgVer + 1))
        game
    }

    fun resetGame(): GameConfig = synchronized(lock) {
        saveConfig(config.copy(game = GameConfig(), cfgVer = config.cfgVer + 1))
        config.game
    }

    fun newRound(): Long = synchronized(lock) {
        saveConfig(config.copy(round = config.round + 1))
        config.round
    }

    private fun saveConfig(c: ConfigFile) {
        config = c
        write(configPath, ConfigFile.serializer(), c)
    }

    // ---------- mečevi ----------

    fun today(): LocalDate = LocalDate.ofInstant(Instant.ofEpochMilli(now()), zone)

    fun submit(raw: MatchResult): MatchResponse = synchronized(lock) {
        val m = sanitize(raw)
        val day = LocalDate.ofInstant(Instant.ofEpochMilli(m.ts), zone)
        val list = day(day)
        val idx = list.indexOfFirst { it.match.id == m.id }
        var duplicate = false
        if (idx >= 0) {
            duplicate = true
            val old = list[idx]
            // Isti meč, ali je igrač naknadno upisao nadimak: samo dopiši nadimak.
            if (old.match.nick.isBlank() && m.nick.isNotBlank()) {
                list[idx] = old.copy(match = old.match.copy(nick = m.nick))
                saveDay(day)
            }
        } else {
            list += MatchRecord(m)
            saveDay(day)
        }
        val rec = list.first { it.match.id == m.id }
        val rank = rec.match.nick.takeIf { it.isNotBlank() && rec.onBoard }?.let {
            board(day).indexOfFirst { it.id == rec.match.id }.takeIf { index -> index >= 0 }?.plus(1)
        }
        MatchResponse(ok = true, points = rec.match.points, rank = rank, day = day.toString(), duplicate = duplicate)
    }

    private fun sanitize(m: MatchResult): MatchResult {
        require(m.id.isNotBlank() && m.id.length <= 64) { "id je obavezan (najviše 64 znaka)" }
        require(m.goalsPlayer >= 0 && m.goalsJunie >= 0 && m.goalsPlayer.toLong() + m.goalsJunie <= MAX_MATCH_GOALS) {
            "Broj golova nije moguć za jednu partiju"
        }
        require(m.correct >= 0 && m.wrong >= 0 && m.correct.toLong() + m.wrong <= MAX_MATCH_QUESTIONS) {
            "Broj odgovora nije moguć za jednu partiju"
        }
        require(m.tech in 0..m.correct && m.fast in 0..m.correct) { "Broj bonus odgovora nije moguć" }
        require(m.symbols in 0..MAX_MATCH_SYMBOLS) { "Broj prikupljenih simbola nije moguć" }
        require(m.saves in 0..MAX_MATCH_SAVES) { "Broj odbrana nije moguć" }
        val rewardPin = m.rewardPin.coerceIn(0, 10_000)
        val rewardStickers = m.rewardStickers.coerceIn(rewardPin + 1, 10_001)
        val rewardPen = m.rewardPen.coerceIn(rewardStickers + 1, 10_002)
        val rewardMug = m.rewardMug.coerceIn(rewardPen + 1, 10_003)
        val nick = m.nick.replace(Regex("<[^>]*>"), "").replace(Regex("[<>&\"'`\\p{Cntrl}]"), "").trim().take(16).trim()
        val gp = m.goalsPlayer
        val gj = m.goalsJunie
        val win = when {
            gp > gj -> true
            gp < gj -> false
            else -> m.win // nerešeno: odlučuju JetBrainer poeni, to zna samo tablet
        }
        val t = now()
        val ts = if (m.ts <= 0 || m.ts > t + 86_400_000L) t else m.ts
        val clean = m.copy(
            id = m.id.trim(), nick = nick, mode = m.mode.takeIf { it in GameConfig.MODES } ?: "classic",
            goalsPlayer = gp, goalsJunie = gj, correct = m.correct, wrong = m.wrong,
            tech = m.tech, fast = m.fast,
            symbols = m.symbols, saves = m.saves, win = win, ts = ts,
            rewardPin = rewardPin, rewardStickers = rewardStickers, rewardPen = rewardPen, rewardMug = rewardMug,
        )
        val points = Scoring.points(clean)
        return clean.copy(
            points = points,
            prize = PrizeRules.forPoints(points, rewardPin, rewardStickers, rewardPen, rewardMug),
        )
    }

    fun leaderboard(day: LocalDate = today()): Leaderboard = synchronized(lock) {
        Leaderboard(day.toString(), board(day).take(20))
    }

    /** Svaki sačuvani meč je poseban red; bolji skorovi idu prvi, pa ranije sačuvani. */
    private fun board(day: LocalDate): List<LeaderboardEntry> =
        day(day).asSequence()
            .filter { it.onBoard && it.match.nick.isNotBlank() }
            .map { it.match }
            .sortedWith(compareByDescending<MatchResult> { it.points }.thenBy { it.ts })
            .mapIndexed { i, m ->
                val prize = m.prize.ifBlank {
                    PrizeRules.forPoints(m.points, m.rewardPin, m.rewardStickers, m.rewardPen, m.rewardMug)
                }
                LeaderboardEntry(i + 1, m.nick, m.points, m.mode, m.ts, m.correct, m.id, prize)
            }
            .toList()

    /** Briše današnju rang listu. Mečevi ostaju u statistici. */
    fun clearLeaderboard(day: LocalDate = today()): Int = synchronized(lock) {
        val list = day(day)
        var n = 0
        list.replaceAll { if (it.onBoard) { n++; it.copy(onBoard = false) } else it }
        saveDay(day)
        n
    }

    fun stats(day: LocalDate = today()): DayStats = synchronized(lock) {
        val s = DayStats()
        for (r in day(day)) {
            val m = r.match
            s.matches++
            if (m.win) s.wins++
            s.goalsPlayer += m.goalsPlayer; s.goalsJunie += m.goalsJunie
            s.correct += m.correct; s.wrong += m.wrong; s.tech += m.tech
            s.points += m.points; s.best = maxOf(s.best, m.points)
        }
        s
    }

    private fun day(day: LocalDate): MutableList<MatchRecord> = days.getOrPut(day) {
        read(matchesDir.resolve("$day.json"), ListSerializer(MatchRecord.serializer())) { emptyList() }.toMutableList()
    }

    private fun saveDay(day: LocalDate) =
        write(matchesDir.resolve("$day.json"), ListSerializer(MatchRecord.serializer()), day(day))

    // ---------- tableti (heartbeat) ----------

    fun heartbeat(device: String?) = synchronized(lock) {
        if (!device.isNullOrBlank()) heartbeats[device.take(64)] = now()
        if (heartbeats.size > 200) heartbeats.entries.removeIf { now() - it.value > 600_000 }
    }

    fun activeDevices(windowMs: Long = 60_000): List<String> = synchronized(lock) {
        heartbeats.filterValues { now() - it <= windowMs }.keys.sorted()
    }

    // ---------- uživo (glavni ekran) ----------

    private val live = HashMap<String, Pair<Long, JsonObject>>()

    /** Poslednje stanje meča sa tableta; samo u memoriji, za prikaz na glavnom ekranu. */
    fun setLive(device: String, state: JsonObject) = synchronized(lock) {
        val key = device.take(64)
        if (state["active"]?.toString() == "false") live.remove(key) else live[key] = now() to state
        live.entries.removeIf { now() - it.value.first > 30_000 }
    }

    /** Do [limit] najsvežijih aktivnih mečeva (starijih od [maxAgeMs] nema). */
    fun liveMatches(limit: Int = 2, maxAgeMs: Long = 3_000): List<JsonObject> = synchronized(lock) {
        live.values.filter { now() - it.first <= maxAgeMs }.sortedBy { -it.first }.take(limit).map { it.second }
    }

    // ---------- pitanja ----------

    /** `data/questions.json` ako postoji i ispravan je, inače ugrađeni `static/questions.json`. */
    fun questions(): QuestionBank = synchronized(lock) {
        val override = dir.resolve("questions.json")
        val stamp = if (Files.exists(override)) Files.getLastModifiedTime(override).toMillis() else -1L
        questionsCache?.takeIf { stamp == questionsStamp }?.let { return it }
        var bank: QuestionBank? = null
        if (stamp >= 0) {
            bank = read(override, QuestionBank.serializer()) { QuestionBank() }.validated().takeIf { it.total > 0 }
            if (bank == null) log.warn("data/questions.json je prazan ili neispravan, koristim ugrađena pitanja")
        }
        if (bank == null) {
            val text = Storage::class.java.getResourceAsStream("/static/questions.json")?.use { it.readBytes().decodeToString() }
            bank = text?.let { AppJson.decodeFromString(QuestionBank.serializer(), it).validated() } ?: QuestionBank()
        }
        questionsCache = bank
        questionsStamp = if (Files.exists(override)) Files.getLastModifiedTime(override).toMillis() else -1L
        bank
    }

    // ---------- fajlovi ----------

    private fun <T> read(path: Path, ser: KSerializer<T>, default: () -> T): T {
        if (!Files.exists(path)) return default()
        return try {
            FileJson.decodeFromString(ser, Files.readString(path))
        } catch (e: Exception) {
            val bak = path.resolveSibling("${path.fileName}.${now()}.bak")
            log.error("Neispravan JSON u $path (${e.message?.take(200)}). Premeštam u ${bak.fileName} i krećem od praznog.")
            try {
                Files.move(path, bak, REPLACE_EXISTING)
            } catch (backupError: Exception) {
                log.warn("Ne mogu da napravim rezervnu kopiju ${path.fileName}.", backupError)
            }
            default()
        }
    }

    private fun <T> write(path: Path, ser: KSerializer<T>, value: T) {
        Files.createDirectories(path.parent)
        val tmp = path.resolveSibling("${path.fileName}.tmp")
        Files.writeString(tmp, FileJson.encodeToString(ser, value))
        try {
            Files.move(tmp, path, ATOMIC_MOVE, REPLACE_EXISTING)
        } catch (_: AtomicMoveNotSupportedException) {
            Files.move(tmp, path, REPLACE_EXISTING)
        }
    }
}
