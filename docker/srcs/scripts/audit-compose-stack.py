#!/usr/bin/env python3
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path


def _load_compose_json(compose_file: str) -> dict:
    compose_path = Path(compose_file)
    env_file = compose_path.parent / ".env"
    cmd = ["docker", "compose"]
    if env_file.exists():
        cmd += ["--env-file", str(env_file)]
    cmd += ["-f", compose_file, "config", "--format", "json"]
    env = os.environ.copy()
    env.setdefault("STACK_NAME", "solarscout")
    out = subprocess.check_output(cmd, text=True, env=env)
    return json.loads(out)


def _env_map(v) -> dict:
    if v is None:
        return {}
    if isinstance(v, dict):
        return dict(v)
    out = {}
    if isinstance(v, list):
        for item in v:
            if isinstance(item, str) and "=" in item:
                k, val = item.split("=", 1)
                out[k] = val
    return out


def _report(ok: bool, title: str) -> None:
    print(f"[{'PASS' if ok else 'FAIL'}] {title}")


def _filtered_services(doc: dict) -> set[str]:
    services = set((doc.get("services") or {}).keys())
    # Bootstrap services are profile/mode-specific and can differ across compose/stack.
    return {s for s in services if not s.startswith("openeo-bootstrap-")}


def _service_secret_names(service_def: dict) -> set[str]:
    out = set()
    for item in (service_def or {}).get("secrets", []) or []:
        if isinstance(item, str):
            out.add(item)
        elif isinstance(item, dict):
            src = item.get("source") or item.get("target")
            if src:
                out.add(src)
    return out


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit compose vs stack parity.")
    parser.add_argument("--compose", required=True, help="Path to docker-compose.yaml")
    parser.add_argument("--stack", required=True, help="Path to docker-stack.yaml")
    args = parser.parse_args()

    compose_path = str(Path(args.compose))
    stack_path = str(Path(args.stack))

    try:
        compose = _load_compose_json(compose_path)
        stack = _load_compose_json(stack_path)
    except subprocess.CalledProcessError as exc:
        print(f"[FAIL] Could not render compose config: {exc}", file=sys.stderr)
        return 2
    except json.JSONDecodeError as exc:
        print(f"[FAIL] Invalid JSON from docker compose config: {exc}", file=sys.stderr)
        return 2

    issues = 0

    cs = _filtered_services(compose)
    ss = _filtered_services(stack)
    only_comp = sorted(cs - ss)
    only_stack = sorted(ss - cs)
    _report(not only_comp and not only_stack, "Service Set Parity")
    if only_comp:
        issues += len(only_comp)
        print("  compose_only:", ", ".join(only_comp))
    if only_stack:
        issues += len(only_stack)
        print("  stack_only:", ", ".join(only_stack))

    env_drift = []
    for svc in sorted(cs & ss):
        ce = set(_env_map((compose["services"][svc] or {}).get("environment")).keys())
        se = set(_env_map((stack["services"][svc] or {}).get("environment")).keys())
        miss = sorted(ce - se)
        extra = sorted(se - ce)
        if miss or extra:
            env_drift.append((svc, miss, extra))
    _report(len(env_drift) == 0, "Env Key Parity (common services)")
    for svc, miss, extra in env_drift:
        issues += len(miss) + len(extra)
        print(f"  [{svc}]")
        if miss:
            print("    missing_in_stack:", ", ".join(miss))
        if extra:
            print("    missing_in_compose:", ", ".join(extra))

    cv = set((compose.get("volumes") or {}).keys())
    sv = set((stack.get("volumes") or {}).keys())
    _report(cv == sv, "Named Volume Parity")
    if cv != sv:
        issues += len(cv ^ sv)
        if cv - sv:
            print("  volumes_only_compose:", ", ".join(sorted(cv - sv)))
        if sv - cv:
            print("  volumes_only_stack:", ", ".join(sorted(sv - cv)))

    # Secrets differ by mode (compose often bind-mounts, stack uses swarm secrets),
    # so validate declarations against actual per-service references in each file.
    compose_declared = set((compose.get("secrets") or {}).keys())
    stack_declared = set((stack.get("secrets") or {}).keys())
    compose_used = set()
    stack_used = set()
    for svc in (compose.get("services") or {}).values():
        compose_used |= _service_secret_names(svc)
    for svc in (stack.get("services") or {}).values():
        stack_used |= _service_secret_names(svc)
    compose_missing_decl = sorted(compose_used - compose_declared)
    stack_missing_decl = sorted(stack_used - stack_declared)
    _report(not compose_missing_decl and not stack_missing_decl, "Secret Declaration Sanity")
    if compose_missing_decl:
        issues += len(compose_missing_decl)
        print("  compose_undeclared_used_secrets:", ", ".join(compose_missing_decl))
    if stack_missing_decl:
        issues += len(stack_missing_decl)
        print("  stack_undeclared_used_secrets:", ", ".join(stack_missing_decl))

    if issues:
        print(f"AUDIT RESULT: FAIL ({issues} drift item(s))")
        return 1

    print("AUDIT RESULT: OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
