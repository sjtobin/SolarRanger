from __future__ import annotations

import logging
import os
import time
import tempfile
import requests
import numpy as np
import rasterio

from pathlib import Path
from typing import Any, Dict, Tuple, Callable
from affine import Affine
from rasterio.warp import reproject, Resampling, transform_bounds


CDSE_STAC_URL = os.getenv("CDSE_STAC_URL", "https://stac.dataspace.copernicus.eu/v1")
CDSE_TOKEN_URL = os.getenv(
    "CDSE_TOKEN_URL",
    "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token",
)
CDSE_CLIENT_ID = os.getenv("CDSE_ZIPPER_CLIENT_ID", "cdse-public")

CDSE_S2_COLLECTION = os.getenv("CDSE_S2_COLLECTION", "sentinel-2-l2a")
CDSE_S2_MAX_ITEMS = int(os.getenv("CDSE_S2_MAX_ITEMS", "8"))
CDSE_S2_CLOUD_COVER_MAX = float(os.getenv("CDSE_S2_CLOUD_COVER_MAX", "85"))

CDSE_REFRESH_TOKEN_FILE = os.getenv(
    "CDSE_ZIPPER_REFRESH_TOKEN_FILE",
    "/run/secrets/openeo_cdse_refresh_token_zipper",
)

LOGGER = logging.getLogger(__name__)

_TOKEN_CACHE: Dict[str, Any] = {
    "access_token": None,
    "expires_at": 0.0,
    "refresh_token": None,
}

def _raise_cdse_token_http_error(resp: requests.Response, grant_type: str) -> None:
    """
    Raise a RuntimeError with actionable diagnostics for CDSE token exchange failures.
    """
    detail = ""
    try:
        payload = resp.json()
        if isinstance(payload, dict):
            err = payload.get("error")
            desc = payload.get("error_description")
            if err or desc:
                detail = f"{err or 'error'}: {desc or ''}".strip()
                if err == "invalid_grant" and "client and authorized client don't match" in (desc or ""):
                    detail += (
                        " (refresh token/client_id mismatch; use a refresh token minted with "
                        "client_id=cdse-public and configure CDSE_ZIPPER_REFRESH_TOKEN(_FILE))."
                    )
    except Exception:
        pass

    msg = (
        f"CDSE token request failed HTTP {resp.status_code} "
        f"for grant_type={grant_type} client_id={CDSE_CLIENT_ID}"
    )
    if detail:
        msg += f" :: {detail}"
    raise RuntimeError(msg)


def _quality(arr: np.ndarray, data_type: str) -> Dict[str, Any]:
    total = int(arr.size)
    valid = int(np.count_nonzero(np.isfinite(arr)))
    nan = total - valid
    out: Dict[str, Any] = {
        "total_pixels": total,
        "valid_pixels": valid,
        "nan_pixels": nan,
        "coverage_percent": float((valid / total) * 100.0) if total else 0.0,
        "data_type": data_type,
    }
    if valid > 0:
        v = arr[np.isfinite(arr)]
        out.update({
            "min": float(np.min(v)),
            "max": float(np.max(v)),
            "mean": float(np.mean(v)),
            "median": float(np.median(v)),
            "std": float(np.std(v)),
        })
    else:
        out.update({"min": None, "max": None, "mean": None, "median": None, "std": None})
    return out


def _read_refresh_token() -> str | None:
    # 0) in-memory refreshed token
    cached_rt = _TOKEN_CACHE.get("refresh_token")
    if isinstance(cached_rt, str) and cached_rt.strip():
        return cached_rt.strip()

    # 1) direct env
    rt = os.getenv("CDSE_ZIPPER_REFRESH_TOKEN")
    if rt:
        return rt.strip()

    # 2) file
    p = Path(CDSE_REFRESH_TOKEN_FILE)
    if p.exists():
        data = p.read_text(encoding="utf-8").strip()
        if data:
            return data

    return None


