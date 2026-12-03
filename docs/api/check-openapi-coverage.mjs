#!/usr/bin/env node
/**
 * Documentation gate for the BKL Attendance API (WP-B1 / WP-J1; FR-109, API-001, API-002, API-012,
 * API-013, NFR-088, NFR-098). Compares the hand-written documentation in docs/api/ with the committed
 * contract apps/api/openapi.json and the route code, and exits 1 on any drift:
 *
 *   1. every operation in openapi.json is documented in docs/api/endpoints/*.md as `METHOD /path`
 *   2. no endpoint guide documents an operation that does not exist
 *   3. every `<!-- example: ... -->` JSON block in docs/api validates against openapi.json (or against
 *      the problem schema of packages/contracts/src/problems.ts for `<!-- example: problem -->`)
 *   4. every problem slug of PROBLEM_CATALOGUE is listed in docs/api/conventions.md
 *   5. no operation path breaks the phase-one exclusions of API-013
 *   6. every API call written in the web app (apps/web/src, tests excluded) is an openapi.json
 *      operation: the path always, and the method too where the call names it (FR-109)
 *   7. docs/api/reference.md is current (generate-reference.mjs)
 *   8. the largest valid single-scan request body stays under the 2 KB budget of NFR-088
 *   9. the heartbeat response, and the largest heartbeat the reference station client can send, stay
 *      under the 10 KB budget of NFR-088
 *  10. every permission a route handler checks is named in the "Who" column of its endpoint guide,
 *      and every permission named there exists in packages/contracts/src/permissions.ts
 *
 * Rules 8 and 9 also compute the bound that the contract itself enforces. Where the contract does not
 * bound a message, the gap must be listed in KNOWN_CONTRACT_GAPS (and is printed on every run); a
 * listed gap that the contract has since closed fails the run, so the list never goes stale.
 *
 *   node docs/api/check-openapi-coverage.mjs
 *   node --test docs/api/check-openapi-coverage.test.mjs   # tests of the rules themselves
 *
 * No database, network or new dependency: JSON Schema validation uses the ajv 8 copy that Fastify
 * already depends on (resolved through fastify -> @fastify/ajv-compiler).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadSpec, operations, renderReference } from './generate-reference.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const ENDPOINTS = join(HERE, 'endpoints');
const WEB_SRC = join(ROOT, 'apps/web/src');
const API_SRC = join(ROOT, 'apps/api/src');
const CONTRACTS_SRC = join(ROOT, 'packages/contracts/src');
const API_PREFIX = '/api/v1';
const UNVERSIONED = new Set(['/health', '/ready']);
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

/** API-013: path fragments that must never appear in phase one. */
const EXCLUDED = [
  /external-identifier/i,
  /integration-client/i,
  /webhook/i,
  /changes?-feed/i,
  /(^|\/)ims($|\/|-)/i,
];
/** Operations that look like an exclusion but are not one (documented in governance.md). */
const EXCLUSION_ALLOWED = new Set(['/api/v1/reporting-periods/changes']);

/** NFR-088 budgets. */
export const SCAN_BUDGET_BYTES = 2048;
export const HEARTBEAT_BUDGET_BYTES = 10240;

/**
 * Assumed maximum lengths for strings that the contract bounds only by format or pattern. `date-time`
 * is an ASSUMPTION: the contract accepts any number of fractional-second digits (see
 * KNOWN_CONTRACT_GAPS); 35 characters is an instant with offset and a nanosecond fraction,
 * 2026-12-03T16:05:02.123456789+06:00.
 */
const FORMAT_MAX_CHARS = { uuid: 36, 'date-time': 35, date: 10 };
/** Fixed-length patterns of the settings catalogue (HH:MM). */
const PATTERN_MAX_CHARS = { '^([01]\\d|2[0-3]):[0-5]\\d$': 5 };
/** A JSON number serialised by JavaScript is at most 24 characters (-2.2250738585072014e-308). */
const NUMBER_MAX_CHARS = 24;
/**
 * UTF-8 worst case per character (JSON escaping of ASCII is at most 2 bytes; control chars are refused).
 * zod counts maxLength in UTF-16 code units, whose worst case is 3 bytes, so 4 over-estimates safely.
 */
const MAX_BYTES_PER_CHAR = 4;

