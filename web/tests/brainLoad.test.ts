import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BRAIN_SOURCE, brainBrands } from '../src/brainLoad';
import { askCaregiverInBrowser } from '../src/caregiverAsk';
import { bootNodeDb } from '../src/db';
import { buildWarningFindings, findingCalmSummary, findingHeadline, findingLinkTag } from '../src/findingsModel';

const here = path.dirname(fileURLToPath(import.meta.url));
const db = bootNodeDb(fs.readFileSync(path.resolve(here, '../node_modules/@relate/relate-wasm/relate_bg.wasm')), undefined, 'in');

describe('three medicines that act on the brain (queries/brain_load.cypher)', () => {
  it('warns at three different ones and names them', () => {
    const { brain } = db.checkCabinet(['ultracet', 'alprax0.25', 'pregaba75', 'dolo650'], []);
    expect(brain && brainBrands(brain)).toEqual(['Alprax 0.25', 'Pregaba 75', 'Ultracet']);
  });

  it('stays quiet for two', () => {
    expect(db.checkCabinet(['ultracet', 'alprax0.25', 'dolo650'], []).brain).toBeNull();
  });

  it('counts one ingredient once, however many boxes', () => {
    expect(db.checkCabinet(['nexito10', 'nexito5', 'alprax0.25'], []).brain).toBeNull();
  });

  it('places brain-load in findingsModel as major with priority right after triple', () => {
    const check = db.checkCabinet(
      ['ultracet', 'alprax0.25', 'pregaba75', 'ecosprin75', 'telma40', 'lasix40', 'voveran50'],
      []
    );
    expect(check.triple).not.toBeNull();
    expect(check.brain).not.toBeNull();
    const findings = buildWarningFindings(check.clashes, check.triple, check.brain);
    const tripleIdx = findings.findIndex((f) => f.kind === 'triple');
    const brainIdx = findings.findIndex((f) => f.kind === 'brain');
    expect(tripleIdx).toBeGreaterThanOrEqual(0);
    expect(brainIdx).toBe(tripleIdx + 1);
    const brainFinding = findings[brainIdx]!;
    expect(brainFinding).toMatchObject({ kind: 'brain', id: 'brain-load', severity: 'major' });
    expect(findingHeadline(brainFinding, 'Grandpa', 'en', 'in')).toContain('Grandpa');
    expect(findingLinkTag(brainFinding, 'en', 'in')).toMatch(/Fall warning/i);
    expect(findingCalmSummary(brainFinding, 'en', 'in')).toMatch(/brain/i);
    expect(BRAIN_SOURCE.url).toContain('doi.org');
  });

  it('surfaces brain-load in caregiver answers', () => {
    const ans = askCaregiverInBrowser('Can someone take Ultracet, Alprax 0.25 and Pregaba 75?', db);
    expect(ans.brain).not.toBeNull();
    expect(ans.brain && brainBrands(ans.brain)).toEqual(['Alprax 0.25', 'Pregaba 75', 'Ultracet']);
  });
});
