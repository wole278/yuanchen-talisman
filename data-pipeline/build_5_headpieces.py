import os
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt, binary_closing

REPO = r"e:\github\projects\yuanchen-talisman"
OUT_DIR = os.path.join(REPO, "web", "public", "assets", "headpieces")
QC_DIR = os.path.join(REPO, "data-pipeline", "qc_sheets")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(QC_DIR, exist_ok=True)

# Unified canonical canvas: W=720, H=1260
# Rectangular plaque body sits strictly at x=[120..600] (w=480), y=[240..1180] (h=940) -> 34mm x 66mm total feel
# Inner recessed carving panel sits strictly at x=[156..564] (w=408), y=[276..1144] (h=868)
# Cord passes cleanly through top center x=360, y=170 (or hidden top bullnose at y=240 for Zigang)
W, H = 720, 1260
CX = W // 2  # 360
BODY_L, BODY_R = 120, 600
BODY_T, BODY_B = 246, 1180
INNER_L, INNER_R = 156, 564
INNER_T, INNER_B = 282, 1144


def build_base_body(corner_style="notched"):
    """Return body_mask (bool), border_relief (float 0..1), inner_mask (bool)."""
    yy, xx = np.mgrid[0:H, 0:W]
    im = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(im)

    if corner_style == "notched":
        # Classical Chinese jade plaque with subtle rounded/notched sea-crab corners (委角/海棠角)
        r = 22
        d.rounded_rectangle([BODY_L, BODY_T, BODY_R, BODY_B], radius=r, fill=255)
    else:
        # Zigang sleek rounded corner plaque (slightly taller clean body)
        d.rounded_rectangle([BODY_L, BODY_T - 44, BODY_R, BODY_B], radius=28, fill=255)

    body_mask = np.array(im) > 127

    # Inner recessed panel mask
    im_in = Image.new("L", (W, H), 0)
    di = ImageDraw.Draw(im_in)
    top_in = (INNER_T - 38) if corner_style == "zigang" else INNER_T
    di.rounded_rectangle([INNER_L, top_in, INNER_R, INNER_B], radius=12, fill=255)
    inner_mask = np.array(im_in) > 127

    # Smooth 3D pillow bevel for the outer body & crisp raised frame around recessed inner panel
    dist_out = distance_transform_edt(body_mask)
    bevel = np.sin(np.clip(dist_out / 26.0, 0.0, 1.0) * (math.pi / 2.0))

    # Inner wall transition (drops cleanly from frame height 0.92 down to recessed floor 0.52)
    dist_in = distance_transform_edt(inner_mask)
    recess_drop = np.sin(np.clip(dist_in / 11.0, 0.0, 1.0) * (math.pi / 2.0))

    # Subtle inner hairline accent groove for Zigang double-border elegance
    height = bevel * 0.92 - recess_drop * 0.34
    if corner_style == "zigang":
        im_g = Image.new("L", (W, H), 0)
        ImageDraw.Draw(im_g).rounded_rectangle(
            [INNER_L - 10, top_in - 10, INNER_R + 10, INNER_B + 10], radius=16, outline=255, width=4
        )
        groove = gaussian_filter((np.array(im_g) > 100).astype(np.float32), sigma=1.4)
        height -= groove * 0.14

    height = np.where(body_mask, np.clip(height, 0.0, 1.0), 0.0)
    return body_mask, height, inner_mask


def mirror_symmetric(arr):
    """Enforce exact bilateral mirror symmetry around x = CX."""
    left = arr[:, :CX]
    return np.concatenate([left, left[:, ::-1]], axis=1)


def draw_scroll_spiral(draw, cx, cy, r_outer, turns=1.35, start_ang=0.0, width=18, direction=1):
    """Draw a smooth volumetric carved Chinese cloud / dragon scroll spiral."""
    pts = []
    steps = 60
    for i in range(steps + 1):
        t = i / steps
        ang = start_ang + direction * t * turns * 2 * math.pi
        r = r_outer * (1.0 - 0.72 * t)
        pts.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))
    for i in range(len(pts) - 1):
        w = max(6, int(width * (1.0 - 0.45 * (i / len(pts)))))
        draw.line([pts[i], pts[i + 1]], fill=255, width=w)
        r_cap = w // 2
        draw.ellipse([pts[i][0] - r_cap, pts[i][1] - r_cap, pts[i][0] + r_cap, pts[i][1] + r_cap], fill=255)


