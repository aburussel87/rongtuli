import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import {
  ArtistsQueryDto,
  ArtistWorksQueryDto,
  CommissionPackageDto,
  UpdateCommissionPackageDto,
  PeopleSearchDto,
  UpdateProfileDto,
} from './dto/profile.dto';
import { Throttle } from '@nestjs/throttler';
import { ConversationsService } from '../conversations/conversations.service';
import { ProfilesService } from './profiles.service';

@ApiTags('artists')
@Controller()
export class ProfilesController {
  constructor(
    private readonly profiles: ProfilesService,
    private readonly conversations: ConversationsService,
  ) {}

  @Public()
  @Get('artists')
  list(@Query() q: ArtistsQueryDto, @CurrentUser() viewer?: AuthUser) {
    return this.profiles.list(q, viewer);
  }

  /** Members whose name or username matches, for the site's search. Their profiles are public. */
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('people')
  people(@Query() { q }: PeopleSearchDto, @CurrentUser() viewer?: AuthUser) {
    return this.conversations.findPeople(q, viewer, true);
  }

  @Public()
  @Get('artists/suggestions')
  suggestions(@CurrentUser() viewer?: AuthUser) {
    return this.profiles.suggestions(viewer);
  }

  @Public()
  @Get('artists/:username')
  profile(@Param('username') username: string, @CurrentUser() viewer?: AuthUser) {
    return this.profiles.profile(username, viewer);
  }

  @Public()
  @Get('artists/:username/artworks')
  works(@Param('username') username: string, @Query() q: ArtistWorksQueryDto, @CurrentUser() viewer?: AuthUser) {
    return this.profiles.artistWorks(username, q, viewer);
  }

  @Public()
  @Get('artists/:username/reviews')
  reviews(@Param('username') username: string, @Query() q: PaginationQueryDto) {
    return this.profiles.reviews(username, q.page, q.limit);
  }

  @Post('artists/:username/follow')
  @HttpCode(200)
  follow(@CurrentUser() user: AuthUser, @Param('username') username: string) {
    return this.profiles.follow(user, username, true);
  }

  @Delete('artists/:username/follow')
  unfollow(@CurrentUser() user: AuthUser, @Param('username') username: string) {
    return this.profiles.follow(user, username, false);
  }

  @Get('me/following')
  following(@CurrentUser() user: AuthUser) {
    return this.profiles.followingList(user);
  }

  @Get('me/profile')
  me(@CurrentUser() user: AuthUser) {
    return this.profiles.myProfile(user);
  }

  @Patch('me/profile')
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.profiles.updateProfile(user, dto);
  }

  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @Post('me/avatar')
  avatar(@CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File) {
    return this.profiles.setImage(user, 'avatar', file);
  }

  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @Post('me/banner')
  banner(@CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File) {
    return this.profiles.setImage(user, 'banner', file);
  }

  @Post('me/close-account')
  @HttpCode(200)
  close(@CurrentUser() user: AuthUser) {
    return this.profiles.closeAccount(user);
  }

  @Get('me/commission-packages')
  packages(@CurrentUser() user: AuthUser) {
    return this.profiles.packages(user.id, true);
  }

  @Post('me/commission-packages')
  createPackage(@CurrentUser() user: AuthUser, @Body() dto: CommissionPackageDto) {
    return this.profiles.createPackage(user, dto);
  }

  @Patch('me/commission-packages/:id')
  updatePackage(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCommissionPackageDto,
  ) {
    return this.profiles.updatePackage(user, id, dto);
  }

  @Delete('me/commission-packages/:id')
  removePackage(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.profiles.removePackage(user, id);
  }
}
