/**
 * Canary test — verifies the test runner and TypeScript setup are working.
 * If this file compiles and passes, the tooling stack is healthy.
 *
 * Do not delete. This is the baseline "CI is green" signal.
 */
import { VERSION } from '../src/index';

describe('Canary', () => {
  it('the test runner is alive', () => {
    expect(true).toBe(true);
  });

  it('TypeScript types are enforced at compile time', () => {
    const value: string = 'hello';
    expect(typeof value).toBe('string');
  });

  it('basic arithmetic holds', () => {
    expect(1 + 1).toBe(2);
  });
});

describe('src/index', () => {
  it('exports a VERSION string', () => {
    expect(typeof VERSION).toBe('string');
    expect(VERSION.length).toBeGreaterThan(0);
  });
});
