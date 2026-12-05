'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');

const { definePack, packScript, packScriptId, packScriptRegistered } = require('../../src/pack.js');
const { version } = require('../../package.json');

const pack = (extra = {}) =>
  definePack({
    name: '@acme/words',
    version: '1.0.0',
    namespace: 'acme',
    core: '*',
    rules: [
      {
        id: 'acme-accents',
        meta: { title: 'Accents: é, ü, 日本', tags: ['acme'] },
        runInPage() {
          const word = 'café';
          return { outcome: /caf[éè]/.test(word) ? 'pass' : 'fail' };
        }
      },
      ...(extra.rules || [])
    ]
  });

const registered = (script) => {
  const context = vm.createContext({});
  vm.runInContext(script, context);
  return Object.values(vm.runInContext("globalThis[Symbol.for('surea11y.packs')]", context))[0];
};

test('a pack script is ASCII only, its code and messages escaped', () => {
  const script = packScript([pack()]);
  assert.ok(!/[\u0080-￿]/.test(script));
  const data = registered(script);
  assert.ok(JSON.stringify(data.checkDefs).includes('Accents: é, ü, 日本'));
  assert.equal(data.impls['acme-accents'].run().outcome, 'pass');
});

test("code that reads a template's raw text is left as written", () => {
  const script = packScript([
    pack({
      rules: [
        {
          id: 'acme-raw',
          meta: { title: 'Raw', tags: ['acme'] },
          runInPage: () => ({ outcome: String.raw`é` === 'é' ? 'pass' : 'fail' })
        }
      ]
    })
  ]);
  assert.ok(script.includes('String.raw`é`'));
  assert.equal((script.match(/[\u0080-\uffff]/g) || []).length, 1);
  assert.equal(registered(script).impls['acme-raw'].run().outcome, 'pass');
});

test('a property named raw is escaped like any code', () => {
  const script = packScript([
    pack({
      rules: [
        {
          id: 'acme-var',
          meta: { title: 'Var', tags: ['acme'] },
          runInPage: () => {
            const raw = 'é';
            const track = { raw };
            return { outcome: track.raw.length === 1 ? 'pass' : 'fail' };
          }
        }
      ]
    })
  ]);
  assert.ok(!/[\u0080-\uffff]/.test(script));
  assert.equal(registered(script).impls['acme-var'].run().outcome, 'pass');
});

test('packScriptId names the script, and changes with the packs', () => {
  const a = packScript([pack()]);
  const id = packScriptId(a);
  assert.match(id, /^[\w.+-]+-[0-9a-f]{16}$/);
  assert.ok(id.startsWith(`${version}-`));
  assert.equal(packScriptId(packScript([pack()])), id);
  const other = packScript([
    pack({
      rules: [
        {
          id: 'acme-more',
          meta: { title: 'More', tags: ['acme'] },
          runInPage: () => ({ outcome: 'pass' })
        }
      ]
    })
  ]);
  assert.notEqual(packScriptId(other), id);
  assert.equal(packScriptId('// something else\n'), null);
  assert.equal(packScriptId(undefined), null);
});

test('packScriptRegistered says whether a script with that id has run', () => {
  const script = packScript([pack()]);
  const id = packScriptId(script);
  const context = vm.createContext({});
  const ask = (value) =>
    vm.runInContext(`(${packScriptRegistered.toString()})(${JSON.stringify(value)})`, context);
  assert.equal(ask(id), false);
  vm.runInContext(script, context);
  assert.equal(ask(id), true);
  assert.equal(ask(`${id}x`), false);
});
