import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { mix } from '../src/app/recipe.ts';
import { buildFixture } from './test-fixtures.mjs';
import { readReportFile, resolveReports } from './frames.mjs';
import { frameScore, optimalMatching } from './matching.mjs';

test('泥料和釉料的单件用量', () => {
  assert.equal(mix('clay', 500, 10), 47.5);
  assert.equal(mix('glaze', 500, 10), 42.5);
});

test('异常复演样本', () => {
  for (const sample of JSON.parse(readFileSync('samples.json', 'utf8'))) {
    assert.throws(() => mix(sample.material, sample.grams, sample.pieces), /件数|称量/);
  }
});

const frame = (file, line, column) => ({ file, line, column });
const report = (id, ...frames) => ({ id, frames });

test('帧相等只看文件和行，列可不同；LCS 可跳帧、不颠倒、重复行每次都算', () => {
  const left = [
    frame('src/a.ts', 2, 1),
    frame('src/a.ts', 5, 1),
    frame('src/a.ts', 5, 9),
    frame('src/b.ts', 7, 1),
  ];
  const right = [
    frame('src/a.ts', 2, 88),
    frame('src/a.ts', 5, 2),
    frame('src/a.ts', 6, 1),
    frame('src/b.ts', 7, 4),
    frame('src/b.ts', 8, 1),
  ];
  assert.equal(frameScore(left, right), 3);
  // 不同文件的同行不算相同。
  assert.equal(frameScore([frame('src/a.ts', 2, 1)], [frame('src/b.ts', 2, 1)]), 0);
  // 顺序颠倒不能配。
  assert.equal(
    frameScore(
      [frame('src/a.ts', 1, 1), frame('src/a.ts', 2, 1)],
      [frame('src/a.ts', 2, 1), frame('src/a.ts', 1, 1)],
    ),
    1,
  );
});

test('不到两分不能配成一对', () => {
  const live = [report('L', frame('x.ts', 1, 1))];
  const local = [report('R', frame('x.ts', 1, 9))];
  assert.deepEqual(optimalMatching(live, local), [{ id: 'L', matches: [], canBeUnmatched: true }]);
});

test('所有最优配法都要列出：对称时每份线上报告可配任一复演', () => {
  const live = [
    report('L1', frame('x.ts', 1, 1), frame('x.ts', 2, 1)),
    report('L2', frame('x.ts', 1, 1), frame('x.ts', 2, 1)),
  ];
  const local = [
    report('R1', frame('x.ts', 1, 2), frame('x.ts', 2, 2)),
    report('R2', frame('x.ts', 1, 3), frame('x.ts', 2, 3)),
  ];
  assert.deepEqual(optimalMatching(live, local), [
    { id: 'L1', matches: ['R1', 'R2'], canBeUnmatched: false },
    { id: 'L2', matches: ['R1', 'R2'], canBeUnmatched: false },
  ]);
});

test('先最大化配对数，再最大化总分，并标出只在部分配法里落单的报告', () => {
  const live = [
    report('L1', frame('x.ts', 1, 1), frame('x.ts', 2, 1), frame('x.ts', 3, 1)),
    report('L2', frame('x.ts', 1, 1), frame('x.ts', 2, 1)),
  ];
  const local = [
    report('R1', frame('x.ts', 1, 1), frame('x.ts', 2, 1), frame('x.ts', 3, 1)),
    report('R2', frame('x.ts', 1, 1), frame('x.ts', 2, 1)),
  ];
  // 唯一最优：L1-R1（3 分）+ L2-R2（2 分）。
  assert.deepEqual(optimalMatching(live, local), [
    { id: 'L1', matches: ['R1'], canBeUnmatched: false },
    { id: 'L2', matches: ['R2'], canBeUnmatched: false },
  ]);

  // 复演比线上报告少时，多出的报告在某些最优解里落单。
  const oneLocal = [report('R1', frame('x.ts', 1, 1), frame('x.ts', 2, 1))];
  assert.deepEqual(optimalMatching(live, oneLocal), [
    { id: 'L1', matches: ['R1'], canBeUnmatched: true },
    { id: 'L2', matches: ['R1'], canBeUnmatched: true },
  ]);
});

test('一份复演不能分给两份线上报告；低分边不会顶替高分配法', () => {
  const live = [
    report('L1', frame('x.ts', 1, 1), frame('x.ts', 2, 1), frame('x.ts', 3, 1)),
    report('L2', frame('x.ts', 1, 1), frame('x.ts', 2, 1)),
  ];
  const local = [
    report('R1', frame('x.ts', 1, 1), frame('x.ts', 2, 1), frame('x.ts', 3, 1)),
    // 与 L1、L2 都只有 2 分的弱候选，不会顶替 3 分的 L1-R1。
    report('R2', frame('x.ts', 1, 1), frame('x.ts', 2, 1)),
  ];
  const rows = optimalMatching(live, local);
  assert.deepEqual(rows, [
    { id: 'L1', matches: ['R1'], canBeUnmatched: false },
    { id: 'L2', matches: ['R2'], canBeUnmatched: false },
  ]);
});

