"""High-precision parametric hero landmarks for Banjarbaru based on 2025-2026 CC photos & OSM."""

from __future__ import annotations

import math

from shapely.geometry import Polygon

from geometry_utils import MeshBucket, SceneAssembler

# Exact OSM corridor centerline coordinates (ways 550459645 + 310008555)
CORRIDOR_CENTERLINE: list[tuple[float, float]] = [
    (-1.13, -0.36),
    (-1.06, -61.17),
    (-0.09, -130.72),
    (-10.76, -134.30),
    (-15.19, -138.59),
    (-20.70, -144.62),
    (-18.40, -241.65),
    (-17.18, -266.58),
    (-16.27, -304.11),
    (-14.79, -397.20),
    (-16.17, -402.43),
    (-21.81, -408.78),
    (-28.00, -412.37),
]


def x_antasari(z: float) -> float:
    return -20.0 + ((-177.0 - z) / 198.0) * 5.0


def build_balai_kota(asm: SceneAssembler, mats: dict) -> None:
    """Balai Kota Banjarbaru — Stepped Art Deco center tower, dark brown hipped wings, gold-finial fence."""
    # Exact center facing south across Jl. Panglima Batur (Z = -434.. -486, X = -27..82)
    cx = 27.3
    front_z = -439.5
    tower_front_z = -434.0
    white = (242, 243, 240)
    trim = (224, 226, 221)
    granite = (74, 50, 40)
    wainscot = (84, 43, 34)
    wood_door = (92, 52, 34)
    dark_iron = (28, 30, 32)
    gold = (200, 162, 74)
    travertine = (222, 216, 204)
    green_curb = (40, 106, 56)

    wall = asm.bucket("Balai Kota / plaster", mats["plaster"])
    wing_wall = asm.bucket("Balai Kota / wing_facade", mats["balai_wing"])
    shingle = asm.bucket("Balai Kota / tiles", mats["balai_shingle"])
    paint = asm.bucket("Balai Kota / paint", mats["paint"])
    glass = asm.bucket("Balai Kota / glass", mats["glass"])
    paving = asm.bucket("Balai Kota / paving", mats["paving"])
    forecourt = asm.bucket("Balai Kota forecourt / paving", mats["paving"])
    fore_paint = asm.bucket("Balai Kota forecourt / paint", mats["paint"])

    # Forecourt paving apron (aligned with planarReflection.ts Y=0.085)
    forecourt.add_box(cx, 0.04, -426.0, 112.0, 0.085, 16.5, (218, 212, 202), uv_scale=0.18)

    # Central stepped Art Deco tower (4 central tiers + 2 outer shoulder bays)
    # Main tower base core
    wall.add_box(cx, 7.25, tower_front_z - 11.2, 22.0, 14.5, 22.4, white, uv_scale=0.12)
    # Outer shoulder bays (~10.8m tall)
    wall.add_box(cx - 12.2, 5.4, front_z - 8.5, 6.2, 10.8, 17.0, white, uv_scale=0.12)
    wall.add_box(cx + 12.2, 5.4, front_z - 8.5, 6.2, 10.8, 17.0, white, uv_scale=0.12)
    # Shoulder bay 2x2 windows
    for sx in (-12.2, 12.2):
        paint.add_box(cx + sx, 7.6, front_z + 0.08, 2.25, 2.25, 0.14, white)
        glass.add_box(cx + sx, 7.6, front_z + 0.12, 1.9, 1.9, 0.08, (42, 48, 56))
        paint.add_box(cx + sx, 7.6, front_z + 0.18, 0.1, 1.92, 0.05, white)
        paint.add_box(cx + sx, 7.6, front_z + 0.18, 1.92, 0.1, 0.05, white)
        # Green base band
        paint.add_box(cx + sx, 0.5, front_z + 0.05, 6.3, 1.0, 0.15, green_curb)

    # Step 3 upper setback (~16.5m tall) & Step 4 topmost parapet (~18.0m tall)
    wall.add_box(cx, 15.5, tower_front_z - 5.2, 15.8, 2.0, 10.4, white, uv_scale=0.12)
    wall.add_box(cx, 17.25, tower_front_z - 3.6, 10.6, 1.5, 7.2, white, uv_scale=0.12)

    # Crisp horizontal coping ledges & vertical Art Deco reveal piers
    for y_ledge, w_ledge in [(10.8, 30.8), (14.5, 22.6), (16.5, 16.4), (18.0, 11.2)]:
        paint.add_box(cx, y_ledge, tower_front_z - 1.5, w_ledge, 0.34, 3.6, trim)
    for y_belt in (11.7, 12.6, 13.5):
        paint.add_box(cx - 8.2, y_belt, tower_front_z + 0.12, 4.8, 0.16, 0.28, trim)
        paint.add_box(cx + 8.2, y_belt, tower_front_z + 0.12, 4.8, 0.16, 0.28, trim)
    for px in (-10.8, -5.8, 5.8, 10.8):
        paint.add_box(cx + px, 7.25, tower_front_z + 0.18, 0.65, 14.5, 0.38, white)

    # Eyebrow sunshade above tall windows & mid-level projecting slab
    paint.add_box(cx, 11.45, tower_front_z + 0.45, 7.8, 0.28, 0.95, white)
    paint.add_box(cx, 7.45, tower_front_z + 0.65, 8.8, 0.34, 1.35, white)

    # 4 tall vertical dark-glass windows (2 pairs) on central tower
    for wx in (-2.5, -1.15, 1.15, 2.5):
        paint.add_box(cx + wx, 9.5, tower_front_z + 0.06, 1.04, 3.4, 0.12, white)
        glass.add_box(cx + wx, 9.5, tower_front_z + 0.11, 0.88, 3.2, 0.08, (42, 48, 56))
        for my in (8.6, 9.5, 10.4):
            paint.add_box(cx + wx, my, tower_front_z + 0.16, 0.9, 0.08, 0.06, white)

    # 3 recessed shorter rectangular windows behind portico slab (Level 2)
    for wx in (-2.3, 0.0, 2.3):
        glass.add_box(cx + wx, 5.75, tower_front_z + 0.1, 1.4, 1.5, 0.08, (42, 48, 56))
        paint.add_box(cx + wx, 5.75, tower_front_z + 0.15, 0.08, 1.52, 0.05, white)

    # Freestanding 3D "BALAI KOTA" roof sign
    sign_top = asm.bucket("Balai Kota / sign_top", mats["balai_sign_top"])
    sign_top.add_quad(
        (cx - 5.2, 18.15, tower_front_z + 0.2),
        (cx + 5.2, 18.15, tower_front_z + 0.2),
        (cx + 5.2, 20.1, tower_front_z + 0.2),
        (cx - 5.2, 20.1, tower_front_z + 0.2),
        (0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0),
    )
    # Thin steel mounting struts behind letters
    for sx in (-4.0, -1.3, 1.3, 4.0):
        paint.add_box(cx + sx, 18.85, tower_front_z - 0.05, 0.09, 1.55, 0.09, dark_iron)

    # Lambang Kota Banjarbaru shield emblem centered below Step 3
    emb = asm.bucket("Balai Kota / emblem", mats["balai_emblem"])
    emb.add_quad(
        (cx - 1.15, 11.75, tower_front_z + 0.18),
        (cx + 1.15, 11.75, tower_front_z + 0.18),
        (cx + 1.15, 14.35, tower_front_z + 0.18),
        (cx - 1.15, 14.35, tower_front_z + 0.18),
        (0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0),
    )

    # Portico canopy slab (12.5m W x 4.8m D) + "PEMERINTAH KOTA BANJARBARU" fascia
    paint.add_box(cx, 4.45, tower_front_z + 2.4, 12.6, 0.78, 4.8, white)
    canopy_sign = asm.bucket("Balai Kota / sign_canopy", mats["balai_sign_canopy"])
    canopy_sign.add_quad(
        (cx - 6.25, 4.08, tower_front_z + 4.83),
        (cx + 6.25, 4.08, tower_front_z + 4.83),
        (cx + 6.25, 4.82, tower_front_z + 4.83),
        (cx - 6.25, 4.82, tower_front_z + 4.83),
        (0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0),
    )
    # 2 main columns on dark reddish-brown granite plinths
    for col_x in (-4.4, 4.4):
        paint.add_box(cx + col_x, 1.55, tower_front_z + 4.0, 0.92, 0.9, 0.92, granite)
        paint.add_box(cx + col_x, 3.05, tower_front_z + 4.0, 0.64, 2.2, 0.64, white)
        paint.add_box(cx + col_x, 3.98, tower_front_z + 4.0, 0.82, 0.22, 0.82, trim)

    # Entrance wainscoting, mahogany double doors & vintage lanterns
    paint.add_box(cx, 1.8, tower_front_z + 0.14, 10.6, 1.4, 0.24, wainscot)
    paint.add_box(cx, 2.6, tower_front_z + 0.18, 2.9, 3.0, 0.18, wood_door)
    glass.add_box(cx - 0.68, 2.85, tower_front_z + 0.28, 0.85, 1.35, 0.06, (44, 52, 58))
    glass.add_box(cx + 0.68, 2.85, tower_front_z + 0.28, 0.85, 1.35, 0.06, (44, 52, 58))
    for lx in (-2.4, 2.4):
        paint.add_box(cx + lx, 3.05, tower_front_z + 0.34, 0.26, 0.45, 0.26, dark_iron)

    # Grand podium & 7 entrance steps with iconic black-and-white striped center runner
    paving.add_box(cx, 0.55, tower_front_z + 2.3, 13.8, 1.1, 4.6, travertine, uv_scale=0.3)
    stairs = asm.bucket("Balai Kota / stairs", mats["balai_stairs"])
    stair_w = 10.8
    for si in range(7):
        t0, t1 = si / 7.0, (si + 1) / 7.0
        sy = 0.1 + si * (1.0 / 7.0)
        sz = tower_front_z + 4.6 + (6 - si) * 0.38
        # Step tread
        paving.add_box(cx, sy * 0.5, sz, stair_w, sy, 0.38, (236, 238, 235), uv_scale=0.25)
    # Sloped striped runner quad mapped across the 7 steps for crisp readability
    stairs.add_quad(
        (cx - stair_w * 0.5, 0.08, tower_front_z + 7.28),
        (cx + stair_w * 0.5, 0.08, tower_front_z + 7.28),
        (cx + stair_w * 0.5, 1.12, tower_front_z + 4.6),
        (cx - stair_w * 0.5, 1.12, tower_front_z + 4.6),
        (0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0),
    )

    # Twin cream travertine planter boxes flanking the stairs
    for px in (-8.8, 8.8):
        paint.add_box(cx + px, 0.5, tower_front_z + 5.1, 3.6, 1.0, 3.6, travertine)
        paint.add_box(cx + px, 1.06, tower_front_z + 5.1, 3.85, 0.14, 3.85, white)
        # Soil bed + small trimmed shrubs represented as box pads here (instancing adds lush shrubs)
        paint.add_box(cx + px, 1.02, tower_front_z + 5.1, 3.0, 0.1, 3.0, (66, 56, 44))

    # East & West Wings (9 structural bays each, white pilasters, 6x4 windows, green base, dark brown hipped roof)
    wing_specs = [
        ("west", -27.28, 13.0, 38.0),
        ("east", 42.3, 81.81, 39.5),
    ]
    eave_y = 8.7
    for _side, x0, x1, _w in wing_specs:
        wx = (x0 + x1) * 0.5
        ww = x1 - x0
        wz0, wz1 = -457.0, -439.5
        wd = wz1 - wz0
        wz = (wz0 + wz1) * 0.5
        # Wing exterior walls with multi-pane colonnade texture (repeat 9 bays across front/back)
        wing_wall.add_quad(
            (x0, 0.0, wz1), (x1, 0.0, wz1), (x1, eave_y, wz1), (x0, eave_y, wz1),
            (0.0, 0.0), (9.0, 0.0), (9.0, 1.0), (0.0, 1.0), white, (0, 0, 1),
        )
        wing_wall.add_quad(
            (x1, 0.0, wz0), (x0, 0.0, wz0), (x0, eave_y, wz0), (x1, eave_y, wz0),
            (0.0, 0.0), (9.0, 0.0), (9.0, 1.0), (0.0, 1.0), white, (0, 0, -1),
        )
        wing_wall.add_quad(
            (x0, 0.0, wz0), (x0, 0.0, wz1), (x0, eave_y, wz1), (x0, eave_y, wz0),
            (0.0, 0.0), (4.0, 0.0), (4.0, 1.0), (0.0, 1.0), white, (-1, 0, 0),
        )
        wing_wall.add_quad(
            (x1, 0.0, wz1), (x1, 0.0, wz0), (x1, eave_y, wz0), (x1, eave_y, wz1),
            (0.0, 0.0), (4.0, 0.0), (4.0, 1.0), (0.0, 1.0), white, (1, 0, 0),
        )
        # Overhanging white cornice
        paint.add_box(wx, eave_y + 0.12, wz, ww + 1.0, 0.48, wd + 1.0, white)
        # Steep 33-deg dark chocolate-brown hipped shingle roof
        poly_w = Polygon([(x0, wz0), (x1, wz0), (x1, wz1), (x0, wz1)])
        shingle.add_hipped_roof(poly_w, eave_y + 0.34, pitch_deg=33.0, overhang=0.85, color=(255, 255, 255), uv_scale=0.18)

    # Rear north wing (OSM: X in [18.55, 36.88], Z in [-486.89, -456.6])
    wall.add_box(27.7, 4.35, -471.8, 18.2, 8.7, 30.2, white, uv_scale=0.12)
    poly_n = Polygon([(18.6, -486.9), (36.8, -486.9), (36.8, -456.6), (18.6, -456.6)])
    shingle.add_hipped_roof(poly_n, 8.7, pitch_deg=32.0, overhang=0.75, color=(255, 255, 255), uv_scale=0.18)

    # Thin lightning rods on ridge
    for lx in (-8.0, 27.3, 62.0):
        paint.add_cylinder(lx, 14.2, 16.8, -448.2 if lx != 27.3 else -437.5, 0.04, 0.02, 6, (160, 168, 174))

    # Central 16m silver/white flagpole with Merah Putih flag
    fp_z = -423.8
    paint.add_cylinder(cx, 0.08, 16.2, fp_z, 0.12, 0.05, 10, (226, 228, 226))
    paint.add_box(cx, 0.45, fp_z, 1.35, 0.72, 1.35, white)
    paint.add_box(cx + 1.55, 15.1, fp_z, 3.0, 0.9, 0.06, (212, 34, 34))
    paint.add_box(cx + 1.55, 14.2, fp_z, 3.0, 0.9, 0.06, (248, 248, 246))

    # Perimeter fence (low black curb + wrought-iron vertical bars + gold spear finials + white piers)
    fence_z = -421.8
    fence_x_min, fence_x_max = -26.5, 81.5
    pier_xs = []
    px = fence_x_min
    while px <= fence_x_max + 0.1:
        pier_xs.append(px)
        px += 6.0

    for i, x in enumerate(pier_xs):
        # Skip central gate opening for wide ceremonial entrance
        in_center_gate = abs(x - cx) < 3.6
        if not in_center_gate:
            paint.add_box(x, 1.15, fence_z, 0.56, 2.3, 0.56, white)
            paint.add_box(x, 2.38, fence_z, 0.72, 0.18, 0.72, trim)
            paint.add_box(x, 1.2, fence_z + 0.29, 0.24, 0.55, 0.04, gold)

        if i < len(pier_xs) - 1:
            nx = pier_xs[i + 1]
            mid_x = (x + nx) * 0.5
            seg_w = nx - x - 0.56
            if abs(mid_x - cx) < 5.5:
                continue  # Central gate opening
            if -17.0 < mid_x < -9.0 or 64.0 < mid_x < 72.0:
                continue  # Side vehicular gate openings
            # Low black curb base
            paint.add_box(mid_x, 0.25, fence_z, seg_w, 0.5, 0.26, dark_iron)
            # Horizontal rails
            paint.add_box(mid_x, 0.62, fence_z, seg_w, 0.06, 0.06, dark_iron)
            paint.add_box(mid_x, 1.85, fence_z, seg_w, 0.06, 0.06, dark_iron)
            # Vertical bars & gold spear finials every 0.42m
            bx = x + 0.52
            while bx < nx - 0.42:
                paint.add_box(bx, 1.22, fence_z, 0.04, 1.48, 0.04, dark_iron)
                paint.add_box(bx, 2.02, fence_z, 0.065, 0.15, 0.065, gold)
                bx += 0.48

    # Black-and-white median islands along Jl. Panglima Batur (Z ~ -415.0)
    curb = asm.bucket("Balai Kota forecourt / curb", mats["curb"])
    for mx in (-14.0, 27.3, 66.0):
        curb.add_box(mx, 0.16, -415.0, 14.0, 0.28, 1.15, (255, 255, 255), uv_scale=0.5)
    # Orange plastic jersey barriers east/west along forecourt curb
    for bx in range(-22, -6, 3):
        fore_paint.add_box(bx, 0.45, -419.5, 1.35, 0.78, 0.48, (238, 102, 24))
    for bx in range(44, 62, 3):
        fore_paint.add_box(bx, 0.45, -419.5, 1.35, 0.78, 0.48, (238, 102, 24))


