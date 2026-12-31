package com.miti99.twopoweleven.play

import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.preferencesOf
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.lifecycle.ViewModelStore
import com.miti99.twopoweleven.InMemoryDataStore
import com.miti99.twopoweleven.data.GamesRepository
import com.miti99.twopoweleven.game.Action
import com.miti99.twopoweleven.game.BoardLayout
import com.miti99.twopoweleven.game.Cell
import com.miti99.twopoweleven.game.CellShape
import com.miti99.twopoweleven.game.Direction
import com.miti99.twopoweleven.game.Frame
import com.miti99.twopoweleven.game.Gain
import com.miti99.twopoweleven.game.GameMode
import com.miti99.twopoweleven.game.GameState
import com.miti99.twopoweleven.game.ModeId
import com.miti99.twopoweleven.game.Modes
import com.miti99.twopoweleven.game.Status
import com.miti99.twopoweleven.game.TileView
import com.miti99.twopoweleven.game.Turn
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/**
 * A mode small enough to steer: LEFT scores 10, UP wins, DOWN ends the game, RIGHT is never legal.
 * It has two seconds on the clock when [clockMillis] is set.
 */
private class FakeMode(override val clockMillis: Long? = null) : GameMode {
    data class State(
        override val score: Long = 0,
        override val won: Boolean = false,
        override val over: Boolean = false,
        val moves: Int = 0,
        val ticks: Int = 20,
    ) : GameState {
        override val largest: Long get() = 2
    }

    override val id = if (clockMillis == null) ModeId.CLASSIC else ModeId.RUSH
    override val layout = BoardLayout(1f, 1f, CellShape.SQUARE, listOf(Cell("0,0", .5f, .5f)))
    override val directions = listOf(Direction.LEFT, Direction.RIGHT, Direction.UP, Direction.DOWN)
    override val goal: Long? = if (clockMillis == null) 2048 else null

    override fun newGame(seed: Long): GameState = State()

    override fun play(state: GameState, action: Action): Turn? {
        state as State
        if (state.over) return null
        val next = when (action) {
            Action.Slide(Direction.LEFT) -> state.copy(score = state.score + 10, moves = state.moves + 1)
            Action.Slide(Direction.UP) -> state.copy(won = true, moves = state.moves + 1)
            Action.Slide(Direction.DOWN) -> state.copy(over = true, moves = state.moves + 1)
            Action.Tick -> return Turn(state.copy(ticks = state.ticks - 1, over = state.ticks == 1), emptyList())
            else -> return null
        }
        val gains = if (next.score > state.score) listOf(Gain("0,0", 10)) else emptyList()
        return Turn(next, listOf(Frame(tiles(next), gains = gains)))
    }

    override fun legalActions(state: GameState): List<Action> = directions.map { Action.Slide(it) }
    override fun tiles(state: GameState) = listOf(TileView(1, "0,0", 2))
    override fun status(state: GameState) = Status(timeLeftMillis = clockMillis?.let { (state as State).ticks * it })
    override fun isStarted(state: GameState) = (state as State).moves > 0
    override fun encode(state: GameState) = (state as State).run { "$score $won $over $moves $ticks" }
    override fun decode(text: String): GameState? {
        val parts = text.split(' ').takeIf { it.size == 5 } ?: return null
        return State(parts[0].toLong(), parts[1].toBoolean(), parts[2].toBoolean(), parts[3].toInt(), parts[4].toInt())
    }
}

private val LEFT = Action.Slide(Direction.LEFT)
private val RIGHT = Action.Slide(Direction.RIGHT)
private val UP = Action.Slide(Direction.UP)
private val DOWN = Action.Slide(Direction.DOWN)

@OptIn(ExperimentalCoroutinesApi::class)
class GameViewModelTest {
    private val dispatcher = StandardTestDispatcher()
    private val store = InMemoryDataStore()
    private val models = ViewModelStore()

    @Before
    fun setUp() = Dispatchers.setMain(dispatcher)

    @After
    fun tearDown() = Dispatchers.resetMain()

    /** Stops the clocks at the end, or the test would wait for them for ever. */
    private fun test(block: suspend TestScope.() -> Unit) = runTest(dispatcher) {
        block()
        models.clear()
    }

    /** Opens a mode as a freshly started app would. */
    private fun TestScope.open(mode: GameMode = FakeMode(), disk: InMemoryDataStore = store): GameViewModel {
        val games = GamesRepository(disk, backgroundScope)
        val model = GameViewModel(mode, games, now = { testScheduler.currentTime }, seed = { 1 }, background = dispatcher)
        models.put("${models.keys().size}", model)
        runCurrent()
        return model
    }

