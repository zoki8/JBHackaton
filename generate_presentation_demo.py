#!/usr/bin/env python3
"""Build the three-slide BoothBait demo deck with an embedded MP4."""

from __future__ import annotations

import argparse
import io
import struct
from html import escape
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "PREZENTACIJA.pptx"
SLIDE_W, SLIDE_H = 12_192_000, 6_858_000
EMU = 914_400
SCREENSHOT_EMPTY = Path("/home/zoki8/Pictures/Screenshots/Screenshot from 2026-12-06 05-02-16.png")
VIDEO_FILE = Path("/home/zoki8/Downloads/WhatsApp Video 2026-12-06 at 05.01.49.mp4")
SCREENSHOT_LEADERBOARD = Path("/home/zoki8/Pictures/Screenshots/Screenshot from 2026-12-06 05-02-11.png")


def emu(inches: float) -> int:
    return round(inches * EMU)


def group_tree(objects: list[str]) -> str:
    base = (
        '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
        '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>'
        '<a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
    )
    return f'<p:spTree>{base}{"".join(objects)}</p:spTree>'


def rectangle(shape_id: int, x: float, y: float, width: float, height: float,
              fill: str, line: str | None = None, rounded: bool = False) -> str:
    line_xml = (
        f'<a:ln w="12700"><a:solidFill><a:srgbClr val="{line}"/></a:solidFill></a:ln>'
        if line else '<a:ln><a:noFill/></a:ln>'
    )
    geometry = "roundRect" if rounded else "rect"
    return (
        f'<p:sp><p:nvSpPr><p:cNvPr id="{shape_id}" name="Shape {shape_id}"/>'
        '<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>'
        f'<a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(width)}" cy="{emu(height)}"/></a:xfrm>'
        f'<a:prstGeom prst="{geometry}"><a:avLst/></a:prstGeom>'
        f'<a:solidFill><a:srgbClr val="{fill}"/></a:solidFill>{line_xml}</p:spPr></p:sp>'
    )


def text_box(shape_id: int, x: float, y: float, width: float, height: float,
             value: str, size: int = 16, color: str = "FFFFFF", bold: bool = False,
             align: str = "l") -> str:
    align_xml = "ctr" if align == "c" else "r" if align == "r" else "l"
    paragraphs = []
    for line in value.split("\n"):
        paragraphs.append(
            f'<a:p><a:pPr algn="{align_xml}"/><a:r><a:rPr lang="sr-Latn-RS" sz="{size * 100}" '
            f'b="{1 if bold else 0}" dirty="0"><a:solidFill><a:srgbClr val="{color}"/></a:solidFill>'
            '<a:latin typeface="Aptos"/><a:ea typeface="Aptos"/></a:rPr>'
            f'<a:t xml:space="preserve">{escape(line)}</a:t></a:r><a:endParaRPr lang="sr-Latn-RS"/></a:p>'
        )
    return (
        f'<p:sp><p:nvSpPr><p:cNvPr id="{shape_id}" name="Text {shape_id}"/>'
        '<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>'
        f'<a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(width)}" cy="{emu(height)}"/></a:xfrm>'
        '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr>'
        f'<p:txBody><a:bodyPr wrap="square" anchor="ctr" lIns="0" rIns="0" tIns="0" bIns="0"/>'
        f'<a:lstStyle/>{"".join(paragraphs)}</p:txBody></p:sp>'
    )


def picture(shape_id: int, name: str, relationship_id: str,
            x: float, y: float, width: float, height: float) -> str:
    return (
        '<p:pic><p:nvPicPr>'
        f'<p:cNvPr id="{shape_id}" name="{escape(name)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>'
        '<p:nvPr/></p:nvPicPr><p:blipFill>'
        f'<a:blip r:embed="{relationship_id}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>'
        '<p:spPr>'
        f'<a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(width)}" cy="{emu(height)}"/></a:xfrm>'
        '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln><a:noFill/></a:ln>'
        '</p:spPr></p:pic>'
    )


