package com.aagstudios.symposium.domain

import com.aagstudios.symposium.data.EntityRecord
import com.aagstudios.symposium.data.EntityTypes
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GraphTest {
    private fun entity(id: String, type: String, title: String, content: JSONObject = JSONObject()) =
        EntityRecord(
            id = id,
            entityType = type,
            title = title,
            summary = null,
            contentJson = content.toString(),
            createdAt = "2026-01-01T00:00:00Z",
            updatedAt = "2026-01-01T00:00:00Z",
            revealedAt = null,
            hasStage2 = false,
        )

    @Test
    fun buildGraph_linksMembersOrphansAndHubs() {
        val a = entity("a", EntityTypes.OBSERVATION, "A")
        val b = entity(
            "b", EntityTypes.SELF_OBSERVATION, "B",
            JSONObject().put(
                "links",
                JSONArray().put(
                    JSONObject().put("targetId", "a").put("targetType", EntityTypes.OBSERVATION).put("note", "Both entries mention light."),
                ),
            ),
        )
        val c = entity("c", EntityTypes.CONNECTION, "C", JSONObject().put("memberIds", JSONArray().put("a")))
        val d = entity("d", EntityTypes.SELF_STRING, "D")

        val graph = GraphRules.buildGraph(listOf(a, b, c, d))
        assertEquals(4, graph.nodes.size)
        assertEquals(2, graph.edges.size)
        assertEquals(listOf("d"), graph.orphans.map { it.id })
        assertEquals("a", graph.hubs[0].id)
        assertEquals(2, graph.hubs[0].degree)
        assertEquals(4, graph.hubs.size)

        val link = graph.edges.first { it.kind == "link" }
        assertEquals("b", link.sourceId)
        assertEquals("a", link.targetId)
        assertEquals("Both entries mention light.", link.shared)

        val member = graph.edges.first { it.kind == "member" }
        assertEquals("c", member.sourceId)
        assertEquals("a", member.targetId)
        assertEquals("\u201CA\u201D is a member of the Connection \u201CC\u201D.", member.shared)
    }

    @Test
    fun buildGraph_ignoresLinksOutsideTheList() {
        val a = entity(
            "a", EntityTypes.OBSERVATION, "A",
            JSONObject().put("links", JSONArray().put(JSONObject().put("targetId", "zzz").put("targetType", EntityTypes.OBSERVATION).put("note", "Both mention light."))),
        )
        val graph = GraphRules.buildGraph(listOf(a))
        assertTrue(graph.edges.isEmpty())
        assertEquals(listOf("a"), graph.orphans.map { it.id })
        assertEquals(0, graph.hubs[0].degree)
    }

    @Test
    fun buildGraph_emptyList() {
        val graph = GraphRules.buildGraph(emptyList())
        assertTrue(graph.nodes.isEmpty())
        assertTrue(graph.edges.isEmpty())
        assertTrue(graph.orphans.isEmpty())
        assertTrue(graph.hubs.isEmpty())
    }
}
