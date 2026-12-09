// =============================================
//  omnix — dashboard de hosts (design)
// =============================================

const CONFIG = {
  refreshEvery: 30_000,     // probe silencioso a cada N ms
  demo: true,               // dados de mentira; troque probe() pelos dados reais
  demoAll: 'up',            // só pra ver: 'up' liga todos, 'down' derruba todos, null = como está no DEMO
};

const HOSTS = [
  { id: 'nexus',     jp: 'ネクサス',     os: 'linux',            addr: '100.72.123.5',  dns: 'nexus.wired',     ascii: { piece: 'torus-knot' } },
  { id: 'navi',      jp: 'ナビ',         os: 'windows 11 · wsl', addr: '100.96.76.110', dns: 'navi.wired',      ascii: { src: 'pieces/navi.js' } },
  { id: 'accela',    jp: 'アクセラ',     os: 'linux · arm64',    addr: '—',             dns: 'accela.wired',    ascii: { src: 'pieces/accela.js', mono: true } },
  { id: 'cyberia',   jp: 'サイベリア',   os: 'linux',            addr: '—',             dns: 'cyberia.wired',   anim: 'cmatrix' },
];

// =============================================
//  PROBE — único ponto pra plugar dados reais.
//  Deve resolver com:
//  {
//    online:   boolean,
//    uptime:   number | null,   // segundos (quando online)
//    lastSeen: number | null,   // timestamp ms (quando offline)
//    history:  boolean[24],     // 1 por hora, da mais antiga pra agora
//  }
// =============================================
const DEMO = {
  nexus:     { online: true,  uptime: 4 * 86400 + 7 * 3600 + 12 * 60, lastSeen: null,
               history: '111111111111111011111111' },
  navi:      { online: true,  uptime: 5 * 3600 + 23 * 60,             lastSeen: null,
               history: '111111111111000000111111' },
  accela:    { online: false, uptime: null, lastSeen: Date.now() - (2 * 3600 + 14 * 60) * 1000,
               history: '111111111111111111111000' },
  cyberia:   { online: true,  uptime: 41 * 86400 + 3 * 3600 + 51 * 60, lastSeen: null,
               history: '111111111111111111111111' },
};

async function probe(host) {
  const d = DEMO[host.id];
  const r = { ...d, history: [...d.history].map(c => c === '1') };
  if (CONFIG.demoAll === 'down' && r.online) {
    Object.assign(r, { online: false, uptime: null, lastSeen: Date.now() - 4 * 60 * 1000 });
    r.history[23] = false;                     // caiu nesta última hora
  }
  if (CONFIG.demoAll === 'up' && !r.online) {
    Object.assign(r, { online: true, uptime: 12 * 60, lastSeen: null });
    r.history[23] = true;                      // voltou nesta última hora
  }
  return r;
}

// =============================================
//  estado + render
// =============================================
const state = Object.fromEntries(HOSTS.map(h => [h.id, null])); // null = probing
let lastProbe = null;

// último resultado conhecido: a página já abre com ele e o probe atualiza por cima
// (com dados reais o probe leva tempo; assim a tela nunca abre vazia)
const CACHE_KEY = 'omnix:last';

function loadCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (!c) return;
    for (const h of HOSTS) if (c.state[h.id]) state[h.id] = c.state[h.id];
    lastProbe = new Date(c.at);
  } catch { /* cache corrompido: ignora */ }
}

function saveCache() {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ state, at: lastProbe.getTime() })); } catch { /* sem storage */ }
}

const pad2  = n => String(n).padStart(2, '0');
const esc   = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function fmtUptime(sec) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor(sec % 86400 / 3600);
  const m = Math.floor(sec % 3600 / 60);
  return d ? `${d}d ${pad2(h)}h ${pad2(m)}m` : `${h}h ${pad2(m)}m`;
}

function fmtAgo(ts) {
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return 'just now';
  return `${fmtUptime(sec)} ago`;
}

// arte parada (h.art): "@" vira o LED de status
function renderArt(art) {
  return esc(art.replace(/^\n/, '')).replace('@', '<span class="led">o</span>');
}

// { piece: 'torus-knot' } → piece="torus-knot"; { mono: true } → mono
const asciiAttrs = a => Object.entries(a).map(([k, v]) => v === true ? k : `${k}="${v}"`).join(' ');

function hostTemplate(h) {
  return `
<section class="host" id="host-${h.id}" data-state="probe">
  <div class="host-titlebar">
    <span>~/hosts/${h.id}</span>
    <span class="badge"></span>
  </div>
  <div class="host-body">
    <div class="host-art-box">${h.anim === 'cmatrix'
      ? '<c-matrix class="host-art host-art-lg" rows="18" cols="44" color="white"></c-matrix>'   // cmatrix.js
      : h.ascii
      // vendor/ascii.rest; motion: anima mesmo com "efeitos de animação" do Windows desligado
      ? `<ascii-art class="host-art host-ascii" ${asciiAttrs(h.ascii)} label="${h.id}" options='{"motion":true}'></ascii-art>`
      : `<pre class="host-art${h.artSize ? ` host-art-${h.artSize}` : ''}">${renderArt(h.art)}</pre>`}</div>
    <div class="host-name">${h.id}<span class="host-jp">${h.jp}</span></div>
    <div class="host-sep">${'-'.repeat(h.id.length + 6)}</div>
    <div class="host-info">
      <span class="k">status</span><span class="v v-state" data-f="status"></span>
      <span class="k">addr</span>  <span class="v v-static copyable" data-f="addr" title="click to copy">${h.addr}</span>
      <span class="k">dns</span>   <span class="v v-static copyable" title="click to copy">${h.dns}</span>
      <span class="k">os</span>    <span class="v v-static">${h.os}</span>
      <span class="k" data-f="timeKey">uptime</span><span class="v" data-f="time"></span>
    </div>
    <div class="history">
      <div class="history-cells" data-f="history"></div>
      <div class="history-axis"><span>-24h</span><span>-12h</span><span>now</span></div>
    </div>
  </div>
</section>`;
}

