import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Commission, Prisma } from '@prisma/client';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { addDays, dayText, startOfToday } from '../common/utils/day';
import { formatMoney } from '../common/utils/money';
import { plainText } from '../common/utils/sanitize';
import { ConversationsService } from '../conversations/conversations.service';
import { PrismaService } from '../database/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { CommissionsService, paidFor } from './commissions.service';
import type { MoreTimeDto } from './dto/commission.dto';
import { ANSWER_DAYS, ARRIVES_DAYS, CASE_DAYS, isLate, MAX_EXTENSIONS, moreTime, WORKING } from './rules';

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
const STAND_STILL = 'This commission changed. Refresh and try again.';

/** The time frame of paid commissions: more of it, and what happens when it runs out. */
@Injectable()
export class DeadlinesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly commissions: CommissionsService,
    private readonly conversations: ConversationsService,
    private readonly realtime: RealtimeService,
  ) {}

  // ───────────── More time ─────────────

  /** The artist asks for it. The buyer simply gives it, also when the time is already over. */
  async more(user: AuthUser, id: string, dto: MoreTimeDto) {
    const { c, role } = await this.mine(user, id);
    if (!c.workDueDate || !WORKING.includes(c.status)) throw new ConflictException('This step is not available right now. Refresh the page.');
    const earlier = await this.prisma.commissionExtension.findMany({ where: { commissionId: id }, select: { status: true } });
    if (earlier.some((e) => e.status === 'ASKED')) throw new ConflictException(role === 'artist' ? 'You already asked. Wait for the buyer’s answer.' : 'The artist asked for more time. Answer that first.');
    const reason = dto.reason ? plainText(dto.reason) : null;

    if (role === 'buyer') {
      await this.prisma.$transaction(async (tx) => {
        await tx.commissionExtension.create({ data: { commissionId: id, days: dto.days, reason, status: 'GRANTED', answeredAt: new Date() } });
        await this.extend(tx, c, dto.days, `${user.displayName} gave the artist ${days(dto.days)} more.`);
      });
      await this.tell(c, c.artistId, `You have ${days(dto.days)} more for ${c.title}`, user.id);
      return this.commissions.get(user, id);
    }

    if (c.incompleteAt) throw new ConflictException('The time is over. Only the buyer can still give you more.');
    if (earlier.length >= MAX_EXTENSIONS) throw new ConflictException(`You can ask for more time ${MAX_EXTENSIONS} times per commission`);
    if (!reason) throw new BadRequestException('Tell the buyer why you need more time');
    await this.prisma.$transaction(async (tx) => {
      await tx.commissionExtension.create({ data: { commissionId: id, days: dto.days, reason } });
      await this.conversations.systemMessage(id, `${user.displayName} asked for ${days(dto.days)} more: “${reason}”`, tx);
    });
    await this.tell(c, c.buyerId, `${user.displayName} asks for ${days(dto.days)} more for ${c.title}`, user.id);
    return this.commissions.get(user, id);
  }

  async answer(user: AuthUser, id: string, grant: boolean) {
    const { c, role } = await this.mine(user, id);
    const asked = await this.prisma.commissionExtension.findFirst({ where: { commissionId: id, status: 'ASKED' } });
    if (role !== 'buyer' || !asked || !WORKING.includes(c.status)) throw new ConflictException('There is nothing to answer here. Refresh the page.');
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.commissionExtension.updateMany({ where: { id: asked.id, status: 'ASKED' }, data: { status: grant ? 'GRANTED' : 'REFUSED', answeredAt: new Date() } });
      if (!count) throw new ConflictException(STAND_STILL);
      if (grant) await this.extend(tx, c, asked.days, `${user.displayName} agreed to ${days(asked.days)} more.`);
      else await this.conversations.systemMessage(id, `${user.displayName} didn’t agree to more time. The work is still due by ${dayText(c.workDueDate!)}.`, tx);
    });
    await this.tell(c, c.artistId, grant ? `You have ${days(asked.days)} more for ${c.title}` : `The buyer didn’t agree to more time for ${c.title}`, user.id);
    // Nothing left to wait for.
    if (!grant && isLate(c)) await this.runOut(c);
    return this.commissions.get(user, id);
  }

  private async extend(tx: Prisma.TransactionClient, c: Commission, more: number, message: string) {
    const today = startOfToday();
    const time = moreTime(c, more, c.workDueDate! < today ? today : c.workDueDate!);
    const { count } = await tx.commission.updateMany({ where: { id: c.id, status: c.status, workDueDate: c.workDueDate, incompleteAt: c.incompleteAt }, data: time });
    if (!count) throw new ConflictException(STAND_STILL);
    await this.conversations.systemMessage(c.id, `${message} The work is now due by ${dayText(time.workDueDate)}.`, tx);
  }

  // ───────────── Timed ─────────────

  /** Reminds, ends what ran out, and gives the money back when nobody objected. Returns how many changed. */
  async tick(): Promise<number> {
    const today = startOfToday();
    const working = { status: { in: WORKING }, incompleteAt: null } satisfies Prisma.CommissionWhereInput;
    let changed = 0;

    for (const c of await this.prisma.commission.findMany({ where: { ...working, remindedAt: null, workDueDate: { gte: today, lte: addDays(today, 1) } } })) {
      const { count } = await this.prisma.commission.updateMany({ where: { id: c.id, remindedAt: null }, data: { remindedAt: new Date() } });
      if (count) await this.tell(c, c.artistId, `${c.title} is due by ${dayText(c.workDueDate!)}. If you need longer, ask the buyer for more time.`);
    }

    for (const c of await this.prisma.commission.findMany({ where: { ...working, workDueDate: { lt: today } }, include: { extensions: { where: { status: 'ASKED' } } } })) {
      const [asked] = c.extensions;
      if (asked && asked.createdAt > addDays(new Date(), -ANSWER_DAYS)) continue;
      if (asked) await this.prisma.commissionExtension.updateMany({ where: { id: asked.id, status: 'ASKED' }, data: { status: 'REFUSED', answeredAt: new Date() } });
      if (await this.runOut(c)) changed++;
    }

    for (const c of await this.prisma.commission.findMany({ where: { status: { in: WORKING }, incompleteAt: { lt: addDays(new Date(), -CASE_DAYS) } } })) {
      const back = formatMoney(paidFor(c));
      // A case opened, or time given, this very moment wins.
      const done = await this.commissions.giveBack(c, { reason: 'Not finished in time', message: `Not finished in time. ${back} goes back to the buyer.`, why: 'not finished in time' }).then(() => true, () => false);
      if (!done) continue;
      changed++;
      await this.tell(c, c.buyerId, `${c.title} was not finished in time. You get ${back} back.`);
      await this.tell(c, c.artistId, `${c.title} was not finished in time, so the buyer got their money back.`);
    }

    for (const c of await this.prisma.commission.findMany({ where: { status: 'FINAL_PREVIEW', form: { not: null }, previewDeliveredAt: null, shippedAt: { lt: addDays(new Date(), -ARRIVES_DAYS) } }, select: { id: true } })) {
      if (await this.commissions.markArrived(null, c.id).then(() => true, () => false)) changed++;
    }
    return changed;
  }

  private async runOut(c: Commission): Promise<boolean> {
    const { count } = await this.prisma.commission.updateMany({ where: { id: c.id, status: c.status, workDueDate: c.workDueDate, incompleteAt: null }, data: { incompleteAt: new Date() } });
    if (!count) return false;
    await this.conversations.systemMessage(c.id, `The time is over and the piece isn’t finished. The buyer gets their money back in ${CASE_DAYS} days, unless they give more time or one of you opens a case.`);
    await this.tell(c, c.buyerId, `${c.title} wasn’t finished in time. Give more time, open a case, or get your money back in ${CASE_DAYS} days.`);
    await this.tell(c, c.artistId, `The time for ${c.title} is over. Write to the buyer, who can give you more, or open a case within ${CASE_DAYS} days.`);
    return true;
  }

  // ───────────── Helpers ─────────────

  private async mine(user: AuthUser, id: string) {
    const c = await this.prisma.commission.findUnique({ where: { id } });
    if (!c || (c.buyerId !== user.id && c.artistId !== user.id)) throw new NotFoundException('Commission not found');
    return { c, role: c.buyerId === user.id ? ('buyer' as const) : ('artist' as const) };
  }

  private async tell(c: Commission, userId: string | null, text: string, actorId?: string) {
    await this.realtime.notify(userId, { text, link: `/commissions/${c.id}`, topic: 'commissions' }, actorId);
    for (const topic of ['commissions', 'messages'] as const) this.realtime.usersChanged([c.buyerId, c.artistId], topic);
  }
}
