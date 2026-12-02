#!/usr/bin/env python3
"""Genera la app de cada negocio a partir de su carpeta en negocios/.

Uso:
    python3 herramientas/generar.py              # todos los negocios
    python3 herramientas/generar.py mi-negocio   # solo uno (también si tiene "version_fija")

Cada carpeta negocios/<negocio>/ tiene:
    negocio.json      nombre, color y datos de la proforma (ver negocios/_plantilla/)
    logo.png o .jpg   logo del negocio (fondo transparente o blanco)
    inventario.xlsx   opcional: la plantilla de inventario llena (o inventario.csv)

El resultado queda en n/<negocio>/ y se publica en <sitio>/n/<negocio>/.
Cada negocio guarda sus datos aparte en el celular, aunque use el mismo sitio.

Requiere: pip install pillow openpyxl
"""
import csv
import hashlib
import json
import re
import shutil
import sys
import unicodedata
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
NEGOCIOS = RAIZ / "negocios"
SALIDA = RAIZ / "n"
VENDOR = ["jspdf.umd.min.js", "xlsx.full.min.js", "pdf.min.js", "pdf.worker.min.js"]
# Colores provisionales para negocios que aún no tienen el suyo (se elige uno según el nombre de la carpeta).
COLORES_PROVISIONALES = ["#1f5fa8", "#0f766e", "#b45309", "#7c3aed", "#be123c", "#15803d", "#0e7490", "#9a3412"]
FUENTE = Path(__file__).resolve().parent / "fuentes" / "Barlow-Bold.ttf"


class ErrorNegocio(Exception):
    pass


# ---------- Colores ----------

def hex_rgb(h):
    h = h.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if not re.fullmatch(r"[0-9a-fA-F]{6}", h):
        raise ErrorNegocio(f"El color «{h}» no es válido. Usa el formato #1f5fa8.")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rgb_hex(c):
    return "#%02x%02x%02x" % tuple(max(0, min(255, round(v))) for v in c)


