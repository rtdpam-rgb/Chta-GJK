import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { REQUIRED_FILES } from '../scripts/build-web.mjs';

test('every JavaScript file shipped in the web and Android bundle passes Node syntax validation', () => {
  const scripts = REQUIRED_FILES.filter(file => /\\.(?:js|mjs)$/.test(file));
  assert.ok(scripts.length > 0, 'bundle must include JavaScript runtime files');

  for (const file of scripts) {
    const result = spawnSync(process.execPath, ['--check', file], {
      encoding: 'utf8'
    });
    assert.equal(
      result.status,
      0,
      [`Syntax check failed for ${file}`, result.stdout, result.stderr].filter(Boolean).join('\\n')
    );
  }
});
