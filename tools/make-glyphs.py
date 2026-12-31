"""Saves the letter shapes that make-art.js draws with into tools/glyphs.json.

Only needed to add a character: put it in CHARS, then run (needs `pip install fonttools`)
  python3 tools/make-glyphs.py [folder with the STIX Two fonts]
"""
import json, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

CHARS = {
    'bold': '0123456789JQKA$×−.πinTIPS',
    'italic': 'xecm·',
    'symbol': '↻',
}
FILES = {'bold': 'STIXTwoText.ttf', 'italic': 'STIXTwoText-Italic.ttf', 'symbol': 'STIXTwoMath.otf'}
folder = sys.argv[1] if len(sys.argv) > 1 else '/System/Library/Fonts/Supplemental'

out = {'about': 'Outlines from STIX Two (https://github.com/stipub/stixfonts), Copyright 2001-2021 The STIX Fonts Project Authors, '
                'SIL Open Font License 1.1 (https://openfontlicense.org). Made by make-glyphs.py. 1000 units per em, y points down, w is the width.'}
for style, chars in CHARS.items():
    font = TTFont(os.path.join(folder, FILES[style]))
    if 'fvar' in font:
        font = instantiateVariableFont(font, {'wght': 700})
    assert font['head'].unitsPerEm == 1000
    cmap, glyphs = font.getBestCmap(), font.getGlyphSet()
    out[style] = {}
    for ch in chars:
        glyph, pen = glyphs[cmap[ord(ch)]], SVGPathPen(glyphs, lambda v: str(round(v)))
        glyph.draw(TransformPen(pen, (1, 0, 0, -1, 0, 0)))
        out[style][ch] = {'w': round(glyph.width), 'd': pen.getCommands()}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'glyphs.json'), 'w') as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
    f.write('\n')
