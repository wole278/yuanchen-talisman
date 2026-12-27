import os
import json
import math
import fitz  # PyMuPDF
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, binary_closing, distance_transform_edt, label

REPO = r"e:\github\projects\yuanchen-talisman"
PDF_PATH = os.path.join(REPO, "data-pipeline", "raw_pdf", "lingfei_liujia_60.pdf")
OUT_TALISMANS = os.path.join(REPO, "web", "public", "assets", "talismans")
OUT_SEALS = os.path.join(REPO, "web", "public", "assets", "seals")
OUT_QC = os.path.join(REPO, "data-pipeline", "qc_sheets")
OUT_JSON = os.path.join(REPO, "web", "src", "data", "jiazi60.json")

# Previously hand-verified pristine extracts for 01_甲子, 56_己未, 57_庚申 (optional gold overrides)
SESSION_BRAIN = r"C:\Users\wole2\.gemini\antigravity\brain\ad9d286c-e97e-472a-ad67-bd98e49f1192"
GOLD_OVERRIDES = {
    "01": os.path.join(SESSION_BRAIN, "jiazi_front_transparent_v5.png"),
    "56": os.path.join(SESSION_BRAIN, "jiwei_talisman_transparent_v5.png"),
    "57": os.path.join(SESSION_BRAIN, "gengshen_front_transparent_v5.png"),
}

FONT_XZ = os.path.join(SESSION_BRAIN, "scratch", "fonts", "FZXiaoZhuan.ttf")

for d in [OUT_TALISMANS, OUT_SEALS, OUT_QC, os.path.dirname(OUT_JSON)]:
    os.makedirs(d, exist_ok=True)