def build_tugu_nol_km(asm: SceneAssembler, mats: dict) -> None:
    """Tugu Nol Kilometer Banjarbaru — 15 copper diamond portals, white spheres, welcome arch, Bangkal leaves."""
    paving = asm.bucket("Kilometer Zero / paving", mats["paving"])
    curb = asm.bucket("Kilometer Zero / curb", mats["curb"])
    paint = asm.bucket("Kilometer Zero / paint", mats["paint"])
    copper = asm.bucket("Kilometer Zero / copper", mats["copper"])
    leaf_bkt = asm.bucket("Bangkal sculpture / leaf", mats["bangkal_leaf"])
    sign_bkt = asm.bucket("Kilometer Zero / sign", mats["tugu_sign"])
    emb_bkt = asm.bucket("Kilometer Zero / emblem", mats["balai_emblem"])

    cream_tile = (223, 221, 212)
    charcoal = (56, 60, 62)
    copper_col = (206, 146, 122)
    champagne = (221, 214, 200)
    sphere_white = (232, 230, 222)
    fin_grey = (198, 193, 179)

    # Raised plaza deck (Z: 16.5..30.5, X: -9.8..33.0) with checkered curb edge
    paving.add_box(11.6, 0.14, 23.5, 42.8, 0.28, 13.8, cream_tile, uv_scale=0.35)
    curb.add_box(11.6, 0.175, 16.6, 43.0, 0.35, 0.35, (255, 255, 255), uv_scale=0.5)
    curb.add_box(11.6, 0.175, 30.4, 43.0, 0.35, 0.35, (255, 255, 255), uv_scale=0.5)

    # 9 white concrete sphere bollards along Jl. A. Yani front edge
    for i in range(9):
        sx = -6.8 + i * 4.55
        paint.add_sphere(sx, 0.62, 17.55, 0.34, segs=12, rings=8, color=sphere_white)
        paint.add_cylinder(sx, 0.28, 0.36, 17.55, 0.22, 0.22, 10, (190, 188, 182))

    # Curved dark-charcoal plinth wall under diamond portal arc
    for i in range(18):
        t = i / 17.0
        px = -6.5 + t * 34.0
        pz = 25.0 - math.sin(t * math.pi) * 2.6
        paint.add_box(px, 0.5, pz, 2.35, 0.45, 3.0, charcoal, rot_y=math.cos(t * math.pi) * 0.22)

    # Circular 4-stepped concentric dark-charcoal stone medallion (4.8m diameter)
    mx, mz = 6.2, 21.8
    for step, (rad, h) in enumerate([(2.45, 0.34), (1.92, 0.42), (1.40, 0.50), (0.85, 0.58)]):
        paint.add_cylinder(mx, 0.28, h, mz, rad, rad, 24, (54 + step * 8, 58 + step * 8, 60 + step * 8))
    paint.add_cylinder(mx, 0.585, 0.60, mz, 1.44, 1.44, 24, champagne)
    paint.add_cylinder(mx, 0.602, 0.615, mz, 1.32, 1.32, 24, (58, 62, 64))

    # Helper: tilted 45-degree rotated hollow diamond portal frame ("Lorong Waktu")
    def add_diamond_portal(cx: float, base_y: float, cz: float, diag: float, thickness: float, depth: float, rot_y: float) -> None:
        # Build 4 square-section bars forming a hollow 45°-rotated diamond in local XY plane
        half = diag * 0.5
        arm = diag / math.sqrt(2.0)
        mid_y = base_y + half
        cos_y, sin_y = math.cos(rot_y), math.sin(rot_y)
        offsets = [
            (-half * 0.5, half * 0.5, math.pi * 0.25),
            (half * 0.5, half * 0.5, -math.pi * 0.25),
            (half * 0.5, -half * 0.5, math.pi * 0.25),
            (-half * 0.5, -half * 0.5, -math.pi * 0.25),
        ]
        for ox, oy, rz in offsets:
            # Front copper bar + slightly recessed cream inner return
            for dz, col in [(depth * 0.22, copper_col), (-depth * 0.22, champagne)]:
                # Rotate 8 box corners around Z then Y
                ca, sa = math.cos(rz), math.sin(rz)
                hx, hy, hz = arm * 0.5 + thickness * 0.35, thickness * 0.5, depth * 0.28

                def pt(lx: float, ly: float, lz: float) -> tuple[float, float, float]:
                    rx = lx * ca - ly * sa + ox
                    ry = lx * sa + ly * ca + oy
                    rz_l = lz + dz
                    return (
                        cx + rx * cos_y + rz_l * sin_y,
                        mid_y + ry,
                        cz - rx * sin_y + rz_l * cos_y,
                    )

                faces = [
                    ((-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)),
                    ((hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz)),
                    ((-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz)),
                    ((-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz)),
                ]
                bkt = copper if col == copper_col else paint
                for a, b, c, d in faces:
                    bkt.add_quad(pt(*a), pt(*b), pt(*c), pt(*d), (0, 0), (1, 0), (1, 1), (0, 1), col)

    # 4 tall walk-through diamond portals on west side (~4.8m apex)
    for i in range(4):
        px = -5.2 + i * 2.55
        pz = 24.4 - i * 0.45
        add_diamond_portal(px, 0.72, pz, diag=4.85, thickness=0.38, depth=0.68, rot_y=-0.18 + i * 0.05)

    # 11 curving medium diamond frames along the arc
    for i in range(11):
        t = i / 10.0
        px = 5.4 + t * 18.8
        pz = 23.0 - math.sin(t * math.pi) * 2.0 + t * 1.3
        diag = 3.1 - abs(t - 0.5) * 0.55
        add_diamond_portal(px, 0.72, pz, diag=diag, thickness=0.26, depth=0.52, rot_y=math.cos(t * math.pi) * 0.25)

    # 4 background tilted light-beige slab fins behind the left/center arc
    for fx, fz, fh in [(-7.4, 27.6, 4.6), (-3.0, 28.1, 5.2), (1.8, 28.4, 4.4), (7.6, 28.0, 4.0)]:
        paint.add_box(fx, 0.28 + fh * 0.5, fz, 0.85, fh, 0.34, fin_grey, rot_y=-0.15)
    # Info plaque pedestal far left
    paint.add_box(-8.6, 1.0, 22.8, 1.2, 1.45, 0.55, fin_grey)
    paint.add_box(-8.6, 1.78, 22.8, 1.35, 0.16, 0.68, charcoal)

    # Curved copper/rose-gold bridge arch + 5 piers + "SELAMAT DATANG DI Banjarbaru" sign
    arch_x = 18.8
    arch_z = 20.0
    for i in range(5):
        px = arch_x - 3.2 + i * 1.6
        copper.add_box(px, 0.72, arch_z, 0.48, 0.9, 0.65, copper_col)
    copper.add_box(arch_x, 1.28, arch_z, 7.6, 0.38, 0.82, copper_col)
    sign_bkt.add_quad(
        (arch_x - 3.55, 1.48, arch_z - 0.05),
        (arch_x + 3.55, 1.48, arch_z - 0.05),
        (arch_x + 3.55, 3.55, arch_z - 0.05),
        (arch_x - 3.55, 3.55, arch_z - 0.05),
        (0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0),
    )

    # 3 overlapping champagne-gold laser-cut filigree Bangkal leaves (~7.2m H x ~9.5m W)
    leaves = [
        (23.5, 2.35, 21.6, 3.4, 2.9, -0.35),
        (25.8, 3.7, 22.3, 5.2, 4.4, -0.22),
        (28.4, 4.85, 23.0, 7.0, 6.2, -0.08),
    ]
    for lx, ly, lz, lw, lh, rot_y in leaves:
        cos_y, sin_y = math.cos(rot_y), math.sin(rot_y)
        hw, hh = lw * 0.5, lh * 0.5
        p0 = (lx - hw * cos_y, ly - hh, lz + hw * sin_y)
        p1 = (lx + hw * cos_y, ly - hh, lz - hw * sin_y)
        p2 = (lx + hw * cos_y, ly + hh, lz - hw * sin_y)
        p3 = (lx - hw * cos_y, ly + hh, lz + hw * sin_y)
        leaf_bkt.add_quad(p0, p1, p2, p3, (0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0))

    # Colored Lambang Kota Banjarbaru shield near upper tip of largest Bangkal leaf
    emb_bkt.add_quad(
        (29.3, 5.6, 22.65),
        (30.45, 5.6, 22.55),
        (30.45, 6.9, 22.55),
        (29.3, 6.9, 22.65),
        (0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0),
    )

    # Adjacent Halte Km. Nol (OSM way 1376687123) & UMKM Tugu Nol Kilometer (way 1377153973)
    paint.add_box(38.06, 0.14, 18.1, 9.4, 0.28, 2.8, (206, 204, 198))
    paint.add_box(38.06, 3.1, 18.1, 9.6, 0.24, 3.2, (52, 92, 82))
    for hx in (34.0, 38.0, 42.0):
        paint.add_cylinder(hx, 0.28, 3.0, 19.0, 0.09, 0.09, 8, (46, 52, 54))
    # UMKM booths east of plaza
    paving.add_box(39.15, 0.1, 24.75, 12.1, 0.2, 9.1, (212, 208, 198), uv_scale=0.3)
    for ux in (35.5, 39.2, 42.8):
        paint.add_box(ux, 1.5, 25.0, 2.8, 2.6, 4.2, (238, 234, 222))
        paint.add_box(ux, 2.95, 25.0, 3.2, 0.25, 4.9, (186, 86, 58))