def mezcla(a, b, t):
    """t=0 da a, t=1 da b."""
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def luminancia(c):
    def canal(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (canal(v) for v in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contraste(a, b):
    la, lb = sorted((luminancia(a), luminancia(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def paleta(color):
    """Colores de marca para modo claro y oscuro a partir de un solo color."""
    blanco, negro = (255, 255, 255), (26, 16, 22)
    superficie_osc, fondo_osc = (34, 28, 36), (22, 18, 26)
    base = hex_rgb(color)
    # Modo claro: el color tal cual, salvo que sea tan claro que no se lea sobre blanco.
    claro = base
    while contraste(claro, blanco) < 3 and luminancia(claro) > 0.02:
        claro = mezcla(claro, (0, 0, 0), 0.08)
    tinta = blanco if contraste(blanco, claro) >= contraste(negro, claro) else negro
    # Modo oscuro: el color aclarado hasta que se lea sobre el fondo oscuro.
    osc = base
    while contraste(osc, superficie_osc) < 4.5 and luminancia(osc) < 0.9:
        osc = mezcla(osc, blanco, 0.08)
    tinta_osc = negro if contraste(negro, osc) >= contraste(blanco, osc) else blanco
    return {
        "marca": rgb_hex(claro), "tinta": rgb_hex(tinta), "suave": rgb_hex(mezcla(claro, blanco, 0.88)),
        "marca_osc": rgb_hex(osc), "tinta_osc": rgb_hex(tinta_osc), "suave_osc": rgb_hex(mezcla(fondo_osc, base, 0.22)),
        "sombra": "rgba(%d,%d,%d,.28)" % tuple(round(v) for v in claro),
        "borde": rgb_hex(mezcla(claro, blanco, 0.82)),
    }


# ---------- Inventario ----------

def norm(s):
    s = unicodedata.normalize("NFD", str(s).lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"(\d),(\d)", r"\1.\2", s).strip()


def columna(h):
    """Mismas reglas que «Importar Excel» dentro de la app."""
    h = norm(h)
    reglas = [
        (r"codigo|^cod\b|sku", "code"), (r"costo|compra", "costo"), (r"mayor desde|desde", "md"), (r"por mayor|mayorista", "pm"),
        (r"precio|p\.?\s*unit|venta|pvp", "price"), (r"se vende", "unit"),
        (r"stock|cant|existencia", "stock"), (r"categ|familia|linea", "cat"), (r"tipo|subcat", "tipo"),
        (r"unidad|^u\.?m", "unit"), (r"otros nombres|sinonim|alias", "syn"), (r"medida", "medida"),
        (r"material", "material"), (r"marca", "marca"), (r"proveedor", "proveedor"),
        (r"producto|nombre|descrip|articulo", "name"),
    ]
    for patron, clave in reglas:
        if re.search(patron, h):
            return clave
    return None


def unidad(u):
    u = norm(u or "")
    if not u:
        return "unid"
    for patron, clave in [(r"m2|m²|metro cuadrado", "m2"), (r"par", "par"), (r"cient", "ciento"), (r"caja", "caja"),
                          (r"plancha", "plancha"), (r"juego", "juego"), (r"metro|^m$|^ml$", "metro")]:
        if re.search(patron, u):
            return clave
    return "unid"


def numero(v):
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)):
        return float(v)
    m = re.search(r"-?\d+(?:[.,]\d+)?", str(v).replace("S/", ""))
    return float(m.group(0).replace(",", ".")) if m else None


def leer_filas(ruta):
    if ruta.suffix.lower() == ".csv":
        with open(ruta, encoding="utf-8-sig", newline="") as f:
            return [list(r) for r in csv.reader(f)]
    import openpyxl
    wb = openpyxl.load_workbook(ruta, data_only=True, read_only=True)
    hoja = wb["Inventario"] if "Inventario" in wb.sheetnames else wb.worksheets[0]
    return [list(r) for r in hoja.iter_rows(values_only=True)]


def leer_inventario(ruta):
    filas = leer_filas(ruta)
    fila_titulos = next((i for i, r in enumerate(filas)
                         if sum(1 for c in r if c is not None and columna(c)) >= 2
                         and any(c is not None and columna(c) == "name" for c in r)), None)
    if fila_titulos is None:
        raise ErrorNegocio(f"No encontré la fila de títulos (Producto, Precio…) en {ruta.name}.")
    col = {}
    for i, h in enumerate(filas[fila_titulos]):
        clave = columna(h) if h is not None else None
        if clave and clave not in col:
            col[clave] = i
    if "name" not in col or "price" not in col:
        raise ErrorNegocio(f"{ruta.name} necesita al menos las columnas Producto y Precio.")

    def g(r, k):
        i = col.get(k)
        v = r[i] if i is not None and i < len(r) else None
        if v is None:
            return ""
        if isinstance(v, float) and v.is_integer() and k != "price":
            v = int(v)
        return str(v).strip()

    productos, codigos, avisos = [], set(), []
    for n, r in enumerate(filas[fila_titulos + 1:], start=fila_titulos + 2):
        nombre, precio = g(r, "name"), numero(r[col["price"]] if col["price"] < len(r) else None)
        if not nombre:
            continue
        if not precio or precio <= 0:
            avisos.append(f"fila {n}: «{nombre}» sin precio, la salté")
            continue
        codigo = g(r, "code") or "P-%04d" % (len(productos) + 1)
        if codigo in codigos:
            avisos.append(f"fila {n}: el código {codigo} está repetido, le puse otro")
            codigo = f"{codigo}-{n}"
        codigos.add(codigo)
        stock = numero(g(r, "stock"))
        ficha = {k: g(r, k) for k in ("medida", "material", "marca", "proveedor") if g(r, k)}
        costo = numero(g(r, "costo"))
        if costo:
            ficha["costo"] = costo
        pm, md = numero(g(r, "pm")), numero(g(r, "md"))
        extra = {"pm": round(pm, 2), **({"md": md} if md and md > 0 else {})} if pm and 0 < pm < precio else {}
        productos.append({**extra,
            "c": codigo, "cat": g(r, "cat") or "Otros", "tipo": g(r, "tipo") or "General", "n": nombre,
            "u": unidad(g(r, "unit")), "p": round(precio, 2), "s": int(stock) if stock is not None else 0,
            "syn": [s.strip() for s in re.split(r"[,|;]", g(r, "syn")) if s.strip()], "real": True, "ficha": ficha,
        })
    if not productos:
        raise ErrorNegocio(f"{ruta.name} no tiene productos con nombre y precio.")
    return productos, avisos


def frase_ejemplo(productos):
    nums = ["dos", "tres", "cuatro"]
    partes = [f"{nums[i]} {p['n'].lower()}" for i, p in enumerate(productos[:3])]
    return ", ".join(partes[:-1]) + (" y " if len(partes) > 1 else "") + partes[-1]


# ---------- Imágenes ----------

def recortar(logo):
    """Quita el margen vacío (transparente o blanco) alrededor del logo."""
    logo = logo.convert("RGBA")
    fondo = Image.new("RGBA", logo.size, (255, 255, 255, 0))
    caja = logo.getchannel("A").point(lambda a: 255 if a > 10 else 0).getbbox()
    sin_blanco = Image.alpha_composite(Image.new("RGBA", logo.size, (255, 255, 255, 255)), logo).convert("L")
    caja2 = sin_blanco.point(lambda v: 255 if v < 245 else 0).getbbox()
    caja = caja2 if caja2 and caja and (caja2[2] - caja2[0]) * (caja2[3] - caja2[1]) < (caja[2] - caja[0]) * (caja[3] - caja[1]) else caja
    return logo.crop(caja) if caja else logo


def iniciales(nombre):
    palabras = [p for p in re.findall(r"[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]+", nombre)
                if p.lower() not in {"de", "del", "la", "las", "el", "los", "y", "e", "sac", "eirl", "srl", "sa"}]
    ignorar = {"ferreteria", "ferretería", "comercial", "distribuidora", "negocio", "inversiones", "corporacion", "corporación"}
    utiles = [p for p in palabras if p.lower() not in ignorar] or palabras or ["N"]
    return "".join(p[0] for p in utiles[:2]).upper()


def logo_iniciales(nombre, color, lado=800):
    """Logo provisional: las iniciales del negocio en blanco sobre su color."""
    im = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, lado - 1, lado - 1), radius=round(lado * 0.22), fill=hex_rgb(color) + (255,))
    texto = iniciales(nombre)
    fuente = ImageFont.truetype(str(FUENTE), round(lado * (0.50 if len(texto) > 1 else 0.60)))
    caja = d.textbbox((0, 0), texto, font=fuente)
    d.text(((lado - (caja[2] - caja[0])) / 2 - caja[0], (lado - (caja[3] - caja[1])) / 2 - caja[1]), texto, font=fuente, fill=(255, 255, 255, 255))
    return im


def icono(logo, lado, zona, redondo):
    lienzo = Image.new("RGBA", (lado, lado), (255, 255, 255, 0 if redondo else 255))
    if redondo:
        mascara = Image.new("L", (lado, lado), 0)
        ImageDraw.Draw(mascara).rounded_rectangle((0, 0, lado - 1, lado - 1), radius=round(lado * 0.22), fill=255)
        lienzo.paste((255, 255, 255, 255), mask=mascara)
    caja = round(lado * zona)
    l = logo.copy()
    l.thumbnail((caja, caja), Image.LANCZOS)
    lienzo.alpha_composite(l, ((lado - l.width) // 2, (lado - l.height) // 2))
    return lienzo


# ---------- Generación ----------

def bloque_cfg(cfg):
    return "/*CFG*/" + json.dumps(cfg, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + "/*/CFG*/"


def reemplazar(texto, viejo, nuevo, veces=None):
    n = texto.count(viejo)
    if n == 0 or (veces is not None and n != veces):
        raise ErrorNegocio(f"La plantilla index.html cambió: no encontré «{viejo[:50]}» ({n} veces).")
    return texto.replace(viejo, nuevo)


def generar(slug):
    origen = NEGOCIOS / slug
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
        raise ErrorNegocio(f"El nombre de carpeta «{slug}» debe ir en minúsculas, sin tildes ni espacios (ej. ferreteria-el-perno).")
    datos = json.loads((origen / "negocio.json").read_text(encoding="utf-8"))
    nombre = (datos.get("nombre") or "").strip()
    if not nombre:
        raise ErrorNegocio("Falta «nombre» en negocio.json.")
    corto = (datos.get("nombre_app") or nombre)[:30]
    color = (datos.get("color") or "").strip() or COLORES_PROVISIONALES[int(hashlib.sha1(slug.encode()).hexdigest(), 16) % len(COLORES_PROVISIONALES)]
    colores = paleta(color)

    logos = [p for p in (origen / "logo.png", origen / "logo.jpg", origen / "logo.jpeg") if p.exists()]
    provisional = not logos
    logo = recortar(Image.open(logos[0])) if logos else logo_iniciales(nombre, colores["marca"])
    # icono.png: ícono propio de la app (sin tocar la proforma). Lo usa la app genérica n/app/.
    icono_propio = Image.open(origen / "icono.png").convert("RGBA") if (origen / "icono.png").exists() else None
    limpio = bool(datos.get("limpio"))
    # marca_app: nombre de la app (ej. "Stockia.pe") en el ícono, título, encabezado y bienvenida.
    marca_app = (datos.get("marca_app") or "").strip()
    icono_mask = Image.open(origen / "icono-maskable.png").convert("RGBA") if (origen / "icono-maskable.png").exists() else None

    inventario, avisos = None, []
    for nombre_inv in ("inventario.xlsx", "inventario.csv"):
        if (origen / nombre_inv).exists():
            inventario, avisos = leer_inventario(origen / nombre_inv)
            break

    destino = SALIDA / slug
    if destino.exists():
        shutil.rmtree(destino)
    (destino / "icons").mkdir(parents=True)

    # App limpia: sin logo en la proforma (el dueño sube el suyo en ⚙), sin inventario ni ventas de ejemplo.
    # "prueba": {...} hace la prueba gratis de 24 horas (n/prueba/): inventario de ejemplo, contador y pantalla para activar.
    prueba = datos.get("prueba")
    negocio = {"nombre": nombre, "logo": "" if (limpio or prueba) and provisional else "logo-proforma.png"}
    for clave_json, clave_app in [("ruc", "ruc"), ("direccion", "direccion"), ("celular", "celular"),
                                  ("dueno", "dueno"), ("ayudante", "ayudante")]:
        if datos.get(clave_json):
            negocio[clave_app] = str(datos[clave_json]).strip()
    if datos.get("siguiente_proforma"):
        negocio["siguiente"] = int(datos["siguiente_proforma"])
    cfg = {"slug": slug, "db": "pedido-por-voz--" + slug, "marca": colores["marca"], "negocio": negocio}
    if limpio:
        cfg["limpio"] = True
    if marca_app:
        cfg["app"] = {"nombre": marca_app, "logo": "icons/icon-192.png"}
    if prueba:
        cfg["prueba"] = prueba
    if datos.get("version"):
        cfg["version"] = str(datos["version"])
    if inventario:
        cfg["inventario"] = inventario
        cfg["ejemplo"] = datos.get("frase_ejemplo") or frase_ejemplo(inventario)
    elif datos.get("frase_ejemplo"):
        cfg["ejemplo"] = datos["frase_ejemplo"]

    html = (RAIZ / "index.html").read_text(encoding="utf-8")
    html = re.sub(r"/\*CFG\*/.*?/\*/CFG\*/", lambda m: bloque_cfg(cfg), html, count=1, flags=re.S)
    if "/*CFG*/" + json.dumps(cfg, ensure_ascii=False, separators=(",", ":"))[:20] not in html:
        raise ErrorNegocio("La plantilla index.html no tiene el bloque /*CFG*/.")
    html = reemplazar(html, "<title>Pedido por Voz</title>", f"<title>{escape(marca_app or corto + ' · Pedidos')}</title>", 1)
    html = reemplazar(html, '<meta name="theme-color" content="#b0195a">', f'<meta name="theme-color" content="{colores["marca"]}">', 1)
    html = reemplazar(html, '<meta name="apple-mobile-web-app-title" content="Pedidos">',
                      f'<meta name="apple-mobile-web-app-title" content="{escape(marca_app or corto)}">', 1)
    html = reemplazar(html, '"vendor/', '"../../vendor/')
    html = reemplazar(html, "rgba(176,25,90,.28)", colores["sombra"])
    # Proforma en pantalla: color de tinta y bordes del talonario
    html = reemplazar(html, "--pk:#b0195a}", f'--pk:{colores["marca"]}}}', 1)
    html = reemplazar(html, "#e6d3dc", colores["borde"])
    html = reemplazar(html, "#ecd9e2", colores["borde"])
    if cfg.get("ejemplo"):
        html = re.sub(r'(<p class="hint" id="mic-hint">)Ejemplo: “[^”]*”\.', lambda m: m.group(1) + "Ejemplo: “" + escape(cfg["ejemplo"]) + "”.", html, count=1)
    estilo = (
        '<style id="marca-negocio">\n'
        f':root{{--brand:{colores["marca"]};--brand-ink:{colores["tinta"]};--brand-soft:{colores["suave"]}}}\n'
        '@media (prefers-color-scheme: dark){:root:not([data-theme="light"])'
        f'{{--brand:{colores["marca_osc"]};--brand-ink:{colores["tinta_osc"]};--brand-soft:{colores["suave_osc"]}}}}}\n'
        f':root[data-theme="dark"]{{--brand:{colores["marca_osc"]};--brand-ink:{colores["tinta_osc"]};--brand-soft:{colores["suave_osc"]}}}\n'
        "</style>\n</head>"
    )
    html = reemplazar(html, "</head>", estilo, 1)
    (destino / "index.html").write_text(html, encoding="utf-8")

    # Íconos y logo de la proforma
    if icono_propio:
        icono_propio.resize((512, 512), Image.LANCZOS).save(destino / "icons/icon-512.png", optimize=True)
        icono_propio.resize((192, 192), Image.LANCZOS).save(destino / "icons/icon-192.png", optimize=True)
        if icono_mask:
            icono_mask.resize((512, 512), Image.LANCZOS).convert("RGB").save(destino / "icons/maskable-512.png", optimize=True)
        else:
            mk = Image.new("RGBA", (512, 512), hex_rgb(colores["marca"]) + (255,))
            chico = icono_propio.resize((410, 410), Image.LANCZOS)
            mk.alpha_composite(chico, (51, 51))
            mk.convert("RGB").save(destino / "icons/maskable-512.png", optimize=True)
        logo.resize((400, 400), Image.LANCZOS).save(destino / "logo-proforma.png", optimize=True)
    elif provisional:
        # Sin logo todavía: ícono y proforma con las iniciales. Al poner logo.png se reemplazan.
        logo.resize((512, 512), Image.LANCZOS).save(destino / "icons/icon-512.png", optimize=True)
        logo.resize((192, 192), Image.LANCZOS).save(destino / "icons/icon-192.png", optimize=True)
        maskable = Image.new("RGB", (512, 512), hex_rgb(colores["marca"]))
        chico = logo_iniciales(nombre, colores["marca"], 360)
        maskable.paste(chico, (76, 76), chico)
        maskable.save(destino / "icons/maskable-512.png", optimize=True)
        logo.resize((400, 400), Image.LANCZOS).save(destino / "logo-proforma.png", optimize=True)
    else:
        icono(logo, 512, 0.80, True).save(destino / "icons/icon-512.png", optimize=True)
        icono(logo, 192, 0.80, True).save(destino / "icons/icon-192.png", optimize=True)
        icono(logo, 512, 0.60, False).convert("RGB").save(destino / "icons/maskable-512.png", optimize=True)
        pf = logo.copy()
        pf.thumbnail((800, 800), Image.LANCZOS)
        pf.save(destino / "logo-proforma.png", optimize=True)

    manifest = json.loads((RAIZ / "manifest.webmanifest").read_text(encoding="utf-8"))
    manifest.update({"name": f"{nombre} · Pedidos", "short_name": corto[:12], "theme_color": colores["marca"],
                     "description": f"Pedidos por voz y proformas de {nombre}."})
    if marca_app:
        manifest.update({"name": marca_app, "short_name": marca_app[:12],
                         "description": f"{marca_app}: pedidos por voz, inventario y proformas para tu negocio."})
    if datos.get("nombre_instalada"):
        manifest["short_name"] = datos["nombre_instalada"][:12]
        manifest["name"] = datos["nombre_instalada"]
    (destino / "manifest.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")

    archivos = ["index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png",
                "logo-proforma.png"]
    huella = hashlib.sha1()
    for a in archivos:
        huella.update((destino / a).read_bytes())
    for v in VENDOR:
        huella.update((RAIZ / "vendor" / v).read_bytes())
    sw = (RAIZ / "herramientas" / "sw-negocio.js").read_text(encoding="utf-8")
    sw = sw.replace("__CACHE__", f"ppv-{slug}-{huella.hexdigest()[:10]}").replace("__PREFIJO__", f"ppv-{slug}-")
    sw = sw.replace("__CORE__", json.dumps(["./"] + archivos + ["../../vendor/" + v for v in VENDOR]))
    (destino / "sw.js").write_text(sw, encoding="utf-8")
    return inventario, avisos, provisional


def escape(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def indice(slugs):
    """Página n/index.html con el enlace de cada negocio (para ti, no para los clientes)."""
    filas = []
    for s in slugs:
        d = json.loads((NEGOCIOS / s / "negocio.json").read_text(encoding="utf-8"))
        filas.append(f'<li><a href="{s}/">{escape(d["nombre"])}</a> <code>n/{s}/</code></li>')
    (SALIDA / "index.html").write_text(
        '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        '<meta name="robots" content="noindex"><title>Negocios</title>'
        '<style>body{font:16px/1.5 system-ui,sans-serif;margin:24px 16px;max-width:640px}code{color:#666}</style></head><body>'
        f'<h1>Negocios</h1><ul>{"".join(filas)}</ul></body></html>\n', encoding="utf-8")


def main():
    pedidos = sys.argv[1:]
    todos = sorted(p.name for p in NEGOCIOS.iterdir() if p.is_dir() and not p.name.startswith("_") and (p / "negocio.json").exists())
    for s in pedidos:
        if s not in todos:
            sys.exit(f"No existe negocios/{s}/negocio.json")
    errores = 0
    for s in pedidos or todos:
        # "version_fija": true en negocio.json congela la app de ese negocio: solo se regenera si la nombras.
        if not pedidos and (NEGOCIOS / s / "negocio.json").exists() and json.loads((NEGOCIOS / s / "negocio.json").read_text(encoding="utf-8")).get("version_fija") and (SALIDA / s / "index.html").exists():
            print(f"= {s}: versión fija, no se tocó (para actualizarla: python3 herramientas/generar.py {s})")
            continue
        try:
            inv, avisos, provisional = generar(s)
            print(f"✓ {s}: n/{s}/ " + (f"({len(inv)} productos)" if inv else "(inventario de muestra)" if not json.loads((NEGOCIOS / s / "negocio.json").read_text(encoding="utf-8")).get("limpio") else "(app limpia, sin inventario)")
                  + (" · logo y color provisionales" if provisional else ""))
            for a in avisos:
                print("   aviso:", a)
        except (ErrorNegocio, OSError, ValueError) as e:
            errores += 1
            print(f"✗ {s}: {e}")
    if not pedidos:
        vivos = set(todos)
        for viejo in SALIDA.iterdir() if SALIDA.exists() else []:
            if viejo.is_dir() and viejo.name not in vivos:
                shutil.rmtree(viejo)
                print(f"- {viejo.name}: borrada (ya no está en negocios/)")
    SALIDA.mkdir(exist_ok=True)
    indice(todos)
    sys.exit(1 if errores else 0)


if __name__ == "__main__":
    main()
