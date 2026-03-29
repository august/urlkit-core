/**
 * URL parsing — UrlKit v1.
 *
 * Spec: /SCR/issues/SCR-4#document-spec §"URL Parsing"
 *
 * Decomposes an absolute URL string into a fully-typed `ParsedUrl` record.
 * All components that may be absent are typed as `T | null` so TypeScript
 * enforces null-checks at every call site.
 *
 * Duplicate query-string keys are collapsed into a `string[]`.  Single
 * occurrences remain a plain `string` so the common case stays ergonomic.
 *
 * Throws `TypeError` (propagated from the WHATWG `URL` constructor) on any
 * input that cannot be parsed as an absolute URL.
 *
 * Zero external dependencies; requires Node.js 18+ for the global `URL`.
 */

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/**
 * Typed decomposition of an absolute URL produced by {@link parse}.
 *
 * All fields that may legitimately be absent are typed `T | null` rather
 * than the WHATWG empty-string convention.  This forces callers to handle
 * missing components explicitly instead of accidentally treating `''` as a
 * valid value.
 */
export interface ParsedUrl {
  /** Full serialised URL (as produced by the WHATWG URL serialiser). */
  href: string;

  /** Scheme without the trailing colon, e.g. `'https'`. */
  protocol: string;

  /**
   * `hostname` + `:port` when the port is non-default; otherwise just the
   * `hostname`.
   */
  host: string;

  /** Registered name or IP address without port. */
  hostname: string;

  /**
   * Explicit port number as a string, or `null` when the URL relies on its
   * scheme's default port (80 for http, 443 for https).
   */
  port: string | null;

  /** Path component including the leading slash. */
  pathname: string;

  /**
   * Ordered array of non-empty path segments produced by splitting
   * `pathname` on `/` and filtering empty strings.
   */
  pathSegments: string[];

  /**
   * Raw query string including the leading `?`, or `null` when the URL
   * contains no query component.
   */
  search: string | null;

  /**
   * Parsed query parameters.  Keys that appear more than once in the query
   * string are represented as `string[]`; keys that appear exactly once are
   * represented as a plain `string`.
   */
  query: Record<string, string | string[]>;

  /** Fragment identifier without the leading `#`, or `null` when absent. */
  hash: string | null;

  /** URL username (percent-decoded), or `null` when no userinfo is present. */
  username: string | null;

  /** URL password (percent-decoded), or `null` when no userinfo is present. */
  password: string | null;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Converts `URLSearchParams` into a typed query record.
 *
 * Keys that appear once → `string`.
 * Keys that appear more than once → `string[]`.
 *
 * Iterating `params.keys()` returns each key once per occurrence, so we
 * deduplicate through a `Set` before calling `getAll()`.
 */
function buildQuery(params: URLSearchParams): Record<string, string | string[]> {
  const record: Record<string, string | string[]> = {};
  // `Set` deduplicates repeated keys so we call getAll() exactly once per key.
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    record[key] = values.length === 1 ? values[0] : values;
  }
  return record;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Parses an absolute URL string into a fully-typed {@link ParsedUrl} record.
 *
 * Pure function; does not perform any network I/O.
 *
 * @param url - The URL string to decompose.  Must be absolute.
 * @returns A `ParsedUrl` record with all components typed and null-safe.
 *
 * @throws {TypeError} if `url` cannot be parsed as a valid absolute URL.
 *
 * See `tests/parse.test.ts` for comprehensive usage examples.
 */
export function parse(url: string): ParsedUrl {
  // The WHATWG URL constructor throws TypeError for anything that is not a
  // valid absolute URL — relative paths, bare hostnames, empty strings, etc.
  // We let it propagate unchanged so callers get the same error they would
  // from `new URL()` directly.
  const u = new URL(url);

  // `URL.port` is '' for default ports; normalise to null.
  const port = u.port !== '' ? u.port : null;

  // `URL.hash` includes the leading '#'; strip it and normalise '' to null.
  const hash = u.hash !== '' ? u.hash.slice(1) : null;

  // `URL.search` includes the leading '?'; normalise '' to null.
  const search = u.search !== '' ? u.search : null;

  // `URL.username` is '' when no userinfo is present.
  const username = u.username !== '' ? u.username : null;

  // `URL.password` is '' when no userinfo is present.
  const password = u.password !== '' ? u.password : null;

  // Split pathname on '/' and discard empty segments (leading slash produces
  // an empty string at index 0; trailing slash produces one at the end).
  const pathSegments = u.pathname.split('/').filter((s) => s !== '');

  return {
    href: u.href,
    protocol: u.protocol.slice(0, -1), // strip trailing ':'
    host: u.host,
    hostname: u.hostname,
    port,
    pathname: u.pathname,
    pathSegments,
    search,
    query: buildQuery(u.searchParams),
    hash,
    username,
    password,
  };
}
