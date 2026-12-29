import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EmailCodeService } from '../auth/email-code.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import type { NewBackupDto, NewKeysDto, ReplaceKeysDto } from './dto/ownership.dto';
import { isSigned, sha256, unb64 } from './signed';

/** Members' public keys, and their private keys in a form only they can open. */
@Injectable()
export class MemberKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly codes: EmailCodeService,
  ) {}

  async mine(user: AuthUser) {
    const key = await this.active(user.id);
    return { keys: key && { publicX: key.publicX, publicEd: key.publicEd, backup: key.backup!.sealed, number: key.backup!.number, createdAt: key.createdAt } };
  }

  active(userId: string) {
    return this.prisma.memberKey.findFirst({ where: { userId, retiredAt: null }, include: { backup: true } });
  }

  async create(user: AuthUser, dto: NewKeysDto) {
    await this.store(user, dto, false);
    return this.mine(user);
  }

  sendCode(user: AuthUser) {
    return this.codes.send(user.email, 'keys');
  }

  /** For a member who lost their keys and the recovery key. What was sealed for the old ones stays closed. */
  async replace(user: AuthUser, dto: ReplaceKeysDto) {
    this.check(user, dto);
    if (!this.codes.verify(user.email, dto.code, 'keys')) throw new BadRequestException('That code is wrong or has expired');
    await this.store(user, dto, true);
    await this.tell(user, 'Your account keys were replaced. If this wasn’t you, sign out your other devices now.');
    return this.mine(user);
  }

  async newBackup(user: AuthUser, dto: NewBackupDto) {
    const key = await this.active(user.id);
    if (!key) throw new NotFoundException('You have no account keys yet');
    const lines = ['tulio/1/recovery', user.id, String(dto.number), sha256(unb64(dto.backup))];
    if (!isSigned(key.publicEd, lines, dto.signature)) throw new BadRequestException('This was not signed with your account keys');
    const { count } = await this.prisma.keyBackup.updateMany({ where: { keyId: key.id, number: dto.number - 1 }, data: { sealed: dto.backup, number: dto.number } });
    if (!count) throw new ConflictException('Your recovery key was changed on another device. Reload and try again.');
    await this.tell(user, 'You have a new recovery key. The old one no longer works. If this wasn’t you, sign out your other devices now.');
    return this.mine(user);
  }

  private check(user: AuthUser, dto: NewKeysDto) {
    const lines = ['tulio/1/keys', user.id, dto.publicX, dto.publicEd, sha256(unb64(dto.backup))];
    if (!isSigned(dto.publicEd, lines, dto.signature)) throw new BadRequestException('These keys are not signed correctly');
  }

  private async store(user: AuthUser, dto: NewKeysDto, replace: boolean) {
    this.check(user, dto);
    try {
      await this.prisma.$transaction(async (tx) => {
        if (replace) await tx.memberKey.updateMany({ where: { userId: user.id, retiredAt: null }, data: { retiredAt: new Date() } });
        await tx.memberKey.create({ data: { userId: user.id, publicX: dto.publicX, publicEd: dto.publicEd, backup: { create: { sealed: dto.backup } } } });
      });
    } catch (err) {
      // One active pair for each member, and no pair twice.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw new ConflictException('You already have account keys. Reload and use your recovery key.');
      throw err;
    }
  }

  private tell(user: AuthUser, text: string) {
    return this.realtime.notify(user.id, { text, link: '/settings#keys', topic: 'ownership', push: 'always' });
  }
}