    @Test
    fun startsAGameAndShowsTheRulesOnce() = test {
        val model = open()
        assertTrue(model.ui.value.ready)
        assertTrue(model.ui.value.rulesUnseen)
        assertFalse(model.ui.value.inProgress)
        model.markRulesSeen()
        runCurrent()
        assertFalse(open().ui.value.rulesUnseen)
    }

    @Test
    fun aRestartedAppGoesOnWithTheGame() = test {
        val model = open()
        repeat(3) { assertNotNull(model.play(LEFT)) }
        runCurrent()
        val again = open().ui.value
        assertEquals(30, again.score)
        assertEquals(30, again.best)
        assertTrue(again.inProgress)
        assertFalse(again.fresh)
        assertNull(again.outcome)
    }

    @Test
    fun aBrokenSaveStartsANewGameAndKeepsTheRecord() = test {
        val games = GamesRepository(store, backgroundScope)
        games.save(ModeId.CLASSIC, playing = true, score = 5, bestBefore = 0, best = 70) { "not a game" }
        runCurrent()
        val ui = open().ui.value
        assertEquals(0, ui.score)
        assertEquals(70, ui.best)
        assertTrue(ui.fresh)
    }

    @Test
    fun writesInOrderEvenWhenTheDiskIsSlow() = test {
        val slow = InMemoryDataStore(writeMillis = 50)
        val model = open(disk = slow)
        advanceTimeBy(500)
        repeat(20) {
            model.play(LEFT)
            advanceTimeBy(10)
        }
        advanceTimeBy(500)
        assertEquals("200 false false 20 20", open(disk = slow).also { advanceTimeBy(500) }.mode.encode(
            slow.current.asMap().entries.first { it.key.name == "game_classic-4x4" }.value.toString()
                .let { FakeMode().decode(it)!! },
        ))
        assertTrue("moves that wait go out together", slow.writes < 20)
    }

    @Test
    fun aFailedWriteDoesNotStopTheNextOne() = test {
        val model = open()
        store.failNext = true
        model.play(LEFT)
        runCurrent()
        model.play(LEFT)
        runCurrent()
        assertEquals(20, open().ui.value.score)
    }

    @Test
    fun aFailedReadIsTriedAgain() = test {
        open().play(LEFT)
        runCurrent()
        store.failReads = 3
        val again = open()
        assertFalse(again.ui.value.ready)
        advanceTimeBy(1_000)
        assertEquals(10, again.ui.value.score)
    }

    @Test
    fun aGameThatCannotBeReadIsNotOverwrittenBeforeTheFirstMove() = test {
        open().play(LEFT)
        runCurrent()
        store.failReads = 5
        val blind = open()
        advanceTimeBy(5_000)
        assertTrue(blind.ui.value.ready)
        assertEquals(0, blind.ui.value.score)
        assertEquals("the saved game is still there", 10, open().ui.value.score)
        blind.play(LEFT)
        blind.play(LEFT)
        runCurrent()
        assertEquals(20, open().ui.value.score)
    }

    @Test
    fun theOverviewComesBackAfterFailedReads() = test {
        open().play(LEFT)
        runCurrent()
        store.failReads = 8
        val games = GamesRepository(store, backgroundScope)
        assertEquals(ModeId.CLASSIC, games.overview.first().last)
        assertEquals(0, store.failReads)
    }

    @Test
    fun anIllegalMoveChangesNothing() = test {
        val model = open()
        model.play(LEFT)
        val before = model.ui.value
        assertNull(model.play(RIGHT))
        assertEquals(before.copy(move = Move(before.move.id + 1, refused = true)), model.ui.value)
    }

    @Test
    fun tellsAboutTheGoalOnlyTheFirstTime() = test {
        val model = open()
        model.play(UP)
        assertEquals(Outcome.Won, model.ui.value.outcome)
        model.play(LEFT)
        assertEquals("waits until it is seen", Outcome.Won, model.ui.value.outcome)
        model.dismissOutcome()
        model.play(UP)
        assertNull(model.ui.value.outcome)
        runCurrent()
        val again = open()
        again.play(UP)
        assertNull(again.ui.value.outcome)
    }

