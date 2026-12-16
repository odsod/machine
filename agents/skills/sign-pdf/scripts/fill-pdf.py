#!/usr/bin/env -S uv run --script
# /// script
# dependencies = ["pypdf", "reportlab", "pillow"]
# ///
"""Overlay text and images on one page of a PDF. Coordinates are PDF points
from the bottom-left corner. Usage:

  fill-pdf.py IN OUT [--page N] [--text X,Y,TEXT]... [--image X,Y,WIDTH,PNG]...
"""
import argparse
from io import BytesIO

from pypdf import PdfReader, PdfWriter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

p = argparse.ArgumentParser()
p.add_argument("src")
p.add_argument("out")
p.add_argument("--page", type=int, default=1, help="1-based page number")
p.add_argument("--size", type=float, default=11, help="font size")
p.add_argument("--text", action="append", default=[], metavar="X,Y,TEXT")
p.add_argument("--image", action="append", default=[], metavar="X,Y,WIDTH,PNG")
a = p.parse_args()

writer = PdfWriter(clone_from=a.src)
page = writer.pages[a.page - 1]
box = page.mediabox
buf = BytesIO()
c = canvas.Canvas(buf, pagesize=(float(box.width), float(box.height)))
c.setFont("Helvetica", a.size)
for spec in a.text:
    x, y, text = spec.split(",", 2)
    c.drawString(float(x), float(y), text)
for spec in a.image:
    x, y, w, path = spec.split(",", 3)
    img = ImageReader(path)
    iw, ih = img.getSize()
    w = float(w)
    c.drawImage(img, float(x), float(y), width=w, height=w * ih / iw, mask="auto")
c.save()
buf.seek(0)
page.merge_page(PdfReader(buf).pages[0])
writer.write(a.out)
