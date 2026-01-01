import { readFileSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { basename, join } from 'node:path';
import { browser } from './paths.mjs';

const directory = browser(process.argv[2]);
const reports = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const maps = new Map();

function locate({ file, line, column }) {
  if (basename(file) !== file || !file.endsWith('.js')) throw new Error('脚本名无效');
  if (!maps.has(file)) {
    const payload = JSON.parse(readFileSync(join(directory, file + '.map'), 'utf8'));
    maps.set(file, new SourceMap(payload));
  }
  const point = maps.get(file).findEntry(line - 1, column - 1);
  if (!point.originalSource) return null;
  return { file: point.originalSource, line: point.originalLine + 1, column: point.originalColumn + 1 };
}

console.log(JSON.stringify(reports.map(({ id, frames }) => ({ id, frames: frames.map(locate) }))));
