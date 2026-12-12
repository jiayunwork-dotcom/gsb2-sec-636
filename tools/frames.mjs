import { existsSync, readFileSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { basename, join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { browser, mapDir } from './paths.mjs';

// 映射里的源路径可能是 src/...、./src/... 或带 file:// 前缀，统一成仓库相对的 src/... 形式。
function normalizeSource(source) {
  let path = source.replace(/^file:\/\//, '');
  if (path.startsWith('./')) path = path.slice(2);
  path = normalize(path);
  const marker = `${sep}src${sep}`;
  const index = path.indexOf(marker);
  if (index !== -1) path = path.slice(index + 1);
  return path.split(sep).join('/');
}

function loadMap(file, mapsDirectory, cache) {
  const cached = cache.get(file);
  if (cached) return cached;
  const mapPath = join(mapsDirectory, `${file}.map`);
  if (!existsSync(mapPath)) throw new Error(`缺少脚本映射文件：${basename(mapPath)}`);
  const payload = JSON.parse(readFileSync(mapPath, 'utf8'));
  const map = new SourceMap(payload);
  cache.set(file, map);
  return map;
}

export function locateFrame(frame, file, { mapsDirectory, cache }) {
  const map = loadMap(file, mapsDirectory, cache);
  const point = map.findEntry(frame.line - 1, frame.column - 1);
  const source = point?.originalSource ? normalizeSource(point.originalSource) : null;
  if (!source || !source.startsWith('src/')) {
    throw new Error(`帧无法定位到 src 下的源码：${file}:${frame.line}:${frame.column}`);
  }
  return { file: source, line: point.originalLine + 1, column: point.originalColumn + 1 };
}

export function resolveReports(reports, { scriptDirectory, mapsDirectory }) {
  const cache = new Map();
  const resolved = [];
  for (const report of reports) {
    const frames = report.frames.map((frame) => {
      const file = frame.file;
      if (basename(file) !== file || !file.endsWith('.js')) {
        throw new Error(`脚本名无效：${file}`);
      }
      if (!existsSync(join(scriptDirectory, file))) {
        throw new Error(`缺少报告引用的脚本文件：${file}`);
      }
      return locateFrame(frame, file, { mapsDirectory, cache });
    });
    resolved.push({ id: report.id, frames });
  }
  return resolved;
}

export function readReportFile(reportPath) {
  let text;
  try {
    text = readFileSync(reportPath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`缺少报告文件：${reportPath}`);
    throw error;
  }
  let reports;
  try {
    reports = JSON.parse(text);
  } catch {
    throw new Error(`报告文件不是合法 JSON：${reportPath}`);
  }
  if (!Array.isArray(reports)) throw new Error('报告文件必须是数组');
  return reports;
}

function main() {
  const profile = process.argv[2];
  const reportPath = process.argv[3];
  if (!profile || !reportPath) {
    throw new Error('用法：npm run frames -- <production|development> <报告文件>');
  }
  const reports = readReportFile(reportPath);
  // 先整批解析，任何一帧失败都不输出半份结果。
  const resolved = resolveReports(reports, {
    scriptDirectory: browser(profile),
    mapsDirectory: mapDir(profile),
  });
  console.log(JSON.stringify(resolved));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(`frames 失败：${error.message}`);
    process.exit(1);
  }
}
