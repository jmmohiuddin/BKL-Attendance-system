#!/usr/bin/env node
/**
 * Generate docs/api/reference.md from apps/api/openapi.json (WP-J1 acceptance: "published API reference
 * generated from openapi.json"). The reference lists every operation with its parameters, request body
 * fields and response fields. Hand-written guides live in docs/api/endpoints/*.md.
 *
 *   node docs/api/generate-reference.mjs           # write docs/api/reference.md
 *   node docs/api/generate-reference.mjs --check   # exit 1 when reference.md is stale
 *
 * The output is formatted with the repository's Prettier configuration so that
 * `npx prettier --check docs/api` passes without a manual step.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OPENAPI = resolve(ROOT, 'apps/api/openapi.json');
const OUT = resolve(HERE, 'reference.md');

/** Order and titles of the tag sections (same order as the hand-written guides). */
const TAG_TITLES = {
  ops: 'Health and operations',
  auth: 'Authentication',
  users: 'Staff accounts and roles',
  'break-glass': 'Break-glass access',
  centers: 'Centers, programs and settings',
  students: 'Students',
  imports: 'Student imports',
  credentials: 'Codes (credentials)',
  devices: 'Stations (devices)',
  station: 'Station-only endpoints',
  attendance: 'Attendance',
  live: 'Live presence',
  corrections: 'Corrections, reporting periods and paper back-entry',
  reporting: 'History, reports, monthly summaries and exports',
  audit: 'Audit log',
  privacy: 'Privacy and retention',
};

const MAX_DEPTH = 3;
const MAX_ENUM = 6;

const esc = (s) => String(s).replace(/\|/g, '\\|').replace(/\n+/g, ' ');

function isNullSchema(s) {
  return s && s.type === 'null';
}

/** Short type expression of a JSON schema. */
export function typeOf(s) {
  if (!s || typeof s !== 'object') return 'any';
  if (s.const !== undefined) return `\`${JSON.stringify(s.const)}\``;
  if (Array.isArray(s.enum)) {
    const vals = s.enum.map((v) => `\`${v}\``);
    return vals.length > MAX_ENUM
      ? `${vals.slice(0, MAX_ENUM).join(' \\| ')} \\| … (${vals.length} values)`
      : vals.join(' \\| ');
  }
  const union = s.anyOf ?? s.oneOf;
  if (Array.isArray(union)) {
    const parts = union.filter((x) => !isNullSchema(x)).map(typeOf);
    const nullable = union.some(isNullSchema);
    return [...new Set(parts)].join(' \\| ') + (nullable ? ' \\| null' : '');
  }
  if (Array.isArray(s.type)) return s.type.join(' \\| ');
  if (s.type === 'array') return `${typeOf(s.items)}[]`;
  if (s.type === 'string' && s.format) return `string (${s.format})`;
  if (s.type === 'object' && !s.properties && s.additionalProperties) return 'object (map)';
  return s.type ?? 'any';
}

function constraints(s) {
  const out = [];
  if (!s || typeof s !== 'object') return '';
  if (s.minLength !== undefined) out.push(`min length ${s.minLength}`);
  if (s.maxLength !== undefined) out.push(`max length ${s.maxLength}`);
  if (s.minimum !== undefined) out.push(`≥ ${s.minimum}`);
  if (s.maximum !== undefined && s.maximum < 9007199254740991) out.push(`≤ ${s.maximum}`);
  if (s.minItems !== undefined) out.push(`min items ${s.minItems}`);
  if (s.maxItems !== undefined) out.push(`max items ${s.maxItems}`);
  if (s.default !== undefined) out.push(`default \`${JSON.stringify(s.default)}\``);
  return out.join(', ');
}

/** Object-like schema to walk into (unwraps nullable anyOf and arrays of objects). */
function container(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.type === 'object' && s.properties) return s;
  if (s.type === 'array') return container(s.items);
  const union = s.anyOf ?? s.oneOf;
  if (Array.isArray(union)) {
    const objs = union.filter((x) => !isNullSchema(x));
    if (objs.length === 1) return container(objs[0]);
  }
  return null;
}

function suffixFor(s) {
  if (s?.type === 'array') return '[]';
  const union = s?.anyOf ?? s?.oneOf;
  if (Array.isArray(union)) {
    const objs = union.filter((x) => !isNullSchema(x));
    if (objs.length === 1 && objs[0].type === 'array') return '[]';
  }
  return '';
}

function fieldRows(schema, prefix = '', depth = 1, rows = []) {
  const obj = container(schema);
  if (!obj) return rows;
  const required = new Set(obj.required ?? []);
  for (const [name, prop] of Object.entries(obj.properties ?? {})) {
    const path = `${prefix}${name}`;
    rows.push(
      `| \`${path}\` | ${typeOf(prop)} | ${required.has(name) ? 'yes' : ''} | ${esc(constraints(prop))} |`,
    );
    if (depth < MAX_DEPTH && container(prop)) {
      fieldRows(prop, `${path}${suffixFor(prop)}.`, depth + 1, rows);
    }
  }
  return rows;
}