    @Test
    fun aRecordIsNoticedEvenAfterARestart() = test {
        val model = open()
        model.play(LEFT)
        runCurrent()
        val again = open()
        again.play(LEFT)
        again.play(DOWN)
        assertEquals(Outcome.Over(record = true, timeUp = false), again.ui.value.outcome)
        again.newGame()
        again.play(LEFT)
        again.play(DOWN)
        assertEquals(Outcome.Over(record = false, timeUp = false), again.ui.value.outcome)
        assertEquals(20, again.ui.value.best)
    }

    @Test
    fun aFinishedGameIsShownAgainUntilThePlayerLeavesIt() = test {
        val model = open()
        model.play(DOWN)
        runCurrent()
        val again = open()
        assertTrue(again.ui.value.outcome is Outcome.Over)
        again.dismissOutcome()
        assertNull(again.play(LEFT))
        assertTrue(again.ui.value.outcome is Outcome.Over)
        again.leave()
        runCurrent()
        assertNull(open().ui.value.outcome)
    }

    @Test
    fun leavingKeepsAGameInProgress() = test {
        val model = open()
        model.play(LEFT)
        model.leave()
        assertEquals(10, model.ui.value.score)
    }

    @Test
    fun undoTakesBackUpToFiveMoves() = test {
        val model = open()
        assertFalse(model.ui.value.canUndo)
        repeat(7) { model.play(LEFT) }
        val epoch = model.ui.value.epoch
        repeat(5) {
            assertTrue(model.ui.value.canUndo)
            model.undo()
        }
        assertEquals(20, model.ui.value.score)
        assertEquals("the board is replaced", epoch + 5, model.ui.value.epoch)
        assertFalse(model.ui.value.canUndo)
        val before = model.ui.value
        model.undo()
        assertEquals("nothing is left to take back", before, model.ui.value)
    }

    @Test
    fun undoIsSaidLikeAMove() = test {
        val model = open()
        model.play(LEFT)
        val move = model.ui.value.move
        model.undo()
        assertEquals(Move(move.id + 1, undone = true), model.ui.value.move)
        model.play(LEFT)
        assertFalse(model.ui.value.move.undone)
    }

    @Test
    fun aRefusedMoveIsNotTakenBack() = test {
        val model = open()
        model.play(LEFT)
        model.play(RIGHT)
        model.undo()
        assertEquals(0, model.ui.value.score)
        assertFalse(model.ui.value.canUndo)
    }

    @Test
    fun theSameMoveAfterAnUndoGivesTheSameGame() = test {
        ModeId.entries.map(Modes::of).filter { it.clockMillis == null }.forEach { mode ->
            val model = open(mode)
            repeat(20) { step ->
                val before = model.ui.value
                val action = (mode.directions.map { Action.Slide(it) } + List(mode.layout.launchCells.size) { Action.Shoot(it) })
                    .let { all -> List(all.size) { all[(step + it) % all.size] } }
                    .first { model.play(it) != null }
                val after = model.ui.value
                model.undo()
                assertEquals(before.tiles, model.ui.value.tiles)
                assertEquals(before.status, model.ui.value.status)
                assertNotNull(model.play(action))
                assertEquals(after.tiles, model.ui.value.tiles)
                assertEquals(after.status, model.ui.value.status)
                assertEquals(after.score, model.ui.value.score)
            }
            val board = model.ui.value.tiles
            runCurrent()
            val again = open(mode)
            assertEquals(board, again.ui.value.tiles)
            repeat(5) {
                model.undo()
                again.undo()
                assertEquals(model.ui.value.tiles, again.ui.value.tiles)
            }
            assertFalse(again.ui.value.canUndo)
        }
    }

    @Test
    fun aGameThatUsedUndoSetsNoRecord() = test {
        val model = open()
        repeat(3) { model.play(LEFT) }
        model.undo()
        assertEquals("reached before the undo", 30, model.ui.value.best)
        repeat(3) { model.play(LEFT) }
        assertEquals(50, model.ui.value.score)
        assertEquals(30, model.ui.value.best)
        runCurrent()
        val again = open()
        assertEquals("also after a restart", 30, again.ui.value.best)
        again.play(LEFT)
        again.play(DOWN)
        assertEquals(Outcome.Over(record = false, timeUp = false), again.ui.value.outcome)
        assertEquals(30, again.ui.value.best)
        runCurrent()
        assertEquals(30, GamesRepository(store, backgroundScope).overview.first().modes.getValue(ModeId.CLASSIC).best)
        again.newGame()
        repeat(4) { again.play(LEFT) }
        assertEquals("the next game counts again", 40, again.ui.value.best)
        again.play(DOWN)
        assertEquals(Outcome.Over(record = true, timeUp = false), again.ui.value.outcome)
    }

