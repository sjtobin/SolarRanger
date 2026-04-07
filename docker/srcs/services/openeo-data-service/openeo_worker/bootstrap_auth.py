from __future__ import annotations

import argparse
import json
import os
import stat
import pwd
import openeo

from pathlib import Path
from typing import Any

#----------------------------------------
# Helper functions to refresh token store
#----------------------------------------

def _default_refresh_store_path() -> Path:
    # Default location used by openeo-python-client (XDG style).
    xdg_data_home = os.getenv("XDG_DATA_HOME")
    if xdg_data_home:
        base = Path(xdg_data_home)
    else:
        base = Path.home() / ".local" / "share"
    return base / "openeo-python-client" / "refresh-tokens.json"


def _try_get_store_path_from_library() -> Path | None:
    # Best-effort: some client versions provide a helper for the token store.
    try:
        from openeo.rest.auth.config import RefreshTokenStore  # type: ignore
        store = RefreshTokenStore()
        # Try common attributes used across versions.
        for attr in ("path", "file_path", "_path"):
            p = getattr(store, attr, None)
            if isinstance(p, (str, Path)):
                return Path(p)
        # Try common methods.
        for meth in ("get_path", "get_file_path"):
            fn = getattr(store, meth, None)
            if callable(fn):
                out = fn()
                if isinstance(out, (str, Path)):
                    return Path(out)
    except Exception:
        return None
    return None


def _read_refresh_token_from_store(
    store_path: Path,
    backend_url: str,
    *,
    client_id: str | None = None,
) -> str:
    """
    Defensive reader: conda-lock / client versions may use different
    JSON structure, so we try a few plausible patterns.
    """
    if not store_path.exists():
        raise RuntimeError(
            f"Refresh token store not found at {store_path}. "
            "Auth may not have stored a refresh token."
        )

    raw = store_path.read_text(encoding="utf-8").strip()
    data: Any = json.loads(raw) if raw else {}

    # Pattern A: dict keyed by backend URL
    if isinstance(data, dict):
        entry = data.get(backend_url)
        if isinstance(entry, dict):
            rt = entry.get("refresh_token")
            if isinstance(rt, str) and rt.strip():
                return rt.strip()

        # Pattern B: nested dict under common keys
        for k in ("tokens", "refresh_tokens", "items"):
            sub = data.get(k)
            if isinstance(sub, dict):
                entry = sub.get(backend_url)
                if isinstance(entry, dict):
                    rt = entry.get("refresh_token")
                    if isinstance(rt, str) and rt.strip():
                        return rt.strip()

    # Pattern C: list of entries
    if isinstance(data, list):
        for item in data:
            if not isinstance(item, dict):
                continue
            url = item.get("backend") or item.get("url") or item.get("backend_url") or item.get("base_url")
            rt = item.get("refresh_token")
            if url == backend_url and isinstance(rt, str) and rt.strip():
                return rt.strip()

    # Pattern D: realm URL -> client id -> refresh_token
    if isinstance(data, dict):
        entry = data.get(backend_url)
        if isinstance(entry, dict):
            for v in entry.values():
                if isinstance(v, dict):
                    rt = v.get("refresh_token")
                    if isinstance(rt, str) and rt.strip():
                        return rt.strip()

        # If we know the client_id, search for it across realm keys.
        if client_id:
            matches: list[str] = []
            for clients in data.values():
                if not isinstance(clients, dict):
                    continue
                entry = clients.get(client_id)
                if isinstance(entry, dict):
                    rt = entry.get("refresh_token")
                    if isinstance(rt, str) and rt.strip():
                        matches.append(rt.strip())
            if len(matches) == 1:
                return matches[0]

        # Fallback: if there's exactly one refresh token in nested client entries, use it.
        candidates: list[str] = []
        for clients in data.values():
            if not isinstance(clients, dict):
                continue
            for v in clients.values():
                if isinstance(v, dict):
                    rt = v.get("refresh_token")
                    if isinstance(rt, str) and rt.strip():
                        candidates.append(rt.strip())
        if len(candidates) == 1:
            return candidates[0]

    raise RuntimeError(
        "Could not locate refresh token for backend in refresh token store. "
        f"store_path={store_path} backend_url={backend_url}"
    )


def _extract_refresh_token_from_connection(con) -> str | None:
    """
    Best-effort extraction from the connection object.
    This is not a stable public API, so keep it defensive.
    """
    for obj in (getattr(con, "auth", None), getattr(con, "_auth", None), con):
        if not obj:
            continue
        for attr in ("refresh_token", "_refresh_token"):
            rt = getattr(obj, attr, None)
            if isinstance(rt, str) and rt.strip():
                return rt.strip()

        # Sometimes tokens are dict-like
        for attr in ("tokens", "_tokens"):
            tok = getattr(obj, attr, None)
            if isinstance(tok, dict):
                rt = tok.get("refresh_token")
                if isinstance(rt, str) and rt.strip():
                    return rt.strip()
    return None


# -------------------------
# Helpers: writing secret file
# -------------------------

def _safe_write_secret(path: Path, secret: str, *, force: bool) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)

    if path.exists() and not force:
        raise RuntimeError(f"Refusing to overwrite existing secret file: {path} (use --force)")

    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(secret.strip() + "\n", encoding="utf-8")
    os.chmod(tmp, stat.S_IRUSR | stat.S_IWUSR)  # 0o600
    tmp.replace(path)