/**
 * Places where the contract does not bound a NFR-088 message. Each entry is checked on every run: when
 * the contract becomes bounded the entry must be removed. Owner of the fix: packages/contracts
 * (station.ts / common.ts).
 */
export const KNOWN_CONTRACT_GAPS = {
  'scan-request':
    'occurred_at (and every instant) accepts any number of fractional-second digits, so the 2 KB ' +
    'bound holds only with at most 9 digits; the server-wide 1 MiB body limit is the hard cap',
  'heartbeat-request':
    'station_events[].detail has no limit on the number or length of its keys, and instants have no ' +
    'length limit, so the 10 KB bound holds only for the reference station client; the server-wide ' +
    '1 MiB body limit is the hard cap (the server keeps only the first detail keys)',
};

/**
 * The largest station event the reference client (apps/web/src/station) creates: the boot-recovery
 * `restarted` event of StationApp.tsx (reason, attempts and a version cut to 40 characters), with an
 * instant with offset and nanosecond fraction and the largest safe integer as the count. The other
 * events carry fewer or shorter detail values (a reason slug, a count, an event id, an instant).
 */
export const REFERENCE_STATION_EVENT = {
  type: 'restarted',
  at: '2026-12-03T16:05:02.123456789+06:00',
  detail: {
    reason: 'crash_loop_recovery',
    attempts: Number.MAX_SAFE_INTEGER,
    version: '1'.repeat(40),
  },
};

const rel = (p) => relative(ROOT, p);

/** '/centers/{id}/x' and '/centers/{centerId}/x' compare equal. */
export const normalise = (path) => path.replace(/\{[^}]+\}/g, '{}');

export function toAbsolute(path) {
  const clean = path.split('?')[0].replace(/\/+$/, '') || '/';
  if (UNVERSIONED.has(clean) || clean.startsWith(API_PREFIX)) return clean;
  return `${API_PREFIX}${clean}`;
}

function walk(dir, accept, skipDir = () => false) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (!skipDir(name)) out.push(...walk(full, accept, skipDir));
    } else if (accept(name)) out.push(full);
  }
  return out;
}

/** Set of 'METHOD /normalised/path' for every operation of the spec. */
export function operationKeys(spec) {
  const keys = new Set();
  for (const [p, item] of Object.entries(spec.paths)) {
    for (const m of Object.keys(item)) {
      if (METHODS.includes(m.toUpperCase())) keys.add(`${m.toUpperCase()} ${normalise(p)}`);
    }
  }
  return keys;
}

async function loadAjv() {
  const fromApi = createRequire(join(ROOT, 'apps/api/package.json'));
  const fromFastify = createRequire(fromApi.resolve('fastify'));
  const fromCompiler = createRequire(fromFastify.resolve('@fastify/ajv-compiler'));
  const Ajv2020 = fromCompiler('ajv/dist/2020').default ?? fromCompiler('ajv/dist/2020');
  const addFormats = fromCompiler('ajv-formats').default ?? fromCompiler('ajv-formats');
  const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: true });
  addFormats(ajv);
  return ajv;
}

// Rules 1 and 2 -----------------------------------------------------------------------------------

function checkCoverage(ops, fail) {
  const known = new Map(ops.map((o) => [`${o.method} ${normalise(o.path)}`, o]));
  const documented = new Map();
  const re = new RegExp(`\`(${METHODS.join('|')}) (/[^\`\\s]*)\``, 'g');
  for (const file of walk(ENDPOINTS, (n) => n.endsWith('.md'))) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(re)) {
      const key = `${m[1]} ${normalise(toAbsolute(m[2]))}`;
      if (!documented.has(key)) documented.set(key, rel(file));
    }
  }
  for (const [key, o] of known) {
    if (!documented.has(key))
      fail(1, `undocumented operation ${o.method} ${o.path} (tag ${o.tag})`);
  }
  for (const [key, file] of documented) {
    if (!known.has(key)) fail(2, `${file} documents ${key}, which is not in openapi.json`);
  }
  return { known: known.size, documented: documented.size };
}

// Rule 3 ------------------------------------------------------------------------------------------

function findOperation(spec, method, path) {
  const target = normalise(path);
  for (const [p, item] of Object.entries(spec.paths)) {
    if (normalise(p) === target && item[method.toLowerCase()]) return item[method.toLowerCase()];
  }
  return null;
}