    @Test
    fun undoGoesOnFromAFinishedGameEvenAfterARestart() = test {
        val model = open()
        model.play(LEFT)
        model.play(DOWN)
        assertEquals(Outcome.Over(record = true, timeUp = false), model.ui.value.outcome)
        runCurrent()
        val again = open()
        assertTrue(again.ui.value.canUndo)
        again.undo()
        assertNull(again.ui.value.outcome)
        assertTrue(again.ui.value.inProgress)
        assertEquals(10, again.ui.value.score)
        again.play(DOWN)
        assertEquals(Outcome.Over(record = false, timeUp = false), again.ui.value.outcome)
    }

    @Test
    fun aWinTakenBackIsNotShownButAnEarlierOneIs() = test {
        val model = open()
        model.play(UP)
        model.play(LEFT)
        model.undo()
        assertEquals("not seen yet", Outcome.Won, model.ui.value.outcome)
        model.undo()
        assertNull(model.ui.value.outcome)
        model.play(UP)
        assertEquals(Outcome.Won, model.ui.value.outcome)
    }

    @Test
    fun thePlayerIsToldOnceInAGameThatTheRecordIsOff() = test {
        val model = open()
        repeat(3) { model.play(LEFT) }
        assertFalse(model.ui.value.recordNotice)
        model.undo()
        assertTrue(model.ui.value.recordNotice)
        model.undo()
        assertTrue("until it has been read", model.ui.value.recordNotice)
        model.dismissRecordNotice()
        model.undo()
        assertFalse(model.ui.value.recordNotice)
        model.play(LEFT)
        runCurrent()
        val again = open()
        again.undo()
        assertFalse("nor after a restart", again.ui.value.recordNotice)
    }

    @Test
    fun aNewGameForgetsTheHistory() = test {
        val model = open()
        model.play(LEFT)
        model.play(LEFT)
        model.undo()
        model.newGame()
        assertFalse(model.ui.value.canUndo)
        assertFalse(model.ui.value.recordNotice)
        runCurrent()
        val again = open()
        assertFalse(again.ui.value.canUndo)
        again.play(LEFT)
        again.play(LEFT)
        again.play(LEFT)
        assertEquals(30, again.ui.value.best)
    }

    @Test
    fun aGameTakenBackToItsFirstBoardMakesRoomForOneThatCounts() = test {
        val model = open()
        repeat(2) { model.play(LEFT) }
        repeat(2) { model.undo() }
        runCurrent()
        val restarted = open()
        model.leave()
        for (next in listOf(restarted, model)) {
            assertTrue(next.ui.value.fresh)
            assertEquals("reached before the undo", 20, next.ui.value.best)
            repeat(3) { next.play(LEFT) }
            next.play(DOWN)
            assertEquals(30, next.ui.value.best)
            assertEquals(Outcome.Over(record = true, timeUp = false), next.ui.value.outcome)
        }
    }

    @Test
    fun aGameTakenBackToItsFirstBoardSetsNoRecordWhileThePlayerStays() = test {
        val model = open()
        model.play(LEFT)
        model.undo()
        repeat(3) { model.play(LEFT) }
        assertEquals(10, model.ui.value.best)
    }

    @Test
    fun aGameSavedWithoutAHistoryGoesOn() = test {
        store.updateData {
            preferencesOf(
                stringPreferencesKey("game_classic-4x4") to "40 false false 4 20",
                booleanPreferencesKey("playing_classic-4x4") to true,
                longPreferencesKey("score_classic-4x4") to 40L,
                longPreferencesKey("best_classic-4x4") to 70L,
                longPreferencesKey("best_before_classic-4x4") to 70L,
            )
        }
        val model = open()
        assertEquals(40, model.ui.value.score)
        assertEquals(70, model.ui.value.best)
        assertFalse(model.ui.value.canUndo)
        repeat(4) { model.play(LEFT) }
        assertEquals("and still counts for the record", 80, model.ui.value.best)
        assertTrue(model.ui.value.canUndo)
    }

    @Test
    fun aBrokenHistoryIsLeftOutAndTheGameStays() = test {
        val games = GamesRepository(store, backgroundScope)
        val history = { listOf("0 false false 0 20", "not a game") }
        games.save(ModeId.CLASSIC, playing = true, score = 20, bestBefore = 0, best = 20, usedUndo = true, history = history) {
            "20 false false 2 20"
        }
        runCurrent()
        val model = open()
        assertEquals(20, model.ui.value.score)
        assertFalse(model.ui.value.canUndo)
        model.play(LEFT)
        assertEquals("a move was taken back before", 20, model.ui.value.best)
    }

