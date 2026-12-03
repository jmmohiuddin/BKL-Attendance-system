import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * WP-H1 static checks over the repository (DOC-040 areas 8 and 9):
 * - NFR-058 / SEC-038 (TC-NFR-023, TC-SEC-035): the staff and station web app loads no third-party
 *   scripts, fonts, analytics or tracking; every asset is served from the application origin.
 * - SEC-022 / NFR-052 (TC-SEC-013): no secrets are committed (private keys, cloud and SaaS tokens, real-looking
 *   values in environment examples). Complements gitleaks in CI where it is installed.
 */

const ROOT = fileURLToPath(new URL('../../../..', import.meta.url));

function trackedFiles(): string[] {
  return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' })
    .split('\0')
    .filter((f) => f !== '');
}

function readText(rel: string): string | null {
  const abs = join(ROOT, rel);
  try {
    if (statSync(abs).size > 2 * 1024 * 1024) return null;
    const buf = readFileSync(abs);
    if (buf.includes(0)) return null; // binary
    return buf.toString('utf8');
  } catch {
    return null; // deleted in the working tree
  }
}

const TRACKERS =
  /googletagmanager|google-analytics|gtag\(|hotjar|segment\.(com|io)|mixpanel|amplitude|fullstory|clarity\.ms|connect\.facebook\.net|fbq\(|doubleclick|newrelic|datadoghq|sentry\.io|plausible\.io|matomo|posthog|intercom|fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare/i;

/**
 * Reviewed false positives: synthetic values in tests that check redaction of connection strings.
 * Each entry names the file and the pattern; a new hit anywhere else still fails.
 */
const REVIEWED_FIXTURES = new Set([
  // Fake internal URL used to prove the test-data tool refuses non-test databases.
  'tools/testdata/src/safety.test.ts: URL with password',
]);

describe('WP-H1 static repository checks', () => {
  const files = trackedFiles();

  it('TC-NFR-023 TC-SEC-035 NFR-058 the web app embeds no third-party scripts, fonts or trackers', () => {
    const web = files.filter(
      (f) =>
        f.startsWith('apps/web/') &&
        /\.(tsx?|html|css|json)$/.test(f) &&
        !/\.test\.tsx?$/.test(f) &&
        !f.includes('/node_modules/'),
    );
    expect(web.length).toBeGreaterThan(20);
    const hits: string[] = [];
    for (const f of web) {
      const text = readText(f);
      if (text === null) continue;
      if (TRACKERS.test(text)) hits.push(`${f}: tracker/CDN reference`);
      // Absolute external script, stylesheet or font sources.
      for (const m of text.matchAll(/<(script|link)\b[^>]*(src|href)=["'](https?:)?\/\/[^"']+/gi)) {
        hits.push(`${f}: ${m[0].slice(0, 100)}`);
      }
      for (const m of text.matchAll(
        /@import\s+url\(["']?https?:\/\/[^)]+\)|url\(["']?https?:\/\/[^)]+\)/gi,
      )) {
        hits.push(`${f}: ${m[0].slice(0, 100)}`);
      }
      for (const m of text.matchAll(/\bimport\s*\(\s*["']https?:\/\/[^"']+/g)) {
        hits.push(`${f}: ${m[0].slice(0, 100)}`);
      }
    }
    expect(hits).toEqual([]);

    const pkg = JSON.parse(readText('apps/web/package.json') ?? '{}') as {
      dependencies?: Record<string, string>;
    };
    const deps = Object.keys(pkg.dependencies ?? {});
    expect(deps.filter((d) => TRACKERS.test(d) || /analytics|tracking|telemetry/i.test(d))).toEqual(
      [],
    );
  });

  it('TC-SEC-013 NFR-052 no private keys or service tokens are committed', () => {
    const PATTERNS: Array<[string, RegExp]> = [
      [
        'private key',
        /-----BEGIN (RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY( BLOCK)?-----/,
      ],
      ['AWS access key', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
      [
        'GitHub token',
        /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
      ],
      ['GitLab token', /\bglpat-[A-Za-z0-9_-]{20}\b/],
      ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
      ['Stripe live key', /\b[sr]k_live_[A-Za-z0-9]{16,}\b/],
      ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
      ['Anthropic/OpenAI key', /\bsk-(ant-)?[A-Za-z0-9_-]{32,}\b/],
      ['JWT', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
      [
        'URL with password',
        /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@'"]+:(?!change-me@)[^\s@'"$]{6,}@(?!localhost)[a-z0-9.-]+\.[a-z]{2,}/i,
      ],
    ];
    const hits: string[] = [];
    for (const f of files) {
      if (f.includes('pnpm-lock.yaml')) continue;
      const text = readText(f);
      if (text === null) continue;
      for (const [label, re] of PATTERNS) {
        if (re.test(text) && !REVIEWED_FIXTURES.has(`${f}: ${label}`)) hits.push(`${f}: ${label}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('TC-SEC-013 environment files with values are not tracked; the example holds placeholders only', () => {
    const envFiles = files.filter((f) => /(^|\/)\.env(\.|$)/.test(f));
    expect(envFiles.filter((f) => !f.endsWith('.env.example'))).toEqual([]);
    expect(
      files.filter((f) => /\.(pem|key|p12|pfx|jks)$|(^|\/)id_(rsa|ed25519|ecdsa)$/.test(f)),
    ).toEqual([]);
    for (const f of envFiles) {
      const text = readText(f) ?? '';
      for (const line of text.split('\n')) {
        const m =
          /^(SESSION_SECRET|CREDENTIAL_PEPPER|DATA_ENCRYPTION_KEY|BOOTSTRAP_ADMIN_PASSWORD|METRICS_TOKEN)=(.*)$/.exec(
            line.trim(),
          );
        if (!m) continue;
        const value = m[2]!;
        expect(value === '' || /replace|change|example/i.test(value), `${f}: ${m[1]}`).toBe(true);
      }
    }
  });
});