def build_headpiece_relief(head_type):
    """
    Build sculpted 3D headpiece silhouette + bas-relief detail height (0..1) above BODY_T=246.
    Returns: head_mask (bool), head_height (float 0..1), cord_hole_y (int)
    """
    if head_type == "T05_zigang":
        # Minimalist Zigang plaque: no protruding headpiece, hidden top-edge bullnose cord hole
        return np.zeros((H, W), dtype=bool), np.zeros((H, W), dtype=np.float32), BODY_T - 44

    # Draw left half (x <= 360) then mirror symmetrically for 100% geometric perfection
    sil = Image.new("L", (W, H), 0)
    ds = ImageDraw.Draw(sil)
    carv = Image.new("L", (W, H), 0)
    dc = ImageDraw.Draw(carv)
    holes = Image.new("L", (W, H), 0)
    dh = ImageDraw.Draw(holes)

    cord_y = 172

    if head_type == "T01_cloud":
        # Classical symmetrical Ruyi Cloud Scroll Headpiece (如意卷云牌头)
        # Outer arched cloud silhouette
        ds.ellipse([CX - 95, 118, CX + 95, 290], fill=255)      # central arch dome
        ds.ellipse([CX - 165, 152, CX - 45, 268], fill=255)     # mid cloud lobe
        ds.ellipse([CX - 222, 186, CX - 118, 268], fill=255)    # outer wing cloud lobe
        ds.rectangle([CX - 205, 224, CX, BODY_T + 14], fill=255)

        # Pierced eyelets (central cord hole + delicate symmetrical cloud cutouts)
        dh.ellipse([CX - 28, 158, CX + 28, 228], fill=255)      # central cord arch hole
        dh.ellipse([CX - 122, 208, CX - 92, 234], fill=255)     # left cloud cutout
        dh.ellipse([CX - 178, 224, CX - 154, 242], fill=255)    # outer small cutout

        # Sculpted bas-relief cloud curls on surface
        draw_scroll_spiral(dc, CX - 72, 184, 38, turns=1.25, start_ang=-0.6, width=18, direction=-1)
        draw_scroll_spiral(dc, CX - 144, 206, 30, turns=1.2, start_ang=0.2, width=16, direction=-1)
        draw_scroll_spiral(dc, CX - 192, 226, 20, turns=1.1, start_ang=0.6, width=13, direction=-1)
        dc.arc([CX - 54, 128, CX + 54, 230], start=195, end=345, fill=255, width=16)

    elif head_type == "T02_taiji_cloud":
        # Taiji Xuanzhu & Flowing Cloud Headpiece (太极玄珠云牌头)
        # Central sacred ring-bi / pearl arch flanked by sweeping Daoist clouds
        ds.ellipse([CX - 82, 102, CX + 82, 266], fill=255)      # circular Bi / Xuanzhu ring
        ds.ellipse([CX - 172, 162, CX - 56, 266], fill=255)     # flanking cloud
        ds.ellipse([CX - 226, 198, CX - 128, 268], fill=255)    # outer tail cloud
        ds.rectangle([CX - 208, 226, CX, BODY_T + 14], fill=255)

        # Clean central circular Bi perforation (玄珠环璧孔) + side cloud apertures
        dh.ellipse([CX - 34, 148, CX + 34, 216], fill=255)
        dh.ellipse([CX - 134, 210, CX - 102, 236], fill=255)
        cord_y = 152

        # Raised circular Bi bead rim + yin-yang wave clouds
        dc.ellipse([CX - 66, 118, CX + 66, 250], outline=255, width=18)
        dc.ellipse([CX - 50, 134, CX + 50, 234], outline=180, width=6)
        draw_scroll_spiral(dc, CX - 115, 198, 34, turns=1.2, start_ang=-0.3, width=16, direction=-1)
        draw_scroll_spiral(dc, CX - 182, 222, 24, turns=1.15, start_ang=0.5, width=14, direction=-1)

    elif head_type == "T03_chi_dragon":
        # Archaic Jade Twin Chi-Dragons Guarding Pearl (古玉双螭捧珠牌头)
        # Dignified arched Han-style twin dragon crest with central pearl ring
        ds.ellipse([CX - 68, 114, CX + 68, 246], fill=255)      # central pearl arch
        ds.polygon([(CX - 56, 148), (CX - 138, 136), (CX - 206, 174), (CX - 224, 246), (CX - 40, 256)], fill=255)
        ds.ellipse([CX - 178, 132, CX - 86, 214], fill=255)     # dragon arched back
        ds.ellipse([CX - 228, 182, CX - 148, 260], fill=255)    # dragon coiled tail
        ds.rectangle([CX - 216, 224, CX, BODY_T + 14], fill=255)

        dh.ellipse([CX - 28, 152, CX + 28, 214], fill=255)      # central eyelet
        dh.ellipse([CX - 120, 192, CX - 82, 226], fill=255)     # under-dragon openwork
        dh.ellipse([CX - 184, 216, CX - 156, 238], fill=255)    # tail openwork
        cord_y = 158

        # Sculpted archaic C-scroll Chi dragon head, spine & coiled tail
        dc.arc([CX - 54, 124, CX + 54, 228], start=185, end=355, fill=255, width=16)
        # Dragon head facing center pearl
        dc.ellipse([CX - 104, 148, CX - 60, 188], fill=255)
        # Sweeping archaic dragon body spine
        dc.line([(CX - 94, 160), (CX - 138, 154), (CX - 172, 182), (CX - 196, 220)], fill=255, width=20)
        draw_scroll_spiral(dc, CX - 188, 212, 28, turns=1.25, start_ang=0.8, width=15, direction=1)
        draw_scroll_spiral(dc, CX - 124, 176, 22, turns=1.0, start_ang=-0.4, width=14, direction=-1)

    elif head_type == "T04_baoping":
        # Auspicious Lingzhi & Treasure Vase / Lotus Headpiece (灵芝宝瓶牌头)
        # Graceful symmetrical vase/lotus-petal crest (especially refined for feminine/longevity designs)
        # Central lotus-vase neck & lotus crown
        ds.ellipse([CX - 62, 100, CX + 62, 224], fill=255)      # top vase lip / lotus bud
        ds.polygon([(CX - 48, 165), (CX - 115, 190), (CX - 140, 254), (CX, 256)], fill=255)
        # Flanking graceful lotus petals / Lingzhi leaves
        ds.ellipse([CX - 160, 168, CX - 66, 256], fill=255)
        ds.ellipse([CX - 210, 198, CX - 126, 262], fill=255)
        ds.rectangle([CX - 198, 226, CX, BODY_T + 14], fill=255)

        dh.ellipse([CX - 24, 138, CX + 24, 198], fill=255)      # graceful vase-mouth cord eyelet
        dh.ellipse([CX - 108, 214, CX - 80, 236], fill=255)     # lotus leaf openwork
        cord_y = 148

        # Carved lotus petals & Lingzhi cap veins
        dc.ellipse([CX - 48, 114, CX + 48, 214], outline=255, width=16)
        dc.arc([CX - 150, 176, CX - 68, 250], start=180, end=350, fill=255, width=16)
        draw_scroll_spiral(dc, CX - 118, 202, 26, turns=1.1, start_ang=-0.3, width=15, direction=-1)
        draw_scroll_spiral(dc, CX - 172, 224, 20, turns=1.1, start_ang=0.4, width=13, direction=-1)

    sil_m = mirror_symmetric(np.array(sil) > 127)
    hole_m = mirror_symmetric(np.array(holes) > 127)
    carv_m = mirror_symmetric(np.array(carv, dtype=np.float32) / 255.0)

    head_mask = sil_m & (~hole_m)
    head_mask = binary_closing(head_mask, iterations=1)

    # Volumetric 3D dome height for headpiece + crisp carved relief scrolls on top
    dist_h = distance_transform_edt(head_mask)
    base_dome = np.sin(np.clip(dist_h / 22.0, 0.0, 1.0) * (math.pi / 2.0)) * 0.72
    carv_smooth = gaussian_filter(carv_m, sigma=2.6)
    head_height = np.where(head_mask, np.clip(base_dome + carv_smooth * 0.28, 0.0, 1.0), 0.0)
    return head_mask, head_height, cord_y


