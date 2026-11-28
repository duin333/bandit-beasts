package com.banditbeasts.captain

import android.content.Context
import android.graphics.Paint
import android.hardware.*
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.solanamobile.seekerconnect.compose.SeekerConnectDialogs
import org.json.JSONObject
import kotlin.math.sqrt

private val Ink = Color(0xFF090F20)
private val Panel = Color(0xFF15233A)
private val Ice = Color(0xFF57C8F5)
private val Gold = Color(0xFFFFD450)
private val Teams = listOf(Color(0xFFFF6476), Color(0xFF55AFF5), Color(0xFFFFDA56), Color(0xFF51D598))
private val Tactics = listOf("hunt_treasure" to "Find treasure", "deliver_to_vault" to "Bring it home", "raid_enemy_vault" to "Raid a vault", "ambush_carrier" to "Catch the carrier", "grab_weapon" to "Find a weapon", "defend_vault" to "Protect our vault", "brawl_nearest" to "Join the fight")

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState); enableEdgeToEdge()
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(primary = Ice, secondary = Gold, background = Ink, surface = Panel, onPrimary = Ink, onSurface = Color.White, onBackground = Color.White)) {
                val vm: MainViewModel = viewModel()
                val game by vm.game.state.collectAsStateWithLifecycle()
                val wallet by vm.uiState.collectAsStateWithLifecycle()
                CaptainApp(vm, game, wallet, this)
                SeekerConnectDialogs(vm.dialogs)
            }
        }
    }
}

