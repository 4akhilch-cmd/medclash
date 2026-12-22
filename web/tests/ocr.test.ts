import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SAMPLE_STRIPS_BY_COUNTRY, type SampleStrip } from '../src/ocr';
import type { StripReader } from '../src/ocrReader';
import { bootGraph, createNodeStripReader, judge, webDir } from './ocrNodeIo';

const EXPECTED: Record<string, string> = {
  'dolo-650': 'Dolo 650',
  'ecosprin-75': 'Ecosprin 75',
  sinarest: 'Sinarest',
  'tylenol-500': 'Tylenol Extra Strength 500',
  nyquil: 'NyQuil Severe Cold & Flu',
  'plavix-75': 'Plavix 75',
};

describe('in-app sample strips, read twice', () => {
  let reader: StripReader<string>;
  beforeAll(async () => {
    reader = await createNodeStripReader();
  }, 60000);
  afterAll(() => reader.close());

  const graphs = { in: bootGraph('in'), us: bootGraph('us') };
  const scan = async (country: 'in' | 'us', sample: SampleStrip) =>
    judge(await reader.read(path.join(webDir, 'public', sample.imageUrl)), graphs[country]);

  for (const country of ['in', 'us'] as const) {
    for (const sample of SAMPLE_STRIPS_BY_COUNTRY[country]) {
      it(`${country} ${sample.id} ends in ${sample.hard ? 'Please confirm' : 'Verified'}`, async () => {
        const found = await scan(country, sample);
        expect(found).toHaveLength(1);
        expect(found[0]!.state).toBe(sample.hard ? 'confirm' : 'verified');
        if (sample.hard) expect(found[0]!.options).toHaveLength(3);
        else expect(found[0]!.options[0]!.name).toBe(EXPECTED[sample.id]);
      }, 60000);
    }
  }
});
