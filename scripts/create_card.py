"""Create and scan-check an A6 Christmas card with a heart-framed QR.

Usage: python scripts/create_card.py https://your-site.vercel.app
Dependencies: qrcode, Pillow, reportlab, opencv-python, numpy.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools'))
import cv2
import numpy as np
import qrcode
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas as pdfcanvas

W, H = 1800, 2537
BG, GOLD, CREAM = '#09251d', '#d9ba7a', '#fff7e9'


def font(name: str, size: int):
    path = Path('C:/Windows/Fonts') / name
    if not path.exists():
        raise FileNotFoundError(f'Font required for Vietnamese text: {path}')
    return ImageFont.truetype(str(path), size)


def centered(draw, text, y, face, fill, max_width=1550):
    while draw.textbbox((0, 0), text, font=face)[2] > max_width:
        face = ImageFont.truetype(face.path, face.size - 1)
    draw.text((W / 2, y), text, font=face, fill=fill, anchor='mt')


def heart_points(bounds, count=500):
    left, top, right, bottom = bounds
    raw = [(16 * math.sin(t) ** 3,
            -(13 * math.cos(t) - 5 * math.cos(2*t) - 2 * math.cos(3*t) - math.cos(4*t)))
           for t in np.linspace(0, math.tau, count)]
    min_x, max_x = min(x for x, _ in raw), max(x for x, _ in raw)
    min_y, max_y = min(y for _, y in raw), max(y for _, y in raw)
    return [(left + (x - min_x) / (max_x - min_x) * (right - left),
             top + (y - min_y) / (max_y - min_y) * (bottom - top)) for x, y in raw]


def scan(image):
    rgb = np.array(image.convert('RGB'))
    detector = cv2.QRCodeDetector()
    result, _, _ = detector.detectAndDecode(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))
    return result


def make_heart_qr(url):
    width, height = 1340, 1230
    points = heart_points((18, 15, width - 18, height - 15))
    mask = Image.new('L', (width, height), 0)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    integral = cv2.integral((np.array(mask) == 255).astype(np.uint8))
    fit = None
    # Find a complete square INSIDE the heart, including a generous quiet zone.
    for size in range(790, 460, -4):
        x = (width - size) // 2
        for y in range(160, height - size - 20, 3):
            area = integral[y+size, x+size] - integral[y, x+size] - integral[y+size, x] + integral[y, x]
            if area == size * size:
                fit = (x, y, size)
                break
        if fit:
            break
    if fit is None:
        raise RuntimeError('Could not place a scan-safe square inside the heart')
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, border=6, box_size=10)
    qr.add_data(url); qr.make(fit=True)
    modules = len(qr.get_matrix())
    qr.box_size = fit[2] // modules
    qr_image = qr.make_image(fill_color='#673345', back_color=CREAM).convert('RGB')
    x = (width - qr_image.width) // 2
    y = fit[1] + (fit[2] - qr_image.height) // 2
    heart = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    d = ImageDraw.Draw(heart)
    d.polygon(points, fill=CREAM)
    d.line(points + [points[0]], fill=GOLD, width=7, joint='curve')
    heart.paste(qr_image, (x, y))
    # A tiny heart logo is optional; never sacrifice successful decoding for it.
    decorated = heart.copy()
    dd = ImageDraw.Draw(decorated)
    logo_size = int(qr_image.width * .115)
    cx, cy = width // 2, y + qr_image.height // 2
    dd.rounded_rectangle((cx-logo_size*.7, cy-logo_size*.7, cx+logo_size*.7, cy+logo_size*.7), radius=15, fill=CREAM)
    dd.polygon(heart_points((cx-logo_size*.5, cy-logo_size*.46, cx+logo_size*.5, cy+logo_size*.46)), fill='#b95770')
    proof = Image.new('RGB', heart.size, 'white'); proof.paste(decorated, mask=decorated.getchannel('A'))
    if scan(proof) == url:
        heart = decorated
    return heart, (x, y, qr_image.width)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('site_url')
    parser.add_argument('--output', default='output/card')
    args = parser.parse_args()
    parsed = urlsplit(args.site_url)
    if parsed.scheme != 'https' or not parsed.netloc:
        raise ValueError('Use the final public HTTPS deployment URL')
    query = dict(parse_qsl(parsed.query)); query['from'] = 'heart'
    url = urlunsplit((parsed.scheme, parsed.netloc, parsed.path or '/', urlencode(query), ''))
    output = ROOT / args.output; output.mkdir(parents=True, exist_ok=True)

    image = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(image)
    d.rounded_rectangle((42, 42, W-42, H-42), radius=50, outline=GOLD, width=3)
    d.rounded_rectangle((59, 59, W-59, H-59), radius=40, outline='#38513a', width=1)
    # Quiet, deterministic decorative snow and stars, outside the QR area.
    rng = np.random.default_rng(25)
    for _ in range(125):
        x, y = int(rng.integers(85, W-85)), int(rng.integers(80, H-80))
        if 230 < x < 1570 and 780 < y < 2050:
            continue
        r = int(rng.integers(1, 4)); d.ellipse((x-r, y-r, x+r, y+r), fill='#64775a')
    centered(d, 'MỘT MÓN QUÀ NHỎ TỪ ANH', 172, font('arial.ttf', 28), GOLD)
    centered(d, 'Giáng sinh bình an,', 307, font('cambriai.ttf', 108), CREAM)
    centered(d, 'gửi em iuuu', 452, font('cambriai.ttf', 144), GOLD)
    d.line((660, 646, 1140, 646), fill='#8b7950', width=2)
    centered(d, 'Anh giấu một chút yêu thương ở đây.', 699, font('arial.ttf', 34), '#cec9af')

    heart, qr_bounds = make_heart_qr(url)
    heart.save(output / 'qr-trai-tim.png')
    image.paste(heart, (230, 815), heart)
    centered(d, 'Quét trái tim, mở quà của anh', 2099, font('cambriai.ttf', 43), GOLD)
    centered(d, 'Mở camera điện thoại và hướng vào mã QR nhé.', 2168, font('arial.ttf', 27), '#b2bba3')
    atlas = Image.open(ROOT / 'public/assets/christmas-cat-moods.png').convert('RGBA')
    cat = atlas.crop((0, 0, atlas.width//2, atlas.height//2))
    cat.thumbnail((170, 170), Image.Resampling.LANCZOS)
    image.paste(cat, ((W-cat.width)//2, 2220), cat)
    centered(d, 'Thương em, từ anh yêu', 2420, font('cambriai.ttf', 32), '#c4b38c')

    path = output / 'thiep-giang-sinh-qr.png'
    image.save(path, dpi=(435, 435))
    # Check the exact full-size final card and a smaller phone-share copy.
    decoded = scan(image)
    if decoded != url:
        # Crop QR for a precise error rather than silently deliver an untested code.
        x, y, size = qr_bounds
        qr_crop = image.crop((230+x, 815+y, 230+x+size, 815+y+size))
        if scan(qr_crop) != url:
            raise RuntimeError('Final QR did not decode to the deployment URL')
        raise RuntimeError('QR crop reads, but whole-card scanning needs adjustment')
    share = image.resize((1080, 1522), Image.Resampling.LANCZOS)
    share.save(output / 'thiep-gui-em.png', dpi=(300, 300))
    if scan(share) != url:
        raise RuntimeError('Share-size card QR did not decode')
    pdf_path = output / 'thiep-giang-sinh-A6.pdf'
    pdf = pdfcanvas.Canvas(str(pdf_path), pagesize=(105*mm, 148*mm))
    pdf.setTitle('Giáng sinh bình an, gửi em iuuu')
    pdf.setAuthor('Anh yêu')
    pdf.drawImage(str(path), 0, 0, width=105*mm, height=148*mm)
    pdf.linkURL(url, (0, 0, 105*mm, 148*mm), relative=0, thickness=0)
    pdf.showPage(); pdf.save()
    (output / 'qr-target.txt').write_text(url+'\n', encoding='utf-8')
    print(json.dumps({'url': url, 'full_card_decoded': decoded, 'files': [str(p) for p in output.iterdir() if p.is_file()]}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