def save_headpiece_pack(head_id):
    style = "zigang" if head_id == "T05_zigang" else "notched"
    body_mask, body_h, inner_mask = build_base_body(style)
    head_mask, head_h, cord_y = build_headpiece_relief(head_id)

    full_mask = body_mask | head_mask
    # Blend head smoothly into top shoulder of body
    full_h = np.maximum(body_h, head_h)
    full_h = gaussian_filter(full_h, sigma=1.1) * full_mask

    # Soft anti-aliased silhouette alpha
    alpha = np.clip(gaussian_filter(full_mask.astype(np.float32), sigma=0.8), 0.0, 1.0)

    # Encode into compact RGBA data map:
    # R = 3D relief height (0..255)
    # G = inner recessed panel mask (0 or 255, feathered)
    # B = headpiece vs body zone (255=headpiece, 0=body)
    # A = silhouette alpha (0..255)
    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    rgba[:, :, 0] = np.clip(full_h * 255.0, 0, 255).astype(np.uint8)
    rgba[:, :, 1] = np.clip(gaussian_filter(inner_mask.astype(np.float32), sigma=1.0) * 255.0, 0, 255).astype(np.uint8)
    rgba[:, :, 2] = np.where(head_mask & (~body_mask), 255, 0).astype(np.uint8)
    rgba[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)

    out_p = os.path.join(OUT_DIR, f"{head_id}.png")
    Image.fromarray(rgba, mode="RGBA").save(out_p)
    print(f"Saved headpiece map: {out_p} (cord_y={cord_y})")
    return full_h, alpha, cord_y


