# @urlkit/core

TypeScript-first URL utility library for Node.js — normalize, validate, parse, and extract metadata from URLs with zero external dependencies.

## Install

```bash
npm install @urlkit/core
```

Requires **Node.js 18+** (uses the built-in `URL` API and `fetch`).

## Quick Start

```ts
import { normalize, validate, parse } from '@urlkit/core';
import { fetchMeta } from '@urlkit/core/meta';

// Normalize
normalize('HTTPS://Example.COM/foo/../bar?z=1&a=2');
// → 'https://example.com/bar?a=2&z=1'

// Validate
const result = validate('https://example.com');
if (result.ok) {
  console.log(result.url.hostname); // 'example.com'
} else {
  console.error(result.reason);
}

// Parse
const parsed = parse('https://user:pass@example.com:8080/a/b?q=1#section');
// → { protocol: 'https', host: 'example.com:8080', port: '8080',
//     pathSegments: ['a', 'b'], query: { q: '1' }, hash: 'section',
//     username: 'user', password: 'pass', ... }

// Fetch Open Graph / meta tags
const meta = await fetchMeta('https://example.com');
if (meta.ok) {
  console.log(meta.title, meta.image, meta.description);
}
```

## API Reference

### `normalize(url, options?): string`

Produces the canonical form of an absolute URL.

| Step | What it does |
|---|---|
| Lowercase scheme + host | Via WHATWG URL parser |
| Remove default ports | 80 for http, 443 for https |
| Resolve dot segments | `/a/../b` → `/b` |
| Sort query parameters | Alphabetical by key |
| Decode unreserved chars | RFC-3986 §2.3 |
| Strip trailing slash | Configurable (default: `true`) |

**Options:**

| Option | Type | Default | Description |
|---|---|---|---|
| `stripTrailingSlash` | `boolean` | `true` | Remove trailing `/` from path |

```ts
normalize('https://example.com/foo/');          // 'https://example.com/foo'
normalize('https://example.com/foo/', { stripTrailingSlash: false }); // 'https://example.com/foo/'
```

---

### `validate(url): ValidateResult`

Validates an absolute URL for syntactic correctness and scheme safety. Accepts only `http:` and `https:`. Pure function — no network I/O.

```ts
type ValidateResult =
  | { ok: true;  url: URL }
  | { ok: false; reason: string }
```

```ts
const r = validate('https://example.com');
if (r.ok) {
  // r.url is a WHATWG URL object, already parsed
}

validate('javascript:alert(1)'); // { ok: false, reason: '...' }
validate('not a url');           // { ok: false, reason: '...' }
```

---

### `parse(url): ParsedUrl`

Returns a fully-typed decomposition of an absolute URL. Throws `TypeError` on invalid input.

```ts
interface ParsedUrl {
  href:         string;
  protocol:     string;             // 'https' (no colon)
  host:         string;             // 'example.com:8080' or 'example.com'
  hostname:     string;             // 'example.com'
  port:         string | null;      // explicit port, or null
  pathname:     string;             // '/a/b'
  pathSegments: string[];           // ['a', 'b']
  search:       string | null;      // '?q=1', or null
  query:        Record<string, string | string[]>;
  hash:         string | null;      // 'section' (no #), or null
  username:     string | null;
  password:     string | null;
}
```

```ts
const p = parse('https://example.com/a/b?q=hello&q=world#top');
p.pathSegments; // ['a', 'b']
p.query;        // { q: ['hello', 'world'] }
p.hash;         // 'top'
```

---

### `fetchMeta(url): Promise<FetchMetaResult>`

Import from `@urlkit/core/meta`. Streams the response `<head>` (max 64 KB) and extracts Open Graph / `<meta>` tags. Requires Node.js 18+ built-in `fetch`.

```ts
type FetchMetaResult =
  | { ok: true;  title: string | null; image: string | null; description: string | null }
  | { ok: false; reason: string }
```

```ts
import { fetchMeta } from '@urlkit/core/meta';

const r = await fetchMeta('https://example.com');
if (r.ok) {
  console.log(r.title);       // og:title or <title>
  console.log(r.image);       // og:image
  console.log(r.description); // og:description or meta[name=description]
}
```

Extraction priority:

| Field | Primary | Fallback |
|---|---|---|
| `title` | `og:title` | `<title>` |
| `image` | `og:image` | — |
| `description` | `og:description` | `meta[name=description]` |

---

## Node.js Version

`@urlkit/core` requires **Node.js ≥ 18**. The `fetchMeta` sub-path uses the built-in `fetch` API introduced in Node 18. The core functions (`normalize`, `validate`, `parse`) use the WHATWG `URL` global, available since Node 10, but the package is only tested and supported on Node 18+.

## License

MIT
