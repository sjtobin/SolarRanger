from __future__ import annotations

import os
import openeo

from pathlib import Path


def _read_text_file(path: str) -> str:
    p = Path(path)
    if not p.exists():
        raise RuntimeError(f"Secret file not found: {path}")
    data = p.read_text(encoding="utf-8").strip()
    if not data:
        raise RuntimeError(f"Secret file is empty: {path}")
    return data


def _connect_refresh_token(
    *,
    url_env: str,
    token_file_env: str,
    token_file_default: str,
    provider_id_env: str,
    client_id_env: str,
    connection_close: bool = False,
):
    url = os.getenv(url_env)
    if not url:
        raise RuntimeError(f"Missing env {url_env}")

    token_file = os.getenv(token_file_env, token_file_default)
    refresh_token = _read_text_file(token_file)

    provider_id = os.getenv(provider_id_env)  # optional
    client_id = os.getenv(client_id_env)      # optional

    con = openeo.connect(url)
    if connection_close:
        # Since the api has been picky, we use an explicit connection close.
        con.session.headers["Connection"] = "close"

    # Non-interactive authentication: refresh token only (no browser, no prompts).
    # Docs: https://open-eo.github.io/openeo-python-client/auth.html
    kwargs = {}
    if provider_id:
        kwargs["provider_id"] = provider_id
    if client_id:
        kwargs["client_id"] = client_id

    con.authenticate_oidc_refresh_token(refresh_token=refresh_token, **kwargs)
    return con


def connect_cdse():
    return _connect_refresh_token(
        url_env="OPENEO_CDSE_URL",
        token_file_env="OPENEO_CDSE_REFRESH_TOKEN_FILE",
        token_file_default="/run/secrets/openeo_cdse_refresh_token",
        provider_id_env="OPENEO_CDSE_PROVIDER_ID",
        client_id_env="OPENEO_CDSE_CLIENT_ID",
        connection_close=False,
    )


def connect_eo4eu():
    return _connect_refresh_token(
        url_env="OPENEO_EO4EU_URL",
        token_file_env="OPENEO_EO4EU_REFRESH_TOKEN_FILE",
        token_file_default="/run/secrets/openeo_eo4eu_refresh_token",
        provider_id_env="OPENEO_EO4EU_PROVIDER_ID",
        client_id_env="OPENEO_EO4EU_CLIENT_ID",
        connection_close=True,
    )