def render_preview_sheet(results):
    """Quick 5-up shaded jade preview of all 5 headpieces for visual inspection."""
    tw, th, pad = 280, 490, 24
    sheet = Image.new("RGB", (5 * tw + 6 * pad, th + 2 * pad + 40), (242, 240, 235))
    draw = ImageDraw.Draw(sheet)
    from PIL import ImageFont
    font = ImageFont.truetype(r"C:\Windows\Fonts\STKAITI.TTF", 24)

    names = [
        ("T01_cloud", "T01 如意卷云"),
        ("T02_taiji_cloud", "T02 太极玄珠云"),
        ("T03_chi_dragon", "T03 古玉双螭"),
        ("T04_baoping", "T04 灵芝宝瓶"),
        ("T05_zigang", "T05 子冈委角"),
    ]
    L = np.array([-0.60, -0.58, 0.55], dtype=np.float32); L /= np.linalg.norm(L)
    for idx, (hid, label) in enumerate(names):
        full_h, alpha, _ = results[hid]
        gy, gx = np.gradient(full_h)
        nx, ny, nz = -gx * 9.0, -gy * 9.0, np.ones_like(gx)
        nl = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
        ndotl = np.clip((nx / nl) * L[0] + (ny / nl) * L[1] + (nz / nl) * L[2], 0, 1)
        # Soft celadon jade test shading
        base = np.zeros((H, W, 3), dtype=np.float32)
        base[:, :, 0] = 110 + 95 * ndotl
        base[:, :, 1] = 132 + 95 * ndotl
        base[:, :, 2] = 114 + 85 * ndotl
        bg = np.full((H, W, 3), 242.0, dtype=np.float32)
        comp = bg * (1 - alpha[:, :, None]) + base * alpha[:, :, None]
        im = Image.fromarray(np.clip(comp, 0, 255).astype(np.uint8)).resize((tw, th), Image.Resampling.BICUBIC)
        px, py = pad + idx * (tw + pad), pad
        sheet.paste(im, (px, py))
        draw.text((px + 55, py + th + 8), label, fill=(40, 40, 40), font=font)

    out_q = os.path.join(QC_DIR, "qc_5_headpieces.jpg")
    sheet.save(out_q, quality=92)
    print("Saved 5 headpieces QC preview:", out_q)


if __name__ == "__main__":
    ids = ["T01_cloud", "T02_taiji_cloud", "T03_chi_dragon", "T04_baoping", "T05_zigang"]
    res = {}
    for hid in ids:
        res[hid] = save_headpiece_pack(hid)
    render_preview_sheet(res)
