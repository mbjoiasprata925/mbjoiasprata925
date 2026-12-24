// Vitrine, sacola e pedido pelo WhatsApp
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const R = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const cent = v => Math.round((+v || 0) * 100), limpo = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const mem = { ler(k, p) { try { return JSON.parse(localStorage.getItem('p925-' + k)) ?? p; } catch { return p; } }, por(k, v) { try { localStorage.setItem('p925-' + k, JSON.stringify(v)); } catch {} } };
const CATS = { aliancas: 'Alianças', aneis: 'Anéis', brincos: 'Brincos', colares: 'Colares', correntes: 'Correntes', pulseiras: 'Pulseiras', conjuntos: 'Conjuntos' };
const ehAnel = p => p.cat === 'aneis' || p.cat === 'aliancas', cod = p => p.cod ? ` (${p.cod})` : '';
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;

const Loja = window.Loja = { dados: window.LOJA, esc, R, cent, CATS, $, $$, desenha, torrada, idb };
const cfg = () => Loja.dados.config, todos = () => Loja.dados.produtos.filter(p => p.ativo), acha = id => todos().find(p => p.id === id);

// rascunho do painel, guardado só no aparelho do lojista
function idb(op, v) { return new Promise(ok => { try { const r = indexedDB.open('prata925', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onerror = () => ok(null);
  r.onsuccess = () => { const s = r.result.transaction('kv', op === 'ler' ? 'readonly' : 'readwrite').objectStore('kv'), q = op === 'ler' ? s.get('rascunho') : op === 'por' ? s.put(v, 'rascunho') : s.delete('rascunho'); q.onsuccess = () => ok(op === 'ler' ? q.result ?? null : true); q.onerror = () => ok(null); }; } catch { ok(null); } }); }

const E = { n: 24, cat: '', busca: '', para: '', preco: '', ordem: '', sofav: false, q: { para: 'ela', estilo: 'brilho', ate: '200' } };
let sac = mem.ler('sacola', []), fav = mem.ler('fav', []), aro = mem.ler('aro', ''), cupom = mem.ler('cupom', '');

// ---------- preços ----------
const pix = c => Math.round(c * (100 - (+cfg().pixDesc || 0)) / 100);
const parc = c => { const n = Math.min(+cfg().parcelas || 1, Math.floor(c / cent(cfg().parcelaMin || 1))); return n > 1 ? `${n}x de ${R(Math.ceil(c / n))}` : ''; };
const condicao = c => !c ? 'Resposta pelo WhatsApp' : [cfg().pixDesc > 0 ? `${R(pix(c))} no Pix` : '', parc(c)].filter(Boolean).join(' ou ');
const precoHtml = p => !(p.preco > 0) ? '<p class="preco cons">Consulte o valor</p>' : `<p class="preco">${p.de > p.preco ? `<s>${R(cent(p.de))}</s>` : ''}${R(cent(p.preco))}</p>`;
const src = Loja.src = f => window.FOTOS?.[f] || f;
const foto = (p, i = 0) => esc(src(p.fotos[i]) || (p.peca3d ? `fotos/${p.peca3d}.webp` : ''));
const img = (p, lazy = 1) => foto(p) ? `<img src="${foto(p)}" alt="${esc(p.nome)}" width="800" height="800"${lazy ? ' loading="lazy"' : ''}>` : '';

// ---------- cartões ----------
const card = p => { const v = p.estoque <= 0, op = p.tamanhos.length || p.gravar; return `<article class="card${v ? ' esg' : ''}"><div class="area">${v || p.selo ? `<span class="selo">${v ? 'Esgotado' : esc(p.selo)}</span>` : ''}
  <button class="im f-${esc(p.fundo)}" data-ver="${esc(p.id)}" tabindex="-1" aria-hidden="true">${img(p)}</button>${p.video ? '<span class="play"><svg viewBox="0 0 12 12" fill="currentColor"><path d="M2 1l9 5-9 5z"/></svg>Vídeo</span>' : ''}
  <button class="fav" data-fav="${esc(p.id)}" aria-pressed="${fav.includes(p.id)}" aria-label="Favoritar ${esc(p.nome)}"><svg viewBox="0 0 24 24" stroke-linejoin="round"><path d="M12 20S3.500 14.800 3.500 8.900A4.600 4.600 0 0 1 12 6.600a4.600 4.600 0 0 1 8.500 2.300C20.500 14.800 12 20 12 20z"/></svg></button></div>
  <h3><button data-ver="${esc(p.id)}">${esc(p.nome)}</button></h3>${precoHtml(p)}<p class="cd">${p.preco > 0 ? condicao(cent(p.preco)) : p.cod ? 'Código ' + esc(p.cod) : 'Resposta pelo WhatsApp'}</p>
  <button class="bt${op || v ? ' vazio' : ''}" ${v || op ? 'data-ver' : 'data-add'}="${esc(p.id)}">${v ? 'Ver peça' : p.tamanhos.length ? (ehAnel(p) ? 'Escolher aro' : 'Escolher tamanho') : p.gravar ? 'Gravar e pedir' : 'Pôr na sacola'}</button></article>`; };

function vitrine() {
  let l = todos().filter(p => (!E.cat || p.cat === E.cat) && (!E.sofav || fav.includes(p.id)) && (!E.para || p.para.includes(E.para)) && (!E.busca || limpo(E.busca).split(/\s+/).every(t => limpo([p.nome, p.cod, p.desc, p.selo, CATS[p.cat], p.medidas].join(' ')).includes(t))));
  if (E.preco) { const [a, b] = E.preco.split('-'); l = l.filter(p => p.preco > 0 && p.preco >= +a && p.preco <= +b); }
  const f = { menor: (a, b) => (a.preco || 1e9) - (b.preco || 1e9), maior: (a, b) => b.preco - a.preco, nome: (a, b) => a.nome.localeCompare(b.nome, 'pt') }[E.ordem]; if (f) l = [...l].sort(f); else if (!E.cat && !E.busca && !E.sofav) { const g = Object.keys(CATS).map(k => l.filter(p => p.cat === k)), m = []; for (let i = 0; i < Math.max(...g.map(x => x.length)); i++) for (const x of g) if (x[i]) m.push(x[i]); l = m; }
  if (!E.ordem) l = [...l.filter(p => p.video), ...l.filter(p => !p.video)];
  l = [...l.filter(p => p.estoque > 0), ...l.filter(p => p.estoque <= 0)];
  $('#vt-tit').textContent = E.sofav ? 'Seus favoritos' : CATS[E.cat] || 'Todas as peças'; $('#vt-n').textContent = l.length === 1 ? '1 peça' : `${l.length} peças`;
  $('#f-cat').innerHTML = [['', 'Tudo'], ...Object.entries(CATS)].map(([k, n]) => `<button data-cat="${k}" aria-pressed="${E.cat === k && !E.sofav}">${n}</button>`).join('') + `<button data-sofav aria-pressed="${E.sofav}">Favoritos${fav.length ? ` (${fav.length})` : ''}</button>`;
  $('#mais').hidden = l.length <= E.n; $('#mais').textContent = `Ver mais ${Math.min(24, l.length - E.n)} peças`; $('#grade').innerHTML = l.slice(0, E.n).map(card).join('') || `<div class="vazio-v"><p>${E.sofav && !fav.length ? 'Toque no coração de uma peça para guardá-la aqui.' : 'Nenhuma peça combina com esses filtros.'}</p><button class="bt" data-limpa>Ver todas as peças</button></div>`;
}
const comPreco = () => todos().some(p => p.preco > 0);
function presente() {
  $$('[data-q]').forEach(q => q.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', E.q[q.dataset.q] === b.dataset.v)));
  const nota = p => { const t = limpo(p.nome + ' ' + p.desc), b = /zirconi|pedra|cravej|brilh|perola/.test(t); return ({ discreto: b ? 0 : 3, brilho: b ? 3 : 0, unico: p.gravar ? 4 : 0 })[E.q.estilo] + (p.para.includes('presente') ? 1 : 0); };
  const base = todos().filter(p => p.estoque > 0 && (!comPreco() || (p.preco > 0 && p.preco <= +E.q.ate))), serve = base.filter(p => p.para.includes(E.q.para) || (E.q.para === 'casal' && p.gravar));
  const l = serve.sort((a, b) => nota(b) - nota(a)).slice(0, 3);
  $('#sug').innerHTML = l.map(card).join('') || `<div class="vazio-v" style="background:var(--sup)"><p>Nada nessa faixa de preço para esse perfil. Aumente o valor ou veja a coleção inteira.</p><a class="bt" href="#vitrine">Ver todas as peças</a></div>`;
}

// ---------- palco 3D ----------
const nucleo = () => nucleo.p ||= import('./pecas3d.js').catch(() => null);
function Palco(cx, cv, im, dica) {
  let pc = null, vis = false, giro = 0, inc = 0, vel = 0, ult = null, sozinho = !calmo, tipo = '', quer = null, raf = 0, t0 = 0, fade = 1;
  const mede = () => { const r = cx.getBoundingClientRect(); if (pc && r.width && r.height) { pc.tamanho(Math.round(r.width), Math.round(r.height)); pinta(); } };
  const pinta = () => { if (pc) { pc.giro = giro + (1 - fade) * 2.4; pc.inclina = inc; pc.enquadra(); pc.render(); } };
  const laco = t => { raf = 0; if (!vis || !pc || !tipo) return; const dt = Math.min(50, t - t0 || 16); t0 = t; let mexe = false;
    if (fade < 1) { fade = Math.min(1, fade + dt / 700); mexe = true; } if (!ult) { if (Math.abs(vel) > .0004) { giro += vel * dt; vel *= .94; mexe = true; } else if (sozinho) { giro = Math.sin(t / 2600) * .5; mexe = true; } }
    if (mexe) { pc.giro = giro + Math.pow(1 - fade, 3) * 3; pc.inclina = inc; pc.enquadra(); pc.render(); acorda(); } };
  const acorda = () => { if (!raf) raf = requestAnimationFrame(laco); };
  const mostra = async () => { const q = quer; if (!q?.tipo) return; const m = await nucleo(); if (quer !== q) return; if (!m) { dica.hidden = true; return; }
    try { pc ||= m.criarPalco(cv); } catch { dica.hidden = true; quer = null; return; }
    try { await Promise.race([document.fonts?.load('italic 500 40px "Cormorant Garamond"'), new Promise(r => setTimeout(r, 900))]); } catch {} if (quer !== q) return;
    pc.trocar(q.tipo, q.texto); tipo = q.tipo; mede(); cx.classList.add('vivo'); dica.hidden = false; acorda(); };
  new IntersectionObserver(e => { vis = e[0].isIntersecting; if (vis) acorda(); }).observe(cx); new ResizeObserver(mede).observe(cx);
  cx.addEventListener('pointerdown', e => { if (!tipo || e.target.closest('button')) return; ult = [e.clientX, e.clientY, e.timeStamp]; sozinho = false; vel = 0; cx.setPointerCapture(e.pointerId); });
  cx.addEventListener('pointermove', e => { if (!ult) return; const dx = e.clientX - ult[0], dy = e.clientY - ult[1], dt = Math.max(1, e.timeStamp - ult[2]); giro += dx * .0095; if (e.pointerType === 'mouse') inc = Math.max(-25, Math.min(40, inc + dy * .25)); vel = vel * .5 + dx * .0095 / dt * .5; ult = [e.clientX, e.clientY, e.timeStamp]; pinta(); });
  for (const f of ['pointerup', 'pointercancel']) cx.addEventListener(f, () => { if (ult) { ult = null; dica.hidden = true; acorda(); } });
  cx.addEventListener('keydown', e => { const d = { ArrowLeft: -.25, ArrowRight: .25 }[e.key]; if (d && tipo) { e.preventDefault(); sozinho = false; giro += d; pinta(); } });
  return { usar(p, i = 0, texto) { const t3 = i === 0 && p.peca3d; const propria = p.fotos[i] && !p.fotos[i].startsWith(`fotos/${p.peca3d}.webp`); im.src = src(p.fotos[i]) || (p.peca3d ? `fotos/${p.peca3d}.webp` : ''); im.alt = p.nome; im.className = propria ? 'foto' : ''; cx.classList.remove('vivo'); tipo = ''; giro = inc = vel = 0; sozinho = !calmo; fade = calmo ? 1 : 0; dica.hidden = true; quer = t3 && !propria ? { tipo: p.peca3d, texto } : null; if (quer) mostra(); },
    escrever(s) { if (pc && tipo) { pc.escrever(s); sozinho = false; giro = 0; pinta(); } }, para() { quer = null; tipo = ''; } };
}

// ---------- destaque do topo ----------
const palH = Palco($('#palco-h'), $('#h-cv'), $('#h-img'), $('#h-dica')); let hAt = null;
const TOPO = [['anel-solitario', 'aliancas', 'Alianças e solitários'], ['colar-ponto-luz', 'colares', 'Colares'], ['corrente-elos', 'correntes', 'Correntes masculinas'], ['brinco-ponto-luz', 'brincos', 'Brincos'], ['pulseira-riviera', 'pulseiras', 'Pulseiras']];
function destaque(i = 0) { const [m, c, t] = TOPO[i], n = todos().filter(p => p.cat === c).length; if (hAt !== i) { hAt = i; palH.usar({ nome: t, peca3d: m, fotos: [`fotos/${m}.webp`] }); }
  $('#h-nome').textContent = t; $('#h-preco').textContent = n === 1 ? '1 modelo na loja' : `${n} modelos na loja`; $('#h-ver').href = '#' + c; $('#h-ver').textContent = `Ver ${CATS[c].toLowerCase()}`;
  $('#troca').innerHTML = TOPO.map(([x, , y], k) => `<button data-h="${k}" aria-pressed="${k === i}" aria-label="Mostrar ${y}"><img src="fotos/${x}.webp" alt=""></button>`).join(''); }

// ---------- vídeos ----------
const capaV = v => src(v.startsWith('data:') ? '' : v.replace(/\.mp4$/, '.webp')), comVideo = () => { const o = cfg().reels || []; return todos().filter(p => p.video).sort((a, b) => (o.indexOf(a.id) + 1 || 999) - (o.indexOf(b.id) + 1 || 999)); };
const preco1 = p => p.preco > 0 ? R(cent(p.preco)) : 'Consulte o valor';
let parado = calmo || !!navigator.connection?.saveData; const toca = v => v.play().catch(() => {});
const olho = new IntersectionObserver(es => es.forEach(e => { e.target.dataset.v = e.isIntersecting ? 1 : ''; e.isIntersecting && !parado && !$('dialog[open]') ? toca(e.target) : e.target.pause(); }), { threshold: .6 });
function fita() { const l = comVideo(); $('#videos').hidden = !l.length; olho.disconnect(); $('#fita').innerHTML = l.map(p => `<button data-reel="${esc(p.id)}" aria-label="Ver vídeo: ${esc(p.nome)}"><video src="${esc(src(p.video))}" poster="${esc(capaV(p.video))}" muted loop playsinline preload="none"></video><span>${esc(p.nome)}<small>${preco1(p)}</small></span></button>`).join(''); $$('#fita video').forEach(v => { v.muted = true; olho.observe(v); }); pausa(); }
function pausa() { $('#v-pausa').textContent = parado ? 'Tocar vídeos' : 'Pausar vídeos'; $('#v-pausa').setAttribute('aria-pressed', parado); }
const vivos = () => $$('#fita video').forEach(v => v.dataset.v && !parado && !$('dialog[open]') ? toca(v) : v.pause());
$('#v-pausa').onclick = () => { parado = !parado; pausa(); vivos(); };
const anda = (el, n) => el.scrollBy({ left: n, behavior: calmo ? 'auto' : 'smooth' }); $('#f-ant').onclick = () => anda($('#fita'), -$('#fita').clientWidth * .8); $('#f-prox').onclick = () => anda($('#fita'), $('#fita').clientWidth * .8);
const vs = $('#visor'), rl = $('#rolo'); let olhoV;
function visor(id) { const l = comVideo(); rl.innerHTML = l.map(p => `<figure><div class="q"><video src="${esc(src(p.video))}" poster="${esc(capaV(p.video))}" muted loop playsinline preload="none"></video><figcaption><h3>${esc(p.nome)}</h3><p>${preco1(p)}${p.cod ? `, código ${esc(p.cod)}` : ''}</p><button class="bt branco" data-ver="${esc(p.id)}">${p.tamanhos.length ? 'Escolher aro e pedir' : 'Quero esta peça'}</button></figcaption></div></figure>`).join('');
  vs.showModal(); vivos(); rl.scrollTo({ left: l.findIndex(p => p.id === id) * rl.clientWidth, behavior: 'instant' }); olhoV?.disconnect(); olhoV = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) toca(e.target); else { e.target.pause(); } }), { root: rl, threshold: .6 }); rl.querySelectorAll('video').forEach(v => { v.muted = true; v.onclick = () => v.paused ? toca(v) : v.pause(); olhoV.observe(v); }); }