def build_lapangan_murjani(asm: SceneAssembler, mats: dict) -> None:
    """Lapangan Dr. Murjani — dark asphalt north plaza, white Panggung Utama, green south football pitch, jogging track, chain-link fence, 4 floodlight masts."""
    plaza = asm.bucket("Murjani / plaza", mats["murjani_plaza"])
    grass = asm.bucket("Murjani / grass", mats["murjani_pitch"])
    track = asm.bucket("Murjani / track", mats["paving"])
    curb = asm.bucket("Murjani / curb", mats["curb"])
    paint = asm.bucket("Murjani / paint", mats["paint"])
    fence = asm.bucket("Murjani western fence / chainlink", mats["chainlink"])
    sign_bkt = asm.bucket("Murjani / sign", mats["murjani_sign"])

    white = (242, 244, 240)
    track_col = (194, 192, 186)
    tower_grey = (158, 164, 170)

    # Outer civic apron surrounding whole Lapangan Murjani (OSM way 310008554)
    murjani_outer = [
        (-12.66, -156.58), (-10.63, -148.43), (-4.09, -143.18), (43.41, -142.23),
        (50.98, -145.77), (55.02, -153.62), (61.04, -383.06), (56.72, -391.50),
        (46.80, -395.87), (2.26, -396.91), (-4.76, -393.42), (-10.27, -385.87),
    ]
    track.add_flat_polygon(murjani_outer, 0.006, (206, 204, 198), uv_scale=0.18)

    # 1. NORTHERN ZONE: Flat dark charcoal-grey asphalt open plaza (Z: -393..-266, X: -9..56)
    plaza_poly = [(-8.8, -266.0), (56.2, -266.0), (56.8, -386.5), (50.0, -392.8), (-1.5, -392.8), (-8.2, -386.5)]
    plaza.add_flat_polygon(plaza_poly, 0.065, (255, 255, 255), uv_scale=0.05)

    # Twin small white ceremonial pedestals at north end facing Balai Kota
    for px in (12.0, 36.0):
        paint.add_box(px, 0.72, -393.5, 1.4, 1.4, 1.4, white)
        paint.add_box(px, 1.5, -393.5, 1.7, 0.18, 1.7, (226, 228, 224))

    # 2. CENTRAL DIVIDING STAGE / TRIBUNE ("Panggung Utama", Z ~ -262.5, 36m W x 11m D)
    scx, scz = 23.8, -262.5
    paint.add_box(scx, 0.55, scz, 36.0, 1.1, 10.6, (212, 210, 204))
    for col_x in range(-15, 18, 6):
        paint.add_box(scx + col_x, 3.2, scz + 3.8, 0.55, 4.4, 0.55, white)
        paint.add_box(scx + col_x, 3.2, scz - 3.8, 0.55, 4.4, 0.55, white)
    paint.add_box(scx, 2.8, scz - 4.4, 34.0, 3.6, 0.45, (230, 232, 228))
    paint.add_box(scx, 5.65, scz, 38.4, 0.55, 12.6, white)
    paint.add_box(scx, 6.25, scz, 34.0, 0.7, 9.2, (236, 238, 240))

    # 3. SOUTHERN ZONE: Football pitch (exact OSM way 978712580) with markings & worn dirt patches
    gx0, gx1 = -4.2, 51.8
    gz0, gz1 = -259.4, -158.2
    grass.add_quad(
        (gx0, 0.055, gz1), (gx1, 0.055, gz1),
        (gx1, 0.055, gz0), (gx0, 0.055, gz0),
        (0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0),
        (255, 255, 255), (0.0, 1.0, 0.0),
    )
    # Encircling light-grey concrete jogging track (~3.8m wide)
    for (ax, az, bx, bz) in [
        (gx0 - 3.8, gz0, gx0, gz1),
        (gx1, gz0, gx1 + 3.8, gz1),
        (gx0 - 3.8, gz1, gx1 + 3.8, gz1 + 4.2),
    ]:
        track.add_box((ax + bx) * 0.5, 0.032, (az + bz) * 0.5, bx - ax, 0.032, bz - az, track_col, uv_scale=0.25)

    # White soccer goals (north & south ends)
    goal_x = (gx0 + gx1) * 0.5
    for gz, facing in [(gz0 + 4.2, 1), (gz1 - 4.2, -1)]:
        paint.add_cylinder(goal_x - 3.65, 0.02, 2.45, gz, 0.07, 0.07, 8, white)
        paint.add_cylinder(goal_x + 3.65, 0.02, 2.45, gz, 0.07, 0.07, 8, white)
        paint.add_box(goal_x, 2.45, gz, 7.4, 0.14, 0.14, white)
        paint.add_box(goal_x - 3.65, 1.25, gz - facing * 1.1, 0.06, 2.4, 2.2, (232, 234, 230))
        paint.add_box(goal_x + 3.65, 1.25, gz - facing * 1.1, 0.06, 2.4, 2.2, (232, 234, 230))

    # Black-and-white checkered outer sidewalk curb along west side facing Jl. Pangeran Antasari
    curb.add_road_ribbon(
        [(-11.8, -148.0), (-11.2, -260.0), (-9.6, -390.0)],
        width=0.35, y=0.22, color=(255, 255, 255), uv_u_scale=0.4, uv_v_scale=0.45,
    )

    # 4. White tubular-steel + chain-link fence (2.85m H) along west, east, & south edges of pitch
    def add_fence_run(x0: float, z0: float, x1: float, z1: float, h: float = 2.85) -> None:
        seg_len = math.hypot(x1 - x0, z1 - z0)
        reps = max(1.0, seg_len / 3.2)
        fence.add_quad(
            (x0, 0.05, z0), (x1, 0.05, z1), (x1, h, z1), (x0, h, z0),
            (0.0, 0.0), (reps, 0.0), (reps, 1.0), (0.0, 1.0),
        )

    add_fence_run(-8.6, -154.0, -7.8, -262.0)
    add_fence_run(-7.8, -268.0, -8.8, -388.0)
    add_fence_run(56.0, -154.0, 56.8, -262.0)
    add_fence_run(-8.6, -154.0, 56.0, -154.0)

    # Signage board "LAPANGAN SEPAKBOLA DR. MURJANI" on western edge
    sign_bkt.add_quad(
        (-8.95, 1.3, -214.0), (-8.95, 1.3, -211.4),
        (-8.95, 2.65, -211.4), (-8.95, 2.65, -214.0),
        (0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0),
    )

    # Black barrel planters with gold bands along west side of Antasari fence
    for pz in range(-162, -384, 18):
        px = x_antasari(pz) + 6.9
        paint.add_cylinder(px, 0.04, 0.72, pz, 0.42, 0.46, 10, (34, 36, 38))
        paint.add_cylinder(px, 0.34, 0.44, pz, 0.455, 0.46, 10, (184, 138, 48))

    # 5. Four 17m T-head high-mast floodlight towers (2 west, 2 east flanking plaza/pitch seam)
    for tx, tz, face_x in [(-10.0, -268.0, 1.0), (-9.6, -372.0, 1.0), (57.4, -268.0, -1.0), (58.0, -372.0, -1.0)]:
        paint.add_cylinder(tx, 0.0, 17.2, tz, 0.36, 0.18, 10, tower_grey)
        paint.add_box(tx + face_x * 0.4, 17.35, tz, 1.1, 0.25, 3.8, tower_grey)
        paint.add_box(tx + face_x * 0.85, 17.45, tz, 0.35, 0.85, 3.4, (46, 52, 58))


