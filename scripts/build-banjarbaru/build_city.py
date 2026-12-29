"""Full reproducible Banjarbaru 3D city builder -> raw GLB."""

from __future__ import annotations

import json
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree

from geometry_utils import (
    EsriSampler,
    SceneAssembler,
    TerrainSampler,
    make_material,
    to_local,
)
from landmarks import (
    CORRIDOR_CENTERLINE,
    build_balai_kota,
    build_corridor_road_and_damage,
    build_enriched_parks,
    build_lapangan_murjani,
    build_named_corridor_buildings,
    build_taman_idaman_and_minggu_raya,
    build_tugu_nol_km,
)

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / ".cache"
PH_DIR = CACHE / "polyhaven"
GEN_DIR = CACHE / "generated_textures"
ESRI_DIR = CACHE / "esri_tiles"

# Hero landmark way IDs built parametrically in landmarks.py (skip generic extrusion)
SKIP_BUILDING_IDS = {
    561948299,  # Balai Kota Banjarbaru
    547365852,  # Minggu Raya (custom awning/facade handling below)
    1376687123,  # Halte Km. Nol
    561948399,  # Musholla Al-Hidayah (custom dome)
}

HIGHWAY_WIDTHS = {
    "trunk": 11.5,
    "primary": 10.0,
    "secondary": 9.2,
    "tertiary": 7.6,
    "unclassified": 6.4,
    "residential": 5.8,
    "service": 4.2,
    "pedestrian": 3.4,
    "footway": 2.2,
}

# Warm Indonesian plaster/wall palette (subtle realistic variation)
WALL_PALETTE = [
    (234, 230, 220),
    (226, 222, 210),
    (240, 236, 228),
    (218, 214, 204),
    (232, 224, 210),
    (220, 226, 222),
]


def load_tex(directory: Path, name: str, fallback_ext: str = "png") -> Image.Image:
    for ext in ("png", "webp", "jpg"):
        p = directory / f"{name}.{ext}"
        if p.exists():
            img = Image.open(p)
            return img.convert("RGBA" if name in {"canopy", "bangkal_leaf", "murjani_fence", "balai_sign_top", "balai_emblem", "tugu_sign_welcome"} else "RGB")
    raise FileNotFoundError(f"Missing texture {name} in {directory}")