def video_picture(shape_id: int, x: float, y: float, width: float, height: float) -> str:
    return (
        '<p:pic><p:nvPicPr>'
        f'<p:cNvPr id="{shape_id}" name="BoothBait video"/>'
        '<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr>'
        '<a:videoFile r:link="rId3"/><p:extLst>'
        '<p:ext uri="{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}">'
        '<p14:media xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" r:embed="rId4"/>'
        '</p:ext></p:extLst></p:nvPr></p:nvPicPr><p:blipFill>'
        '<a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>'
        f'<a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(width)}" cy="{emu(height)}"/></a:xfrm>'
        '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln><a:noFill/></a:ln>'
        '</p:spPr></p:pic>'
    )


def slide_xml(objects: list[str], include_video_timing: bool = False) -> str:
    timing = ""
    if include_video_timing:
        timing = '''<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>
<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" restart="whenNotActive" nodeType="interactiveSeq"><p:stCondLst><p:cond evt="onClick" delay="0"><p:tgtEl><p:spTgt spid="6"/></p:tgtEl></p:cond></p:stCondLst><p:childTnLst>
<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst><p:video><p:cMediaNode vol="80000"><p:cTn id="4" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="6"/></p:tgtEl></p:cMediaNode></p:video></p:childTnLst></p:cTn></p:par>
</p:childTnLst></p:cTn></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>'''
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
        'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">'
        f'<p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="17191F"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>{group_tree(objects)}</p:cSld>'
        f'<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>{timing}</p:sld>'
    )


def boxes(data: bytes, start: int, end: int):
    offset = start
    while offset + 8 <= end:
        size = struct.unpack_from(">I", data, offset)[0]
        kind = data[offset + 4:offset + 8]
        header = 8
        if size == 1:
            if offset + 16 > end:
                break
            size = struct.unpack_from(">Q", data, offset + 8)[0]
            header = 16
        elif size == 0:
            size = end - offset
        if size < header or offset + size > end:
            break
        yield kind, offset + header, offset + size
        offset += size


