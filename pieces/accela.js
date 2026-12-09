// peça do accela (orange pi 5), feita no https://ascii.rest/make/ (colada pelo burddan)
// segue o contrato de peça do ascii.rest: exporta meta + uma função default.
// uso: <ascii-art src="pieces/accela.js" mono></ascii-art>   (sem mono: canvas colorido)

export const meta = {
  name: "images",
  category: "companies",
  note: "the images logo, glinting now and then",
  cols: 37,
  rows: 21,
  fps: 30,
  options: { shine: 3 },
  // The logo's 7 colours for a light page, then for a dark one; each as drawn, then twice lighter for the glint.
  palette: [
    "#fefcf9", "#7bdc11", "#feaa18", "#fde1b0", "#d0f2a7", "#a3e653",
    "#fcc666", "#fefdfb", "#a9e864", "#fec869", "#feeccc", "#e0f7c6",
    "#c3ef8f", "#fdda9c", "#fffefd", "#d7f5b8", "#ffe6ba", "#fef6e7",
    "#f1fbe5", "#e3f8cb", "#feeed1", "#fefcf9", "#7bdc11", "#feaa18",
    "#fde1b0", "#d0f2a7", "#a3e653", "#fcc666", "#fefdfb", "#a9e864",
    "#fec869", "#feeccc", "#e0f7c6", "#c3ef8f", "#fdda9c", "#fffefd",
    "#d7f5b8", "#ffe6ba", "#fef6e7", "#f1fbe5", "#e3f8cb", "#feeed1",
  ],
};

// In a <pre>, in the page's own colour.
const MONO = String.raw`

            __        _pppqq888888^
            d88q,  _p8888888888"
             "888,q888888888P"
             _p88__"88888P"'
       .____p888888888888,
      q888888888PPPP888888qqqq,
      d8888P"')b    _8''"888888
   __p8888     8(   d"    |8888
  \88888""8q_  _8_qpP   _pP"888q_
  "8888"   '"qp8888888pP"    8888b
   d888_....)8888888888p     q888P
  _8888Y^^^^888P8888888PYYYYY888P
  88888     "888qPOp888"     d888,
  "8888p ._pP"8P8q8888"Yq_, _8888P
    '88888"    qP"")q    "88888P"
     88888q,  \8    Op   _888P'
     "888888qq8(_   _8qp88888P
         '"8888888888888P^^Y"
           "888P""8888P'

`;

// On a canvas, and the colour of each cell: an index into the logo's colours.
const ART = String.raw`

            __        _pppqq888888^
            d88q,  _p8888888888"
             "888,q888888888P"
             _p88__"88888P"'
       .____p888888888888,
      q8888888888888888888qqqq,
      d888888888888888888888888
   __p8888888888888888888888888
  \8888888888888888888888888888q_
  "888888888888888888888888888888b
   d88888888888888888888888888888P
  _88888888888888888888888888888P
  8888888888888888888888888888888,
  "888888888888888888888888888888P
    '88888888888888888888888888P"
     888888888888888888888888P'
     "88888888888888888888888P
         '"8888888888888P^^Y"
           "888P""8888P'

`;
const INK = String.raw`

            44        4111111111154
            41114  4111111111114
             41114414111111114
             222243411211144
       3333222222222222223
      3222222222200022222222223
      2222200006000006000222222
   3322222000006000060000002222
  3222220000000060006000000002223
  32222000000333333633000000002222
   2222000000333363333330000002222
  3222200000333366263333000002226
  22222000000333363333300000002223
  32222000000033633633000000022223
    32222600000600006000006222223
     22222000006000060000022223
     3222222202000000222222223
         32222222222222222223
           3222222222223

`;

const START = 0.5; // seconds before the first glint
const PASS = 2; // seconds a glint takes to cross
const HALF = 5; // half its width, in cells
const LEAN = 0.9; // cells it shifts left a row down, so it leans like a slash
const SOLID = "8dbqpPYOo0"; // what the glint turns to slashes; thin edges keep their shape

const lines = (art) => art.slice(1, -1).split("\n").map((line) => line.padEnd(meta.cols));

export default function images({ shine = meta.options.shine } = {}) {
  const { cols, rows } = meta;
  const mono = lines(MONO), art = lines(ART), ink = lines(INK);
  const n = meta.palette.length / 6;
  const every = shine > 0 ? Math.max(shine, PASS + 0.5) : 0;
  // The glint crosses the logo's ink, edge to edge, rather than the whole frame.
  let lo = Infinity, hi = -Infinity;
  for (const pic of [mono, art])
    pic.forEach((line, y) => {
      for (let x = 0; x < cols; x++) if (line[x] !== " ") (lo = Math.min(lo, x + LEAN * y)), (hi = Math.max(hi, x + LEAN * y));
    });
  const span = hi - lo + 2 * HALF;

  return (t, { paper = false, color } = {}) => {
    const pic = color ? art : mono;
    const since = t - START;
    const at = every && since >= 0 ? lo - HALF + (span * (since % every)) / PASS : -Infinity;
    const out = [];
    for (let y = 0; y < rows; y++) {
      let line = "";
      for (let x = 0; x < cols; x++) {
        let ch = pic[y][x];
        if (ch !== " ") {
          const d = Math.abs(x + LEAN * y - at);
          let k = d < HALF ? 1 - d / HALF : 0;
          k = k * k * (3 - 2 * k);
          if (k > 0.55 && SOLID.includes(ch)) ch = "/";
          if (color) color[y * cols + x] = (paper ? 0 : 3 * n) + (k > 0.6 ? 2 : k > 0.25 ? 1 : 0) * n + parseInt(ink[y][x], 36);
        }
        line += ch;
      }
      out.push(line);
    }
    return out.join("\n");
  };
}
