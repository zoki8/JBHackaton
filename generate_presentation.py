#!/usr/bin/env python3
"""Generate the BoothBait PowerPoint presentation with the demo media."""

if __name__ == "__main__":
    from generate_presentation_demo import main

    raise SystemExit(main())

from html import escape
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


OUT = Path(__file__).with_name("PREZENTACIJA.pptx")
SW, SH = 12_192_000, 6_858_000  # 16:9 widescreen
EMU = 914_400
COLORS = {
    "bg": "F3F6FB", "panel": "FFFFFF", "panel2": "EAF0F8", "line": "D7E0ED",
    "text": "17243A", "muted": "65758B", "orange": "087CFA", "pink": "8A5CF6",
    "blue": "20A4F3", "green": "159A6B", "yellow": "F5B73A",
}
slides = []


def emu(value):
    return round(value * EMU)


def color_fill(color):
    return f'<a:solidFill><a:srgbClr val="{color}"/></a:solidFill>'


def shape(name, x, y, w, h, fill=None, line=None, geom="rect", text=None,
          size=16, color=None, bold=False, align="l", valign="ctr", margin=0.08):
    """Append a simple editable PowerPoint shape or text box to the current slide."""
    global shape_id
    shape_id += 1
    no_fill = '<a:noFill/>'
    sp_fill = color_fill(fill) if fill else no_fill
    sp_line = (f'<a:ln w="12700">{color_fill(line)}</a:ln>' if line
               else '<a:ln><a:noFill/></a:ln>')
    sp = (
        f'<p:sp><p:nvSpPr><p:cNvPr id="{shape_id}" name="{escape(name)}"/>'
        '<p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>'
        f'<a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(w)}" cy="{emu(h)}"/></a:xfrm>'
        f'<a:prstGeom prst="{geom}"><a:avLst/></a:prstGeom>{sp_fill}{sp_line}</p:spPr>'
    )
    if text is not None:
        text_color = color or COLORS["text"]
        paragraph_align = "ctr" if align == "c" else align
        paragraphs = []
        for line_text in str(text).split("\n"):
            paragraphs.append(
                f'<a:p><a:pPr algn="{paragraph_align}"/><a:r><a:rPr lang="sr-Latn-RS" sz="{size * 100}" '
                f'b="{1 if bold else 0}" dirty="0">{color_fill(text_color)}'
                '<a:latin typeface="Aptos"/><a:ea typeface="Aptos"/><a:cs typeface="Aptos"/></a:rPr>'
                f'<a:t xml:space="preserve">{escape(line_text)}</a:t></a:r>'
                f'<a:endParaRPr lang="sr-Latn-RS" sz="{size * 100}"/></a:p>'
            )
        sp += (
            f'<p:txBody><a:bodyPr wrap="square" anchor="{valign}" lIns="{emu(margin)}" '
            f'rIns="{emu(margin)}" tIns="{emu(margin)}" bIns="{emu(margin)}"><a:spAutoFit/></a:bodyPr>'
            f'<a:lstStyle/>{"".join(paragraphs)}</p:txBody>'
        )
    return sp + '</p:sp>'


def rect(x, y, w, h, fill, line=None, radius=False, name="Panel"):
    return shape(name, x, y, w, h, fill, line, "roundRect" if radius else "rect")


def text(x, y, w, h, value, size=16, color=None, bold=False, align="l", name="Text", valign="ctr"):
    return shape(name, x, y, w, h, None, None, text=value, size=size,
                 color=color or COLORS["text"], bold=bold, align=align, valign=valign, margin=0.02)


def circle(x, y, diameter, fill, line=None, name="Circle"):
    return shape(name, x, y, diameter, diameter, fill, line, "ellipse")


def new_slide(eyebrow, title, subtitle=None, number=None):
    global shape_id, current
    shape_id = 1
    current = [rect(0, 0, 13.333, 7.5, COLORS["bg"], name="Background")]
    current.append(rect(0, 0, 13.333, 0.075, COLORS["orange"], name="IDE accent bar"))
    current.append(rect(0.62, 0.42, 0.09, 0.27, COLORS["orange"], radius=True, name="Accent"))
    current.append(text(0.83, 0.37, 11.7, 0.35, eyebrow.upper(), 10, COLORS["orange"], True, name="Section label"))
    current.append(text(0.68, 0.78, 11.9, 0.75, title, 30, COLORS["text"], True, name="Slide title"))
    if subtitle:
        current.append(text(0.72, 1.53, 11.7, 0.47, subtitle, 15, COLORS["muted"], name="Subtitle"))
    if number is not None:
        current.append(text(12.05, 7.12, 0.58, 0.2, f"{number:02d} / 07", 9, COLORS["muted"], align="r", name="Page number"))


