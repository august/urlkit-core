/**
 * URL normalization — UrlKit v1, first shippable feature (SCR-5).
 *
 * Spec: /SCR/issues/SCR-4#document-spec §"URL Normalisation"
 *
 * Produces the canonical form of an absolute URL by applying:
 *   1. Lowercase scheme + host              (WHATWG URL parser)
 *   2. Remove default ports                 (WHATWG URL parser)
 *   3. Resolve dot segments in pathname     (WHATWG URL parser)
 *   4. Sort query parameters                (URLSearchParams.sort)
 *   5. Decode percent-encoded unreserved chars (RFC-3986 §2.3)
 *   6. Strip trailing slash                 (configurable, default: true)
 *
 * Zero external dependencies; requires Node.js 18+ for the global `URL`.
 */

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/** Options for {@link normalize}. */
export interface NormalizeOptions {
  /**
   * Remove a trailing slash from the path component.
   *
   * Applies to both sub-paths (`/foo/` → `/foo`) and the root path
   * (`/` → empty string, so the host becomes the final component).
   *
   * @default true
   */
  stripTrailingSlash?: boolean;
}

// ---------------------------------------------------------------------------
// RFC-3986 §2.3 unreserved character set
// ---------------------------------------------------------------------------

/**
 * Uppercase two-digit hex codes for every RFC-3986 unreserved character.
 *
 *   unreserved = ALPHA / DIGIT / "-" / "." / "_" / "~"
 *
 * Characters in this set MUST NOT be percent-encoded; if they are, decode them.
 */
const UNRESERVED_HEX = new Set<string>([
  // DIGIT 0–9  (0x30–0x39)
  '30',
  '31',
  '32',
  '33',
  '34',
  '35',
  '36',
  '37',
  '38',
  '39',
  // ALPHA A–Z  (0x41–0x5A)
  '41',
  '42',
  '43',
  '44',
  '45',
  '46',
  '47',
  '48',
  '49',
  '4A',
  '4B',
  '4C',
  '4D',
  '4E',
  '4F',
  '50',
  '51',
  '52',
  '53',
  '54',
  '55',
  '56',
  '57',
  '58',
  '59',
  '5A',
  // ALPHA a–z  (0x61–0x7A)
  '61',
  '62',
  '63',
  '64',
  '65',
  '66',
  '67',
  '68',
  '69',
  '6A',
  '6B',
  '6C',
  '6D',
  '6E',
  '6F',
  '70',
  '71',
  '72',
  '73',
  '74',
  '75',
  '76',
  '77',
  '78',
  '79',
  '7A',
  // hyphen (2D), period (2E), underscore (5F), tilde (7E)
  '2D',
  '2E',
  '5F',
  '7E',
]);

/**
 * Replace every `%XX` sequence in `s` where `XX` encodes an RFC-3986
 * unreserved character with the decoded character.
 *
 * Reserved characters and non-ASCII sequences are left encoded but their hex
 * digits are uppercased for consistency.
 */
function decodeUnreserved(s: string): string {
  return s.replace(/%([0-9A-Fa-f]{2})/g, (_match: string, hex: string): string => {
    const upper = hex.toUpperCase();
    if (UNRESERVED_HEX.has(upper)) {
      return String.fromCharCode(parseInt(upper, 16));
    }
    // Normalize percent-encoding to uppercase hex for reserved characters.
    return `%${upper}`;
  });
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Returns the canonical form of an absolute URL.
 *
 * Pure function; does not perform any network I/O.
 *
 * @param url     - The URL to normalise. Must be an absolute URL.
 * @param options - Optional normalisation settings.
 * @returns The normalised URL string.
 *
 * @throws {TypeError} if `url` cannot be parsed as a valid absolute URL.
 *
 * Usage examples are in tests/normalize.test.ts (§ "combined" suite).
 */
export function normalize(url: string, options: NormalizeOptions = {}): string {
  const { stripTrailingSlash = true } = options;

  // Steps 1–3: the WHATWG URL parser normalises scheme and host to lowercase,
  // strips default ports (80/http, 443/https), and resolves dot segments.
  // It also throws a TypeError for non-absolute or malformed URLs.
  const parsed = new URL(url);

  // Step 4: stable canonical ordering of query parameters.
  // URLSearchParams.sort() sorts in-place by key (Unicode code-point order).
  // Mutating searchParams automatically updates parsed.search and parsed.href.
  parsed.searchParams.sort();

  // Step 6: build the canonical pathname.
  let pathname = parsed.pathname;
  if (stripTrailingSlash && pathname.endsWith('/')) {
    // Slice off the trailing slash.  When pathname is just '/', the result is
    // an empty string, which drops the path component entirely — the host
    // becomes the final token in the URL.
    pathname = pathname.slice(0, -1);
  }

  // Reconstruct the URL from parts so the adjusted pathname is reflected.
  // We do not use parsed.href here because parsed.pathname is still '/'.
  let result = parsed.protocol + '//' + parsed.host + pathname;
  if (parsed.search) {
    result += parsed.search;
  }
  if (parsed.hash) {
    result += parsed.hash;
  }

  // Step 5: decode any percent-encoded unreserved characters (RFC-3986 §2.3).
  result = decodeUnreserved(result);

  return result;
}
