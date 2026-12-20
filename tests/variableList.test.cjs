const assert = require('node:assert/strict');
const test = require('node:test');
const { declarationCode, getVariableListNames } = require('../client/out/variableList');

function parse(text) {
  return getVariableListNames(declarationCode(text), 5);
}

test('nested structure fields with or without spaces are not declarations', () => {
  for (const gap of ['', ' ']) {
    const part = 'Field' + gap + '{Text[] " ",Inner{I 0,J 1}}';
    const list = 'msg={Ready FALSE,' + part + ',Next{I 0}}, nextMsg';
    assert.deepEqual(parse(list), [
      { name: 'msg', start: 5 },
      { name: 'nextMsg', start: 5 + list.indexOf('nextMsg') }
    ]);
  }
});

test('array dimensions, calls, literals and comments preserve actual names and offsets', () => {
  const list = ' a[2,3], b=fn(1,2), c={Txt[] "},;{",I 1}, 9bad ; ,comment';
  assert.deepEqual(parse(list), ['a', 'b', 'c', '9bad'].map(name => ({
    name, start: 5 + list.indexOf(name)
  })));
});