def card(x, y, w, h, title, body, marker=None, accent=None):
    current.append(rect(x, y, w, h, COLORS["panel"], COLORS["line"], True, title))
    if marker:
        current.append(text(x + 0.19, y + 0.14, 0.55, 0.35, marker, 12, accent or COLORS["orange"], True, name="Card marker"))
        title_y = y + 0.52
    else:
        title_y = y + 0.2
    current.append(text(x + 0.2, title_y, w - 0.4, 0.42, title, 17, COLORS["text"], True, name="Card title"))
    current.append(text(x + 0.2, title_y + 0.48, w - 0.4, h - (title_y - y) - 0.58, body, 11, COLORS["muted"], name="Card body", valign="t"))


# 1 — Cover
new_slide("Air hockey × JetBrains", "Uhvati pak.\nPobedi Junie.", number=1)
current[4] = text(0.68, 0.78, 6.0, 1.55, "Uhvati pak.\nPobedi Junie.", 38, COLORS["text"], True, name="Cover title")
current.append(text(0.74, 2.55, 5.7, 0.86, "BoothBait pretvara tehnička pitanja u deo brze, takmičarske igre za štand.", 17, "52627A", name="Cover description", valign="t"))
current.append(rect(0.73, 3.62, 5.45, 0.52, COLORS["panel2"], COLORS["line"], True, "Device hint"))
current.append(text(0.88, 3.68, 5.12, 0.36, "TELEFON ILI TABLET ZA IGRU  ·  LAPTOP ZA ORGANIZATORA", 9, COLORS["text"], True, name="Device hint text"))
current.append(rect(7.05, 1.3, 5.55, 3.72, "E8EEF7", "AAB8CB", True, "Air hockey arena"))
current.append(rect(9.81, 1.49, 0.018, 3.31, "BAC6D5", name="Center line"))
current.append(shape("Center circle", 9.16, 2.48, 1.31, 1.31, None, "C4CEDB", "ellipse"))
current.append(rect(7.05, 2.5, 0.2, 1.28, COLORS["blue"], radius=True, name="Player goal"))
current.append(rect(12.4, 2.5, 0.2, 1.28, COLORS["pink"], radius=True, name="Junie goal"))
current.append(circle(8.22, 2.92, 0.75, COLORS["blue"], "D9E5FF", "Player paddle"))
current.append(circle(10.73, 2.92, 0.75, COLORS["pink"], "FFE0EF", "Junie paddle"))
current.append(circle(9.95, 2.12, 0.34, COLORS["orange"], "FFD4B9", "Puck"))
current.append(text(7.38, 4.43, 4.86, 0.27, "IGRAČ                                             JUNIE", 10, COLORS["muted"], True, name="Arena labels"))
slides.append(current)

# 2 — Player flow
new_slide("Iskustvo igrača", "Od QR koda do revanša u četiri koraka.", "Brz ulazak u igru, jasna pravila i rezultat koji se odmah vidi.", 2)
flow = [
    ("Skeniraj", "Otvori igru na telefonu ili tabletu preko QR koda.", "01"),
    ("Izaberi temu", "Odaberi tehničku oblast, Air, prečice ili sve teme.", "02"),
    ("Igraj", "Odgovaraj, skupljaj simbole i nadmudri Junie.", "03"),
    ("Vidi rezultat", "Sačuvaj nadimak i proveri dnevnu rang-listu i nagradu.", "04"),
]
for i, (head, body, mark) in enumerate(flow):
    card(0.72 + i * 3.12, 2.35, 2.88, 2.05, head, body, mark)
