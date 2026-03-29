/**
 * Tests for normalize() — URL normalization feature (SCR-5).
 *
 * Spec source: /SCR/issues/SCR-4#document-spec
 *
 * Canonical form operations under test:
 *   1. Lowercase scheme + host
 *   2. Remove default ports (80/http, 443/https)
 *   3. Resolve dot segments in pathname
 *   4. Strip trailing slash (configurable, default: true)
 *   5. Sort query parameters
 *   6. Decode percent-encoded unreserved characters (RFC-3986 §2.3)
 *
 * TDD: this file was written before the implementation exists.
 * All tests here define the contract; the implementation must satisfy them.
 */

import { normalize } from '../src/normalize';

// ---------------------------------------------------------------------------
// 1. Scheme normalization
// ---------------------------------------------------------------------------
describe('normalize() — scheme', () => {
  it('lowercases an uppercase scheme', () => {
    expect(normalize('HTTP://example.com/path')).toBe('http://example.com/path');
  });

  it('lowercases a mixed-case scheme', () => {
    expect(normalize('Https://example.com/path')).toBe('https://example.com/path');
  });
});

// ---------------------------------------------------------------------------
// 2. Host normalization
// ---------------------------------------------------------------------------
describe('normalize() — host', () => {
  it('lowercases an uppercase host', () => {
    expect(normalize('http://EXAMPLE.COM/path')).toBe('http://example.com/path');
  });

  it('lowercases a mixed-case host', () => {
    expect(normalize('http://Example.Com/path')).toBe('http://example.com/path');
  });
});

// ---------------------------------------------------------------------------
// 3. Default port removal
// ---------------------------------------------------------------------------
describe('normalize() — default ports', () => {
  it('removes port 80 for http', () => {
    expect(normalize('http://example.com:80/path')).toBe('http://example.com/path');
  });

  it('removes port 443 for https', () => {
    expect(normalize('https://example.com:443/path')).toBe('https://example.com/path');
  });

  it('keeps a non-default port for http', () => {
    expect(normalize('http://example.com:8080/path')).toBe('http://example.com:8080/path');
  });

  it('keeps a non-default port for https', () => {
    expect(normalize('https://example.com:8443/path')).toBe('https://example.com:8443/path');
  });
});

// ---------------------------------------------------------------------------
// 4. Dot-segment resolution
// ---------------------------------------------------------------------------
describe('normalize() — dot segments', () => {
  it('resolves double-dot segments', () => {
    expect(normalize('http://example.com/a/b/../c')).toBe('http://example.com/a/c');
  });

  it('resolves single-dot segments', () => {
    expect(normalize('http://example.com/a/./b')).toBe('http://example.com/a/b');
  });

  it('resolves multiple dot segments', () => {
    expect(normalize('http://example.com/a/b/../../c')).toBe('http://example.com/c');
  });
});

// ---------------------------------------------------------------------------
// 5. Trailing-slash handling
// ---------------------------------------------------------------------------
describe('normalize() — trailing slash', () => {
  it('strips a trailing slash from a sub-path by default', () => {
    expect(normalize('http://example.com/path/')).toBe('http://example.com/path');
  });

  it('strips the root trailing slash by default', () => {
    // http://example.com/ → http://example.com (no path component)
    expect(normalize('http://example.com/')).toBe('http://example.com');
  });

  it('preserves trailing slash when stripTrailingSlash is false', () => {
    expect(normalize('http://example.com/path/', { stripTrailingSlash: false })).toBe(
      'http://example.com/path/',
    );
  });

  it('preserves root trailing slash when stripTrailingSlash is false', () => {
    expect(normalize('http://example.com/', { stripTrailingSlash: false })).toBe(
      'http://example.com/',
    );
  });

  it('does not add a slash when one is absent', () => {
    expect(normalize('http://example.com/path')).toBe('http://example.com/path');
  });
});

