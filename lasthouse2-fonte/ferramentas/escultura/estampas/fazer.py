#!/usr/bin/env python3
"""Estampas originais das roupas (branco = tinta). Saem em PGM, que a oficina lê direto."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, os
AQUI = os.path.dirname(os.path.abspath(__file__)); F = '/usr/share/fonts/opentype/inter/InterDisplay-Black.otf'
def salvar(im, nome, N): im.resize(N, Image.LANCZOS).convert('L').save(os.path.join(AQUI, nome + '.pgm'))
def fatia(d, cx, cy, s, linha):
    # fatia de pizza: borda redonda em cima, ponta embaixo, três rodelas e queijo pingando
    P = lambda x, y: (cx + x * s, cy + y * s)
    d.polygon([P(-.78, -.52), P(.78, -.52), P(0, 1.0)], outline=255, width=linha); d.rounded_rectangle([*P(-.92, -.86), *P(.92, -.5)], radius=int(.18 * s), outline=255, width=linha)
    for x, y, r in ((-.28, -.18, .17), (.27, -.10, .16), (-.02, .33, .15)): d.ellipse([*P(x - r, y - r), *P(x + r, y + r)], fill=255)
    for x, h in ((-.42, .30), (.12, .22), (.50, .16)): d.rounded_rectangle([*P(x - .06, -.52), *P(x + .06, -.52 + h)], radius=int(.06 * s), fill=255)
W = 1024; im = Image.new('L', (W, W), 0); d = ImageDraw.Draw(im); fatia(d, 512, 330, 270, 34); f = ImageFont.truetype(F, 300); b = d.textbbox((0, 0), 'PIZZA', font=f); d.text((512 - (b[0] + b[2]) / 2, 640), 'PIZZA', font=f, fill=255); salvar(im, 'pizza', (256, 256))
im = Image.new('L', (W, W), 0); d = ImageDraw.Draw(im); fatia(d, 512, 480, 430, 52); salvar(im, 'fatia', (256, 256))
# a camiseta do canal: casinha com uma janela acesa
im = Image.new('L', (W, W), 0); d = ImageDraw.Draw(im); d.polygon([(512, 90), (820, 350), (752, 350), (752, 640), (272, 640), (272, 350), (204, 350)], fill=255); d.rectangle([640, 130, 700, 260], fill=255)
d.rectangle([566, 400, 690, 520], fill=0); d.rectangle([586, 420, 620, 452], fill=255); d.rectangle([636, 420, 670, 452], fill=255); d.rectangle([586, 468, 620, 500], fill=255); d.rectangle([636, 468, 670, 500], fill=255); d.rectangle([350, 420, 470, 640], fill=0); d.ellipse([438, 520, 454, 536], fill=255)
f = ImageFont.truetype(F, 178); b = d.textbbox((0, 0), 'LAST HOUSE', font=f); k = 960 / (b[2] - b[0]); f = ImageFont.truetype(F, int(178 * k)); b = d.textbbox((0, 0), 'LAST HOUSE', font=f); d.text((512 - (b[0] + b[2]) / 2, 720), 'LAST HOUSE', font=f, fill=255); salvar(im, 'casa', (384, 384))