def _chown_secret_to_worker_user(path: Path) -> None:
    # In this image, the worker runs as the "mambauser" account
    try:
        pw = pwd.getpwnam("mambauser")
    except KeyError:
        return
    try:
        os.chown(path, pw.pw_uid, pw.pw_gid)
    except PermissionError:
        # Non-root bootstrap (e.g. docker run --user uid:gid): keep current ownership.
        return


def _print_browser_url(url: str) -> None:
    # Used to prevent auto-launching a browser from inside the container.
    public_callback = os.getenv("OPENEO_BOOTSTRAP_PUBLIC_CALLBACK", "http://localhost:1410/callback")
    print("\nOpen this URL in your browser to continue authentication:\n")
    print(url)
    print("\nExpected redirect callback URL:\n")
    print(public_callback)
    print()


# -------------------------
# Bootstrap flows
# -------------------------

def _bootstrap(backend: str, *, force: bool) -> None:
    backend = backend.lower().strip()
    if backend not in ("eo4eu", "cdse", "cdse-zipper"):
        raise RuntimeError(f"Unknown backend: {backend}")

    bind_host = os.getenv("OPENEO_BOOTSTRAP_BIND_HOST", "0.0.0.0")
    bind_port = int(os.getenv("OPENEO_BOOTSTRAP_BIND_PORT", "1410"))

    if backend == "eo4eu":
        url_env = "OPENEO_EO4EU_URL"
        token_file_env = "OPENEO_EO4EU_REFRESH_TOKEN_FILE"
        token_file_default = "/run/secrets/openeo_eo4eu_refresh_token"
        provider_id_env = "OPENEO_EO4EU_PROVIDER_ID"
        client_id_env = "OPENEO_EO4EU_CLIENT_ID"

        provider_id = os.getenv(provider_id_env, "keycloak")
        client_id = os.getenv(client_id_env, "openeo-platform-client")

    elif backend == "cdse":
        url_env = "OPENEO_CDSE_URL"
        token_file_env = "OPENEO_CDSE_REFRESH_TOKEN_FILE"
        token_file_default = "/run/secrets/openeo_cdse_refresh_token"
        provider_id_env = "OPENEO_CDSE_PROVIDER_ID"
        client_id_env = "OPENEO_CDSE_CLIENT_ID"

        # For CDSE, provider/client are often discoverable; keep optional env overrides.
        provider_id = os.getenv(provider_id_env)
        client_id = os.getenv(client_id_env)

    elif backend == "cdse-zipper":
        url_env = "OPENEO_CDSE_URL"
        token_file_env = "CDSE_ZIPPER_REFRESH_TOKEN_FILE"
        token_file_default = "/run/secrets/openeo_cdse_refresh_token_zipper"
        provider_id_env = "OPENEO_CDSE_PROVIDER_ID"
        client_id_env = "CDSE_ZIPPER_CLIENT_ID"
  
        provider_id = os.getenv(provider_id_env)
        client_id = os.getenv(client_id_env, "cdse-public")

    backend_url = os.getenv(url_env)
    if not backend_url:
        raise RuntimeError(f"Missing env {url_env}")

    token_file = Path(os.getenv(token_file_env, token_file_default))

    con = openeo.connect(backend_url)

    # EO4EU can be picky so we use an explicit close.
    if backend == "eo4eu":
        con.session.headers["Connection"] = "close"

    kwargs: dict[str, Any] = {}
    if provider_id:
        kwargs["provider_id"] = provider_id
    if client_id:
        kwargs["client_id"] = client_id

    if backend == "eo4eu":
        auth_timeout = int(os.getenv("OPENEO_BOOTSTRAP_AUTH_TIMEOUT", "300"))
        con.authenticate_oidc_authorization_code(
            store_refresh_token=True,
            timeout=auth_timeout,
            server_address=(bind_host, bind_port),
            webbrowser_open=_print_browser_url,
            **kwargs,
        )
    elif backend == "cdse":
        con.authenticate_oidc_device(
            store_refresh_token=True,
            **kwargs,
        )
    elif backend == "cdse-zipper":
        auth_timeout = int(os.getenv("OPENEO_BOOTSTRAP_AUTH_TIMEOUT", "300"))
        con.authenticate_oidc_authorization_code(
            store_refresh_token=True,
            timeout=auth_timeout,
            server_address=(bind_host, bind_port),
            webbrowser_open=_print_browser_url,
            **kwargs,
        )

    # Extract refresh token (best effort)
    rt = _extract_refresh_token_from_connection(con)

    # Fallback: read from stored refresh token file
    if not rt:
        store_path = _try_get_store_path_from_library() or _default_refresh_store_path()
        rt = _read_refresh_token_from_store(store_path, backend_url, client_id=client_id)

    if not rt:
        raise RuntimeError("Authentication succeeded, but could not extract refresh token.")

    _safe_write_secret(token_file, rt, force=force)
    _chown_secret_to_worker_user(token_file)
    print(f"Stored refresh token for '{backend}' in {token_file}")


def main() -> None:
    ap = argparse.ArgumentParser(
        prog="openeo-auth-bootstrap",
        description="Bootstrap OpenEO refresh token and store it in /run/secrets/ (named volume).",
    )
    ap.add_argument("--backend", choices=["eo4eu", "cdse", "cdse-zipper"], required=True)
    ap.add_argument("--force", action="store_true", help="Overwrite existing secret file if present.")
    args = ap.parse_args()

    _bootstrap(args.backend, force=bool(args.force))


if __name__ == "__main__":
    main()

