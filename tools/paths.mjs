import { join } from 'node:path';

const profiles = {
  production: { root: 'dist/kiln', maps: 'source-maps/kiln' },
  development: { root: 'local', maps: 'local' },
};

function select(profile) {
  const config = profiles[profile];
  if (!config) throw new Error(`请指定 production 或 development（收到 ${String(profile)}）`);
  return config;
}

export function browser(profile) {
  return join(select(profile).root, 'browser');
}

export function mapDir(profile) {
  return join(select(profile).maps, 'browser');
}