for i, (val, label) in enumerate([("90 s", "podrazumevano trajanje"), ("5 s", "za odgovor na pitanje"), ("Touch", "kontrola na telefonu")]):
    x = 0.74 + i * 4.05
    current.append(rect(x, 4.85, 3.75, 1.05, COLORS["panel2"], COLORS["line"], True, "Game stat"))
    current.append(text(x + 0.18, 4.96, 1.13, 0.49, val, 20, COLORS["orange"], True, name="Stat value"))
    current.append(text(x + 1.35, 5.01, 2.18, 0.4, label, 11, COLORS["muted"], name="Stat label"))
slides.append(current)

# 3 — Rules and score
new_slide("Pravila igre", "Znanje ti daje prednost na terenu.", "Odgovori na pitanje, osvoji servis i koristi moći na pravom potezu.", 3)
rule_rows = [
    ("PITANJE", "Tačan odgovor otvara servis; brz odgovor donosi bonus."),
    ("POWER-UP", "Pokupi JetBrains simbol, odgovori na pitanje i otključaj moć."),
    ("MODOVI", "Klasik ili Code Review — prilagodi rundu načinu igre."),
]
for i, (label, body) in enumerate(rule_rows):
    y = 2.25 + i * 1.0
    current.append(rect(0.75, y, 6.05, 0.82, COLORS["panel"], COLORS["line"], True, label))
    current.append(text(0.95, y + 0.12, 1.45, 0.29, label, 11, COLORS["orange"], True, name="Rule label"))
    current.append(text(2.35, y + 0.11, 4.16, 0.54, body, 12, COLORS["text"], name="Rule description"))
current.append(rect(7.05, 2.25, 5.48, 3.05, COLORS["panel"], COLORS["line"], True, "Scoring panel"))
current.append(text(7.33, 2.48, 4.9, 0.4, "VEŠTINA + ZNANJE", 12, COLORS["orange"], True, name="Scoring heading"))
current.append(text(7.33, 2.92, 4.85, 0.65, "Golovi i odbrane daju hokej-poene. Tačni, brzi i tehnički odgovori dodaju poene.", 13, COLORS["text"], name="Scoring explanation", valign="t"))
for i, (value, label) in enumerate([("+100", "gol"), ("+100", "tačan odgovor"), ("+150", "pobeda")]):
    x = 7.32 + i * 1.68
    current.append(rect(x, 4.12, 1.52, 0.86, COLORS["panel2"], COLORS["line"], True, "Score item"))
    current.append(text(x + 0.08, 4.2, 1.36, 0.34, value, 18, COLORS["text"], True, align="c", name="Score value"))
    current.append(text(x + 0.05, 4.58, 1.42, 0.23, label, 9, COLORS["muted"], align="c", name="Score label"))
slides.append(current)

# 4 — Architecture
new_slide("Tehnologija", "Telefon igra. Laptop organizuje.", "Lokalna arhitektura za štand — bez potrebe za javnim cloud servisom.", 4)
nodes = [
    (0.76, "TELEFON / TABLET", "Browser\nDodir\nOffline cache", COLORS["blue"]),
    (4.72, "LAPTOP · KOTLIN + KTOR", "API\nAdmin panel\nDnevna rang-lista", COLORS["orange"]),
    (8.68, "JSON PODACI", "Rezultati\nPodešavanja\nStatistika", COLORS["green"]),
]
for x, head, body, accent in nodes:
    current.append(rect(x, 2.55, 3.15, 2.15, COLORS["panel"], COLORS["line"], True, head))
    current.append(rect(x + 0.22, 2.81, 0.1, 1.55, accent, radius=True, name="Node accent"))
    current.append(text(x + 0.47, 2.82, 2.45, 0.52, head, 13, COLORS["text"], True, name="Node heading"))
    current.append(text(x + 0.48, 3.44, 2.45, 0.95, body, 12, COLORS["muted"], name="Node details", valign="t"))
current.append(text(3.92, 3.31, 0.7, 0.42, "⇄", 24, COLORS["orange"], True, align="c", name="WiFi connector"))
current.append(text(7.88, 3.31, 0.7, 0.42, "⇄", 24, COLORS["orange"], True, align="c", name="Storage connector"))
current.append(text(2.15, 5.25, 9.1, 0.45, "Gradle Wrapper  ·  JDK 21  ·  sinhronizacija rezultata po povratku veze", 13, COLORS["muted"], align="c", name="Technology footer"))
slides.append(current)