def video_aspect_ratio(video_path: Path) -> float:
    data = video_path.read_bytes()
    for kind, moov_start, moov_end in boxes(data, 0, len(data)):
        if kind != b"moov":
            continue
        for child_kind, trak_start, trak_end in boxes(data, moov_start, moov_end):
            if child_kind != b"trak":
                continue
            track_boxes = list(boxes(data, trak_start, trak_end))
            tkhd = next((entry for entry in track_boxes if entry[0] == b"tkhd"), None)
            mdia = next((entry for entry in track_boxes if entry[0] == b"mdia"), None)
            if not tkhd or not mdia:
                continue
            media_boxes = list(boxes(data, mdia[1], mdia[2]))
            hdlr = next((entry for entry in media_boxes if entry[0] == b"hdlr"), None)
            if not hdlr or data[hdlr[1] + 8:hdlr[1] + 12] != b"vide":
                continue
            version = data[tkhd[1]]
            dimension_offset = 88 if version == 1 else 76
            width, height = struct.unpack_from(">II", data, tkhd[1] + dimension_offset)
            if width and height:
                ratio = (width >> 16) / (height >> 16)
                if ratio > 0:
                    return ratio
    return 16 / 9


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf",
    )
    for candidate in candidates:
        if Path(candidate).is_file():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def make_video_poster(ratio: float) -> bytes:
    if ratio >= 1:
        size = (1280, max(360, round(1280 / ratio)))
    else:
        size = (max(360, round(720 * ratio)), 720)
    image = Image.new("RGB", size, "#17191f")
    draw = ImageDraw.Draw(image)
    width, height = size
    for y in range(height):
        blend = y / max(1, height - 1)
        color = (int(24 + blend * 17), int(28 + blend * 12), int(42 + blend * 35))
        draw.line((0, y, width, y), fill=color)
    grid = "#30394b"
    for x in range(0, width, max(36, width // 18)):
        draw.line((x, 0, x, height), fill=grid, width=1)
    for y in range(0, height, max(36, height // 12)):
        draw.line((0, y, width, y), fill=grid, width=1)
    draw.rounded_rectangle((24, 24, width - 24, height - 24), radius=28, outline="#56627a", width=3)
    title_font = font(max(24, min(48, width // 24)), True)
    sub_font = font(max(16, min(28, width // 42)))
    title = "BOOTHBAIT  ·  QR DEMO"
    title_box = draw.textbbox((0, 0), title, font=title_font)
    draw.text(((width - title_box[2]) / 2, height * 0.19), title, font=title_font, fill="#f3f6fb")
    center_x, center_y = width // 2, height // 2
    radius = max(55, min(width, height) // 9)
    draw.ellipse((center_x - radius, center_y - radius, center_x + radius, center_y + radius),
                 fill="#087cfa", outline="#82b4ff", width=max(2, radius // 18))
    triangle = [(center_x - radius // 4, center_y - radius // 2),
                (center_x - radius // 4, center_y + radius // 2),
                (center_x + radius // 2, center_y)]
    draw.polygon(triangle, fill="#ffffff")
    subtitle = "Skeniraj QR kod telefonom"
    subtitle_box = draw.textbbox((0, 0), subtitle, font=sub_font)
    draw.text(((width - subtitle_box[2]) / 2, height * 0.79), subtitle, font=sub_font, fill="#c4ccda")
    output = io.BytesIO()
    image.save(output, format="PNG")
    return output.getvalue()


def add_screenshot_slide(objects: list[str], screenshot: Path, label: str,
                         left_title: str, left_body: str,
                         right_title: str, right_body: str,
                         image_size: tuple[int, int] | None = None) -> None:
    if image_size is None:
        with Image.open(screenshot) as image:
            image_size = image.size
    image_width, image_height = image_size
    ratio = image_width / image_height
    max_height, max_width = 7.0, 8.15
    height = min(max_height, max_width / ratio)
    width = height * ratio
    x, y = (13.333 - width) / 2, (7.5 - height) / 2
    objects.extend([
        rectangle(2, 0, 0, 13.333, 0.075, "087CFA"),
        text_box(3, 0.58, 0.54, 2.0, 0.34, label.upper(), 11, "62A5FF", True),
        rectangle(4, x - 0.06, y - 0.06, width + 0.12, height + 0.12, "FFFFFF", "4D5566"),
        picture(5, screenshot.name, "rId2", x, y, width, height),
        text_box(6, 0.58, 2.43, 2.0, 0.62, left_title, 18, "F3F6FB", True),
        text_box(7, 0.58, 3.12, 2.05, 1.05, left_body, 12, "B8C0CE"),
        text_box(8, 10.77, 2.43, 2.02, 0.68, right_title, 18, "FFFFFF", True),
        text_box(9, 10.77, 3.16, 2.02, 1.05, right_body, 12, "B8C0CE"),
    ])


def leaderboard_crop(screenshot: Path) -> tuple[bytes, tuple[int, int]]:
    with Image.open(screenshot) as image:
        width, height = image.size
        crop = image.crop((round(width * 0.50), round(height * 0.16),
                           round(width * 0.975), round(height * 0.29)))
        output = io.BytesIO()
        crop.save(output, format="PNG")
        return output.getvalue(), crop.size


def add_leaderboard_slide(objects: list[str], image_size: tuple[int, int]) -> None:
    ratio = image_size[0] / image_size[1]
    width = min(12.0, 3.8 * ratio)
    height = width / ratio
    x, y = (13.333 - width) / 2, 2.12
    objects.extend([
        rectangle(2, 0, 0, 13.333, 0.075, "087CFA"),
        text_box(3, 0.68, 0.48, 12.0, 0.34, "RANG-LISTA POSLE PARTIJE", 11, "62A5FF", True),
        text_box(4, 0.68, 0.94, 12.0, 0.68, "Zoki8 — rezultat sačuvan", 29, "F3F6FB", True),
        rectangle(5, x - 0.06, y - 0.06, width + 0.12, height + 0.12, "FFFFFF", "4D5566"),
        picture(6, "Rang-lista Zoki8", "rId2", x, y, width, height),
        text_box(7, 0.68, 6.25, 12.0, 0.42, "575 poena  ·  4 tačna odgovora  ·  Hemijska olovka", 17, "C5CDDA"),
    ])


def relationships(entries: list[tuple[str, str, str]]) -> str:
    ns = "http://schemas.openxmlformats.org/package/2006/relationships"
    items = "".join(
        f'<Relationship Id="{escape(rid)}" Type="{escape(kind)}" Target="{escape(target)}"/>'
        for rid, kind, target in entries
    )
    return f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="{ns}">{items}</Relationships>'


def write_package(slides: list[list[str]], video_path: Path, poster: bytes,
                  empty_board_png: bytes, leaderboard_png: bytes) -> None:
    ns = "http://schemas.openxmlformats.org/package/2006/relationships"
    with ZipFile(OUTPUT, "w", ZIP_DEFLATED) as package:
        package.writestr("[Content_Types].xml", '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Default Extension="mp4" ContentType="video/mp4"/>
<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>''' + "".join(
            f'<Override PartName="/ppt/slides/slide{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>'
            for i in range(1, len(slides) + 1)
        ) + "</Types>")
        package.writestr("_rels/.rels", relationships([
            ("rId1", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument", "ppt/presentation.xml")
        ]))
        package.writestr("ppt/presentation.xml", '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
<p:sldIdLst>''' + "".join(
            f'<p:sldId id="{255 + index}" r:id="rId{index + 2}"/>' for index in range(len(slides))
        ) + f'''</p:sldIdLst><p:sldSz cx="{SLIDE_W}" cy="{SLIDE_H}" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>''')
        package.writestr("ppt/_rels/presentation.xml.rels", relationships([
            ("rId1", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster", "slideMasters/slideMaster1.xml"),
            *[(f"rId{index + 2}", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide", f"slides/slide{index + 1}.xml")
              for index in range(len(slides))],
        ]))
        package.writestr("ppt/slideMasters/slideMaster1.xml", '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
<p:cSld name="BoothBait Master"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="1" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>''')
        package.writestr("ppt/slideMasters/_rels/slideMaster1.xml.rels", relationships([
            ("rId1", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout", "../slideLayouts/slideLayout1.xml"),
            ("rId2", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme", "../theme/theme1.xml"),
        ]))
        package.writestr("ppt/slideLayouts/slideLayout1.xml", '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>''')
        package.writestr("ppt/slideLayouts/_rels/slideLayout1.xml.rels", relationships([
            ("rId1", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster", "../slideMasters/slideMaster1.xml")
        ]))
        package.writestr("ppt/theme/theme1.xml", '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="BoothBait"><a:themeElements><a:clrScheme name="BoothBait"><a:dk1><a:srgbClr val="17191F"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="65758B"/></a:dk2><a:lt2><a:srgbClr val="F3F6FB"/></a:lt2><a:accent1><a:srgbClr val="087CFA"/></a:accent1><a:accent2><a:srgbClr val="8A5CF6"/></a:accent2><a:accent3><a:srgbClr val="20A4F3"/></a:accent3><a:accent4><a:srgbClr val="159A6B"/></a:accent4><a:accent5><a:srgbClr val="F5B73A"/></a:accent5><a:accent6><a:srgbClr val="D7E0ED"/></a:accent6><a:hlink><a:srgbClr val="087CFA"/></a:hlink><a:folHlink><a:srgbClr val="8A5CF6"/></a:folHlink></a:clrScheme><a:fontScheme name="BoothBait"><a:majorFont><a:latin typeface="Aptos Display"/></a:majorFont><a:minorFont><a:latin typeface="Aptos"/></a:minorFont></a:fontScheme><a:fmtScheme name="BoothBait"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>''')

        slide_layout_type = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout"
        image_type = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"
        video_type = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/video"
        media_type = "http://schemas.microsoft.com/office/2007/relationships/media"
        package.writestr("ppt/media/empty-board.png", empty_board_png)
        package.writestr("ppt/media/leaderboard.png", leaderboard_png)
        package.writestr("ppt/media/video-poster.png", poster)
        package.write(video_path, "ppt/media/boothbait-demo.mp4")
        for index, objects in enumerate(slides, 1):
            package.writestr(f"ppt/slides/slide{index}.xml", slide_xml(objects, include_video_timing=index == 2))
            entries = [("rId1", slide_layout_type, "../slideLayouts/slideLayout1.xml")]
            if index == 1:
                entries.append(("rId2", image_type, "../media/empty-board.png"))
            elif index == 2:
                entries.extend([
                    ("rId2", image_type, "../media/video-poster.png"),
                    ("rId3", video_type, "../media/boothbait-demo.mp4"),
                    ("rId4", media_type, "../media/boothbait-demo.mp4"),
                ])
            else:
                entries.append(("rId2", image_type, "../media/leaderboard.png"))
            package.writestr(f"ppt/slides/_rels/slide{index}.xml.rels", relationships(entries))


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate the three-slide BoothBait demo presentation.")
    parser.add_argument("--empty-board", type=Path, default=SCREENSHOT_EMPTY)
    parser.add_argument("--video", type=Path, default=VIDEO_FILE)
    parser.add_argument("--leaderboard", type=Path, default=SCREENSHOT_LEADERBOARD)
    args = parser.parse_args()
    for path in (args.empty_board, args.video, args.leaderboard):
        if not path.is_file():
            parser.error(f"Input file not found: {path}")

    with Image.open(args.empty_board) as image:
        empty_board_output = io.BytesIO()
        image.convert("RGBA").save(empty_board_output, format="PNG")
        empty_board_png = empty_board_output.getvalue()

    leaderboard_png, leaderboard_size = leaderboard_crop(args.leaderboard)

    empty_slide: list[str] = []
    add_screenshot_slide(empty_slide, args.empty_board, "Pre početka igre",
                         "Spremno za\nigru", "Rang-lista je još prazna.\nIgrač tek treba da skenira QR kod.",
                         "BoothBait", "Admin prikazuje\npregled štanda.")

    ratio = video_aspect_ratio(args.video)
    max_width, max_height = 11.6, 5.85
    video_height = min(max_height, max_width / ratio)
    video_width = video_height * ratio
    video_x, video_y = (13.333 - video_width) / 2, 1.20 + (5.85 - video_height) / 2
    video_slide = [
        rectangle(2, 0, 0, 13.333, 0.075, "087CFA"),
        text_box(3, 0.67, 0.32, 12.0, 0.48, "VIDEO-DEMO · QR POVEZIVANJE", 21, "F3F6FB", True),
        text_box(4, 0.68, 0.80, 11.9, 0.27, "Snimak prikazuje skeniranje QR koda telefonom i otvaranje igre.", 11, "B8C0CE"),
        rectangle(5, video_x - 0.08, video_y - 0.08, video_width + 0.16, video_height + 0.16, "283142", "56627A", True),
        video_picture(6, video_x, video_y, video_width, video_height),
    ]

    leaderboard_slide: list[str] = []
    add_leaderboard_slide(leaderboard_slide, leaderboard_size)

    write_package([empty_slide, video_slide, leaderboard_slide], args.video, make_video_poster(ratio),
                  empty_board_png, leaderboard_png)
    print(f"Created {OUTPUT} (3 slides; embedded video: {args.video.stat().st_size:,} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())