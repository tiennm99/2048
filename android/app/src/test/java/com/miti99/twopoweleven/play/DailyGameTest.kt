package com.miti99.twopoweleven.play

import androidx.lifecycle.ViewModelStore
import com.miti99.twopoweleven.InMemoryDataStore
import com.miti99.twopoweleven.data.Achievement
import com.miti99.twopoweleven.data.DailyProgress
import com.miti99.twopoweleven.data.GamesRepository
import com.miti99.twopoweleven.data.Overview
import com.miti99.twopoweleven.data.Progress
import com.miti99.twopoweleven.data.Counted
import com.miti99.twopoweleven.data.Slot
import com.miti99.twopoweleven.data.Tally
import com.miti99.twopoweleven.game.Action
import com.miti99.twopoweleven.game.DAILY_GOAL
import com.miti99.twopoweleven.game.Direction
import com.miti99.twopoweleven.game.GameMode
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.game.Modes
import com.miti99.twopoweleven.game.dailyChallenge
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

private val LEFT = Action.Slide(Direction.LEFT)
private val PLAYED = Tally(Counted.PLAYED, played = 1)

/** 2 January 2027 and the next date that also has the classic board. */
private const val FIRST = 20_820L
private const val LATER = FIRST + 4

/** 1 January 2027, a date of the shooter. */
private const val SHOOTER_DAY = FIRST - 1

@OptIn(ExperimentalCoroutinesApi::class)
class DailyGameTest {
    private val dispatcher = StandardTestDispatcher()
    private val store = InMemoryDataStore()
    private val models = ViewModelStore()
    private var today = FIRST

    @Before
    fun setUp() = Dispatchers.setMain(dispatcher)

    @After
    fun tearDown() = Dispatchers.resetMain()

    private fun test(block: suspend TestScope.() -> Unit) = runTest(dispatcher) {
        block()
        models.clear()
    }

    /** Opens the challenge of a day as a freshly started app would. */
    private fun TestScope.open(day: Long? = today, mode: GameMode = Modes.of(day?.let(::dailyChallenge)?.mode ?: ModeId.CLASSIC)): GameViewModel {
        val games = GamesRepository(store, backgroundScope)
        val model = GameViewModel(mode, games, { 0 }, { 1 }, dispatcher, day?.let(::dailyChallenge), { today })
        models.put("${models.keys().size}", model)
        runCurrent()
        return model
    }

    /** Puts a game on the disk that sliding left takes to a tile of 512, and that has [score] points before. */
    private fun TestScope.saveNearTheGoal(
        slot: Slot,
        score: Long = 100,
        tile: Long = DAILY_GOAL / 2,
        games: GamesRepository = GamesRepository(store, backgroundScope),
    ) {
        games.save(slot, playing = true, score = score, bestBefore = 0, best = score, tally = PLAYED) {
            """{"mode":"classic-4x4","score":$score,"rng":1,"nextId":3,"won":false,"over":false,"moves":9,"tiles":[""" +
                """{"key":1,"cell":"0,0","value":$tile},{"key":2,"cell":"1,0","value":$tile}]}"""
        }
        runCurrent()
    }

    private fun TestScope.saveGame(slot: Slot, text: String) {
        GamesRepository(store, backgroundScope).save(slot, playing = true, score = 100, bestBefore = 0, best = 100, tally = PLAYED) { text }
        runCurrent()
    }

    private fun GameViewModel.playAny() = assertNotNull(mode.directions.firstNotNullOfOrNull { play(Action.Slide(it)) })

    private suspend fun TestScope.overview(): Overview {
        runCurrent()
        return GamesRepository(store, backgroundScope).overview.first()
    }

    private suspend fun TestScope.daily(): DailyProgress = overview().daily

    @Test
    fun everyAttemptIsTheSameGame() = test {
        val model = open()
        val first = model.ui.value.tiles
        model.playAny()
        assertNotEquals(first, model.ui.value.tiles)
        model.newGame()
        assertEquals(first, model.ui.value.tiles)
        assertEquals("the one of the date", Modes.of(ModeId.CLASSIC).run { tiles(newGame(20270102)) }, first)
        assertNotEquals(first, open(LATER).ui.value.tiles)
    }

    @Test
    fun theGoalCompletesTheDay() = test {
        saveNearTheGoal(Slot.Daily(FIRST))
        val model = open()
        assertFalse(FIRST in daily().done)
        assertNotNull(model.play(LEFT))
        assertEquals(Outcome.Won, model.ui.value.outcome)
        assertEquals(1, model.ui.value.streak)
        assertTrue(FIRST in daily().done)
        assertEquals(1, daily().progress.won)
        model.dismissOutcome()
        model.playAny()
        assertNull("told once", model.ui.value.outcome)
    }

