import { AsyncLocalStorage } from 'node:async_hooks';

/** Per-request data available anywhere in the call chain (logs pick up the request ID from here). */
export interface RequestContext {
  requestId: string;
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export const currentRequestId = (): string | undefined => requestContext.getStore()?.requestId;
