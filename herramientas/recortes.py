"""Deja cada recorte listo para el 3D: color con transparencia y su mapa.

Uso: python herramientas/recortes.py <carpeta con p-*.png> <carpeta de salida>
El mapa guarda en R el volumen, en G y B hacia dónde mira la tela y en A dónde
va el estampado. El volumen sale de resolver una ecuación de Poisson adentro de
la silueta: las mangas se inflan por su lado y el torso por el suyo.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ENT, SAL = sys.argv[1], sys.argv[2]
os.makedirs(SAL, exist_ok=True)
ALTO = 1000


def desenfoca(a, r):
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype("uint8"))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r)), float) / 255


def infla(m):
    """Poisson multirresolución: rápido aun en siluetas grandes."""
    niveles, a = [], m
    while min(a.shape) > 24:
        niveles.append(a)
        a = np.asarray(Image.fromarray((a * 255).astype("uint8")).resize((a.shape[1] // 2, a.shape[0] // 2), Image.BOX), float) / 255
    niveles.append(a)
    h = np.zeros_like(niveles[-1])
    for a in reversed(niveles):
        if h.shape != a.shape:
            h = np.asarray(Image.fromarray(h.astype("float32")).resize((a.shape[1], a.shape[0]), Image.BILINEAR), float) * 4
        d = (a > .5)
        for _ in range(160):
            p = np.pad(h, 1)
            h = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] + 1) / 4 * d
    h = np.sqrt(h)
    return h / h.max()


def prepara(nombre, im, estampado=None, clara=False):
    im = im.crop(im.getchannel("A").getbbox())
    e = ALTO / im.height
    im = im.resize((round(im.width * e), ALTO), Image.LANCZOS)
    a = np.asarray(im, float).copy() / 255
    # El borde guardaba luz del fondo: se jala el color de adentro hacia afuera.
    alfa = np.clip((a[..., 3] - .3) / .65, 0, 1)
    # Cierre: un bordado semitransparente adentro de la prenda no es borde.
    solido = Image.fromarray(((a[..., 3] > .985) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.MinFilter(15))
    firme = (np.asarray(solido) > 127).astype(float)
    a[..., 3] = np.maximum(a[..., 3], firme)
    peso = desenfoca(firme, 3) + 1e-3
    adentro = np.dstack([desenfoca(a[..., i] * firme, 3) / peso for i in range(3)])
    k = np.clip((.985 - desenfoca(firme, 1.2)) * 2.2, 0, 1)[..., None]
    rgb = a[..., :3] * (1 - k) + np.clip(adentro, 0, 1) * k
    fino = Image.fromarray((np.dstack([rgb, alfa]) * 255).round().astype("uint8"), "RGBA")
    fino.save(f"{SAL}/{nombre}.webp", quality=82, alpha_quality=90, method=6)
    chico = fino.resize((fino.width // 2, ALTO // 2), Image.LANCZOS)
    chico.save(f"{SAL}/{nombre}-500.webp", quality=78, alpha_quality=85, method=6)

    w, h = fino.width * 512 // ALTO, 512
    m = np.asarray(fino.getchannel("A").resize((w, h), Image.LANCZOS), float) / 255
    z = infla(m)
    lum = np.asarray(fino.convert("RGB").convert("L").resize((w, h), Image.LANCZOS), float) / 255
    lleno = lum * m + (1 - m) * (lum * m).sum() / m.sum()
    pliegue = desenfoca(lleno, 2) - desenfoca(lleno, 16)
    pliegue = pliegue / (np.abs(pliegue[m > .9]).std() * 6 + 1e-6)
    alto = z * 46 + np.clip(pliegue, -1, 1) * 4.5
    gy, gx = np.gradient(alto)
    n = np.dstack([-gx, -gy, np.ones_like(gx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    marca = np.zeros_like(m)
    if estampado:
        x0, y0, x1, y1 = [round(v * t) for v, t in zip(estampado, (w, h, w, h))]
        zona = np.zeros_like(m); zona[y0:y1, x0:x1] = 1
        dif = (desenfoca(lleno, .6) - desenfoca(lleno, 22)) * (-1 if clara else 1)
        marca = np.clip((dif - (.012 if clara else .018)) / .05, 0, 1) * desenfoca(zona, 4)
    # Alfa mínima de 1/3: webp y el navegador borran el color donde el alfa es cero.
    mapa = np.dstack([z, n[..., 0] * .5 + .5, n[..., 1] * .5 + .5])
    Image.fromarray((mapa * 255).round().astype("uint8"), "RGB").save(f"{SAL}/{nombre}-mapa.webp", quality=86, method=6)
    if estampado:
        Image.fromarray((marca * 255).astype("uint8")).convert("RGB").save(f"{SAL}/{nombre}-marca.webp", quality=70, method=6)
    return [fino.width, fino.height]


def abre(n):
    return Image.open(f"{ENT}/p-{n}.png").convert("RGBA")


datos = {}
datos["hoodie-negro-frente"] = prepara("hoodie-negro-frente", abre("hoodie-negro-frente"))
datos["hoodie-gris-frente"] = prepara("hoodie-gris-frente", abre("hoodie-gris-frente"))
datos["hoodie-negro-espalda"] = prepara("hoodie-negro-espalda", abre("hoodie-negro-espalda"), (.24, .26, .75, .60))
datos["hoodie-gris-espalda"] = prepara("hoodie-gris-espalda", abre("hoodie-gris-espalda"), (.20, .28, .74, .60), True)

# El pants se fotografió en maniquí: se quitan la cadera de arriba y los pies.
p = abre("pants-negro-frente")
tapa = Image.new("L", (p.width * 4, p.height * 4), 0)
borde = [(150, 125), (205, 118), (213, 72), (240, 80), (290, 88), (345, 90), (400, 88), (450, 79), (481, 69), (491, 118), (550, 125),
         (550, 935), (532, 936), (500, 943), (460, 946), (420, 946), (392, 940), (350, 940), (306, 938), (280, 944), (240, 946), (200, 943), (168, 934), (150, 930)]
ImageDraw.Draw(tapa).polygon([(x * 4, y * 4) for x, y in borde], fill=255)
tapa = np.asarray(tapa.resize(p.size, Image.LANCZOS), float) / 255
q = np.asarray(p, float).copy(); q[..., 3] *= tapa; L0 = q[..., :3].copy()
q[..., :3] *= np.array([.62, .62, .70])  # la foto del pants está más clara que las del hoodie
negro = Image.fromarray(q.astype("uint8"), "RGBA")
datos["pants-negro-frente"] = prepara("pants-negro-frente", negro)

# No hay foto del pants gris solo: se recrea con la forma del negro y el tono medido en la foto con modelo.
L = L0.mean(2) / 255
dentro = q[..., 3] > 240
base = np.median(L[dentro])
suave = desenfoca(L, 1.0)
tono = .63 + np.clip((suave - base) * 1.75, -.30, .24)
azar = np.random.default_rng(1)
jaspe = desenfoca(azar.random(L.shape), .7); jaspe = (jaspe - jaspe.mean()) / jaspe.std() * .022
g = np.clip(tono + jaspe, 0, 1)
gris = np.dstack([g * 1.0, g * .995, g * .985]) * 255
Image.fromarray(np.dstack([gris, q[..., 3]]).astype("uint8"), "RGBA").save(f"{ENT}/p-pants-gris-frente.png")
datos["pants-gris-frente"] = prepara("pants-gris-frente", abre("pants-gris-frente"))

open("fuente/tienda/medidas.js", "w").write("// Lo genera herramientas/recortes.py: ancho y alto de cada recorte.\nexport const MEDIDAS = " + json.dumps(datos, separators=(",", ":")) + ";\n")
print(datos)
