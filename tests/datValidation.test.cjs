const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createMessageConnection, StreamMessageReader, StreamMessageWriter } = require('vscode-jsonrpc/node');

test('PUBLIC data lists allow mixed visibility unless the style check is enabled', { timeout: 10000 }, async t => {
  // Isolate the language server log from a running editor.
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'krl-dat-'));
  const server = path.resolve(__dirname, '../server');
  for (const file of ['out/server.js', 'data/system_vars.json']) {
    fs.mkdirSync(path.join(temp, path.dirname(file)), { recursive: true });
    fs.copyFileSync(path.join(server, file), path.join(temp, file));
  }
  const child = spawn(process.execPath, [path.join(temp, 'out/server.js'), '--stdio'], {
    env: { ...process.env, NODE_PATH: path.join(server, 'node_modules') },
    windowsHide: true, stdio: ['pipe', 'pipe', 'inherit']
  });
  const rpc = createMessageConnection(new StreamMessageReader(child.stdout), new StreamMessageWriter(child.stdin));
  t.after(async () => {
    rpc.dispose();
    if (child.exitCode === null && child.signalCode === null) {
      const exit = once(child, 'exit');
      child.kill();
      await exit;
    }
    fs.rmSync(temp, { recursive: true, force: true });
  });
  let diagnostics;
  rpc.onNotification('textDocument/publishDiagnostics', event => { diagnostics = event.diagnostics; });
  rpc.listen();
  await rpc.sendRequest('initialize', { processId: process.pid, capabilities: {}, rootUri: null });
  await rpc.sendNotification('initialized', {});
  const uri = 'file:///Demo.DAT';
  async function check(method, params, expected) {
    diagnostics = undefined;
    await rpc.sendNotification(method, params);
    // A subsequent request waits for both didOpen and didChangeContent to finish.
    await rpc.sendRequest('textDocument/documentSymbol', { textDocument: { uri } });
    assert.deepEqual(diagnostics?.map(d => [d.range.start.line, d.severity]), expected);
  }
  const text = [
    'DEFDAT Demo PUBLIC',
    '  DECL Example_T localValue',
    '  decl int count',
    '  DECL GLOBAL INT sharedValue',
    'ENDDAT'
  ].join('\r\n');
  await check('textDocument/didOpen', { textDocument: { uri, languageId: 'krl', version: 1, text } }, []);
  await check('custom/setValidationConfig', { defdatPublicGlobalRequired: true }, [[1, 2], [2, 2]]);
  await check('custom/setValidationConfig', { defdatPublicGlobalRequired: false }, []);
  await check('textDocument/didChange', {
    textDocument: { uri, version: 2 },
    contentChanges: [{ text: 'defdat PublicHelper ; PUBLIC\nDECL INT localValue\nDECL GLOBAL INT sharedValue\nENDDAT' }]
  }, [[2, 1]]);
  await check('custom/setValidationConfig', { defdatNonPublicGlobalForbidden: false }, []);
});
