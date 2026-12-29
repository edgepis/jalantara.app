"""Core geospatial, terrain, Esri roof-calibration, and trimesh geometry helpers."""

from __future__ import annotations

import json
import math
from pathlib import Path

import mapbox_earcut as earcut
import numpy as np
import trimesh
from PIL import Image
from scipy.interpolate import RegularGridInterpolator
from shapely.geometry import LineString, Polygon

# Exact origin shared with src/components/three/route.ts
LAT0 = -3.44285
LON0 = 114.83070
M_PER_LAT = 110574.0
M_PER_LON = 111320.0 * math.cos(math.radians(LAT0))


def to_local(lat: float, lon: float) -> tuple[float, float]:
    """Convert WGS84 lat/lon to Three.js local metres (+X east, -Z north)."""
    x = (lon - LON0) * M_PER_LON
    z = -(lat - LAT0) * M_PER_LAT
    return x, z


def to_latlon(x: float, z: float) -> tuple[float, float]:
    """Inverse of to_local."""
    lat = LAT0 - z / M_PER_LAT
    lon = LON0 + x / M_PER_LON
    return lat, lon


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


class TerrainSampler:
    """Bilinear DEM elevation anchored to Y=0 across the civic corridor."""

    def __init__(self, dem_path: Path):
        data = json.loads(dem_path.read_text(encoding="utf-8"))
        lats = np.array(data["lats"], dtype=np.float64)
        lons = np.array(data["lons"], dtype=np.float64)
        grid = np.array(data["elevations"], dtype=np.float64).reshape(
            data["rows"], data["cols"]
        )
        self._interp = RegularGridInterpolator(
            (lats, lons), grid, bounds_error=False, fill_value=None
        )
        # Anchor datum to Tugu / Murjani corridor mean elevation (~28.5m)
        self.base_elev = float(self._interp((LAT0, LON0)))

    def height(self, x: float, z: float) -> float:
        # Keep the primary civic corridor flat at Y=0 so planar reflections, curbs,
        # and camera route.ts heights remain exact; blend smoothly into real DEM relief outside.
        dx = max(0.0, -45.0 - x, x - 90.0)
        dz = max(0.0, -495.0 - z, z - 40.0)
        dist = math.hypot(dx, dz)
        blend = _smoothstep(0.0, 55.0, dist)
        if blend <= 0.0:
            return 0.0
        lat, lon = to_latlon(x, z)
        raw = float(self._interp((lat, lon)))
        # Keep gentle realistic undulations clamped cleanly
        rel = max(-6.0, min(14.0, raw - self.base_elev))
        return rel * blend


