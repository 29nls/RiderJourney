import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { VoiceController } from './voice.controller.js';
import { VoiceService } from './voice.service.js';
import { LIVEKIT_ADMIN, LiveKitRoomAdminService } from './livekit-admin.js';

/**
 * Voice providers with no controllers. ConvoysModule imports this so leave/kick/
 * end can drop participants and close rooms while the public voice HTTP surface
 * stays unmounted when the voice flag is off (D-044/D-051).
 */
@Module({
  imports: [AuthModule, RealtimeModule],
  providers: [VoiceService, { provide: LIVEKIT_ADMIN, useClass: LiveKitRoomAdminService }],
  exports: [VoiceService],
})
export class VoiceProvidersModule {}

/** The public voice HTTP surface; mounted by AppModule only when voice is on. */
@Module({
  // AuthModule for the controller-level AuthGuard dependencies.
  imports: [AuthModule, VoiceProvidersModule],
  controllers: [VoiceController],
})
export class VoiceModule {}
