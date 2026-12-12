import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_PATH = os.path.join(ROOT, "src", "assets", "app-icon-source.jpg")


def prepare_base_icon(src_path: str) -> tuple[Image.Image, tuple[int, int, int]]:
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size

    # Sample inner dark-navy background near top-center inside the squircle (avoiding grey outer border)
    bg_rgb = img.getpixel((int(w * 0.25), int(h * 0.10)))[:3]

    # Crop slightly inward (4.5%) to remove the outer grey border around the squircle
    crop_pad = int(min(w, h) * 0.045)
    cropped = img.crop((crop_pad, crop_pad, w - crop_pad, h - crop_pad))
    cw, ch = cropped.size

    # Replace any remaining outer grey corner pixels with the sampled navy background
    px = cropped.load()
    for y in range(ch):
        for x in range(cw):
            r, g, b, a = px[x, y]
            # Outer grey corners are neutral (~48,48,48) whereas inner navy has b > r
            dx = abs(x - cw / 2) / (cw / 2)
            dy = abs(y - ch / 2) / (ch / 2)
            if (dx > 0.72 and dy > 0.72) and abs(r - g) <= 6 and abs(g - b) <= 6 and r > 36:
                px[x, y] = (*bg_rgb, 255)

    return cropped, bg_rgb


def make_square_icon(base: Image.Image, size: int) -> Image.Image:
    return base.resize((size, size), Image.Resampling.LANCZOS)


def make_round_icon(base: Image.Image, size: int) -> Image.Image:
    sq = base.resize((size, size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse([0, 0, size - 1, size - 1], fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(sq, (0, 0), mask)
    return out


def make_adaptive_foreground(base: Image.Image, size: int, bg_rgb: tuple[int, int, int]) -> Image.Image:
    # Adaptive icon safe zone is ~66-72% of 108dp canvas
    canvas = Image.new("RGBA", (size, size), (*bg_rgb, 255))
    inner_size = int(size * 0.72)
    resized = base.resize((inner_size, inner_size), Image.Resampling.LANCZOS)

    # Soft circular mask on resized to avoid any square edge against bg_rgb
    mask = Image.new("L", (inner_size, inner_size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse([0, 0, inner_size - 1, inner_size - 1], fill=255)

    offset = (size - inner_size) // 2
    canvas.paste(resized, (offset, offset), mask)
    return canvas


def main():
    base, bg_rgb = prepare_base_icon(SRC_PATH)
    res_dir = os.path.join(ROOT, "android", "app", "src", "main", "res")

    sizes = {
        "mipmap-mdpi": (48, 108),
        "mipmap-hdpi": (72, 162),
        "mipmap-xhdpi": (96, 216),
        "mipmap-xxhdpi": (144, 324),
        "mipmap-xxxhdpi": (192, 432),
    }

    for folder, (s_app, s_fore) in sizes.items():
        target_dir = os.path.join(res_dir, folder)
        os.makedirs(target_dir, exist_ok=True)

        make_square_icon(base, s_app).save(os.path.join(target_dir, "ic_launcher.png"), "PNG")
        make_round_icon(base, s_app).save(os.path.join(target_dir, "ic_launcher_round.png"), "PNG")
        make_adaptive_foreground(base, s_fore, bg_rgb).save(
            os.path.join(target_dir, "ic_launcher_foreground.png"), "PNG"
        )
        print(f"Generated icons for {folder}: {s_app}px, foreground: {s_fore}px")

    # Update ic_launcher_background.xml to match sampled dark-navy background
    bg_hex = "#{:02X}{:02X}{:02X}".format(*bg_rgb)
    bg_xml_path = os.path.join(res_dir, "values", "ic_launcher_background.xml")
    with open(bg_xml_path, "w", encoding="utf-8") as f:
        f.write(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            "<resources>\n"
            f'    <color name="ic_launcher_background">{bg_hex}</color>\n'
            "</resources>\n"
        )
    print(f"Updated ic_launcher_background.xml -> {bg_hex}")

    master = make_square_icon(base, 512)
    master.save(os.path.join(ROOT, "public", "app-icon.png"), "PNG")
    master.save(os.path.join(res_dir, "drawable", "splash.png"), "PNG")
    print("Saved master icons (public/app-icon.png & splash.png) successfully!")


if __name__ == "__main__":
    main()
