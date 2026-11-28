package com.banditbeasts.captain

import android.app.Application
import android.content.Context
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.activity.ComponentActivity
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.viewModelScope
import com.funkatronics.encoders.Base58
import com.solanamobile.seekerconnect.*
import com.solanamobile.seekerconnect.android.MwaSeekerLink
import com.solanamobile.seekerconnect.android.SharedPreferencesAuthorizationCache
import com.solanamobile.seekerconnect.compose.SeekerConnectDialogState
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

data class WalletUiState(val address: String? = null, val isLoading: Boolean = false, val message: String? = null)

class MainViewModel(application: Application) : AndroidViewModel(application) {
    val game = GameSession(viewModelScope)
    val dialogs = SeekerConnectDialogState()
    private val seekerConnect = SeekerConnect(
        SeekerConnectConfig(identity = DappIdentity("Bandit Beasts Captain", "https://bandit-beasts.vercel.app", "icons/icon-192.png"), chain = "solana:devnet"),
        MwaSeekerLink(application), SharedPreferencesAuthorizationCache(application), dialogs,
    )
    private val mutable = MutableStateFlow(WalletUiState())
    val uiState = mutable.asStateFlow()
    private var lastRally = 0L
    init {
        seekerConnect.authorization.onEach { auth -> mutable.update { it.copy(address = auth?.accounts?.firstOrNull()?.address) } }.launchIn(viewModelScope)
        viewModelScope.launch { try { seekerConnect.restore() } catch (_: Exception) {} }
    }
    fun connect(host: ComponentActivity) = host.lifecycleScope.launch {
        perform { seekerConnect.connect(host); "Wallet connected. Tap Verify game profile to sign in." }
    }
    fun verify(host: ComponentActivity) = host.lifecycleScope.launch {
        perform {
            val address = checkNotNull(mutable.value.address) { "Connect a wallet first" }
            val message = game.challenge(address)
            val signature = seekerConnect.signMessages(host, listOf(address), listOf(message.encodeToByteArray())).single()
            check(mutable.value.address == address) { "Wallet account changed. Verify again." }
            game.verify(address, message, Base58.encodeToString(signature))
            pulse()
            "Signed and verified by the game server. No payment was made."
        }
    }
    fun disconnect() = viewModelScope.launch { perform { seekerConnect.disconnect(); game.clearVerifiedWallet(); "Disconnected" } }
    private suspend fun perform(action: suspend () -> String?) {
        if (mutable.value.isLoading) return
        mutable.update { it.copy(isLoading = true, message = null) }
        try { val message = action(); mutable.update { it.copy(message = message) } }
        catch (e: CancellationException) { throw e }
        catch (e: SeekerConnectException) { mutable.update { it.copy(message = "Wallet: ${e.code}. Install and unlock an MWA-compatible wallet, then retry.") } }
        catch (e: Exception) { mutable.update { it.copy(message = e.message ?: "Wallet request failed. Retry or play as guest.") } }
        finally { mutable.update { it.copy(isLoading = false) } }
    }
    fun rally() {
        if (System.currentTimeMillis() - lastRally < 3000 || game.state.value.run?.optString("status") != "playing") return
        lastRally = System.currentTimeMillis(); game.tactic("defend_vault"); pulse()
    }
    @Suppress("DEPRECATION")
    fun pulse() { (getApplication<Application>().getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator)?.vibrate(VibrationEffect.createOneShot(55, VibrationEffect.DEFAULT_AMPLITUDE)) }
    override fun onCleared() { game.close(); super.onCleared() }
}
