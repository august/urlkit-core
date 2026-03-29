/**
 * URL validation — UrlKit v1.
 *
 * Spec: /SCR/issues/SCR-4#document-spec §"URL Validation"
 *
 * Returns a discriminated union so callers can narrow with `if (result.ok)`
 * without needing try/catch.  The `ok:true` branch carries a parsed `URL`
 * object so callers don't have to re-parse after checking.
 *
 * Two categories of rejection:
 *   1. Syntax errors  — the WHATWG `URL` constructor cannot parse the input.
 *   2. Unsafe schemes — only `http:` and `https:` are allowed (allowlist).
 *
 * Zero external dependencies; requires Node.js 18+ for the global `URL`.
 */

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/** Successful validation result. */
export interface ValidateOk {
  ok: true;
  /** The parsed URL object — ready to use without re-parsing. */
  url: URL;
}

/** Failed validation result. */
export interface ValidateFail {
  ok: false;
  /** Human-readable explanation of why validation failed. */
  reason: string;
}

/**
 * Discriminated union returned by {@link validate}.
 *
 * Narrow with `if (result.ok)` to access `result.url` or `result.reason`.
 */
export type ValidateResult = ValidateOk | ValidateFail;

// ---------------------------------------------------------------------------
// Internal constants
// ---------------------------------------------------------------------------

/**
 * Allowlist of safe URL schemes.
 *
 * `URL.protocol` always includes the trailing colon (e.g. `'https:'`),
 * so the values here must include it.
 *
 * Using an allowlist (not a blocklist) means unknown or future schemes are
 * rejected by default without requiring additional code changes.
 */
const ALLOWED_SCHEMES = new Set<string>(['http:', 'https:']);

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Validates an absolute URL for syntactic correctness and scheme safety.
 *
 * Accepts only `http:` and `https:` URLs; everything else (including
 * `javascript:`, `data:`, `file:`, `ftp:`, `blob:`, etc.) is rejected.
 *
 * Pure function; does not perform any network I/O.
 *
 * @param url - The URL string to validate.
 * @returns `{ ok: true, url }` on success or `{ ok: false, reason }` on failure.
 *
 * See `tests/validate.test.ts` for comprehensive usage examples.
 */
export function validate(url: string): ValidateResult {
  // Step 1: attempt to parse — catches empty strings, relative paths, and
  // any input that does not conform to the WHATWG URL standard.
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, reason: 'Invalid URL: could not be parsed' };
  }

  // Step 2: scheme allowlist check — only http and https are considered safe.
  // `parsed.protocol` always has the trailing colon, e.g. 'https:'.
  if (!ALLOWED_SCHEMES.has(parsed.protocol)) {
    return {
      ok: false,
      reason: `Unsafe scheme: only http and https are allowed (got "${parsed.protocol.slice(0, -1)}")`,
    };
  }

  return { ok: true, url: parsed };
}
