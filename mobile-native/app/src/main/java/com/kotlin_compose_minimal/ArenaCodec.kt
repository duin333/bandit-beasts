package com.banditbeasts.captain

import java.nio.ByteBuffer
import java.nio.ByteOrder

data class Beast(val id: String, val name: String, val team: Int, val animal: String)
data class ArenaPlayer(val beast: Beast, val x: Float, val z: Float, val carrying: Boolean, val dead: Boolean, val dazed: Boolean)
data class ArenaTreasure(val x: Float, val z: Float, val state: Int, val progress: Float)
data class ArenaFrame(val time: Float = 0f, val players: List<ArenaPlayer> = emptyList(), val treasures: List<ArenaTreasure> = emptyList())

/** The same ordered full/delta wire protocol as packages/shared/src/codec.ts. No browser or JS runtime. */
class ArenaCodec {
    private var previous: ByteArray? = null
    fun reset() { previous = null }

    fun decode(packet: ByteArray, roster: List<Beast>): ArenaFrame? {
        require(packet.isNotEmpty()) { "Empty snapshot" }
        val full = when (packet[0].toInt() and 255) {
            0x53 -> packet
            0x44 -> previous?.let { applyDelta(it, packet) } ?: return null
            else -> return null
        }
        require(full.size in 10..262144 && full[0].toInt() == 0x53) { "Invalid snapshot size or tag" }
        previous = full
        val b = ByteBuffer.wrap(full).order(ByteOrder.LITTLE_ENDIAN)
        b.get()
        val time = (b.int.toLong() and 0xffffffffL) / 60f
        b.int // input acknowledgement; the tactical client does not send raw movement
        val n = b.get().toInt() and 255
        require(n <= 64 && b.remaining() >= n * 29 + 23)
        val players = ArrayList<ArenaPlayer>()
        repeat(n) {
            val start = b.position()
            val index = b.get().toInt() and 255
            val x = b.short / 32767f * 128f
            b.short
            val z = b.short / 32767f * 128f
            b.position(start + 23)
            val flags = b.get().toInt() and 255
            b.position(start + 29)
            roster.getOrNull(index)?.let { players.add(ArenaPlayer(it, x, z, flags and 128 != 0, flags and 2 != 0, flags and 1 != 0)) }
        }
        val coins = b.short.toInt() and 65535
        require(b.remaining() >= coins * 12 + 21)
        b.position(b.position() + coins * 12 + 20)
        val nt = b.get().toInt() and 255
        require(b.remaining() >= nt * 19 + 4)
        val treasures = ArrayList<ArenaTreasure>()
        repeat(nt) {
            val start = b.position()
            b.short
            val state = b.get().toInt() and 255
            val x = b.short / 32767f * 128f
            b.short
            val z = b.short / 32767f * 128f
            b.get(); b.get()
            val progress = (b.get().toInt() and 255) / 255f
            b.position(start + 19)
            treasures.add(ArenaTreasure(x, z, state, progress))
        }
        val tailSize = b.int
        require(tailSize >= 0 && tailSize <= b.remaining())
        return ArenaFrame(time, players, treasures)
    }

    companion object {
        fun applyDelta(previous: ByteArray, delta: ByteArray): ByteArray {
            require(delta.size >= 5 && delta[0].toInt() == 0x44)
            val len = ByteBuffer.wrap(delta, 1, 4).order(ByteOrder.LITTLE_ENDIAN).int
            require(len in 10..262144)
            val out = previous.copyOf(len)
            var offset = 5
            var cursor = 0
            fun variable(): Int {
                var n = 0; var shift = 0
                while (true) {
                    require(offset < delta.size && shift < 28) { "Invalid delta varint" }
                    val v = delta[offset++].toInt() and 255
                    n = n or ((v and 127) shl shift)
                    if (v and 128 == 0) return n
                    shift += 7
                }
            }
            while (offset < delta.size) {
                val same = variable(); val changed = variable()
                require(same <= len - cursor)
                cursor += same
                require(changed <= len - cursor && changed <= delta.size - offset)
                repeat(changed) { out[cursor] = (out[cursor].toInt() xor delta[offset++].toInt()).toByte(); cursor++ }
            }
            return out
        }
    }
}
