// =============================================
//  cmatrix.js — a chuva do cmatrix (o do terminal) no navegador
// =============================================
// Sem dependências. Reimplementa o comportamento do cmatrix em modo padrão:
// só colunas pares, todas na mesma velocidade (-u 4 = 40ms por passo),
// cabeça branca, rastro que não muda, intervalo aleatório entre um fio e outro.
// (as libs "cmatrix" do npm são o efeito do filme: canvas com fade e katakana)
//
// HTML:
//   <script src="cmatrix.js"></script>
//   <c-matrix rows="18" cols="44"></c-matrix>   grade fixa: o tamanho vem da grade
//   <c-matrix></c-matrix>                       preenche a caixa: dê width/height no CSS
//
// atributos (espelham as flags do cmatrix):
//   update="4"    -u  atraso = update × 10ms (0 = um passo por frame)
//   async         -a  cada coluna numa velocidade
//   color="red"   -C  cor do rastro: green red blue white yellow cyan magenta black
//                     (ou qualquer cor CSS: "#ff8800"); a cabeça continua branca
//   rainbow       -r  cada caractere numa cor sorteada a cada passo (ignora color)
//   chars="01"        caracteres usados (padrão: ! até z); use uma fonte monoespaçada que tenha todos
//   paused            congela a chuva; tire o atributo pra voltar
//   static            desenha um quadro e não anima
//   honor-reduced-motion   fica parada se o sistema pedir menos animação
//                          (por padrão chove sempre: no Windows, "efeitos de animação"
//                          desligado faz o navegador pedir isso pra toda página)
//
// cores pelo CSS da página (o atributo color ganha do CSS):
//   c-matrix   { color: ...; font: ...; line-height: ... }   rastro
//   c-matrix b { color: ... }                                cabeça do fio
// paleta: os nomes usam a paleta padrão do xterm; pra usar a do seu terminal,
//   :root { --cm-green: #98971a; --cm-blue: #458588; ... }   (--cm-head = cor da cabeça)
//
// JS sem DOM (pra desenhar em canvas, terminal, etc):
//   const rain = new CMatrix.Rain(rows, cols, { async: false, chars: '01' });
//   rain.step();  rain.at(i, j) -> { ch, head } | null   (i: 0..rows-1)
//   rain.toHTML(rainbow) -> string pronta pra innerHTML (cabeça em <b>)