def build_materials() -> dict:
    return {
        "grass": make_material("grass", base_tex=load_tex(PH_DIR, "grass-diff"), roughness=0.92),
        "asphalt": make_material(
            "asphalt",
            base_tex=load_tex(PH_DIR, "asphalt-diff"),
            normal_tex=load_tex(PH_DIR, "asphalt-nor_gl"),
            roughness=0.88,
            normal_scale=0.55,
        ),
        "murjani_plaza": make_material(
            "murjani_asphalt",
            base_tex=load_tex(GEN_DIR, "murjani_plaza"),
            normal_tex=load_tex(PH_DIR, "asphalt-nor_gl"),
            roughness=0.86,
            normal_scale=0.45,
        ),
        "murjani_pitch": make_material(
            "grass",
            base_tex=load_tex(GEN_DIR, "murjani_pitch"),
            roughness=0.92,
        ),
        "paving": make_material(
            "paving",
            base_tex=load_tex(PH_DIR, "paving-diff"),
            normal_tex=load_tex(PH_DIR, "paving-nor_gl"),
            roughness=0.86,
            normal_scale=0.52,
        ),
        "plaster": make_material(
            "plaster",
            base_tex=load_tex(PH_DIR, "plaster-diff"),
            normal_tex=load_tex(PH_DIR, "plaster-nor_gl"),
            roughness=0.88,
            normal_scale=0.3,
        ),
        "balai_wing": make_material(
            "plaster",
            base_tex=load_tex(GEN_DIR, "balai_wing_facade"),
            roughness=0.82,
        ),
        "balai_shingle": make_material(
            "dark_shingle",
            base_tex=load_tex(GEN_DIR, "balai_shingle_diff"),
            normal_tex=load_tex(GEN_DIR, "balai_shingle_nor"),
            roughness=0.78,
            normal_scale=0.65,
        ),
        "tiles": make_material(
            "tiles",
            base_tex=load_tex(PH_DIR, "tiles-diff"),
            normal_tex=load_tex(PH_DIR, "tiles-nor_gl"),
            roughness=0.82,
            normal_scale=0.58,
        ),
        "metal_roof": make_material(
            "metal_roof",
            base_tex=load_tex(GEN_DIR, "metal_roof_rib"),
            normal_tex=load_tex(GEN_DIR, "metal_roof_nor"),
            roughness=0.46,
            metallic=0.42,
            normal_scale=0.62,
        ),
        "ruko_facade": make_material(
            "ruko_facade",
            base_tex=load_tex(GEN_DIR, "ruko_facade"),
            roughness=0.84,
        ),
        "house_facade": make_material(
            "house_facade",
            base_tex=load_tex(GEN_DIR, "house_facade"),
            roughness=0.88,
        ),
        "paint": make_material("paint", roughness=0.78, double_sided=True),
        "glass": make_material("glass", base_color=(60, 74, 88, 255), roughness=0.14, metallic=0.28),
        "copper": make_material(
            "copper",
            base_tex=load_tex(PH_DIR, "copper-diff"),
            roughness=0.38,
            metallic=0.72,
        ),
        "bark": make_material(
            "bark",
            base_tex=load_tex(PH_DIR, "bark-diff"),
            normal_tex=load_tex(PH_DIR, "bark-nor_gl"),
            roughness=0.9,
            normal_scale=0.68,
        ),
        "foliage": make_material(
            "foliage",
            base_tex=load_tex(PH_DIR, "canopy"),
            roughness=0.86,
            alpha_mode="MASK",
            alpha_cutoff=0.42,
            double_sided=True,
        ),
        "curb": make_material("curb", base_tex=load_tex(GEN_DIR, "curb_checkered"), roughness=0.86),
        "chainlink": make_material(
            "chainlink",
            base_tex=load_tex(GEN_DIR, "murjani_fence"),
            roughness=0.48,
            metallic=0.35,
            alpha_mode="MASK",
            alpha_cutoff=0.38,
            double_sided=True,
        ),
        "bangkal_leaf": make_material(
            "bangkal_leaf",
            base_tex=load_tex(GEN_DIR, "bangkal_leaf"),
            roughness=0.28,
            metallic=0.72,
            alpha_mode="MASK",
            alpha_cutoff=0.45,
            double_sided=True,
        ),
        "balai_sign_top": make_material(
            "signage",
            base_tex=load_tex(GEN_DIR, "balai_sign_top"),
            roughness=0.45,
            alpha_mode="MASK",
            alpha_cutoff=0.35,
            double_sided=True,
        ),
        "balai_sign_canopy": make_material(
            "signage",
            base_tex=load_tex(GEN_DIR, "balai_sign_canopy"),
            roughness=0.65,
        ),
        "balai_emblem": make_material(
            "signage",
            base_tex=load_tex(GEN_DIR, "balai_emblem"),
            roughness=0.42,
            alpha_mode="MASK",
            alpha_cutoff=0.35,
            double_sided=True,
        ),
        "balai_stairs": make_material(
            "paving",
            base_tex=load_tex(GEN_DIR, "balai_stairs"),
            roughness=0.78,
        ),
        "tugu_sign": make_material(
            "signage",
            base_tex=load_tex(GEN_DIR, "tugu_sign_welcome"),
            roughness=0.32,
            alpha_mode="MASK",
            alpha_cutoff=0.35,
            double_sided=True,
        ),
        "murjani_sign": make_material(
            "signage",
            base_tex=load_tex(GEN_DIR, "murjani_sign"),
            roughness=0.58,
            double_sided=True,
        ),
    }


def build_terrain(asm: SceneAssembler, mats: dict, terrain: TerrainSampler) -> None:
    """Subdivided 1.6km x 1.6km terrain mesh driven by real Copernicus DEM elevation relief."""
    bkt = asm.bucket("Parkland / grass", mats["grass"])
    x_min, x_max = -780.0, 820.0
    z_min, z_max = -920.0, 680.0
    nx, nz = 56, 56
    dx = (x_max - x_min) / nx
    dz = (z_max - z_min) / nz
    uv_scale = 0.045

    for iz in range(nz):
        for ix in range(nx):
            x0 = x_min + ix * dx
            x1 = x0 + dx
            z0 = z_min + iz * dz
            z1 = z0 + dz
            p0 = (x0, terrain.height(x0, z0) - 0.14, z0)
            p1 = (x0, terrain.height(x0, z1) - 0.14, z1)
            p2 = (x1, terrain.height(x1, z1) - 0.14, z1)
            p3 = (x1, terrain.height(x1, z0) - 0.14, z0)
            bkt.add_quad(
                p0, p1, p2, p3,
                (x0 * uv_scale, z0 * uv_scale),
                (x0 * uv_scale, z1 * uv_scale),
                (x1 * uv_scale, z1 * uv_scale),
                (x1 * uv_scale, z0 * uv_scale),
                (166, 186, 134),
                (0.0, 1.0, 0.0),
            )