    @Test
    fun aShotThatJumpsOverTheGoalCompletesTheDay() = test {
        today = SHOOTER_DAY
        // The shot goes up its lane to 256, where two more of them wait.
        val lanes = listOf(listOf(8, 256), listOf(256, 128, 64, 32), emptyList(), emptyList(), emptyList())
        var id = 3
        val blocks = lanes.map { lane -> lane.map { """{"id":${id++},"value":$it}""" } }
        saveGame(
            Slot.Daily(today),
            """{"mode":"shooter","lanes":$blocks,"current":{"id":1,"value":32},"next":{"id":2,"value":2},""" +
                """"best":256,"score":100,"rng":1,"nextId":$id,"over":false}""",
        )
        val model = open()
        assertEquals(100, model.ui.value.score)
        val turn = model.play(Action.Shoot(1))!!
        assertFalse(turn.frames.any { frame -> frame.tiles.any { it.value == DAILY_GOAL } })
        assertEquals(2 * DAILY_GOAL, model.ui.value.largest)
        assertEquals(Outcome.Won, model.ui.value.outcome)
        assertTrue(today in daily().done)
    }

    @Test
    fun aLastMoveThatCompletesTheDaySaysSo() = test {
        val rows = listOf(listOf(256, 256, 8, 16), listOf(32, 64, 128, 32), listOf(16, 32, 64, 128), listOf(8, 16, 32, 64))
        val tiles = rows.flatMapIndexed { y, row -> row.mapIndexed { x, value -> """{"key":${y * 4 + x},"cell":"$x,$y","value":$value}""" } }
        saveGame(
            Slot.Daily(FIRST),
            """{"mode":"classic-4x4","score":100,"rng":1,"nextId":16,"won":false,"over":false,"moves":9,"tiles":$tiles}""",
        )
        val model = open()
        assertNotNull(model.play(LEFT))
        assertEquals(Outcome.Over(record = false, timeUp = false, completed = true), model.ui.value.outcome)
        assertEquals(1, model.ui.value.streak)
        assertTrue(FIRST in daily().done)
        assertEquals("also after a restart", model.ui.value.outcome, open().ui.value.outcome)
    }

    @Test
    fun anAttemptAfterTheDayIsDoneAddsNoDay() = test {
        repeat(2) {
            saveNearTheGoal(Slot.Daily(FIRST))
            open().play(LEFT)
        }
        assertEquals(1, daily().done.count)
        assertEquals(2, daily().progress.won)
    }

    @Test
    fun aGameCountsForTheDateItBeganOn() = test {
        saveNearTheGoal(Slot.Daily(FIRST))
        val model = open()
        today = FIRST + 1
        model.setAttended(true)
        assertFalse("goes on after midnight", model.ui.value.expired)
        model.play(LEFT)
        assertEquals(listOf(FIRST..FIRST), daily().done.runs)
        assertEquals("can still go on", 1, daily().done.streak(today))
    }

    @Test
    fun anUnfinishedGameOfYesterdayCanBeResumed() = test {
        saveNearTheGoal(Slot.Daily(FIRST))
        today = FIRST + 1
        assertEquals(FIRST, daily().unfinishedBesides(today))
        assertNull(daily().unfinishedBesides(FIRST))
        val model = open(FIRST)
        assertEquals(100, model.ui.value.score)
        assertFalse(model.ui.value.expired)
        model.play(LEFT)
        assertTrue(FIRST in daily().done)
    }

    @Test
    fun anUnplayedBoardGivesWayToTheNewDay() = test {
        val model = open()
        model.setAttended(true)
        assertFalse(model.ui.value.expired)
        today = FIRST + 1
        assertNull("nothing is played on it", model.play(LEFT) ?: model.play(Action.Slide(Direction.UP)))
        assertTrue(model.ui.value.expired)
        model.dismissExpired()
        model.setAttended(false)
        model.setAttended(true)
        assertTrue("also when the player comes back", model.ui.value.expired)
        assertEquals(0, daily().progress.played)
    }

    @Test
    fun aDayThatIsOverWhenTheAppComesBackGivesWay() = test {
        saveNearTheGoal(Slot.Daily(LATER))
        today = LATER
        val stale = open(FIRST)
        stale.setAttended(true)
        assertTrue(stale.ui.value.expired)
        assertEquals("and writes nothing over the game of today", 100, open().ui.value.score)
    }

    @Test
    fun aNewGameAfterMidnightIsThatOfTheNewDay() = test {
        val model = open()
        model.playAny()
        val board = model.ui.value.tiles
        today = FIRST + 1
        assertTrue(model.outdated)
        model.newGame()
        assertTrue(model.ui.value.expired)
        assertEquals("the board stays until the other one is there", board, model.ui.value.tiles)
    }

    @Test
    fun leavingAFinishedGameDoesNotOpenAnother() = test {
        val model = open()
        while (!model.ui.value.over) model.playAny()
        today = FIRST + 1
        assertTrue(model.ui.value.outcome is Outcome.Over)
        model.leave()
        assertFalse(model.ui.value.expired)
        assertNull(daily().unfinishedBesides(today))
    }