# 5 — Topics and Junie
new_slide("JetBrains i pitanja", "JetBrains nije samo logo na ekranu.", "Tehničke teme, simboli alata i Junie kao protivnik u meču.", 5)
topics = ["Java", "Kotlin", "Git", "Algoritmi", "Web", "SQL", "IntelliJ IDEA", "AI agenti", "JetBrains Air", "Prečice"]
for i, topic in enumerate(topics):
    col, row = i % 5, i // 5
    x, y = 0.85 + col * 2.42, 2.34 + row * 0.67
    hot = topic in ("JetBrains Air", "Prečice")
    current.append(rect(x, y, 2.14, 0.47, "EAF1FF" if hot else COLORS["panel"], "B9D2F7" if hot else COLORS["line"], True, topic))
    current.append(text(x + 0.08, y + 0.06, 1.98, 0.34, topic, 11, COLORS["orange"] if hot else COLORS["text"], True, align="c", name="Topic tag"))
card(0.85, 4.12, 5.68, 1.55, "Junie je protivnik", "Podesiva težina i kratke, JetBrains-tematske opaske tokom partije.", "AI", COLORS["pink"])
card(6.78, 4.12, 5.68, 1.55, "Igrač bira temu", "Tehnička pitanja, Air, prečice ili mešavina svih tema.", "Q", COLORS["orange"])
current.append(text(1.0, 6.12, 11.0, 0.4, "Pitanja o tehnologiji dopunjuju samu igru — odgovori utiču na servis, poene i nagradu.", 12, COLORS["muted"], align="c", name="Topics summary"))
slides.append(current)

