import { Controller, Get, Param, ParseEnumPipe, ParseUUIDPipe, Query, StreamableFile, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { RECEIPT_KINDS, type ReceiptKind } from './receipt';
import { receiptPdf } from './receipt-pdf';
import { ReceiptsService } from './receipts.service';

const Kind = new ParseEnumPipe(Object.fromEntries(RECEIPT_KINDS.map((k) => [k, k])));

@ApiTags('receipts')
@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Get()
  mine(@CurrentUser() user: AuthUser, @Query() q: PaginationQueryDto) {
    return this.receipts.mine(user, q.page, q.limit);
  }

  @Get(':kind/:id')
  @Header('Cache-Control', 'no-store')
  get(@CurrentUser() user: AuthUser, @Param('kind', Kind) kind: ReceiptKind, @Param('id', ParseUUIDPipe) id: string) {
    return this.receipts.get(user, kind, id);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':kind/:id/pdf')
  @Header('Cache-Control', 'no-store')
  async pdf(@CurrentUser() user: AuthUser, @Param('kind', Kind) kind: ReceiptKind, @Param('id', ParseUUIDPipe) id: string) {
    const receipt = await this.receipts.get(user, kind, id);
    const name = `tulio-${receipt.number.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}.pdf`;
    return new StreamableFile(await receiptPdf(receipt), { type: 'application/pdf', disposition: `attachment; filename="${name}"` });
  }
}
