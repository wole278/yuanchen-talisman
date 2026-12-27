import os
import numpy as np
from PIL import Image
from scipy.ndimage import (
    gaussian_filter,
    binary_opening,
    binary_closing,
    binary_fill_holes,
    label,
)

BASE = r"C:\Users\wole2\.gemini\antigravity\brain\ad9d286c-e97e-472a-ad67-bd98e49f1192"
OUT_BLANKS = r"e:\github\projects\yuanchen-talisman\web\public\assets\blanks"
os.makedirs(OUT_BLANKS, exist_ok=True)

BLACK_FRONT = os.path.join(BASE, "black_hetian_jade_talisman_pendant_front_v2_1798278990768.jpg")
BLACK_BACK = os.path.join(BASE, "hetian_black_jade_pendant_back_1798278928657.jpg")
DUCK_FRONT = os.path.join(BASE, "jade_pendant_scheme_b_1798278505090.jpg")
DUCK_BACK = os.path.join(BASE, "jade_pendant_scheme_b_back_1798278935954.jpg")


def solve_homography(src_pts, dst_pts):
    A, b = [], []
    for (u, v), (x, y) in zip(src_pts, dst_pts):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        b.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y])
        b.append(v)
    h = np.linalg.solve(np.array(A, dtype=np.float64), np.array(b, dtype=np.float64))
    return np.array([[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1.0]], dtype=np.float64)


def fit_smooth_plane_rgb(img_arr, ring_mask):
    H, W, _ = img_arr.shape
    ys, xs = np.where(ring_mask)
    xn = (xs - W / 2.0) / (W / 2.0)
    yn = (ys - H / 2.0) / (H / 2.0)
    X = np.column_stack([np.ones_like(xn), xn, yn, xn * xn, xn * yn, yn * yn])
    yy, xx = np.mgrid[0:H, 0:W]
    xxn = (xx - W / 2.0) / (W / 2.0)
    yyn = (yy - H / 2.0) / (H / 2.0)
    plane = np.zeros_like(img_arr, dtype=np.float32)
    for c in range(3):
        vals = img_arr[ys, xs, c].astype(np.float32)
        lo, hi = np.percentile(vals, [18, 82])
        good = (vals >= lo) & (vals <= hi)
        coef, _, _, _ = np.linalg.lstsq(X[good], vals[good], rcond=None)
        plane[:, :, c] = (
            coef[0] + coef[1] * xxn + coef[2] * yyn
            + coef[3] * xxn * xxn + coef[4] * xxn * yyn + coef[5] * yyn * yyn
        )
    return np.clip(plane, 0, 255)


def fit_smooth_scalar_plane(lum, ring_mask):
    H, W = lum.shape
    ys, xs = np.where(ring_mask)
    xn = (xs - W / 2.0) / (W / 2.0)
    yn = (ys - H / 2.0) / (H / 2.0)
    X = np.column_stack([np.ones_like(xn), xn, yn, xn * xn, xn * yn, yn * yn])
    vals = lum[ys, xs].astype(np.float32)
    lo, hi = np.percentile(vals, [18, 82])
    good = (vals >= lo) & (vals <= hi)
    coef, _, _, _ = np.linalg.lstsq(X[good], vals[good], rcond=None)
    yy, xx = np.mgrid[0:H, 0:W]
    xxn = (xx - W / 2.0) / (W / 2.0)
    yyn = (yy - H / 2.0) / (H / 2.0)
    return coef[0] + coef[1] * xxn + coef[2] * yyn + coef[3] * xxn * xxn + coef[4] * xxn * yyn + coef[5] * yyn * yyn