@Composable
private fun CaptainApp(vm: MainViewModel, game: GameUi, wallet: WalletUiState, host: ComponentActivity) {
    var name by rememberSaveable { mutableStateOf("Captain") }
    var animal by rememberSaveable { mutableStateOf("fox") }
    var join by rememberSaveable { mutableStateOf("") }
    var shake by rememberSaveable { mutableStateOf(false) }
    var askLeave by remember { mutableStateOf(false) }
    val run = game.run
    BackHandler(enabled = run != null) { askLeave = true }
    ShakeRally(shake && run?.optString("status") == "playing") { vm.rally() }
    var lastSold by remember { mutableIntStateOf(0) }
    LaunchedEffect(run?.optInt("myTeamSold")) {
        val sold = run?.optInt("myTeamSold") ?: 0
        if (sold > lastSold) vm.pulse()
        lastSold = sold
    }
    Scaffold(containerColor = Ink, topBar = {
        Row(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 20.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            Column { Text("BANDIT BEASTS", color = Gold, fontWeight = FontWeight.Black, fontSize = 23.sp); Text("CAPTAIN · NATIVE ANDROID", color = Ice, fontWeight = FontWeight.Bold, fontSize = 12.sp) }
            Text(if (game.connected) "● ONLINE" else "○ CONNECTING", color = if (game.connected) Color(0xFF51D598) else Gold, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
    }) { padding ->
        LazyColumn(Modifier.fillMaxSize().padding(padding).padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(14.dp), contentPadding = PaddingValues(bottom = 28.dp)) {
            item { WalletPanel(wallet, game.verifiedWallet, { vm.connect(host) }, { vm.verify(host) }, { vm.disconnect() }) }
            game.notice?.let { notice -> item { Surface(color = Color(0xFF49343A), shape = RoundedCornerShape(12.dp)) { Text(notice, Modifier.padding(14.dp), fontSize = 15.sp) } } }
            if (run == null) {
                item { Text("Lead your team.\nSteal three treasures.", fontWeight = FontWeight.Black, fontSize = 30.sp, lineHeight = 35.sp) }
                item { Text("Choose a tactic. Your beast runs, fights and carries treasure in a live four-team arena. Native tactical view; no browser required.", color = Color(0xFFBBCADD), fontSize = 16.sp) }
                item { OutlinedTextField(name, { name = it.take(16) }, label = { Text("Your callsign") }, singleLine = true, modifier = Modifier.fillMaxWidth()) }
                item { Column { listOf("fox", "bear", "rabbit", "cat").chunked(2).forEach { animals -> Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) { animals.forEach { id -> FilterChip(modifier = Modifier.weight(1f), selected = animal == id, onClick = { animal = id }, label = { Text(id.replaceFirstChar { it.uppercase() }, fontWeight = FontWeight.Bold) }) } } } } }
                item { OutlinedTextField(join, { join = it.uppercase().take(12) }, label = { Text("Join a friend's world (optional)") }, singleLine = true, modifier = Modifier.fillMaxWidth()) }
                item { Button(onClick = { vm.game.start(name, animal, join) }, enabled = game.connected && !game.busy, modifier = Modifier.fillMaxWidth().height(56.dp)) { Text(if (game.busy) "Opening arena…" else if (join.isBlank()) "PLAY AS CAPTAIN" else "JOIN WORLD", fontWeight = FontWeight.Black, fontSize = 18.sp) } }
                item { Text("Free to play · wallet optional · Solana devnet only", color = Ice, fontSize = 13.sp) }
            } else {
                item { Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column { Text("WORLD ${run.optString("worldId")}", color = Ice, fontWeight = FontWeight.Bold); Text(run.optString("callsign"), fontSize = 22.sp, fontWeight = FontWeight.Black) }
                    val sec = run.optInt("timeRemainingSec"); Text("${sec / 60}:${(sec % 60).toString().padStart(2, '0')}", fontSize = 30.sp, fontWeight = FontWeight.Black)
                } }
                item { Scoreboard(run) }
                item { ArenaBoard(game.frame, run.optString("mapId"), run.optString("callsign")) }
                if (run.optString("status") == "over") {
                    item { Surface(color = Panel, shape = RoundedCornerShape(16.dp)) { Column(Modifier.fillMaxWidth().padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(if (run.optBoolean("won")) "YOUR TEAM WINS!" else "GOOD GAME!", color = Gold, fontSize = 26.sp, fontWeight = FontWeight.Black)
                        Text("${run.optInt("myTeamSold")} treasures sold · ${run.optInt("finalScore")} points", fontSize = 18.sp)
                        Text("${run.optString("myTeamName")} · ${run.optString("myBeast")}", color = Ice)
                        Button(onClick = { vm.game.leave() }) { Text("PLAY AGAIN") }
                    } } }
                } else {
                    item { Text(if (run.optBoolean("carryingTreasure")) "YOU HAVE TREASURE — bring it home!" else "YOUR TACTIC", color = if (run.optBoolean("carryingTreasure")) Gold else Ice, fontWeight = FontWeight.Black, fontSize = 17.sp) }
                    Tactics.chunked(2).forEach { row -> item { Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        row.forEach { (id, label) -> val selected = run.optString("currentTactic") == id
                            Button(onClick = { vm.game.tactic(id) }, enabled = !game.busy && run.optString("status") == "playing", colors = ButtonDefaults.buttonColors(containerColor = if (selected) Ice else Panel, contentColor = if (selected) Ink else Color.White), shape = RoundedCornerShape(12.dp), modifier = Modifier.weight(1f).heightIn(min = 50.dp)) { Text(label, fontWeight = FontWeight.Bold, fontSize = 15.sp) }
                        }; if (row.size == 1) Spacer(Modifier.weight(1f))
                    } } }
                    item { Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = { vm.game.action("skill") }, enabled = run.optBoolean("canUseSkill") && !game.busy, modifier = Modifier.weight(1f)) { Text("BEAST SKILL", fontWeight = FontWeight.Bold) }
                        Button(onClick = { vm.game.action("pass") }, enabled = run.optBoolean("canPassTreasure") && !game.busy, modifier = Modifier.weight(1f)) { Text("PASS TREASURE", fontWeight = FontWeight.Bold) }
                    } }
                    run.optJSONObject("augmentVote")?.let { vote -> item { Surface(color = Panel, shape = RoundedCornerShape(16.dp)) { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("CORE VOTE · ${vote.optInt("remainingSec")}s", color = Gold, fontWeight = FontWeight.Black, fontSize = 20.sp)
                        val cards = vote.optJSONArray("cards")
                        if (cards != null) repeat(cards.length()) { index -> val card = cards.getJSONObject(index)
                            OutlinedButton(onClick = { vm.game.action("augment", JSONObject().put("cardIndex", index)) }, enabled = !game.busy, modifier = Modifier.fillMaxWidth()) { Column { Text(card.optString("name"), fontWeight = FontWeight.Bold); Text(card.optString("desc"), fontSize = 13.sp) } }
                        }
                    } } } }
                    item { Surface(color = Panel, shape = RoundedCornerShape(14.dp)) { Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) { Text("Shake phone to rally", fontWeight = FontWeight.Bold); Switch(shake, { shake = it }) }
                        Text("A quick shake switches to protecting your vault. Your phone taps back when the team scores.", color = Color(0xFFBBCADD), fontSize = 13.sp)
                        OutlinedButton(onClick = { vm.rally() }, modifier = Modifier.fillMaxWidth()) { Text("RALLY — PROTECT OUR VAULT") }
                    } } }
                    item { val h = run.optJSONArray("recentHighlights"); if (h != null && h.length() > 0) Text(h.optString(h.length() - 1), color = Color(0xFFBBCADD), fontSize = 14.sp) }
                    item { TextButton(onClick = { askLeave = true }) { Text("Leave this match") } }
                }
            }
        }
    }
    if (askLeave) AlertDialog(onDismissRequest = { askLeave = false }, title = { Text("Leave the arena?") }, text = { Text("Your captain run will end. Other players can keep playing.") }, confirmButton = { TextButton(onClick = { vm.game.leave(); askLeave = false }) { Text("Leave") } }, dismissButton = { TextButton(onClick = { askLeave = false }) { Text("Keep playing") } })
}

