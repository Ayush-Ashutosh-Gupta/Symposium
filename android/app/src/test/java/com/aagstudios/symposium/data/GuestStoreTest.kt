package com.aagstudios.symposium.data

import com.aagstudios.symposium.domain.EntityContent
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.GuestMode
import kotlinx.coroutines.test.runTest
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private class MemoryGuestStorage(
    var rows: List<GuestEntityRow> = emptyList(),
    var saveOk: Boolean = true,
) : GuestStorage {
    override fun load(): List<GuestEntityRow> = rows
    override fun save(rows: List<GuestEntityRow>): Boolean {
        if (!saveOk) return false
        this.rows = rows
        return true
    }
    override fun clear(): Boolean {
        rows = emptyList()
        return true
    }
}

private class FakeAccountRepo(
    private val workspace: FlowResult<Workspace> = FlowResult.Ok(Workspace("ws-1", "Personal workspace")),
    private val failTitle: String? = null,
) : WorkspaceRepo {
    val createdTitles = ArrayList<String>()
    val stage2 = HashMap<String, String>()
    val revealed = HashMap<String, String>()
    private var nextId = 1

    override suspend fun ensureWorkspace(userId: String): FlowResult<Workspace> = workspace
    override suspend fun listEntities(userId: String, limit: Int): FlowResult<List<EntitySummary>> = FlowResult.Ok(emptyList())
    override suspend fun listEntitiesFull(userId: String, limit: Int): FlowResult<List<EntityRecord>> = FlowResult.Ok(emptyList())
    override suspend fun getEntity(id: String, userId: String): FlowResult<EntityRecord> = FlowResult.Fail("no", "not_found")
    override suspend fun createEntity(
        userId: String,
        workspaceId: String,
        entityType: String,
        title: String,
        summary: String?,
        content: JSONObject,
    ): FlowResult<EntityRecord> {
        if (title == failTitle) return FlowResult.Fail("The server refused this entry.", "db")
        createdTitles.add(title)
        return FlowResult.Ok(
            EntityRecord("new-${nextId++}", entityType, title, summary, content.toString(), "2026-12-20T00:00:00Z", "2026-12-20T00:00:00Z", null, false),
        )
    }
    override suspend fun updateEntityContent(id: String, userId: String, content: JSONObject): FlowResult<Unit> = FlowResult.Ok(Unit)
    override suspend fun updateEntitySummary(id: String, userId: String, summary: String): FlowResult<Unit> = FlowResult.Ok(Unit)
    override suspend fun updateStage2(id: String, userId: String, stage2: JSONObject): FlowResult<Unit> {
        this.stage2[id] = stage2.toString()
        return FlowResult.Ok(Unit)
    }
    override suspend fun revealStage2(id: String, userId: String, nowIso: String): FlowResult<RevealData> {
        revealed[id] = nowIso
        return FlowResult.Ok(RevealData("{}", nowIso))
    }
    override suspend fun hideStage2(id: String, userId: String): FlowResult<Unit> = FlowResult.Ok(Unit)
    override suspend fun deleteEntity(id: String, userId: String): FlowResult<Unit> = FlowResult.Ok(Unit)
}

class GuestStoreTest {
    private fun row(id: String, title: String, stage2: String? = null, revealedAt: String? = null) = GuestEntityRow(
        id = id,
        entityType = EntityTypes.OBSERVATION,
        title = title,
        summary = "note $title",
        contentJson = EntityContent.localObservation("note $title").toString(),
        stage2Json = stage2,
        revealedAt = revealedAt,
        createdAt = "2026-12-20T10:00:00Z",
        updatedAt = "2026-12-20T10:00:00Z",
    )