def clean_inner_panel_rgb(base_path, quad_dst, is_back=False, seed=42):
    img = np.array(Image.open(base_path).convert("RGB"), dtype=np.float32)
    H, W, _ = img.shape
    PW, PH = 640, 1152
    H_inv = solve_homography([(0, 0), (PW - 1, 0), (PW - 1, PH - 1), (0, PH - 1)], quad_dst)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
    denom = H_inv[2, 0] * xx + H_inv[2, 1] * yy + H_inv[2, 2]
    u = (H_inv[0, 0] * xx + H_inv[0, 1] * yy + H_inv[0, 2]) / denom
    v = (H_inv[1, 0] * xx + H_inv[1, 1] * yy + H_inv[1, 2]) / denom
    inside = (u >= 0) & (u <= PW - 1) & (v >= 0) & (v <= PH - 1)
    edge_dist = np.minimum(np.minimum(u, (PW - 1) - u), np.minimum(v, (PH - 1) - v))
    panel_alpha = np.clip((edge_dist - 4.0) / 16.0, 0.0, 1.0) * inside
    ring_mask = inside & (edge_dist >= 6.0) & (edge_dist <= (44.0 if is_back else 30.0))

    jade_ground = fit_smooth_plane_rgb(img, ring_mask)
    rng = np.random.default_rng(seed)
    fine = rng.normal(0.0, 1.35, (H, W, 1)).astype(np.float32)
    cloud = gaussian_filter(rng.normal(0.0, 1.0, (H, W)).astype(np.float32), sigma=30)
    cloud = (cloud / (np.std(cloud) + 1e-6))[:, :, None] * 2.5
    clean = img * (1.0 - panel_alpha[:, :, None]) + np.clip(jade_ground + fine + cloud, 0, 255) * panel_alpha[:, :, None]
    return clean, panel_alpha