def build_roads(
    asm: SceneAssembler,
    mats: dict,
    ways: list[dict],
    nodes: dict[int, tuple[float, float]],
    terrain: TerrainSampler,
) -> tuple[list[LineString], list[LineString]]:
    asphalt = asm.bucket("Roads / asphalt", mats["asphalt"])
    paint = asm.bucket("Roads / paint", mats["paint"])
    curb = asm.bucket("Roads / curb", mats["curb"])

    road_lines: list[LineString] = []
    traffic_lines: list[LineString] = []

    for w in ways:
        wid = w["id"]
        hw = w.get("tags", {}).get("highway")
        if not hw or hw not in HIGHWAY_WIDTHS:
            continue
        if wid in (550459645, 310008555):
            # Drawn specifically in build_corridor_road_and_damage as "Antasari / asphalt"
            pts = [to_local(*nodes[nid]) for nid in w.get("nodes", []) if nid in nodes]
            if len(pts) >= 2:
                road_lines.append(LineString(pts))
            continue

        pts = [to_local(*nodes[nid]) for nid in w.get("nodes", []) if nid in nodes]
        if len(pts) < 2:
            continue
        width = HIGHWAY_WIDTHS[hw]
        tags = w.get("tags", {})
        if tags.get("lanes"):
            try:
                lanes = int(tags["lanes"])
                width = max(width, lanes * 3.45 + 1.2)
            except ValueError:
                pass

        # Flat datum inside corridor, gentle DEM terrain following outside
        y_off = 0.008 if hw in ("trunk", "primary", "secondary") else 0.002
        if hw == "footway":
            y_off = -0.01
        asphalt.add_road_ribbon(
            pts, width=width, y=y_off, color=(150, 154, 158),
            uv_u_scale=0.14, uv_v_scale=0.14, height_fn=terrain.height,
        )
        road_lines.append(LineString(pts))

        if hw in ("trunk", "primary", "secondary"):
            traffic_lines.append(LineString(pts))
            # Subtle center lane dashes
            line = LineString(pts)
            d = 4.0
            while d < line.length - 4.0:
                p = line.interpolate(d)
                pa = line.interpolate(max(0.0, d - 0.5))
                pb = line.interpolate(min(line.length, d + 0.5))
                ang = math.atan2(-(pb.y - pa.y), pb.x - pa.x)
                y_m = terrain.height(p.x, p.y) + y_off + 0.01
                paint.add_box(p.x, y_m, p.y, 3.0, 0.008, 0.14, (236, 238, 234), rot_y=ang)
                d += 10.0

    # Jl. A. Yani center curbed median divider between dual carriageways (Z ~ +3..+5)
    for mx in range(-180, 260, 28):
        if -12 < mx < 36:
            continue  # Leave intersection opening clear
        curb.add_box(mx, 0.12, 3.6, 22.0, 0.22, 1.35, (255, 255, 255), uv_scale=0.5)

    return road_lines, traffic_lines


def estimate_building_height(tags: dict, area: float, rng: random.Random) -> tuple[float, bool]:
    """Return (height_m, is_multi_story_or_civic)."""
    h_tag = tags.get("height")
    if h_tag:
        try:
            val = float(str(h_tag).replace("m", "").strip())
            if 2.5 <= val <= 45.0:
                return val, val >= 6.2
        except ValueError:
            pass
    lvl_tag = tags.get("building:levels")
    if lvl_tag:
        try:
            lvls = float(str(lvl_tag).strip())
            if 1.0 <= lvls <= 12.0:
                return lvls * 3.4 + 0.8, lvls >= 2.0
        except ValueError:
            pass

    btype = tags.get("building", "yes")
    name = (tags.get("name") or "").lower()
    if any(k in name for k in ("dinas", "kantor", "dprd", "bank", "bni", "hotel", "disdukcapil", "polsek", "satria", "puskesmas", "samsat", "pdam", "mpp")):
        h = 7.4 if area > 450 else 5.8
        return h + rng.uniform(-0.4, 0.8), True
    if btype in ("commercial", "retail", "office", "civic", "public", "government", "hotel", "school"):
        return rng.uniform(6.4, 9.6), True
    if area > 480:
        return rng.uniform(6.0, 8.2), True
    if area > 220:
        return rng.uniform(4.2, 5.8), area > 340
    return rng.uniform(3.2, 4.4), False


