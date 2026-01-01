import { execFileSync } from 'node:child_process';

function readFrames(profile, path) {
  return JSON.parse(execFileSync(process.execPath, ['tools/frames.mjs', profile, path], { encoding: 'utf8' }));
}

const live = readFrames('production', process.argv[2]);
const local = readFrames('development', process.argv[3]);
const rows = live.map(report => ({
  id: report.id,
  matches: local.filter(other => JSON.stringify(other.frames) === JSON.stringify(report.frames))
    .map(other => other.id),
}));
console.log(JSON.stringify(rows));
