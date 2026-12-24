// Servidor da loja: login, rascunho, publicação e fotos enviadas pelo painel.
// Quem pode entrar está em ACESSOS, como resumo (sha-256) do nome. As senhas criadas pelas pessoas ficam embaralhadas no banco, nunca aqui.
// Segredos opcionais na Cloudflare: BREVO_CHAVE e EMAIL_REMETENTE (código por e-mail); PAINEL_LIBERAR = "usuario:senha provisória" (se todos perderem o acesso).
import { DurableObject } from 'cloudflare:workers';

const ACESSOS = ['793f559e2db489549d6849a84ec9cd6798e5477f8b23c95c4eeb96cb14b96a7e', '43939b18855bb0d2772347ac6d143069d7a74fd900111cda0106e4709daac712', 'd7d9667b9f095c8cb335a0da1e0b8424e17e3e600137d3c5a6abf7c5f5a67c32'];
const SENHA_INICIAL = '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', DIAS_INICIAL = 7;

const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const resumo = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const igual = async (a, b) => crypto.subtle.timingSafeEqual(await resumo(String(a)), await resumo(String(b)));
class Erro extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

export default {
  async fetch(req, env) {
    const p = new URL(req.url).pathname;
    if (p.startsWith('/servidor') || p === '/wrangler.jsonc') return new Response('Não encontrado', { status: 404 });
    if (p.startsWith('/api/') || p.startsWith('/midia/') || p === '/dados.js' || p === '/previa') {
      try { return await env.LOJA.get(env.LOJA.idFromName('loja')).fetch(req); }
      catch (e) { if (p === '/dados.js') return env.ASSETS.fetch(req); return json({ erro: 'O servidor não respondeu. Tente de novo em instantes.' }, 503); }
    }
    return env.ASSETS.fetch(req);
  },
};

