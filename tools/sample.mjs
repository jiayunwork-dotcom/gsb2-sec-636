import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { browser } from './paths.mjs';

const directory = browser(process.argv[2]);
const chunk = readdirSync(directory).find(
  (name) =>
    name.endsWith('.js') &&
    /件数不足一件|\\u4ef6\\u6570\\u4e0d\\u8db3/i.test(
      readFileSync(resolve(directory, name), 'utf8'),
    ),
);
if (!chunk) throw new Error('找不到配料脚本');
const url = pathToFileURL(resolve(directory, chunk));
const recipe = await import(url.href);
const samples = JSON.parse(readFileSync('samples.json', 'utf8'));
const reports = [];
for (const { id, material, grams, pieces } of samples) {
  try {
    recipe.mix(material, grams, pieces);
  } catch (error) {
    const frames = error.stack
      .split('\n')
      .filter((line) => line.includes(url.href))
      .map((line) => {
        const [, row, column] = line.match(/:(\d+):(\d+)\)?$/);
        return { file: chunk, line: Number(row), column: Number(column) };
      });
    if (!frames.length) throw error;
    reports.push({ id, frames });
  }
}
console.log(JSON.stringify(reports));