class EsriSampler:
    """Samples cached Esri World Imagery z17 tiles strictly for roof color & canopy density."""

    def __init__(self, esri_dir: Path):
        meta = json.loads((esri_dir / "meta.json").read_text(encoding="utf-8"))
        self.zoom: int = meta["zoom"]
        self.tiles: dict[tuple[int, int], np.ndarray] = {}
        for t in meta["tiles"]:
            img = Image.open(esri_dir / t["file"]).convert("RGB")
            self.tiles[(int(t["x"]), int(t["y"]))] = np.asarray(img, dtype=np.uint8)

    def sample_rgb(self, x: float, z: float) -> tuple[int, int, int] | None:
        lat, lon = to_latlon(x, z)
        n = 2**self.zoom
        fx = (lon + 180.0) / 360.0 * n
        lat_rad = math.radians(lat)
        fy = (1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi) / 2.0 * n
        tx, ty = int(fx), int(fy)
        tile = self.tiles.get((tx, ty))
        if tile is None:
            return None
        px = min(255, max(0, int((fx - tx) * 256)))
        py = min(255, max(0, int((fy - ty) * 256)))
        r, g, b = tile[py, px]
        return int(r), int(g), int(b)

    def sample_roof_material(
        self, poly: Polygon
    ) -> tuple[str, tuple[int, int, int]]:
        """Return ('metal_roof' | 'tiles', rgb) calibrated from the building footprint."""
        minx, minz, maxx, maxz = poly.bounds
        samples: list[tuple[int, int, int]] = []
        # 5x5 interior grid sample
        for ix in range(5):
            for iz in range(5):
                px = minx + (maxx - minx) * (ix + 0.5) / 5.0
                pz = minz + (maxz - minz) * (iz + 0.5) / 5.0
                rgb = self.sample_rgb(px, pz)
                if rgb is None:
                    continue
                r, g, b = rgb
                # Skip very dark shadow pixels and strongly green canopy pixels
                lum = 0.299 * r + 0.587 * g + 0.114 * b
                if lum < 45:
                    continue
                if g > r * 1.15 and g > b * 1.15:
                    continue
                samples.append(rgb)

        if not samples:
            return "tiles", (196, 102, 74)

        arr = np.array(samples, dtype=np.float32)
        mr, mg, mb = np.median(arr, axis=0)
        # Classify real roof material from Esri hue/saturation
        max_c = max(mr, mg, mb)
        min_c = min(mr, mg, mb)
        sat = (max_c - min_c) / max(1.0, max_c)

        # Warm terracotta/orange/brick red -> clay tiles
        if mr > mg * 1.18 and mr > mb * 1.25 and mr > 105:
            return "tiles", (int(min(220, mr * 1.05)), int(min(155, mg * 1.02)), int(min(130, mb)))
        # Strong blue corrugated spandek roof
        if mb > mr * 1.18 and mb > 85:
            return "metal_roof", (int(mr * 0.92), int(mg * 0.96), int(min(200, mb * 1.08)))
        # Dark oxidized brown-red / charcoal metal roof
        if max_c < 115:
            return "metal_roof", (int(max(68, mr)), int(max(58, mg)), int(max(56, mb)))
        # Low-saturation silver / off-white / light grey zinc roof
        if sat < 0.2:
            v = int(max(152, min(228, (mr + mg + mb) / 3.0)))
            return "metal_roof", (v, v + 2 if v < 253 else v, min(238, v + 6))
        # Yellow-tan / cream / brownish metal roofs
        return "metal_roof", (int(min(225, mr)), int(min(205, mg)), int(min(175, mb)))

    def is_canopy(self, x: float, z: float) -> bool:
        rgb = self.sample_rgb(x, z)
        if rgb is None:
            return False
        r, g, b = rgb
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        # Tropical dark-to-mid green tree canopy signature
        return g > r * 1.08 and g > b * 1.18 and 32 < lum < 138


def _triangulate_polygon(coords_2d: list[tuple[float, float]]) -> tuple[np.ndarray, np.ndarray] | None:
    if len(coords_2d) < 3:
        return None
    pts = np.array(coords_2d, dtype=np.float64)
    if np.allclose(pts[0], pts[-1]):
        pts = pts[:-1]
    if len(pts) < 3:
        return None
    rings = np.array([len(pts)], dtype=np.uint32)
    try:
        idx = earcut.triangulate_float64(pts, rings)
    except Exception:
        return None
    if len(idx) < 3:
        return None
    return pts, idx.reshape(-1, 3)


def make_material(
    name: str,
    base_color: tuple[int, int, int, int] = (255, 255, 255, 255),
    base_tex: Image.Image | None = None,
    normal_tex: Image.Image | None = None,
    roughness: float = 0.85,
    metallic: float = 0.0,
    normal_scale: float = 1.0,
    alpha_mode: str = "OPAQUE",
    alpha_cutoff: float = 0.45,
    double_sided: bool = False,
) -> trimesh.visual.material.PBRMaterial:
    mat = trimesh.visual.material.PBRMaterial(
        name=name,
        baseColorFactor=list(base_color),
        baseColorTexture=base_tex,
        normalTexture=normal_tex,
        metallicFactor=float(metallic),
        roughnessFactor=float(roughness),
        alphaMode=alpha_mode,
        alphaCutoff=float(alpha_cutoff) if alpha_mode == "MASK" else None,
        doubleSided=double_sided,
    )
    if normal_tex is not None and hasattr(mat, "normalScale"):
        mat.normalScale = float(normal_scale)
    return mat


