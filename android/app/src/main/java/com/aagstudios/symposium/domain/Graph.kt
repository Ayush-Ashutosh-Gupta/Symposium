package com.aagstudios.symposium.domain

import com.aagstudios.symposium.core.Json
import com.aagstudios.symposium.data.EntityRecord
import com.aagstudios.symposium.data.EntityTypes
import org.json.JSONObject

data class GraphNode(val id: String, val type: String, val title: String)

data class GraphEdge(
    val sourceId: String,
    val targetId: String,
    val kind: String,
    val shared: String,
)

data class GraphHub(val id: String, val title: String, val degree: Int)

data class GraphData(
    val nodes: List<GraphNode>,
    val edges: List<GraphEdge>,
    val orphans: List<GraphNode>,
    val hubs: List<GraphHub>,
)

/** Deterministic graph from links and connection membership (website buildGraph). */
object GraphRules {
    fun buildGraph(entities: List<EntityRecord>): GraphData {
        val nodes = entities.map { GraphNode(it.id, it.entityType, it.title) }
        val ids = nodes.map { it.id }.toSet()
        val titles = nodes.associate { it.id to it.title }
        val edges = ArrayList<GraphEdge>()
        val degree = HashMap<String, Int>()
        fun bump(id: String) {
            degree[id] = (degree[id] ?: 0) + 1
        }
        for (entity in entities) {
            val content = Json.parseObject(entity.contentJson) ?: JSONObject()
            val links = content.optJSONArray("links")
            if (links != null) {
                for (i in 0 until links.length()) {
                    val link = links.optJSONObject(i) ?: continue
                    val targetId = Json.optString(link, "targetId") ?: continue
                    if (targetId in ids && targetId != entity.id) {
                        edges.add(
                            GraphEdge(
                                sourceId = entity.id,
                                targetId = targetId,
                                kind = "link",
                                shared = Json.optString(link, "note") ?: "",
                            ),
                        )
                        bump(entity.id)
                        bump(targetId)
                    }
                }
            }
            if (entity.entityType == EntityTypes.CONNECTION) {
                val members = content.optJSONArray("memberIds")
                if (members != null) {
                    for (i in 0 until members.length()) {
                        val memberId = members.opt(i)
                        if (memberId is String && memberId in ids && memberId != entity.id) {
                            edges.add(
                                GraphEdge(
                                    sourceId = entity.id,
                                    targetId = memberId,
                                    kind = "member",
                                    shared = "\u201C${titles[memberId] ?: memberId}\u201D is a member of the Connection \u201C${entity.title}\u201D.",
                                ),
                            )
                            bump(entity.id)
                            bump(memberId)
                        }
                    }
                }
            }
        }
        val hubs = nodes
            .map { GraphHub(it.id, it.title, degree[it.id] ?: 0) }
            .sortedByDescending { it.degree }
            .take(5)
        val orphans = nodes.filter { !degree.containsKey(it.id) }
        return GraphData(nodes, edges, orphans, hubs)
    }
}
