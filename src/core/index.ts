export const VERSION = '0.1.0';

export interface CoreModule {
  name: string;
}

export function coreInfo(): CoreModule {
  return { name: 'contextcart-core' };
}