@Composable
private fun WalletPanel(wallet: WalletUiState, verified: String?, connect: () -> Unit, verify: () -> Unit, disconnect: () -> Unit) {
    Surface(color = Panel, shape = RoundedCornerShape(16.dp)) { Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) { Text("SOLANA DEVNET", color = Ice, fontWeight = FontWeight.Black); Text(if (verified != null && verified == wallet.address) "✓ VERIFIED" else "NO REAL FUNDS", color = Gold, fontSize = 12.sp, fontWeight = FontWeight.Bold) }
        if (wallet.address == null) { Text("Connect your mobile wallet to verify your game profile.", fontSize = 15.sp); Button(onClick = connect, enabled = !wallet.isLoading) { Text(if (wallet.isLoading) "Opening wallet…" else "CONNECT MOBILE WALLET", fontWeight = FontWeight.Bold) } }
        else { Text("${wallet.address.take(6)}…${wallet.address.takeLast(6)}", fontSize = 17.sp, fontWeight = FontWeight.Bold); Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Button(onClick = verify, enabled = !wallet.isLoading) { Text(if (wallet.isLoading) "Waiting for wallet…" else "VERIFY GAME PROFILE") }
            TextButton(onClick = disconnect, enabled = !wallet.isLoading) { Text("Disconnect") }
        } }
        wallet.message?.let { Text(it, color = Color(0xFFBBCADD), fontSize = 13.sp) }
    } }
}

@Composable
private fun Scoreboard(run: JSONObject) {
    val a = run.optJSONArray("vaults") ?: return
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) { repeat(a.length()) { i -> val v = a.getJSONObject(i); val team = v.optInt("team").coerceIn(0, 3)
        Surface(color = Teams[team].copy(alpha = .18f), shape = RoundedCornerShape(12.dp), modifier = Modifier.weight(1f)) { Column(Modifier.padding(10.dp)) { Text(v.optString("teamName"), color = Teams[team], fontWeight = FontWeight.Bold, fontSize = 13.sp); Text("${v.optInt("sold")} / 3", fontWeight = FontWeight.Black, fontSize = 21.sp) } }
    } }
}

