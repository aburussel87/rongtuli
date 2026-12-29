import type { Commission, CommissionForm, CommissionStatus } from '@prisma/client';
import { addDays, startOfToday } from '../common/utils/day';

/** After the time ran out, either side can open a case for this long. Then the buyer gets their money back. */
export const CASE_DAYS = 3;
/** A request for more time that nobody answers stops the clock for this long. */
export const ANSWER_DAYS = 2;
export const MAX_EXTENSIONS = 3;
export const MAX_EXTENSION_DAYS = 60;
/** When an artist names none. */
const USUAL_DELIVERY_DAYS = 3;
/** Something posted this long ago has arrived, even if nobody said so. */
export const ARRIVES_DAYS = 21;

/** The artist has it in hand: only then does the time run. While the buyer looks at a sketch it stands still. */
export const WORKING: CommissionStatus[] = ['IN_PROGRESS', 'COLOUR_PASS'];

/** What the dates leave for the work: the delivery days come off. */
export function timeFrame(form: CommissionForm | null, dueDate: Date, days?: number) {
  const deliveryDays = form === 'HARD_COPY' ? (days ?? USUAL_DELIVERY_DAYS) : 0;
  return { dueDate, deliveryDays, workDueDate: addDays(dueDate, -deliveryDays) };
}

/** Both dates moved: `days` more to work in, counted from today when the time is already over. */
export function moreTime(c: Pick<Commission, 'workDueDate' | 'deliveryDays'>, days: number, from = c.workDueDate!) {
  const workDueDate = addDays(from, days);
  return { workDueDate, dueDate: addDays(workDueDate, c.deliveryDays), incompleteAt: null, remindedAt: null };
}

export const isLate = (c: Pick<Commission, 'workDueDate'>) => !!c.workDueDate && c.workDueDate < startOfToday();
export const caseUntil = (c: Pick<Commission, 'incompleteAt'>) => c.incompleteAt && addDays(c.incompleteAt, CASE_DAYS);
