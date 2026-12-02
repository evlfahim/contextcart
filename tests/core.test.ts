import { describe, it, expect } from 'vitest';
import { VERSION, coreInfo } from '../src/core/index';

describe('core scaffold', () => {
  it('exposes version and module info', () => {
    expect(VERSION).toBe('0.1.0');
    expect(coreInfo().name).toBe('contextcart-core');
  });
});
