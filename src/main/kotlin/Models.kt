import kotlinx.serialization.Serializable

/** Rezultat jednog meča, šalje ga tablet. `points` sa klijenta se ignoriše (vidi [Scoring]). */
@Serializable
data class MatchResult(
    val id: String,
    val nick: String = "",
    val mode: String = "classic",
    val goalsPlayer: Int = 0, val goalsJunie: Int = 0,
    val correct: Int = 0, val wrong: Int = 0, val tech: Int = 0, val fast: Int = 0,
    val symbols: Int = 0, val saves: Int = 0, val win: Boolean = false,
    val rewardPin: Int = 100, val rewardStickers: Int = 300, val rewardPen: Int = 400, val rewardMug: Int = 500,
    val prize: String = "",
    val points: Int = 0,
    val ts: Long = 0,
)

@Serializable
data class DayStats(
    var matches: Int = 0, var wins: Int = 0, var goalsPlayer: Int = 0, var goalsJunie: Int = 0,
    var correct: Int = 0, var wrong: Int = 0, var tech: Int = 0, var points: Int = 0, var best: Int = 0,
)

/** Podešavanja igre koja vidi tablet (§6). */
@Serializable
data class GameConfig(
    val dur: Int = 90,
    val mode: String = "classic",
    val qTime: Int = 5,
    val aiLevel: Int = 2,
    val every: Int = 12,
    val speed: Double = 1.0,
    val goal: Int = 180,
    val taunt: Boolean = true,
    val rewardPin: Int = 100,
    val rewardStickers: Int = 300,
    val rewardPen: Int = 400,
    val rewardMug: Int = 500,
    val symbols: Map<String, Boolean> = SYMBOLS.associateWith { true },
) {
    /** Vraća kopiju u kojoj su sve vrednosti u dozvoljenim opsezima. */
    fun clamped(): GameConfig {
        val pin = rewardPin.coerceIn(0, 10_000)
        val stickers = rewardStickers.coerceIn(pin + 1, 10_001)
        val pen = rewardPen.coerceIn(stickers + 1, 10_002)
        val mug = rewardMug.coerceIn(pen + 1, 10_003)
        return copy(
            dur = dur.coerceIn(30, 300),
            mode = mode.takeIf { it in MODES } ?: "classic",
            qTime = qTime.coerceIn(3, 10),
            aiLevel = aiLevel.coerceIn(1, 3),
            every = every.coerceIn(4, 30),
            speed = (if (speed.isFinite()) speed else 1.0).coerceIn(0.6, 1.6),
            goal = goal.coerceIn(120, 260),
            rewardPin = pin,
            rewardStickers = stickers,
            rewardPen = pen,
            rewardMug = mug,
            symbols = SYMBOLS.associateWith { symbols[it] ?: true },
        )
    }

    companion object {
        val SYMBOLS = listOf("air", "steer", "junie", "idea", "kotlin", "pycharm", "webstorm", "bug")
        val MODES = setOf("classic", "review")
    }
}

/** Sadržaj `data/config.json`. PIN i brojači se ne šalju tabletu. */
@Serializable
data class ConfigFile(
    val adminPin: String = "1234",
    val game: GameConfig = GameConfig(),
    /** Raste kad promoter klikne „Nova runda“; tableti tada vraćaju igru na početni ekran. */
    val round: Long = 0,
    /** Raste pri svakoj izmeni podešavanja; tablet tada odmah povlači novi config. */
    val cfgVer: Long = 0,
)

@Serializable
data class MatchRecord(val match: MatchResult, val onBoard: Boolean = true)

@Serializable
data class LeaderboardEntry(val rank: Int, val nick: String, val points: Int, val mode: String, val ts: Long, val correct: Int = 0, val id: String = "", val prize: String = "")

@Serializable
data class Leaderboard(val day: String, val entries: List<LeaderboardEntry>)

@Serializable
data class MatchResponse(val ok: Boolean, val points: Int, val rank: Int?, val day: String, val duplicate: Boolean)

@Serializable
data class Health(val ok: Boolean, val round: Long, val cfgVer: Long, val time: Long)

@Serializable
data class ServerStatus(val tablets: Int, val devices: List<String>, val round: Long, val urls: List<String>, val day: String)

// ---- pitanja (§5) ----

@Serializable
data class TechQ(val cat: String = "", val q: String, val right: String, val wrong: String, val explain: String = "")

@Serializable
data class ShortcutQ(val keys: String, val action: String, val top15: Boolean = false)

@Serializable
data class AirQ(val q: String, val right: String, val wrong: String, val explain: String = "")

@Serializable
data class QuestionBank(
    val tech: List<TechQ> = emptyList(),
    val shortcuts: List<ShortcutQ> = emptyList(),
    val air: List<AirQ> = emptyList(),
) {
    /** Izbacuje neispravna pitanja: prazan ili isti tačan/netačan odgovor, duple prečice. */
    fun validated(): QuestionBank {
        fun ok(r: String, w: String) = r.isNotBlank() && w.isNotBlank() && r.trim() != w.trim()
        return QuestionBank(
            tech = tech.filter { it.q.isNotBlank() && ok(it.right, it.wrong) },
            shortcuts = shortcuts.filter { it.keys.isNotBlank() && it.action.isNotBlank() }.distinctBy { it.keys.trim() },
            air = air.filter { it.q.isNotBlank() && ok(it.right, it.wrong) },
        )
    }

    val total get() = tech.size + shortcuts.size + air.size
}

@Serializable
data class ApiError(val error: String)
