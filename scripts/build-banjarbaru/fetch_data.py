"""Fetch and cache open geospatial data and CC0 Poly Haven textures for Banjarbaru."""

from __future__ import annotations

import json
import math
import struct
import subprocess
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent
REPO_ROOT = ROOT.parent.parent
CACHE = ROOT / ".cache"
ESRI_DIR = CACHE / "esri_tiles"
POLYHAVEN_DIR = CACHE / "polyhaven"

# ~1.4 km x 1.4 km centered on Tugu Nol Km -> Lapangan Murjani -> Balai Kota
BBOX = (-3.4485, 114.8245, -3.4355, 114.8375)  # south, west, north, east
HEADERS = {"User-Agent": "Jalantara-Banjarbaru-Builder/1.0"}


def fetch_osm() -> Path:
    out = CACHE / "osm_banjarbaru.json"
    if out.exists() and out.stat().st_size > 10000:
        print(f"[osm] cached: {out.name} ({out.stat().st_size // 1024} KB)")
        return out

    s, w, n, e = BBOX
    query = f"""
    [out:json][timeout:60];
    (
      way["building"]({s},{w},{n},{e});
      way["highway"]({s},{w},{n},{e});
      way["leisure"]({s},{w},{n},{e});
      way["landuse"]({s},{w},{n},{e});
      way["natural"]({s},{w},{n},{e});
      way["barrier"]({s},{w},{n},{e});
      way["amenity"]({s},{w},{n},{e});
      node["natural"="tree"]({s},{w},{n},{e});
      node["amenity"]({s},{w},{n},{e});
      node["office"]({s},{w},{n},{e});
      relation["building"]({s},{w},{n},{e});
      relation["leisure"]({s},{w},{n},{e});
    );
    out body;
    >;
    out skel qt;
    """
    print("[osm] querying Overpass API...")
    resp = requests.post(
        "https://overpass-api.de/api/interpreter",
        data={"data": query},
        headers=HEADERS,
        timeout=90,
    )
    resp.raise_for_status()
    data = resp.json()
    elements = data.get("elements", [])
    if len(elements) < 500:
        raise RuntimeError(f"Unexpectedly small OSM response: {len(elements)} elements")
    out.write_text(json.dumps(data), encoding="utf-8")
    print(f"[osm] saved {len(elements)} elements -> {out}")
    return out


def fetch_dem() -> Path:
    out = CACHE / "dem_grid.json"
    if out.exists() and out.stat().st_size > 500:
        print(f"[dem] cached: {out.name}")
        return out

    s, w, n, e = BBOX
    rows, cols = 16, 16
    lats = [s + (n - s) * i / (rows - 1) for i in range(rows)]
    lons = [w + (e - w) * j / (cols - 1) for j in range(cols)]
    points = [(lat, lon) for lat in lats for lon in lons]

    elevations: list[float] = []
    batch_size = 90
    print(f"[dem] querying Open-Meteo Copernicus DEM ({rows}x{cols}={len(points)} pts)...")
    for idx in range(0, len(points), batch_size):
        batch = points[idx : idx + batch_size]
        lat_s = ",".join(f"{p[0]:.6f}" for p in batch)
        lon_s = ",".join(f"{p[1]:.6f}" for p in batch)
        resp = requests.get(
            f"https://api.open-meteo.com/v1/elevation?latitude={lat_s}&longitude={lon_s}",
            headers=HEADERS,
            timeout=30,
        )
        resp.raise_for_status()
        vals = resp.json().get("elevation", [])
        if len(vals) != len(batch):
            raise RuntimeError(f"DEM batch mismatch: expected {len(batch)}, got {len(vals)}")
        elevations.extend(float(v) for v in vals)
        time.sleep(0.25)

    payload = {
        "bbox": list(BBOX),
        "rows": rows,
        "cols": cols,
        "lats": lats,
        "lons": lons,
        "elevations": elevations,
    }
    out.write_text(json.dumps(payload), encoding="utf-8")
    print(
        f"[dem] saved min={min(elevations):.1f}m max={max(elevations):.1f}m -> {out}"
    )
    return out


