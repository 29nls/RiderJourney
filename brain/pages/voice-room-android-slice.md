---
id: voice-room-android-slice
title: Android voice room token slice
category: project
status: active
tags: [riderjourney, android, voice, convoy, tdd]
created: "2026-12-05T22:10:39"
updated: "2026-12-05T22:51:20"
---

<!-- compiled_truth -->
LiveKit audio and microphone permission are now wired into the Android voice-room slice.

Production additions:
- io.livekit:livekit-android:2.31.0 in android/app/build.gradle.kts
- JitPack repository in android/settings.gradle.kts for com.github.davidliu:audioswitch
- android.permission.RECORD_AUDIO in AndroidManifest.xml
- VoiceSession interface, LiveKitVoiceSession implementation, VoiceSessionModule Hilt provider

Flow: VoiceSection checks RECORD_AUDIO with ContextCompat, launches RequestPermission when denied, then calls VoiceViewModel.join(convoyId, granted). The ViewModel fetches the server token, connects LiveKit Room, enables the local microphone, and only then marks the room ready. leave() disconnects the session, calls POST /v1/convoys/:id/voice/leave, and clears state. Connect failures and permission denial surface as error messages.

TDD evidence: RED observed for missing microphoneGranted, isConnecting, VoiceSession, and session wiring. GREEN after implementation. Verification on 5 December 2026: :app:testDebugUnitTest plus assembleDebug passed with exit 0. Test XML count: 34 tests, 0 failures, 0 errors. Debug APK produced at android/app/build/outputs/apk/debug/app-debug.apk, 114735639 bytes.

Limits: no device run, no real LiveKit server verification, no audio capture or listening test, no microphone permission dialog screenshot, no backend live token verification. Large dependency footprint: debug APK grew to about 109 MiB. UI remains draft without direction: ENERGY 1 / RHYTHM 1 / MOTION 1 (R-37); DESIGN.md is absent.

Next unresolved decision: O-02 map provider, then convoy FGS D-036.


## Timeline

- time: 2026-12-05T22:10:39
  kind: decision
  summary: "Created this page: Android voice room token slice"
  source: "Backend voice controller and RiderJourney Android app, 5 December 2026"
  affects: [voice-room-android-slice]

- time: 2026-12-05T22:10:40
  kind: decision
  summary: "Record Android voice token slice, TDD evidence, and audio limits"
  source: android/app/src/main/java/id/riderjourney/app/ui/VoiceSection.kt
  affects: [voice-room-android-slice]

- time: 2026-12-05T22:51:20
  kind: decision
  summary: "Wire LiveKit audio, microphone permission, and TDD verification"
  source: android/app/src/main/java/id/riderjourney/app/data/voice/LiveKitVoiceSession.kt
  affects: [voice-room-android-slice]