def build_taman_idaman_and_minggu_raya(asm: SceneAssembler, mats: dict) -> None:
    """Taman Idaman colorful court pads, Minggu Raya portal & pavilion."""
    paving = asm.bucket("Taman Idaman / paving", mats["paving"])
    paint = asm.bucket("Taman Idaman / paint", mats["paint"])
    mr_paint = asm.bucket("Minggu Raya garden / paint", mats["paint"])
    mr_tiles = asm.bucket("Minggu Raya garden / tiles", mats["tiles"])

    # Taman Idaman park slab (X: 1.6..38.9, Z: -57.6..-7.1)
    taman_poly = [(3.06, -57.64), (1.59, -8.18), (37.44, -7.13), (38.89, -56.60)]
    paving.add_flat_polygon(taman_poly, 0.018, (214, 210, 198), uv_scale=0.22)

    # 4 iconic colorful rectangular court/pavilion pads seen in Esri z17 tile 66790
    pads = [
        (14.0, -19.0, 11.5, 12.0, (196, 104, 104)),   # coral-pink
        (28.0, -19.0, 11.5, 12.0, (66, 140, 130)),    # teal
        (14.0, -37.0, 11.5, 14.0, (82, 86, 92)),      # dark grey
        (28.0, -37.0, 11.5, 14.0, (216, 148, 72)),    # warm ochre
    ]
    for px, pz, pw, pd, col in pads:
        paint.add_box(px, 0.05, pz, pw, 0.08, pd, col)
        paint.add_box(px, 0.055, pz, pw - 1.2, 0.08, pd - 1.2, (min(255, col[0] + 18), min(255, col[1] + 18), min(255, col[2] + 18)))

    # Tilted yellow-amber entrance portal at south end facing Jl. A. Yani
    mr_paint.add_box(18.5, 2.2, -13.5, 14.0, 0.65, 2.2, (218, 152, 48))
    mr_paint.add_box(12.2, 1.4, -13.5, 0.9, 2.8, 1.6, (238, 232, 216))
    mr_paint.add_box(24.8, 1.4, -13.5, 0.9, 2.8, 1.6, (238, 232, 216))
    mr_tiles.add_box(18.5, 4.4, -24.5, 18.0, 0.55, 8.2, (192, 92, 62))
    # Colorful market stall awnings along Minggu Raya edge (way 547365852)
    awning_cols = [(222, 168, 42), (46, 124, 96), (206, 86, 56), (52, 104, 164)]
    for i in range(8):
        az = -72.0 - i * 6.4
        mr_paint.add_box(4.0, 2.75, az, 3.2, 0.25, 5.4, awning_cols[i % len(awning_cols)])
        mr_paint.add_box(2.55, 1.35, az, 0.14, 2.7, 0.14, (52, 56, 60))