def _read_text_secret(env_name: str, file_env_name: str) -> str | None:
    val = os.getenv(env_name)
    if val and val.strip():
        return val.strip()

    file_path = os.getenv(file_env_name)
    if file_path:
        p = Path(file_path)
        if p.exists():
            data = p.read_text(encoding="utf-8").strip()
            if data:
                return data
    return None


def _token_request(data: Dict[str, str], grant_type: str) -> Dict[str, Any]:
    resp = requests.post(
        CDSE_TOKEN_URL,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        data=data,
        timeout=30,
    )
    if resp.status_code >= 400:
        _raise_cdse_token_http_error(resp, grant_type)
    payload = resp.json()
    token = payload.get("access_token")
    if not token:
        raise RuntimeError("CDSE token response missing access_token")
    return payload


def _extract_token_payload(payload: Dict[str, Any]) -> tuple[str, int]:
    token = str(payload["access_token"])
    expires_in = int(payload.get("expires_in", 1800))
    new_rt = payload.get("refresh_token")
    if isinstance(new_rt, str) and new_rt.strip():
        _TOKEN_CACHE["refresh_token"] = new_rt.strip()
    return token, expires_in


def _mint_access_token() -> tuple[str, int]:
    # 1) explicit access token override
    at = os.getenv("CDSE_ZIPPER_ACCESS_TOKEN")
    if at:
        return at.strip(), 600

    # 2) refresh-token grant
    rt = _read_refresh_token()
    if rt:
        try:
            payload = _token_request(
                {
                    "client_id": CDSE_CLIENT_ID,
                    "grant_type": "refresh_token",
                    "refresh_token": rt,
                },
                "refresh_token",
            )
            return _extract_token_payload(payload)
        except Exception as e:
            # Automatic fallback: if refresh token became inactive/revoked,
            # continue with password grant when credentials are configured.
            user = _read_text_secret("CDSE_ZIPPER_USERNAME", "CDSE_ZIPPER_USERNAME_FILE")
            pwd = _read_text_secret("CDSE_ZIPPER_PASSWORD", "CDSE_ZIPPER_PASSWORD_FILE")
            if user and pwd:
                LOGGER.warning(
                    "CDSE refresh-token grant failed (%s). Falling back to password grant.",
                    str(e),
                )
            else:
                raise

    # 3) username/password fallback
    user = _read_text_secret("CDSE_ZIPPER_USERNAME", "CDSE_ZIPPER_USERNAME_FILE")
    pwd = _read_text_secret("CDSE_ZIPPER_PASSWORD", "CDSE_ZIPPER_PASSWORD_FILE")
    if user and pwd:
        payload = _token_request(
            {
                "client_id": CDSE_CLIENT_ID,
                "grant_type": "password",
                "username": user,
                "password": pwd,
            },
            "password",
        )
        return _extract_token_payload(payload)

    raise RuntimeError(
        "No CDSE zipper auth configured. Provide one of: "
        "CDSE_ZIPPER_ACCESS_TOKEN, CDSE_ZIPPER_REFRESH_TOKEN(/FILE), "
        "or CDSE_ZIPPER_USERNAME(/FILE)+CDSE_ZIPPER_PASSWORD(/FILE)."
    )


def _get_access_token() -> str:
    now = time.time()
    cached = _TOKEN_CACHE.get("access_token")
    exp = float(_TOKEN_CACHE.get("expires_at", 0.0))
    if cached and now < exp:
        return str(cached)

    token, expires_in = _mint_access_token()
    # refresh slightly before expiration
    _TOKEN_CACHE["access_token"] = token
    _TOKEN_CACHE["expires_at"] = now + max(60.0, float(expires_in) - 90.0)
    return token


def _auth_headers() -> Dict[str, str]:
    token = _get_access_token()
    return {"Authorization": f"Bearer {token}"}


def _stac_search(payload: Dict[str, Any]) -> Dict[str, Any]:
    # CDSE STAC search works anonymously, but keep auth support for stricter configs.
    r = requests.post(
        f"{CDSE_STAC_URL}/search",
        json=payload,
        headers=_auth_headers(),
        timeout=60,
    )
    # if token is wrong for STAC, retry without auth
    if r.status_code in {401, 403}:
        r = requests.post(f"{CDSE_STAC_URL}/search", json=payload, timeout=60)
    r.raise_for_status()
    return r.json()