    @Test
    fun noMoveIsTakenBackAgainstTheClock() = test {
        val model = open(FakeMode(clockMillis = 100))
        assertFalse(model.hasUndo)
        model.play(LEFT)
        assertFalse(model.ui.value.canUndo)
        model.undo()
        assertEquals(10, model.ui.value.score)
        assertFalse(model.ui.value.move.undone)
    }

    @Test
    fun theOverviewNamesTheLastUnfinishedGame() = test {
        val games = GamesRepository(store, backgroundScope)
        open().play(LEFT)
        runCurrent()
        val rush = open(FakeMode(clockMillis = 100))
        rush.play(LEFT)
        runCurrent()
        assertEquals(ModeId.RUSH, games.overview.first().last)
        rush.play(DOWN)
        runCurrent()
        assertEquals(ModeId.CLASSIC, games.overview.first().last)
        assertEquals(10, games.overview.first().modes.getValue(ModeId.RUSH).best)
    }

    @Test
    fun deletingEverythingLeavesNothing() = test {
        val model = open()
        model.play(LEFT)
        GamesRepository(store, backgroundScope).clear()
        runCurrent()
        model.setAttended(true)
        model.setAttended(false)
        runCurrent()
        assertTrue(store.current.asMap().isEmpty())
    }

    @Test
    fun theClockWaitsForTheFirstMoveAndForThePlayer() = test {
        val model = open(FakeMode(clockMillis = 100))
        model.setAttended(true)
        advanceTimeBy(5_000)
        assertEquals(2_000L, model.timeLeft.value)
        model.play(LEFT)
        advanceTimeBy(501)
        assertEquals(1_500L, model.timeLeft.value)
        model.setAttended(false)
        advanceTimeBy(60_000)
        assertEquals(1_500L, model.timeLeft.value)
        model.setAttended(true)
        advanceTimeBy(501)
        assertEquals(1_000L, model.timeLeft.value)
    }

    @Test
    fun partsOfATickAreNotLostInPauses() = test {
        val model = open(FakeMode(clockMillis = 100))
        model.setAttended(true)
        model.play(LEFT)
        // Ten times 70 milliseconds of play with pauses in between.
        repeat(10) {
            advanceTimeBy(70)
            model.setAttended(false)
            advanceTimeBy(1_000)
            model.setAttended(true)
        }
        assertEquals(1_300L, model.timeLeft.value)
    }

    @Test
    fun theClockDoesNotDriftWhenWakeUpsAreLate() = test {
        var late = 0L
        val games = GamesRepository(store, backgroundScope)
        val model = GameViewModel(FakeMode(clockMillis = 100), games, { testScheduler.currentTime + late }, { 1 }, dispatcher)
        models.put("late", model)
        runCurrent()
        model.setAttended(true)
        model.play(LEFT)
        advanceTimeBy(101)
        late = 730
        advanceTimeBy(100)
        // 931 milliseconds have passed.
        assertEquals(1_100L, model.timeLeft.value)
    }

    @Test
    fun theGameEndsWithTheClock() = test {
        val model = open(FakeMode(clockMillis = 100))
        model.setAttended(true)
        model.play(LEFT)
        advanceTimeBy(1_999)
        assertNull(model.ui.value.outcome)
        advanceTimeBy(2)
        assertEquals(Outcome.Over(record = true, timeUp = true), model.ui.value.outcome)
        assertNull(model.play(LEFT))
        assertEquals(10, model.ui.value.score)
    }

    @Test
    fun theTimeLeftSurvivesARestart() = test {
        val model = open(FakeMode(clockMillis = 100))
        model.setAttended(true)
        model.play(LEFT)
        advanceTimeBy(701)
        model.setAttended(false)
        runCurrent()
        assertEquals(1_300L, open(FakeMode(clockMillis = 100)).timeLeft.value)
    }

    @Test
    fun theClockOfASavedGameRunsWhenThePlayerWasThereFirst() = test {
        val model = open(FakeMode(clockMillis = 100))
        model.setAttended(true)
        model.play(LEFT)
        model.setAttended(false)
        runCurrent()
        val again = GameViewModel(FakeMode(clockMillis = 100), GamesRepository(store, backgroundScope), { testScheduler.currentTime }, { 1 }, dispatcher)
        models.put("again", again)
        again.setAttended(true)
        advanceTimeBy(501)
        assertEquals(1_500L, again.timeLeft.value)
    }
}
