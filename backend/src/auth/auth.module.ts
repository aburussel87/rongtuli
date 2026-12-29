import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { EnvironmentVariables } from '../config/env.validation';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailCodeService } from './email-code.service';
import { GoogleService } from './google.service';
import { LoginAttemptsService } from './login-attempts.service';
import { SessionsService } from './sessions.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          // Accepts "7d"-style strings; the cast is needed because @nestjs/jwt types it as a template literal.
          expiresIn: config.get('JWT_EXPIRES_IN', { infer: true }) as unknown as number,
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, LoginAttemptsService, EmailCodeService, GoogleService, SessionsService],
  exports: [AuthService, EmailCodeService, SessionsService],
})
export class AuthModule {}
