/**
 * UrlKit — TypeScript-first URL utility library (v1).
 * Spec: /SCR/issues/SCR-4#document-spec
 *
 * Public API (v1):
 *   normalize  — canonical URL form (SCR-5, shipped)
 *   validate   — scheme safety + parseability check (shipped)
 *   parse      — typed URL decomposition (shipped)
 *   fetchMeta  — async Open Graph / meta extraction (shipped; import from 'urlkit/meta')
 */

export const VERSION = '0.1.0';

export { normalize } from './normalize';
export type { NormalizeOptions } from './normalize';

export { validate } from './validate';
export type { ValidateResult, ValidateOk, ValidateFail } from './validate';

export { parse } from './parse';
export type { ParsedUrl } from './parse';