# Complete 60 Jiazi metadata mapped strictly from 《上清琼宫灵飞六甲左右上符》 (Pages 7-39)
# Format: (idx_str, gz, pinyin, palace, name, zi, pdf_page_1idx, slot, custom_x_frac)
# slot: 'R' = right talisman (x ~ 0.51..0.87), 'L' = left talisman (x ~ 0.01..0.38), 'C' = custom
JIAZI_60 = [
    # 1. 甲子太玄宫 (Pages 7-12)
    ("01", "甲子", "jiazi",    "太玄宮", "靈珠", "承翼",  7, "C", (0.41, 0.72)),
    ("02", "乙丑", "yichou",   "太玄宮", "簡修", "青萌",  8, "C", (0.64, 0.995)),
    ("03", "丙寅", "bingyin",  "太玄宮", "定華", "鬱陵",  8, "C", (0.02, 0.43)),
    ("04", "丁卯", "dingmao",  "太玄宮", "須臺", "馥猷",  9, "R", None),
    ("05", "戊辰", "wuchen",   "太玄宮", "愛淳", "眾梨",  9, "L", None),
    ("06", "己巳", "jisi",     "太玄宮", "四淳", "寧華", 10, "R", None),
    ("07", "庚午", "gengwu",   "太玄宮", "會容", "流南", 10, "L", None),
    ("08", "辛未", "xinwei",   "太玄宮", "澄華", "抱珠", 11, "R", None),
    ("09", "壬申", "renshen",  "太玄宮", "雙皇", "鳳文", 11, "L", None),
    ("10", "癸酉", "guiyou",   "太玄宮", "龍嬰", "歡生", 12, "C", (0.54, 0.87)),
    # 2. 甲戌黄素宫 (Pages 13-17)
    ("11", "甲戌", "jiaxu",    "黃素宮", "神光", "飛廉", 13, "R", None),
    ("12", "乙亥", "yihai",    "黃素宮", "紫春", "飛芝", 13, "L", None),
    ("13", "丙子", "bingzi",   "黃素宮", "寄風", "參盈", 14, "C", (0.545, 0.875)),
    ("14", "丁丑", "dingchou", "黃素宮", "鳳環", "鬱娥", 14, "L", None),
    ("15", "戊寅", "wuyin",    "黃素宮", "權華", "上容", 15, "R", None),
    ("16", "己卯", "jimao",    "黃素宮", "英玄", "羽珠", 15, "L", None),
    ("17", "庚辰", "gengchen", "黃素宮", "正齡", "春香", 16, "R", None),
    ("18", "辛巳", "xinsi",    "黃素宮", "尉勝", "彫釋", 16, "L", None),
    ("19", "壬午", "renwu",    "黃素宮", "琬御", "千成", 17, "R", None),
    ("20", "癸未", "guiwei",   "黃素宮", "良營", "娥昌", 17, "L", None),
    # 3. 甲申太素宫 (Pages 18-23)
    ("21", "甲申", "jiashen",  "太素宮", "真元", "瓊石", 18, "L", None),
    ("22", "乙酉", "yiyou",    "太素宮", "蕭蘭", "玉英", 19, "C", (0.538, 0.875)),
    ("23", "丙戌", "bingxu",   "太素宮", "娥玄", "和明", 19, "L", None),
    ("24", "丁亥", "dinghai",  "太素宮", "興房", "淥華", 20, "R", None),
    ("25", "戊子", "wuzi",     "太素宮", "翔峯", "定暉", 20, "L", None),
    ("26", "己丑", "jichou",   "太素宮", "煙童", "偃殊", 21, "R", None),
    ("27", "庚寅", "gengyin",  "太素宮", "七輸", "靈飛", 21, "L", None),
    ("28", "辛卯", "xinmao",   "太素宮", "擎臺", "篇敷", 22, "R", None),
    ("29", "壬辰", "renchen",  "太素宮", "蔚金", "丹旗", 22, "L", None),
    ("30", "癸巳", "guisi",    "太素宮", "安天", "沙風", 23, "R", None),
    # 4. 甲午绛宫 (Pages 24-28)
    ("31", "甲午", "jiawu",    "絳宮",   "丹淳", "雲齡", 24, "R", None),
    ("32", "乙未", "yiwei",    "絳宮",   "散陽", "靈華", 24, "L", None),
    ("33", "丙申", "bingshen", "絳宮",   "逐精", "玄珠", 25, "R", None),
    ("34", "丁酉", "dingyou",  "絳宮",   "抱雲", "綠間", 25, "L", None),
    ("35", "戊戌", "wuxu",     "絳宮",   "房賓", "石香", 26, "R", None),
    ("36", "己亥", "jihai",    "絳宮",   "清英", "南靈", 26, "L", None),
    ("37", "庚子", "gengzi",   "絳宮",   "靈羣", "曲登", 27, "R", None),
    ("38", "辛丑", "xinchou",  "絳宮",   "素美", "啟清", 27, "L", None),
    ("39", "壬寅", "renyin",   "絳宮",   "汾華", "蔚芝", 28, "R", None),
    ("40", "癸卯", "guimao",   "絳宮",   "曜英", "西安", 28, "L", None),
    # 5. 甲辰拜精宫 (Pages 29-34)
    ("41", "甲辰", "jiachen",  "拜精宮", "龍願", "靈素", 29, "L", None),
    ("42", "乙巳", "yisi",     "拜精宮", "歡庭", "逸臺", 30, "R", None),
    ("43", "丙午", "bingwu",   "拜精宮", "營芝", "玉生", 30, "L", None),
    ("44", "丁未", "dingwei",  "拜精宮", "招風", "常娥", 31, "R", None),
    ("45", "戊申", "wushen",   "拜精宮", "夜華", "雲嬰", 31, "L", None),
    ("46", "己酉", "jiyou",    "拜精宮", "密明", "勝非", 32, "R", None),
    ("47", "庚戌", "gengxu",   "拜精宮", "紫虛", "容錄", 32, "L", None),
    ("48", "辛亥", "xinhai",   "拜精宮", "綠安", "鳳華", 33, "R", None),
    ("49", "壬子", "renzi",    "拜精宮", "儀房", "上音", 33, "L", None),
    ("50", "癸丑", "guichou",  "拜精宮", "實華", "壹昭", 34, "R", None),
    # 6. 甲寅青要宫 (Pages 35-39)
    ("51", "甲寅", "jiayin",   "青要宮", "啟先", "惠精", 35, "R", None),
    ("52", "乙卯", "yimao",    "青要宮", "慶翔", "娥生", 35, "L", None),
    ("53", "丙辰", "bingchen", "青要宮", "幽昌", "晨暉", 36, "R", None),
    ("54", "丁巳", "dingsi",   "青要宮", "伏華", "廣敷", 36, "C", (0.042, 0.375)),
    ("55", "戊午", "wuwu",     "青要宮", "綠雲", "安昌", 37, "R", None),
    ("56", "己未", "jiwei",    "青要宮", "金聲", "曲臺", 37, "L", None),
    ("57", "庚申", "gengshen", "青要宮", "飆遊", "雲飛", 38, "R", None),
    ("58", "辛酉", "xinyou",   "青要宮", "親賢", "高英", 38, "L", None),
    ("59", "壬戌", "renxu",    "青要宮", "神珠", "貫眾", 39, "R", None),
    ("60", "癸亥", "guihai",   "青要宮", "雲徊", "抱生", 39, "L", None),
]


