import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';
import { DisputeReason, DisputeStatus } from '@prisma/client';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';

export class OpenDisputeDto {
  @IsOptional()
  @IsUUID()
  orderId?: string;

  @IsOptional()
  @IsUUID()
  commissionId?: string;

  @IsEnum(DisputeReason)
  kind!: DisputeReason;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(10, { message: 'Describe the problem in a sentence or two' })
  @MaxLength(2000)
  reason!: string;
}

export class EvidenceDto {
  /** May be left out when files are sent. */
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  body?: string;
}

export class DecideDisputeDto {
  @IsIn(['REFUNDED', 'PARTIAL_REFUND', 'RELEASED'])
  outcome!: 'REFUNDED' | 'PARTIAL_REFUND' | 'RELEASED';

  /** The buyer's part when the payment is split. */
  @IsOptional()
  @IsInt()
  @Min(1)
  refundCents?: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  note!: string;
}

export class DisputesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(DisputeStatus)
  status?: DisputeStatus;
}
