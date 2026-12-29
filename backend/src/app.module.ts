import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { ClientIpThrottlerGuard } from './common/guards/client-ip-throttler.guard';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { UsersModule } from './users/users.module';
import { MailModule } from './mail/mail.module';
import { StorageModule } from './storage/storage.module';
import { SessionsModule } from './sessions/sessions.module';
import { SearchModule } from './search/search.module';
import { RealtimeModule } from './realtime/realtime.module';
import { AuditModule } from './audit/audit.module';
import { AuditInterceptor } from './audit/audit.interceptor';
import { SettingsModule } from './settings/settings.module';
import { PricingModule } from './pricing/pricing.module';
import { PlansModule } from './plans/plans.module';
import { CreditsModule } from './credits/credits.module';
import { JobBoardModule } from './job-board/job-board.module';
import { PromotionsModule } from './promotions/promotions.module';
import { PaymentsModule } from './payments/payments.module';
import { PayoutsModule } from './payouts/payouts.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PushModule } from './push/push.module';
import { ConversationsModule } from './conversations/conversations.module';
import { ProfilesModule } from './profiles/profiles.module';
import { ArtworksModule } from './artworks/artworks.module';
import { OwnershipModule } from './ownership/ownership.module';
import { PlacesModule } from './places/places.module';
import { ShopModule } from './shop/shop.module';
import { CommissionsModule } from './commissions/commissions.module';
import { ReportsModule } from './reports/reports.module';
import { DisputesModule } from './disputes/disputes.module';
import { ExperienceModule } from './experience/experience.module';
import { ReceiptsModule } from './receipts/receipts.module';
import { StudioModule } from './studio/studio.module';
import { AdminModule } from './admin/admin.module';
import { AdminUsersModule } from './admin-users/admin-users.module';
import { JobsModule } from './jobs/jobs.module';
import { HealthController } from './health.controller';
import { SitemapController } from './sitemap.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // This computer's settings, with its own database. The live URLs in .env.supabase are only used
      // by the "live" commands (scripts/with-env.cjs --live); hosting sets real environment variables.
      envFilePath: '.env',
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    DatabaseModule,
    UsersModule,
    MailModule,
    StorageModule,
    AuthModule,
    PushModule,
    RealtimeModule,
    SessionsModule,
    SearchModule,
    AuditModule,
    SettingsModule,
    PricingModule,
    PaymentsModule,
    PayoutsModule,
    NotificationsModule,
    ConversationsModule,
    ProfilesModule,
    ArtworksModule,
    OwnershipModule,
    PlacesModule,
    ShopModule,
    CommissionsModule,
    PlansModule,
    CreditsModule,
    JobBoardModule,
    PromotionsModule,
    ReportsModule,
    DisputesModule,
    ExperienceModule,
    ReceiptsModule,
    StudioModule,
    AdminModule,
    AdminUsersModule,
    JobsModule,
  ],
  controllers: [HealthController, SitemapController],
  providers: [
    // Order matters: rate limit first (cheap), then authenticate, then authorise.
    { provide: APP_GUARD, useClass: ClientIpThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
    { provide: APP_INTERCEPTOR, useExisting: AuditInterceptor },
  ],
})
export class AppModule {}
