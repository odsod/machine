---
name: sign-pdf
description: "Fill in and sign a PDF form with Oscar's handwritten signature or initials, then show the signed page for review. Use when a form, letter, or agreement needs Oscar's signature, initials, or typed field values before it is sent."
---

# Sign PDF

## Signature files

- Full signature: `~/Code/git.lan/odsod/brain/raw/assets/oscar-signature.png`.
- Initials: `~/Code/git.lan/odsod/brain/raw/assets/oscar-initials.png`.
- Both are transparent PNGs in dark blue ink, trimmed with a 20 px border.
- Treat them like credentials: use them only on documents Oscar asked to sign.
  Never upload them to other services.

## Steps

1. Work on a copy in the scratchpad or `/tmp`. Never edit the original.
2. Find field positions: `pdftotext -bbox <pdf> -`. It gives `yMin` from the
   top. A text baseline in PDF points is about `page height - yMin - 10.5` at
   11 pt.
3. Fill and sign in one call:

   ```sh
   ~/.agents/skills/sign-pdf/scripts/fill-pdf.py in.pdf out.pdf --page 1 \
     --text "105,279,2026-12-16" --text "67.5,307,X" \
     --image "215,139,98,$HOME/Code/git.lan/odsod/brain/raw/assets/oscar-signature.png"
   ```

   `--image` is `X,Y,WIDTH,PNG`; `X,Y` is the bottom-left corner. About 100 pt
   wide fits a normal signature line.
4. Render and check for overlaps: `pdftoppm -r 110 -png -f N -l N out.pdf /tmp/p`,
   then read the PNG. Move items and run again until nothing overlaps.
5. Give Oscar the absolute path of the signed PDF and wait for approval before
   sending it anywhere.

## Re-capture

- Sign on white paper and take a photo with the Pixel.
- Crop the photo, then `magick <crop> -colorspace gray -lat 40x40-12% -morphology Open Disk:1`
  gives the ink mask. Use the negated, slightly blurred mask as the alpha of a
  `#1a2a6c` fill, then `-trim +repage -bordercolor none -border 20`.
