/**
 * Tests for parse() — UrlKit v1.
 *
 * Spec: /SCR/issues/SCR-4#document-spec §"URL Parsing"
 *
 * TDD red phase: all tests written before implementation exists.
 *
 * parse() decomposes an absolute URL into a fully-typed record.
 * Invalid URLs throw a TypeError (same contract as normalize()).
 */

import { parse } from '../src/parse';

// ---------------------------------------------------------------------------
// Protocol / scheme
// ---------------------------------------------------------------------------

describe('parse — protocol', () => {
  it('extracts https without trailing colon', () => {
    const result = parse('https://example.com/path');
    expect(result.protocol).toBe('https');
  });

  it('extracts http without trailing colon', () => {
    const result = parse('http://example.com');
    expect(result.protocol).toBe('http');
  });
});

// ---------------------------------------------------------------------------
// Host decomposition
// ---------------------------------------------------------------------------

describe('parse — host', () => {
  it('returns hostname for a plain domain', () => {
    const result = parse('https://example.com/path');
    expect(result.hostname).toBe('example.com');
  });

  it('returns null for port when using the default https port', () => {
    const result = parse('https://example.com:443/path');
    expect(result.port).toBeNull();
  });

  it('returns null for port when using the default http port', () => {
    const result = parse('http://example.com:80/path');
    expect(result.port).toBeNull();
  });

  it('returns the port string for a non-default port', () => {
    const result = parse('https://example.com:8443/api');
    expect(result.port).toBe('8443');
  });

  it('host includes port when non-default', () => {
    const result = parse('https://example.com:8443/api');
    expect(result.host).toBe('example.com:8443');
  });

  it('host omits port when using the default', () => {
    const result = parse('https://example.com/api');
    expect(result.host).toBe('example.com');
  });
});

// ---------------------------------------------------------------------------
// Pathname and path segments
// ---------------------------------------------------------------------------

describe('parse — pathname and pathSegments', () => {
  it('returns the raw pathname', () => {
    const result = parse('https://example.com/foo/bar');
    expect(result.pathname).toBe('/foo/bar');
  });

  it('splits pathname into segments, filtering empty strings', () => {
    const result = parse('https://example.com/foo/bar/baz');
    expect(result.pathSegments).toEqual(['foo', 'bar', 'baz']);
  });

  it('returns empty array for root path', () => {
    const result = parse('https://example.com/');
    expect(result.pathSegments).toEqual([]);
  });

  it('returns empty array when there is no explicit path', () => {
    const result = parse('https://example.com');
    expect(result.pathSegments).toEqual([]);
  });

  it('handles a single-segment path', () => {
    const result = parse('https://example.com/about');
    expect(result.pathSegments).toEqual(['about']);
  });
});

// ---------------------------------------------------------------------------
// Query string
// ---------------------------------------------------------------------------

describe('parse — query', () => {
  it('returns null for search when there is no query string', () => {
    const result = parse('https://example.com/path');
    expect(result.search).toBeNull();
  });

  it('returns the raw search string with ? when a query exists', () => {
    const result = parse('https://example.com/path?foo=1');
    expect(result.search).toBe('?foo=1');
  });

  it('returns an empty query record when there is no query string', () => {
    const result = parse('https://example.com/path');
    expect(result.query).toEqual({});
  });

  it('parses a single key-value pair into the query record', () => {
    const result = parse('https://example.com/search?q=hello');
    expect(result.query).toEqual({ q: 'hello' });
  });

  it('parses multiple distinct keys', () => {
    const result = parse('https://example.com/?a=1&b=2');
    expect(result.query).toEqual({ a: '1', b: '2' });
  });

  it('collapses repeated keys into an array', () => {
    const result = parse('https://example.com/?tag=ts&tag=node');
    expect(result.query['tag']).toEqual(['ts', 'node']);
  });

  it('returns a string (not an array) for a single-occurrence key', () => {
    const result = parse('https://example.com/?only=once');
    expect(typeof result.query['only']).toBe('string');
  });
});

// ---------------------------------------------------------------------------
// Fragment / hash
// ---------------------------------------------------------------------------

describe('parse — hash', () => {
  it('returns null when there is no fragment', () => {
    const result = parse('https://example.com/path');
    expect(result.hash).toBeNull();
  });

  it('returns the fragment without the leading #', () => {
    const result = parse('https://example.com/page#section-2');
    expect(result.hash).toBe('section-2');
  });
});

// ---------------------------------------------------------------------------
// href
// ---------------------------------------------------------------------------

describe('parse — href', () => {
  it('returns the full serialized URL', () => {
    const result = parse('https://example.com/path?q=1#top');
    // The WHATWG URL serialiser adds a trailing slash after the host when
    // the path is non-empty, so use startsWith to stay serialiser-agnostic.
    expect(result.href).toContain('example.com');
    expect(result.href).toContain('?q=1');
    expect(result.href).toContain('#top');
  });
});

// ---------------------------------------------------------------------------
// Username / password (auth info)
// ---------------------------------------------------------------------------

describe('parse — auth', () => {
  it('returns null username when none is present', () => {
    const result = parse('https://example.com/');
    expect(result.username).toBeNull();
  });

  it('returns null password when none is present', () => {
    const result = parse('https://example.com/');
    expect(result.password).toBeNull();
  });

  it('returns the username when present', () => {
    const result = parse('https://user@example.com/');
    expect(result.username).toBe('user');
  });

  it('returns username and password when both present', () => {
    const result = parse('https://user:pass@example.com/');
    expect(result.username).toBe('user');
    expect(result.password).toBe('pass');
  });
});

// ---------------------------------------------------------------------------
// Error handling — invalid input
// ---------------------------------------------------------------------------

describe('parse — invalid input', () => {
  // Note: `.toThrow()` without a constructor avoids a Jest cross-realm
  // instanceof quirk. The message match verifies it is the URL parse error.
  it('throws on an empty string', () => {
    expect(() => parse('')).toThrow(/Invalid URL/);
  });

  it('throws on a relative path', () => {
    expect(() => parse('/relative/path')).toThrow(/Invalid URL/);
  });

  it('throws on a bare hostname', () => {
    expect(() => parse('example.com/path')).toThrow(/Invalid URL/);
  });

  it('throws on a non-URL string', () => {
    expect(() => parse('not a url')).toThrow(/Invalid URL/);
  });
});

// ---------------------------------------------------------------------------
// Full decomposition — integration-style
// ---------------------------------------------------------------------------

describe('parse — full decomposition', () => {
  it('decomposes a rich URL into all expected parts', () => {
    const result = parse('https://api.example.com:9000/v2/users?role=admin&active=true#results');
    expect(result.protocol).toBe('https');
    expect(result.hostname).toBe('api.example.com');
    expect(result.port).toBe('9000');
    expect(result.pathSegments).toEqual(['v2', 'users']);
    expect(result.query).toEqual({ role: 'admin', active: 'true' });
    expect(result.hash).toBe('results');
  });
});