def build_corridor_road_and_damage(asm: SceneAssembler, mats: dict) -> None:
    """Exact OSM Antasari/access corridor at Y=0.025, checkered curbs, crosswalks, gantry & pothole/repair zone."""
    asphalt = asm.bucket("Antasari / asphalt", mats["asphalt"])
    paint = asm.bucket("Antasari / paint", mats["paint"])
    paving = asm.bucket("Antasari / paving", mats["paving"])
    curb = asm.bucket("Antasari / curb", mats["curb"])
    repair_paint = asm.bucket("Repair / paint", mats["paint"])
    repair_asph = asm.bucket("Repair / asphalt", mats["asphalt"])
    furniture = asm.bucket("Street furniture / paint", mats["paint"])

    # Main corridor asphalt ribbon (named "Antasari / asphalt" for planarReflection.ts!)
    asphalt.add_road_ribbon(CORRIDOR_CENTERLINE, width=10.6, y=0.025, color=(158, 160, 164), uv_u_scale=0.14, uv_v_scale=0.14)

    # Raised tiled sidewalks + checkered curbs left & right
    for side in (-1, 1):
        pts_sw: list[tuple[float, float]] = []
        pts_cb: list[tuple[float, float]] = []
        for i, (cx, cz) in enumerate(CORRIDOR_CENTERLINE):
            prev = CORRIDOR_CENTERLINE[max(0, i - 1)]
            nxt = CORRIDOR_CENTERLINE[min(len(CORRIDOR_CENTERLINE) - 1, i + 1)]
            tx, tz = nxt[0] - prev[0], nxt[1] - prev[1]
            tl = math.hypot(tx, tz) or 1.0
            nx, nz = -tz / tl, tx / tl
            pts_sw.append((cx + nx * side * 7.2, cz + nz * side * 7.2))
            pts_cb.append((cx + nx * side * 5.45, cz + nz * side * 5.45))
        paving.add_road_ribbon(pts_sw, width=3.4, y=0.14, color=(212, 194, 172), uv_u_scale=0.35, uv_v_scale=0.35)
        curb.add_road_ribbon(pts_cb, width=0.34, y=0.19, color=(255, 255, 255), uv_u_scale=0.4, uv_v_scale=0.42)

    # White dashed center line along Antasari
    for z in range(-14, -402, -10):
        if -126 > z > -154:
            continue
        cx = -1.0 if z > -130 else x_antasari(z)
        paint.add_box(cx, 0.032, z, 0.16, 0.008, 3.6, (238, 240, 236))
        # Subtle shoulder edge lines
        paint.add_box(cx - 4.85, 0.032, z, 0.14, 0.008, 9.8, (232, 234, 230))
        paint.add_box(cx + 4.85, 0.032, z, 0.14, 0.008, 9.8, (232, 234, 230))

    # Zebra crosswalks (A. Yani entrance, Murjani north, Balai Kota Panglima Batur)
    for zx in range(-5, 4):
        paint.add_box(zx * 1.1 - 0.5, 0.033, -7.0, 0.52, 0.008, 3.2, (242, 244, 240))
    for zx in range(21, 34):
        paint.add_box(zx * 1.0, 0.033, -412.5, 0.5, 0.008, 4.4, (242, 244, 240))

    # Overhead green directional gantry sign "BALAI KOTA" near Z = -362
    gx, gz = x_antasari(-362.0), -362.0
    furniture.add_cylinder(gx - 5.9, 0.1, 6.2, gz, 0.14, 0.12, 8, (148, 154, 160))
    furniture.add_cylinder(gx + 5.9, 0.1, 6.2, gz, 0.14, 0.12, 8, (148, 154, 160))
    furniture.add_box(gx, 5.7, gz, 11.8, 0.22, 0.22, (148, 154, 160))
    furniture.add_box(gx, 5.85, gz + 0.15, 4.8, 1.35, 0.16, (28, 108, 66))

    # Exact jagged recessed pothole & irregular radial cracks at (-14.87, -308.40) matching instancing.ts concentric rings!
    px, pz = -14.87, -308.40
    outer_pts = [
        (px + math.cos(a) * (1.02 + 0.18 * math.sin(a * 3.0) + 0.12 * math.cos(a * 5.0)),
         pz + math.sin(a) * (0.82 + 0.14 * math.cos(a * 4.0) - 0.08 * math.sin(a * 2.0)))
        for a in [i * 2.0 * math.pi / 14.0 for i in range(14)]
    ]
    inner_pts = [
        (px + math.cos(a) * (0.68 + 0.12 * math.sin(a * 3.0 + 0.6)),
         pz + math.sin(a) * (0.52 + 0.10 * math.cos(a * 4.0 - 0.4)))
        for a in [i * 2.0 * math.pi / 12.0 for i in range(12)]
    ]
    # Broken light-grey aggregate rim -> dark asphalt bowl -> deep wet shadow core
    repair_paint.add_flat_polygon(outer_pts, 0.030, (82, 80, 76), uv_scale=0.5)
    repair_paint.add_flat_polygon(inner_pts, 0.033, (46, 45, 43), uv_scale=0.5)
    repair_paint.add_flat_polygon(
        [(px + (x - px) * 0.58, pz + (z - pz) * 0.58) for x, z in inner_pts],
        0.036, (28, 28, 28), uv_scale=0.5,
    )
    # Asymmetric hairline cracks radiating organically from the rim
    cracks = [
        (0.25, 0.85, 1.55), (0.92, 0.78, 1.38), (1.78, 0.76, 1.48),
        (2.52, 0.84, 1.62), (3.45, 0.80, 1.42), (4.62, 0.78, 1.34), (5.58, 0.82, 1.50),
    ]
    for ang, r0, r1 in cracks:
        mx = px + math.cos(ang) * (r0 + r1) * 0.5
        mz = pz + math.sin(ang) * (r0 + r1) * 0.5
        repair_paint.add_box(mx, 0.032, mz, r1 - r0, 0.006, 0.032, (42, 42, 40), rot_y=-ang)

    # Fresh dark repair patch & yellow-orange work barricades at Z = -335..-345
    repair_asph.add_box(-12.7, 0.042, -340.0, 2.5, 0.025, 9.0, (54, 56, 60), uv_scale=0.4)
    for bz in (-335.5, -340.0, -344.5):
        repair_paint.add_box(-14.2, 0.52, bz, 1.6, 0.92, 0.14, (238, 178, 32))
        repair_paint.add_box(-14.2, 0.72, bz, 1.56, 0.24, 0.16, (226, 86, 26))
        repair_paint.add_box(-14.8, 0.45, bz, 0.08, 0.9, 0.38, (54, 56, 60))
        repair_paint.add_box(-13.6, 0.45, bz, 0.08, 0.9, 0.38, (54, 56, 60))