async function checkExamples(spec, ajv, fail) {
  const { problemSchema } = await import(pathToFileURL(join(CONTRACTS_SRC, 'problems.ts')).href);
  const files = walk(HERE, (n) => n.endsWith('.md') && n !== 'reference.md');
  const marker = /^<!--\s*example:\s*(.+?)\s*-->\s*\n+```json\n([\s\S]*?)\n```/gm;
  let count = 0;
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const markers = (text.match(/^<!--\s*example:/gm) ?? []).length;
    let matched = 0;
    for (const m of text.matchAll(marker)) {
      matched += 1;
      count += 1;
      const label = `${rel(file)} example "${m[1]}"`;
      let value;
      try {
        value = JSON.parse(m[2]);
      } catch (err) {
        fail(3, `${label}: invalid JSON (${err.message})`);
        continue;
      }
      if (m[1] === 'problem') {
        const r = problemSchema.safeParse(value);
        if (!r.success) fail(3, `${label}: ${r.error.issues.map((i) => i.message).join('; ')}`);
        continue;
      }
      const parts = /^(GET|POST|PUT|PATCH|DELETE) (\S+) (request|response (\d{3}))$/.exec(m[1]);
      if (!parts) {
        fail(
          3,
          `${label}: marker must be "METHOD /path request" or "METHOD /path response STATUS"`,
        );
        continue;
      }
      const [, method, path, kind, status] = parts;
      const op = findOperation(spec, method, toAbsolute(path));
      if (!op) {
        fail(3, `${label}: no such operation in openapi.json`);
        continue;
      }
      const schema =
        kind === 'request'
          ? op.requestBody?.content?.['application/json']?.schema
          : op.responses?.[status]?.content?.['application/json']?.schema;
      if (!schema) {
        fail(3, `${label}: openapi.json has no JSON schema for this ${kind}`);
        continue;
      }
      const validate = ajv.compile(schema);
      if (!validate(value)) {
        const errors = validate.errors
          .slice(0, 5)
          .map((e) => `${e.instancePath || '(root)'} ${e.message}`)
          .join('; ');
        fail(3, `${label}: ${errors}`);
      }
    }
    if (matched !== markers) {
      fail(
        3,
        `${rel(file)}: ${markers - matched} example marker(s) not followed by a \`\`\`json block`,
      );
    }
  }
  return count;
}

// Rule 4 ------------------------------------------------------------------------------------------

async function checkProblemSlugs(fail) {
  const { PROBLEM_SLUGS } = await import(pathToFileURL(join(CONTRACTS_SRC, 'problems.ts')).href);
  const conventions = readFileSync(join(HERE, 'conventions.md'), 'utf8');
  for (const s of PROBLEM_SLUGS) {
    if (!conventions.includes(`\`${s}\``))
      fail(4, `problem slug ${s} is not listed in conventions.md`);
  }
  return PROBLEM_SLUGS.length;
}

// Rule 5 ------------------------------------------------------------------------------------------

function checkExclusions(ops, fail) {
  for (const o of ops) {
    if (EXCLUSION_ALLOWED.has(o.path)) continue;
    const hit = EXCLUDED.find((re) => re.test(o.path));
    if (hit) fail(5, `${o.method} ${o.path} matches the API-013 exclusion ${hit}`);
  }
}

// Rule 6 ------------------------------------------------------------------------------------------

