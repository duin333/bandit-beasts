package com.banditbeasts.captain

import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import okio.ByteString
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.TimeUnit

data class GameUi(
    val connected: Boolean = false,
    val busy: Boolean = false,
    val run: JSONObject? = null,
    val frame: ArenaFrame = ArenaFrame(),
    val notice: String? = null,
    val verifiedWallet: String? = null,
)

/** A native player of the existing server's discrete tactical mode. Credentials never enter UI or logs. */
class GameSession(private val scope: CoroutineScope) {
    companion object {
        const val HTTP = "https://game-server-production-cbbc3e64.up.railway.app"
        const val WS = "wss://game-server-production-cbbc3e64.up.railway.app/ws"
    }
    private val client = OkHttpClient.Builder().callTimeout(12, TimeUnit.SECONDS).pingInterval(20, TimeUnit.SECONDS).build()
    private val mutable = MutableStateFlow(GameUi())
    val state = mutable.asStateFlow()
    @Volatile private var socket: WebSocket? = null
    private var ready = CompletableDeferred<Unit>()
    private var challengeId: String? = null
    private var walletToken: String? = null
    @Volatile private var generation = 0
    private var roster = emptyList<Beast>()
    private val codec = ArenaCodec()
    private var apiKey: String? = null
    private var world: String? = null
    private var poll: Job? = null
    private var reconnect: Job? = null
    private var closed = false
    private var lastTactic = ""
    init { connect() }