def build_buildings(
    asm: SceneAssembler,
    mats: dict,
    ways: list[dict],
    nodes: dict[int, tuple[float, float]],
    terrain: TerrainSampler,
    esri: EsriSampler,
) -> list[Polygon]:
    rng = random.Random(20261229)
    house_wall = asm.bucket("City Blocks / house_facade", mats["house_facade"])
    ruko_wall = asm.bucket("City Blocks / ruko_facade", mats["ruko_facade"])
    tile_roof = asm.bucket("City Blocks / tiles", mats["tiles"])
    metal_roof = asm.bucket("City Blocks / metal_roof", mats["metal_roof"])
    # Special detailed facade for Minggu Raya hall (way 547365852)
    mr_wall = asm.bucket("Minggu Raya / ruko_facade", mats["ruko_facade"])
    mr_roof = asm.bucket("Minggu Raya / tiles", mats["tiles"])

    building_polys: list[Polygon] = []

    for w in ways:
        tags = w.get("tags", {})
        if not tags.get("building"):
            continue
        wid = w["id"]
        if wid in SKIP_BUILDING_IDS and wid != 547365852:
            pts = [to_local(*nodes[nid]) for nid in w.get("nodes", []) if nid in nodes]
            if len(pts) >= 4:
                p = Polygon(pts).buffer(0)
                if not p.is_empty:
                    building_polys.append(p)
            continue

        pts = [to_local(*nodes[nid]) for nid in w.get("nodes", []) if nid in nodes]
        if len(pts) < 4:
            continue
        poly = Polygon(pts).buffer(0)
        if poly.is_empty or poly.geom_type != "Polygon" or poly.area < 12.0:
            continue

        cx, cz = poly.centroid.x, poly.centroid.y
        # Clip distant outliers cleanly
        if not (-680 <= cx <= 720 and -820 <= cz <= 580):
            continue

        building_polys.append(poly)
        y_base = terrain.height(cx, cz) - 0.12
        if wid == 547365852:
            # Minggu Raya hall with authentic pitch & warm cream colonnade facade
            mr_wall.add_extruded_walls(list(poly.exterior.coords), y_base, y_base + 5.8, (238, 232, 218), uv_u_scale=0.12, fit_v=True)
            mr_roof.add_hipped_roof(poly, y_base + 5.8, pitch_deg=26.0, overhang=0.65, color=(196, 98, 68), uv_scale=0.22)
            continue

        h, is_multi = estimate_building_height(tags, poly.area, rng)
        wall_col = WALL_PALETTE[wid % len(WALL_PALETTE)]
        wall_bkt = ruko_wall if is_multi else house_wall
        wall_bkt.add_extruded_walls(
            list(poly.exterior.coords), y_base, y_base + h, wall_col,
            uv_u_scale=0.09 if is_multi else 0.12, fit_v=True,
        )

        # Sample REAL roof material & color from Esri World Imagery aerial pixels!
        mat_kind, roof_rgb = esri.sample_roof_material(poly)
        pitch = 23.0 if mat_kind == "metal_roof" else 28.0
        roof_bkt = metal_roof if mat_kind == "metal_roof" else tile_roof
        roof_bkt.add_hipped_roof(
            poly, y_base + h, pitch_deg=pitch, overhang=0.45, color=roof_rgb, uv_scale=0.22
        )

    print(f"[buildings] built {len(building_polys)} real OSM footprints with Esri-calibrated roofs")
    return building_polys


def _add_tree(
    bark: MeshBucket,
    foliage: MeshBucket,
    x: float,
    y_base: float,
    z: float,
    height: float,
    crown_r: float,
    rng: random.Random,
    columnar: bool = False,
) -> None:
    trunk_h = height * (0.48 if columnar else 0.44)
    bark.add_cylinder(x, y_base, y_base + trunk_h, z, 0.22 * (height / 10.0), 0.11 * (height / 10.0), 6, (112, 92, 74))

    tint = (
        int(180 + rng.randint(-18, 22)),
        int(208 + rng.randint(-18, 20)),
        int(142 + rng.randint(-14, 18)),
    )
    if columnar:
        # Glodokan tiang (tall narrow cypress-like tropical tree lining NW Murjani)
        levels = 5
        for li in range(levels):
            t = li / (levels - 1)
            ly = y_base + height * (0.30 + t * 0.65)
            lr = crown_r * (1.0 - t * 0.65)
            for a_i in range(3):
                ang = a_i * (math.pi / 3.0) + li * 0.4
                ca, sa = math.cos(ang) * lr, math.sin(ang) * lr
                foliage.add_quad(
                    (x - ca, ly - 1.2, z - sa), (x + ca, ly - 1.2, z + sa),
                    (x + ca, ly + 1.2, z + sa), (x - ca, ly + 1.2, z - sa),
                    (0, 0), (1, 0), (1, 1), (0, 1), tint, (0, 1, 0),
                )
        return

    # Broad tropical shade tree using intersecting crossed & tilted alpha-masked leaf cards
    cy = y_base + height * 0.68
    for i in range(5):
        ang = rng.uniform(0, math.pi * 2)
        ox = math.cos(ang) * crown_r * 0.24
        oz = math.sin(ang) * crown_r * 0.24
        oy = (i - 2) * crown_r * 0.14
        r = crown_r * rng.uniform(0.75, 1.05)
        for card_ang in (ang, ang + math.pi * 0.5):
            ca, sa = math.cos(card_ang) * r, math.sin(card_ang) * r
            foliage.add_quad(
                (x + ox - ca, cy + oy - r * 0.72, z + oz - sa),
                (x + ox + ca, cy + oy - r * 0.72, z + oz + sa),
                (x + ox + ca, cy + oy + r * 0.72, z + oz + sa),
                (x + ox - ca, cy + oy + r * 0.72, z + oz - sa),
                (0, 0), (1, 0), (1, 1), (0, 1), tint, (0, 1, 0),
            )


