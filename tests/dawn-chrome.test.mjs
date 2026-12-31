// scripts/dawn-chrome.mjs is a CI gate: it must never pass silently. The network fetch is stubbed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(component, { status = 200, args = ['check'] } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'openbook-test-'));
  try {
    const stub = `globalThis.fetch = async () => new Response(${JSON.stringify(component)}, { status: ${status} });`;
    const r = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(stub)}`, path.join(root, 'scripts/dawn-chrome.mjs'), ...args],
      { encoding: 'utf8', env: { ...process.env, TMPDIR: tmp } });
    return { ...r, left: fs.readdirSync(tmp).filter((f) => f.startsWith('dawn-chrome-')) };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

test('passes when the component ran and said OK', () => {
  const r = run("console.log('dawn-chrome: OK')");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /dawn-chrome: OK/);
  assert.deepEqual(r.left, [], 'temp dir is removed');
});

test('gives the component the command and the repo root; default command is check', () => {
  const echo = "console.log('dawn-chrome: OK ' + JSON.stringify(process.argv.slice(2)))";
  assert.ok(run(echo, { args: [] }).stdout.includes(JSON.stringify(['check', root])));
  assert.ok(run(echo, { args: ['sync'] }).stdout.includes(JSON.stringify(['sync', root])));
});

test('fails when the component cannot be fetched', () => {
  const r = run("console.log('dawn-chrome: OK')", { status: 503 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /cannot fetch .*HTTP 503/);
});

test('fails when check exits 0 without saying OK', () => {
  const r = run('// empty component');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /component did not run/);
});

test('hands on the exit code and stderr of a failing component', () => {
  const r = run("console.error('drift'); process.exit(3)");
  assert.equal(r.status, 3);
  assert.match(r.stderr, /drift/);
});

test('fails when the component is killed by a signal', () => {
  assert.equal(run("process.kill(process.pid, 'SIGKILL'); setTimeout(() => {}, 5000)").status, 1);
});