def detect_horizontal_frame_lines(gray):
    """Locate the dark top & bottom double border lines of the woodblock page."""
    H, W = gray.shape
    row_dark = np.mean(gray < 95, axis=1)
    # Top frame line sits in 14%..24% of page height
    t0, t1 = int(H * 0.13), int(H * 0.25)
    top_peaks = np.where(row_dark[t0:t1] > 0.35)[0]
    y_top = (t0 + int(top_peaks[-1]) + int(H * 0.018)) if len(top_peaks) > 0 else int(H * 0.215)

    # Bottom frame line sits in 90%..98% of page height
    b0, b1 = int(H * 0.89), int(H * 0.985)
    bot_peaks = np.where(row_dark[b0:b1] > 0.35)[0]
    y_bot = (b0 + int(bot_peaks[0]) - int(H * 0.018)) if len(bot_peaks) > 0 else int(H * 0.925)
    return y_top, y_bot


def find_clean_x_bounds(gray_band, slot, custom_x):
    """
    Find exact left/right bounds for talisman body, cleanly excluding adjacent narrow regular-script annotations!
    Annotation columns have short vertical extent (top ~45-65% of band, bottom blank) and narrow width,
    separated from the tall talisman body by a vertical whitespace valley.
    """
    H, W = gray_band.shape
    if custom_x is not None:
        return int(W * custom_x[0]), int(W * custom_x[1])

    # Compute local darkness mask to analyze horizontal ink profile
    bg = gaussian_filter(gray_band, sigma=32)
    ink = ((bg - gray_band) > 38.0) & (gray_band < 155.0)
    col_density = np.mean(ink, axis=0)
    col_smooth = gaussian_filter(col_density.astype(np.float32), sigma=6.0)

    if slot == "R":
        # Right annotation sits at x ~ 0.86..0.98; right talisman sits at x ~ 0.51..0.85
        # Find the lowest-density valley between 0.81 and 0.91 to cleanly exclude the right annotation
        v0, v1 = int(W * 0.81), int(W * 0.90)
        x_right = v0 + int(np.argmin(col_smooth[v0:v1]))
        # Left edge of right talisman: valley near page center fold 0.48..0.56
        l0, l1 = int(W * 0.485), int(W * 0.565)
        x_left = l0 + int(np.argmin(col_smooth[l0:l1]))
        return x_left, x_right
    else:
        # Left annotation sits at x ~ 0.37..0.49; left talisman sits at x ~ 0.015..0.38
        # Find valley between 0.34 and 0.44 to exclude center-left annotation
        v0, v1 = int(W * 0.345), int(W * 0.445)
        x_right = v0 + int(np.argmin(col_smooth[v0:v1]))
        x_left = int(W * 0.012)
        return x_left, x_right


