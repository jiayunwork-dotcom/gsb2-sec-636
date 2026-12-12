import { pathToFileURL } from 'node:url';
import { readReportFile, resolveReports } from './frames.mjs';
import { optimalMatching } from './matching.mjs';
import { browser, mapDir } from './paths.mjs';

function readReport(profile, path) {
  const reports = readReportFile(path);
  return resolveReports(reports, {
    scriptDirectory: browser(profile),
    mapsDirectory: mapDir(profile),
  });
}

function main() {
  const [livePath, localPath] = process.argv.slice(2);
  if (!livePath || !localPath) {
    throw new Error('用法：npm run compare -- <线上报告> <复演报告>');
  }
  const live = readReport('production', livePath);
  const local = readReport('development', localPath);
  const rows = optimalMatching(live, local);
  console.log(JSON.stringify(rows));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(`compare 失败：${error.message}`);
    process.exit(1);
  }
}
