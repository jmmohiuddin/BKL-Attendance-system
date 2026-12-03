/**
 * Prometheus textfile-collector output for the ops scripts (WP-I3). node_exporter reads *.prom files
 * from its textfile directory; files are written to a temporary name and renamed so a scrape never
 * sees a half-written file.
 */
import { chmod, rename, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

export type Labels = Record<string, string>;

function escapeLabel(v: string): string {
  return v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/"/g, '\\"');
}

export class TextfileWriter {
  private readonly lines: string[] = [];
  private readonly declared = new Set<string>();

  header(name: string, type: 'gauge' | 'counter', help: string): this {
    if (!this.declared.has(name)) {
      this.declared.add(name);
      this.lines.push(`# HELP ${name} ${help}`, `# TYPE ${name} ${type}`);
    }
    return this;
  }

  sample(name: string, labels: Labels, value: number): this {
    const entries = Object.entries(labels);
    const l = entries.length
      ? `{${entries.map(([k, v]) => `${k}="${escapeLabel(v)}"`).join(',')}}`
      : '';
    this.lines.push(`${name}${l} ${Number.isFinite(value) ? value : 0}`);
    return this;
  }

  toString(): string {
    return `${this.lines.join('\n')}\n`;
  }

  async write(path: string): Promise<void> {
    const tmp = join(dirname(path), `.${basename(path)}.${process.pid}.tmp`);
    await writeFile(tmp, this.toString(), { mode: 0o644 });
    await chmod(tmp, 0o644);
    await rename(tmp, path);
  }
}
