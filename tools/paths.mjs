import { join } from 'node:path';

export function browser(profile) {
  if (profile === 'production') return join('dist', 'kiln', 'browser');
  if (profile === 'development') return join('local', 'browser');
  throw new Error('请指定 production 或 development');
}