def extract_and_standardize_talisman(roi_gray, idx_str):
    """
    Extract clean ink, remove bleed-through & dust, classify density tier
    (sparse / balanced / dense), apply standardized SDF smoothing & uniform physical stroke thickness!
    Target output width = 900px (tall aspect preserved, crisp 300 DPI for 30x52mm physical plaque).
    """
    # Upscale 2x for sub-pixel SDF precision
    h0, w0 = roi_gray.shape
    up_w, up_h = w0 * 2, h0 * 2
    arr_up = np.array(
        Image.fromarray(roi_gray.astype(np.uint8)).resize((up_w, up_h), Image.Resampling.BICUBIC),
        dtype=np.float32,
    )
    bg = gaussian_filter(arr_up, sigma=46)
    diff = bg - arr_up

    # Combine relative local contrast + absolute ink darkness to cleanly kill bleed-through ghost ink
    score = np.clip((diff - 38.0) / 52.0, 0.0, 1.0) * np.clip((165.0 - arr_up) / 68.0, 0.0, 1.0)
    mask = score > 0.33

    # Connected component dust & tiny stray edge-text cleanup
    labeled, n = label(mask)
    if n == 0:
        raise RuntimeError(f"Empty extraction for {idx_str}")
    sizes = np.bincount(labeled.ravel())
    keep = sizes >= 260
    keep[0] = False
    clean = binary_closing(keep[labeled], iterations=1)

    ys, xs = np.where(clean)
    pad = 24
    y0, y1 = max(0, ys.min() - pad), min(up_h, ys.max() + pad)
    x0, x1 = max(0, xs.min() - pad), min(up_w, xs.max() + pad)
    crop = clean[y0:y1, x0:x1]

    # Normalize to standard physical width canvas (width=900px) BEFORE SDF bolding so all 60 talismans
    # have IDENTICAL physical stroke thickness in millimeters!
    ch, cw = crop.shape
    std_w = 900
    std_h = int(round(ch * (std_w / cw)))
    crop_std = np.array(
        Image.fromarray((crop.astype(np.uint8)) * 255).resize((std_w, std_h), Image.Resampling.BICUBIC)
    ) > 110

    # Measure ink coverage density to select standardized industrial stroke-weight tier
    ink_ratio = float(np.mean(crop_std))
    if ink_ratio < 0.145:
        tier = "sparse"
        sdf_sigma = 3.2
        bold_offset = 6.4  # ~0.95mm physical stroke on 30mm width
    elif ink_ratio < 0.215:
        tier = "balanced"
        sdf_sigma = 2.8
        bold_offset = 4.6  # ~0.88mm physical stroke
    else:
        tier = "dense"
        sdf_sigma = 2.4
        bold_offset = 2.8  # ~0.78mm physical stroke, protects tight gaps >= 0.45mm

    sdf = distance_transform_edt(crop_std) - distance_transform_edt(~crop_std)
    sdf_s = gaussian_filter(sdf, sigma=sdf_sigma)
    aa = np.clip((sdf_s + bold_offset + 1.4) / 2.8, 0.0, 1.0)
    return aa, tier, round(ink_ratio, 4)