function fieldTable(schema) {
  const rows = fieldRows(schema);
  if (rows.length === 0) return `Type: ${typeOf(schema)}\n`;
  return [
    '| Field | Type | Required | Constraints |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}

function variantLabel(v, i) {
  const obj = container(v);
  for (const key of ['type', 'report', 'action', 'decision', 'kind']) {
    const p = obj?.properties?.[key];
    if (p?.enum?.length === 1) return `\`${key}\` = \`${p.enum[0]}\``;
    if (p?.const !== undefined) return `\`${key}\` = \`${p.const}\``;
  }
  if (obj?.properties?.batch) return 'batch of envelopes';
  return `variant ${i + 1}`;
}

function bodySection(title, schema) {
  const out = [`**${title}**`, ''];
  const union = schema?.anyOf ?? schema?.oneOf;
  if (Array.isArray(union) && union.filter((x) => !isNullSchema(x)).length > 1) {
    out.push(`One of ${union.length} shapes:`, '');
    union.forEach((v, i) => {
      out.push(`_${variantLabel(v, i)}_`, '', fieldTable(v));
    });
  } else {
    out.push(fieldTable(schema));
  }
  return out.join('\n');
}

function paramTable(params) {
  const rows = params.map(
    (p) =>
      `| \`${p.name}\` | ${p.in} | ${typeOf(p.schema)} | ${p.required ? 'yes' : ''} | ${esc(constraints(p.schema))} |`,
  );
  return [
    '| Name | In | Type | Required | Constraints |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
}

export function operations(spec) {
  const ops = [];
  for (const [path, item] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(item)) {
      if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
      ops.push({ method: method.toUpperCase(), path, op, tag: op.tags?.[0] ?? 'untagged' });
    }
  }
  return ops;
}

export async function renderReference(spec) {
  const ops = operations(spec);
  const tags = [...new Set([...Object.keys(TAG_TITLES), ...ops.map((o) => o.tag)])].filter((t) =>
    ops.some((o) => o.tag === t),
  );
  const lines = [
    '# API reference (generated)',
    '',
    '<!-- GENERATED by docs/api/generate-reference.mjs from apps/api/openapi.json. Do not edit by hand. -->',
    '',
    `${spec.info.title}, OpenAPI ${spec.openapi}, document version ${spec.info.version}. ` +
      `${ops.length} operations. Field names, types and limits below are taken from the committed ` +
      '`apps/api/openapi.json`, which CI checks against the running service ' +
      '(`pnpm --filter @bkl/api openapi:check`). Error responses are not listed per operation: every ' +
      'operation can answer with the problem types in [conventions](conventions.md#problem-catalogue). ' +
      'Who may call each operation is in the [endpoint guides](endpoints/README.md).',
    '',
    '## Contents',
    '',
    ...tags.map((t) => `- [${TAG_TITLES[t] ?? t}](#${slug(TAG_TITLES[t] ?? t)})`),
    '',
  ];
  for (const tag of tags) {
    lines.push(`## ${TAG_TITLES[tag] ?? tag}`, '');
    for (const { method, path, op } of ops.filter((o) => o.tag === tag)) {
      lines.push(`### ${method} ${path}`, '');
      if (op.summary) lines.push(`${op.summary}.`, '');
      if (op.description) lines.push(op.description, '');
      if (op.parameters?.length) lines.push('**Parameters**', '', paramTable(op.parameters));
      const reqSchema = op.requestBody?.content?.['application/json']?.schema;
      if (reqSchema) lines.push(bodySection('Request body (application/json)', reqSchema));
      for (const [status, resp] of Object.entries(op.responses ?? {})) {
        const schema = resp.content?.['application/json']?.schema;
        if (schema) lines.push(bodySection(`Response ${status} (application/json)`, schema));
        else lines.push(`**Response ${status}**: ${responseNote(path, status)}`, '');
      }
    }
  }
  const text = `${lines.join('\n')}\n`;
  const prettier = await import('prettier');
  const options = (await prettier.resolveConfig(OUT)) ?? {};
  return prettier.format(text, { ...options, parser: 'markdown', filepath: OUT });
}

function responseNote(path, status) {
  if (status === '204') return 'no content.';
  if (path.endsWith('/stream')) return '`text/event-stream` (see the [SSE guide](sse.md)).';
  if (path.endsWith('/ops/metrics')) return '`text/plain; version=0.0.4` Prometheus exposition.';
  if (path.endsWith('/file') || path.endsWith('/audit-log/export'))
    return 'file download (`text/csv` or XLSX) with `Content-Disposition: attachment`.';
  return 'see the endpoint guide.';
}

export function slug(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .trim()
    .replace(/ /g, '-');
}

export async function loadSpec() {
  return JSON.parse(await readFile(OPENAPI, 'utf8'));
}

async function main() {
  const spec = await loadSpec();
  const text = await renderReference(spec);
  if (process.argv.includes('--check')) {
    const current = await readFile(OUT, 'utf8').catch(() => '');
    if (current !== text) {
      console.error(
        'docs/api/reference.md is out of date; run node docs/api/generate-reference.mjs',
      );
      return 1;
    }
    console.warn('docs/api/reference.md is up to date');
    return 0;
  }
  await writeFile(OUT, text);
  console.warn(`wrote ${OUT}`);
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
