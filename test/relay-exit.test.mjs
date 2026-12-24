import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { constants } from 'node:os';
import { fileURLToPath } from 'node:url';

const relay = fileURLToPath(new URL('../src/cage/relay.js', import.meta.url));
test('Linux relay reports the status of its child', { skip: process.platform !== 'linux' }, () => {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGKILL', 'SIGHUP', null]) {
    const script = signal ? 'process.kill(process.pid, process.argv[1])' : 'process.exit(37)';
    const args = [relay, 'unused.sock', '0', '--', process.execPath, '-e', script, signal ?? ''];
    const result = spawnSync(process.execPath, args, { timeout: 5000 });
    assert.ifError(result.error);
    assert.equal(result.status, signal ? 128 + constants.signals[signal] : 37, signal ?? 'normal exit');
  }
});
