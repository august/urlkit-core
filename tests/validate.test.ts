/**
 * Tests for validate() — UrlKit v1.
 *
 * Spec: /SCR/issues/SCR-4#document-spec §"URL Validation"
 *
 * TDD red phase: all tests written before implementation exists.
 */

import { validate } from '../src/validate';

// ---------------------------------------------------------------------------
// Happy path — valid URLs
// ---------------------------------------------------------------------------

describe('validate — valid URLs', () => {
  it('accepts a plain https URL', () => {
    const result = validate('https://example.com/path');
    expect(result.ok).toBe(true);
  });

  it('accepts a plain http URL', () => {
    const result = validate('http://example.com');
    expect(result.ok).toBe(true);
  });

  it('returns a URL object on success', () => {
    const result = validate('https://example.com/path?q=1');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.url).toBeInstanceOf(URL);
      expect(result.url.hostname).toBe('example.com');
    }
  });

  it('accepts URLs with query strings', () => {
    const result = validate('https://example.com/search?q=hello&lang=en');
    expect(result.ok).toBe(true);
  });

  it('accepts URLs with fragments', () => {
    const result = validate('https://example.com/page#section');
    expect(result.ok).toBe(true);
  });

  it('accepts URLs with non-default ports', () => {
    const result = validate('https://example.com:8443/api');
    expect(result.ok).toBe(true);
  });

  it('accepts URLs with subdomains', () => {
    const result = validate('https://api.sub.example.com/v2');
    expect(result.ok).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Unparseable URLs — syntax errors
// ---------------------------------------------------------------------------

describe('validate — unparseable inputs', () => {
  it('rejects an empty string', () => {
    const result = validate('');
    expect(result.ok).toBe(false);
  });

  it('rejects a relative path', () => {
    const result = validate('/relative/path');
    expect(result.ok).toBe(false);
  });

  it('rejects a bare hostname without scheme', () => {
    const result = validate('example.com/path');
    expect(result.ok).toBe(false);
  });

  it('rejects a string that is clearly not a URL', () => {
    const result = validate('not a url at all');
    expect(result.ok).toBe(false);
  });

  it('provides a reason string on failure', () => {
    const result = validate('not-a-url');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(typeof result.reason).toBe('string');
      expect(result.reason.length).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------------------------
// Unsafe schemes — security checks
// ---------------------------------------------------------------------------

describe('validate — unsafe schemes', () => {
  it('rejects javascript: URLs', () => {
    const result = validate('javascript:alert(1)');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/scheme/i);
    }
  });

  it('rejects data: URLs', () => {
    const result = validate('data:text/html,<h1>hello</h1>');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/scheme/i);
    }
  });

  it('rejects file: URLs', () => {
    const result = validate('file:///etc/passwd');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/scheme/i);
    }
  });

  it('rejects ftp: URLs', () => {
    const result = validate('ftp://files.example.com/pub');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/scheme/i);
    }
  });

  it('rejects blob: URLs', () => {
    const result = validate('blob:https://example.com/abc-123');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/scheme/i);
    }
  });
});

// ---------------------------------------------------------------------------
// TypeScript narrowing — discriminated union ergonomics
// ---------------------------------------------------------------------------

describe('validate — discriminated union', () => {
  it('ok:true branch has url property', () => {
    const result = validate('https://example.com');
    if (result.ok) {
      // TypeScript should narrow `result.url` to URL here.
      // This assertion verifies the shape at runtime.
      expect(result.url).toBeDefined();
    } else {
      // Fail if we unexpectedly hit the error branch.
      throw new Error(`Expected ok:true, got reason: ${result.reason}`);
    }
  });

  it('ok:false branch has reason property', () => {
    const result = validate('javascript:void(0)');
    if (!result.ok) {
      expect(result.reason).toBeDefined();
    } else {
      throw new Error('Expected ok:false for javascript: URL');
    }
  });
});