def extract_black_plaque_mask(img_rgb, is_front=True):
    H, W, _ = img_rgb.shape
    r, g, b = img_rgb[:, :, 0], img_rgb[:, :, 1], img_rgb[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    is_red_cord = (r - g) > 13.0
    yy, xx = np.mgrid[0:H, 0:W]
    roi = ((xx >= 215) & (xx <= 645) & (yy >= 245) & (yy <= 1020)) if is_front else ((xx >= 205) & (xx <= 655) & (yy >= 210) & (yy <= 1015))
    cand = roi & (~is_red_cord) & (lum < 178.0) & ((r - g) < 10.0)
    warm_bg = ((r - b) > 9.0) & (lum > 72.0)
    bright_stone = (lum > 152.0) & (yy < 360) & ((r - b) > 4.0)
    cand = binary_opening(cand & (~warm_bg) & (~bright_stone), iterations=1)
    labeled, _ = label(cand)
    sizes = np.bincount(labeled.ravel()); sizes[0] = 0
    mask = labeled == int(np.argmax(sizes))
    body_filled = binary_fill_holes(mask)
    small_holes = body_filled & (~mask)
    hole_is_bg = ((r - b) > 8.0) & (lum > 90.0) & (yy < 345)
    mask = binary_closing(mask | (small_holes & (~hole_is_bg)), iterations=2)
    mask = mask & (~(((r - g) > 11.0) & (yy < 370)))
    return np.clip(gaussian_filter(mask.astype(np.float32), sigma=0.9), 0.0, 1.0)


def extract_duck_plaque_and_bead_mask(img_rgb):
    H, W, _ = img_rgb.shape
    r, g, b = img_rgb[:, :, 0], img_rgb[:, :, 1], img_rgb[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    is_red_cord = (r - g) > 14.0
    yy, xx = np.mgrid[0:H, 0:W]
    roi = (xx >= 150) & (xx <= 700) & (yy >= 220) & (yy <= 1060)
    cand = roi & (~is_red_cord) & (lum > 82.0) & ((g - r) > -4.0) & ((r - b) < 28.0)
    cand = binary_opening(cand, iterations=1)
    labeled, _ = label(cand)
    sizes = np.bincount(labeled.ravel()); sizes[0] = 0
    mask = labeled == int(np.argmax(sizes))
    filled = binary_fill_holes(mask)
    mask = binary_closing(mask | ((filled & (~mask)) & (yy > 320)), iterations=2)
    mask = mask & (~(((r - g) > 12.0) & (yy < 330)))

    bead_roi = (xx >= 435) & (xx <= 570) & (yy >= 115) & (yy <= 235) & (lum > 95) & ((r - g) < 12)
    full = np.clip(gaussian_filter(mask.astype(np.float32), sigma=0.9) + gaussian_filter(bead_roi.astype(np.float32), sigma=1.1), 0.0, 1.0)
    return full


def generate_jujube_wood_texture(H, W, seed=1979):
    rng = np.random.default_rng(seed)
    def stretched_noise(sy, sx):
        f = gaussian_filter(rng.normal(0.0, 1.0, (H, W)).astype(np.float32), sigma=(sy, sx))
        return f / (np.std(f) + 1e-6)
    warp_x = stretched_noise(65, 35) * 14.0
    warp_y = stretched_noise(80, 40) * 18.0
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rings = (0.5 + 0.5 * np.sin(((xx + warp_x) * 0.095 + np.sin((yy + warp_y) * 0.008) * 1.4) * np.pi)) ** 1.35
    fibers_mid = stretched_noise(26, 2.2)
    fibers_fine = stretched_noise(12, 0.9)
    pores = np.clip(-stretched_noise(5.0, 0.7) - 1.45, 0.0, 2.0) * 0.35
    lightning_field = stretched_noise(120, 14) + 0.5 * stretched_noise(45, 5.5)
    char_vein = np.exp(-((lightning_field - 1.15) / 0.28) ** 2)
    macro_var = stretched_noise(110, 48)
    grain = 0.52 + 0.16 * (rings - 0.5) + 0.11 * fibers_mid + 0.06 * fibers_fine + 0.08 * macro_var - 0.24 * pores - 0.28 * char_vein
    return np.clip(grain, 0.05, 0.98)


def wood_color_lut(lum_norm, grain_val):
    t = np.clip(lum_norm * (0.64 + 0.56 * grain_val), 0.0, 1.35)
    stops = np.array([0.0, 0.35, 0.65, 0.95, 1.35], dtype=np.float32)
    col_r = np.array([18.0, 56.0, 96.0, 140.0, 186.0], dtype=np.float32)
    col_g = np.array([9.0,  23.0, 42.0, 72.0,  118.0], dtype=np.float32)
    col_b = np.array([6.0,  14.0, 24.0, 43.0,  80.0],  dtype=np.float32)
    out = np.empty(t.shape + (3,), dtype=np.float32)
    out[:, :, 0] = np.interp(t, stops, col_r)
    out[:, :, 1] = np.interp(t, stops, col_g)
    out[:, :, 2] = np.interp(t, stops, col_b)
    return out


def save_jpg(arr, name):
    p = os.path.join(OUT_BLANKS, name)
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(p, quality=92)
    print(f"Saved blank: {name} ({os.path.getsize(p)/1024:.1f} KB)")


def recolor_duck_blank(clean_duck, mask, target):
    lum = 0.299 * clean_duck[:, :, 0] + 0.587 * clean_duck[:, :, 1] + 0.114 * clean_duck[:, :, 2]
    if target == "white_jade":
        lw = np.clip((lum - 15.0) * 1.24 + 28.0, 0, 250)
        rgb = np.stack([lw * 1.01, lw * 0.995, lw * 0.945], axis=-1)
    elif target == "yellow_jade":
        # Warm antique honey-chestnut yellow Hetian jade (和田黄沁)
        lw = np.clip((lum - 18.0) * 1.15 + 18.0, 0, 250)
        rgb = np.stack([lw * 1.12, lw * 0.93, lw * 0.56], axis=-1)
    elif target == "warm_red_jade":
        # Warm sugar-red / russet-white jade (和田红沁暖白)
        lw = np.clip((lum - 16.0) * 1.16 + 20.0, 0, 250)
        rgb = np.stack([lw * 1.14, lw * 0.87, lw * 0.74], axis=-1)
    else:
        return clean_duck
    return clean_duck * (1.0 - mask[:, :, None]) + np.clip(rgb, 0, 255) * mask[:, :, None]


def main():
    bf_quad = [(270, 384), (592, 384), (592, 956), (270, 956)]
    bb_quad = [(262, 355), (596, 355), (596, 945), (262, 945)]
    df_quad = [(296, 336), (636, 366), (552, 980), (205, 944)]
    db_quad = [(298, 338), (636, 368), (550, 976), (206, 940)]

    # 1. Black Jade studio blanks (front & back)
    bf_clean, bf_pa = clean_inner_panel_rgb(BLACK_FRONT, bf_quad, is_back=False, seed=42)
    bb_clean, bb_pa = clean_inner_panel_rgb(BLACK_BACK, bb_quad, is_back=True, seed=101)
    save_jpg(bf_clean, "black_jade_front.jpg")
    save_jpg(bb_clean, "black_jade_back.jpg")

    # 2. Lightning Wood studio blanks (built on real studio black-jade photos -> 100% real linen, stone, cord, bead!)
    for side, raw_p, quad, is_f, seed, out_name in [
        ("front", BLACK_FRONT, bf_quad, True, 1979, "lightning_wood_front.jpg"),
        ("back", BLACK_BACK, bb_quad, False, 2027, "lightning_wood_back.jpg"),
    ]:
        img = np.array(Image.open(raw_p).convert("RGB"), dtype=np.float32)
        H, W, _ = img.shape
        pmask = extract_black_plaque_mask(img, is_front=is_f)
        lum = 0.299 * img[:, :, 0] + 0.587 * img[:, :, 1] + 0.114 * img[:, :, 2]
        PW, PH = 640, 1152
        H_inv = solve_homography([(0, 0), (PW - 1, 0), (PW - 1, PH - 1), (0, PH - 1)], quad)
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
        denom = H_inv[2, 0] * xx + H_inv[2, 1] * yy + H_inv[2, 2]
        u = (H_inv[0, 0] * xx + H_inv[0, 1] * yy + H_inv[0, 2]) / denom
        v = (H_inv[1, 0] * xx + H_inv[1, 1] * yy + H_inv[1, 2]) / denom
        inside = (u >= 0) & (u <= PW - 1) & (v >= 0) & (v <= PH - 1)
        ed = np.minimum(np.minimum(u, (PW - 1) - u), np.minimum(v, (PH - 1) - v))
        pa = np.clip((ed - 4.0) / 16.0, 0.0, 1.0) * inside
        rm = inside & (ed >= 6.0) & (ed <= (30.0 if is_f else 44.0))
        lum_clean = lum * (1.0 - pa) + fit_smooth_scalar_plane(lum, rm) * pa
        lum_norm = np.clip((lum_clean - 8.0) / 72.0, 0.02, 1.30)
        grain = generate_jujube_wood_texture(H, W, seed=seed)
        wood_rgb = wood_color_lut(lum_norm * (1.0 - (0.14 * pa if is_f else 0.0)), grain)
        comp = img * (1.0 - pmask[:, :, None]) + np.clip(wood_rgb, 0, 255) * pmask[:, :, None]
        save_jpg(comp, out_name)

    # 3. Duck-Egg, White Jade, Yellow Jade, Warm-Red Jade studio blanks (front & back)
    df_clean, _ = clean_inner_panel_rgb(DUCK_FRONT, df_quad, is_back=False, seed=79)
    db_clean, _ = clean_inner_panel_rgb(DUCK_BACK, db_quad, is_back=True, seed=202)
    save_jpg(df_clean, "duck_egg_front.jpg")
    save_jpg(db_clean, "duck_egg_back.jpg")

    df_mask = extract_duck_plaque_and_bead_mask(np.array(Image.open(DUCK_FRONT).convert("RGB"), dtype=np.float32))
    db_mask = extract_duck_plaque_and_bead_mask(np.array(Image.open(DUCK_BACK).convert("RGB"), dtype=np.float32))
    for mat in ["white_jade", "yellow_jade", "warm_red_jade"]:
        save_jpg(recolor_duck_blank(df_clean, df_mask, mat), f"{mat}_front.jpg")
        save_jpg(recolor_duck_blank(db_clean, db_mask, mat), f"{mat}_back.jpg")


if __name__ == "__main__":
    main()