def build_named_corridor_buildings(
    asm: SceneAssembler, mats: dict, key_polys: dict[int, Polygon]
) -> None:
    """Custom massing for recognizable named buildings flanking Lapangan Murjani (mosque dome, Disdukcapil, etc.)."""
    wall = asm.bucket("Civic Landmarks / plaster", mats["plaster"])
    tiles = asm.bucket("Civic Landmarks / tiles", mats["tiles"])
    paint = asm.bucket("Civic Landmarks / paint", mats["paint"])

    # Musholla Al-Hidayah (way 561948399) — tiered terracotta roof + white dome finial
    m_poly = key_polys.get(561948399)
    if m_poly:
        cx, cz = m_poly.centroid.x, m_poly.centroid.y
        wall.add_extruded_walls(list(m_poly.exterior.coords), 0.0, 4.4, (240, 240, 236))
        tiles.add_hipped_roof(m_poly, 4.4, pitch_deg=30.0, overhang=0.5, color=(198, 92, 62))
        paint.add_sphere(cx, 6.9, cz, 1.65, segs=14, rings=10, color=(244, 246, 244))
        paint.add_cylinder(cx, 8.4, 9.4, cz, 0.06, 0.02, 6, (206, 168, 62))

    # East-side mosque / domed hall seen in Esri z17 tile 66789 (X~124, Z~-362) with matching base prayer hall
    m_cx, m_cz = 124.0, -362.0
    m_poly_east = Polygon([(m_cx - 11.0, m_cz - 11.0), (m_cx + 11.0, m_cz - 11.0), (m_cx + 11.0, m_cz + 11.0), (m_cx - 11.0, m_cz + 11.0)])
    wall.add_extruded_walls(list(m_poly_east.exterior.coords), 0.0, 6.2, (238, 238, 232))
    tiles.add_hipped_roof(m_poly_east, 6.2, pitch_deg=24.0, overhang=0.65, color=(196, 94, 62))
    paint.add_cylinder(m_cx, 8.6, 10.4, m_cz, 5.1, 5.1, 16, (236, 238, 234))
    paint.add_sphere(m_cx, 10.4, m_cz, 5.0, segs=18, rings=12, color=(246, 248, 246))
    paint.add_cylinder(m_cx, 15.2, 17.6, m_cz, 0.14, 0.04, 8, (214, 174, 58))


