// Calcula a profundidade de uma foto dentro do próprio navegador. A foto não vai para nenhum outro serviço.
import * as ort from './vendor/ort/ort.wasm.min.mjs';
ort.env.wasm.wasmPaths = new URL('./vendor/ort/', import.meta.url).href; ort.env.wasm.numThreads = 1;
// Os dois arquivos grandes vão compactados e em pedaços pequenos, para caber no envio pelo GitHub.
const MODELO = ['modelo3d/m', 11, 19921271], MOTOR = ['vendor/ort/w', 2, 3050568], TOTAL = MODELO[2] + MOTOR[2];
let sessao, veio = 0;
async function junta([base, n, tam]) { const tudo = new Uint8Array(tam); let o = 0;
  for (let i = 0; i < n; i++) { const r = await fetch(new URL('./' + base + String(i).padStart(2, '0'), import.meta.url)); if (!r.ok) throw new Error('modelo'); const b = new Uint8Array(await r.arrayBuffer()); if (o + b.length > tam) throw new Error('modelo incompleto'); tudo.set(b, o); o += b.length; veio += b.length; postMessage({ baixando: Math.min(1, veio / TOTAL) }); }
  if (o !== tam) throw new Error('modelo incompleto'); return new Uint8Array(await new Response(new Blob([tudo]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
const prepara = () => sessao ||= (async () => { veio = 0; ort.env.wasm.wasmBinary = await junta(MOTOR); const m = await junta(MODELO); postMessage({ montando: 1 }); return ort.InferenceSession.create(m, { executionProviders: ['wasm'] }); })().catch(e => { sessao = null; throw e; });
onmessage = async ({ data: { id, px, lado } }) => { try { const s = await prepara(); postMessage({ calculando: 1 }); const N = lado * lado, x = new Float32Array(3 * N), M = [.485, .456, .406], D = [.229, .224, .225];
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) x[c * N + i] = (px[i * 4 + c] / 255 - M[c]) / D[c];
    const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, lado, lado]) }), d = r[s.outputNames[0]].data, o = Float32Array.from(d).sort(), a = o[Math.floor(o.length * .01)], b = o[Math.floor(o.length * .99)], out = new Uint8ClampedArray(N);
    for (let i = 0; i < N; i++) out[i] = 255 * (d[i] - a) / ((b - a) || 1); postMessage({ id, prof: out, lado }, [out.buffer]); } catch (e) { postMessage({ id, erro: String(e?.message || e) }); } };
