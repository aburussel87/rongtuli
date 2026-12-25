import { ArtworkCategory, JobStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsISO8601, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { singleLine, trimOrUndefined } from '../common/utils/string';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateJobDto {
  @Transform(singleLine)
  @IsString() @MinLength(5) @MaxLength(120)
  title!: string;

  @Transform(trim)
  @IsString() @MinLength(30, { message: 'Describe the work in a few sentences (at least 30 characters)' }) @MaxLength(4000)
  description!: string;

  @IsEnum(ArtworkCategory)
  category!: ArtworkCategory;

  @IsInt() @Min(5_000) @Max(100_000_000)
  budgetMinCents!: number;

  @IsInt() @Min(5_000) @Max(100_000_000)
  budgetMaxCents!: number;

  /** Applications close at the end of this day. */
  @IsISO8601({ strict: true })
  deadline!: string;

  @IsOptional() @IsInt() @Min(1) @Max(100)
  maxApplications?: number;
}

export class ApplyDto {
  @Transform(trim)
  @IsString() @MinLength(20, { message: 'Say a little more about how you would do it (at least 20 characters)' }) @MaxLength(2000)
  message!: string;

  @IsInt() @Min(5_000) @Max(100_000_000)
  priceCents!: number;

  @IsISO8601({ strict: true })
  dueDate!: string;
}

export class JobsQueryDto extends PaginationQueryDto {
  @Transform(trimOrUndefined)
  @IsOptional() @IsString() @MaxLength(100)
  q?: string;

  @IsOptional() @IsEnum(ArtworkCategory)
  category?: ArtworkCategory;

  @IsOptional() @IsIn(['newest', 'budget', 'deadline'])
  sort?: 'newest' | 'budget' | 'deadline';
}

export class AdminJobsQueryDto extends PaginationQueryDto {
  @Transform(trimOrUndefined)
  @IsOptional() @IsString() @MaxLength(100)
  q?: string;

  @IsOptional() @IsEnum(JobStatus)
  status?: JobStatus;
}

export class RemoveJobDto {
  @Transform(trim)
  @IsString() @MinLength(3) @MaxLength(1000)
  note!: string;
}