const BADGE = { up: '[  UP  ]', down: '[ DOWN ]' };
const SPIN  = ['[*     ]', '[**    ]', '[***   ]', '[ ***  ]', '[  *** ]', '[   ***]',
               '[    **]', '[     *]', '[    **]', '[   ***]', '[  *** ]', '[ ***  ]', '[***   ]', '[**    ]'];

function updateHost(h) {
  const el = document.getElementById(`host-${h.id}`);
  if (!el) return;
  const r = state[h.id];
  const f = name => el.querySelector(`[data-f="${name}"]`);

  if (!r) {
    el.dataset.state = 'probe';
    f('status').textContent = 'probing';
    f('time').textContent   = '...';
    // primeiro probe: placeholder pra faixa não colapsar; num refresh mantém o histórico antigo
    if (!f('history').textContent) f('history').innerHTML = `<span class="cell-wait">${'░'.repeat(24)}</span>`;
    return; // badge fica com o spinner (tickSpinner)
  }

  el.dataset.state = r.online ? 'up' : 'down';
  el.querySelector('c-matrix')?.toggleAttribute('paused', !r.online);   // host down: a chuva congela
  const ascii = el.querySelector('ascii-art');                          // host down: fps 0 = quadro parado
  if (ascii && ascii.hasAttribute('fps') === r.online) {                // só mexe quando muda (cada troca reinicia a peça)
    if (r.online) ascii.removeAttribute('fps'); else ascii.setAttribute('fps', '0');
  }
  el.querySelector('.badge').textContent = r.online ? BADGE.up : BADGE.down;
  f('status').textContent  = r.online ? 'online' : 'offline';
  f('timeKey').textContent = r.online ? 'uptime' : 'seen';
  f('time').textContent    = r.online
    ? (r.uptime != null ? fmtUptime(r.uptime) : '—')
    : (r.lastSeen != null ? fmtAgo(r.lastSeen) : 'never');
  f('history').innerHTML = (r.history || [])
    .map(up => up ? '█' : '<span class="cell-down">░</span>')
    .join('');
}

function updateLastProbe() {
  let p = lastProbe
    ? `last probe ${pad2(lastProbe.getHours())}:${pad2(lastProbe.getMinutes())}:${pad2(lastProbe.getSeconds())}`
    : 'probing...';
  if (CONFIG.demo) p += ' · mock data';
  document.getElementById('last-probe').textContent = p;
}

let spinFrame = 0;
function tickSpinner() {
  spinFrame = (spinFrame + 1) % SPIN.length;
  for (const h of HOSTS) {
    if (state[h.id]) continue;
    const badge = document.querySelector(`#host-${h.id} .badge`);
    if (badge) badge.textContent = SPIN[spinFrame];
  }
}
setInterval(tickSpinner, 90);

function render() {
  document.getElementById('hosts').innerHTML = HOSTS.map(hostTemplate).join('');
  HOSTS.forEach(updateHost);
  updateLastProbe();
}

// roda os probes; com `visible` os hosts voltam pro estado probing (spinner)
function probeAll(visible) {
  if (visible) {
    HOSTS.forEach(h => { state[h.id] = null; updateHost(h); });
    updateLastProbe();
  }
  const jobs = HOSTS.map(h => probe(h).then(r => {
    state[h.id] = r;
    updateHost(h);
    updateLastProbe();
    return [h, r];
  }));
  Promise.allSettled(jobs).then(res => {
    conn.probes = res.some(x => x.status === 'fulfilled');   // nenhum respondeu = backend fora
    updateConn();
    if (!conn.probes) return;
    lastProbe = new Date(); updateLastProbe(); saveCache();
  });
  return jobs;
}

// =============================================
//  sem conexão
// =============================================
// a tela NO CONNECTION aparece quando o navegador fica offline ou quando
// nenhum probe responde (probe() rejeitou pra todos os hosts). some sozinha
// quando a conexão volta. ?noconn na URL força a tela, só pra ver.
const conn = { browser: navigator.onLine, probes: true };
const FORCE_NOCONN = new URLSearchParams(location.search).has('noconn');

function updateConn() {
  document.body.toggleAttribute('data-noconn', FORCE_NOCONN || !conn.browser || !conn.probes);
}

addEventListener('offline', () => { conn.browser = false; updateConn(); });
addEventListener('online',  () => { conn.browser = true;  updateConn(); probeAll(false); });

// =============================================
//  interação
// =============================================
function copyText(text) {
  // clipboard API só existe em contexto seguro (https/localhost); via IP do tailnet cai no fallback
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  return Promise.resolve();
}

document.addEventListener('click', e => {
  const el = e.target.closest('.copyable');
  if (!el || el.dataset.flash) return;
  const text = el.textContent;
  if (text === '—') return;
  copyText(text).then(() => {
    el.dataset.flash = '1';
    el.textContent = 'copied';
    setTimeout(() => { el.textContent = text; delete el.dataset.flash; }, 900);
  });
});

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'r') probeAll(true);
});

// =============================================
//  init
// =============================================
updateConn();     // já abre na tela certa se estiver offline (ou com ?noconn)
loadCache();
render();
probeAll(false);

setInterval(() => probeAll(false), CONFIG.refreshEvery);
