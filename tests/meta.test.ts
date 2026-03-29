/**
 * Tests for fetchMeta() — UrlKit v1, sub-path: urlkit/meta.
 *
 * Spec: /SCR/issues/SCR-4#document-spec §"fetchMeta"
 *
 * TDD red phase: all tests written before implementation exists.
 *
 * Network I/O is isolated via jest.spyOn(globalThis, 'fetch') so tests
 * run offline without touching real servers.
 */

import { fetchMeta } from '../src/meta';

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

/**
 * Returns a Response whose body is a single-chunk ReadableStream over the
 * given HTML string.
 */
function makeHtmlResponse(html: string, status = 200): Response {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(html);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  return new Response(stream, {
    status,
    statusText: status === 200 ? 'OK' : 'Not Found',
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

/**
 * Returns a Response whose body is a multi-chunk ReadableStream — one chunk
 * per element of `chunks`. Used to verify streaming behaviour when a tag
 * is split across chunk boundaries.
 */
function makeStreamingResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    statusText: 'OK',
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

// ---------------------------------------------------------------------------
// Mock setup / teardown
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mockFetch: jest.SpyInstance<any, any>;

beforeEach(() => {
  mockFetch = jest.spyOn(globalThis, 'fetch');
});

afterEach(() => {
  mockFetch.mockRestore();
});

// ---------------------------------------------------------------------------
// Happy path — all og: tags present
// ---------------------------------------------------------------------------

describe('fetchMeta — og: tags', () => {
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta property="og:title" content="Aurora Technology — Home">
  <meta property="og:image" content="https://aurora.example/og-image.png">
  <meta property="og:description" content="Aurora builds developer tools for modern teams.">
</head>
<body><p>Body content is never read.</p></body>
</html>`;

  it('returns ok:true when fetch succeeds', async () => {
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://aurora.example/');
    expect(result.ok).toBe(true);
  });

  it('extracts og:title', async () => {
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://aurora.example/');
    if (result.ok) expect(result.title).toBe('Aurora Technology — Home');
  });

  it('extracts og:image', async () => {
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://aurora.example/');
    if (result.ok) expect(result.image).toBe('https://aurora.example/og-image.png');
  });

  it('extracts og:description', async () => {
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://aurora.example/');
    if (result.ok)
      expect(result.description).toBe('Aurora builds developer tools for modern teams.');
  });
});

// ---------------------------------------------------------------------------
// Fallbacks — og: tags absent, fall back to HTML equivalents
// ---------------------------------------------------------------------------

describe('fetchMeta — fallbacks', () => {
  it('falls back to <title> when og:title is absent', async () => {
    const html = `<html><head><title>Meridian News Wire</title></head><body></body></html>`;
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://meridian.example/');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.title).toBe('Meridian News Wire');
  });

  it('falls back to meta[name=description] when og:description is absent', async () => {
    const html = `<html><head>
      <meta name="description" content="Reliable news from around the world.">
    </head><body></body></html>`;
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://meridian.example/');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.description).toBe('Reliable news from around the world.');
  });

  it('returns null title, image and description when no meta is present', async () => {
    const html = `<html><head></head><body><p>Sparse page with no metadata.</p></body></html>`;
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://sparse.example/');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.title).toBeNull();
      expect(result.image).toBeNull();
      expect(result.description).toBeNull();
    }
  });

  it('prefers og:title over <title>', async () => {
    const html = `<html><head>
      <title>Plain Title</title>
      <meta property="og:title" content="Rich OG Title">
    </head><body></body></html>`;
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://prefer.example/');
    if (result.ok) expect(result.title).toBe('Rich OG Title');
  });

  it('prefers og:description over meta[name=description]', async () => {
    const html = `<html><head>
      <meta name="description" content="Generic description.">
      <meta property="og:description" content="Rich OG description.">
    </head><body></body></html>`;
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://prefer.example/');
    if (result.ok) expect(result.description).toBe('Rich OG description.');
  });
});

// ---------------------------------------------------------------------------
// Attribute ordering — content attribute before property/name
// ---------------------------------------------------------------------------

describe('fetchMeta — reversed attribute order', () => {
  it('extracts og:title when content comes before property', async () => {
    const html = `<html><head>
      <meta content="Reversed Attribute Title" property="og:title">
    </head><body></body></html>`;
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://reversed.example/');
    if (result.ok) expect(result.title).toBe('Reversed Attribute Title');
  });

  it('extracts meta[name=description] when content comes before name', async () => {
    const html = `<html><head>
      <meta content="Reversed description text." name="description">
    </head><body></body></html>`;
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://reversed.example/');
    if (result.ok) expect(result.description).toBe('Reversed description text.');
  });
});

// ---------------------------------------------------------------------------
// Streaming — meta tag split across chunk boundaries
// ---------------------------------------------------------------------------

describe('fetchMeta — streaming', () => {
  it('extracts meta from content split across two chunks', async () => {
    // The og:title attribute value spans the boundary between chunk 1 and 2.
    const chunk1 = `<html><head>\n  <meta property="og:title" con`;
    const chunk2 = `tent="Chunked Stream Title">\n</head><body></body></html>`;
    mockFetch.mockResolvedValue(makeStreamingResponse([chunk1, chunk2]));
    const result = await fetchMeta('https://chunked.example/');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.title).toBe('Chunked Stream Title');
  });
});

// ---------------------------------------------------------------------------
// Error cases
// ---------------------------------------------------------------------------

describe('fetchMeta — errors', () => {
  it('returns ok:false for an unparseable URL', async () => {
    const result = await fetchMeta('not-a-url');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/invalid url/i);
  });

  it('returns ok:false for a non-http/https scheme', async () => {
    const result = await fetchMeta('ftp://files.example.com/pub');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/scheme/i);
  });

  it('returns ok:false for javascript: URL', async () => {
    const result = await fetchMeta('javascript:alert(1)');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/scheme/i);
  });

  it('returns ok:false with HTTP status in reason for non-200 response', async () => {
    mockFetch.mockResolvedValue(
      makeHtmlResponse('<html><body>Not Found</body></html>', 404),
    );
    const result = await fetchMeta('https://gone.example/missing');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/404/);
  });

  it('returns ok:false when fetch throws a network error', async () => {
    mockFetch.mockRejectedValue(new TypeError('Failed to fetch'));
    const result = await fetchMeta('https://unreachable.example/');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/fetch/i);
  });

  it('returns ok:true with null fields when response body is null', async () => {
    // Some server implementations return a 200 with no body (e.g. HEAD-like).
    const response = {
      ok: true,
      status: 200,
      statusText: 'OK',
      body: null,
    } as unknown as Response;
    mockFetch.mockResolvedValue(response);
    const result = await fetchMeta('https://nullbody.example/');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.title).toBeNull();
      expect(result.image).toBeNull();
      expect(result.description).toBeNull();
    }
  });

  it('returns ok:false when the body stream throws a non-AbortError', async () => {
    // Simulate a mid-stream connection reset that is not caused by our own abort.
    const connectionError = new Error('Connection reset by peer');
    const mockReader = { read: jest.fn().mockRejectedValue(connectionError) };
    const response = {
      ok: true,
      status: 200,
      statusText: 'OK',
      body: { getReader: () => mockReader },
    } as unknown as Response;
    mockFetch.mockResolvedValue(response);
    const result = await fetchMeta('https://reset.example/');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/connection reset/i);
  });
});

// ---------------------------------------------------------------------------
// TypeScript discriminated union ergonomics
// ---------------------------------------------------------------------------

describe('fetchMeta — discriminated union', () => {
  it('ok:true branch exposes title, image, description fields', async () => {
    const html = `<html><head><title>Union Shape Test</title></head><body></body></html>`;
    mockFetch.mockResolvedValue(makeHtmlResponse(html));
    const result = await fetchMeta('https://union.example/');
    if (result.ok) {
      // TypeScript narrows these to string | null on the ok:true branch.
      expect('title' in result).toBe(true);
      expect('image' in result).toBe(true);
      expect('description' in result).toBe(true);
    }
  });

  it('ok:false branch exposes reason field', async () => {
    const result = await fetchMeta('javascript:void(0)');
    if (!result.ok) {
      expect(typeof result.reason).toBe('string');
      expect(result.reason.length).toBeGreaterThan(0);
    }
  });
});