(() => {
  const NONE = -1;   // célula nunca usada
  const SP   = -2;   // célula apagada
  const DEFAULT_CHARS = Array.from({ length: 90 }, (_, k) => String.fromCharCode(33 + k)).join(''); // ! .. z
  const rnd = n => Math.floor(Math.random() * n);
  const escHTML = c => c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c;

  // as 8 cores que o -C aceita, com os valores padrão do xterm
  const XTERM = {
    black: '#000000', red: '#cd0000', green: '#00cd00', yellow: '#cdcd00',
    blue:  '#0000ee', magenta: '#cd00cd', cyan: '#00cdcd', white: '#e5e5e5',
  };
  const RAINBOW = ['green', 'blue', 'yellow', 'cyan', 'magenta'];   // as que o -r sorteia
  const named = name => `var(--cm-${name}, ${XTERM[name]})`;

  // ---------- motor: só a grade e o passo, sem DOM ----------
  class Rain {
    constructor(rows, cols, { async = false, chars = DEFAULT_CHARS } = {}) {
      this.rows  = Math.max(4, rows | 0);
      this.cols  = Math.max(1, cols | 0);
      this.async = async;
      this.chars = [...chars];
      this.html  = this.chars.map(escHTML);
      this.count = 1;
      // linha 0 é escondida: é onde nasce cada fio. val guarda índice em chars (ou NONE/SP)
      this.val  = Array.from({ length: this.rows + 1 }, () => new Int16Array(this.cols).fill(NONE));
      this.head = Array.from({ length: this.rows + 1 }, () => new Uint8Array(this.cols));
      this.gap  = new Int16Array(this.cols);   // passos até soltar o próximo fio
      this.len  = new Int16Array(this.cols);   // comprimento do fio atual
      this.upd  = new Uint8Array(this.cols);   // -a: velocidade da coluna (1 rápida .. 3 lenta)
      for (let j = 0; j < this.cols; j += 2) {
        this.gap[j] = rnd(this.rows) + 1;
        this.len[j] = rnd(this.rows - 3) + 3;
        this.upd[j] = rnd(3) + 1;
        this.val[1][j] = SP;
      }
    }

    step() {
      const { rows, cols, val, head } = this;
      const glyph = () => rnd(this.chars.length);
      this.count = this.count % 4 + 1;
      for (let j = 0; j < cols; j += 2) {
        if (this.async && this.count <= this.upd[j]) continue;

        if (val[0][j] === NONE && val[1][j] === SP) {   // topo livre: conta o intervalo e solta um fio novo
          if (this.gap[j] > 0) this.gap[j]--;
          else {
            this.len[j] = rnd(rows - 3) + 3;
            val[0][j] = glyph();
            this.gap[j] = rnd(rows) + 1;
          }
        }

        let i = 0, top = true;
        while (i <= rows) {
          while (i <= rows && val[i][j] < 0) i++;      // pula o vazio
          if (i > rows) break;
          const start = i;
          let n = 0;
          while (i <= rows && val[i][j] >= 0) { head[i][j] = 0; i++; n++; }
          if (i > rows) { val[start][j] = SP; continue; }   // encostou no fundo: só vai apagando o rabo
          val[i][j] = glyph();                              // a cabeça desce um caractere
          head[i][j] = 1;
          if (n > this.len[j] || !top) { val[start][j] = SP; val[0][j] = NONE; }
          top = false;
          i++;
        }
      }
    }

    at(i, j) {
      const v = this.val[i + 1][j];
      return v < 0 ? null : { ch: this.chars[v], head: !!this.head[i + 1][j] };
    }

    toHTML(rainbow = false) {
      const { rows, cols, val, head, html } = this;
      let out = '';
      for (let i = 1; i <= rows; i++) {
        for (let j = 0; j < cols; j++) {
          const v = val[i][j];
          out += v < 0 ? ' '
            : head[i][j] ? `<b>${html[v]}</b>`
            : rainbow    ? `<i class="cm-${RAINBOW[rnd(RAINBOW.length)]}">${html[v]}</i>`
            : html[v];
        }
        if (i < rows) out += '\n';
      }
      return out;
    }
  }

  // ---------- <c-matrix> ----------
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');

  // padrão com especificidade zero e no começo do <head>: qualquer CSS da página ganha
  const css = document.createElement('style');
  css.textContent =
    `:where(c-matrix){display:block;white-space:pre;overflow:hidden;line-height:1.2;color:${named('green')}}` +
    `:where(c-matrix) b{font-weight:inherit;color:var(--cm-head, ${named('white')})}` +
    ':where(c-matrix) i{font-style:inherit}' +
    RAINBOW.map(c => `:where(c-matrix) .cm-${c}{color:${named(c)}}`).join('');
  document.head.prepend(css);

  class CMatrixElement extends HTMLElement {
    static observedAttributes = ['rows', 'cols', 'async', 'chars', 'paused', 'static', 'honor-reduced-motion',
                                 'color', 'rainbow'];

    connectedCallback() {
      this.paint();
      this.build();
      this.sync();
      if (!this.fixed) {
        this.ro = new ResizeObserver(() => this.refit());
        this.ro.observe(this);
        document.fonts?.ready.then(() => this.refit());   // métrica muda quando a fonte carrega
      }
    }

    disconnectedCallback() {
      this.halt();
      this.ro?.disconnect();
      this.ro = null;
    }

    attributeChangedCallback(name) {
      if (!this.rain) return;                              // ainda não conectou
      if (name === 'paused' || name === 'static' || name === 'honor-reduced-motion') return this.sync();
      if (name === 'color') return this.paint();
      if (name === 'rainbow') return this.draw();
      this.disconnectedCallback();                         // grade/opções mudaram: recomeça
      this.connectedCallback();
    }

    build(size) {
      const rows = +this.getAttribute('rows') || 0;
      const cols = +this.getAttribute('cols') || 0;
      this.fixed = rows > 0 && cols > 0;
      const fit = this.fixed ? null : size || this.measure();
      this.rain = new Rain(rows || fit.rows, cols || fit.cols, {
        async: this.hasAttribute('async'),
        chars: this.getAttribute('chars') || DEFAULT_CHARS,
      });
      for (let k = 0; k < this.rain.rows * 4; k++) this.rain.step();   // já abre chovendo
      this.draw();
    }

    // quantas células cabem na caixa, com a fonte que a página deu
    measure() {
      const probe = document.createElement('span');
      probe.textContent = '0000000000';
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
      this.appendChild(probe);
      const cw = probe.getBoundingClientRect().width / 10;
      probe.remove();
      const cs = getComputedStyle(this);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
      return {
        cols: Math.floor(this.clientWidth / cw) || 80,
        rows: Math.floor(this.clientHeight / lh) || 24,
      };
    }

    refit() {
      const size = this.measure();
      if (size.rows !== this.rain.rows || size.cols !== this.rain.cols) this.build(size);
    }

    sync() {
      const run = this.isConnected &&
                  !this.hasAttribute('paused') && !this.hasAttribute('static') &&
                  !(this.hasAttribute('honor-reduced-motion') && REDUCED.matches);
      if (run && !this.raf) { this.last = 0; this.acc = 0; this.raf = requestAnimationFrame(this.tick); }
      if (!run) this.halt();
    }

    halt() {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
    }

    // rAF: em aba no background o navegador pausa sozinho
    tick = t => {
      if (!this.raf) return;                                     // parado no meio do caminho
      const u = this.getAttribute('update');
      const delay = u === null ? 40 : Math.max(0, +u || 0) * 10;
      if (this.last) this.acc += Math.min(t - this.last, 250);   // voltando do background não dispara 100 passos
      this.last = t;
      let moved = false;
      if (delay === 0) { this.rain.step(); moved = true; }
      else while (this.acc >= delay) { this.rain.step(); this.acc -= delay; moved = true; }
      if (moved) this.draw();
      this.raf = requestAnimationFrame(this.tick);
    };

    draw() {
      this.innerHTML = this.rain.toHTML(this.hasAttribute('rainbow'));
    }

    // color="nome" vira a cor do rastro; sem o atributo, o CSS da página manda
    paint() {
      const c = (this.getAttribute('color') || '').trim();
      if (c) {
        this.style.color = XTERM[c.toLowerCase()] ? named(c.toLowerCase()) : c;
        this.painted = true;
      } else if (this.painted) {                // só limpa o que a gente mesmo pôs
        this.style.color = '';
        this.painted = false;
      }
    }
  }

  window.CMatrix = { Rain };
  if (!customElements.get('c-matrix')) customElements.define('c-matrix', CMatrixElement);
})();