def latlon_to_tile(lat: float, lon: float, z: int) -> tuple[int, int]:
    n = 2**z
    tx = int((lon + 180.0) / 360.0 * n)
    lat_rad = math.radians(lat)
    ty = int((1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi) / 2.0 * n)
    return tx, ty


def fetch_esri_tiles() -> list[Path]:
    ESRI_DIR.mkdir(parents=True, exist_ok=True)
    s, w, n, e = BBOX
    z = 17
    x0, y0 = latlon_to_tile(n, w, z)
    x1, y1 = latlon_to_tile(s, e, z)
    # Pad by 1 tile around edges for clean sampling
    tx_range = range(x0, x1 + 1)
    ty_range = range(y0, y1 + 1)
    saved: list[Path] = []
    meta = {"zoom": z, "tiles": []}

    for ty in ty_range:
        for tx in tx_range:
            dest = ESRI_DIR / f"z{z}_{tx}_{ty}.jpg"
            meta["tiles"].append({"x": tx, "y": ty, "file": dest.name})
            if dest.exists() and dest.stat().st_size > 1000:
                saved.append(dest)
                continue
            url = f"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{ty}/{tx}"
            resp = requests.get(url, headers=HEADERS, timeout=30)
            resp.raise_for_status()
            dest.write_bytes(resp.content)
            saved.append(dest)
            time.sleep(0.1)

    (ESRI_DIR / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"[esri] ready {len(saved)} calibration tiles (z={z}) -> {ESRI_DIR}")
    return saved


def extract_polyhaven_from_git_glb() -> list[Path]:
    POLYHAVEN_DIR.mkdir(parents=True, exist_ok=True)
    expected = [
        "grass-diff",
        "asphalt-nor_gl",
        "asphalt-diff",
        "paving-nor_gl",
        "paving-diff",
        "plaster-nor_gl",
        "plaster-diff",
        "tiles-nor_gl",
        "tiles-diff",
        "copper-diff",
        "bark-nor_gl",
        "bark-diff",
        "canopy",
    ]
    if all((POLYHAVEN_DIR / f"{name}.webp").exists() for name in expected):
        print(f"[polyhaven] cached {len(expected)} textures")
        return [POLYHAVEN_DIR / f"{name}.webp" for name in expected]

    # Always read from git HEAD so reruns stay reproducible even after replacing public/art/banjarbaru.glb
    glb_bytes = subprocess.check_output(
        ["git", "show", "HEAD:public/art/banjarbaru.glb"],
        cwd=REPO_ROOT,
    )
    magic, version, total_len = struct.unpack_from("<III", glb_bytes, 0)
    if magic != 0x46546C67:
        raise RuntimeError("Invalid GLB magic header")

    json_len, json_type = struct.unpack_from("<II", glb_bytes, 12)
    gltf = json.loads(glb_bytes[20 : 20 + json_len].decode("utf-8"))
    bin_offset = 20 + json_len
    bin_len, bin_type = struct.unpack_from("<II", glb_bytes, bin_offset)
    bin_data = glb_bytes[bin_offset + 8 : bin_offset + 8 + bin_len]

    saved: list[Path] = []
    for img in gltf.get("images", []):
        name = img.get("name", f"img_{len(saved)}")
        bv_idx = img.get("bufferView")
        if bv_idx is None:
            continue
        bv = gltf["bufferViews"][bv_idx]
        start = bv.get("byteOffset", 0)
        end = start + bv["byteLength"]
        mime = img.get("mimeType", "image/webp")
        ext = "webp" if "webp" in mime else "png" if "png" in mime else "jpg"
        dest = POLYHAVEN_DIR / f"{name}.{ext}"
        dest.write_bytes(bin_data[start:end])
        saved.append(dest)

    print(f"[polyhaven] extracted {len(saved)} CC0 textures -> {POLYHAVEN_DIR}")
    return saved


def main() -> int:
    CACHE.mkdir(parents=True, exist_ok=True)
    fetch_osm()
    fetch_dem()
    fetch_esri_tiles()
    extract_polyhaven_from_git_glb()
    print("[done] all Banjarbaru pipeline inputs ready.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