    @Test
    fun codec_roundTripsAndSkipsBrokenRows() {
        val rows = listOf(row("g1", "First", "{\"explanation\":\"deep\"}"), row("g2", "Second"))
        val encoded = GuestStoreCodec.encode(rows)
        val decoded = GuestStoreCodec.decode(encoded)
        assertEquals(2, decoded.size)
        assertEquals("First", decoded[0].title)
        assertEquals("{\"explanation\":\"deep\"}", decoded[0].stage2Json)
        val summary = GuestStoreCodec.toSummary(decoded[0])
        assertTrue(summary.hasStage2)
        assertFalse(GuestStoreCodec.toRecord(decoded[1]).hasStage2)
        assertEquals("note First", summary.summary)

        val broken = """[{"id":"ok","title":"Kept","content":"{}"},{"id":"","title":"No id"},{"id":"x","title":""},"oops"]"""
        assertEquals(listOf("ok"), GuestStoreCodec.decode(broken).map { it.id })
        assertEquals(0, GuestStoreCodec.decode(null).size)
        assertEquals(0, GuestStoreCodec.decode("not json").size)
        val badContent = GuestStoreCodec.decode("""[{"id":"x","title":"Kept","content":"not json"}]""")
        assertEquals("{}", badContent[0].contentJson)
    }

    @Test
    fun repository_createsListsAndDeletesLocally() = runTest {
        val storage = MemoryGuestStorage()
        var now = "2026-12-20T10:00:00Z"
        var next = 0
        val repo = GuestRepository(storage, now = { now }, newId = { "g${++next}" })

        val ws = repo.ensureWorkspace(GuestMode.USER_ID) as FlowResult.Ok
        assertEquals(GuestMode.WORKSPACE_ID, ws.data.id)

        val first = repo.createEntity(
            GuestMode.USER_ID, GuestMode.WORKSPACE_ID, EntityTypes.OBSERVATION, "First", "note one",
            EntityContent.localObservation("note one"),
        ) as FlowResult.Ok
        now = "2026-12-20T11:00:00Z"
        repo.createEntity(
            GuestMode.USER_ID, GuestMode.WORKSPACE_ID, EntityTypes.OBSERVATION, "Second", null,
            EntityContent.localObservation(""),
        )
        assertEquals(2, storage.rows.size)

        val list = (repo.listEntities(GuestMode.USER_ID) as FlowResult.Ok).data
        assertEquals(listOf("Second", "First"), list.map { it.title })
        assertEquals(1, (repo.listEntities(GuestMode.USER_ID, 1) as FlowResult.Ok).data.size)

        val got = (repo.getEntity(first.data.id, GuestMode.USER_ID) as FlowResult.Ok).data
        assertEquals("First", got.title)
        assertTrue(got.contentJson.contains("note one"))

        repo.deleteEntity(first.data.id, GuestMode.USER_ID)
        assertEquals(listOf("Second"), storage.rows.map { it.title })
        val missing = repo.getEntity("gone", GuestMode.USER_ID)
        assertTrue(missing is FlowResult.Fail)
        assertEquals("not_found", (missing as FlowResult.Fail).code)
    }

    @Test
    fun repository_updatesAndRevealsStage2() = runTest {
        val storage = MemoryGuestStorage(listOf(row("g1", "First")))
        val repo = GuestRepository(storage, now = { "2026-12-20T12:00:00Z" })
        assertEquals("no_stage2", ((repo.revealStage2("g1", GuestMode.USER_ID, "now")) as FlowResult.Fail).code)

        repo.updateStage2("g1", GuestMode.USER_ID, JSONObject().put("explanation", "deep"))
        assertTrue(storage.rows[0].stage2Json!!.contains("deep"))
        val revealed = (repo.revealStage2("g1", GuestMode.USER_ID, "2026-12-20T12:00:00Z") as FlowResult.Ok).data
        assertEquals("2026-12-20T12:00:00Z", revealed.revealedAt)
        assertEquals("2026-12-20T12:00:00Z", storage.rows[0].revealedAt)

        repo.hideStage2("g1", GuestMode.USER_ID)
        assertNull(storage.rows[0].revealedAt)

        repo.updateEntityContent("g1", GuestMode.USER_ID, JSONObject().put("body", "edited"))
        assertTrue(storage.rows[0].contentJson.contains("edited"))
        repo.updateEntitySummary("g1", GuestMode.USER_ID, "new summary")
        assertEquals("new summary", storage.rows[0].summary)

        val missingUpdate = repo.updateEntitySummary("gone", GuestMode.USER_ID, "x")
        assertEquals("not_found", (missingUpdate as FlowResult.Fail).code)
    }