$('#v-ant').onclick = () => anda(rl, -rl.clientWidth); $('#v-prox').onclick = () => anda(rl, rl.clientWidth);
vs.addEventListener('keydown', e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); anda(rl, n * rl.clientWidth); } }); vs.addEventListener('close', () => { olhoV?.disconnect(); rl.innerHTML = ''; });
$$('dialog').forEach(d => d.addEventListener('close', () => setTimeout(vivos)));

// ---------- detalhe ----------
const det = $('#det'), palD = Palco($('#palco-d'), $('#d-cv'), $('#d-img'), $('#d-dica')); let D = null;
function abre(id) { const p = acha(id); if (!p) return; D = { p, q: 1, foto: p.video ? -1 : 0 }; if (vs.open) vs.close(); const v = p.estoque <= 0;
  $('#palco-d').className = `palco f-${p.fundo}`;
  $('#d-txt').innerHTML = `<div><h2 id="d-nome">${esc(p.nome)}</h2></div><div>${precoHtml(p)}<p class="cd">${condicao(cent(p.preco))}</p></div><p>${esc(p.desc)}</p><p class="cd">${esc([p.material === undefined ? 'Prata 925' : p.material, p.medidas].filter(Boolean).join('. '))}${p.cod ? `${p.material === '' && !p.medidas ? '' : '. '}Código ${esc(p.cod)}` : ''}</p>
  ${p.tamanhos.length && p.par ? `<div id="d-tam"><b>Quais são os aros?</b><div class="dois">${[['a', p.nome.startsWith('Trio') ? 'Solitário e aliança' : 'Primeira aliança'], ['b', p.nome.startsWith('Trio') ? 'Aliança do par' : 'Segunda aliança']].map(([k, t]) => `<label class="cp">${t}<select id="d-aro-${k}"><option value="">Escolher</option><option value="a medir">Não sei ainda</option>${p.tamanhos.map(x => `<option${k === 'a' && x === aro ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`).join('')}</div><a class="lk" href="#medidor" data-fecha style="display:inline-block">Medir meu aro</a></div>` : p.tamanhos.length ? `<div id="d-tam"><b>${ehAnel(p) ? 'Qual é o seu aro?' : 'Qual tamanho?'}</b><div class="tams">${p.tamanhos.map(t => `<label><input type="radio" name="tam" value="${esc(t)}" ${t === aro && ehAnel(p) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}${ehAnel(p) ? '<label><input type="radio" name="tam" value="a medir"><span>Não sei</span></label>' : ''}</div>${ehAnel(p) ? `<a class="lk" href="#medidor" data-fecha style="display:inline-block">Medir meu aro</a>` : ''}</div>` : ''}
  ${p.gravar ? `<label class="cp">O que vamos gravar?<input id="d-grav" maxlength="${+p.gravar}" placeholder="Até ${+p.gravar} letras" autocomplete="off"><small>${p.peca3d && !propriaFoto(p) ? 'Escreva e veja na peça. ' : ''}Deixe vazio para receber sem gravação.</small></label>` : ''}
  <p class="erro" id="d-erro" role="alert" hidden></p>
  <div class="comprar">${v ? `<a class="bt zap" target="_blank" rel="noopener" href="${zap(`Olá! Quero saber quando a peça "${p.nome}"${cod(p)} volta ao estoque.`)}">Avise-me no WhatsApp</a>` : `<div class="qt"><button data-qd="-1" aria-label="Diminuir">−</button><output id="d-q">1</output><button data-qd="1" aria-label="Aumentar">+</button></div><button class="bt" id="d-add">Pôr na sacola</button>`}</div>
  <div class="conf">${p.estoque > 0 && p.estoque <= 4 ? `<span><b>${p.estoque === 1 ? 'Última unidade' : `Restam ${+p.estoque} unidades`}</b></span>` : ''}<span>${+cfg().garantiaDias} dias de garantia contra defeito</span><span>7 dias para desistir depois de receber</span>${cfg().embalagem ? '<span>Embalagem de presente sem custo</span>' : ''}</div>
  <a class="lk" target="_blank" rel="noopener" href="${zap(`Olá! Tenho uma dúvida sobre a peça "${p.nome}"${cod(p)}.`)}">Tirar dúvida sobre esta peça</a>`;
  minis(); if (!det.open) det.showModal(); $('#d-txt').scrollTop = 0; det.scrollTop = 0; midia(p.gravar ? '' : undefined); vivos(); marca('p-' + p.id); }
const propriaFoto = p => p.fotos[0] && p.fotos[0] !== `fotos/${p.peca3d}.webp`;
function midia(t) { const v = $('#d-vid'), ehV = D.foto < 0; v.hidden = !ehV; $('#d-img').hidden = ehV; if (ehV) { palD.para(); $('#d-dica').hidden = true; $('#palco-d').classList.remove('vivo'); v.poster = capaV(D.p.video); v.src = src(D.p.video); v.muted = true; if (!calmo) toca(v); else v.controls = true; } else { v.pause(); v.removeAttribute('src'); palD.usar(D.p, D.foto, t); } }
function minis() { const n = D.p.fotos.length + (D.p.video ? 1 : 0); $('#d-minis').innerHTML = n > 1 ? (D.p.video ? `<button data-mini="-1" aria-pressed="${D.foto < 0}" aria-label="Vídeo"><img src="${esc(capaV(D.p.video)) || foto(D.p)}" alt=""><span class="play" style="left:14px;bottom:13px;padding:6px"><svg viewBox="0 0 12 12" fill="currentColor"><path d="M2 1l9 5-9 5z"/></svg></span></button>` : '') + D.p.fotos.map((f, i) => `<button data-mini="${i}" aria-pressed="${i === D.foto}" aria-label="Foto ${i + 1}"><img src="${esc(src(f))}" alt=""></button>`).join('') : ''; }
const marca = h => { try { history.replaceState(null, '', '#' + h); } catch {} };
$('#d-vid').onclick = e => e.target.paused ? toca(e.target) : e.target.pause();
det.addEventListener('close', () => { palD.para(); $('#d-vid').pause(); if (location.hash.startsWith('#p-')) marca('vitrine'); });
const erro = (el, t) => { el.textContent = t || ''; el.hidden = !t; };

// ---------- sacola ----------
const chave = i => [i.id, i.tam, i.grav].join('|');
function poe(p, tam = '', grav = '', q = 1) { const tem = sac.filter(i => i.id === p.id).reduce((s, i) => s + i.q, 0), k = Math.min(q, p.estoque - tem); if (k <= 0) { torrada(`Só temos ${p.estoque} de ${p.nome}, e já ${p.estoque > 1 ? 'estão' : 'está'} na sacola`); return false; }
  const ja = sac.find(i => chave(i) === chave({ id: p.id, tam, grav })); ja ? ja.q += k : sac.push({ id: p.id, tam, grav, q: k }); sacola(); torrada(k < q ? `Só restavam ${k}. Já estão na sacola` : `${p.nome} na sacola`, 'Ver sacola', () => { if (!$('#sac').open) $('#sac').showModal(); }); return true; }
function contas() { const itens = sac.map(i => ({ ...i, p: acha(i.id) })), sub = itens.reduce((s, i) => s + cent(i.p.preco) * i.q, 0), ok = cupom && cfg().cupom && limpo(cupom) === limpo(cfg().cupom), dc = ok ? Math.round(sub * cfg().cupomPct / 100) : 0, base = sub - dc, ePix = $('#c-pix').checked, dp = ePix ? base - pix(base) : 0, fg = cent(cfg().freteGratis);
  return { cons: itens.filter(i => !(i.p.preco > 0)).reduce((s, i) => s + i.q, 0), itens, sub, ok, dc, base, ePix, dp, total: base - dp, fg, gratis: fg > 0 && base >= fg }; }
function sacola() {
  sac = sac.filter(i => { const p = acha(i.id); return p && p.estoque > 0 && i.q > 0; }); sac.forEach(i => i.q = Math.min(i.q, acha(i.id).estoque)); mem.por('sacola', sac);
  const n = sac.reduce((s, i) => s + i.q, 0), c = contas(), tem = n > 0; $('#n-sac').textContent = n; $('#n-sac').hidden = !tem; $('#b-sacola').setAttribute('aria-label', `Abrir sacola, ${n} ${n === 1 ? 'peça' : 'peças'}`);
  $('#ped').hidden = $('#s-pe').hidden = !tem; const falta = c.fg - c.base;
  $('#s-meta').innerHTML = c.fg > 0 && tem ? `${c.gratis ? 'Seu pedido tem frete grátis.' : `Faltam ${R(falta)} para o frete grátis.`}<i style="--p:${Math.min(100, c.base / c.fg * 100)}%"></i>` : '';
  $('#s-itens').innerHTML = tem ? c.itens.map((i, k) => `<div class="item"><div class="f-${esc(i.p.fundo)}">${img(i.p)}</div><div><b>${esc(i.p.nome)}</b>${i.tam ? `<small>${ehAnel(i.p) ? 'Aro' : 'Tamanho'} ${esc(i.tam)}</small>` : ''}${i.grav ? `<small>Gravação: “${esc(i.grav)}”</small>` : ''}<div class="l"><div class="qt"><button data-qs="${k},-1" aria-label="${i.q > 1 ? 'Diminuir' : 'Tirar da sacola'}">−</button><output>${i.q}</output><button data-qs="${k},1" aria-label="Aumentar">+</button></div><b>${i.p.preco > 0 ? R(cent(i.p.preco) * i.q) : 'A confirmar'}</b></div></div></div>`).join('')
    : `<div class="vz"><img src="fotos/colar-coracao.webp" alt="" class="f-rosa" style="border-radius:50%"><p>Sua sacola está vazia.</p><button class="bt" data-fecha data-limpa>Escolher uma peça</button></div>`;
  $('#t-pix').textContent = 'Pix' + (cfg().pixDesc > 0 ? `, com ${cfg().pixDesc}% de desconto` : ''); $('#t-car').textContent = 'Cartão' + (parc(c.base) ? `, ${parc(c.base)}` : ', à vista');
  $('#l-emb').hidden = !cfg().embalagem; $('#l-rec').hidden = !cfg().embalagem || !$('#c-emb').checked; $('#l-cep').hidden = $('#c-ret').checked;
  $('.cup').hidden = !cfg().cupom; const tc = $('#t-cup'); tc.hidden = !cupom || !cfg().cupom; tc.textContent = c.ok ? `Cupom ${cfg().cupom} aplicado: ${cfg().cupomPct}% de desconto.` : 'Esse cupom não vale. Confira se digitou certo.'; tc.className = c.ok ? '' : 'erro';
  $('#soma').innerHTML = [c.sub > 0 && ['Peças', R(c.sub)], c.cons && [c.cons === 1 ? '1 peça sem preço' : `${c.cons} peças sem preço`, 'A confirmar'], c.dc && ['Cupom', '−' + R(c.dc)], c.dp && ['Desconto Pix', '−' + R(c.dp)], ['Frete', $('#c-ret').checked ? 'Retirada' : c.gratis ? 'Grátis' : 'Combinar na conversa']].filter(Boolean).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('') + `<dt class="t">Total</dt><dd class="t">${c.sub > 0 ? R(c.total) + (c.cons ? ' + a confirmar' : '') : 'A confirmar'}</dd>`;
  link();
}
const zap = t => { let n = String(cfg().whatsapp).replace(/\D/g, ''); if (n.length === 10 || n.length === 11) n = '55' + n; return esc(`https://wa.me/${n}?text=${encodeURIComponent(t)}`); };
const noAr = location.protocol === 'https:' && !/claude/.test(location.hostname);
const v = id => $(id).value.trim(); let codigo = '';
function mensagem() { const c = contas(), h = new Date(); codigo ||= `${String(h.getDate()).padStart(2, '0')}${String(h.getMonth() + 1).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
  return [`*Pedido ${codigo}* | ${cfg().nome}`, '', ...c.itens.flatMap((i, k) => [`${k + 1}. *${i.p.nome}*${cod(i.p)}`, ...[i.tam && `   ${ehAnel(i.p) ? 'Aro' : 'Tamanho'}: ${i.tam}`, i.grav && `   Gravação: "${i.grav}"`].filter(Boolean), i.p.preco > 0 ? `   ${i.q} x ${R(cent(i.p.preco))} = ${R(cent(i.p.preco) * i.q)}` : `   Quantidade: ${i.q} (valor a confirmar)`, ...(noAr ? [`   ${location.origin}${location.pathname}#p-${i.id}`] : [])]), '',
    c.sub > 0 && c.sub !== c.total && `Peças: ${R(c.sub)}`, c.dc && `Cupom ${cfg().cupom}: -${R(c.dc)}`, c.dp && `Desconto Pix: -${R(c.dp)}`, `*Total: ${c.sub > 0 ? R(c.total) + (c.cons ? ' + peças a confirmar' : '') : 'a confirmar'}*${$('#c-ret').checked || c.gratis ? '' : ' + frete'}`, '',
    `Nome: ${v('#c-nome')}`, `Pagamento: ${c.ePix ? 'Pix' : 'Cartão' + (parc(c.base) ? ` (até ${parc(c.base)})` : '')}`, `Entrega: ${$('#c-ret').checked ? 'combinar retirada' : v('#c-cep') + (c.gratis ? ' (frete grátis)' : '')}`,
    cfg().embalagem && $('#c-emb').checked && `Embalar para presente${v('#c-rec') ? `. Recado: "${v('#c-rec')}"` : ''}`, v('#c-obs') && `Obs.: ${v('#c-obs')}`].filter(x => x !== false && x !== 0 && x !== undefined && x !== null).join('\n').replace(/\u00a0/g, ' ').replace(/\n\n\n+/g, '\n\n').trim(); }
function link() { if (!sac.length) return; const a = document.createElement('textarea'); a.innerHTML = zap(mensagem()); $('#b-zap').href = a.value; }
Object.assign(Loja, { mensagem, contas });
$('#b-zap').addEventListener('click', e => { const f = !v('#c-nome') ? ['#c-nome', 'Escreva seu nome para enviar o pedido.'] : !$('#c-ret').checked && !v('#c-cep') ? ['#c-cep', 'Informe o CEP ou o bairro para calcular o frete.'] : null; erro($('#s-erro'), f?.[1]); if (f) { e.preventDefault(); $(f[0]).focus(); return; } link();
  $('#s-nota').innerHTML = `Pedido ${codigo} aberto no WhatsApp. Falta tocar em enviar lá. <button class="lk" id="b-novo">Já enviei, esvaziar sacola</button>`; });
document.addEventListener('click', e => { if (e.target.id === 'b-novo') { sac = []; codigo = ''; cupom = ''; mem.por('cupom', ''); $('#c-cup').value = ''; $('#s-nota').textContent = 'A conversa abre com o pedido pronto. Você confere e envia.'; sacola(); } });
const guarda = ['c-nome', 'c-cep', 'c-obs', 'c-rec']; const gv = mem.ler('dados', {}); guarda.forEach(i => $('#' + i).value = gv[i] || ''); $('#c-cup').value = cupom;
$('#ped').addEventListener('input', () => { mem.por('dados', Object.fromEntries(guarda.map(i => [i, $('#' + i).value]))); erro($('#s-erro')); link(); });
$('#ped').addEventListener('change', e => { if (/radio|checkbox/.test(e.target.type)) sacola(); });
const aplica = () => { cupom = v('#c-cup'); mem.por('cupom', cupom); sacola(); }; $('#b-cup').onclick = aplica; $('#ped').addEventListener('submit', e => { e.preventDefault(); if (document.activeElement === $('#c-cup')) aplica(); });

let tt; function torrada(t, b, f) { const x = $('#torrada'), alvo = $$('dialog[open]').pop() || document.body; alvo.append(x); x.querySelector('span').textContent = t; const k = x.querySelector('button'); k.hidden = !b; k.textContent = b || ''; k.onclick = () => { x.hidden = true; f?.(); }; x.hidden = false; clearTimeout(tt); tt = setTimeout(() => x.hidden = true, 4500); }

// ---------- medidor de aro: aro = volta interna em mm menos 40 ----------
const M = { modo: 1, moeda: mem.ler('moeda', 0) || 150, anel: 0, aro: 0 }; const fx = $('#m-faixa');
function medidor() { const d = +fx.value, mo = M.modo === 1; $('#m-a1').setAttribute('aria-pressed', mo); $('#m-a2').setAttribute('aria-pressed', !mo); const i = $('#m-disco'); i.className = mo ? 'moeda' : 'dedo'; i.style.width = i.style.height = d + 'px';
  if (mo) { M.moeda = d; $('#m-txt').textContent = 'Deixe o círculo do tamanho da moeda.'; $('#m-ok').textContent = 'A moeda encaixou'; $('#m-ok').disabled = false; } else { M.anel = d; const mm = d / M.moeda * 27; mostraAro(mm * Math.PI, `${mm.toFixed(1).replace('.', ',')} mm por dentro`); } }
function mostraAro(volta, t) { M.aro = Math.round(volta - 40); const ok = M.aro >= 8 && M.aro <= 35; $('#m-txt').innerHTML = ok ? `<strong>Aro ${M.aro}</strong>${esc(t)}` : 'Fora das medidas de anel. Confira o ajuste da moeda.'; $('#m-ok').textContent = 'Usar este aro'; $('#m-ok').disabled = !ok; }
function modo(m) { M.modo = m; if (m === 1) { fx.min = 80; fx.max = 230; fx.value = M.moeda; } else { fx.min = M.moeda * .52; fx.max = M.moeda * .92; fx.value = M.anel || M.moeda * 17.5 / 27; } medidor(); }
fx.oninput = medidor; $('#m-a1').onclick = () => modo(1); $('#m-a2').onclick = () => modo(2);
$('#m-ok').onclick = () => { if (M.modo === 1) { mem.por('moeda', M.moeda); modo(2); } else { aro = String(M.aro); mem.por('aro', aro); torrada(`Aro ${aro} guardado`, 'Ver anéis', () => { location.hash = '#aneis'; rota(); }); } };
$('#m-tira').oninput = e => { const n = +e.target.value; if (n >= 45 && n <= 80) { M.modo = 2; modo(2); mostraAro(n, `${n} mm de volta`); } };

// ---------- textos que vêm da configuração ----------
function textos() { const c = cfg(); document.title = c.nome; $$('[data-nome]').forEach(x => x.textContent = c.nome);
  $('#cond').innerHTML = [c.pixDesc > 0 && [`${c.pixDesc}% off no Pix`, 'Em qualquer peça'], c.parcelas > 1 && [`Até ${c.parcelas}x no cartão`, `Parcela mínima de ${R(cent(c.parcelaMin))}`], c.freteGratis > 0 && ['Frete grátis', `Em pedidos a partir de ${R(cent(c.freteGratis))}`], ['Prata 925 e ouro', 'Joias que contam histórias'], ['Pedido pelo WhatsApp', 'Você confere tudo antes de pagar'], ['7 dias para desistir', 'Depois de receber'], [`${c.garantiaDias} dias de garantia`, 'Contra defeito de fabricação']].filter(Boolean).slice(0, 4).map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('');
  const capa = { aliancas: 'al32', aneis: 'an03', brincos: 'br07', colares: 'co05', correntes: 'cr01', pulseiras: 'pu04', conjuntos: 'cj05' };
  $('#cats').innerHTML = Object.entries(CATS).map(([k, n]) => { const l = todos().filter(p => p.cat === k), p = l.find(x => x.id === capa[k]) || l[0]; return l.length ? `<a class="f-vinho" href="#${k}">${img(p)}<span>${n}<small>${l.length} ${l.length === 1 ? 'modelo' : 'modelos'}</small></span></a>` : ''; }).join('');
  $('#faq').innerHTML = [['Como funciona o pedido?', 'Você escolhe as peças, preenche nome e entrega na sacola e toca em enviar. O WhatsApp abre com o pedido escrito. A gente confirma estoque, frete e pagamento por lá.'], ['Eu pago aqui no site?', 'Não. O pagamento é combinado na conversa do WhatsApp, depois que você confere tudo.'], ['Posso trocar ou devolver?', `Em compra pela internet você tem 7 dias, contados do recebimento, para desistir. Peças gravadas são feitas para você, então confirme o texto antes de aprovar.`], ['E se a peça vier com defeito?', `São ${c.garantiaDias} dias de garantia contra defeito de fabricação. Mande uma foto pelo WhatsApp e a gente resolve.`], ['Prata 925 dá alergia?', 'A maioria das pessoas usa sem problema. Se você tem alergia a níquel, avise na conversa para confirmarmos a liga da peça.']].map(([a, b], i) => `<details${i ? '' : ' open'}><summary>${a}</summary><p>${esc(b)}</p></details>`).join('');
  $('#r-zap').setAttribute('href', ''); const t = document.createElement('textarea'); t.innerHTML = zap(`Olá! Vim pelo site da ${c.nome} e queria uma ajuda.`); $('#r-zap').href = t.value;
  const ig = String(c.instagram).replace(/^.*instagram\.com\//, '').replace(/[@/\s]/g, ''); $('#r-inf').innerHTML = [esc(c.nome), c.cnpj && 'CNPJ ' + esc(c.cnpj), esc(c.cidade), esc(c.email), ig && `<a href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">Instagram @${esc(ig)}</a>`, c.exemplo && '<a href="#painel">Painel da loja</a>'].filter(Boolean).map(x => `<span>${x}</span>`).join(''); $('#f-preco').hidden = $('#q-ate').hidden = !comPreco(); }
function favs() { mem.por('fav', fav); const n = fav.filter(acha).length; $('#n-fav').textContent = n; $('#n-fav').hidden = !n; $$('[data-fav]').forEach(b => b.setAttribute('aria-pressed', fav.includes(b.dataset.fav))); }
function desenha() { textos(); fita(); vitrine(); presente(); hAt = null; destaque(); sacola(); favs(); }

// ---------- cliques e navegação ----------
document.addEventListener('click', e => { const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
  if ('limpa' in d) { Object.assign(E, { cat: '', busca: '', para: '', preco: '', ordem: '', sofav: false, n: 24 }); ['busca', 'para', 'preco', 'ordem'].forEach(k => $('#f-' + k).value = ''); vitrine(); $('#vitrine').scrollIntoView(); }
  if ('fecha' in d) b.closest('dialog').close();
  if (d.reel) visor(d.reel); else if (d.ver) abre(d.ver); else if (d.add) poe(acha(d.add)); else if (d.h) destaque(+d.h); else if (b.id === 'mais') { E.n += 24; vitrine(); }
  else if (d.fav) { fav = fav.includes(d.fav) ? fav.filter(x => x !== d.fav) : [...fav, d.fav]; favs(); if (E.sofav) vitrine(); else { const c = $('[data-sofav]'); c.textContent = `Favoritos${fav.length ? ` (${fav.length})` : ''}`; } }
  else if ('cat' in d) { E.n = 24; E.cat = d.cat; E.sofav = false; vitrine(); } else if ('sofav' in d) { E.sofav = !E.sofav; E.cat = ''; vitrine(); }
  else if (d.qs) { const [k, n] = d.qs.split(',').map(Number), i = sac[k], p = acha(i.id), usados = sac.filter(x => x.id === i.id).reduce((s, x) => s + x.q, 0); if (n > 0 && usados >= p.estoque) torrada(`Só temos ${p.estoque} desta peça`); else i.q += n; sacola(); }
  else if (d.qd) { D.q = Math.max(1, Math.min(D.p.estoque, D.q + +d.qd)); $('#d-q').textContent = D.q; }
  else if (d.mini) { D.foto = +d.mini; midia($('#d-grav')?.value); minis(); }
  else if (b.id === 'd-add') { const par = D.p.par && D.p.tamanhos.length, aa = par && $('#d-aro-a').value, ab = par && $('#d-aro-b').value, t = par ? (aa && ab ? `${aa} e ${ab}` : '') : $('#d-txt input[name=tam]:checked')?.value || ''; if (D.p.tamanhos.length && !t) { erro($('#d-erro'), par ? 'Escolha os dois aros, ou marque “Não sei ainda”.' : ehAnel(D.p) ? 'Escolha o aro antes de pôr na sacola.' : 'Escolha o tamanho antes de pôr na sacola.'); $('#d-tam').scrollIntoView({ block: 'center' }); return; } const meu = par ? aa : t; if (ehAnel(D.p) && +meu) { aro = meu; mem.por('aro', meu); } if (poe(D.p, t, $('#d-grav')?.value.trim() || '', D.q)) { const x = $('#torrada'); det.close(); document.body.append(x); $('#sac').showModal(); x.hidden = true; } }
  else if (b.closest('[data-q]')) { E.q[b.closest('[data-q]').dataset.q] = d.v; presente(); }
  if (b.matches('a[href^="#"]')) setTimeout(rota); });
$('#d-txt').addEventListener('input', e => { if (e.target.id === 'd-grav') palD.escrever(e.target.value); if (e.target.name === 'tam' || e.target.id.startsWith('d-aro')) erro($('#d-erro')); });
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }));
$('#b-sacola').onclick = () => { sacola(); $('#sac').showModal(); }; $('#b-fav').onclick = () => { E.sofav = true; E.cat = ''; vitrine(); $('#vitrine').scrollIntoView(); }; $('#b-busca').onclick = () => { $('#vitrine').scrollIntoView(); $('#f-busca').focus({ preventScroll: true }); };
['busca', 'para', 'preco', 'ordem'].forEach(k => $('#f-' + k).addEventListener('input', e => { E.n = 24; E[k] = e.target.value.trim(); vitrine(); }));
let ultR = ''; function rota() { const h = decodeURIComponent(location.hash.slice(1)), pn = h === 'painel'; $('#painel').hidden = !pn; $('#loja').hidden = $('#topo').hidden = pn; if (pn) { if (ultR !== h) { Loja.abrePainel?.(); scrollTo(0, 0); } } else if (CATS[h]) { E.n = 24; E.cat = h; E.sofav = false; vitrine(); $('#vitrine').scrollIntoView(); } else if (h.startsWith('p-') && !det.open) abre(h.slice(2)); else if (ultR === 'painel' && h) document.getElementById(h)?.scrollIntoView(); ultR = h; }
addEventListener('hashchange', rota);

modo(1); desenha();
// atualização da loja que chega com rascunho aberto: mantém preços e edições do lojista
const junta = r => { const pub = window.LOJA, l = id => r.produtos.find(p => p.id === id); return { versao: pub.versao, config: { ...pub.config, ...r.config, reels: pub.config.reels }, produtos: [...r.produtos.filter(p => !pub.produtos.some(q => q.id === p.id)), ...pub.produtos.map(p => { const q = l(p.id); return q ? { ...p, ...q, video: q.video || p.video, fotos: q.fotos.some(f => f.startsWith('data:')) ? q.fotos : p.fotos } : p; })] }; };
idb('ler').then(r => { if (r && r.versao >= 3 && r.versao < window.LOJA.versao && window.LOJA.versao < 1e9) { r = junta(r); idb('por', r); } if (r && r.versao >= window.LOJA.versao) { Loja.dados = r; Loja.rascunho = true; $('#rasc').hidden = false; desenha(); } else if (r) idb('apaga'); rota(); });
}