test('空批次', () => {
  const local = [report('R1', frame('x.ts', 1, 1), frame('x.ts', 2, 1))];
  assert.deepEqual(optimalMatching([], local), []);
  assert.deepEqual(optimalMatching([report('L1', frame('x.ts', 1, 1))], []), [
    { id: 'L1', matches: [], canBeUnmatched: true },
  ]);
});

test('frames 解析：行列从 1 数、源路径规整为 src 下相对路径', () => {
  const root = mkdtempSync(join(tmpdir(), 'kiln-frames-'));
  try {
    const { scriptsA, scriptsB } = buildFixture(root);
    const reports = [report('r1', frame('app.js', 1, 1), frame('app.js', 1, 9))];
    const resolvedA = resolveReports(reports, {
      scriptDirectory: scriptsA,
      mapsDirectory: scriptsA,
    });
    assert.deepEqual(resolvedA, [
      {
        id: 'r1',
        frames: [
          { file: 'src/app/recipe.ts', line: 2, column: 10 },
          { file: 'src/app/recipe.ts', line: 3, column: 1 },
        ],
      },
    ]);
    // 同一源行在另一份构建里列不同，解析后仍是同一文件同一行。
    const resolvedB = resolveReports([report('r2', frame('app.js', 1, 1), frame('app.js', 1, 7))], {
      scriptDirectory: scriptsB,
      mapsDirectory: scriptsB,
    });
    assert.equal(resolvedB[0].frames[0].file, 'src/app/recipe.ts');
    assert.equal(resolvedB[0].frames[0].line, 2);
    assert.notEqual(resolvedB[0].frames[0].column, resolvedA[0].frames[0].column);
    assert.equal(frameScore(resolvedA[0].frames, resolvedB[0].frames), 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('frames 点名缺少的脚本和映射，失败不给半份结果', () => {
  const root = mkdtempSync(join(tmpdir(), 'kiln-missing-'));
  try {
    const { scriptsA } = buildFixture(root);
    assert.throws(
      () =>
        resolveReports([report('r', frame('ghost.js', 1, 1))], {
          scriptDirectory: scriptsA,
          mapsDirectory: scriptsA,
        }),
      /缺少报告引用的脚本文件：ghost\.js/,
    );
    assert.throws(
      () =>
        resolveReports([report('r', frame('nomap.js', 1, 1))], {
          scriptDirectory: scriptsA,
          mapsDirectory: scriptsA,
        }),
      /缺少脚本映射文件：nomap\.js\.map/,
    );
    // 好报告在前、坏报告在后：整批失败，拿不到任何结果。
    const good = report('ok', frame('app.js', 1, 1));
    const bad = report('bad', frame('ghost.js', 1, 1));
    assert.throws(
      () => resolveReports([good, bad], { scriptDirectory: scriptsA, mapsDirectory: scriptsA }),
      /ghost\.js/,
    );
    // 非法脚本名。
    assert.throws(
      () =>
        resolveReports([report('r', frame('../escape.js', 1, 1))], {
          scriptDirectory: scriptsA,
          mapsDirectory: scriptsA,
        }),
      /脚本名无效/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('报告文件缺失或非法时点名文件并报错', () => {
  const root = mkdtempSync(join(tmpdir(), 'kiln-report-'));
  try {
    const missing = join(root, 'missing.json');
    assert.throws(() => readReportFile(missing), /缺少报告文件：.*missing\.json/);
    const invalid = join(root, 'invalid.json');
    writeFileSync(invalid, '{不是 json');
    assert.throws(() => readReportFile(invalid), /报告文件不是合法 JSON/);
    const notArray = join(root, 'object.json');
    writeFileSync(notArray, JSON.stringify({ id: 'x' }));
    assert.throws(() => readReportFile(notArray), /报告文件必须是数组/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('十二份报告的上限规模仍能一次算完', () => {
  const live = Array.from({ length: 12 }, (_, i) =>
    report(`L${i}`, frame('x.ts', 1, 1), frame('x.ts', 2, 1)),
  );
  const local = Array.from({ length: 12 }, (_, i) =>
    report(`R${i}`, frame('x.ts', 1, 1), frame('x.ts', 2, 1)),
  );
  const rows = optimalMatching(live, local);
  assert.equal(rows.length, 12);
  for (const row of rows) {
    assert.equal(row.matches.length, 12);
    assert.equal(row.canBeUnmatched, false);
  }
});

test('样例报告落盘格式保持 id 加 frames 数组', () => {
  const root = mkdtempSync(join(tmpdir(), 'kiln-format-'));
  try {
    const { scriptsA } = buildFixture(root);
    const resolved = resolveReports([report('r1', frame('app.js', 1, 1))], {
      scriptDirectory: scriptsA,
      mapsDirectory: scriptsA,
    });
    const parsed = JSON.parse(JSON.stringify(resolved));
    assert.deepEqual(Object.keys(parsed[0]), ['id', 'frames']);
    assert.deepEqual(Object.keys(parsed[0].frames[0]), ['file', 'line', 'column']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
