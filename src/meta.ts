/**
 * fetchMeta — async Open Graph / meta extraction. UrlKit v1.
 *
 * Sub-path entry point: `import { fetchMeta } from 'urlkit/meta'`
 * (NOT the default `urlkit` entry point). This keeps the core bundle
 * tree-shakeable and signals the Node 18+ fetch runtime requirement.
 *
 * Spec: /SCR/issues/SCR-4#document-spec §"fetchMeta"
 *
 * Design:
 *   - Streams the response body and stops at `</head>` (or 64 KB) so
 *     large page bodies are never fully buffered into memory.
 *   - Extracts og:title / og:image / og:description via regex, with
 *     fallbacks to `<title>` and `meta[name=description]`.
 *   - Returns a discriminated union — same pattern as validate().
 *
 * Zero external dependencies; requires Node.js 18+ for global `fetch`
 * and `ReadableStream`.
 */

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/** Successful fetchMeta result. */
export interface FetchMetaOk {
  ok: true;
  /** og:title, or `<title>` text if og:title is absent. `null` if neither exists. */
  title: string | null;
  /** og:image URL string. `null` if not present. */
  image: string | null;
  /** og:description, or `meta[name=description]` if og:description is absent. `null` if neither. */
  description: string | null;
}

/** Failed fetchMeta result. */
export interface FetchMetaFail {
  ok: false;
  /** Human-readable reason the fetch or extraction failed. */
  reason: string;
}

/**
 * Discriminated union returned by {@link fetchMeta}.
 *
 * Narrow with `if (result.ok)` to access `title`/`image`/`description`
 * or `result.reason`.
 */
export type FetchMetaResult = FetchMetaOk | FetchMetaFail;

// ---------------------------------------------------------------------------
// Internal constants
// ---------------------------------------------------------------------------

/** Stop reading the stream after this many bytes even if </head> not found. */
const MAX_BYTES = 64 * 1024;

/** Allowlist of safe URL schemes — mirrors the validate() allowlist. */
const ALLOWED_SCHEMES = new Set<string>(['http:', 'https:']);

// ---------------------------------------------------------------------------
// Internal helpers — HTML meta extraction
// ---------------------------------------------------------------------------

/**
 * Extracts the `content` value of a `<meta property="…" content="…">` tag.
 * Handles both attribute orderings (property-before-content and vice versa).
 */
function extractMetaProperty(html: string, property: string): string | null {
  // Escape any regex-special characters in the property name.
  const esc = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // Attribute order 1: property then content
  const m1 = html.match(
    new RegExp(`<meta[^>]+property=["']${esc}["'][^>]+content=["']([^"']+)["']`, 'i'),
  );
  if (m1) return m1[1].trim();

  // Attribute order 2: content then property
  const m2 = html.match(
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${esc}["']`, 'i'),
  );
  return m2 ? m2[1].trim() : null;
}

/**
 * Extracts the `content` value of a `<meta name="…" content="…">` tag.
 * Handles both attribute orderings.
 */
function extractMetaName(html: string, name: string): string | null {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // Attribute order 1: name then content
  const m1 = html.match(
    new RegExp(`<meta[^>]+name=["']${esc}["'][^>]+content=["']([^"']+)["']`, 'i'),
  );
  if (m1) return m1[1].trim();

  // Attribute order 2: content then name
  const m2 = html.match(
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${esc}["']`, 'i'),
  );
  return m2 ? m2[1].trim() : null;
}

/**
 * Extracts the text content of the first `<title>` element.
 */
function extractTitle(html: string): string | null {
  const m = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return m ? m[1].trim() : null;
}

/**
 * Builds a FetchMetaOk from the HTML head fragment, applying fallback
 * precedence rules: og: tags > native HTML equivalents.
 */
function buildMetaResult(headHtml: string): FetchMetaOk {
  const title = extractMetaProperty(headHtml, 'og:title') ?? extractTitle(headHtml);
  const image = extractMetaProperty(headHtml, 'og:image');
  const description =
    extractMetaProperty(headHtml, 'og:description') ??
    extractMetaName(headHtml, 'description');

  return { ok: true, title, image, description };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fetches `url` and extracts Open Graph / meta tags from the HTML `<head>`.
 *
 * Streams the response body, stopping as soon as `</head>` is seen (or after
 * 64 KB) — so multi-megabyte page bodies are never fully buffered.
 *
 * Returns a discriminated union:
 * - `{ ok: true, title, image, description }` — extraction succeeded;
 *   any field may be `null` if the tag was absent.
 * - `{ ok: false, reason }` — URL invalid, scheme unsafe, or HTTP/network error.
 *
 * Requires Node.js 18+ for global `fetch` and `ReadableStream`.
 * Import from the `urlkit/meta` sub-path, not the default entry point.
 *
 * @param url - Absolute `http:` or `https:` URL to fetch.
 *
 * See `tests/meta.test.ts` for comprehensive usage examples.
 */
export async function fetchMeta(url: string): Promise<FetchMetaResult> {
  // Validate the URL before any network I/O.
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return { ok: false, reason: 'Invalid URL: could not be parsed' };
  }

  if (!ALLOWED_SCHEMES.has(parsedUrl.protocol)) {
    return {
      ok: false,
      reason: `Unsafe scheme: only http and https are allowed (got "${parsedUrl.protocol.slice(0, -1)}")`,
    };
  }

  // AbortController lets us cancel the body stream as soon as we have
  // finished reading the <head> section.
  const controller = new AbortController();
  let response: Response;

  try {
    response = await fetch(url, { signal: controller.signal });
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Network error',
    };
  }

  if (!response.ok) {
    return { ok: false, reason: `HTTP ${response.status}: ${response.statusText}` };
  }

  // A null body means an empty response — return all-null meta rather than error.
  if (!response.body) {
    return { ok: true, title: null, image: null, description: null };
  }

  // Stream the body one chunk at a time, accumulating into `buffer`.
  // We stop when we find </head> or exceed MAX_BYTES.
  const reader = response.body.getReader();
  // stream: true defers flushing incomplete multi-byte UTF-8 sequences across
  // chunk boundaries, preventing garbled characters in titles with non-ASCII.
  const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
  let buffer = '';
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      totalBytes += value.byteLength;
      buffer += decoder.decode(value, { stream: true });

      // Case-insensitive search for </head> in the accumulated buffer.
      const headEnd = buffer.toLowerCase().indexOf('</head>');
      if (headEnd !== -1) {
        // Keep only the content up to (and including) </head>.
        buffer = buffer.slice(0, headEnd + 7);
        // Close the connection early — the body bytes we still need to read.
        controller.abort();
        break;
      }

      if (totalBytes >= MAX_BYTES) break;
    }
  } catch (err) {
    // An AbortError here means controller.abort() fired while a read() was
    // in flight — this is our own early-termination signal, not a real error.
    if (!(err instanceof Error && err.name === 'AbortError')) {
      return {
        ok: false,
        reason: err instanceof Error ? err.message : 'Stream read error',
      };
    }
  }

  // Flush any bytes held in the TextDecoder's internal multi-byte buffer.
  buffer += decoder.decode();

  return buildMetaResult(buffer);
}