def build_seal_png(gz, out_path):
    """Generate clean antique Xiaozhuan square seal chop (transparent RGBA PNG, right-to-left)."""
    char_right, char_left = gz[0], gz[1]
    W, H = 360, 384
    im = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([16, 16, W - 16, H - 16], radius=24, outline=255, width=16)

    font = ImageFont.truetype(FONT_XZ, 210)
    for ch, cx_frac in [(char_left, 0.29), (char_right, 0.71)]:
        bb = d.textbbox((0, 0), ch, font=font)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        tile = Image.new("L", (tw + 26, th + 26), 0)
        ImageDraw.Draw(tile).text((13 - bb[0], 13 - bb[1]), ch, fill=255, font=font)
        target_w, target_h = int(W * 0.34), int(H * 0.72)
        tile_rs = tile.resize((target_w, target_h), Image.Resampling.BICUBIC)
        px = int(round(W * cx_frac - target_w / 2.0))
        py = int(round((H - target_h) / 2.0))
        cur = np.array(im.crop((px, py, px + target_w, py + target_h)), dtype=np.uint8)
        im.paste(Image.fromarray(np.maximum(cur, np.array(tile_rs, dtype=np.uint8))), (px, py))

    arr = np.array(im, dtype=np.float32) > 90
    sdf = distance_transform_edt(arr) - distance_transform_edt(~arr)
    sdf_s = gaussian_filter(sdf, sigma=2.2)
    alpha = np.clip((sdf_s + 2.8) / 3.6, 0.0, 1.0)

    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    rgba[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(rgba, mode="RGBA").save(out_path)


def main():
    doc = fitz.open(PDF_PATH)
    print(f"Opened PDF: {len(doc)} pages")
    page_cache = {}

    def get_page_gray(p1):
        if p1 not in page_cache:
            page = doc[p1 - 1]
            # Render at 2.5x (~180-220 DPI, high sharpness & fast)
            pix = page.get_pixmap(matrix=fitz.Matrix(2.5, 2.5), colorspace=fitz.csGRAY)
            arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width).astype(np.float32)
            page_cache[p1] = arr
        return page_cache[p1]

    records = []
    qc_thumbs = []

    for idx_str, gz, py, palace, name, zi, p1, slot, custom_x in JIAZI_60:
        out_t = os.path.join(OUT_TALISMANS, f"{idx_str}_{py}.png")
        out_s = os.path.join(OUT_SEALS, f"{idx_str}_{py}.png")

        if idx_str in GOLD_OVERRIDES and os.path.exists(GOLD_OVERRIDES[idx_str]):
            # Use our manually break-repaired gold standard, resized cleanly to width=900px
            gold = Image.open(GOLD_OVERRIDES[idx_str]).convert("RGBA")
            std_w = 900
            std_h = int(round(gold.height * (std_w / gold.width)))
            gold_rs = gold.resize((std_w, std_h), Image.Resampling.BICUBIC)
            gold_rs.save(out_t, dpi=(300, 300))
            aa = np.array(gold_rs, dtype=np.float32)[:, :, 3] / 255.0
            tier, ink_ratio = "gold_verified", round(float(np.mean(aa > 0.5)), 4)
        else:
            gray = get_page_gray(p1)
            y_top, y_bot = detect_horizontal_frame_lines(gray)
            band = gray[y_top:y_bot, :]
            x0, x1 = find_clean_x_bounds(band, slot, custom_x)
            roi = band[:, x0:x1]
            aa, tier, ink_ratio = extract_and_standardize_talisman(roi, idx_str)
            rgba = np.zeros((aa.shape[0], aa.shape[1], 4), dtype=np.uint8)
            rgba[:, :, 3] = np.clip(aa * 255.0, 0, 255).astype(np.uint8)
            Image.fromarray(rgba, mode="RGBA").save(out_t, dpi=(300, 300))

        build_seal_png(gz, out_s)

        records.append({
            "index": int(idx_str),
            "code": idx_str,
            "ganzhi": gz,
            "stem": gz[0],
            "branch": gz[1],
            "pinyin": py,
            "palace": palace,
            "yunuName": name,
            "yunuZi": zi,
            "pdfPage": p1,
            "strokeTier": tier,
            "inkRatio": ink_ratio,
            "talismanPath": f"assets/talismans/{idx_str}_{py}.png",
            "sealPath": f"assets/seals/{idx_str}_{py}.png",
        })
        qc_thumbs.append((f"{idx_str} {gz} ({tier[0].upper()})", out_t))

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(records, f, ensure_ascii=False, indent=2)
    print(f"Saved 60 Jiazi metadata to {OUT_JSON}")

    # Build 6 QC overview grids (10 talismans per sheet: 2 rows x 5 cols) for rapid visual inspection
    font = ImageFont.truetype(r"C:\Windows\Fonts\STKAITI.TTF", 28)
    for g in range(6):
        chunk = qc_thumbs[g * 10 : (g + 1) * 10]
        cw, ch, pad, th = 260, 520, 20, 44
        sheet = Image.new("RGB", (5 * cw + 6 * pad, 2 * (ch + th) + 3 * pad), (248, 247, 244))
        draw = ImageDraw.Draw(sheet)
        for i, (lbl, tp) in enumerate(chunk):
            r, c = divmod(i, 5)
            px = pad + c * (cw + pad)
            py = pad + r * (ch + th + pad)
            # White card box
            draw.rectangle([px, py, px + cw, py + ch], fill=(255, 255, 255), outline=(210, 205, 195), width=2)
            im = Image.open(tp).convert("RGBA")
            # Fit inside box with 10px padding
            scale = min((cw - 20) / im.width, (ch - 20) / im.height)
            nw, nh = int(im.width * scale), int(im.height * scale)
            im_rs = im.resize((nw, nh), Image.Resampling.BICUBIC)
            ox, oy = px + (cw - nw) // 2, py + (ch - nh) // 2
            sheet.paste(im_rs, (ox, oy), im_rs)
            draw.text((px + 12, py + ch + 8), lbl, fill=(30, 30, 30), font=font)
        qpath = os.path.join(OUT_QC, f"qc_group_{g + 1}.jpg")
        sheet.save(qpath, quality=92)
    print("Saved 6 QC sheets in", OUT_QC)


if __name__ == "__main__":
    main()