// ---------- conferência do que chega do painel ----------
const CATS0 = ['aliancas', 'aneis', 'brincos', 'colares', 'correntes', 'pulseiras', 'conjuntos'], SECOES = ['inicio', 'cond', 'videos', 'cats', 'vitrine', 'presente', 'medidor', 'prata', 'galeria', 'duvidas'];
const catsDe = c => c?.site?.cats?.length ? c.site.cats.map(x => x.id) : CATS0;
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
const num = (v, max = 1e7) => { const n = +v; return isFinite(n) && n >= 0 ? Math.min(n, max) : 0; };
const arq = v => { v = String(v ?? ''); return /^(fotos[\w-]*|videos|prof|midia)\/[\w-]+(\.[\w]+)?(#[\w-]+)?$/.test(v) ? v : ''; };
// tudo o que se edita na página: textos, listas, categorias, seções, cores e imagens
function site(s) { const r = {}, par = (l, a, b, max) => l.slice(0, max).map(x => [txt(x?.[0], a), txt(x?.[1], b)]).filter(x => x[0] || x[1]);
  if (s.t && typeof s.t === 'object') { r.t = {}; for (const [k, v] of Object.entries(s.t).slice(0, 80)) if (/^[a-z][a-z0-9-]{0,24}$/.test(k)) r.t[k] = txt(v, 700); }
  for (const k of ['cond', 'faq', 'prata', 'passos']) if (Array.isArray(s[k])) r[k] = par(s[k], 160, 900, k === 'cond' ? 6 : 24);
  if (Array.isArray(s.cats) && s.cats.length) { const vi = new Set(); r.cats = s.cats.slice(0, 24).map(c => { const id = txt(c.id, 40), nome = txt(c.nome, 40); if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || id.startsWith('p-') || id === 'painel' || SECOES.includes(id) || vi.has(id)) throw new Erro('Já existe uma categoria ou seção com esse nome.'); if (!nome) throw new Erro('Dê um nome a cada categoria.'); vi.add(id); return { id, nome, capa: arq(c.capa), peca: txt(c.peca, 60), ver: !!c.ver, menu: !!c.menu }; }); if (!r.cats.some(c => c.ver)) throw new Erro('Deixe pelo menos uma categoria visível.'); }
  if (Array.isArray(s.secoes)) { const vi = s.secoes.filter((x, i, l) => SECOES.includes(x?.id) && l.findIndex(y => y?.id === x.id) === i).map(x => ({ id: x.id, ver: !!x.ver })); r.secoes = [...vi, ...SECOES.filter(id => !vi.some(x => x.id === id)).map(id => ({ id, ver: true }))]; }
  if (s.cores) { r.cores = {}; for (const k of ['destaque', 'fundo', 'texto']) if (/^#[0-9a-f]{6}$/i.test(s.cores[k])) r.cores[k] = s.cores[k].toLowerCase(); }
  if (['albert', 'classica', 'cursiva'].includes(s.fonte)) r.fonte = s.fonte; for (const k of ['logo', 'fundo', 'prataImg']) if (arq(s[k])) r[k] = arq(s[k]); if (s.semFundo) r.semFundo = true;
  if (Array.isArray(s.galeria)) r.galeria = s.galeria.slice(0, 60).map(x => ({ foto: arq(x?.foto), texto: txt(x?.texto, 160) })).filter(x => x.foto); if (Array.isArray(s.avulsos)) r.avulsos = s.avulsos.slice(0, 60).map(x => ({ video: arq(x?.video), texto: txt(x?.texto, 90) })).filter(x => /\.mp4$/.test(x.video));
  if (Array.isArray(s.fora)) r.fora = s.fora.slice(0, 500).map(x => txt(x, 60)); return r; }
function produto(p, CATS) {
  const id = txt(p.id, 60); if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Erro('Código interno do produto inválido.');
  if (!txt(p.nome, 90)) throw new Erro('Dê um nome ao produto.'); if (!CATS.includes(p.cat)) throw new Erro('Escolha a categoria.');
  const pares = (p.fotos || []).slice(0, 12).map((f, i) => [arq(f), arq(p.prof?.[i])]).filter(x => x[0]); if (!pares.length) throw new Erro('Coloque pelo menos uma foto.');
  const r = { id, cod: txt(p.cod, 20), nome: txt(p.nome, 90), cat: p.cat, preco: num(p.preco), de: num(p.de), peca3d: '', fotos: pares.map(x => x[0]), prof: pares.map(x => x[1]), fundo: ['vinho', 'rosa', 'framboesa', 'branco'].includes(p.fundo) ? p.fundo : 'vinho', desc: txt(p.desc, 900), medidas: txt(p.medidas, 200), material: txt(p.material, 60),
    tamanhos: (p.tamanhos || []).slice(0, 60).map(t => txt(t, 12)).filter(Boolean), par: !!p.par, gravar: Math.round(num(p.gravar, 40)), para: ['ela', 'ele', 'casal', 'presente'].filter(k => (p.para || []).includes(k)), selo: txt(p.selo, 24), estoque: Math.round(num(p.estoque, 1e5)), destaque: !!p.destaque, ativo: !!p.ativo };
  if (arq(p.video)) r.video = arq(p.video); return r;
}
function config(c, antes, produtos) {
  const r = { ...antes }; for (const [k, n] of [['nome', 40], ['whatsapp', 24], ['instagram', 60], ['email', 80], ['cidade', 60], ['cnpj', 24], ['cupom', 20]]) if (k in c) r[k] = txt(c[k], n);
  for (const [k, m] of [['pixDesc', 90], ['parcelas', 24], ['parcelaMin', 1e5], ['freteGratis', 1e6], ['garantiaDias', 3650], ['cupomPct', 90]]) if (k in c) r[k] = num(c[k], m);
  for (const k of ['embalagem', 'exemplo']) if (k in c) r[k] = !!c[k];
  if (c.site && typeof c.site === 'object') { r.site = site(c.site); const k = catsDe(r), orfa = produtos.find(p => !k.includes(p.cat)); if (orfa) throw new Erro('Essa categoria ainda tem peças. Mude a categoria delas antes, ou só esconda.'); if (r.topo) r.topo = r.topo.map(t => k.includes(t.cat) ? t : { ...t, cat: k[0] }); }
  if (Array.isArray(c.reels)) r.reels = c.reels.slice(0, 200).map(x => txt(x, 60));
  if (Array.isArray(c.topo)) r.topo = c.topo.slice(0, 6).map(t => ({ titulo: txt(t.titulo, 40), cat: catsDe(r).includes(t.cat) ? t.cat : catsDe(r)[0], ...(arq(t.foto) ? { foto: arq(t.foto), prof: arq(t.prof) } : { modelo: /^[a-z-]{3,30}$/.test(t.modelo) ? t.modelo : 'anel-solitario' }) }));
  if (!r.nome) throw new Erro('Dê um nome à loja.'); return r;
}
const TIPOS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4' }, PEDACO = 1500000;
const assina = (b, t) => { const h = (...x) => x.every((v, i) => v === null || b[i] === v); return t === 'image/jpeg' ? h(0xff, 0xd8, 0xff) : t === 'image/png' ? h(0x89, 0x50, 0x4e, 0x47) : t === 'image/webp' ? h(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 : b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70; };

export class Loja extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS doc(chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS midia(id TEXT, parte INTEGER, tipo TEXT, tamanho INTEGER, quando INTEGER, dados BLOB, PRIMARY KEY(id,parte));
      CREATE TABLE IF NOT EXISTS sessao(id TEXT PRIMARY KEY, nome TEXT, primeiro INTEGER, expira INTEGER);
      CREATE TABLE IF NOT EXISTS pessoa(nome TEXT PRIMARY KEY, sal TEXT, hash TEXT, email TEXT, primeiro INTEGER);
      CREATE TABLE IF NOT EXISTS codigo(nome TEXT PRIMARY KEY, hash TEXT, expira INTEGER, tentativas INTEGER);
      CREATE TABLE IF NOT EXISTS falha(ip TEXT, quando INTEGER);`); if (!this.le('inicio')) this.poe('inicio', Date.now()); }
  le(k) { const r = this.sql.exec('SELECT valor FROM doc WHERE chave=?', k).toArray()[0]; return r ? JSON.parse(r.valor) : null; }
  poe(k, v) { this.sql.exec('INSERT OR REPLACE INTO doc VALUES(?,?)', k, JSON.stringify(v)); }
  tira(k) { this.sql.exec('DELETE FROM doc WHERE chave=?', k); }
  async base() { const t = await (await this.env.ASSETS.fetch('https://loja/dados.js')).text(); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); }
  async publicado() { return this.le('publicado') || await this.base(); }
  async rascunho() { return this.le('rascunho') || await this.publicado(); }

  barrado(ip) { const t = Date.now(); this.sql.exec('DELETE FROM falha WHERE quando<?', t - 900000);
    return this.sql.exec('SELECT COUNT(*) n FROM falha WHERE ip=?', ip).one().n >= 6 || this.sql.exec('SELECT COUNT(*) n FROM falha').one().n >= 300; }
  ip(req) { const ip = req.headers.get('cf-connecting-ip') || 'local'; if (this.barrado(ip)) throw new Erro('Muitas tentativas. Espere 15 minutos e tente de novo.', 429); return ip; }
  falhou(ip, msg, st = 401) { this.sql.exec('INSERT INTO falha VALUES(?,?)', ip, Date.now()); throw new Erro(msg, st); }
  pessoa(n) { return this.sql.exec('SELECT * FROM pessoa WHERE nome=?', n).toArray()[0]; }
  async embaralha(senha, sal) { const k = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(sal), iterations: 100000 }, k, 256)); }
  async senhaCerta(nome, senha) { const p = this.pessoa(nome), h = await this.embaralha(String(senha ?? ''), p?.sal || 'x'.repeat(32)); return !!p?.hash && await igual(h, p.hash); }
  async grava(nome, senha, email, primeiro) { const sal = hex(crypto.getRandomValues(new Uint8Array(16))), h = await this.embaralha(senha, sal); this.sql.exec('INSERT OR REPLACE INTO pessoa VALUES(?,?,?,?,?)', nome, sal, h, email, primeiro ? 1 : 0); this.sql.exec('DELETE FROM sessao WHERE nome=?', nome); this.sql.exec('DELETE FROM codigo WHERE nome=?', nome); }
  regra(nome, s) { s = String(s ?? ''); if (s.length < 8) throw new Erro('A nova senha precisa ter pelo menos 8 caracteres.'); if (s.length > 200) throw new Erro('Senha longa demais.'); const l = s.toLowerCase(); if (/^(.)\1+$/.test(l) || '01234567890123456789'.includes(l) || /^(senha|password|mbjoias|mb\.joias)\d*$/.test(l) || nome.split('.').some(x => l.replace(/\d+$/, '') === x) || l.includes(nome)) throw new Erro('Essa senha é fácil de adivinhar. Misture palavras e números.'); return s; }
  email(e) { e = txt(e, 120).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e)) throw new Erro('Confira o e-mail de recuperação.'); return e; }
  async abre(nome, primeiro, https) { const t = hex(crypto.getRandomValues(new Uint8Array(32))), d = primeiro ? 1800 : 43200; this.sql.exec('DELETE FROM sessao WHERE expira<?', Date.now()); this.sql.exec('INSERT INTO sessao VALUES(?,?,?,?)', hex(await resumo(t)), nome, primeiro ? 1 : 0, Date.now() + d * 1000); return { 'set-cookie': `mbpainel=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${d}${https ? '; Secure' : ''}` }; }
  async sessao(req) { const t = (req.headers.get('cookie') || '').match(/(?:^|;\s*)mbpainel=([0-9a-f]{64})/)?.[1]; if (!t) return null; const r = this.sql.exec('SELECT * FROM sessao WHERE id=?', hex(await resumo(t))).toArray()[0]; return r && r.expira > Date.now() ? r : null; }
  async entra(req, b, https) { const ip = this.ip(req), nome = txt(b.usuario, 60).toLowerCase(), erro = 'Usuário ou senha errados.'; if (!ACESSOS.includes(hex(await resumo(nome)))) { await this.senhaCerta(nome, b.senha); this.falhou(ip, erro); }
    const lib = String(this.env.PAINEL_LIBERAR || ''), usado = this.le('liberado'), marca = lib && hex(await resumo(lib));
    if (lib.startsWith(nome + ':') && usado !== marca && await igual(b.senha ?? '', lib.slice(nome.length + 1))) { this.poe('liberado', marca); await this.grava(nome, hex(crypto.getRandomValues(new Uint8Array(24))), this.pessoa(nome)?.email || '', true); return json({ primeiro: true, nome }, 200, await this.abre(nome, true, https)); }
    const p = this.pessoa(nome);
    if (!p) { if (!await igual(hex(await resumo(String(b.senha ?? ''))), SENHA_INICIAL)) this.falhou(ip, erro); let ini = this.le('inicio'); if (Date.now() - ini > DIAS_INICIAL * 86400000) throw new Erro('O prazo da senha inicial acabou. Peça a outro usuário para liberar seu acesso.', 403); return json({ primeiro: true, nome }, 200, await this.abre(nome, true, https)); }
    if (!await this.senhaCerta(nome, b.senha)) this.falhou(ip, erro); this.sql.exec('DELETE FROM falha WHERE ip=?', ip); return json({ primeiro: !!p.primeiro, nome, ok: true }, 200, await this.abre(nome, !!p.primeiro, https)); }
  temEmail() { return !!(this.env.BREVO_CHAVE && this.env.EMAIL_REMETENTE); }
  async envia(para, codigo) { const r = await fetch(this.env.BREVO_URL || 'https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': this.env.BREVO_CHAVE, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ sender: { name: 'MB.JOIAS', email: this.env.EMAIL_REMETENTE }, to: [{ email: para }], subject: 'Código para criar nova senha', textContent: `Seu código para criar uma nova senha no painel da MB.JOIAS é ${codigo}.\n\nEle vale por 15 minutos. Se você não pediu, ignore este e-mail.` }) }); if (!r.ok) console.error('envio de e-mail recusado', r.status); }

  async fetch(req) { try { return await this.rota(req); } catch (e) { if (e instanceof Erro) return json({ erro: e.message }, e.status); console.error(e); return json({ erro: 'Algo falhou no servidor. Tente de novo.' }, 500); } }
  async rota(req) {
    const u = new URL(req.url), p = u.pathname, js = (o, h) => new Response('window.LOJA = ' + JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ') + ';', { headers: { 'content-type': 'text/javascript; charset=utf-8', ...h } });
    if (p === '/dados.js') { const d = await this.publicado(), et = `"v${d.versao}"`; if (req.headers.get('if-none-match')?.includes(et)) return new Response(null, { status: 304, headers: { etag: et, 'cache-control': 'no-cache' } }); return js(d, { etag: et, 'cache-control': 'no-cache' }); }
    if (p.startsWith('/midia/')) return this.serve(req, p.slice(7));
    const post = req.method === 'POST', https = u.protocol === 'https:', se = await this.sessao(req);
    if (p === '/api/sessao') return json({ logado: !!se && !se.primeiro, primeiro: !!se?.primeiro, nome: se?.nome || '', email: this.temEmail() });
    if (post && req.headers.get('origin') !== u.origin) throw new Erro('Pedido recusado.', 403);
    if (p === '/api/entrar' && post) return this.entra(req, await req.json(), https);
    if (p === '/api/primeiro' && post) { if (!se?.primeiro) throw new Erro('Entre de novo com a senha que você recebeu.', 401); const b = await req.json(); this.regra(se.nome, b.nova); await this.grava(se.nome, b.nova, this.email(b.email), false); return json({ ok: true, nome: se.nome }, 200, await this.abre(se.nome, false, https)); }
    if (p === '/api/esqueci' && post) { const ip = this.ip(req); if (!this.temEmail()) throw new Erro('O envio por e-mail ainda não foi ligado. Peça a outro usuário: ele libera seu acesso em Meu acesso.', 409); const nome = txt((await req.json()).usuario, 60).toLowerCase(), q = this.pessoa(nome); this.sql.exec('INSERT INTO falha VALUES(?,?)', ip, Date.now());
      const ant = this.sql.exec('SELECT expira FROM codigo WHERE nome=?', nome).toArray()[0]; if (q?.email && !(ant && ant.expira - Date.now() > 840000)) { const c = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0'); this.sql.exec('INSERT OR REPLACE INTO codigo VALUES(?,?,?,0)', nome, hex(await resumo(nome + c)), Date.now() + 900000); this.ctx.waitUntil(this.envia(q.email, c)); } return json({ ok: true }); }
    if (p === '/api/redefinir' && post) { const ip = this.ip(req), b = await req.json(), nome = txt(b.usuario, 60).toLowerCase(), c = this.sql.exec('SELECT * FROM codigo WHERE nome=?', nome).toArray()[0]; if (!c || c.expira < Date.now() || c.tentativas >= 5) this.falhou(ip, 'Código errado ou vencido. Peça outro.', 400); this.sql.exec('UPDATE codigo SET tentativas=tentativas+1 WHERE nome=?', nome); if (!await igual(hex(await resumo(nome + txt(b.codigo, 6))), c.hash)) this.falhou(ip, 'Código errado ou vencido. Peça outro.', 400);
      this.regra(nome, b.nova); await this.grava(nome, b.nova, this.pessoa(nome).email, false); this.sql.exec('DELETE FROM falha WHERE ip=?', ip); return json({ ok: true, nome }, 200, await this.abre(nome, false, https)); }
    if (!se || se.primeiro) { if (p === '/previa') return Response.redirect(u.origin + '/#painel', 302); throw new Erro('Entre de novo para continuar.', 401); }
    if (p === '/previa') { const h = await (await this.env.ASSETS.fetch('https://loja/')).text(); return new Response(h.replace('<script src="dados.js">', '<script>window.PREVIA=1</script><script src="api/previa.js">').replace('<head>', '<head><meta name="robots" content="noindex">'), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }); }
    if (p === '/api/previa.js') return js(await this.rascunho(), { 'cache-control': 'no-store' });
    if (p === '/api/estado') return json({ publicado: await this.publicado(), rascunho: await this.rascunho(), historico: this.le('historico') || [], eu: { nome: se.nome, email: this.pessoa(se.nome).email } });
    if (req.method !== 'POST') throw new Erro('Endereço não encontrado.', 404);
    if (p === '/api/sair') { this.sql.exec('DELETE FROM sessao WHERE id=?', se.id); return json({ ok: true }, 200, { 'set-cookie': 'mbpainel=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0' }); }
    if (p === '/api/midia') return this.guarda(req);
    const b = await req.json(), confirma = async msg => { const ip = this.ip(req); if (!await this.senhaCerta(se.nome, b.senha)) this.falhou(ip, msg, 403); };
    if (p === '/api/acesso') { await confirma('Senha atual errada.'); const e = this.email(b.email); if (b.nova) { this.regra(se.nome, b.nova); await this.grava(se.nome, b.nova, e, false); return json({ ok: true, email: e }, 200, await this.abre(se.nome, false, https)); } this.sql.exec('UPDATE pessoa SET email=? WHERE nome=?', e, se.nome); return json({ ok: true, email: e }); }
    if (p === '/api/liberar') { const nome = txt(b.usuario, 60).toLowerCase(); if (nome === se.nome || !ACESSOS.includes(hex(await resumo(nome)))) throw new Erro('Digite o nome de outro usuário.'); await confirma('Sua senha está errada.'); const L = 'abcdefghjkmnpqrstuvwxyz23456789', t = [...crypto.getRandomValues(new Uint8Array(12))].map(x => L[x % 31]).join('').replace(/(.{4})(?=.)/g, '$1-'); await this.grava(nome, t, this.pessoa(nome)?.email || '', true); return json({ provisoria: t }); }
    const r = await this.rascunho(), fim = () => { this.poe('rascunho', r); return json({ rascunho: r }); };
    if (p === '/api/produto') { const n = produto(b.produto, catsDe(r.config)), i = r.produtos.findIndex(x => x.id === n.id); if (b.novo && i >= 0) throw new Erro('Já existe um produto com esse código.'); if (!b.novo && i < 0) throw new Erro('Esse produto não existe mais.'); if (i < 0) r.produtos.unshift(n); else r.produtos[i] = n; return fim(); }
    if (p === '/api/config') { r.config = config(b.config || {}, r.config, r.produtos); return fim(); }
    if (p === '/api/excluir') { await confirma('Senha errada. Nada foi excluído.'); const n = r.produtos.length; r.produtos = r.produtos.filter(x => x.id !== b.id); if (r.produtos.length === n) throw new Erro('Esse produto não existe mais.', 404); return fim(); }
    if (p === '/api/descartar') { this.tira('rascunho'); return json({ rascunho: await this.rascunho() }); }
    if (p === '/api/publicar') { if (!this.le('rascunho')) throw new Erro('Não há alterações para publicar.'); const v = await this.publicado(), h = this.le('historico') || []; this.poe('hist:' + v.versao, v); h.unshift({ versao: v.versao, quando: Date.now(), quem: se.nome, pecas: v.produtos.length }); for (const x of h.splice(5)) this.tira('hist:' + x.versao);
      r.versao = Math.max(Date.now(), v.versao + 1); this.poe('publicado', r); this.poe('historico', h); this.tira('rascunho'); this.limpa(); return json({ publicado: r, rascunho: r, historico: h }); }
    if (p === '/api/voltar') { const v = this.le('hist:' + (+b.versao)); if (!v) throw new Erro('Essa versão não está mais guardada.', 404); this.poe('rascunho', v); return json({ rascunho: v }); }
    throw new Erro('Endereço não encontrado.', 404);
  }
  async guarda(req) { const tipo = req.headers.get('content-type'); if (!TIPOS[tipo]) throw new Erro('Use foto JPG, PNG ou WebP, ou vídeo MP4.'); const max = tipo === 'video/mp4' ? 25e6 : 6e6; if (+req.headers.get('content-length') > max) throw new Erro('Arquivo grande demais.', 413);
    const b = new Uint8Array(await req.arrayBuffer()); if (!b.length || b.length > max) throw new Erro('Arquivo grande demais.', 413); if (!assina(b, tipo)) throw new Erro('O arquivo não parece ser uma foto ou vídeo válido.');
    const id = hex(crypto.getRandomValues(new Uint8Array(9))) + '.' + TIPOS[tipo]; for (let i = 0, k = 0; i < b.length; i += PEDACO, k++) this.sql.exec('INSERT INTO midia VALUES(?,?,?,?,?,?)', id, k, tipo, b.length, Date.now(), b.slice(i, i + PEDACO)); return json({ url: 'midia/' + id }); }
  serve(req, id) { const i = this.sql.exec('SELECT tipo,tamanho FROM midia WHERE id=? AND parte=0', id).toArray()[0]; if (!i) return new Response('Não encontrado', { status: 404 });
    const h = { 'content-type': i.tipo, 'cache-control': 'public, max-age=31536000, immutable', 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff' }, m = (req.headers.get('range') || '').match(/^bytes=(\d*)-(\d*)$/); let a = 0, z = i.tamanho - 1, st = 200;
    if (m && (m[1] || m[2])) { if (m[1]) { a = +m[1]; if (m[2]) z = Math.min(z, +m[2]); } else a = Math.max(0, i.tamanho - +m[2]); if (a > z) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${i.tamanho}` } }); st = 206; h['content-range'] = `bytes ${a}-${z}/${i.tamanho}`; }
    h['content-length'] = String(z - a + 1); if (req.method === 'HEAD') return new Response(null, { status: st, headers: h }); const out = new Uint8Array(z - a + 1);
    for (let k = Math.floor(a / PEDACO); k <= Math.floor(z / PEDACO); k++) { const d = new Uint8Array(this.sql.exec('SELECT dados FROM midia WHERE id=? AND parte=?', id, k).one().dados), ini = k * PEDACO, s = Math.max(a, ini), e = Math.min(z + 1, ini + d.length); out.set(d.subarray(s - ini, e - ini), s - a); }
    return new Response(out, { status: st, headers: h }); }
  limpa() { const usa = this.sql.exec("SELECT valor FROM doc").toArray().map(x => x.valor).join(' '), velho = Date.now() - 86400000; for (const { id } of this.sql.exec('SELECT id FROM midia WHERE parte=0 AND quando<?', velho).toArray()) if (!usa.includes(id)) this.sql.exec('DELETE FROM midia WHERE id=?', id); }
}
