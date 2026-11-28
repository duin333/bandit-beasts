package com.banditbeasts.captain

import org.junit.Assert.*
import org.junit.Test

class ArenaCodecTest {
    private val roster = listOf(Beast("captain", "Captain", 0, "fox"))
    private fun bytes(name: String) = javaClass.classLoader!!.getResourceAsStream(name)!!.use { it.readBytes() }
    @Test fun readsActualSharedTypeScriptSnapshot() {
        val frame = ArenaCodec().decode(bytes("snapshot.bin"), roster)!!
        assertEquals(1.25f, frame.time, .001f)
        assertEquals(1, frame.players.size)
        assertEquals(12.3f, frame.players[0].x, .01f)
        assertEquals(-4.5f, frame.players[0].z, .01f)
        assertTrue(frame.players[0].carrying)
        assertFalse(frame.players[0].dead)
        assertEquals(1, frame.treasures.size)
        assertEquals(-4.2f, frame.treasures[0].x, .01f)
        assertEquals(.5f, frame.treasures[0].progress, .01f)
    }
    @Test fun appliesActualTypeScriptDelta() {
        val codec = ArenaCodec()
        codec.decode(bytes("snapshot.bin"), roster)
        val frame = codec.decode(bytes("delta.bin"), roster)!!
        assertEquals(1.3f, frame.time, .001f)
        assertEquals(12.7f, frame.players[0].x, .01f)
        assertEquals(-4.6f, frame.players[0].z, .01f)
    }
    @Test fun waitsForKeyframeAfterReconnect() {
        assertNull(ArenaCodec().decode(bytes("delta.bin"), roster))
    }
    @Test(expected = IllegalArgumentException::class) fun rejectsUnboundedDeltaAllocation() {
        ArenaCodec.applyDelta(bytes("snapshot.bin"), byteArrayOf(0x44, -1, -1, -1, 0x7f))
    }
}
