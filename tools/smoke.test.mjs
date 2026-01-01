import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { mix } from '../src/app/recipe.ts';

test('泥料和釉料的单件用量', () => {
  assert.equal(mix('clay', 500, 10), 47.5);
  assert.equal(mix('glaze', 500, 10), 42.5);
});

test('异常复演样本', () => {
  for (const sample of JSON.parse(readFileSync('samples.json', 'utf8'))) {
    assert.throws(() => mix(sample.material, sample.grams, sample.pieces), /件数|称量/);
  }
});