    @Test
    fun theBestScoreIsThatOfTheDay() = test {
        saveNearTheGoal(Slot.Daily(FIRST), score = 5_000)
        val model = open()
        model.newGame()
        model.playAny()
        assertEquals(5_000, model.ui.value.best)
        assertEquals(5_000, daily().bestOn(FIRST))
        today = LATER
        assertEquals(0, daily().bestOn(LATER))
        val next = open()
        assertEquals(0, next.ui.value.best)
        next.playAny()
        assertTrue(daily().bestOn(LATER) < 5_000)
        assertTrue(daily().isPlaying(LATER))
    }

    @Test
    fun theBestScoreOfADayOutlivesTheChallengeOfAnother() = test {
        saveNearTheGoal(Slot.Daily(FIRST), score = 5_000)
        open().play(LEFT)
        val best = daily().bestOn(FIRST)
        assertTrue(best >= 5_000)
        today = FIRST + 1
        open()
        assertEquals(0, daily().bestOn(today))
        today = FIRST
        assertEquals(best, daily().bestOn(FIRST))
        val again = open()
        assertEquals(0, again.ui.value.score)
        assertEquals(best, again.ui.value.best)
        again.playAny()
        assertEquals(best, daily().bestOn(FIRST))
    }

    @Test
    fun twoDaysThatWaitForAFullDiskKeepTheirOwnScores() = test {
        val games = GamesRepository(store, backgroundScope)
        store.failing = true
        saveNearTheGoal(Slot.Daily(FIRST), score = 5_000, games = games)
        saveNearTheGoal(Slot.Daily(LATER), score = 40, games = games)
        store.failing = false
        games.flush()
        assertEquals(40, open(LATER).ui.value.best)
        assertEquals(5_000, daily().bestOn(FIRST))
        assertEquals(2, daily().progress.played)
    }

    @Test
    fun aDayDoneIsNotLostWhenTheDiskWasFull() = test {
        saveNearTheGoal(Slot.Daily(FIRST))
        val model = open()
        store.failing = true
        model.play(LEFT)
        runCurrent()
        model.newGame()
        runCurrent()
        store.failing = false
        model.playAny()
        assertTrue(FIRST in daily().done)
    }

    @Test
    fun onlyAnEarlierScoreOfTheDayCanBeBeaten() = test {
        val model = open()
        while (!model.ui.value.over) model.playAny()
        assertEquals(Outcome.Over(record = false, timeUp = false), model.ui.value.outcome)
        val score = model.ui.value.score
        model.newGame()
        // Plays the other way round, so that the scores differ.
        fun other() = model.mode.directions.reversed().firstNotNullOfOrNull { model.play(Action.Slide(it)) }
        while (!model.ui.value.over) other()
        assertEquals(Outcome.Over(record = model.ui.value.score > score, timeUp = false), model.ui.value.outcome)
    }

    @Test
    fun noMoveIsTakenBack() = test {
        val model = open()
        assertFalse(model.hasUndo)
        model.playAny()
        val before = model.ui.value
        model.undo()
        assertFalse(before.canUndo)
        assertEquals(before, model.ui.value)
    }

    @Test
    fun theModeKeepsItsOwnGameAndRecord() = test {
        saveNearTheGoal(Slot.Mode(ModeId.CLASSIC), score = 30, tile = 2)
        val mode = overview().modes.getValue(ModeId.CLASSIC)
        saveNearTheGoal(Slot.Daily(FIRST), score = 9_000)
        open().play(LEFT)
        assertEquals(mode, overview().modes.getValue(ModeId.CLASSIC))
        assertEquals(ModeId.CLASSIC, overview().last)
        assertEquals(30, open(day = null).ui.value.score)
        assertEquals(DAILY_GOAL, daily().progress.largest)
        assertEquals("a tile is a tile", setOf(Achievement.TILE_128, Achievement.TILE_512), overview().achievements)
    }

    @Test
    fun theChallengeIsNotTheGameToContinue() = test {
        open().playAny()
        assertNull(overview().last)
        assertTrue(daily().isPlaying(FIRST))
    }

    @Test
    fun theRulesOfTheModeAreKnownAfterThoseOfTheChallenge() = test {
        val model = open()
        assertTrue(model.ui.value.rulesUnseen)
        model.markRulesSeen()
        runCurrent()
        assertFalse(open(day = null).ui.value.rulesUnseen)
        assertFalse(open(LATER).ui.value.rulesUnseen)
        assertTrue("another mode", open(FIRST + 1).ui.value.rulesUnseen)
    }

    @Test
    fun aStreakGrowsDayByDayInEveryMode() = test {
        repeat(4) { step ->
            today = FIRST + step
            val slot = Slot.Daily(today)
            // Every mode of the challenge can be read back and played for a date.
            open().run { assertEquals(slot.mode, mode.id) }
            GamesRepository(store, backgroundScope)
                .save(slot, playing = false, score = 0, bestBefore = 0, best = 0, tally = PLAYED.copy(won = 1)) { "" }
            assertEquals(step + 1L, daily().done.streak(today))
        }
    }

    @Test
    fun aDiskWithoutAChallengeHasNone() = test {
        saveNearTheGoal(Slot.Mode(ModeId.CLASSIC))
        assertEquals(DailyProgress(), daily())
        assertEquals(Progress(best = 0, playing = false, score = 0), daily().progress)
    }
}
