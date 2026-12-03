#!/usr/bin/env python3
"""Static validation of the BKL monitoring configuration (WP-I3).

    python3 infra/monitoring/tests/validate_monitoring.py

Checks what promtool/amtool cannot know about this repository (CI also runs promtool and amtool):
  * every alert has severity page|ticket|notify|digest, a requirement label, summary, description
    and a runbook link whose file and #anchor exist in docs/;
  * every bkl_* metric used in a rule is produced somewhere in the repository (API /ops/metrics,
    ops scripts, backup tooling), so no alert silently watches a metric nobody exports;
  * every recording rule referenced by an alert is defined;
  * Alertmanager routes only name defined receivers and time intervals, and every severity used by
    a rule has a route;
  * PromQL parentheses and braces balance.
Exit 0 when everything passes, 1 otherwise (each problem printed).
"""
import glob
import os
import re
import sys

import yaml

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
MON = os.path.join(ROOT, "infra", "monitoring")
SEVERITIES = {"page", "ticket", "notify", "digest"}
PRODUCER_GLOBS = [
    "apps/api/src/modules/ops/*.ts",
    "scripts/ops/*.mts",
    "scripts/ops/lib/*.mts",
    "infra/backup/lib/*.sh",
]
# Metrics from third-party exporters (node_exporter, postgres_exporter, blackbox, Prometheus).
EXTERNAL_PREFIXES = ("node_", "pg_", "probe_", "up")

problems = []


def problem(msg):
    problems.append(msg)


def slug(heading):
    """GitHub-style anchor of a Markdown heading."""
    s = heading.strip().lower()
    s = re.sub(r"[^\w\- ]", "", s)
    return s.replace(" ", "-")


def anchors(path):
    out = set()
    with open(path, encoding="utf-8") as f:
        for line in f:
            m = re.match(r"^#{1,6}\s+(.*)$", line)
            if m:
                out.add(slug(m.group(1)))
            for a in re.findall(r'<a id="([^"]+)"', line):
                out.add(a)
    return out


def produced_metrics():
    names = set()
    for g in PRODUCER_GLOBS:
        for path in glob.glob(os.path.join(ROOT, g)):
            if path.endswith(".test.ts"):
                continue
            with open(path, encoding="utf-8") as f:
                names.update(re.findall(r"\b(bkl_[a-z0-9_]+)", f.read()))
    # bkl_write_metrics writes bkl_backup_* with the kind as a label (common.sh literal names).
    expanded = set()
    for n in names:
        expanded.add(n)
        for suffix in ("_bucket", "_sum", "_count"):
            expanded.add(n + suffix)
    return expanded


def check_rules():
    produced = produced_metrics()
    recorded, used_records, severities_used = set(), set(), set()
    files = sorted(glob.glob(os.path.join(MON, "prometheus", "rules", "*.yml")))
    if not files:
        problem("no rule files found")
    alert_names = set()
    for path in files:
        rel = os.path.relpath(path, ROOT)
        with open(path, encoding="utf-8") as f:
            doc = yaml.safe_load(f)
        for group in doc.get("groups", []):
            for rule in group.get("rules", []):
                expr = str(rule.get("expr", ""))
                if not expr.strip():
                    problem(f"{rel}: rule without expr in group {group.get('name')}")
                if expr.count("(") != expr.count(")") or expr.count("{") != expr.count("}"):
                    problem(f"{rel}: unbalanced brackets in {rule.get('alert') or rule.get('record')}")
                for m in re.findall(r"\b(bkl_[a-z0-9_]+)\b", expr):
                    if m not in produced:
                        problem(f"{rel}: metric {m} is not produced anywhere in the repository")
                used_records.update(re.findall(r"\b([a-z_]+(?::[a-z0-9_]+)+)", expr))
                if "record" in rule:
                    recorded.add(rule["record"])
                    continue
                name = rule.get("alert")
                if name in alert_names:
                    problem(f"{rel}: duplicate alert {name}")
                alert_names.add(name)
                labels = rule.get("labels") or {}
                ann = rule.get("annotations") or {}
                sev = labels.get("severity")
                if sev not in SEVERITIES:
                    problem(f"{rel}: {name} has severity {sev!r}")
                severities_used.add(sev)
                if not labels.get("requirement"):
                    problem(f"{rel}: {name} has no requirement label")
                for key in ("summary", "description", "runbook"):
                    if not ann.get(key):
                        problem(f"{rel}: {name} has no {key} annotation")
                rb = ann.get("runbook", "")
                if rb:
                    file_part, _, anchor = rb.partition("#")
                    target = os.path.join(ROOT, file_part)
                    if not os.path.isfile(target):
                        problem(f"{rel}: {name} runbook file {file_part} does not exist")
                    elif anchor and anchor not in anchors(target):
                        problem(f"{rel}: {name} runbook anchor #{anchor} not found in {file_part}")
    for r in sorted(used_records - recorded):
        problem(f"recording rule {r} is used but not defined")
    return severities_used, len(alert_names), len(recorded)


def check_alertmanager(severities_used):
    path = os.path.join(MON, "alertmanager", "alertmanager.yml")
    with open(path, encoding="utf-8") as f:
        am = yaml.safe_load(f)
    receivers = {r["name"] for r in am.get("receivers", [])}
    intervals = {t["name"] for t in am.get("time_intervals", [])}
    routed = set()

    def walk(route):
        if route.get("receiver") and route["receiver"] not in receivers:
            problem(f"alertmanager: route uses unknown receiver {route['receiver']}")
        for key in ("active_time_intervals", "mute_time_intervals"):
            for t in route.get(key, []) or []:
                if t not in intervals:
                    problem(f"alertmanager: unknown time interval {t}")
        for m in route.get("matchers", []) or []:
            mm = re.match(r'severity="([a-z]+)"', m)
            if mm:
                routed.add(mm.group(1))
        for child in route.get("routes", []) or []:
            walk(child)

    walk(am["route"])
    for sev in severities_used:
        if sev not in routed:
            problem(f"alertmanager: no route for severity {sev}")
    for r in am.get("receivers", []):
        for w in r.get("webhook_configs", []) or []:
            if "url" in w:
                problem(f"alertmanager: receiver {r['name']} has an inline URL; use url_file (secret)")


def check_prometheus():
    path = os.path.join(MON, "prometheus", "prometheus.yml")
    with open(path, encoding="utf-8") as f:
        prom = yaml.safe_load(f)
    jobs = {j["job_name"] for j in prom.get("scrape_configs", [])}
    for required in ("bkl-api", "node", "postgres", "bkl-blackbox-health"):
        if required not in jobs:
            problem(f"prometheus: scrape job {required} missing")
    if prom["global"].get("scrape_interval") != "1m":
        problem("prometheus: scrape_interval must be 1m (NFR-102)")


def main():
    severities, alerts, records = check_rules()
    check_alertmanager(severities)
    check_prometheus()
    for p in problems:
        print(f"FAIL {p}")
    print(f"{alerts} alerts, {records} recording rules checked; {len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
