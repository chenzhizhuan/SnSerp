"""
图片品牌化：基于 OCR 命中框，把上游截图中的品牌字样整框重绘为指定品牌。
用法：.temp/venv/Scripts/python.exe tools/rebrand-images.py [zy|sns] [--dry]
输入：assets-raw/images（原始截图） + .temp/ocr-all.json（OCR 命中清单）
输出：docs/public/images（品牌化后的图片，构建直接引用）
"""
import sys, os, json, re
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "..", "assets-raw", "images")
OUT = os.path.join(HERE, "..", "docs", "public", "images")
OCR = os.path.join(HERE, "..", "..", ".temp", "ocr-all.json")

FONT_BOLD = r"C:\Windows\Fonts\msyhbd.ttc"
FONT_REG = r"C:\Windows\Fonts\msyh.ttc"

BRANDS = {
    "zy": {"name": "智屿 Ai+ERP", "nameEn": "ZY Ai+ERP", "shortEn": "ZY", "tenant": "智屿科技", "colorName": "智屿黄"},
    "sns": {"name": "数脑思 Ai+ERP", "nameEn": "SnS Ai+ERP", "shortEn": "SnS", "tenant": "数脑思科技", "colorName": "数脑思黄"},
}

def short_name(brand):
    return brand["tenant"].replace("科技", "")

# OCR 会把英文里的空格吞掉（LemonERP / SignintoLemonERP and...），这里给出带正确空格的目标文案
EN_FIX = {
    "signintolemonerpandgettoday'sworkstarted": "Sign in to {nameEn} and get today's work started",
    "fresh as a lemon,": "fresh as {shortEn},",
}

def replace_text(text, brand):
    t = text
    # 1) OCR 吞空格/大小写变体：柠檬ERP、LemonERP、LEMON ERP 等统一按品牌名整串替换
    t = re.sub(r"柠檬\s*ERP", brand["name"], t, flags=re.I)
    t = re.sub(r"Lemon\s*ERP", brand["nameEn"], t, flags=re.I)
    t = t.replace("柠檬科技", brand["tenant"])
    t = t.replace("柠檬黄", brand["colorName"])
    # 2) 演示口令
    t = t.replace("Lemon@123", "Init@2026!Pwd")
    # 3) 兜底：残留的“柠檬”（如“柠檬切片”等零散表述）按品牌短名处理
    t = t.replace("柠檬", short_name(brand))
    # 4) 独立出现的英文 lemon（口号等）按品牌短名处理；lemon-* / lemon.xxx / 邮箱域名等内部标识不动
    t = re.sub(r"(?<![A-Za-z0-9_\-./])lemon(?![A-Za-z0-9_\-./])", short_name(brand), t, flags=re.I)
    return t

def fix_en(raw, brand):
    """整串英文 OCR 结果（空格被吞）还原为可读文案"""
    key = raw.strip().lower()
    tpl = EN_FIX.get(key)
    if not tpl:
        tpl = EN_FIX.get(raw.strip())
    if tpl:
        return tpl.format(nameEn=brand["nameEn"], short=short_name(brand), shortEn=brand["shortEn"])
    return raw

def is_ink(px, bg):
    # 与背景色的欧氏距离
    return sum((a - b) ** 2 for a, b in zip(px[:3], bg[:3])) > 900

def region_stats(im, box):
    """返回 (背景色, 文字色)。背景取众数，文字取与背景差异最大的墨迹像素中位数。"""
    x0, y0, x1, y1 = box
    px = im.load()
    from collections import Counter
    bg_counter = Counter()
    samples = []
    for y in range(y0, min(y1, im.size[1])):
        for x in range(x0, min(x1, im.size[0])):
            p = px[x, y][:3]
            bg_counter[p] += 1
            samples.append(p)
    bg = bg_counter.most_common(1)[0][0]
    inks = [p for p in samples if is_ink(p, bg)]
    if not inks:
        return bg, None
    # 墨迹中位色（防止混入抗锯齿浅色像素，取较深的一侧）
    inks.sort(key=lambda p: sum(p))
    ink = inks[int(len(inks) * 0.25)]
    return bg, ink