def build_infill_buildings(
    asm: SceneAssembler,
    mats: dict,
    road_lines: list[LineString],
    building_polys: list[Polygon],
    terrain: TerrainSampler,
    esri: EsriSampler,
) -> list[Polygon]:
    """Fill empty green urban lots with Esri-roof-calibrated Indonesian houses, ruko, and civic halls."""
    rng = random.Random(20261230)
    house_wall = asm.bucket("City Blocks / house_facade", mats["house_facade"])
    ruko_wall = asm.bucket("City Blocks / ruko_facade", mats["ruko_facade"])
    tile_roof = asm.bucket("City Blocks / tiles", mats["tiles"])
    metal_roof = asm.bucket("City Blocks / metal_roof", mats["metal_roof"])
    yard_pad = asm.bucket("Infill / paving", mats["paving"])

    # Protected open civic spaces & hero landmarks
    protected = [
        Polygon([(-13.0, -398.0), (62.0, -398.0), (62.0, -141.0), (-13.0, -141.0)]),  # Lapangan Murjani
        Polygon([(-12.0, 14.0), (48.0, 14.0), (48.0, 33.0), (-12.0, 33.0)]),          # Tugu + Halte + UMKM
        Polygon([(-30.0, -490.0), (86.0, -490.0), (86.0, -415.0), (-30.0, -415.0)]),  # Balai Kota + forecourt
        Polygon([(1.0, -59.0), (40.0, -59.0), (40.0, -6.0), (1.0, -6.0)]),            # Taman Idaman
        Polygon([(-160.0, -59.0), (-35.0, -59.0), (-35.0, -11.0), (-160.0, -11.0)]),  # Lapangan KS Tubun
        Polygon([(45.0, -55.0), (198.0, -55.0), (198.0, -5.0), (45.0, -5.0)]),        # Taman Van Der Pijl
        Polygon([(112.0, -374.0), (136.0, -374.0), (136.0, -350.0), (112.0, -350.0)]),# East mosque
    ]
    # Road buffers (wide enough to protect sidewalks and camera corridor)
    road_buffers = [ln.buffer(7.6) for ln in road_lines if ln.length > 2.0]
    road_buffers.append(LineString(CORRIDOR_CENTERLINE).buffer(8.8))
    road_buffers.append(LineString([(-420.0, 3.6), (520.0, 3.6)]).buffer(11.5))  # Jl. A. Yani dual carriageway
    road_buffers.append(LineString([(-120.0, -415.0), (240.0, -415.0)]).buffer(9.5))  # Jl. Panglima Batur
    exclusion = unary_union(protected + road_buffers)
    excl_prep = exclusion

    placed_polys: list[Polygon] = list(building_polys)
    # Keep track of synthetic additions in a spatial list checked via STRtree rebuilt per pass
    infill_count = 0

    def try_place(cx: float, cz: float, w: float, d: float, is_ruko: bool, h: float, tree: STRtree) -> bool:
        nonlocal infill_count
        hw, hd = w * 0.5, d * 0.5
        cand = Polygon([(cx - hw, cz - hd), (cx + hw, cz - hd), (cx + hw, cz + hd), (cx - hw, cz + hd)])
        check = cand.buffer(1.6)
        if excl_prep.intersects(check):
            return False
        if len(tree.query(check, predicate="intersects")) > 0:
            return False

        y_base = terrain.height(cx, cz) - 0.12
        wall_col = WALL_PALETTE[(infill_count + int(abs(cx + cz))) % len(WALL_PALETTE)]
        wall_bkt = ruko_wall if is_ruko else house_wall
        wall_bkt.add_extruded_walls(
            list(cand.exterior.coords), y_base, y_base + h, wall_col,
            uv_u_scale=0.09 if is_ruko else 0.12, fit_v=True,
        )
        # Subtle paved yard pad so buildings sit on grounded urban lots
        yard_pad.add_box(cx, y_base + 0.08, cz, w + 2.2, 0.14, d + 2.2, (198, 194, 186), uv_scale=0.2)

        mat_kind, roof_rgb = esri.sample_roof_material(cand)
        pitch = 23.0 if mat_kind == "metal_roof" else 28.0
        roof_bkt = metal_roof if mat_kind == "metal_roof" else tile_roof
        roof_bkt.add_hipped_roof(cand, y_base + h, pitch_deg=pitch, overhang=0.45, color=roof_rgb, uv_scale=0.22)

        placed_polys.append(cand)
        infill_count += 1
        return True

    # Pass A: Street-frontage ruko & civic infill along primary visible corridors
    tree_a = STRtree(placed_polys)
    frontage_candidates: list[tuple[float, float, float, float, bool, float]] = []
    # South side of Jl. A. Yani (west & east of Tugu)
    for x in range(-220, -18, 16):
        frontage_candidates.append((float(x), 27.0, 12.5, 13.0, True, rng.uniform(6.4, 8.6)))
    for x in range(54, 240, 16):
        frontage_candidates.append((float(x), 27.0, 12.5, 13.0, True, rng.uniform(6.4, 8.6)))
    # Strip between KS Tubun and access road (west of Stop 1)
    for z in range(-18, -56, -15):
        frontage_candidates.append((-21.0, float(z), 13.0, 12.0, True, rng.uniform(6.0, 7.6)))
    # West side of Jl. Pangeran Antasari & East side of Jl. Basuki Rahmat
    for z in range(-152, -392, -18):
        frontage_candidates.append((-36.0, float(z), 14.0, 14.0, True, rng.uniform(6.4, 9.0)))
        frontage_candidates.append((84.0, float(z), 15.0, 14.0, True, rng.uniform(6.4, 8.8)))

    for cx, cz, w, d, is_ruko, h in frontage_candidates:
        if try_place(cx, cz, w, d, is_ruko, h, tree_a):
            tree_a = STRtree(placed_polys)

    # Pass B: Dense city-wide neighborhood & block infill (core 15m grid, outer 19m grid)
    candidates_b: list[tuple[float, float, float, float, bool, float]] = []
    for gx in range(-280, 301, 15):
        for gz in range(-540, 221, 15):
            cx = gx + rng.uniform(-2.0, 2.0)
            cz = gz + rng.uniform(-2.0, 2.0)
            in_civic = (-165 <= cx <= 210 and -460 <= cz <= -130)
            if in_civic:
                is_ruko = rng.random() < 0.72
                w = rng.uniform(12.0, 17.0) if is_ruko else rng.uniform(9.5, 12.0)
                d = rng.uniform(11.0, 15.0) if is_ruko else rng.uniform(9.5, 12.5)
                h = rng.uniform(6.0, 8.8) if is_ruko else rng.uniform(3.6, 5.0)
            else:
                is_ruko = rng.random() < 0.24
                w = rng.uniform(10.5, 13.0) if is_ruko else rng.uniform(8.2, 11.4)
                d = rng.uniform(10.5, 13.0) if is_ruko else rng.uniform(8.5, 11.8)
                h = rng.uniform(6.2, 7.8) if is_ruko else rng.uniform(3.4, 4.8)
            candidates_b.append((cx, cz, w, d, is_ruko, h))

    # Outer ring covering the full aerial vista horizon
    for gx in range(-520, 561, 19):
        for gz in range(-680, 341, 19):
            if -280 <= gx <= 300 and -540 <= gz <= 220:
                continue
            cx = gx + rng.uniform(-2.5, 2.5)
            cz = gz + rng.uniform(-2.5, 2.5)
            is_ruko = rng.random() < 0.16
            w = rng.uniform(11.0, 14.0) if is_ruko else rng.uniform(9.0, 12.5)
            d = rng.uniform(11.0, 14.0) if is_ruko else rng.uniform(9.0, 12.8)
            h = rng.uniform(6.0, 7.8) if is_ruko else rng.uniform(3.4, 4.8)
            candidates_b.append((cx, cz, w, d, is_ruko, h))

    # Batch spatially against existing OSM tree first, then deduplicate pairwise fast
    base_tree = STRtree(placed_polys)
    accepted_grid: list[Polygon] = []
    accepted_tree: STRtree | None = None
    for cx, cz, w, d, is_ruko, h in candidates_b:
        hw, hd = w * 0.5, d * 0.5
        cand = Polygon([(cx - hw, cz - hd), (cx + hw, cz - hd), (cx + hw, cz + hd), (cx - hw, cz + hd)])
        check = cand.buffer(1.4)
        if excl_prep.intersects(check):
            continue
        if len(base_tree.query(check, predicate="intersects")) > 0:
            continue
        if accepted_tree is not None and len(accepted_tree.query(check, predicate="intersects")) > 0:
            continue
        # Rebuild local check index every 25 inserts (fast and exact)
        if any(p.intersects(check) for p in accepted_grid[-25:]):
            continue

        y_base = terrain.height(cx, cz) - 0.12
        wall_col = WALL_PALETTE[(infill_count + int(abs(cx + cz))) % len(WALL_PALETTE)]
        wall_bkt = ruko_wall if is_ruko else house_wall
        wall_bkt.add_extruded_walls(
            list(cand.exterior.coords), y_base, y_base + h, wall_col,
            uv_u_scale=0.09 if is_ruko else 0.12, fit_v=True,
        )
        yard_pad.add_box(cx, y_base + 0.08, cz, w + 1.8, 0.14, d + 1.8, (198, 194, 186), uv_scale=0.2)
        mat_kind, roof_rgb = esri.sample_roof_material(cand)
        pitch = 23.0 if mat_kind == "metal_roof" else 28.0
        roof_bkt = metal_roof if mat_kind == "metal_roof" else tile_roof
        roof_bkt.add_hipped_roof(cand, y_base + h, pitch_deg=pitch, overhang=0.42, color=roof_rgb, uv_scale=0.22)

        accepted_grid.append(cand)
        placed_polys.append(cand)
        infill_count += 1
        if len(accepted_grid) % 25 == 0:
            accepted_tree = STRtree(accepted_grid)

    print(f"[infill] added {infill_count} road-aligned Esri-calibrated infill buildings (total={len(placed_polys)})")
    return placed_polys


