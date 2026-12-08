---
id: android-voice-intercom
title: Android voice intercom on LiveKit
category: project
status: active
tags: [android, voice, livekit, foreground-service]
created: "2026-12-08T10:51:06"
updated: "2026-12-08T10:51:06"
---

<!-- compiled_truth -->
Android voice intercom (D-053) uses the LiveKit Android SDK inside VoiceForegroundService (foregroundServiceType microphone), started only from a visible foreground UI action. Verified in official Android docs: Android 12+ blocks background FGS starts (ForegroundServiceStartNotAllowedException); Android 14+ checks RECORD_AUDIO when creating a microphone FGS (SecurityException). start() catches failure and returns false; the service also stops itself on SecurityException, so there is no crash path.

Mic is never opened implicitly: LiveKitVoiceSession.connect leaves the mic disabled; VoiceStateMachine only transmits in open-mic (unmuted) or while push-to-talk is held.

Implemented: join/leave, mute, PTT + open-mic, speaker/Bluetooth routing (BLUETOOTH_CONNECT), audio focus + ducking, token refresh (VoiceTokenPolicy), notification mute/leave actions, auto-leave on kick/convoy-end by polling convoys.active(). Domain tests added for the state machine and token policy.

NOT RUN: no JDK/Android SDK here, so gradle tests and the device matrix (docs/ANDROID_VOICE_TEST_MATRIX.md) are all unverified. Not done: wiring the service to Compose app state (the existing VoiceViewModel still owns the inline session), concrete noise-suppression config, live LiveKit verification.


## Timeline

- time: 2026-12-08T10:51:06
  kind: decision
  summary: "Created this page: Android voice intercom on LiveKit"
  source: audit follow-up 2026-12-08
  affects: [android-voice-intercom]

- time: 2026-12-08T10:51:06
  kind: decision
  summary: Rewrote compiled_truth to the new best understanding
  source: audit follow-up 2026-12-08
  affects: [android-voice-intercom]

- time: 2026-12-08T10:51:06
  kind: decision
  summary: "D-053: microphone FGS started only from foreground UI, failure paths handled; PTT/open-mic/mute/token-refresh/auto-leave implemented; domain tests added but NOT run (no JDK/SDK); service wiring open"
  source: audit follow-up 2026-12-08
  affects: [android-voice-intercom]