/** A web source literal turned into an openapi-comparable path ('/x/${id}/y?${q}' -> '/x/{}/y'). */
function webLiteralToPath(literal) {
  const path = literal
    .replace(/\/\$\{[^}]*\}(?=\/|$)/g, '/{}') // a whole segment is a parameter
    .replace(/\$\{[^}]*\}$/, '') // a trailing expression is a query string
    .replace(/[*?#].*$/, '');
  return normalise(toAbsolute(path));
}

/**
 * Calls in one web source file. Every API-looking string literal is reported with method null; calls
 * of the shared client (`api.get('/x')`, `api.post(...)`, ...) and of `apiRequest`/`request` with a
 * literal `method:` are reported with their method as well.
 */
export function findWebCalls(text, tops) {
  const calls = [];
  const literal = /(['`])(\/(?:api\/v1\/)?([a-z][a-z-]*)[^'`\s]*)\1/g;
  for (const m of text.matchAll(literal)) {
    if (tops.has(m[3])) calls.push({ method: null, literal: m[2] });
  }
  const verb = /\bapi\.(get|post|put|patch|delete)\s*(?:<[^>]*>)?\(\s*(['`])(\/[^'`]*)\2/g;
  for (const m of text.matchAll(verb)) {
    calls.push({ method: m[1].toUpperCase(), literal: m[3] });
  }
  const explicit =
    /\b(?:apiRequest|request)\s*(?:<[^>]*>)?\(\s*(['`])(\/[^'`]*)\1\s*,\s*\{[^}]*?\bmethod:\s*'([A-Za-z]+)'/gs;
  for (const m of text.matchAll(explicit)) {
    calls.push({ method: m[3].toUpperCase(), literal: m[2] });
  }
  return calls;
}

/** Problems for the calls of one file: unknown paths, and known paths called with a wrong method. */
export function webCallProblems(calls, opKeys) {
  const templates = new Set([...opKeys].map((k) => k.slice(k.indexOf(' ') + 1)));
  const problems = [];
  for (const c of calls) {
    const path = webLiteralToPath(c.literal);
    if (!templates.has(path)) {
      if (c.method === null) problems.push(`calls ${c.literal}, which is not in openapi.json`);
      continue; // the null-method twin of this literal reports it
    }
    if (c.method !== null && !opKeys.has(`${c.method} ${path}`)) {
      problems.push(`calls ${c.method} ${c.literal}, but openapi.json has no ${c.method} there`);
    }
  }
  return problems;
}

function checkWebPaths(spec, fail) {
  const opKeys = operationKeys(spec);
  const tops = new Set(
    Object.keys(spec.paths)
      .filter((p) => p.startsWith(`${API_PREFIX}/`))
      .map((p) => p.split('/')[3]),
  );
  const isTest = (n) =>
    /\.(test|spec|pw)\.[cm]?[jt]sx?$/.test(n) ||
    /^(testing|test-utils|setupTests)\.[jt]sx?$/.test(n);
  const files = walk(
    WEB_SRC,
    (n) => /\.[cm]?[jt]sx?$/.test(n) && !isTest(n),
    (d) => ['e2e', '__tests__', 'test', 'tests', 'testing', 'fixtures'].includes(d),
  );
  let paths = 0;
  let withMethod = 0;
  for (const file of files) {
    const calls = findWebCalls(readFileSync(file, 'utf8'), tops);
    paths += calls.filter((c) => c.method === null).length;
    withMethod += calls.filter((c) => c.method !== null).length;
    for (const p of webCallProblems(calls, opKeys)) fail(6, `${rel(file)} ${p}`);
  }
  return { paths, withMethod };
}

// Rule 7 ------------------------------------------------------------------------------------------

async function checkReference(spec, fail) {
  const expected = await renderReference(spec);
  const current = (() => {
    try {
      return readFileSync(join(HERE, 'reference.md'), 'utf8');
    } catch {
      return '';
    }
  })();
  if (current !== expected) {
    fail(7, 'docs/api/reference.md is out of date; run node docs/api/generate-reference.mjs');
  }
}

// Rules 8 and 9 -----------------------------------------------------------------------------------

/**
 * Upper bound of the serialised JSON size (bytes) of any value valid against `schema`, or null when
 * the schema allows values of any size. With `assumeFormats`, strings bounded only by a format are
 * taken at FORMAT_MAX_CHARS; without it they are unbounded (the strict contract bound).
 */
export function maxJsonBytes(schema, { assumeFormats = true } = {}) {
  const recurse = (s) => maxJsonBytes(s, { assumeFormats });
  if (schema.anyOf || schema.oneOf) {
    const sizes = (schema.anyOf ?? schema.oneOf).map(recurse);
    return sizes.includes(null) ? null : Math.max(...sizes);
  }
  if (schema.enum) return Math.max(...schema.enum.map((v) => Buffer.byteLength(JSON.stringify(v))));
  if (schema.const !== undefined) return Buffer.byteLength(JSON.stringify(schema.const));
  switch (schema.type) {
    case 'boolean':
      return 5;
    case 'null':
      return 4;
    case 'integer': {
      const bounds = [schema.minimum, schema.maximum].filter((n) => typeof n === 'number');
      if (bounds.length < 2) return null;
      return Math.max(...bounds.map((n) => String(n).length));
    }
    case 'number':
      return NUMBER_MAX_CHARS;
    case 'string': {
      if (schema.maxLength !== undefined) {
        const ascii = PATTERN_MAX_CHARS[schema.pattern] !== undefined;
        return 2 + schema.maxLength * (ascii ? 1 : MAX_BYTES_PER_CHAR);
      }
      if (PATTERN_MAX_CHARS[schema.pattern] !== undefined)
        return 2 + PATTERN_MAX_CHARS[schema.pattern];
      if (assumeFormats && FORMAT_MAX_CHARS[schema.format] !== undefined) {
        return 2 + FORMAT_MAX_CHARS[schema.format];
      }
      // uuid and date are fixed length by their format alone; date-time is not.
      if (schema.format === 'uuid' || schema.format === 'date')
        return 2 + FORMAT_MAX_CHARS[schema.format];
      return null;
    }
    case 'array': {
      if (schema.maxItems === undefined) return null;
      const item = recurse(schema.items ?? {});
      return item === null ? null : 2 + schema.maxItems * item + Math.max(0, schema.maxItems - 1);
    }
    case 'object': {
      if (schema.additionalProperties !== false) return null;
      const entries = Object.entries(schema.properties ?? {});
      let total = 2 + Math.max(0, entries.length - 1);
      for (const [key, sub] of entries) {
        const v = recurse(sub);
        if (v === null) return null;
        total += Buffer.byteLength(JSON.stringify(key)) + 1 + v;
      }
      return total;
    }
    default:
      return null;
  }
}

function jsonBody(spec, method, path, status) {
  const op = spec.paths[path]?.[method];
  if (!op) return null;
  return status === undefined
    ? op.requestBody?.content?.['application/json']?.schema
    : op.responses?.[status]?.content?.['application/json']?.schema;
}

/**
 * Compare the strict contract bound with KNOWN_CONTRACT_GAPS: an unbounded message must be listed,
 * a bounded one must not be (anymore).
 */
export function contractGapProblems(name, strictBytes, budget, gaps = KNOWN_CONTRACT_GAPS) {
  const exceeded = strictBytes === null || strictBytes >= budget;
  if (exceeded && !gaps[name]) {
    return [
      `${name}: the contract allows ${strictBytes === null ? 'unbounded' : `${strictBytes}-byte`} ` +
        `bodies (budget ${budget} bytes); bound it or list it in KNOWN_CONTRACT_GAPS`,
    ];
  }
  if (!exceeded && gaps[name]) {
    return [
      `${name}: the contract now bounds the body at ${strictBytes} bytes; remove it from KNOWN_CONTRACT_GAPS`,
    ];
  }
  return [];
}

function checkScanBudget(spec, fail) {
  const body = jsonBody(spec, 'post', '/api/v1/scans');
  const single = (body?.anyOf ?? body?.oneOf ?? []).find((s) => s.properties?.event_id);
  if (!single) {
    fail(8, 'cannot find the single-scan request schema of POST /api/v1/scans');
    return null;
  }
  const bytes = maxJsonBytes(single);
  if (bytes === null) fail(8, 'the single-scan request schema is unbounded');
  else if (bytes >= SCAN_BUDGET_BYTES) {
    fail(
      8,
      `largest single-scan request is ${bytes} bytes, over the ${SCAN_BUDGET_BYTES}-byte budget`,
    );
  }
  const strict = maxJsonBytes(single, { assumeFormats: false });
  for (const p of contractGapProblems('scan-request', strict, SCAN_BUDGET_BYTES)) fail(8, p);
  return bytes;
}

/**
 * The heartbeat response schema with `settings` (a free record in openapi.json) replaced by the
 * exact station settings of the catalogue (heartbeat.ts sends STATION_SETTING_KEYS and nothing else).
 */
export function heartbeatResponseSchema(responseSchema, stationSettingSchemas) {
  return {
    ...responseSchema,
    properties: {
      ...responseSchema.properties,
      settings: {
        type: 'object',
        properties: stationSettingSchemas,
        additionalProperties: false,
      },
    },
  };
}

/**
 * The largest heartbeat body the reference station client can send: every optional field at its
 * contract maximum, and STATION_EVENTS_MAX copies of REFERENCE_STATION_EVENT. Fields without a
 * contract maximum take their largest value from the reference client (40-character version, safe
 * integers, JavaScript numbers, instants with a nanosecond fraction).
 */
export function referenceHeartbeat(eventsMax) {
  const instant = REFERENCE_STATION_EVENT.at;
  return {
    // zod counts UTF-16 code units: 40 three-byte characters (U+0800) are the byte maximum of max(40).
    app_version: '\u0800'.repeat(40),
    queue_depth: Number.MAX_SAFE_INTEGER,
    oldest_queued_at: instant,
    persistence_granted: false,
    storage_estimate: { usage: 2.2250738585072014e-308, quota: Number.MAX_VALUE },
    scanner_mode: 'keyboard_wedge',
    readiness: 'not_detected',
    last_scan_at: instant,
    device_time: instant,
    station_events: Array.from({ length: eventsMax }, () => REFERENCE_STATION_EVENT),
    verified_at: instant,
  };
}

async function loadStationSettingSchemas() {
  const settings = await import(pathToFileURL(join(CONTRACTS_SRC, 'settings.ts')).href);
  const { z } = createRequire(join(ROOT, 'packages/contracts/package.json'))('zod');
  const out = {};
  for (const key of settings.STATION_SETTING_KEYS) {
    const { $schema: _ignored, ...schema } = z.toJSONSchema(settings.SETTINGS[key].schema, {
      io: 'output',
    });
    out[key] = schema;
  }
  return out;
}

async function checkHeartbeatBudget(spec, ajv, fail) {
  const path = '/api/v1/devices/{id}/heartbeat';
  const request = jsonBody(spec, 'post', path);
  const response = jsonBody(spec, 'post', path, '200');
  if (!request || !response) {
    fail(9, `cannot find the heartbeat request or response schema of POST ${path}`);
    return { request: null, response: null };
  }

  const { STATION_EVENTS_MAX, heartbeatBodySchema } = await import(
    pathToFileURL(join(CONTRACTS_SRC, 'station.ts')).href
  );
  const body = referenceHeartbeat(STATION_EVENTS_MAX);
  const validate = ajv.compile(request);
  if (!validate(body)) {
    const errors = validate.errors.map((e) => `${e.instancePath || '(root)'} ${e.message}`);
    fail(9, `the reference heartbeat body is not valid against openapi.json: ${errors.join('; ')}`);
  }
  // The server validates with zod, which counts string lengths in UTF-16 code units.
  const parsed = heartbeatBodySchema.safeParse(body);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
    fail(9, `the reference heartbeat body is refused by the contract: ${errors.join('; ')}`);
  }
  const requestBytes = Buffer.byteLength(JSON.stringify(body));
  if (requestBytes >= HEARTBEAT_BUDGET_BYTES) {
    fail(
      9,
      `the largest reference heartbeat is ${requestBytes} bytes, over the ${HEARTBEAT_BUDGET_BYTES}-byte budget`,
    );
  }
  for (const p of contractGapProblems(
    'heartbeat-request',
    maxJsonBytes(request, { assumeFormats: false }),
    HEARTBEAT_BUDGET_BYTES,
  )) {
    fail(9, p);
  }

  const responseBytes = maxJsonBytes(
    heartbeatResponseSchema(response, await loadStationSettingSchemas()),
  );
  if (responseBytes === null) fail(9, 'the heartbeat response (station settings) is unbounded');
  else if (responseBytes >= HEARTBEAT_BUDGET_BYTES) {
    fail(
      9,
      `the largest heartbeat response is ${responseBytes} bytes, over the ${HEARTBEAT_BUDGET_BYTES}-byte budget`,
    );
  }
  return { request: requestBytes, response: responseBytes };
}

// Rule 10 -----------------------------------------------------------------------------------------

/**
 * Map 'METHOD /api/v1/normalised/path' -> permissions the handler checks, for every route registered
 * as `r.get('/path', ...)` in one source file. Permissions are taken from `requirePermission(x, 'p')`
 * and from the permission arrays of `authorise(...)` / `requireAny(...)`, between the route and the
 * next route of the file.
 */
export function routePermissions(text) {
  const out = new Map();
  const route = /\b\w+\.(get|post|put|patch|delete)(?:<[^>]*>)?\(\s*'(\/[^']*)'/g;
  const found = [...text.matchAll(route)];
  found.forEach((m, i) => {
    const segment = text.slice(m.index, i + 1 < found.length ? found[i + 1].index : text.length);
    const perms = new Set();
    for (const x of segment.matchAll(/\brequirePermission\(\s*\w+\s*,\s*'([a-z_.]+)'/g))
      perms.add(x[1]);
    for (const x of segment.matchAll(/\b(?:authorise|requireAny)\([^)]*?\[([^\]]*)\]/gs)) {
      for (const y of x[1].matchAll(/'([a-z_.]+)'/g)) perms.add(y[1]);
    }
    const path = toAbsolute(m[2].replace(/:(\w+)/g, '{$1}'));
    out.set(`${m[1].toUpperCase()} ${normalise(path)}`, [...perms]);
  });
  return out;
}

/** Map 'METHOD /api/v1/normalised/path' -> text of the "Who" column, from endpoint guide tables. */
export function documentedWho(markdown) {
  const out = new Map();
  const row = new RegExp(`^\\|\\s*\`(${METHODS.join('|')}) (/[^\`]*)\`\\s*\\|([^|]*)\\|`);
  for (const line of markdown.split('\n')) {
    const m = row.exec(line);
    if (m) out.set(`${m[1]} ${normalise(toAbsolute(m[2]))}`, m[3].trim());
  }
  return out;
}

export function permissionProblems(codePerms, docWho, knownPermissions) {
  const problems = [];
  for (const [key, who] of docWho) {
    const named = [...who.matchAll(/`([a-z_]+\.[a-z_.]+)`/g)].map((x) => x[1]);
    for (const p of named) {
      if (!knownPermissions.has(p)) problems.push(`${key}: "Who" names unknown permission ${p}`);
    }
    const checked = codePerms.get(key);
    if (!checked) continue;
    const missing = checked.filter((p) => !named.includes(p));
    if (missing.length > 0) {
      problems.push(
        `${key}: the handler checks ${missing.join(', ')}, which the "Who" column does not name`,
      );
    }
  }
  return problems;
}

async function checkPermissions(spec, fail) {
  const { PERMISSIONS } = await import(pathToFileURL(join(CONTRACTS_SRC, 'permissions.ts')).href);
  const codePerms = new Map();
  const files = walk(API_SRC, (n) => n.endsWith('.ts') && !/\.test\.ts$/.test(n));
  for (const f of files) {
    for (const [k, v] of routePermissions(readFileSync(f, 'utf8'))) codePerms.set(k, v);
  }
  const docWho = new Map();
  for (const f of walk(ENDPOINTS, (n) => n.endsWith('.md'))) {
    for (const [k, v] of documentedWho(readFileSync(f, 'utf8'))) docWho.set(k, v);
  }
  for (const p of permissionProblems(codePerms, docWho, new Set(Object.keys(PERMISSIONS)))) {
    fail(10, p);
  }
  const ops = operationKeys(spec);
  return [...ops].filter((k) => codePerms.has(k) && docWho.has(k)).length;
}

// -------------------------------------------------------------------------------------------------

export async function runChecks() {
  const failures = [];
  const fail = (rule, message) => failures.push(`[${rule}] ${message}`);
  const spec = await loadSpec();
  const ops = operations(spec);
  const ajv = await loadAjv();
  const coverage = checkCoverage(ops, fail);
  const examples = await checkExamples(spec, ajv, fail);
  const slugs = await checkProblemSlugs(fail);
  checkExclusions(ops, fail);
  const web = checkWebPaths(spec, fail);
  await checkReference(spec, fail);
  const scanBytes = checkScanBudget(spec, fail);
  const heartbeat = await checkHeartbeatBudget(spec, ajv, fail);
  const permissionOps = await checkPermissions(spec, fail);

  const summary =
    `${coverage.known} operations, ${coverage.documented} documented, ${examples} examples, ` +
    `${slugs} problem slugs, ${web.paths} web API paths (${web.withMethod} with method), ` +
    `permissions compared for ${permissionOps} operations, largest scan request ${scanBytes ?? '?'} bytes, ` +
    `largest reference heartbeat ${heartbeat.request ?? '?'} bytes, largest heartbeat response ` +
    `${heartbeat.response ?? '?'} bytes`;
  return { failures, summary };
}

async function main() {
  const { failures, summary } = await runChecks();
  for (const [name, gap] of Object.entries(KNOWN_CONTRACT_GAPS)) {
    console.warn(`known contract gap (NFR-088) ${name}: ${gap}`);
  }
  if (failures.length > 0) {
    console.error(failures.join('\n'));
    console.error(`\nAPI documentation check FAILED (${failures.length} problem(s)); ${summary}`);
    return 1;
  }
  console.warn(`API documentation check passed: ${summary}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(err);
      process.exit(1);
    },
  );
}