def build_trees(
    asm: SceneAssembler,
    mats: dict,
    terrain: TerrainSampler,
    esri: EsriSampler,
    road_lines: list[LineString],
    building_polys: list[Polygon],
) -> None:
    rng = random.Random(7731)
    bark = asm.bucket("Vegetation / bark", mats["bark"])
    foliage = asm.bucket("Vegetation / foliage", mats["foliage"])

    # Build exclusion unions so trees never grow on roads, Murjani interior, or buildings
    road_union = unary_union([ln.buffer(7.2) for ln in road_lines if ln.length > 2.0])
    murjani_clear = Polygon([(-10.0, -148.0), (58.0, -148.0), (59.0, -396.0), (-10.0, -396.0)])
    tugu_clear = Polygon([(-12.0, 14.0), (46.0, 14.0), (46.0, 32.0), (-12.0, 32.0)])
    # Small camera corridor clearance strip along access road & Antasari
    cam_clear = LineString(CORRIDOR_CENTERLINE).buffer(7.4)

    placed = 0
    # 1. Iconic shade canopy avenues flanking Lapangan Murjani (east & west edges) & NW Glodokan tiang
    for z in range(-152, -390, -14):
        tx = -26.5 + ((z + 152) / -238.0) * 4.5
        if z < -340:
            _add_tree(bark, foliage, -10.8, 0.0, z, rng.uniform(11.5, 14.0), 1.85, rng, columnar=True)
        else:
            _add_tree(bark, foliage, tx, 0.0, z, rng.uniform(10.5, 13.5), rng.uniform(4.2, 5.2), rng)
        _add_tree(bark, foliage, 64.0 + rng.uniform(-1.5, 2.5), 0.0, z, rng.uniform(10.5, 14.0), rng.uniform(4.2, 5.4), rng)
        placed += 2

    # 2. Rear forest-like courtyard behind Balai Kota (matching Esri z17 tile 66788)
    for _ in range(42):
        x = rng.uniform(-55.0, 115.0)
        z = rng.uniform(-565.0, -492.0)
        if any(p.contains(Point(x, z)) for p in building_polys[:80]):
            continue
        _add_tree(bark, foliage, x, terrain.height(x, z), z, rng.uniform(11.0, 16.0), rng.uniform(4.5, 6.2), rng)
        placed += 1

    # 3. Taman Idaman green canopy clusters
    for _ in range(20):
        x = rng.uniform(4.0, 36.0)
        z = rng.uniform(-55.0, -14.0)
        if math.hypot(x - 18.5, z + 24.5) < 7.0:
            continue
        _add_tree(bark, foliage, x, 0.0, z, rng.uniform(9.5, 13.0), rng.uniform(3.6, 4.8), rng)
        placed += 1

    # 4. Lapangan KS Tubun perimeter shade trees (~26 trees, keeping sports courts clear)
    for x in range(-152, -38, 16):
        _add_tree(bark, foliage, float(x), 0.0, -16.5, rng.uniform(9.5, 13.0), rng.uniform(3.6, 4.6), rng)
        _add_tree(bark, foliage, float(x), 0.0, -53.5, rng.uniform(9.5, 13.5), rng.uniform(3.8, 4.8), rng)
        placed += 2
    for z in (-25.0, -35.0, -45.0):
        _add_tree(bark, foliage, -152.5, 0.0, z, rng.uniform(10.0, 13.5), rng.uniform(3.8, 4.8), rng)
        _add_tree(bark, foliage, -41.5, 0.0, z, rng.uniform(10.0, 13.5), rng.uniform(3.8, 4.8), rng)
        placed += 2

    # 5. Taman Van Der Pijl lush tropical park canopy (~44 trees)
    for i in range(44):
        x = rng.uniform(50.0, 190.0)
        z = rng.uniform(-50.0, -12.0)
        if math.hypot(x - 98.0, z + 39.0) < 6.5 or math.hypot(x - 142.0, z + 22.0) < 6.5:
            continue
        if math.hypot(x - 98.0, z + 22.0) < 10.5 or math.hypot(x - 142.0, z + 39.0) < 10.5:
            continue
        _add_tree(bark, foliage, x, 0.0, z, rng.uniform(9.5, 14.5), rng.uniform(3.8, 5.4), rng)
        placed += 1

    # 6. Jl. A. Yani tree-lined boulevard shoulders (~28 trees)
    for x in range(-220, 260, 18):
        if -14 < x < 46:
            continue
        for z_sh in (-9.2, 13.8):
            if any(p.contains(Point(float(x), z_sh)) for p in building_polys):
                continue
            _add_tree(bark, foliage, float(x), terrain.height(float(x), z_sh), z_sh, rng.uniform(9.0, 13.0), rng.uniform(3.4, 4.6), rng)
            placed += 1

    # 7. Denser city-wide Esri-canopy + yard-gap trees (step = 14m, strictly outside roads/buildings/Murjani)
    bld_tree = STRtree(building_polys)
    for gx in range(-480, 520, 14):
        for gz in range(-640, 300, 14):
            x = gx + rng.uniform(-4.5, 4.5)
            z = gz + rng.uniform(-4.5, 4.5)
            if not (esri.is_canopy(x, z) or rng.random() < 0.28):
                continue
            pt = Point(x, z)
            if murjani_clear.contains(pt) or tugu_clear.contains(pt) or cam_clear.contains(pt):
                continue
            if road_union.contains(pt):
                continue
            if len(bld_tree.query(pt.buffer(1.2), predicate="intersects")) > 0:
                continue
            _add_tree(bark, foliage, x, terrain.height(x, z), z, rng.uniform(9.0, 15.0), rng.uniform(3.8, 5.6), rng)
            placed += 1

    print(f"[trees] placed {placed} canopy-calibrated tropical trees + park/boulevard avenues")


