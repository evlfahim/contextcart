export const VERSION = '0.1.0';

export * from './types.js';

export interface CoreModule {
  name: string;
}

export function coreInfo(): CoreModule {
  return { name: 'contextcart-core' };
}

export * from './storage.js';


export * from './capture.js';

export * from './export.js';

export * from './diff.js';