def _asset_href(item: Dict[str, Any], candidates: list[str]) -> str | None:
    assets = item.get("assets", {}) or {}
    for key in candidates:
        a = assets.get(key) or {}
        alt = (a.get("alternate") or {}).get("https") or {}
        if alt.get("href"):
            return alt["href"]
        if a.get("href"):
            return a["href"]
    return None


def _asset_proj_crs(item: Dict[str, Any], candidates: list[str]):
    assets = item.get("assets", {}) or {}
    for key in candidates:
        a = assets.get(key) or {}
        code = a.get("proj:code")
        if code is None:
            continue
        try:
            # CDSE usually provides e.g. "EPSG:32633" or integer EPSG codes.
            if isinstance(code, int):
                return rasterio.crs.CRS.from_epsg(code)
            return rasterio.crs.CRS.from_string(str(code))
        except Exception:
            continue
    return None


def _asset_proj_transform(item: Dict[str, Any], candidates: list[str]):
    assets = item.get("assets", {}) or {}
    for key in candidates:
        a = assets.get(key) or {}
        tr = a.get("proj:transform")
        if not isinstance(tr, (list, tuple)) or len(tr) < 6:
            continue
        try:
            # STAC proj:transform is [a, b, c, d, e, f]
            return Affine(float(tr[0]), float(tr[1]), float(tr[2]), float(tr[3]), float(tr[4]), float(tr[5]))
        except Exception:
            continue
    return None


def _bboxes_intersect(a: Tuple[float, float, float, float], b: Tuple[float, float, float, float]) -> bool:
    aw, as_, ae, an = a
    bw, bs, be, bn = b
    return not (ae < bw or be < aw or an < bs or bn < as_)


def _item_bbox_4326(item: Dict[str, Any]) -> Tuple[float, float, float, float] | None:
    bb = item.get("bbox")
    if not isinstance(bb, (list, tuple)) or len(bb) < 4:
        return None
    try:
        return float(bb[0]), float(bb[1]), float(bb[2]), float(bb[3])
    except Exception:
        return None


def _utm_epsg_for_bbox_4326(bbox: Tuple[float, float, float, float]):
    west, south, east, north = bbox
    lon = (west + east) / 2.0
    lat = (south + north) / 2.0
    zone = int((lon + 180.0) / 6.0) + 1
    zone = max(1, min(60, zone))
    epsg = (32600 + zone) if lat >= 0 else (32700 + zone)
    return rasterio.crs.CRS.from_epsg(epsg)


def _download_to_temp(url: str, suffix: str = ".jp2") -> str:
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        with requests.get(url, headers=_auth_headers(), stream=True, timeout=300) as r:
            r.raise_for_status()
            for chunk in r.iter_content(chunk_size=1024 * 64):
                if chunk:
                    tmp.write(chunk)
        return tmp.name


