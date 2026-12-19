package com.aagstudios.symposium.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PlaygroundRulesTest {
    private val now = "2026-01-01T00:00:00Z"

    @Test
    fun setTitle_trimsAndCapsLength() {
        val board = PlaygroundRules.setTitle(PlaygroundBoard(), "My board")
        assertEquals("My board", board.title)
        val long = PlaygroundRules.setTitle(PlaygroundBoard(), "x".repeat(500))
        assertEquals(PlaygroundRules.MAX_TITLE, long.title.length)
    }

    @Test
    fun addNote_rejectsBlankAndKeepsText() {
        val empty = PlaygroundRules.addNote(PlaygroundBoard(), "   ", "n1", now)
        assertNull(empty)
        val board = PlaygroundRules.addNote(PlaygroundBoard(), "  Ocean waves  ", "n1", now)
        assertNotNull(board)
        board!!
        assertEquals(1, board.notes.size)
        assertEquals("Ocean waves", board.notes[0].text)
        assertEquals(now, board.notes[0].createdAt)
        val capped = PlaygroundRules.addNote(PlaygroundBoard(), "a".repeat(9000), "n2", now)!!
        assertEquals(PlaygroundRules.MAX_NOTE_TEXT, capped.notes[0].text.length)
    }

    @Test
    fun deleteNote_removesOnlyThatNote() {
        var board = PlaygroundRules.addNote(PlaygroundBoard(), "One", "n1", now)!!
        board = PlaygroundRules.addNote(board, "Two", "n2", now)!!
        board = PlaygroundRules.deleteNote(board, "n1")
        assertEquals(listOf("n2"), board.notes.map { it.id })
    }

    @Test
    fun addEquation_needsBodyAndTrimsLabel() {
        assertNull(PlaygroundRules.addEquation(PlaygroundBoard(), "Speed", "   ", "e1"))
        val board = PlaygroundRules.addEquation(PlaygroundBoard(), "  Speed  ", "v = d / t", "e1")!!
        assertEquals("Speed", board.equations[0].label)
        assertEquals("v = d / t", board.equations[0].body)
        val deleted = PlaygroundRules.deleteEquation(board, "e1")
        assertTrue(deleted.equations.isEmpty())
    }

    @Test
    fun checklist_addToggleDelete() {
        assertNull(PlaygroundRules.addChecklist(PlaygroundBoard(), "  ", "c1"))
        var board = PlaygroundRules.addChecklist(PlaygroundBoard(), "Read chapter", "c1")!!
        assertFalse(board.checklist[0].done)
        board = PlaygroundRules.toggleChecklist(board, "c1")
        assertTrue(board.checklist[0].done)
        board = PlaygroundRules.toggleChecklist(board, "c1")
        assertFalse(board.checklist[0].done)
        board = PlaygroundRules.deleteChecklist(board, "c1")
        assertTrue(board.checklist.isEmpty())
    }

    @Test
    fun logFocus_addsRoundedSecondsAndSession() {
        val once = PlaygroundRules.logFocus(PlaygroundBoard(), 1500.0)
        assertEquals(1, once.focusSessions)
        assertEquals(1500, once.focusSeconds)
        val twice = PlaygroundRules.logFocus(once, 0.0)
        assertEquals(2, twice.focusSessions)
        assertEquals(1501, twice.focusSeconds)
        val capped = PlaygroundRules.logFocus(PlaygroundBoard(), 1500.4)
        assertEquals(1500, capped.focusSeconds)
    }

    @Test
    fun stats_countsOpenAndDone() {
        var board = PlaygroundRules.addNote(PlaygroundBoard(), "Note", "n1", now)!!
        board = PlaygroundRules.addEquation(board, "E", "a = b", "e1")!!
        board = PlaygroundRules.addChecklist(board, "Open item", "c1")!!
        board = PlaygroundRules.addChecklist(board, "Done item", "c2")!!
        board = PlaygroundRules.toggleChecklist(board, "c2")
        val stats = PlaygroundRules.stats(board)
        assertEquals(1, stats.notes)
        assertEquals(1, stats.equations)
        assertEquals(1, stats.open)
        assertEquals(1, stats.done)
    }

    @Test
    fun formatDuration_showsMinutesAndHours() {
        assertEquals("0s", PlaygroundRules.formatDuration(0))
        assertEquals("25m", PlaygroundRules.formatDuration(1500))
        assertEquals("1h 5m", PlaygroundRules.formatDuration(3900))
    }

    @Test
    fun clear_returnsEmptyBoard() {
        var board = PlaygroundRules.addNote(PlaygroundBoard(), "Note", "n1", now)!!
        board = PlaygroundRules.setTitle(board, "Title")
        board = PlaygroundRules.logFocus(board, 1500.0)
        val cleared = PlaygroundRules.clear()
        assertEquals("", cleared.title)
        assertTrue(cleared.notes.isEmpty())
        assertTrue(cleared.equations.isEmpty())
        assertTrue(cleared.checklist.isEmpty())
        assertEquals(0, cleared.focusSessions)
        assertEquals(0, cleared.focusSeconds)
    }

    @Test
    fun expansionInput_includesTitleAndNotes() {
        var board = PlaygroundRules.setTitle(PlaygroundBoard(), "Tides")
        board = PlaygroundRules.addNote(board, "The moon pulls the sea.", "n1", now)!!
        val typed = PlaygroundRules.expansionInput("  What causes spring tides?  ", board)
        assertEquals("What causes spring tides?", typed)
        val fromBoard = PlaygroundRules.expansionInput("   ", board)
        assertTrue(fromBoard.contains("The moon pulls the sea."))
    }

    @Test
    fun jsonRoundTrip_keepsBoardContent() {
        var board = PlaygroundRules.setTitle(PlaygroundBoard(), "Tides")
        board = board.copy(researchNotes = "Research text")
        board = PlaygroundRules.addNote(board, "Note one", "n1", now)!!
        board = PlaygroundRules.addEquation(board, "Gravity", "F = G m1 m2 / r^2", "e1")!!
        board = PlaygroundRules.addChecklist(board, "Check item", "c1")!!
        board = PlaygroundRules.toggleChecklist(board, "c1")
        board = PlaygroundRules.logFocus(board, 1500.0)
        val parsed = PlaygroundRules.parse(PlaygroundRules.toJson(board))
        assertEquals(board, parsed)
    }

    @Test
    fun parse_handlesMissingGarbageAndBadCounters() {
        assertEquals(PlaygroundBoard(), PlaygroundRules.parse(null))
        assertEquals(PlaygroundBoard(), PlaygroundRules.parse("not json"))
        val parsed = PlaygroundRules.parse(
            """{"title":"T","focusSessions":-4,"focusSeconds":-10,"notes":[{"id":"n1","text":"   ","createdAt":"x"}],"checklist":[{"id":"c1","text":"Ok","done":"yes"}]}""",
        )
        assertEquals("T", parsed.title)
        assertEquals(0, parsed.focusSessions)
        assertEquals(0, parsed.focusSeconds)
        assertTrue(parsed.notes.isEmpty())
        assertEquals(1, parsed.checklist.size)
        assertTrue(parsed.checklist[0].text == "Ok")
    }

    @Test
    fun limits_capCollections() {
        var board = PlaygroundBoard()
        repeat(PlaygroundRules.MAX_NOTES) { i ->
            board = PlaygroundRules.addNote(board, "Note $i", "n$i", now)!!
        }
        assertNull(PlaygroundRules.addNote(board, "One more", "extra", now))

        var eq = PlaygroundBoard()
        repeat(PlaygroundRules.MAX_EQUATIONS) { i ->
            eq = PlaygroundRules.addEquation(eq, "L$i", "b", "e$i")!!
        }
        assertNull(PlaygroundRules.addEquation(eq, "L", "b", "extra"))

        var cl = PlaygroundBoard()
        repeat(PlaygroundRules.MAX_CHECKLIST) { i ->
            cl = PlaygroundRules.addChecklist(cl, "Item $i", "c$i")!!
        }
        assertNull(PlaygroundRules.addChecklist(cl, "One more", "extra"))
    }
}