def fit_font(text, target_h, bold):
    """选择使中文墨迹高约等于 target_h 的字号，并返回 (font, rendered_img)"""
    path = FONT_BOLD if bold else FONT_REG
    size = max(9, int(target_h * 1.02))
    font = ImageFont.truetype(path, size)
    return font

def render_text(text, font, color):
    dummy = ImageDraw.Draw(Image.new("RGB", (8, 8)))
    bbox = dummy.textbbox((0, 0), text, font=font)
    w = max(2, bbox[2] - bbox[0])
    h = max(2, bbox[3] - bbox[1])
    img = Image.new("RGBA", (w + 8, h + 8), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.text((4 - bbox[0], 4 - bbox[1]), text, font=font, fill=color + (255,))
    bb = img.getbbox()
    return img.crop(bb) if bb else img

def process_image(src, dst, boxes, brand, report):
    im = Image.open(src).convert("RGB")
    W, H = im.size
    for item in boxes:
        if "error" in item:
            continue
        x0, y0, x1, y1 = [v for v in item["box"]]
        # 外扩，覆盖抗锯齿边缘
        x0 -= 2; y0 -= 2; x1 += 2; y1 += 2
        x0 = max(0, x0); y0 = max(0, y0)
        x1 = min(W, x1); y1 = min(H, y1)
        if x1 - x0 < 4 or y1 - y0 < 4:
            continue
        new_text = fix_en(item["text"], brand)
        if new_text == item["text"]:
            new_text = replace_text(item["text"], brand)
        if new_text == item["text"]:
            continue
        bg, ink = region_stats(im, (x0, y0, x1, y1))
        if ink is None:
            continue
        # 背景亮暗决定是否需要更亮的文字色（深色主题截图）
        if sum(ink) < 60 and sum(bg) < 200:
            ink = (240, 240, 240) if sum(bg) < 300 else ink
        d = ImageDraw.Draw(im)
        d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=bg)
        target_h = (y1 - y0) - 2
        bold = (y1 - y0) >= 0.03 * H or "ERP" in item["text"][:6]
        font = fit_font(new_text, target_h, bold)
        layer = render_text(new_text, font, ink)
        # 墨迹高度对齐
        if layer.height > target_h * 1.35:
            ratio = target_h / layer.height
            layer = layer.resize((max(1, int(layer.width * ratio)), target_h), Image.LANCZOS)
        # 左对齐原框左边，垂直居中
        py = y0 + ((y1 - y0) - layer.height) // 2
        avail = W - x0
        if layer.width > avail:
            # 新品牌名更长（如 柠檬科技→数脑思科技）在右边缘会超出图宽：等比缩到放得下，而不是放弃（放弃会残留旧品牌）
            ratio = avail / layer.width
            nh = int(layer.height * ratio)
            if nh < 6:
                report.append((src, item["text"], "overflow"))
                continue
            layer = layer.resize((avail, nh), Image.LANCZOS)
            py = y0 + ((y1 - y0) - layer.height) // 2
        im.paste(layer, (x0, py), layer)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im.save(dst, quality=90)

def main():
    args = [a for a in sys.argv[1:]]
    dry = "--dry" in args
    key = "zy" if "sns" not in args else "sns"
    brand = BRANDS[key]
    hits = json.load(open(OCR, encoding="utf-8"))
    report = []
    n = 0
    for rel, boxes in hits.items():
        if rel.startswith("__"):
            continue
        src = os.path.join(RAW, rel.replace("/", os.sep))
        dst = os.path.join(OUT, rel.replace("/", os.sep))
        if not os.path.exists(src):
            report.append((rel, "", "missing-src"))
            continue
        process_image(src, dst, boxes, brand, report)
        n += 1
        if dry and n >= 20:
            break
    print(f"brand={key} processed={n} issues={len(report)}")
    for r in report[:30]:
        print("  ISSUE", r)

if __name__ == "__main__":
    main()