// ---------------------------------------------------------------------------
// 6. Query-parameter sorting
// ---------------------------------------------------------------------------
describe('normalize() — query params', () => {
  it('sorts query params alphabetically', () => {
    expect(normalize('http://example.com/path?z=1&a=2&m=3')).toBe(
      'http://example.com/path?a=2&m=3&z=1',
    );
  });

  it('preserves a single query param unchanged', () => {
    expect(normalize('http://example.com/path?foo=bar')).toBe(
      'http://example.com/path?foo=bar',
    );
  });

  it('handles a URL with no query params', () => {
    expect(normalize('http://example.com/path')).toBe('http://example.com/path');
  });
});

// ---------------------------------------------------------------------------
// 7. Percent-encoded unreserved character decoding (RFC-3986 §2.3)
// ---------------------------------------------------------------------------
describe('normalize() — unreserved character decoding', () => {
  it('decodes %7E to tilde (~)', () => {
    expect(normalize('http://example.com/%7Euser')).toBe('http://example.com/~user');
  });

  it('decodes %7e (lowercase hex) to tilde (~)', () => {
    expect(normalize('http://example.com/%7euser')).toBe('http://example.com/~user');
  });

  it('does not decode reserved characters like %2F (slash)', () => {
    // %2F is a reserved character and must stay encoded to avoid ambiguity
    const result = normalize('http://example.com/path%2Fsegment');
    // The result should NOT contain a literal '/' in the middle of the segment
    expect(result).not.toContain('/path/segment');
  });
});

// ---------------------------------------------------------------------------
// 8. Fragment (hash) preservation
// ---------------------------------------------------------------------------
describe('normalize() — fragment', () => {
  it('preserves a fragment', () => {
    expect(normalize('http://example.com/path#section')).toBe(
      'http://example.com/path#section',
    );
  });

  it('preserves a fragment alongside query params (sorted)', () => {
    expect(normalize('http://example.com/path?z=1&a=2#top')).toBe(
      'http://example.com/path?a=2&z=1#top',
    );
  });
});

// ---------------------------------------------------------------------------
// 9. Combined / end-to-end normalization
// ---------------------------------------------------------------------------
describe('normalize() — combined', () => {
  it('applies all normalizations in a single call', () => {
    // uppercase scheme+host, default port, dot segment, trailing slash, sorted params
    expect(normalize('HTTP://EXAMPLE.COM:80/a/../b/?z=1&a=2')).toBe(
      'http://example.com/b?a=2&z=1',
    );
  });

  it('is idempotent — normalizing a normalized URL returns the same string', () => {
    const once = normalize('HTTP://EXAMPLE.COM:80/a/../b/?z=1&a=2');
    expect(normalize(once)).toBe(once);
  });
});

// ---------------------------------------------------------------------------
// 10. Error handling
// ---------------------------------------------------------------------------
describe('normalize() — error handling', () => {
  // Note: we match on the error message rather than the constructor because
  // jest's `toThrow(TypeError)` uses `instanceof`, which can fail when
  // `new URL()` throws across ts-jest VM realm boundaries.
  it('throws on a non-URL string', () => {
    expect(() => normalize('not-a-url')).toThrow(/Invalid URL/);
  });

  it('throws on an empty string', () => {
    expect(() => normalize('')).toThrow(/Invalid URL/);
  });

  it('throws on a relative URL (no scheme)', () => {
    expect(() => normalize('/relative/path')).toThrow(/Invalid URL/);
  });
});

// ---------------------------------------------------------------------------
// 11. Public re-export via src/index.ts
// ---------------------------------------------------------------------------
describe('normalize() — public API surface', () => {
  it('is exported from the package entry point (src/index)', () => {
    // Verifies the re-export in index.ts is wired correctly.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { normalize: normalizeFromIndex } = require('../src/index') as {
      normalize: typeof normalize;
    };
    expect(typeof normalizeFromIndex).toBe('function');
    expect(normalizeFromIndex('http://example.com/')).toBe('http://example.com');
  });
});