def build_traffic(
    asm: SceneAssembler,
    mats: dict,
    traffic_lines: list[LineString],
    terrain: TerrainSampler,
) -> None:
    rng = random.Random(5512)
    paint = asm.bucket("Traffic / paint", mats["paint"])
    glass = asm.bucket("Traffic / glass", mats["glass"])
    car_colors = [
        (236, 238, 240),  # white
        (46, 52, 58),     # charcoal
        (168, 42, 42),    # crimson
        (42, 82, 134),    # navy
        (188, 192, 198),  # silver
        (214, 154, 38),   # amber
    ]
    count = 0
    for ln in traffic_lines:
        if ln.length < 40.0:
            continue
        d = rng.uniform(14.0, 32.0)
        while d < ln.length - 20.0:
            p = ln.interpolate(d)
            # Keep cars out of the immediate camera sightline at Titik Laporan
            if -325 < p.y < -290 and -22 < p.x < -10:
                d += 45.0
                continue
            pa = ln.interpolate(max(0.0, d - 1.0))
            pb = ln.interpolate(min(ln.length, d + 1.0))
            ang = math.atan2(-(pb.y - pa.y), pb.x - pa.x)
            col = rng.choice(car_colors)
            yb = terrain.height(p.x, p.y) + 0.04
            paint.add_box(p.x, yb + 0.55, p.y, 4.1, 0.72, 1.72, col, rot_y=ang)
            paint.add_box(p.x, yb + 1.12, p.y, 2.2, 0.54, 1.56, col, rot_y=ang)
            glass.add_box(p.x, yb + 1.14, p.y, 2.26, 0.44, 1.48, (36, 46, 56), rot_y=ang)
            count += 1
            d += rng.uniform(52.0, 95.0)
    print(f"[traffic] placed {count} lane-aligned vehicles")


