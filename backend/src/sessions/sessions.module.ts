import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SessionsController } from './sessions.controller';

/** Separate from AuthModule because it needs live connections, and those already depend on AuthModule. */
@Module({ imports: [AuthModule], controllers: [SessionsController] })
export class SessionsModule {}
