/// <reference types="jest" />
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..', '..');

describe('shared code', () => {
  it('the API contract matches the server copy exactly', () => {
    expect(readFileSync(join(root, 'mobile/src/api/contract.ts'), 'utf8')).toBe(readFileSync(join(root, 'server/src/contract.ts'), 'utf8'));
  });
  it('the arranger copy matches packages/arranger (imports without .js)', () => {
    const src = join(root, 'packages/arranger/src');
    for (const f of readdirSync(src).filter((x) => x.endsWith('.ts'))) {
      const want = readFileSync(join(src, f), 'utf8').replace(/(from\s+'\.\/[^']+)\.js'/g, "$1'");
      const got = readFileSync(join(root, 'mobile/src/arranger', f), 'utf8').split('\n').slice(1).join('\n');
      expect(got).toBe(want);
    }
  });
});