    private fun connect() {
        if (closed) return
        val current = ++generation
        codec.reset(); ready = CompletableDeferred()
        socket = client.newWebSocket(Request.Builder().url(WS).build(), object : WebSocketListener() {
            override fun onMessage(ws: WebSocket, text: String) {
                if (current != generation) return
                try {
                    val j = JSONObject(text)
                    when (j.optString("t")) {
                        "welcome" -> {
                            mutable.update { it.copy(connected = true) }
                            ready.complete(Unit)
                            walletToken?.let { ws.send(JSONObject().put("t", "siwsResume").put("token", it).toString()) }
                            world?.let { ws.send(JSONObject().put("t", "spectate").put("code", it).toString()) }
                        }
                        "roster" -> {
                            val a = j.getJSONArray("entries")
                            roster = (0 until a.length()).map { i -> a.getJSONObject(i).let { Beast(it.getString("id"), it.getString("name"), it.getInt("team"), it.optString("animal", "bear")) } }
                        }
                        "siwsOk" -> mutable.update { it.copy(verifiedWallet = j.getString("pubkey")) }
                        "error" -> {
                            val error = j.optString("message", j.optString("msg", "Game request failed"))
                            mutable.update { it.copy(notice = error) }
                        }
                    }
                } catch (_: Exception) { /* Ignore unrelated optional messages, never crash the arena. */ }
            }
            override fun onMessage(ws: WebSocket, bytes: ByteString) {
                if (current != generation) return
                try { codec.decode(bytes.toByteArray(), roster)?.let { frame -> mutable.update { it.copy(frame = frame) } } }
                catch (_: Exception) { codec.reset() /* Wait for the next full keyframe. */ }
            }
            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                android.util.Log.w("CaptainConnection", "Connection failed: ${t.javaClass.simpleName}")
                lost()
            }
            override fun onClosing(ws: WebSocket, code: Int, reason: String) {
                android.util.Log.i("CaptainConnection", "Server closing connection: $code")
                ws.close(code, reason)
                lost()
            }
            override fun onClosed(ws: WebSocket, code: Int, reason: String) { lost() }
            private fun lost() {
                if (current != generation || closed) return
                mutable.update { it.copy(connected = false) }
                if (!closed && reconnect?.isActive != true) reconnect = scope.launch { delay(2000); connect() }
            }
        })
    }

    private suspend fun request(path: String, body: JSONObject? = null, key: String? = apiKey): JSONObject = withContext(Dispatchers.IO) {
        val b = Request.Builder().url(HTTP + path)
        if (body != null) b.post(body.toString().toRequestBody("application/json".toMediaType()))
        if (key != null) b.header("Authorization", "Bearer $key")
        client.newCall(b.build()).execute().use { r ->
            val text = r.body?.string() ?: error("Empty server response")
            require(text.length < 262144) { "Server response is too large" }
            val j = JSONObject(text)
            if (!r.isSuccessful) error(j.optString("error", "Server unavailable (${r.code})"))
            j
        }
    }

    fun start(name: String, animal: String, joinWorld: String) {
        if (mutable.value.busy || apiKey != null) return
        mutable.update { it.copy(busy = true, notice = null) }
        scope.launch {
            try {
                withTimeout(12000) { ready.await() }
                val body = JSONObject().put("callsign", name.trim().take(16).ifBlank { "Captain" }).put("animal", animal).put("map", "harbor_sunset").put("mode", "duo")
                if (joinWorld.isNotBlank()) body.put("world", joinWorld.trim().uppercase())
                val j = request("/api/byte/deploy", body, null)
                apiKey = j.getString("apiKey"); world = j.getString("worldId"); j.remove("apiKey")
                mutable.update { it.copy(run = j, frame = ArenaFrame(), busy = false) }
                socket?.send(JSONObject().put("t", "spectate").put("code", world).toString())
                poll = launch {
                    var errors = 0
                    while (isActive) {
                        delay(1000)
                        try {
                            val next = request("/api/byte/state")
                            mutable.update { it.copy(run = next, notice = null) }; errors = 0
                            if (next.optString("status") == "over") break
                        } catch (e: CancellationException) { throw e }
                        catch (e: Exception) { errors++; mutable.update { it.copy(notice = if (errors > 2) "Reconnecting to match… ${e.message}" else it.notice) } }
                    }
                }
            } catch (e: CancellationException) { throw e }
            catch (e: Exception) { mutable.update { it.copy(busy = false, notice = e.message ?: "Could not start match") } }
        }
    }

    fun action(path: String, body: JSONObject = JSONObject()) {
        if (apiKey == null || mutable.value.busy || mutable.value.run?.optString("status") == "over") return
        mutable.update { it.copy(busy = true, notice = null) }
        scope.launch {
            try {
                body.put("moveId", UUID.randomUUID().toString())
                val j = request("/api/byte/$path", body)
                mutable.update { it.copy(run = j) }
            } catch (e: CancellationException) { throw e }
            catch (e: Exception) { mutable.update { it.copy(notice = e.message ?: "Action failed") } }
            finally { mutable.update { it.copy(busy = false) } }
        }
    }
    fun tactic(id: String) { lastTactic = id; action("tactic", JSONObject().put("tactic", id)) }

    suspend fun challenge(address: String): String {
        val j = request("/api/mobile/nonce", JSONObject().put("pubkey", address), null)
        check(j.getString("cluster") == "devnet") { "Only devnet is supported" }
        challengeId = j.getString("challengeId")
        return j.getString("message")
    }
    suspend fun verify(address: String, message: String, signature: String) {
        val id = checkNotNull(challengeId) { "Request a new wallet challenge" }
        challengeId = null
        val payload = JSONObject().put("challengeId", id).put("pubkey", address).put("message", message).put("signature", signature)
        val j = request("/api/mobile/verify", payload, null)
        check(j.getString("pubkey") == address && j.getString("cluster") == "devnet") { "Unexpected wallet response" }
        walletToken = j.getString("token")
        mutable.update { it.copy(verifiedWallet = address) }
        socket?.send(JSONObject().put("t", "siwsResume").put("token", walletToken).toString())
    }
    fun clearVerifiedWallet() {
        walletToken = null; challengeId = null
        mutable.update { it.copy(verifiedWallet = null) }
        ++generation; socket?.close(1000, "Wallet disconnected"); connect()
    }
    fun dismissNotice() { mutable.update { it.copy(notice = null) } }

    fun leave() {
        val oldKey = apiKey ?: return
        poll?.cancel(); apiKey = null; world = null
        socket?.send("{\"t\":\"leave\"}")
        mutable.update { it.copy(run = null, frame = ArenaFrame(), busy = false, notice = null) }
        scope.launch { try { request("/api/byte/leave", JSONObject(), oldKey) } catch (_: Exception) { /* Arena also expires by its timer. */ } }
    }
    fun close() {
        android.util.Log.i("CaptainConnection", "Closing game session")
        closed = true; poll?.cancel(); reconnect?.cancel(); socket?.close(1000, "App closed")
        apiKey?.let { key ->
            val request = Request.Builder().url(HTTP + "/api/byte/leave").header("Authorization", "Bearer $key").post("{}".toRequestBody("application/json".toMediaType())).build()
            client.newCall(request).enqueue(object : Callback {
                override fun onFailure(call: Call, e: java.io.IOException) {}
                override fun onResponse(call: Call, response: Response) { response.close() }
            })
        }
    }
}
