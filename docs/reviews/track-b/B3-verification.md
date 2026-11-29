# Checkpoint B3 verification

The November 29, 2026 handoff uses local EventSub testing for Twitch. A live Twitch event run was deferred at the project's request.

- **Chaos Director.** The RTX 3050 1080p eight-actor run processed 50 simulated gifts in 4.42 seconds in nine batches. It averaged 74.87 FPS versus 75.00 FPS at baseline. No frame exceeded 33.34 ms. Queue limits, the 18-second cooldown, Safe Mode, and donation reservations were tested. [GPU measurements](stream-gpu-final.json)
- **TikTok.** A public LIVE connection delivered a real gift to the match in 12 ms from queue admission to effect. Live Likes and comments were also observed. Room teardown closed the provider socket. [Live match report](tiktok-live-room-huyntrang140806.json)
- **Twitch.** Twitch accepted all six subscriptions over a real EventSub connection. The local EventSub fixture verified Bits, Channel Points, Sub, Gifted Sub, and the chat ballot through the game server. A vote was counted in 103 ms and the winning effect went through the Director. [Fixture checks](twitch-e2e.json)
- **OBS.** OBS 33 displayed the transparent Browser Source and Stream Drop. Web Speech produced audio through the default Windows output, and muting reduced the measured peak to zero. Use Desktop Audio to capture that device with **Control audio via OBS** unchecked. [Audio measurements](browser/obs-windows-audio-report.json)

The integrated web build and all seven B3 test groups passed. The full default server suite passed 46 of 47 groups. The inherited `i18n-coverage` failure concerns 29 B2/B4 strings. The inherited full server typecheck failure is `market-codec.test.ts` referencing `vipRank` on `RosterEntry`.
