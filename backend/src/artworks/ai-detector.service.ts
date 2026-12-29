import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../config/env.validation';

const TIMEOUT_MS = 60_000;

/**
 * Asks our own detector (tulio_image_detector, the Smaug model) how likely a picture is AI-generated.
 * Any service that takes a picture and answers `{ "aiPercent": 0-100 }` can take its place.
 */
@Injectable()
export class AiDetectorService {
  private readonly logger = new Logger(AiDetectorService.name);

  constructor(private readonly config: ConfigService<EnvironmentVariables, true>) {}

  get isSet(): boolean {
    return !!this.config.get('AI_DETECTOR_URL', { infer: true });
  }

  /** Percent for the most suspicious of the pictures. Null when there is no answer: then a person has to look. */
  async percent(pictures: (() => Promise<Buffer>)[]): Promise<number | null> {
    if (!this.isSet || !pictures.length) return null;
    try {
      let highest = 0;
      // One at a time: the detector works on one picture anyway.
      for (const read of pictures) highest = Math.max(highest, await this.ask(await read()));
      return highest;
    } catch (err) {
      this.logger.warn(`no answer from the AI detector: ${(err as Error).message}`);
      return null;
    }
  }

  private async ask(picture: Buffer): Promise<number> {
    const res = await fetch(this.config.get('AI_DETECTOR_URL', { infer: true })!, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.config.get('AI_DETECTOR_TOKEN', { infer: true })}`, 'content-type': 'application/octet-stream' },
      body: new Uint8Array(picture),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const { aiPercent } = (await res.json()) as { aiPercent?: unknown };
    if (typeof aiPercent !== 'number' || !(aiPercent >= 0 && aiPercent <= 100)) throw new Error('an answer without a percentage');
    return Math.round(aiPercent);
  }
}
