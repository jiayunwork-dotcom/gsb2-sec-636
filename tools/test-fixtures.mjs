// 测试用的最小“构建产物”：两个脚本目录各带一份 source map，不依赖 Angular 构建。
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodeVlq(value) {
  let digit = (Math.abs(value) << 1) | (value < 0 ? 1 : 0);
  let output = '';
  do {
    let chunk = digit & 31;
    digit >>= 5;
    if (digit > 0) chunk |= 32;
    output += B64[chunk];
  } while (digit > 0);
  return output;
}

// entries: [[生成列, 源行(0起), 源列(0起)], ...]，全部落在生成第 1 行、源第 0 个文件。
function mappingsFor(entries) {
  let previousColumn = 0;
  let previousSourceLine = 0;
  let previousSourceColumn = 0;
  return entries
    .map(([column, sourceLine, sourceColumn]) => {
      const fields = [
        column - previousColumn,
        0,
        sourceLine - previousSourceLine,
        sourceColumn - previousSourceColumn,
      ];
      previousColumn = column;
      previousSourceLine = sourceLine;
      previousSourceColumn = sourceColumn;
      return fields.map(encodeVlq).join('');
    })
    .join(',');
}

export function buildFixture(root) {
  const scriptsA = join(root, 'scripts-a');
  const scriptsB = join(root, 'scripts-b');
  mkdirSync(scriptsA, { recursive: true });
  mkdirSync(scriptsB, { recursive: true });

  writeFileSync(join(scriptsA, 'app.js'), '// fixture a\n');
  writeFileSync(join(scriptsB, 'app.js'), '// fixture b\n');
  writeFileSync(join(scriptsA, 'nomap.js'), '// no map\n');

  // 两边都映射到 src/app/recipe.ts 第 2 行；列刻意不同，用来验证列可不同、同文件同行即相同。
  writeFileSync(
    join(scriptsA, 'app.js.map'),
    JSON.stringify({
      version: 3,
      sources: ['src/app/recipe.ts'],
      names: [],
      mappings: mappingsFor([
        [0, 1, 9],
        [4, 1, 19],
        [8, 2, 0],
      ]),
    }),
  );
  writeFileSync(
    join(scriptsB, 'app.js.map'),
    JSON.stringify({
      version: 3,
      sources: ['src/app/recipe.ts'],
      names: [],
      mappings: mappingsFor([
        [0, 1, 98],
        [6, 2, 0],
        [12, 4, 0],
      ]),
    }),
  );
  return { scriptsA, scriptsB };
}
