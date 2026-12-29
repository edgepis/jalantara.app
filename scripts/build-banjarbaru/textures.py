"""Generate crisp procedural architectural & streetscape PBR textures for Banjarbaru."""

from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
TEX_DIR = ROOT / ".cache" / "generated_textures"


def _load_font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/calibrib.ttf",
        "C:/Windows/Fonts/DejaVuSans-Bold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def _height_to_normal(height: np.ndarray, strength: float = 2.5) -> Image.Image:
    h = height.astype(np.float32)
    dx = np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)
    dy = np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)
    nx = -dx * strength
    ny = dy * strength
    nz = np.ones_like(h)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    rgb = np.stack(
        [
            np.clip((nx * inv * 0.5 + 0.5) * 255.0, 0, 255),
            np.clip((ny * inv * 0.5 + 0.5) * 255.0, 0, 255),
            np.clip((nz * inv * 0.5 + 0.5) * 255.0, 0, 255),
        ],
        axis=-1,
    ).astype(np.uint8)
    return Image.fromarray(rgb, "RGB")


def gen_balai_shingle(out: Path) -> None:
    size = 512
    rng = np.random.default_rng(101)
    yy, xx = np.mgrid[0:size, 0:size]
    rows = 16
    cols = 12
    row_h = size / rows
    col_w = size / cols
    row_idx = (yy // row_h).astype(np.int32)
    stagger = ((row_idx % 2) * (col_w * 0.5)).astype(np.float32)
    col_idx = (((xx + stagger) % size) // col_w).astype(np.int32)
    ry = (yy % row_h) / row_h
    rx = ((xx + stagger) % col_w) / col_w

    tile_var = rng.uniform(-0.08, 0.08, (rows + 1, cols + 1))
    var = tile_var[row_idx % rows, col_idx % cols]
    seam_y = np.where(ry < 0.14, -0.22, 0.0)
    seam_x = np.where((rx < 0.04) | (rx > 0.96), -0.10, 0.0)
    noise = rng.normal(0.0, 0.025, (size, size))

    # Dark chocolate-brown shingle/tile matching 2025 Balai Kota photos (#5A4035 / #4B362D)
    base_r = np.clip((0.36 + var + seam_y * 0.55 + seam_x * 0.4 + ry * 0.05 + noise) * 255, 22, 160)
    base_g = np.clip((0.25 + var * 0.8 + seam_y * 0.45 + seam_x * 0.3 + ry * 0.04 + noise) * 255, 16, 125)
    base_b = np.clip((0.20 + var * 0.7 + seam_y * 0.4 + seam_x * 0.25 + ry * 0.03 + noise) * 255, 14, 105)
    rgb = np.stack([base_r, base_g, base_b], axis=-1).astype(np.uint8)
    Image.fromarray(rgb, "RGB").save(out / "balai_shingle_diff.png")

    height = np.clip(0.5 + ry * 0.38 + seam_y * 0.9 + seam_x * 0.45 + var * 0.4, 0, 1)
    _height_to_normal(height, 4.0).save(out / "balai_shingle_nor.png")


def gen_metal_roof(out: Path) -> None:
    size = 512
    rng = np.random.default_rng(202)
    yy, xx = np.mgrid[0:size, 0:size]
    # Crisp corrugated standing-seam spandek/seng ribs along X
    wave = 0.5 + 0.5 * np.sin((xx / size) * 2.0 * math.pi * 24.0)
    panel_seam = np.where((yy % 128) < 4, -0.14, 0.0)
    weather = rng.normal(0.0, 0.02, (size, size))
    # Neutral grayscale so per-building Esri vertex colors tint cleanly!
    val = np.clip((0.76 + wave * 0.22 + panel_seam + weather) * 255, 110, 255).astype(np.uint8)
    Image.fromarray(np.stack([val, val, val], axis=-1), "RGB").save(out / "metal_roof_rib.png")

    height = np.clip(wave * 0.8 + panel_seam * 0.8, 0, 1)
    _height_to_normal(height, 3.6).save(out / "metal_roof_nor.png")


def gen_balai_wing_facade(out: Path) -> None:
    # One structural bay (~4.0m wide x 8.6m tall) repeated across East & West wings
    w, h = 512, 512
    img = Image.new("RGB", (w, h), (242, 243, 240))
    draw = ImageDraw.Draw(img)

    # Lower green foundation curb (#286A38) matching 2025 photo
    draw.rectangle([0, int(h * 0.86), w, h], fill=(40, 106, 56))
    draw.rectangle([0, int(h * 0.84), w, int(h * 0.86)], fill=(212, 214, 208))

    # Subtle cornice shadow at top
    draw.rectangle([0, 0, w, int(h * 0.05)], fill=(208, 210, 206))
    draw.rectangle([0, int(h * 0.05), w, int(h * 0.08)], fill=(228, 229, 224))

    # Flanking white vertical pilasters
    draw.rectangle([0, 0, 34, h], fill=(248, 248, 246))
    draw.rectangle([w - 34, 0, w, h], fill=(248, 248, 246))
    draw.rectangle([34, 0, 42, int(h * 0.84)], fill=(214, 216, 210))
    draw.rectangle([w - 42, 0, w - 34, int(h * 0.84)], fill=(214, 216, 210))

    # Upper & lower 6x4 multi-pane horizontal windows (2.8m W x 1.8m H)
    for y0, y1 in [(int(h * 0.22), int(h * 0.56))]:
        x0, x1 = 70, w - 70
        draw.rectangle([x0 - 8, y0 - 8, x1 + 8, y1 + 8], fill=(225, 227, 222))
        draw.rectangle([x0, y0, x1, y1], fill=(42, 48, 56))
        # Subtle sky reflection gradient across glass panes
        for py in range(y0, y1):
            t = (py - y0) / max(1, y1 - y0)
            c = (int(56 - 20 * t), int(68 - 22 * t), int(84 - 24 * t))
            draw.line([(x0, py), (x1, py)], fill=c)
        # 6 columns x 4 rows white mullions
        for ci in range(1, 6):
            mx = int(x0 + (x1 - x0) * ci / 6)
            draw.rectangle([mx - 3, y0, mx + 3, y1], fill=(240, 242, 238))
        for ri in range(1, 4):
            my = int(y0 + (y1 - y0) * ri / 4)
            draw.rectangle([x0, my - 3, x1, my + 3], fill=(240, 242, 238))
        # Crisp white sill
        draw.rectangle([x0 - 12, y1, x1 + 12, y1 + 12], fill=(250, 250, 248))

    # Subtle louver vent near base below window
    vx0, vx1, vy0, vy1 = 150, w - 150, int(h * 0.67), int(h * 0.78)
    draw.rectangle([vx0, vy0, vx1, vy1], fill=(230, 232, 228))
    for ly in range(vy0 + 8, vy1 - 4, 9):
        draw.line([(vx0 + 6, ly), (vx1 - 6, ly)], fill=(176, 180, 174), width=3)

    img.save(out / "balai_wing_facade.png")


def gen_balai_signs(out: Path) -> None:
    # 1. Freestanding top roof lettering "BALAI KOTA" (RGBA alpha-masked)
    img = Image.new("RGBA", (1024, 220), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    font = _load_font(128, bold=True)
    text = "BALAI KOTA"
    bb = draw.textbbox((0, 0), text, font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    tx, ty = (1024 - tw) // 2, (220 - th) // 2 - 12
    # Thin steel shadow/backing frame
    draw.text((tx + 4, ty + 6), text, font=font, fill=(55, 60, 62, 210))
    draw.text((tx, ty), text, font=font, fill=(252, 252, 250, 255))
    img.save(out / "balai_sign_top.png")

    # 2. Portico canopy fascia "PEMERINTAH KOTA BANJARBARU"
    fascia = Image.new("RGB", (1024, 160), (242, 243, 240))
    fdraw = ImageDraw.Draw(fascia)
    fdraw.rectangle([0, 0, 1024, 10], fill=(215, 217, 212))
    fdraw.rectangle([0, 146, 1024, 160], fill=(198, 200, 194))
    ffont = _load_font(54, bold=True)
    ftext = "PEMERINTAH KOTA BANJARBARU"
    fbb = fdraw.textbbox((0, 0), ftext, font=ffont)
    ftw, fth = fbb[2] - fbb[0], fbb[3] - fbb[1]
    ftx, fty = (1024 - ftw) // 2, (160 - fth) // 2 - 6
    fdraw.text((ftx + 2, fty + 2), ftext, font=ffont, fill=(135, 140, 146))
    fdraw.text((ftx, fty), ftext, font=ffont, fill=(198, 204, 210))
    fascia.save(out / "balai_sign_canopy.png")

    # 3. Stylized Lambang Kota Banjarbaru shield emblem
    emb = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    ed = ImageDraw.Draw(emb)
    shield = [(110, 82), (402, 82), (392, 310), (256, 442), (120, 310)]
    ed.polygon(shield, fill=(229, 184, 34, 255), outline=(92, 70, 14, 255))
    inner = [(128, 128), (384, 128), (376, 300), (256, 418), (136, 300)]
    ed.polygon(inner, fill=(192, 42, 42, 255))
    # Lower green & blue heraldic fields
    ed.polygon([(140, 260), (372, 260), (366, 300), (256, 410), (146, 300)], fill=(36, 122, 62, 255))
    # Central white diamond / star motif
    ed.polygon([(256, 165), (308, 240), (256, 315), (204, 240)], fill=(246, 244, 232, 255))
    ed.ellipse([232, 216, 280, 264], fill=(229, 184, 34, 255))
    # Top black banner "BANJAR BARU"
    ed.rectangle([104, 52, 408, 118], fill=(26, 28, 30, 255), outline=(229, 184, 34, 255), width=5)
    efont = _load_font(40, bold=True)
    ebb = ed.textbbox((0, 0), "BANJAR BARU", font=efont)
    ed.text(((512 - (ebb[2] - ebb[0])) // 2, 60), "BANJAR BARU", font=efont, fill=(248, 244, 232, 255))
    # Bottom motto scroll
    ed.rectangle([90, 416, 422, 466], fill=(38, 116, 56, 255), outline=(229, 184, 34, 255), width=4)
    mfont = _load_font(28, bold=True)
    mbb = ed.textbbox((0, 0), "GAWI SABARAAN", font=mfont)
    ed.text(((512 - (mbb[2] - mbb[0])) // 2, 426), "GAWI SABARAAN", font=mfont, fill=(252, 232, 110, 255))
    emb.save(out / "balai_emblem.png")

    # 4. Grand entrance stairs with iconic black-and-white center runner (4 black / 3 white)
    stairs = Image.new("RGB", (512, 256), (236, 238, 235))
    sd = ImageDraw.Draw(stairs)
    # Center runner occupies middle 42% of width
    rx0, rx1 = int(512 * 0.29), int(512 * 0.71)
    band = (rx1 - rx0) / 7.0
    for i in range(7):
        col = (28, 30, 32) if i % 2 == 0 else (238, 240, 236)
        sd.rectangle([int(rx0 + i * band), 0, int(rx0 + (i + 1) * band), 256], fill=col)
    # Step riser horizontal shadow lines
    for i in range(7):
        y = int(i * 256 / 7)
        sd.rectangle([0, y, 512, y + 6], fill=(160, 162, 158))
    stairs.save(out / "balai_stairs.png")


def gen_bangkal_leaf(out: Path) -> None:
    # Champagne-gold laser-cut Bangkal leaf filigree (RGBA alpha-masked, 1024x1024)
    size = 1024
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)

    # Organic broad oval-cordate leaf outline (tip upper-right, stem lower-left)
    pts: list[tuple[float, float]] = []
    for i in range(120):
        t = (i / 120.0) * 2.0 * math.pi
        # Elongated rounded leaf with gently tapered tip
        u = math.cos(t)
        v = math.sin(t)
        width = 0.56 * (1.0 - 0.22 * u) * (1.0 - 0.12 * u * u)
        px = 0.50 + u * 0.43
        py = 0.52 + v * width * 0.72
        pts.append((px * size, py * size))
    md.polygon(pts, fill=255)

    # Cut organic vein filigree windows between radiating secondary ribs
    num_ribs = 7
    for side in (-1, 1):
        for ri in range(num_ribs):
            t0 = -0.58 + ri * 0.18
            cx = (0.50 + t0 * 0.36) * size
            cy = (0.52 + side * 0.18) * size
            rx = (0.048 - abs(t0) * 0.022) * size
            ry = (0.145 - abs(t0) * 0.055) * size
            # Create cutout ellipse slightly tilted
            cell = Image.new("L", (size, size), 0)
            cd = ImageDraw.Draw(cell)
            cd.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
            cell = cell.rotate(side * (-26 - ri * 4), center=(cx, cy))
            arr_m = np.array(mask)
            arr_c = np.array(cell)
            arr_m[arr_c > 128] = 0
            mask = Image.fromarray(arr_m, "L")

    # Small inner secondary cutouts near edge for authentic lacework look
    md = ImageDraw.Draw(mask)
    for side in (-1, 1):
        for ri in range(5):
            t0 = -0.36 + ri * 0.18
            cx = (0.50 + t0 * 0.32) * size
            cy = (0.52 + side * 0.33) * size
            md.ellipse([cx - 18, cy - 22, cx + 18, cy + 22], fill=0)

    # Restore central strong midrib spine & outer rim border
    md.line([(size * 0.08, size * 0.52), (size * 0.92, size * 0.52)], fill=255, width=24)
    md.polygon(pts, outline=255, width=26)

    # Champagne-gold metallic color gradient (#C9A46B -> #DFBE86)
    yy, xx = np.mgrid[0:size, 0:size]
    grad = np.clip(0.86 + 0.16 * np.sin((xx + yy) / 140.0), 0.72, 1.05)
    r = np.clip(208 * grad, 0, 255).astype(np.uint8)
    g = np.clip(170 * grad, 0, 255).astype(np.uint8)
    b = np.clip(110 * grad, 0, 255).astype(np.uint8)
    a = np.array(mask, dtype=np.uint8)
    rgba = np.stack([r, g, b, a], axis=-1)
    Image.fromarray(rgba, "RGBA").save(out / "bangkal_leaf.png")


def gen_tugu_sign(out: Path) -> None:
    img = Image.new("RGBA", (1024, 300), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    f_top = _load_font(62, bold=True)
    f_bot = _load_font(154, bold=True)
    t1 = "SELAMAT DATANG DI"
    t2 = "Banjarbaru"
    b1 = draw.textbbox((0, 0), t1, font=f_top)
    b2 = draw.textbbox((0, 0), t2, font=f_bot)
    x1 = (1024 - (b1[2] - b1[0])) // 2
    x2 = (1024 - (b2[2] - b2[0])) // 2
    # Subtle dark bevel behind 3D letters
    draw.text((x1 + 3, 28), t1, font=f_top, fill=(65, 42, 34, 210))
    draw.text((x1, 24), t1, font=f_top, fill=(255, 253, 248, 255))
    draw.text((x2 + 5, 108), t2, font=f_bot, fill=(65, 42, 34, 220))
    draw.text((x2, 102), t2, font=f_bot, fill=(255, 255, 255, 255))
    img.save(out / "tugu_sign_welcome.png")


def gen_curb_checkered(out: Path) -> None:
    w, h = 512, 128
    img = Image.new("RGB", (w, h), (234, 234, 230))
    draw = ImageDraw.Draw(img)
    # 4 alternating black/white segments across repeat tile
    seg = w // 4
    for i in range(4):
        if i % 2 == 0:
            draw.rectangle([i * seg, 0, (i + 1) * seg, h], fill=(30, 32, 34))
    # Subtle concrete weathering noise
    arr = np.array(img, dtype=np.float32)
    rng = np.random.default_rng(303)
    arr = np.clip(arr + rng.normal(0, 5.5, arr.shape), 14, 248).astype(np.uint8)
    Image.fromarray(arr, "RGB").save(out / "curb_checkered.png")


def gen_murjani_textures(out: Path) -> None:
    rng = np.random.default_rng(404)

    # 1. Northern open plaza dark charcoal asphalt (#3B3E42 / #46494D) with faint ceremonial grid
    ps = 512
    base = rng.normal(66, 6.5, (ps, ps))
    base = np.clip(base, 44, 92)
    arr = np.stack([base * 0.98, base * 1.0, base * 1.04], axis=-1).astype(np.uint8)
    plaza = Image.fromarray(arr, "RGB")
    pd = ImageDraw.Draw(plaza)
    for g in range(64, ps, 128):
        pd.line([(g, 0), (g, ps)], fill=(96, 98, 102), width=2)
        pd.line([(0, g), (ps, g)], fill=(96, 98, 102), width=2)
    plaza.save(out / "murjani_plaza.png")

    # 2. Southern football field (natural green turf + worn central dirt patches + white markings)
    fw, fh = 512, 1024
    yy, xx = np.mgrid[0:fh, 0:fw]
    stripe = ((yy // 64) % 2).astype(np.float32) * 0.045
    noise = rng.normal(0.0, 0.032, (fh, fw))
    # Authentic worn brown-ochre dirt patch around center circle and goal mouths
    cx, cy = fw * 0.5, fh * 0.5
    d_center = np.exp(-(((xx - cx) / 95.0) ** 2 + ((yy - cy) / 145.0) ** 2))
    d_top = np.exp(-(((xx - cx) / 70.0) ** 2 + ((yy - 115.0) / 55.0) ** 2))
    d_bot = np.exp(-(((xx - cx) / 70.0) ** 2 + ((yy - (fh - 115.0)) / 55.0) ** 2))
    dirt = np.clip((d_center * 0.52 + d_top * 0.65 + d_bot * 0.65), 0.0, 0.78)

    gr = (0.31 + stripe + noise) * (1 - dirt) + 0.49 * dirt
    gg = (0.47 + stripe * 1.15 + noise) * (1 - dirt) + 0.39 * dirt
    gb = (0.19 + stripe * 0.5 + noise) * (1 - dirt) + 0.24 * dirt
    pitch = Image.fromarray(
        np.stack([np.clip(gr * 255, 0, 255), np.clip(gg * 255, 0, 255), np.clip(gb * 255, 0, 255)], axis=-1).astype(np.uint8),
        "RGB",
    )
    pitch = pitch.filter(ImageFilter.GaussianBlur(radius=0.6))
    fd = ImageDraw.Draw(pitch)
    line_col = (232, 236, 228)
    m = 34
    fd.rectangle([m, m, fw - m, fh - m], outline=line_col, width=5)
    fd.line([(m, fh // 2), (fw - m, fh // 2)], fill=line_col, width=5)
    fd.ellipse([fw // 2 - 74, fh // 2 - 74, fw // 2 + 74, fh // 2 + 74], outline=line_col, width=5)
    # Penalty boxes
    fd.rectangle([fw // 2 - 120, m, fw // 2 + 120, m + 125], outline=line_col, width=5)
    fd.rectangle([fw // 2 - 52, m, fw // 2 + 52, m + 46], outline=line_col, width=4)
    fd.rectangle([fw // 2 - 120, fh - m - 125, fw // 2 + 120, fh - m], outline=line_col, width=5)
    fd.rectangle([fw // 2 - 52, fh - m - 46, fw // 2 + 52, fh - m], outline=line_col, width=4)
    pitch.save(out / "murjani_pitch.png")

    # 3. White tubular steel + galvanized chain-link fence (RGBA alpha-masked)
    fc = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    fcd = ImageDraw.Draw(fc)
    # Diamond chain-link wire mesh
    step = 28
    wire = (182, 190, 196, 210)
    for k in range(-512, 1024, step):
        fcd.line([(k, 0), (k + 512, 512)], fill=wire, width=2)
        fcd.line([(k, 512), (k + 512, 0)], fill=wire, width=2)
    # White tubular steel posts & 4 lower horizontal rails matching 2025 Sepakbola photo
    white_steel = (232, 234, 230, 255)
    fcd.rectangle([0, 0, 24, 512], fill=white_steel)
    fcd.rectangle([488, 0, 512, 512], fill=white_steel)
    for ry in [8, 252, 318, 378, 438, 494]:
        fcd.rectangle([0, ry, 512, ry + 14], fill=white_steel)
    fc.save(out / "murjani_fence.png")

    # 4. Signage board "LAPANGAN SEPAKBOLA DR. MURJANI"
    sb = Image.new("RGB", (512, 256), (242, 244, 240))
    sbd = ImageDraw.Draw(sb)
    sbd.rectangle([8, 8, 504, 248], outline=(42, 92, 56), width=8)
    f1 = _load_font(42, bold=True)
    f2 = _load_font(54, bold=True)
    for text, fnt, y in [
        ("LAPANGAN", f1, 36),
        ("SEPAKBOLA", f1, 88),
        ("DR. MURJANI", f2, 152),
    ]:
        bb = sbd.textbbox((0, 0), text, font=fnt)
        sbd.text(((512 - (bb[2] - bb[0])) // 2, y), text, font=fnt, fill=(38, 34, 30))
    sb.save(out / "murjani_sign.png")


def gen_city_facades(out: Path) -> None:
    # 1. Ruko / civic multi-story facade (neutral cream base tinted slightly per building)
    w, h = 512, 512
    ruko = Image.new("RGB", (w, h), (226, 224, 218))
    rd = ImageDraw.Draw(ruko)
    # Ground floor colonnade / dark shopfront roller doors
    rd.rectangle([0, 340, w, h], fill=(198, 196, 188))
    for i in range(4):
        x0 = 24 + i * 124
        rd.rectangle([x0, 368, x0 + 96, h - 10], fill=(58, 66, 74))
        for ry in range(384, h - 16, 16):
            rd.line([(x0 + 4, ry), (x0 + 92, ry)], fill=(78, 86, 94), width=2)
    # Floor divider ledges
    rd.rectangle([0, 162, w, 178], fill=(242, 240, 234))
    rd.rectangle([0, 330, w, 348], fill=(242, 240, 234))
    # Upper floor dark recessed windows with awnings
    for fy in [42, 212]:
        for i in range(4):
            x0 = 32 + i * 124
            rd.rectangle([x0 - 4, fy - 12, x0 + 84, fy], fill=(166, 170, 164))
            rd.rectangle([x0, fy, x0 + 80, fy + 86], fill=(44, 56, 68))
            rd.rectangle([x0 + 38, fy, x0 + 42, fy + 86], fill=(230, 232, 228))
            rd.rectangle([x0, fy + 40, x0 + 80, fy + 44], fill=(230, 232, 228))
    ruko.save(out / "ruko_facade.png")

    # 2. Residential Indonesian house plaster facade (clean neutral base tinted per house)
    house = Image.new("RGB", (512, 256), (232, 228, 220))
    hd = ImageDraw.Draw(house)
    # Subtle eave shadow at top & plinth band at bottom
    hd.rectangle([0, 0, w, 26], fill=(192, 188, 180))
    hd.rectangle([0, 218, w, 256], fill=(168, 164, 156))
    for i in range(3):
        x0 = 42 + i * 164
        hd.rectangle([x0, 74, x0 + 88, 176], fill=(48, 56, 64))
        hd.rectangle([x0 + 42, 74, x0 + 46, 176], fill=(228, 226, 220))
        hd.rectangle([x0 - 6, 66, x0 + 94, 74], fill=(210, 206, 198))
    house.save(out / "house_facade.png")


def generate_all() -> Path:
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    gen_balai_shingle(TEX_DIR)
    gen_metal_roof(TEX_DIR)
    gen_balai_wing_facade(TEX_DIR)
    gen_balai_signs(TEX_DIR)
    gen_bangkal_leaf(TEX_DIR)
    gen_tugu_sign(TEX_DIR)
    gen_curb_checkered(TEX_DIR)
    gen_murjani_textures(TEX_DIR)
    gen_city_facades(TEX_DIR)
    print(f"[textures] generated bespoke PBR textures -> {TEX_DIR}")
    return TEX_DIR


if __name__ == "__main__":
    generate_all()
