import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ReportReason, ReportStatus, ReportTarget } from '@prisma/client';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { trimOrUndefined } from '../common/utils/string';

export class CreateReportDto {
  @IsEnum(ReportTarget)
  targetType!: ReportTarget;

  @IsUUID()
  targetId!: string;

  @IsEnum(ReportReason)
  reason!: ReportReason;

  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  details?: string;
}

export class ReportsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;

  @IsOptional()
  @IsEnum(ReportTarget)
  targetType?: ReportTarget;
}

export const REPORT_ACTIONS = ['dismiss', 'remove', 'warn', 'suspend', 'ban'] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];

export class ResolveReportDto {
  /** dismiss: no action. remove: take the content down. warn/suspend/ban: act on the account too. */
  @IsIn(REPORT_ACTIONS)
  action!: ReportAction;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  note!: string;

  /** Suspension length in days. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  days?: number;
}