    @Test
    fun repository_reportsLocalSaveFailures() = runTest {
        val storage = MemoryGuestStorage(saveOk = false)
        val repo = GuestRepository(storage, newId = { "g1" })
        val created = repo.createEntity(
            GuestMode.USER_ID, GuestMode.WORKSPACE_ID, EntityTypes.OBSERVATION, "First", null,
            EntityContent.localObservation(""),
        )
        assertTrue(created is FlowResult.Fail)
        assertEquals("local_save", (created as FlowResult.Fail).code)

        val saveFailDelete = MemoryGuestStorage(listOf(row("g1", "First")), saveOk = false)
        val repo2 = GuestRepository(saveFailDelete)
        val deleted = repo2.deleteEntity("g1", GuestMode.USER_ID)
        assertTrue(deleted is FlowResult.Fail)
        assertEquals("local_save", (deleted as FlowResult.Fail).code)
    }

    @Test
    fun migration_movesEntriesAndClearsGuestData() = runTest {
        val storage = MemoryGuestStorage(
            listOf(
                row("g1", "First", "{\"explanation\":\"deep\"}", revealedAt = "2026-12-20T11:00:00Z"),
                row("g2", "Second"),
            ),
        )
        val account = FakeAccountRepo()
        val result = GuestMigration.moveToAccount(storage, account, "user-1")
        assertEquals(2, result.moved)
        assertEquals(0, result.kept)
        assertNull(result.failure)
        assertTrue(storage.rows.isEmpty())
        assertEquals(listOf("First", "Second"), account.createdTitles)
        assertEquals("deep", JSONObject(account.stage2["new-1"]!!).getString("explanation"))
        assertEquals("2026-12-20T11:00:00Z", account.revealed["new-1"])
    }

    @Test
    fun migration_keepsFailedEntriesOnDevice() = runTest {
        val storage = MemoryGuestStorage(listOf(row("g1", "First"), row("g2", "Second"), row("g3", "Third")))
        val account = FakeAccountRepo(failTitle = "Second")
        val result = GuestMigration.moveToAccount(storage, account, "user-1")
        assertEquals(2, result.moved)
        assertEquals(1, result.kept)
        assertEquals("The server refused this entry.", result.failure)
        assertEquals(listOf("Second"), storage.rows.map { it.title })
    }

    @Test
    fun migration_keepsAllEntriesWhenWorkspaceFails() = runTest {
        val storage = MemoryGuestStorage(listOf(row("g1", "First"), row("g2", "Second")))
        val account = FakeAccountRepo(workspace = FlowResult.Fail("Could not reach the Supabase server.", "network"))
        val result = GuestMigration.moveToAccount(storage, account, "user-1")
        assertEquals(0, result.moved)
        assertEquals(2, result.kept)
        assertEquals("Could not reach the Supabase server.", result.failure)
        assertEquals(2, storage.rows.size)
        assertTrue(account.createdTitles.isEmpty())
    }

    @Test
    fun migration_withNoGuestDataDoesNothing() = runTest {
        val storage = MemoryGuestStorage()
        val account = FakeAccountRepo()
        val result = GuestMigration.moveToAccount(storage, account, "user-1")
        assertEquals(GuestMoveResult(0, 0), result)
        assertTrue(account.createdTitles.isEmpty())
    }

    @Test
    fun guestNote_explainsWhereDataLivesAndHowMoveWorks() {
        assertTrue(GuestMode.AUTH_NOTE.contains("this device"))
        assertTrue(GuestMode.AUTH_NOTE.contains("Sign in later"))
        assertTrue(GuestMode.WORKSPACE_NOTE.contains("this device"))
        assertTrue(GuestMode.AI_ACCOUNT_NOTE.contains("needs an account"))
        assertNull(GuestMode.moveReport(0, 0))
        assertTrue(GuestMode.moveReport(1, 0)!!.contains("Moved 1 guest entry"))
        assertTrue(GuestMode.moveReport(2, 1, "A failure.")!!.contains("1 stayed on this device"))
        assertTrue(GuestMode.moveReport(2, 1, "A failure.")!!.contains("A failure."))
    }

    @Test
    fun localObservation_keepsTheGuestNote() {
        val content = EntityContent.localObservation("  My own observation  ")
        assertEquals("My own observation", content.getJSONObject("stage1").getString("initialUnderstanding"))
        val blank = EntityContent.localObservation("   ")
        assertEquals("", blank.getJSONObject("stage1").getString("initialUnderstanding"))
    }
}
