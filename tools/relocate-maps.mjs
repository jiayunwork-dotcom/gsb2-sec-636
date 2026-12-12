// 生产构建后处理：先校验再把隐藏映射移出 dist/，确保上线目录不含映射、映射链接或源码全文。
// 仅供 npm run build 内部调用，不是采样入口。
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const root = process.cwd();
const browserDir = join('dist', 'kiln', 'browser');
const mapRoot = join('source-maps', 'kiln', 'browser');

const mapNames = readdirSync(browserDir).filter((name) => name.endsWith('.map'));

// 先在原位置校验所有映射，任一不合格就整体失败、不移动任何文件。
for (const name of mapNames) {
  const payload = JSON.parse(readFileSync(join(browserDir, name), 'utf8'));
  if (payload.sourcesContent?.some((content) => content != null)) {
    throw new Error(`映射中内联了源码全文：${name}`);
  }
}

// 校验上线目录里的文本产物不含指向映射的链接。
for (const name of readdirSync(browserDir)) {
  if (!/\.(js|css|html|txt)$/.test(name)) continue;
  const text = readFileSync(join(browserDir, name), 'utf8');
  if (text.includes('sourceMappingURL')) {
    throw new Error(`dist 中残留指向映射的链接：${relative(root, join(browserDir, name))}`);
  }
}

rmSync('source-maps', { recursive: true, force: true });
mkdirSync(mapRoot, { recursive: true });
for (const name of mapNames) {
  const to = join(mapRoot, name);
  mkdirSync(dirname(to), { recursive: true });
  renameSync(join(browserDir, name), to);
}

// 移动后再核对一遍 dist 中没有残留映射或 .ts 源文件。
const leftover = readdirSync(browserDir).filter(
  (name) => name.endsWith('.map') || name.endsWith('.ts'),
);
if (leftover.length) {
  throw new Error(`dist 中残留不应上线的文件：${leftover.join(', ')}`);
}