# 6 — Admin
new_slide("Kontrolna tabla", "Jedan laptop. Ceo štand pod nadzorom.", "Admin panel okuplja povezivanje, podešavanja i rezultate.", 6)
admin_cards = [
    ("Poveži igrača", "Prikaži QR kod i adresu lokalne mreže.", "QR"),
    ("Pokreni rundu", "Podesi trajanje, težinu i način igre.", "▶"),
    ("Prati plasman", "Dnevna rang-lista sa poenima i nagradom.", "#"),
    ("Vidi statistiku", "Mečevi, pobede, golovi i odgovori.", "↗"),
]
for i, (head, body, marker) in enumerate(admin_cards):
    card(0.77 + (i % 2) * 6.02, 2.32 + (i // 2) * 1.65, 5.58, 1.35, head, body, marker)
current.append(rect(0.78, 5.94, 11.58, 0.55, "EAF1FF", "B9D2F7", True, "Run command"))
current.append(text(0.98, 6.02, 11.18, 0.37, "Pokretanje: ./gradlew run  →  laptop otvara /admin  →  igrač skenira QR na istoj Wi-Fi mreži", 11, "29496F", True, name="Run command text"))
slides.append(current)

# 7 — Demo and close
new_slide("Demo uživo · oko jednog minuta", "Prikaži. Skeniraj. Odigraj. Sačuvaj.", "Najbolji završetak prezentacije je kratka partija uživo.", 7)
steps = [
    "Na laptopu otvori admin panel i pokaži QR kod.",
    "Na telefonu skeniraj, izaberi temu i započni meč.",
    "Odgovori na pitanje, odigraj kratku razmenu i završi rundu.",
    "Sačuvaj nadimak i pokaži rezultat, tačne odgovore i nagradu.",
]
for i, item in enumerate(steps):
    y = 2.23 + i * 0.72
    current.append(circle(0.95, y + 0.06, 0.38, COLORS["panel2"], COLORS["green"], "Demo check"))
    current.append(text(0.96, y + 0.06, 0.36, 0.36, "✓", 13, COLORS["green"], True, align="c", name="Check mark"))
    current.append(text(1.53, y, 10.6, 0.5, item, 15, COLORS["text"], name="Demo step"))
for i, (val, label) in enumerate([("Gradle", "JVM testovi"), ("JavaScript", "testovi prolaze"), ("Proba", "telefon + Wi-Fi")]):
    x = 1.05 + i * 3.72
    current.append(rect(x, 5.42, 3.45, 0.83, COLORS["panel"], COLORS["line"], True, "Final item"))
    current.append(text(x + 0.14, 5.51, 1.27, 0.31, "✓ " + val, 12, COLORS["green"] if val != "Proba" else COLORS["orange"], True, name="Final value"))
    current.append(text(x + 1.42, 5.54, 1.88, 0.29, label, 10, COLORS["muted"], name="Final label"))
current.append(text(1.0, 6.52, 10.85, 0.32, "Pre događaja proveri ceo tok na uređaju, Wi-Fi vezi i sa spremnim nagradama.", 10, COLORS["muted"], align="c", name="Closing note"))
slides.append(current)


def group_tree(objects):
    base = (
        '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>'
        '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>'
        '<a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
    )
    return f'<p:spTree>{base}{"".join(objects)}</p:spTree>'


def slide_xml(objects):
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
        'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">'
        f'<p:cSld><p:bg><p:bgPr>{color_fill(COLORS["bg"])}<a:effectLst/></p:bgPr></p:bg>{group_tree(objects)}</p:cSld>'
        '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>'
    )


def write_package():
    ns_rel = "http://schemas.openxmlformats.org/package/2006/relationships"
    with ZipFile(OUT, "w", ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
''' + "".join(f'<Override PartName="/ppt/slides/slide{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>\n' for i in range(1, len(slides) + 1)) + '</Types>')
        zf.writestr("_rels/.rels", f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="{ns_rel}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>''')
        zf.writestr("ppt/presentation.xml", '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
<p:sldIdLst>''' + "".join(f'<p:sldId id="{256 + i}" r:id="rId{i + 2}"/>' for i in range(len(slides))) + f'''</p:sldIdLst><p:sldSz cx="{SW}" cy="{SH}" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>''')
        zf.writestr("ppt/_rels/presentation.xml.rels", f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="{ns_rel}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>''' + "".join(f'<Relationship Id="rId{i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide{i + 1}.xml"/>' for i in range(len(slides))) + '</Relationships>')
        zf.writestr("ppt/slideMasters/slideMaster1.xml", '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
<p:cSld name="BoothBait Master">''' + group_tree([]) + '''</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
<p:sldLayoutIdLst><p:sldLayoutId id="1" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>''')
        zf.writestr("ppt/slideMasters/_rels/slideMaster1.xml.rels", f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="{ns_rel}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>''')
        zf.writestr("ppt/slideLayouts/slideLayout1.xml", '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1"><p:cSld name="Blank">''' + group_tree([]) + '''</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>''')
        zf.writestr("ppt/slideLayouts/_rels/slideLayout1.xml.rels", f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="{ns_rel}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>''')
        zf.writestr("ppt/theme/theme1.xml", '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="BoothBait">
<a:themeElements><a:clrScheme name="BoothBait"><a:dk1><a:srgbClr val="17243A"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="65758B"/></a:dk2><a:lt2><a:srgbClr val="F3F6FB"/></a:lt2>
<a:accent1><a:srgbClr val="087CFA"/></a:accent1><a:accent2><a:srgbClr val="8A5CF6"/></a:accent2><a:accent3><a:srgbClr val="20A4F3"/></a:accent3><a:accent4><a:srgbClr val="159A6B"/></a:accent4><a:accent5><a:srgbClr val="F5B73A"/></a:accent5><a:accent6><a:srgbClr val="D7E0ED"/></a:accent6><a:hlink><a:srgbClr val="087CFA"/></a:hlink><a:folHlink><a:srgbClr val="8A5CF6"/></a:folHlink></a:clrScheme>
<a:fontScheme name="BoothBait"><a:majorFont><a:latin typeface="Aptos Display"/><a:ea typeface="Aptos Display"/><a:cs typeface="Aptos Display"/></a:majorFont><a:minorFont><a:latin typeface="Aptos"/><a:ea typeface="Aptos"/><a:cs typeface="Aptos"/></a:minorFont></a:fontScheme>
<a:fmtScheme name="BoothBait"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>''')
        for i, objects in enumerate(slides, 1):
            zf.writestr(f"ppt/slides/slide{i}.xml", slide_xml(objects))
            zf.writestr(f"ppt/slides/_rels/slide{i}.xml.rels", f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="{ns_rel}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>''')


if __name__ == "__main__":
    write_package()
    print(f"Created {OUT} ({len(slides)} slides)")