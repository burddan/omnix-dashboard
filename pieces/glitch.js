// glitch — interferência de sinal pra qualquer arte em texto, no formato de peça do ascii.rest.
//
// A arte fica parada; a cada `every` segundos vem uma rajada curta: faixas de linhas
// escorregam pro lado, parte dos caracteres vira ruído (0/1) e às vezes a imagem toda
// dá um tranco de uma coluna. A rajada anda em passos picotados (`rate` por segundo) e
// cada passo usa aleatório com semente, então o quadro não depende do fps de quem desenha.
//
//   import { glitch } from './glitch.js';
//   export default glitch(ART, { name: 'navi', every: 5, start: 2.5 });
//
// e na página: <ascii-art src="pieces/navi.js"></ascii-art>

// gerador com semente (mulberry32): mesmo passo, mesmo quadro
const seeded = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function glitch(art, {
  name  = 'glitch',
  every = 5,       // segundos entre uma rajada e outra
  start = 0.5,     // segundos até a primeira
  burst = 0.75,    // duração da rajada
  rate  = 14,      // passos por segundo dentro da rajada
  noise = '01',    // o que entra no lugar dos caracteres
  fps   = 30,
} = {}) {
  const base = art.replace(/^\n/, '').replace(/\n$/, '').split('\n');
  const cols = Math.max(...base.map(l => l.length));
  const rows = base.length;
  const pad  = base.map(l => l.padEnd(cols));
  const still = pad.join('\n');

  // empurra a linha dx colunas (a largura não muda: o que passa da borda some)
  const shift = (line, dx) => dx > 0
    ? ' '.repeat(dx) + line.slice(0, cols - dx)
    : line.slice(-dx) + ' '.repeat(-dx);

  const meta = {
    name, cols, rows, fps,
    category: 'fx',
    note: 'arte parada com rajadas de interferência de sinal',
    still: 0,
  };

  function make() {
    return t => {
      const since = t - start;
      if (since < 0) return still;
      const phase = since % every;
      if (phase >= burst) return still;

      const rnd = seeded(Math.floor(since / every) * 7919 + Math.floor(phase * rate) * 104729 + 1);
      const out = pad.slice();

      const bands = 1 + Math.floor(rnd() * 3);              // 1 a 3 faixas
      for (let b = 0; b < bands; b++) {
        const y0 = Math.floor(rnd() * rows);
        const h  = 1 + Math.floor(rnd() * 3);               // de 1 a 3 linhas
        const dx = (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 3));
        for (let y = y0; y < Math.min(rows, y0 + h); y++) {
          out[y] = [...shift(out[y], dx)]
            .map(ch => ch !== ' ' && rnd() < 0.3 ? noise[Math.floor(rnd() * noise.length)] : ch)
            .join('');
        }
      }
      if (rnd() < 0.25) {                                   // tranco da imagem toda
        const dx = rnd() < 0.5 ? -1 : 1;
        for (let y = 0; y < rows; y++) out[y] = shift(out[y], dx);
      }
      return out.join('\n');
    };
  }

  return { meta, default: make };
}