class MeshBucket:
    """Accumulates triangles sharing a single material with crisp normals, UVs, and RGBA vertex colors."""

    def __init__(self, name: str, material: trimesh.visual.material.PBRMaterial):
        self.name = name
        self.material = material
        self._pos: list[list[float]] = []
        self._uv: list[list[float]] = []
        self._col: list[list[int]] = []
        self._norm: list[list[float]] = []

    def is_empty(self) -> bool:
        return len(self._pos) == 0

    def add_tri(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        p2: tuple[float, float, float],
        uv0: tuple[float, float] = (0.0, 0.0),
        uv1: tuple[float, float] = (1.0, 0.0),
        uv2: tuple[float, float] = (0.5, 1.0),
        color: tuple[int, int, int] = (255, 255, 255),
        normal: tuple[float, float, float] | None = None,
        alpha: int = 255,
    ) -> None:
        if normal is None:
            e1 = (p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])
            e2 = (p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2])
            nx = e1[1] * e2[2] - e1[2] * e2[1]
            ny = e1[2] * e2[0] - e1[0] * e2[2]
            nz = e1[0] * e2[1] - e1[1] * e2[0]
            ln = math.sqrt(nx * nx + ny * ny + nz * nz)
            if ln < 1e-8:
                return
            normal = (nx / ln, ny / ln, nz / ln)
        c = [int(color[0]), int(color[1]), int(color[2]), int(alpha)]
        self._pos.extend([list(p0), list(p1), list(p2)])
        self._uv.extend([list(uv0), list(uv1), list(uv2)])
        self._col.extend([c, c, c])
        self._norm.extend([list(normal), list(normal), list(normal)])

    def add_quad(
        self,
        p0: tuple[float, float, float],
        p1: tuple[float, float, float],
        p2: tuple[float, float, float],
        p3: tuple[float, float, float],
        uv0: tuple[float, float] = (0.0, 0.0),
        uv1: tuple[float, float] = (1.0, 0.0),
        uv2: tuple[float, float] = (1.0, 1.0),
        uv3: tuple[float, float] = (0.0, 1.0),
        color: tuple[int, int, int] = (255, 255, 255),
        normal: tuple[float, float, float] | None = None,
    ) -> None:
        self.add_tri(p0, p1, p2, uv0, uv1, uv2, color, normal)
        self.add_tri(p0, p2, p3, uv0, uv2, uv3, color, normal)

    def add_box(
        self,
        cx: float,
        cy: float,
        cz: float,
        sx: float,
        sy: float,
        sz: float,
        color: tuple[int, int, int] = (255, 255, 255),
        rot_y: float = 0.0,
        uv_scale: float = 0.25,
    ) -> None:
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        cos_y, sin_y = math.cos(rot_y), math.sin(rot_y)

        def xf(lx: float, ly: float, lz: float) -> tuple[float, float, float]:
            return (
                cx + lx * cos_y + lz * sin_y,
                cy + ly,
                cz - lx * sin_y + lz * cos_y,
            )

        def nf(nx: float, ny: float, nz: float) -> tuple[float, float, float]:
            return (nx * cos_y + nz * sin_y, ny, -nx * sin_y + nz * cos_y)

        # +Z front, -Z back, +X right, -X left, +Y top, -Y bottom
        faces = [
            ((-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz), (0, 0, 1), sx, sy),
            ((hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz), (0, 0, -1), sx, sy),
            ((hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz), (1, 0, 0), sz, sy),
            ((-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz), (-1, 0, 0), sz, sy),
            ((-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz), (0, 1, 0), sx, sz),
            ((-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz), (0, -1, 0), sx, sz),
        ]
        for a, b, c, d, n, uw, vh in faces:
            self.add_quad(
                xf(*a),
                xf(*b),
                xf(*c),
                xf(*d),
                (0.0, 0.0),
                (uw * uv_scale, 0.0),
                (uw * uv_scale, vh * uv_scale),
                (0.0, vh * uv_scale),
                color,
                nf(*n),
            )

    def add_cylinder(
        self,
        cx: float,
        y0: float,
        y1: float,
        cz: float,
        r_bottom: float,
        r_top: float,
        segs: int = 12,
        color: tuple[int, int, int] = (255, 255, 255),
        cap_top: bool = True,
    ) -> None:
        for i in range(segs):
            a0 = (i / segs) * 2.0 * math.pi
            a1 = ((i + 1) / segs) * 2.0 * math.pi
            c0, s0 = math.cos(a0), math.sin(a0)
            c1, s1 = math.cos(a1), math.sin(a1)
            p0 = (cx + c0 * r_bottom, y0, cz + s0 * r_bottom)
            p1 = (cx + c1 * r_bottom, y0, cz + s1 * r_bottom)
            p2 = (cx + c1 * r_top, y1, cz + s1 * r_top)
            p3 = (cx + c0 * r_top, y1, cz + s0 * r_top)
            nx = (c0 + c1) * 0.5
            nz = (s0 + s1) * 0.5
            ln = math.hypot(nx, nz) or 1.0
            self.add_quad(
                p0, p1, p2, p3,
                (i / segs, 0.0), ((i + 1) / segs, 0.0),
                ((i + 1) / segs, 1.0), (i / segs, 1.0),
                color, (nx / ln, 0.0, nz / ln),
            )
            if cap_top and r_top > 0.001:
                self.add_tri(
                    (cx, y1, cz), p3, p2,
                    (0.5, 0.5), (c0 * 0.5 + 0.5, s0 * 0.5 + 0.5), (c1 * 0.5 + 0.5, s1 * 0.5 + 0.5),
                    color, (0.0, 1.0, 0.0),
                )

    def add_sphere(
        self,
        cx: float,
        cy: float,
        cz: float,
        radius: float,
        segs: int = 12,
        rings: int = 8,
        color: tuple[int, int, int] = (255, 255, 255),
    ) -> None:
        for ri in range(rings):
            t0 = (ri / rings) * math.pi
            t1 = ((ri + 1) / rings) * math.pi
            y0, r0 = math.cos(t0) * radius, math.sin(t0) * radius
            y1, r1 = math.cos(t1) * radius, math.sin(t1) * radius
            for si in range(segs):
                p0a = (si / segs) * 2.0 * math.pi
                p1a = ((si + 1) / segs) * 2.0 * math.pi
                a = (cx + math.cos(p0a) * r0, cy + y0, cz + math.sin(p0a) * r0)
                b = (cx + math.cos(p1a) * r0, cy + y0, cz + math.sin(p1a) * r0)
                c = (cx + math.cos(p1a) * r1, cy + y1, cz + math.sin(p1a) * r1)
                d = (cx + math.cos(p0a) * r1, cy + y1, cz + math.sin(p0a) * r1)
                self.add_quad(
                    a, d, c, b,
                    (si / segs, ri / rings), (si / segs, (ri + 1) / rings),
                    ((si + 1) / segs, (ri + 1) / rings), ((si + 1) / segs, ri / rings),
                    color,
                )

    def add_flat_polygon(
        self,
        coords_xz: list[tuple[float, float]],
        y: float,
        color: tuple[int, int, int] = (255, 255, 255),
        uv_scale: float = 0.08,
        height_fn=None,
    ) -> None:
        tri = _triangulate_polygon(coords_xz)
        if tri is None:
            return
        pts, faces = tri
        for i0, i1, i2 in faces:
            x0, z0 = float(pts[i0, 0]), float(pts[i0, 1])
            x1, z1 = float(pts[i1, 0]), float(pts[i1, 1])
            x2, z2 = float(pts[i2, 0]), float(pts[i2, 1])
            # Ensure upward (+Y) winding
            cross_y = (z1 - z0) * (x2 - x0) - (x1 - x0) * (z2 - z0)
            if cross_y < 0:
                x1, z1, x2, z2 = x2, z2, x1, z1
            y0 = height_fn(x0, z0) + y if height_fn else y
            y1 = height_fn(x1, z1) + y if height_fn else y
            y2 = height_fn(x2, z2) + y if height_fn else y
            self.add_tri(
                (x0, y0, z0), (x1, y1, z1), (x2, y2, z2),
                (x0 * uv_scale, z0 * uv_scale),
                (x1 * uv_scale, z1 * uv_scale),
                (x2 * uv_scale, z2 * uv_scale),
                color, (0.0, 1.0, 0.0),
            )

    def add_extruded_walls(
        self,
        coords_xz: list[tuple[float, float]],
        y_base: float,
        y_top: float,
        color: tuple[int, int, int] = (255, 255, 255),
        uv_u_scale: float = 0.14,
        uv_v_scale: float = 0.14,
        fit_v: bool = False,
    ) -> None:
        pts = list(coords_xz)
        if len(pts) < 3:
            return
        if pts[0] == pts[-1]:
            pts = pts[:-1]
        # Ensure CCW order in (x, z) so outward normals face away from polygon center
        area = sum(
            pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1]
            for i in range(len(pts))
        )
        if area > 0:
            pts.reverse()
        h = y_top - y_base
        v_top = 1.0 if fit_v else h * uv_v_scale
        u_acc = 0.0
        for i in range(len(pts)):
            x0, z0 = pts[i]
            x1, z1 = pts[(i + 1) % len(pts)]
            seg_len = math.hypot(x1 - x0, z1 - z0)
            if seg_len < 0.05:
                continue
            u0 = u_acc * uv_u_scale
            u_acc += seg_len
            u1 = u_acc * uv_u_scale
            nx, nz = -(z1 - z0) / seg_len, (x1 - x0) / seg_len
            self.add_quad(
                (x0, y_base, z0), (x1, y_base, z1),
                (x1, y_top, z1), (x0, y_top, z0),
                (u0, 0.0), (u1, 0.0), (u1, v_top), (u0, v_top),
                color, (nx, 0.0, nz),
            )

    def add_hipped_roof(
        self,
        poly: Polygon,
        y_eave: float,
        pitch_deg: float = 26.0,
        overhang: float = 0.45,
        color: tuple[int, int, int] = (255, 255, 255),
        uv_scale: float = 0.22,
    ) -> None:
        """Build an oriented hipped (limasan) roof with eave overhang from a polygon footprint."""
        if not poly.is_valid:
            poly = poly.buffer(0)
        if isinstance(poly, Polygon):
            target = poly
        else:
            return
        mrr = target.minimum_rotated_rectangle
        mrr_coords = list(mrr.exterior.coords)[:-1]
        if len(mrr_coords) != 4:
            self.add_flat_polygon(list(target.exterior.coords), y_eave, color, uv_scale)
            return

        p = [np.array(c, dtype=np.float64) for c in mrr_coords]
        e0 = p[1] - p[0]
        e1 = p[2] - p[1]
        l0 = float(np.linalg.norm(e0))
        l1 = float(np.linalg.norm(e1))
        if l0 < 1.0 or l1 < 1.0:
            return

        if l0 >= l1:
            ux, uz = e0 / l0
            vx, vz = e1 / l1
            length, width = l0, l1
        else:
            ux, uz = e1 / l1
            vx, vz = -e0 / l0
            length, width = l1, l0

        # Ensure upright winding (u x v gives +Y normal orientation)
        if ux * vz - uz * vx < 0:
            vx, vz = -vx, -vz

        center = np.mean(np.array(mrr_coords), axis=0)
        hl = length * 0.5 + overhang
        hw = width * 0.5 + overhang
        ridge_half = max(0.25, hl - hw)
        roof_h = min(7.5, max(1.0, hw * math.tan(math.radians(pitch_deg))))

        def wpt(lu: float, lv: float, ly: float) -> tuple[float, float, float]:
            return (
                float(center[0] + lu * ux + lv * vx),
                float(y_eave + ly),
                float(center[1] + lu * uz + lv * vz),
            )

        c0 = wpt(-hl, -hw, 0.0)
        c1 = wpt(hl, -hw, 0.0)
        c2 = wpt(hl, hw, 0.0)
        c3 = wpt(-hl, hw, 0.0)
        r0 = wpt(-ridge_half, 0.0, roof_h)
        r1 = wpt(ridge_half, 0.0, roof_h)

        # Four sloped faces oriented outward/upward
        self.add_quad(
            c0, r0, r1, c1,
            (0.0, 0.0), (0.0, hw * uv_scale),
            (length * uv_scale, hw * uv_scale), (length * uv_scale, 0.0),
            color,
        )
        self.add_quad(
            c2, r1, r0, c3,
            (0.0, 0.0), (0.0, hw * uv_scale),
            (length * uv_scale, hw * uv_scale), (length * uv_scale, 0.0),
            color,
        )
        self.add_tri(
            c1, r1, c2,
            (0.0, 0.0), (hw * uv_scale, hw * uv_scale), (width * uv_scale, 0.0),
            color,
        )
        self.add_tri(
            c3, r0, c0,
            (0.0, 0.0), (hw * uv_scale, hw * uv_scale), (width * uv_scale, 0.0),
            color,
        )

    def add_road_ribbon(
        self,
        coords_xz: list[tuple[float, float]],
        width: float,
        y: float,
        color: tuple[int, int, int] = (255, 255, 255),
        uv_u_scale: float = 0.25,
        uv_v_scale: float = 0.14,
        height_fn=None,
    ) -> None:
        if len(coords_xz) < 2:
            return
        line = LineString(coords_xz)
        half = width * 0.5
        length = line.length
        if length < 0.2:
            return
        # Sample along centerline for smooth terrain-following ribbons
        step = 6.0 if height_fn else 12.0
        n_steps = max(2, int(math.ceil(length / step)) + 1)
        left_pts: list[tuple[float, float]] = []
        right_pts: list[tuple[float, float]] = []
        dists: list[float] = []
        for i in range(n_steps):
            d = min(length, i * length / (n_steps - 1))
            dists.append(d)
            p = line.interpolate(d)
            pa = line.interpolate(max(0.0, d - 0.5))
            pb = line.interpolate(min(length, d + 0.5))
            tx = pb.x - pa.x
            tz = pb.y - pa.y
            tl = math.hypot(tx, tz) or 1.0
            nx, nz = -tz / tl, tx / tl
            left_pts.append((p.x + nx * half, p.y + nz * half))
            right_pts.append((p.x - nx * half, p.y - nz * half))

        for i in range(n_steps - 1):
            lx0, lz0 = left_pts[i]
            rx0, rz0 = right_pts[i]
            lx1, lz1 = left_pts[i + 1]
            rx1, rz1 = right_pts[i + 1]
            v0, v1 = dists[i] * uv_v_scale, dists[i + 1] * uv_v_scale
            ly0 = height_fn(lx0, lz0) + y if height_fn else y
            ry0 = height_fn(rx0, rz0) + y if height_fn else y
            ly1 = height_fn(lx1, lz1) + y if height_fn else y
            ry1 = height_fn(rx1, rz1) + y if height_fn else y
            self.add_quad(
                (rx0, ry0, rz0), (lx0, ly0, lz0),
                (lx1, ly1, lz1), (rx1, ry1, rz1),
                (0.0, v0), (width * uv_u_scale, v0),
                (width * uv_u_scale, v1), (0.0, v1),
                color, (0.0, 1.0, 0.0),
            )

    def to_trimesh(self) -> trimesh.Trimesh:
        pos = np.array(self._pos, dtype=np.float32)
        uv = np.array(self._uv, dtype=np.float32)
        col = np.array(self._col, dtype=np.uint8)
        norm = np.array(self._norm, dtype=np.float32)
        faces = np.arange(len(pos), dtype=np.int64).reshape(-1, 3)
        mesh = trimesh.Trimesh(
            vertices=pos,
            faces=faces,
            vertex_normals=norm,
            process=False,
        )
        mesh.visual = trimesh.visual.TextureVisuals(
            uv=uv,
            material=self.material,
        )
        # Preserve per-vertex RGBA colors cleanly in glTF COLOR_0 (trimesh reads mesh.visual.vertex_attributes)
        mesh.visual.vertex_attributes["color"] = col
        return mesh


class SceneAssembler:
    def __init__(self):
        self.buckets: dict[str, MeshBucket] = {}

    def bucket(self, node_name: str, material: trimesh.visual.material.PBRMaterial) -> MeshBucket:
        if node_name not in self.buckets:
            self.buckets[node_name] = MeshBucket(node_name, material)
        return self.buckets[node_name]

    def export_glb(self, out_path: Path) -> None:
        scene = trimesh.Scene()
        non_empty = 0
        for name, bkt in self.buckets.items():
            if bkt.is_empty():
                continue
            tm = bkt.to_trimesh()
            scene.add_geometry(tm, node_name=name, geom_name=name)
            non_empty += 1
        out_path.parent.mkdir(parents=True, exist_ok=True)
        glb_data = scene.export(file_type="glb")
        out_path.write_bytes(glb_data)
        print(f"[export] {non_empty} nodes -> {out_path} ({len(glb_data) / 1024 / 1024:.2f} MB raw)")