def build_enriched_parks(asm: SceneAssembler, mats: dict) -> None:
    """Enrich Lapangan KS Tubun, Taman Van Der Pijl, and institutional courtyards so no big empty lawns remain."""
    paving = asm.bucket("Parks / paving", mats["paving"])
    curb = asm.bucket("Parks / curb", mats["curb"])
    paint = asm.bucket("Parks / paint", mats["paint"])
    tiles = asm.bucket("Parks / tiles", mats["tiles"])

    # 1. Lapangan KS Tubun (X: -160..-34, Z: -58..-12) — prominent in Stop 0 left midground
    walk_col = (206, 204, 196)
    paving.add_box(-97.0, 0.015, -14.5, 122.0, 0.03, 4.2, walk_col, uv_scale=0.22)
    paving.add_box(-97.0, 0.015, -55.5, 122.0, 0.03, 4.2, walk_col, uv_scale=0.22)
    paving.add_box(-156.0, 0.015, -35.0, 4.2, 0.03, 45.0, walk_col, uv_scale=0.22)
    paving.add_box(-38.0, 0.015, -35.0, 4.2, 0.03, 45.0, walk_col, uv_scale=0.22)
    paving.add_box(-97.0, 0.015, -35.0, 4.5, 0.03, 42.0, walk_col, uv_scale=0.22)
    curb.add_box(-97.0, 0.12, -12.1, 124.0, 0.24, 0.36, (255, 255, 255), uv_scale=0.5)

    # Sports courts (basketball blue-teal & futsal/volleyball terracotta)
    paint.add_box(-124.0, 0.04, -35.0, 32.0, 0.06, 20.0, (59, 109, 140))
    paint.add_box(-124.0, 0.045, -35.0, 29.0, 0.06, 17.2, (74, 128, 160))
    paint.add_box(-124.0, 0.052, -35.0, 0.18, 0.06, 17.2, (240, 242, 238))
    paint.add_box(-68.0, 0.04, -35.0, 32.0, 0.06, 20.0, (196, 104, 88))
    paint.add_box(-68.0, 0.045, -35.0, 29.0, 0.06, 17.2, (208, 124, 106))
    paint.add_box(-68.0, 0.052, -35.0, 0.18, 0.06, 17.2, (240, 242, 238))

    # Central community pavilion / pendopo (14m x 10m)
    px, pz = -97.0, -35.0
    paving.add_box(px, 0.22, pz, 15.2, 0.44, 11.2, (218, 212, 202), uv_scale=0.28)
    for dx in (-6.2, 0.0, 6.2):
        for dz in (-4.2, 4.2):
            paint.add_box(px + dx, 2.2, pz + dz, 0.42, 3.6, 0.42, (238, 234, 224))
    pendopo_poly = Polygon([(px - 7.0, pz - 5.0), (px + 7.0, pz - 5.0), (px + 7.0, pz + 5.0), (px - 7.0, pz + 5.0)])
    tiles.add_hipped_roof(pendopo_poly, 4.0, pitch_deg=26.0, overhang=0.85, color=(196, 94, 62), uv_scale=0.24)
    # Concrete bench / bleacher strips flanking the courts
    for bx in (-124.0, -68.0):
        paint.add_box(bx, 0.35, -21.5, 18.0, 0.55, 1.4, (226, 224, 218))
        paint.add_box(bx, 0.35, -48.5, 18.0, 0.55, 1.4, (226, 224, 218))

    # 2. Taman Van Der Pijl (X: 46..195, Z: -54..-6)
    paving.add_box(120.5, 0.015, -11.5, 144.0, 0.03, 3.8, walk_col, uv_scale=0.22)
    paving.add_box(120.5, 0.015, -49.5, 144.0, 0.03, 3.8, walk_col, uv_scale=0.22)
    paving.add_box(120.5, 0.015, -30.5, 144.0, 0.03, 4.0, walk_col, uv_scale=0.22)
    paving.add_box(76.0, 0.015, -30.5, 4.0, 0.03, 42.0, walk_col, uv_scale=0.22)
    paving.add_box(120.5, 0.015, -30.5, 4.2, 0.03, 42.0, walk_col, uv_scale=0.22)
    paving.add_box(164.0, 0.015, -30.5, 4.0, 0.03, 42.0, walk_col, uv_scale=0.22)
    curb.add_box(120.5, 0.12, -8.5, 146.0, 0.24, 0.36, (255, 255, 255), uv_scale=0.5)

    # Colorful plaza & play pads
    paint.add_box(98.0, 0.04, -22.0, 20.0, 0.06, 13.0, (68, 138, 126))
    paint.add_box(142.0, 0.04, -39.0, 20.0, 0.06, 13.0, (214, 152, 74))

    # Two garden gazebos / pavilions
    for gx, gz, rcol in [(98.0, -39.0, (192, 92, 62)), (142.0, -22.0, (48, 114, 76))]:
        paving.add_box(gx, 0.18, gz, 9.6, 0.36, 9.6, (218, 214, 204), uv_scale=0.3)
        for dx in (-3.8, 3.8):
            for dz in (-3.8, 3.8):
                paint.add_box(gx + dx, 1.9, gz + dz, 0.36, 3.1, 0.36, (238, 234, 224))
        g_poly = Polygon([(gx - 4.4, gz - 4.4), (gx + 4.4, gz - 4.4), (gx + 4.4, gz + 4.4), (gx - 4.4, gz + 4.4)])
        tiles.add_hipped_roof(g_poly, 3.45, pitch_deg=28.0, overhang=0.75, color=rcol, uv_scale=0.25)

    # 3. Institutional courtyard & parking aprons flanking Lapangan Murjani (east & west civic blocks)
    court_col = (196, 194, 186)
    paving.add_box(134.0, -0.004, -270.0, 114.0, 0.012, 234.0, court_col, uv_scale=0.14)
    paving.add_box(-92.0, -0.004, -270.0, 112.0, 0.012, 234.0, court_col, uv_scale=0.14)