def main() -> None:
    osm = json.loads((CACHE / "osm_banjarbaru.json").read_text(encoding="utf-8"))
    nodes: dict[int, tuple[float, float]] = {}
    ways: list[dict] = []
    for el in osm.get("elements", []):
        if el["type"] == "node":
            nodes[el["id"]] = (el["lat"], el["lon"])
        elif el["type"] == "way":
            ways.append(el)

    key_polys: dict[int, Polygon] = {}
    for w in ways:
        if w["id"] in (561948399, 561948394, 561948397, 561948299):
            pts = [to_local(*nodes[nid]) for nid in w.get("nodes", []) if nid in nodes]
            if len(pts) >= 4:
                key_polys[w["id"]] = Polygon(pts).buffer(0)

    terrain = TerrainSampler(CACHE / "dem_grid.json")
    esri = EsriSampler(ESRI_DIR)
    mats = build_materials()
    asm = SceneAssembler()

    build_terrain(asm, mats, terrain)
    road_lines, traffic_lines = build_roads(asm, mats, ways, nodes, terrain)
    build_corridor_road_and_damage(asm, mats)
    build_balai_kota(asm, mats)
    build_tugu_nol_km(asm, mats)
    build_lapangan_murjani(asm, mats)
    build_taman_idaman_and_minggu_raya(asm, mats)
    build_enriched_parks(asm, mats)
    build_named_corridor_buildings(asm, mats, key_polys)
    building_polys = build_buildings(asm, mats, ways, nodes, terrain, esri)
    building_polys = build_infill_buildings(asm, mats, road_lines, building_polys, terrain, esri)
    build_trees(asm, mats, terrain, esri, road_lines, building_polys)
    build_traffic(asm, mats, traffic_lines, terrain)

    asm.export_glb(CACHE / "banjarbaru_raw.glb")


if __name__ == "__main__":
    main()