def fetch_cloud_coverage_grid_cdse_stac(
    *,
    bbox: Tuple[float, float, float, float],
    start_date: str,
    end_date: str,
    cancel_checker: Callable[[], bool] | None = None,
) -> Tuple[np.ndarray, Dict[str, Any], Any, Any]:
    payload = {
        "collections": [CDSE_S2_COLLECTION],
        "bbox": [bbox[0], bbox[1], bbox[2], bbox[3]],
        "datetime": f"{start_date}T00:00:00Z/{end_date}T23:59:59Z",
        "limit": CDSE_S2_MAX_ITEMS,
        "query": {"eo:cloud_cover": {"lte": CDSE_S2_CLOUD_COVER_MAX}},
    }
    data = _stac_search(payload)
    raw_features = data.get("features", []) or []
    features = []
    for f in raw_features:
        item_bb = _item_bbox_4326(f)
        # Defensive spatial filtering: CDSE STAC can occasionally return
        # out-of-area items despite bbox search constraints.
        if item_bb and _bboxes_intersect(item_bb, bbox):
            features.append(f)
    if not features:
        raise RuntimeError(
            f"CDSE STAC returned no Sentinel-2 items intersecting request bbox "
            f"(raw={len(raw_features)} filtered={len(features)})."
        )

    features.sort(key=lambda f: (f.get("properties", {}) or {}).get("eo:cloud_cover", 999.0))

    # CDSE naming
    scl_keys = ["SCL_20m", "SCL_60m", "SCL", "scl"]

    base_clear = None
    base_transform = None
    base_crs = None
    used = 0
    forced_crs = _utm_epsg_for_bbox_4326(bbox)

    for item in features:
        if cancel_checker and cancel_checker():
            raise RuntimeError("Job cancelled by user")

        href = _asset_href(item, scl_keys)
        if not href:
            continue
        asset_crs = _asset_proj_crs(item, scl_keys)
        asset_transform = _asset_proj_transform(item, scl_keys)

        ext = ".jp2"
        if href.lower().endswith(".tif") or href.lower().endswith(".tiff"):
            ext = ".tif"

        path = _download_to_temp(href, suffix=ext)
        try:
            with rasterio.open(path) as src:
                # CDSE JP2 reader can expose wrong CRS in some environments;
                # prioritize STAC proj:code, then deterministic UTM-from-bbox.
                src_crs = asset_crs or forced_crs
                src_transform = asset_transform or src.transform
                LOGGER.info(
                    "CDSE STAC SCL georef href=%s asset_crs=%s src_crs=%s chosen_crs=%s",
                    href,
                    str(asset_crs) if asset_crs is not None else "None",
                    str(src.crs) if src.crs is not None else "None",
                    str(src_crs),
                )
                # Final guard: keep only assets whose *actual* raster footprint
                # intersects the requested bbox in EPSG:4326.
                try:
                    left, bottom, right, top = src.bounds
                    if src_crs:
                        rb = transform_bounds(src_crs, "EPSG:4326", left, bottom, right, top, densify_pts=21)
                        raster_bbox_4326 = (float(rb[0]), float(rb[1]), float(rb[2]), float(rb[3]))
                        if not _bboxes_intersect(raster_bbox_4326, bbox):
                            LOGGER.info(
                                "Skipping non-intersecting SCL asset href=%s raster_bbox_4326=%s request_bbox=%s",
                                href,
                                raster_bbox_4326,
                                bbox,
                            )
                            continue
                except Exception as e:
                    LOGGER.warning("Could not validate SCL raster footprint for href=%s err=%s", href, e)
                scl = src.read(1).astype(np.float32)
                nodata = src.nodata
                if nodata is not None:
                    scl[scl == nodata] = np.nan

                clear = np.where(np.isin(scl, [4, 5, 6, 7]), 1.0, 0.0).astype(np.float32)
                clear[np.isnan(scl)] = np.nan

                if base_clear is None:
                    base_clear = clear
                    base_transform = src_transform
                    base_crs = src_crs
                else:
                    reproj = np.full(base_clear.shape, np.nan, dtype=np.float32)
                    reproject(
                        source=clear,
                        destination=reproj,
                        src_transform=src_transform,
                        src_crs=src_crs,
                        dst_transform=base_transform,
                        dst_crs=base_crs,
                        resampling=Resampling.nearest,
                    )
                    base_clear = np.nanmean(np.stack([base_clear, reproj], axis=0), axis=0)

                used += 1
                if used >= CDSE_S2_MAX_ITEMS:
                    break
        finally:
            try:
                os.unlink(path)
            except Exception:
                pass

    if base_clear is None:
        raise RuntimeError("No usable SCL assets found in CDSE STAC items")

    clear_pct = np.clip(base_clear * 100.0, 0.0, 100.0).astype(np.float32)
    return clear_pct, _quality(clear_pct, "Clear Sky Percentage (CDSE STAC S2)"), base_transform, base_crs
