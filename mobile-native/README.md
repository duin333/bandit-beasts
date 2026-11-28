# Bandit Beasts Captain — native Android

Captain is a native Kotlin / Jetpack Compose tactical client for Bandit Beasts.
It uses the existing authoritative game server: choose tactics, carry and pass
treasure, activate beast skills, vote for cores, and play a four-team match.
The arena is drawn using Android Compose Canvas from real server snapshots.
It contains no WebView, Capacitor, embedded website, or browser game screen.
This is a tactical mode, not the web game's third-person 3D renderer.

## Official template and wallet

Created from the official Solana Mobile `kotlin-compose-minimal` template using
the `solana-mobile` CLI. See [TEMPLATE-PROVENANCE.txt](TEMPLATE-PROVENANCE.txt).
It retains Seeker Connect and its Mobile Wallet Adapter transport.

Connect a compatible wallet, then press **VERIFY GAME PROFILE**. The app requests
a fresh nonce over HTTPS from the game server, asks the mobile wallet to sign the challenge,
and submits the signature for server verification. VERIFIED appears only after
the server accepts the signature. This signs a message, not a payment.
Challenges expire after five minutes and are single-use, including failed attempts.
They survive switching apps and reconnecting the game's WebSocket. Authentication
tokens remain in memory only. The selected chain is explicitly **Solana devnet**; never use real funds.
Playing as a guest remains possible.

## Phone interaction

Enable **Shake phone to rally** during a match. A quick shake orders the captain
to protect the team's vault, with a three-second debounce. A manual rally button
is also available. The phone provides haptic feedback when the team scores.
An accelerometer is optional; its absence does not prevent play.

## Build

Install a JDK and Android SDK (platform 37, build tools 37.0.0). Accept Google's
SDK license yourself. Point `ANDROID_HOME` or an ignored `local.properties`
`sdk.dir` at the SDK, then run:

```sh
./gradlew :app:testDebugUnitTest :app:assembleDebug
```

Output: `app/build/outputs/apk/debug/app-debug.apk`.
GitHub Actions builds the same module with a clean Linux environment.
The debug APK is for hackathon testing, not an app-store release.

On Windows, some JDKs fail to open their internal Unix-domain pipe. For that
specific error, set `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:/bandit-build-no-unix-socket`
to a nonexistent directory so Java falls back to a local TCP pipe. Do not create
that directory. This setting is only needed by the host build, not the APK.

## Server and generated data

- HTTPS: https://game-server-production-cbbc3e64.up.railway.app
- WebSocket: wss://game-server-production-cbbc3e64.up.railway.app/ws
- `GameSession.kt`: real HTTP tactical actions, live WebSocket snapshots, wallet challenge.
- `ArenaCodec.kt`: bounded binary keyframe/delta decoder.
- `MainActivity.kt`: native game UI, Canvas renderer and accelerometer interaction.
- `MainViewModel.kt`: Seeker Connect, server-verified sign-in and vibration.

Regenerate shared maps and cross-language protocol fixtures from the repo root:

```sh
node --import tsx scripts/generate-native-data.mjs
```

Unit tests decode actual fixtures produced by the TypeScript server codec,
including delta frames, reconnect behavior and malformed allocation limits.

## Demo recording checklist

1. Install the APK on Android, Seeker, or an emulator.
2. Install an official MWA-compatible wallet (the official FakeWallet can be used
   for an emulator demonstration; clearly label it as a test wallet).
3. Record connect, approve, verify profile, sign, and the server's VERIFIED state.
4. Start a match and record native arena updates and tactical commands.
5. Show phone rally / haptics where supported, and a final match result.
6. Publish a viewable video under three minutes and an installable APK link.

Track eligibility also requires a public source repository and organizer review.
A successful build alone does not prove wallet or gameplay compatibility.