@Composable
private fun ArenaBoard(frame: ArenaFrame, mapId: String, callsign: String) {
    val context = LocalContext.current
    val map = remember(mapId) { try { JSONObject(context.assets.open("maps.json").bufferedReader().use { it.readText() }).optJSONObject(mapId) } catch (_: Exception) { null } }
    val half = map?.optDouble("half", 56.0)?.toFloat() ?: 56f
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text("LIVE TACTICAL ARENA", color = Ice, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        Canvas(Modifier.fillMaxWidth().aspectRatio(1f).background(Color(0xFF102A38), RoundedCornerShape(16.dp)).border(1.dp, Color(0xFF35516A), RoundedCornerShape(16.dp))) {
            val edge = size.minDimension; val inset = 18f; val usable = edge - inset * 2
            fun point(x: Float, z: Float) = Offset(inset + (x / half + 1) / 2 * usable, inset + (z / half + 1) / 2 * usable)
            for (i in 1..7) { val v = inset + i * usable / 8; drawLine(Color(0xFF203F50), Offset(v, inset), Offset(v, edge - inset)); drawLine(Color(0xFF203F50), Offset(inset, v), Offset(edge - inset, v)) }
            val boxes = map?.optJSONArray("boxes")
            if (boxes != null) repeat(boxes.length()) { index -> val b = boxes.getJSONObject(index); val p = b.getJSONArray("pos"); val s = b.getJSONArray("size"); val w = s.getDouble(0).toFloat(); val d = s.getDouble(2).toFloat()
                if (w < half && d < half) { val tl = point(p.getDouble(0).toFloat() - w / 2, p.getDouble(2).toFloat() - d / 2); drawRoundRect(Color(0xFF3A5364), tl, Size(w / (half * 2) * usable, d / (half * 2) * usable), CornerRadius(2f)) }
            }
            val vaults = map?.optJSONArray("vaults")
            if (vaults != null) repeat(vaults.length()) { i -> val p = vaults.getJSONArray(i); val c = point(p.getDouble(0).toFloat(), p.getDouble(2).toFloat()); drawCircle(Teams[i % 4].copy(alpha = .2f), 23f, c); drawCircle(Teams[i % 4], 23f, c, style = Stroke(2f)) }
            frame.treasures.forEach { t -> if (t.state != 0) { val p = point(t.x, t.z); drawRoundRect(Gold, Offset(p.x - 7, p.y - 6), Size(14f, 12f), CornerRadius(3f)); if (t.progress > 0) drawArc(Color.White, -90f, t.progress * 360, false, Offset(p.x - 12, p.y - 12), Size(24f, 24f), style = Stroke(3f)) } }
            val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = android.graphics.Color.WHITE; textSize = 22f; textAlign = Paint.Align.CENTER; typeface = android.graphics.Typeface.DEFAULT_BOLD }
            frame.players.filter { !it.dead }.forEach { p -> val c = point(p.x, p.z); val own = p.beast.name == callsign; val r = if (own) 15f else 11f; val color = Teams[p.beast.team.coerceIn(0, 3)]
                if (own) drawCircle(Color.White, r + 5, c, style = Stroke(3f))
                drawCircle(color, r * .45f, Offset(c.x - r * .65f, c.y - r * .75f)); drawCircle(color, r * .45f, Offset(c.x + r * .65f, c.y - r * .75f)); drawCircle(color, r, c)
                drawCircle(Ink, 2f, Offset(c.x - 4, c.y)); drawCircle(Ink, 2f, Offset(c.x + 4, c.y))
                if (p.carrying) drawCircle(Gold, 4f, Offset(c.x, c.y - r - 4))
                if (own) drawContext.canvas.nativeCanvas.drawText("YOU", c.x, c.y + r + 22, paint)
            }
            if (frame.players.isEmpty()) drawContext.canvas.nativeCanvas.drawText("Connecting to arena…", edge / 2, edge / 2, paint)
        }
    }
}

@Composable
private fun ShakeRally(enabled: Boolean, onRally: () -> Unit) {
    val context = LocalContext.current
    val action by rememberUpdatedState(onRally)
    DisposableEffect(enabled) {
        val manager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
        val sensor = manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        val listener = object : SensorEventListener {
            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
            override fun onSensorChanged(e: SensorEvent) { if (sqrt(e.values.sumOf { (it * it).toDouble() }) > 19) action() }
        }
        if (enabled && sensor != null) manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_GAME)
        onDispose { manager.unregisterListener(listener) }
    }
}
