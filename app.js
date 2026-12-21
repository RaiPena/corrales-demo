// Corrales · Insights — app del demo. Lee y carga en Supabase (proyecto feedlot-insight) con usuario logueado.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

const sb = createClient('https://ehhahxmbrqcjctytrhsh.supabase.co', 'sb_publishable_EA1LEKk3SFB2DtJNe0YR2Q_ZRM4-2CT');
const app = document.getElementById('app');

// ---------- utilidades ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (v, d = 0) => (v == null || isNaN(v) ? '—' : Number(v).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const dm = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '—');
const addDias = (s, k) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + k); return d.toISOString().slice(0, 10); };
const difDias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
const flecha = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1E88F5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
const volver = (href, lbl = 'Volver') => `<a class="volver" href="${href}" aria-label="${lbl}">${flecha}</a>`;
const estadoChip = (e) => `<span class="chip c-${(e || 'normal').toLowerCase()}">${esc(e || '—')}</span>`;
const colorEstado = { NORMAL: '#16A34A', IRREGULAR: '#F59E0B', REVISAR: '#DC2626' };
const colTropa = { 'Tropa A': '#1E88F5', 'Tropa B': '#F28C28', 'Tropa C': '#7C5CC4' };
const ct = (t) => colTropa[t] || '#9AA7BC';

// Fecha de referencia: último día con datos de Mixer One.
let REF = null;
const hoyAR = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
// Día de referencia = último día COMPLETO con datos de Mixer One (el día en curso se muestra aparte).
async function ref() {
  if (!REF) { const r = await q(sb.from('mv_mx_corral_dia').select('fecha').lt('fecha', hoyAR()).order('fecha', { ascending: false }).limit(1)); REF = r[0]?.fecha; }
  return REF;
}
let CORRALES = null;
async function corrales() {
  if (!CORRALES) CORRALES = await q(sb.from('corral').select('id,nombre,uso,activo').order('nombre'));
  return CORRALES;
}
const usoTxt = { engorde: 'Engorde', recria: 'Recría', suplementacion: 'Suplementación' };

function nav() {
  const h = location.hash.slice(1); const on = h.startsWith('tropas') ? 't' : h.startsWith('mixer') ? 'm' : 'c';
  const i = (p) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
  return `<nav class="nav" aria-label="Secciones">
    <a href="#corrales" class="${on === 'c' ? 'on' : ''}">${i('M6 20.5V7l2-2.5L10 7v13.5M14 20.5V7l2-2.5L18 7v13.5M2.5 10H6M10 10h4M18 10h3.5M2.5 15.5H6M10 15.5h4M18 15.5h3.5')}Corrales</a>
    <a href="#tropas" class="${on === 't' ? 'on' : ''}">${i('M13 3.5a2 2 0 012 2c0 2.2 1.6 3.4 3.3 4.4.4.2.7.7.7 1.2V19a1 1 0 01-1 1h-10a1 1 0 01-1-1v-7.9c0-.5.3-1 .7-1.2C9.4 8.9 11 7.7 11 5.5a2 2 0 012-2zM13 6h.01M10 17v-2.5M13 17v-4M16 17v-3M6.5 7.5C5 8.5 3.5 9.4 3.5 11v7a1 1 0 001 1H6')}Tropas</a>
    <a href="#mixer" class="${on === 'm' ? 'on' : ''}">${i('M2.5 8.5h13l-1 7.5h-11zM15.5 11h3l2.5 3v2h-6.5M5 11.5l1.5 1.5 1.5-1.5 1.5 1.5 1.5-1.5 1.5 1.5M7.5 18.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM18.5 18.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z')}Mixer</a>
    <button type="button" id="salir">${i('M14 4h4.5A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5H14M9.5 8 5.5 12l4 4M5.5 12H15')}Salir</button>
  </nav>`;
}
function pintar(html, activo) {
  app.innerHTML = html + nav();
  const s = document.getElementById('salir');
  if (s) s.onclick = async () => { await sb.auth.signOut(); location.hash = ''; render(); };
  window.scrollTo(0, 0);
}
function error(e) {
  console.error(e);
  app.innerHTML = `<div class="top"><div class="fila">${volver('#corrales')}<h1>No se pudo cargar</h1></div></div>
    <div class="msg err">${esc(e.message || e)}</div>` + nav('');
}

// ---------- login ----------
function login(msg = '') {
  const ic = (p) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="#B4BAC4" aria-hidden="true"><path d="${p}"/></svg>`;
  app.innerHTML = `<div class="lg-top"><img src="logo-blanco.png" alt="" width="30" height="40"><div class="lg-marca">Corrales</div><div class="lg-sub">por InsighTs</div></div>
  <form class="lg-card" id="f">
    <h1>Bienvenido</h1>
    <label class="l" for="em">Usuario</label>
    <div class="lg-campo">${ic('M12 12a4.5 4.5 0 100-9 4.5 4.5 0 000 9zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5z')}<input id="em" type="email" placeholder="email@ejemplo.com" autocomplete="username" autocapitalize="off" required></div>
    <label class="l" for="pw">Contraseña</label>
    <div class="lg-campo">${ic('M7 10V8a5 5 0 0110 0v2h1a1 1 0 011 1v10a1 1 0 01-1 1H6a1 1 0 01-1-1V11a1 1 0 011-1h1zm2 0h6V8a3 3 0 00-6 0v2zm3 4a1.5 1.5 0 00-1 2.6V18h2v-1.4a1.5 1.5 0 00-1-2.6z')}<input id="pw" type="password" placeholder="••••••••" autocomplete="current-password" required>
      <button type="button" id="ojo" aria-label="Mostrar contraseña">${ic('M12 5C6.5 5 2.7 9.2 1.5 12c1.2 2.8 5 7 10.5 7s9.3-4.2 10.5-7C21.3 9.2 17.5 5 12 5zm0 11a4 4 0 110-8 4 4 0 010 8zm0-2a2 2 0 100-4 2 2 0 000 4z')}</button></div>
    ${msg ? `<div class="msg err" style="margin:0 0 14px">${esc(msg)}</div>` : ''}
    <button class="btn p lg-btn" type="submit">Iniciar sesión</button>
    <div class="lg-nota">¿No tenés usuario? Pedíselo al administrador del establecimiento.</div>
  </form>
  <div class="lg-pie">InsighTs IT</div>`;
  document.getElementById('ojo').onclick = () => { const p = document.getElementById('pw'); p.type = p.type === 'password' ? 'text' : 'password'; };
  document.getElementById('f').onsubmit = async (ev) => {
    ev.preventDefault();
    const b = document.querySelector('.lg-btn'); if (b.disabled) return; b.disabled = true; b.textContent = 'Entrando…';
    try {
      const { error: e } = await sb.auth.signInWithPassword({ email: document.getElementById('em').value.trim(), password: document.getElementById('pw').value });
      if (e) return login('Mail o contraseña incorrectos.');
      if (location.hash === '#corrales') render(); else location.hash = '#corrales';
    } catch (er) { login('No se pudo conectar. Probá de nuevo.'); }
  };
}

// ---------- barra Corrales · Tropas · Mixer ----------
const topLista = async (on, extra = '') => `<div class="top"><h1 style="font-size:26px;font-weight:800">${on === 't' ? 'Tropas' : on === 'm' ? 'Mixer' : 'Corrales'}</h1>
  <div class="sub">SF - Prueba Rai · datos al ${dm(await ref())}</div>${extra}</div>`;

// ---------- Corrales ----------
let VISTA = 'apilada';
const vista = () => { try { return localStorage.getItem('vistaCorrales') || VISTA; } catch (e) { return VISTA; } };
async function listaCorrales() {
  const D = await ref();
  const [sem, dia, res, med] = await Promise.all([
    q(sb.from('v_corral_semaforo').select('*')),
    q(sb.from('v_corral_dia').select('corral_id,corral,uso,cab_insight,kg_ms_cab,receta').eq('fecha', D)),
    q(sb.rpc('f_resultado', { p_desde: addDias(D, -30), p_hasta: D, p_agrupar: 'corral' })),
    q(sb.from('medicion_corral').select('id,corral_id,inicio').eq('estado', 'activa')),
  ]);
  const filas = dia.filter((d) => d.cab_insight > 0).sort((a, b) => a.corral.localeCompare(b.corral));
  const html = filas.map((d, i) => {
    const s = sem.find((x) => x.corral_id === d.corral_id) || {}; const r = res.find((x) => x.grupo === d.corral) || {};
    const m = med.find((x) => x.corral_id === d.corral_id); const e = s.estado || 'NORMAL';
    const dias = m ? difDias(m.inicio, D) : 0;
    return `<div class="corral pila e-${e}" style="--k:${i};top:calc(env(safe-area-inset-top) + ${50 + i * 46}px);z-index:${2 + i}"><a class="in" href="#corral-${d.corral_id}-comida">
      <div class="cab"><div class="nom"><span class="dot" style="background:${colorEstado[e]}"></span>${esc(d.corral)}</div>${estadoChip(e)}</div>
      <div class="nota" style="margin-top:6px">${esc((d.receta || '').split(',')[0] || usoTxt[d.uso] || '')}</div>
      <div class="dos tres-c"><div class="caja cab-w"><span class="num">${n(d.cab_insight)}</span> <span class="lbl">cabezas</span></div><div class="caja" style="background:rgba(255,255,255,.75)"><span class="num">${n(d.kg_ms_cab, 1)}</span> <span class="lbl">kg MS/cab</span></div>
      <div class="caja" style="background:rgba(255,255,255,.75)"><span class="num">${n(r.adpv, 2)}</span> <span class="lbl">kg/día</span></div></div></a>
      ${m ? `<a class="banda mide" href="#corral-${d.corral_id}-medicion"><span>MIDIENDO · DÍA ${dias}</span><span class="barra"><i style="width:${Math.min(100, dias / 30 * 100)}%"></i></span></a>`
          : `<a class="banda no" href="#corral-${d.corral_id}-medicion"><span>Sin medición</span><b style="color:#1D5FC2">Ver</b></a>`}
    </div>`;
  }).join('');
  // Todos los corrales activos sin animales hoy (vacíos), con su última comida si la hubo.
  const activos = (await corrales()).filter((c) => c.activo);
  const vacios = await q(sb.from('v_corral_dia').select('corral_id,fecha,cab_mixer').not('kg_ms', 'is', null).lte('fecha', D).order('fecha', { ascending: false }).limit(400));
  const vistos = new Set(filas.map((f) => f.corral_id));
  const htmlVacios = activos.filter((c) => !vistos.has(c.id)).map((c) => { const v = vacios.find((x) => x.corral_id === c.id);
    return `<a class="card" href="#corral-${c.id}-comida" style="display:flex;justify-content:space-between;align-items:center;border:2px dashed #C3D2E8;background:#F7F9FC">
      <span><b>${esc(c.nombre)}</b><div class="nota">Vacío${v ? ` · última comida ${dm(v.fecha)} (${n(v.cab_mixer)} cab)` : ' · sin comida registrada'}</div></span><span class="chip" style="background:#E3E7EE;color:#5B6576">VACÍO</span></a>`; }).join('');
  const [sync, pend] = await Promise.all([q(sb.from('v_estado_sync').select('*')), q(sb.from('v_pendientes').select('*'))]);
  const horas = (t) => (t ? (Date.now() - new Date(t)) / 36e5 : 999);
  const malSync = sync.filter((x) => !x.ultima_salio_bien || horas(x.ultima_ok) > (x.fuente === 'Mixer One' ? 8 : 36));
  const revisar = pend.map((p) => p.tipo === 'nombre'
    ? `<a class="card" href="#asignar-${encodeURIComponent(p.clave)}" style="display:block;border:2px solid var(--ambarb);background:var(--ambarc)">
        <b>Nombre nuevo en Mixer One: ${esc(p.corral)}</b><div class="nota">${n(p.cab_mixer)} cab · desde ${dm(p.desde)}. ¿Es un corral que ya existe con otro nombre, o uno nuevo?</div>
        <div style="margin-top:8px;font-weight:700;color:#1D5FC2">Resolver ›</div></a>`
    : `<a class="card" href="#mov-${p.corral_id}" style="display:block;border:2px solid var(--rojob);background:var(--rojoc)">
        <b>${esc(p.corral)}: no coinciden las cabezas</b><div class="nota">Mixer One ${n(p.cab_mixer)} · app ${n(p.cab_app)} (al ${dm(p.desde)}). Cargá el movimiento que falta.</div>
        <div style="margin-top:8px;font-weight:700;color:#1D5FC2">Cargar cambio de corral ›</div></a>`).join('');
  const totCab = filas.reduce((a, d) => a + d.cab_insight, 0);
  const serie = await q(sb.from('v_corral_dia').select('fecha,cab_insight').gte('fecha', addDias(D, -30)).lte('fecha', D));
  const porDia = {}; serie.forEach((x) => (porDia[x.fecha] = (porDia[x.fecha] || 0) + (x.cab_insight || 0)));
  const dias = Object.keys(porDia).sort(); const vals = dias.map((f) => porDia[f]);
  const delta = vals.length ? totCab - vals[0] : 0;
  const spark = vals.length > 1 ? (() => { const lo = Math.min(...vals), hi = Math.max(...vals), W = 120, H = 40, r = hi - lo || 1;
    const pts = vals.map((v, k) => [k / (vals.length - 1) * W, H - 4 - (v - lo) / r * (H - 8)]);
    const d = pts.map((p, k) => (k ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    return `<svg class="spark" width="${W * .8}" height="${H * .8}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E88F5" stop-opacity=".25"/><stop offset="1" stop-color="#1E88F5" stop-opacity="0"/></linearGradient></defs>
      <path d="${d}L${W} ${H}L0 ${H}Z" fill="url(#sg)"/><path d="${d}" fill="none" stroke="#1E88F5" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pts.at(-1)[0] - 1}" cy="${pts.at(-1)[1]}" r="3.5" fill="#1E88F5" stroke="#fff" stroke-width="2"/></svg>`; })() : ''; const nVac = activos.filter((c) => !vistos.has(c.id)).length;
  const ult = (f) => { const x = sync.find((y) => y.fuente === f); return x?.ultima_ok ? new Date(x.ultima_ok).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'; };
  const ico = (p) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
  pintar(`<div class="top alto"><h1 class="tit-grande">Corrales</h1><div class="sub">SF - Prueba Rai · datos al ${dm(D)}</div></div>
    <div class="card hero">
      <a href="#historial" class="hero-tot"><span style="flex:1"><div class="lbl" style="font-size:15px">Total de animales</div>
        <div class="hero-num" data-cuenta="${totCab}">${n(totCab)}</div><div class="nota">en ${filas.length} corrales${nVac ? ` · ${nVac} vacío${nVac > 1 ? 's' : ''}` : ''}</div></span>
        <span class="hero-der">${spark}${vals.length ? `<span class="delta ${delta > 0 ? 'sube' : delta < 0 ? 'baja' : ''}">${delta > 0 ? '▲ ' : delta < 0 ? '▼ ' : ''}${delta ? n(Math.abs(delta)) : 'sin cambios'}<small> en 30 días</small></span>` : ''}</span>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5B6576" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>
      <div class="acc">
        <a href="#mov"><span class="t on">${ico('M4 8h13l-3-3M20 16H7l3 3')}</span>Cambio de corral</a>
        <a href="#historial"><span class="t">${ico('M12 7v5l3 2M21 12a9 9 0 11-3-6.7M21 4v5h-5')}</span>Movimientos</a>
        <a href="#historial-conv"><span class="t">${ico('M4 20h16M7 16v-5M12 16V6M17 16v-8')}</span>Conversiones</a>
        <button type="button" id="verSync"><span class="t" style="background:${malSync.length ? 'var(--rojoc)' : 'var(--verdec)'};color:${malSync.length ? '#DC2626' : '#2E9E4F'}">${malSync.length
          ? ico('M12 8v5M12 16.5v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z') : ico('M7 12.5l3.2 3.2L17 9M21 12a9 9 0 11-18 0 9 9 0 0118 0z')}</span>${malSync.length ? 'Sin sincronizar' : 'Sincronizado'}</button>
      </div>
      <div id="detSync" class="nota" hidden style="padding:0 0 12px;text-align:center">Mixer One ${ult('Mixer One')} · Insights ${ult('Insights')}</div>
      ${pend.length ? `<button type="button" class="pend" id="irPend"><span class="t" style="background:var(--ambarc);color:var(--ambart)">${pend.length}</span><b style="flex:1;text-align:left">Para poner al día</b>›</button>` : ''}
    </div>
    ${revisar ? `<div class="titulo-sec" id="pend">Para poner al día</div>${revisar}` : ''}
    <div class="ancla-pila"></div><section id="corralesLista" class="modo-${vista()}"><div class="titulo-sec tit-pila">Con animales<span class="vista" role="group" aria-label="Cómo ver los corrales">
      <button type="button" data-v="apilada" aria-label="Apiladas" class="${vista() === 'apilada' ? 'on' : ''}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 4h14M4 8h16M4 12h16v8H4z"/></svg></button>
      <button type="button" data-v="lista" aria-label="Una debajo de otra" class="${vista() === 'lista' ? 'on' : ''}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4h16v7H4zM4 14h16v6H4z"/></svg></button></span></div>
    ${html}</section>
    ${htmlVacios ? `<div class="titulo-sec">Vacíos</div>${htmlVacios}` : ''}`, 'resumenes');
  const cu = document.querySelector('[data-cuenta]');
  if (cu && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const fin = Number(cu.dataset.cuenta), t0 = performance.now();
    const paso = (t) => { const k = Math.min(1, (t - t0) / 700); cu.textContent = n(Math.round(fin * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(paso); }; requestAnimationFrame(paso); }
  document.querySelectorAll('.vista button').forEach((b) => (b.onclick = () => {
    try { localStorage.setItem('vistaCorrales', b.dataset.v); } catch (e) { VISTA = b.dataset.v; }
    document.getElementById('corralesLista').className = 'modo-' + vista();
    document.querySelectorAll('.vista button').forEach((x) => x.classList.toggle('on', x.dataset.v === vista()));
  }));
  document.getElementById('verSync').onclick = () => { const x = document.getElementById('detSync'); x.hidden = !x.hidden; };
  const ip = document.getElementById('irPend'); if (ip) ip.onclick = () => document.getElementById('pend').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
const porQue = (s) => s.dia_sin_comida ? 'Un día sin comida' : s.cabezas_distintas ? `Cabezas: Mixer ${n(s.cab_mixer)} · app ${n(s.cab_insight)}`
  : s.faltan_entregas ? 'Faltó alguna entrega' : Number(s.desvio_pct) >= 5 ? `Desvío de ${n(s.desvio_pct, 1)} %` : 'Revisar';

// ---------- Historial: movimientos y conversiones ----------
async function historial(tab) {
  const seg = `<nav class="seg" style="grid-template-columns:repeat(2,minmax(0,1fr))" aria-label="Historial">
    <a href="#historial" class="${tab === 'mov' ? 'on' : ''}">Movimientos</a><a href="#historial-conv" class="${tab === 'conv' ? 'on' : ''}">Conversiones</a></nav>`;
  const top = `<div class="top"><div class="fila">${volver('#corrales')}<h1>Historial</h1></div>${seg}</div>`;
  if (tab === 'mov') {
    const mv = await q(sb.from('v_historial_movimiento').select('*').order('fecha', { ascending: false }).limit(200));
    const porFecha = {}; mv.forEach((m) => (porFecha[m.fecha] = porFecha[m.fecha] || []).push(m));
    const col = { ingreso: ['var(--verdec)', 'var(--verde)', '↓'], egreso: ['var(--rojoc)', 'var(--rojo)', '↑'], cambio: ['var(--azulc)', 'var(--azul2)', '⇄'] };
    pintar(`${top}${Object.entries(porFecha).map(([f, xs]) => `<div class="titulo-sec">${dm(f)}</div><div class="card" style="margin-top:0;padding:6px 18px">
      ${xs.map((m) => { const c = col[m.tipo] || col.cambio;
        const txt = m.tipo === 'ingreso' ? `Ingresan a <b>${esc(m.hasta)}</b>` : m.tipo === 'egreso' ? `Salen de <b>${esc(m.desde)}</b>` : `<b>${esc(m.desde)}</b> → <b>${esc(m.hasta)}</b>`;
        return `<div class="fila-lista" style="border-top:0"><span class="t" style="width:40px;height:40px;border-radius:12px;background:${c[0]};color:${c[1]};font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center">${c[2]}</span>
          <span style="flex:1">${txt}${m.motivo ? `<div class="nota">${esc(m.motivo)}</div>` : ''}</span><b>${n(m.cab)} cab</b></div>`; }).join('')}</div>`).join('') || '<div class="msg info">Todavía no hay movimientos.</div>'}`);
  } else {
    const [ms, cs] = await Promise.all([q(sb.from('medicion_corral').select('*').neq('estado', 'anulada').order('inicio', { ascending: false })), corrales()]);
    const D = await ref(); const nom = (id) => cs.find((c) => c.id === id)?.nombre || '';
    pintar(`${top}<div class="card" style="padding:6px 18px">${ms.map((m) => m.estado === 'activa'
      ? `<a class="fila-lista" style="border-top:0" href="#corral-${m.corral_id}-medicion"><span style="flex:1"><b>${esc(nom(m.corral_id))}</b><div class="nota">Desde ${dm(m.inicio)} · en curso, día ${difDias(m.inicio, D)}</div></span><span class="chip c-midiendo">MIDIENDO</span></a>`
      : `<a class="fila-lista" style="border-top:0" href="#resultado-${m.id}"><span style="flex:1"><b>${esc(nom(m.corral_id))}</b><div class="nota">${dm(m.inicio)} → ${dm(m.cierre)} · ${n(m.dias)} días${m.estimado_inicio || m.estimado_cierre ? ' · estimado' : ''}</div></span>
         <span style="text-align:right"><b style="font-size:20px">${n(m.conversion, 2)}</b><div class="nota">${n(m.adpv, 2)} kg/día</div></span></a>`).join('') || '<div class="vacio">Todavía no hay mediciones.</div>'}</div>
      <div class="nota" style="margin:10px 20px">Conversión: kg de materia seca por kg producido.</div>`);
  }
}

// ---------- Nota: ¿qué pasó en el corral? ----------
async function nota(id) {
  const D = await ref(); const c = (await corrales()).find((x) => x.id === Number(id));
  const [sem, hist] = await Promise.all([q(sb.from('v_corral_semaforo').select('*').eq('corral_id', id)), q(sb.from('nota_corral').select('*').eq('corral_id', id).order('creado', { ascending: false }).limit(10))]);
  const s = sem[0] || {}; const motivos = ['Se rompió el mixer', 'Lluvia o barro', 'Cambio de dieta', 'Entró o salió hacienda', 'Error de carga en Mixer One', 'Otro'];
  let sel = null;
  const pinta = (msg = '') => {
    pintar(`<div class="top"><div class="fila">${volver('#corrales')}<div><div class="sub">¿Qué pasó?</div><h1>${esc(c?.nombre)}</h1></div></div></div>
      ${s.estado && s.estado !== 'NORMAL' ? `<div class="msg info">${estadoChip(s.estado)} ${esc(porQue(s))} · últimos 3 días al ${dm(D)}</div>` : ''}
      <div class="titulo-sec">Motivo</div>
      <div class="cont" role="radiogroup">${motivos.map((m) => `<button type="button" role="radio" aria-checked="${sel === m}" class="opc ${sel === m ? 'on' : ''}" data-m="${esc(m)}"><span class="radio"></span><b>${esc(m)}</b></button>`).join('')}
        <label class="l" for="tx" style="margin-top:14px">Detalle (opcional)</label><textarea class="inp" id="tx" rows="3" placeholder="Ej: el martes no hubo segunda vuelta"></textarea></div>
      ${msg ? `<div class="msg err">${esc(msg)}</div>` : ''}
      ${hist.length ? `<div class="card"><h2>Notas anteriores</h2>${hist.map((h) => `<div class="fila-lista"><span style="flex:1"><b>${esc(h.motivo)}</b>${h.texto ? `<div class="nota">${esc(h.texto)}</div>` : ''}</span><span class="nota">${dm(h.fecha)}</span></div>`).join('')}</div>` : ''}
      <div class="pie"><button class="btn p" id="ok" type="button" ${sel ? '' : 'disabled'}>Guardar nota</button></div>`);
    const tx = document.getElementById('tx');
    document.querySelectorAll('.opc').forEach((b) => (b.onclick = () => { const t = tx.value; sel = b.dataset.m; pinta(); document.getElementById('tx').value = t; }));
    document.getElementById('ok').onclick = async () => {
      try { await q(sb.from('nota_corral').insert({ corral_id: Number(id), fecha: D, motivo: sel, texto: document.getElementById('tx').value.trim() || null })); location.hash = '#corrales'; }
      catch (e) { pinta(e.message); }
    };
  };
  pinta();
}

// ---------- detalle de corral ----------
async function cabeceraCorral(id, on, tres) {
  const c = (await corrales()).find((x) => x.id === Number(id));
  const sem = (await q(sb.from('v_corral_semaforo').select('estado').eq('corral_id', id)))[0];
  const med = (await q(sb.from('medicion_corral').select('id,inicio').eq('corral_id', id).eq('estado', 'activa')))[0];
  const D = await ref();
  return `<div class="top alto"><div class="fila">${volver('#corrales', 'Volver a corrales')}
      <div style="flex:1"><h1>${esc(c?.nombre)}</h1><div class="sub">${esc(usoTxt[c?.uso] || '')}${med ? ` · midiendo día ${difDias(med.inicio, D)}` : ''}</div></div>${sem ? estadoChip(sem.estado) : ''}</div></div>
    <div class="tres">${tres.map((t) => `<div><div class="num" style="font-size:${t[0].length > 6 ? 21 : 26}px">${t[0]}</div><div class="lbl">${t[1]}</div></div>`).join('')}</div>
    <nav class="seg claro" style="grid-template-columns:repeat(3,minmax(0,1fr))" aria-label="Secciones del corral">
      <a href="#corral-${id}-comida" class="${on === 'comida' ? 'on' : ''}">Comida</a><a href="#corral-${id}-animales" class="${on === 'animales' ? 'on' : ''}">Animales</a><a href="#corral-${id}-medicion" class="${on === 'medicion' ? 'on' : ''}">Medición</a></nav>`;
}

async function corralComida(id) {
  const D = await ref();
  const H = hoyAR();
  const [serie, comida, entregas, enCurso] = await Promise.all([
    q(sb.from('v_corral_dia').select('fecha,kg_ms_cab,kg_ms,kg_tc,kg_indicado,entregas,receta').eq('corral_id', id).gte('fecha', addDias(D, -29)).lte('fecha', D).order('fecha')),
    q(sb.from('v_corral_comida').select('insumo,kg_tc,kg_ms,dieta').eq('corral_id', id).eq('fecha', D)),
    q(sb.from('v_corral_entregas').select('hora,kg_real,kg_indicado,receta').eq('corral_id', id).eq('fecha', D).order('hora')),
    q(sb.from('v_corral_dia').select('kg_ms_cab,entregas').eq('corral_id', id).eq('fecha', H)),
  ]);
  const hoy = enCurso[0];
  const ult = serie[serie.length - 1] || {}; const u7 = serie.slice(-7).filter((s) => s.kg_ms_cab != null);
  const esperadas = Math.max(...serie.map((s) => s.entregas || 0), 1);
  const prom7 = u7.reduce((a, s) => a + Number(s.kg_ms_cab), 0) / (u7.length || 1);
  const tc = comida.reduce((a, c) => a + Number(c.kg_tc), 0); const cols = ['#2E8B57', '#F2B71E', '#6A4FBF', '#0B76B8', '#D6336C'];
  const real = entregas.reduce((a, e) => a + Number(e.kg_real), 0), ind = entregas.reduce((a, e) => a + Number(e.kg_indicado), 0);
  const desv = ind ? (real - ind) / ind * 100 : null;
  pintar(`${await cabeceraCorral(id, 'comida', [[n(ult.kg_ms_cab, 1), 'kg MS/cab ' + dm(D)], [n(prom7, 1), 'Prom. 7 d'], [`${n(ult.entregas)} de ${esperadas}`, 'Entregas']])}
    <div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2>Consumo por día</h2><span class="nota">kg MS por cabeza</span></div>
      <div class="nota">Cada barra es un día completo. La línea es el promedio de los últimos 7 días.</div>
      <div class="fig"><svg id="g1" role="img" aria-label="Consumo de materia seca por cabeza, día por día, últimos 30 días"></svg></div>
      <div class="leyenda"><span><i style="width:12px;height:12px;border-radius:3px;background:#1E88F5"></i>Todas las entregas</span><span><i style="width:12px;height:12px;border-radius:3px;background:#F59E0B"></i>Faltó una entrega</span><span><i style="width:14px;border-top:2px dashed #1B2233"></i>Prom. 7 d</span></div>
      ${hoy ? `<div class="msg info" style="margin:12px 0 0">Hoy ${dm(H)}, en curso: ${n(hoy.entregas)} de ${esperadas} entregas · ${n(hoy.kg_ms_cab, 1)} kg MS/cab hasta ahora</div>` : ''}</div>
    <div class="card"><h2>Qué come</h2><div class="nota">${esc(comida[0]?.dieta || '')} · de cada 10 kg de comida (tal cual)</div>
      ${tc ? `<div class="compo">${comida.map((c, i) => `<div style="width:${c.kg_tc / tc * 100}%;background:${cols[i % 5]}">${Math.round(c.kg_tc / tc * 10) || ''}</div>`).join('')}</div>
      ${comida.map((c, i) => `<div class="fila-lista"><span class="dot" style="border-radius:4px;background:${cols[i % 5]}"></span>${esc(c.insumo)}<b class="der">${n(c.kg_tc)} kg</b></div>`).join('')}` : '<div class="vacio">Sin datos ese día.</div>'}</div>
    <div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2>¿Se dio lo indicado?</h2>
      ${desv == null ? '' : `<b style="color:${Math.abs(desv) <= 5 ? 'var(--verde)' : Math.abs(desv) <= 10 ? 'var(--ambart)' : 'var(--rojo)'}">${Math.abs(desv) <= 5 ? 'Sí' : 'Revisar'}, ${desv >= 0 ? '+' : '−'}${n(Math.abs(desv), 1)} %</b>`}</div>
      <div class="nota"><b style="color:var(--ink)">${n(real)}</b> de ${n(ind)} kg · ${dm(D)}</div>
      ${entregas.map((e) => `<div class="fila-lista"><b>${esc((e.hora || '').slice(0, 5))}</b><span>${n(e.kg_real)} <span class="nota" style="display:inline">/ ${n(e.kg_indicado)}</span></span><b class="der">${e.kg_indicado ? ((e.kg_real - e.kg_indicado) / e.kg_indicado * 100 >= 0 ? '+' : '−') + n(Math.abs((e.kg_real - e.kg_indicado) / e.kg_indicado * 100), 1) + ' %' : ''}</b></div>`).join('') || '<div class="vacio">Sin entregas ese día.</div>'}</div>`, 'resumenes');
  const s = document.getElementById('g1');
  const draw = () => {
    const W = s.clientWidth, Hh = s.clientHeight, L = 24, R = W - 4, T = 18, B = Hh - 20;
    const vals = serie.map((x) => (x.kg_ms_cab == null ? 0 : Number(x.kg_ms_cab)));
    const top = Math.max(4, ...vals); const paso = top > 12 ? 5 : top > 6 ? 4 : 2; const mx = Math.ceil(top / paso) * paso;
    const Y = (v) => B - v / mx * (B - T); const bw = (R - L) / serie.length;
    let grid = ''; for (let v = 0; v <= mx; v += paso) grid += `<line x1="${L}" x2="${R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#E6EBF3"/><text x="0" y="${Y(v) + 4}" font-size="11" fill="#5B6576">${v}</text>`;
    const barras = serie.map((x, i) => { const v = vals[i]; const poco = (x.entregas || 0) < esperadas;
      return `<rect x="${(L + i * bw + 1).toFixed(1)}" y="${Y(v).toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${(B - Y(v)).toFixed(1)}" rx="2" fill="${poco ? '#F59E0B' : '#1E88F5'}" fill-opacity="${poco ? 1 : 0.85}"/>`; }).join('');
    const yp = Y(prom7); const ult = vals[vals.length - 1];
    s.innerHTML = `${grid}${barras}<line x1="${L}" x2="${R}" y1="${yp}" y2="${yp}" stroke="#1B2233" stroke-width="1.5" stroke-dasharray="5 4"/>
      <text x="${R}" y="${Y(ult) - 6}" font-size="12" font-weight="700" fill="#1B2233" text-anchor="end">${n(ult, 1)}</text>
      <text x="${L}" y="${Hh - 4}" font-size="11" fill="#5B6576">${dm(serie[0]?.fecha)}</text><text x="${R}" y="${Hh - 4}" font-size="11" fill="#5B6576" text-anchor="end">${dm(serie[serie.length - 1]?.fecha)}</text>`;
  };
  new ResizeObserver(draw).observe(s);
}

async function corralAnimales(id) {
  const D = await ref();
  const an = await q(sb.from('mv_animal_dia').select('animal_id,visual_tag,tropa,peso_estimado,adpv_usada,fuente_adpv').eq('corral_id', id).eq('fecha', D));
  const masa = an.reduce((a, x) => a + Number(x.peso_estimado), 0);
  const porTropa = {}; an.forEach((x) => { (porTropa[x.tropa] ||= []).push(x); });
  an.sort((a, b) => (b.adpv_usada ?? -9) - (a.adpv_usada ?? -9));
  pintar(`${await cabeceraCorral(id, 'animales', [[n(an.length), 'Cabezas'], [n(masa / (an.length || 1)), 'kg prom.'], [n(masa / 1000, 1), 't de masa']])}
    <div class="card"><h2>Por tropa</h2>
      ${Object.entries(porTropa).sort().map(([t, xs]) => `<a class="fila-lista" href="#tropas"><span class="dot" style="border-radius:4px;background:${ct(t)}"></span><b>${esc(t)}</b><span class="der">${n(xs.length)} cab · <b>${n(xs.reduce((a, x) => a + Number(x.peso_estimado), 0) / xs.length)} kg</b></span></a>`).join('')}
      <div class="compo" style="height:12px">${Object.entries(porTropa).sort().map(([t, xs]) => `<div style="width:${xs.length / an.length * 100}%;background:${ct(t)}"></div>`).join('')}</div></div>
    <div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Animales</h2><span class="nota">por ganancia</span></div>
      <div class="cab-tab"><span style="flex:1">Caravana</span><span style="width:70px;text-align:right">Peso</span><span style="width:64px;text-align:right">kg/día</span></div>
      ${an.map((x) => `<a class="fila-lista" href="#animal-${esc(x.animal_id)}"><span style="flex:1"><b>${esc(x.visual_tag)}</b><div class="nota">${esc(x.tropa)}</div></span>
        <span style="width:70px;text-align:right">${n(x.peso_estimado)}</span><b style="width:64px;text-align:right;color:${x.adpv_usada == null ? 'inherit' : x.adpv_usada < 0 ? 'var(--rojo)' : x.adpv_usada >= 1 ? 'var(--verde)' : 'inherit'}">${x.adpv_usada == null ? '—' : (x.adpv_usada < 0 ? '−' : '') + n(Math.abs(x.adpv_usada), 2)}</b></a>`).join('')}
      <div class="nota" style="margin-top:8px">Peso estimado al ${dm(D)}. La ganancia sale de sus pesadas.</div></div>`, 'resumenes');
}

async function animal(aid) {
  const D = await ref();
  const [dias, pes, movs, a] = await Promise.all([
    q(sb.from('mv_animal_dia').select('fecha,peso_real,peso_estimado,adpv_usada,corral_id').eq('animal_id', aid).order('fecha')),
    q(sb.from('v_pesada').select('fecha,peso_bruto,peso_neto,trabajo').eq('animal_id', aid).order('fecha')),
    q(sb.from('movimiento_corral').select('fecha,tipo,corral_desde_id,corral_hasta_id,motivo').eq('animal_id', aid).order('fecha')),
    q(sb.from('ins_animal').select('visual_tag,origin,category').eq('animal_id', aid)),
  ]);
  const cs = await corrales(); const cn = (i) => cs.find((c) => c.id === i)?.nombre || '';
  const hoy = dias.filter((d) => d.fecha <= D).pop() || dias[dias.length - 1] || {};
  const cons = (await q(sb.from('v_animal_consumo').select('kg_ms_asignado').eq('animal_id', aid).eq('fecha', D)))[0];
  const p2 = pes.slice(-2); const gan = p2.length === 2 ? (p2[1].peso_neto - p2[0].peso_neto) / difDias(p2[0].fecha, p2[1].fecha) : null;
  const historia = [...pes.map((p) => ({ f: p.fecha, t: esc(p.trabajo || 'Pesada'), d: n(p.peso_neto) + ' kg' })),
    ...movs.map((m) => ({ f: m.fecha, t: m.tipo === 'ingreso' ? 'Ingreso a ' + esc(cn(m.corral_hasta_id)) : m.tipo === 'egreso' ? 'Egreso de ' + esc(cn(m.corral_desde_id)) + (m.motivo ? ' · ' + esc(m.motivo) : '') : 'Cambio a ' + esc(cn(m.corral_hasta_id)), d: '' }))]
    .sort((x, y) => (y.f > x.f ? 1 : -1));
  pintar(`<div class="top alto"><div class="fila"><a class="volver" href="javascript:history.back()" aria-label="Volver">${flecha}</a>
      <div><h1>${esc(a[0]?.visual_tag)}</h1><div class="sub">${esc(a[0]?.origin)} · ${esc(cn(hoy.corral_id))}</div></div></div></div>
    <div class="tres"><div><div class="num">${n(hoy.peso_estimado)}</div><div class="lbl">kg ${dm(hoy.fecha)} (est.)</div></div>
      <div><div class="num" style="color:${gan != null && gan < 0 ? 'var(--rojo)' : 'var(--verde)'}">${gan == null ? '—' : n(gan, 2)}</div><div class="lbl">kg/día</div></div>
      <div><div class="num">${cons ? n(cons.kg_ms_asignado, 1) : '—'}</div><div class="lbl">kg MS/día</div></div></div>
    <div class="card"><div style="display:flex;justify-content:space-between"><h2>Peso</h2><span class="nota">kg</span></div>
      <div class="fig"><svg id="g2" role="img" aria-label="Curva de peso: puntos pesados y línea estimada"></svg></div>
      <div class="leyenda"><span><i class="dot" style="width:12px;height:12px;background:#1B2233"></i>Pesado</span><span><i style="width:14px;border-top:2px solid #1E88F5"></i>Estimado</span></div></div>
    <div class="card"><h2>Historia</h2>${historia.map((h) => `<div class="fila-lista"><span><b>${h.t}</b><div class="nota">${dm(h.f)}</div></span><b class="der">${h.d}</b></div>`).join('')}
      <div class="nota" style="margin-top:8px">El consumo es la parte que le toca de la comida del corral, según su peso.</div></div>`, 'resumenes');
  const s = document.getElementById('g2');
  const draw = () => {
    const W = s.clientWidth, H = s.clientHeight, L = 32, R = W - 8, T = 14, B = H - 20;
    const ds = dias.filter((d) => d.fecha <= D); if (!ds.length) return;
    const vs = ds.map((d) => Number(d.peso_estimado)); const lo = Math.min(...vs) - 15, hi = Math.max(...vs) + 15;
    const X = (i) => L + i * (R - L) / Math.max(1, ds.length - 1), Y = (v) => B - (v - lo) / (hi - lo) * (B - T);
    const pts = ds.map((d, i) => `${X(i).toFixed(1)},${Y(d.peso_estimado).toFixed(1)}`).join(' ');
    const dots = ds.map((d, i) => (d.peso_real != null ? `<circle cx="${X(i)}" cy="${Y(d.peso_real)}" r="6" fill="#1B2233" stroke="#fff" stroke-width="2"/><text x="${X(i)}" y="${Y(d.peso_real) - 10}" font-size="12" font-weight="700" fill="#1B2233" text-anchor="${i > ds.length / 2 ? 'end' : 'start'}">${n(d.peso_real)}</text>` : '')).join('');
    s.innerHTML = `<text x="0" y="${Y(hi - 15) + 4}" font-size="11" fill="#5B6576">${n(hi - 15)}</text><text x="0" y="${Y(lo + 15) + 4}" font-size="11" fill="#5B6576">${n(lo + 15)}</text>
      <polyline points="${pts}" fill="none" stroke="#1E88F5" stroke-width="2.5"/>${dots}
      <text x="${L}" y="${H - 4}" font-size="11" fill="#5B6576">${dm(ds[0].fecha)}</text><text x="${R}" y="${H - 4}" font-size="11" fill="#5B6576" text-anchor="end">${dm(ds[ds.length - 1].fecha)}</text>`;
  };
  new ResizeObserver(draw).observe(s);
}

// ---------- Medición ----------
async function corralMedicion(id) {
  const D = await ref();
  const med = (await q(sb.from('medicion_corral').select('*').eq('corral_id', id).eq('estado', 'activa')))[0];
  if (!med) return sinMedicion(id, D);
  const [cur, movs, trab] = await Promise.all([
    q(sb.from('v_medicion_en_curso').select('*').eq('id', med.id)),
    q(sb.from('movimiento_corral').select('fecha,tipo,corral_desde_id,corral_hasta_id').gt('fecha', med.inicio).or(`corral_desde_id.eq.${id},corral_hasta_id.eq.${id}`)),
    q(sb.rpc('f_trabajos_corral', { p_corral: Number(id) })),
  ]);
  const c = cur[0] || {}; const dia = difDias(med.inicio, D);
  const grupos = {}; movs.forEach((m) => { const k = m.fecha + (m.corral_hasta_id == id ? 'e' : 's'); (grupos[k] ||= { f: m.fecha, ent: m.corral_hasta_id == id, n: 0 }).n++; });
  const hechos = [
    { f: D, cls: 'hoy', t: `Hoy · día ${dia}`, d: `${n(c.kg_ms)} kg MS entregados desde el inicio` },
    ...Object.values(grupos).map((g) => ({ f: g.f, cls: '', t: `${g.ent ? 'Entraron' : 'Salieron'} ${n(g.n)} animales`, d: '' })),
    ...trab.filter((t) => t.fecha > med.inicio && t.pesados > 0).map((t) => {
      const puede = t.pesados / t.en_corral >= 0.95 && difDias(med.inicio, t.fecha) >= 30;
      return { f: t.fecha, cls: puede ? '' : 'parcial', t: `Pesada · ${n(t.pesados)} de ${n(t.en_corral)}`,
        d: puede ? `Puede cerrar la medición · día ${difDias(med.inicio, t.fecha)} · <a href="#cerrar-${med.id}" style="color:#1D5FC2;font-weight:700">Cerrar con esta ›</a>` : 'Parcial: no corta la medición' }; }),
    { f: med.inicio, cls: '', t: 'Inicio de la medición', d: `${n(c.cab_inicio)} cab · ${n((c.kg_inicio || 0) / 1000, 1)} t${med.estimado_inicio ? ' · estimado' : ' · pesado'}` },
  ].sort((a, b) => (b.f > a.f ? 1 : b.f < a.f ? -1 : 0));
  pintar(`${await cabeceraCorral(id, 'medicion', [[n(c.kg_ms ? c.kg_ms / 1000 : null, 1) + ' t', 'MS entregada'], [n((c.cab_entradas || 0) + (c.cab_salidas || 0)), 'movimientos'], [dia >= 30 ? n(c.conversion, 1) : '—', dia >= 30 ? 'conversión' : 'conv. desde día 30']])}
    <div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="num">Día ${dia}</span><span class="nota">desde ${dm(med.inicio)}</span></div>
      <div class="vida"><div class="riel"><i style="width:${Math.min(100, dia / Math.max(dia, 30) * 100)}%"></i></div>
        <div class="marca" style="left:${30 / Math.max(dia, 30) * 100}%"></div><span class="t" style="left:${Math.min(80, 30 / Math.max(dia, 30) * 100 - 8)}%;font-weight:700;color:var(--ink)">30 días</span>
        <span class="t" style="left:0">${dm(med.inicio)}</span><span class="t" style="right:0">hoy</span></div>
      <div style="font-size:13px;font-weight:700;color:${dia >= 30 ? 'var(--verde)' : 'var(--ambart)'}">${dia >= 30 ? 'Ya se puede cerrar con resultado confiable' : `Faltan ${30 - dia} días para un resultado confiable`}</div></div>
    <div class="titulo-sec">Qué pasó</div>
    <div class="tl">${hechos.map((h) => `<div class="hecho ${h.cls}"><div class="nota">${dm(h.f)}</div><b>${h.t}</b>${h.d ? `<div class="nota">${h.d}</div>` : ''}</div>`).join('')}</div>
    <div class="pie"><a class="btn n" href="#cerrar-${med.id}">Cerrar medición</a>
      <button class="btn s" id="anular" type="button">Anular medición</button></div>`, 'resumenes');
  document.getElementById('anular').onclick = async (ev) => {
    const b = ev.currentTarget; if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Tocá de nuevo para anular'; return; }
    await q(sb.rpc('anular_medicion', { p_id: med.id })); render();
  };
}

async function sinMedicion(id, D) {
  const c = (await corrales()).find((x) => x.id === Number(id));
  const [res, an, tro, cerradas] = await Promise.all([
    q(sb.rpc('f_resultado', { p_desde: addDias(D, -30), p_hasta: D, p_agrupar: 'corral' })),
    q(sb.from('mv_animal_dia').select('tropa').eq('corral_id', id).eq('fecha', D)),
    q(sb.rpc('f_resultado', { p_desde: '2026-01-01', p_hasta: D, p_agrupar: 'tropa' })),
    q(sb.from('medicion_corral').select('inicio,cierre,conversion,adpv,estimado_inicio,estimado_cierre').eq('corral_id', id).eq('estado', 'cerrada').order('cierre', { ascending: false }).limit(3)),
  ]);
  const r = res.find((x) => x.grupo === c?.nombre) || {}; const ts = [...new Set(an.map((x) => x.tropa))].sort();
  pintar(`${await cabeceraCorral(id, 'medicion', [[n(an.length), 'Cabezas'], [n(r.adpv, 2), 'kg/día control'], [n(r.kg_ms_cab_dia, 1), 'kg MS/cab']])}
    <div class="card" style="border:2px dashed #9DB7DD;text-align:center"><h2>Este corral no se está midiendo</h2>
      <div class="nota" style="font-size:15px;margin:6px 0 16px">Medí su conversión entre una pesada de inicio y una de cierre.</div>
      <a class="btn p" href="#iniciar-${id}">Iniciar medición</a></div>
    <div class="titulo-sec">Mientras tanto</div>
    <div class="card" style="margin-top:0"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2>Ganancia de control</h2><span><span class="num">${n(r.adpv, 2)}</span> <span class="lbl">kg/día</span></span></div>
      <div class="nota">Últimos 30 días, con las pesadas que haya</div></div>
    <div class="card"><h2>Conversión de sus tropas</h2><div class="nota">Se calcula siempre, en todos sus corrales</div>
      ${ts.map((t) => { const x = tro.find((y) => y.grupo === t) || {}; return `<a class="fila-lista" href="#tropas"><span class="dot" style="border-radius:4px;background:${ct(t)}"></span><b>${esc(t)}</b><b class="der" style="font-size:18px">${n(x.conversion, 1)}</b></a>`; }).join('')}</div>
    ${cerradas.length ? `<div class="card"><h2>Mediciones cerradas</h2>${cerradas.map((m) => `<div class="fila-lista"><span>${dm(m.inicio)} → ${dm(m.cierre)}<div class="nota">${m.estimado_inicio || m.estimado_cierre ? 'Estimado' : 'Pesado'}</div></span><b class="der">${n(m.conversion, 1)} · ${n(m.adpv, 2)} kg/d</b></div>`).join('')}</div>` : ''}`, 'resumenes');
}

// Elegir pesada (inicio o cierre) + faltantes + confirmar.
async function elegirPesada({ id, med }) {
  const corral = Number(id); const c = (await corrales()).find((x) => x.id === corral);
  const todos = await q(sb.rpc('f_trabajos_corral', { p_corral: corral }));
  const trab = todos.filter((t) => t.en_corral > 0 && t.pesados > 0 && (!med || t.fecha > med.inicio));
  const cierre = !!med;
  const tIni = cierre ? todos.find((x) => x.trabajo_id === med.trabajo_inicio_id) : null;
  // Sugerida para cerrar: 95 % o más de las cabezas pesadas y al menos 30 días
  const sug = cierre ? trab.find((x) => x.pesados / x.en_corral >= 0.95 && difDias(med.inicio, x.fecha) >= 30) : null;
  if (sug) trab.sort((a, b) => (a === sug ? -1 : b === sug ? 1 : 0));
  let sel = (sug || trab[0])?.trabajo_id || null;
  const desb = (x) => `Desbaste ${n(x.desbaste_pct, 1)} %${x.desbaste_propio ? '' : ' (del establecimiento)'}`;
  const pinta = async (msg = '') => {
    const t = trab.find((x) => x.trabajo_id === sel);
    const falt = t ? await q(sb.rpc('f_medicion_faltantes', { p_corral: corral, p_fecha: t.fecha, p_trabajo: t.trabajo_id })) : [];
    pintar(`<div class="top"><div class="fila">${volver(`#corral-${id}-medicion`)}<div><div class="sub">${cierre ? 'Cerrar' : 'Iniciar'} medición</div><h1>${esc(c?.nombre)}</h1></div></div></div>
      <div class="titulo-sec">¿Con qué pesada ${cierre ? 'cierra' : 'arranca'}?</div>
      <div class="cont" role="radiogroup">${trab.map((x) => `<button type="button" role="radio" aria-checked="${x.trabajo_id === sel}" class="opc ${x.trabajo_id === sel ? 'on' : ''}" data-t="${esc(x.trabajo_id)}">
        <span class="radio"></span><span style="flex:1"><b>${esc(x.trabajo)}</b>${x === sug ? ' <span class="chip c-normal" style="vertical-align:middle">SUGERIDA</span>' : ''}<div class="nota">${dm(x.fecha)}${cierre ? ` · día ${difDias(med.inicio, x.fecha)}` : ''} · ${desb(x)}</div></span>
        <b style="color:${x.pesados >= x.en_corral ? 'var(--verde)' : 'var(--ambart)'}">${n(x.pesados)}/${n(x.en_corral)}</b></button>`).join('') || '<div class="msg info" style="margin:0">No hay pesadas de este corral' + (cierre ? ' después del inicio' : '') + '. Pesalo en la manga y volvé.</div>'}</div>
      ${t && falt.length ? `<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2>Faltan ${n(falt.length)}</h2><span class="nota">de ${n(t.en_corral)}</span></div>
        <div class="nota">Cargá su peso de ese día o pesalos en la manga.</div>
        ${falt.slice(0, 30).map((f) => `<div class="fila-lista"><span style="flex:1"><b>${esc(f.visual_tag)}</b><div class="nota">${esc(f.tropa)} · est. ${n(f.peso_estimado)} kg</div></span>
          <label class="l" for="p-${esc(f.animal_id)}" style="position:absolute;width:1px;height:1px;overflow:hidden">Peso de ${esc(f.visual_tag)}</label>
          <input class="inp" style="width:92px;height:46px;text-align:right" id="p-${esc(f.animal_id)}" data-a="${esc(f.animal_id)}" inputmode="numeric" placeholder="kg"></div>`).join('')}
        ${falt.length > 30 ? `<div class="nota">y ${n(falt.length - 30)} más</div>` : ''}
        <button class="btn s" id="guardarPesos" type="button" style="margin-top:12px">Guardar pesos</button></div>` : ''}
      ${t && tIni && Number(t.desbaste_pct) !== Number(tIni.desbaste_pct) ? `<div class="msg err">El inicio tiene desbaste ${n(tIni.desbaste_pct, 1)} % y esta pesada ${n(t.desbaste_pct, 1)} %. Para comparar bien, las dos puntas tienen que tener el mismo.</div>` : ''}
      ${t && cierre && difDias(med.inicio, t.fecha) < 30 ? `<div class="msg info">Con ${difDias(med.inicio, t.fecha)} días el resultado se muestra igual, pero queda marcado como corto: el error de pesada pesa más.</div>` : ''}
      ${msg ? `<div class="msg err">${esc(msg)}</div>` : ''}
      ${t ? `<div class="pie"><button class="btn ${cierre ? 'n' : 'p'}" id="ok" type="button" ${falt.length ? 'disabled' : ''}>${cierre ? 'Cerrar y ver resultado' : 'Iniciar medición'}</button>
        ${falt.length ? `<button class="btn s" id="okEst" type="button">${cierre ? 'Cerrar' : 'Iniciar'} igual · queda Estimado</button>` : ''}</div>` : ''}`, 'resumenes');
    document.querySelectorAll('.opc').forEach((b) => (b.onclick = () => { sel = b.dataset.t; pinta(); }));
    const gp = document.getElementById('guardarPesos');
    if (gp) gp.onclick = async () => {
      try { for (const i of document.querySelectorAll('input[data-a]')) { const v = Number(i.value.replace(',', '.')); if (v) await q(sb.rpc('cargar_peso', { p_animal: i.dataset.a, p_trabajo: sel, p_peso: v })); } pinta(); }
      catch (e) { pinta(e.message); }
    };
    const fin = async (est) => {
      try {
        if (cierre) { await q(sb.rpc('cerrar_medicion', { p_id: med.id, p_fecha: t.fecha, p_trabajo: t.trabajo_id, p_aceptar_estimado: est })); location.hash = '#resultado-' + med.id; }
        else { await q(sb.rpc('iniciar_medicion', { p_corral: corral, p_fecha: t.fecha, p_trabajo: t.trabajo_id, p_aceptar_estimado: est })); location.hash = `#corral-${id}-medicion`; }
      } catch (e) { pinta(e.message); }
    };
    const ok = document.getElementById('ok'); if (ok) ok.onclick = () => fin(false);
    const oe = document.getElementById('okEst'); if (oe) oe.onclick = () => fin(true);
  };
  await pinta();
}

async function resultado(mid) {
  const m = (await q(sb.from('medicion_corral').select('*').eq('id', mid)))[0];
  const c = (await corrales()).find((x) => x.id === m.corral_id);
  const pct = Number(m.pct_kg_pesados ?? 100);
  const cal = pct >= 95 ? ['PESADO', 'c-normal'] : pct >= 70 ? ['ESTIMADO', 'c-irregular'] : ['POCO CONFIABLE', 'c-revisar'];
  const muertes = (await q(sb.from('movimiento_corral').select('id,motivo').eq('tipo', 'egreso').eq('corral_desde_id', m.corral_id).gt('fecha', m.inicio).lte('fecha', m.cierre).ilike('motivo', '%muert%'))).length;
  const fila = (k, v, s = '') => `<div class="fila-lista" style="${s}"><span>${k}</span><b class="der">${v}</b></div>`;
  pintar(`<div class="top alto" style="text-align:center"><div class="sub">${esc(c?.nombre)} · medición cerrada</div><div style="font-weight:600;margin-top:4px">${dm(m.inicio)} → ${dm(m.cierre)} · ${n(m.dias)} días</div>
      <span class="chip ${cal[1]}" style="display:inline-block;margin-top:10px">${cal[0]} · ${n(m.pct_kg_pesados)} % de kg pesados</span>${m.dias < 30 ? ' <span class="chip c-irregular" style="display:inline-block;margin-top:10px">CORTA · menos de 30 días</span>' : ''}
      ${pct < 70 ? '<div class="sub" style="margin-top:6px">La mayoría de los kilos son estimados</div>' : ''}</div>
    <div class="card" style="margin-top:-62px;text-align:center;box-shadow:0 8px 24px rgba(30,60,110,.10)"><div class="lbl" style="font-size:14px">Conversión</div>
      <div style="font-size:56px;font-weight:800;line-height:1.1">${n(m.conversion, 1)}</div><div class="nota">kg de MS por kg ganado</div>
      <div class="dos"><div class="caja"><div class="num">${n(m.adpv, 2)}</div><div class="lbl">kg/día</div></div><div class="caja"><div class="num">${n(m.kg_producidos)}</div><div class="lbl">kg producidos</div></div></div></div>
    <div class="card"><h2>Balance</h2>${fila('Al cierre', n(m.kg_cierre) + ' kg')}${fila('+ Salieron', n(m.kg_salidas) + ' kg')}${fila('− Al inicio', n(m.kg_inicio) + ' kg')}${fila('− Entraron', n(m.kg_entradas) + ' kg')}${fila('<b>= Producidos</b>', n(m.kg_producidos) + ' kg', 'color:var(--verde)')}
      ${fila('Murieron', muertes ? `${n(muertes)} (${n(100 * muertes / (m.cab_prom || 1), 1)} %)` : 'ninguno', 'border-top:1px solid #E3E7EE;margin-top:6px')}</div>
    <div class="card" style="display:flex;justify-content:space-between"><div><div class="num" style="font-size:20px">${n(m.kg_ms / 1000, 1)} t</div><div class="lbl">MS entregada</div></div>
      <div style="text-align:right"><div class="num" style="font-size:20px">${n(m.kg_ms / m.cab_dias, 1)} kg</div><div class="lbl">MS por cab/día</div></div></div>
    <div class="pie"><a class="btn p" href="#iniciar-${m.corral_id}">Iniciar nueva medición</a><a class="btn s" href="#corrales">Listo</a></div>`, 'resumenes');
}

// ---------- Tropas ----------
async function tropas() {
  const D = await ref();
  const [res, an] = await Promise.all([q(sb.rpc('f_resultado', { p_desde: '2026-01-01', p_hasta: D, p_agrupar: 'tropa' })), q(sb.from('mv_animal_dia').select('tropa,corral_id').eq('fecha', D))]);
  const cs = await corrales(); const vend = await q(sb.from('ins_animal').select('origin').not('check_out_date', 'is', null));
  pintar(`${await topLista('t')}<div class="titulo-sec">${res.length} tropas<small>desde el ingreso</small></div>
    ${res.sort((a, b) => a.grupo.localeCompare(b.grupo)).map((t) => {
      const porC = {}; an.filter((x) => x.tropa === t.grupo).forEach((x) => (porC[x.corral_id] = (porC[x.corral_id] || 0) + 1));
      const cab = Object.values(porC).reduce((a, b) => a + b, 0); const v = vend.filter((x) => x.origin === t.grupo).length;
      return `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><div style="display:flex;align-items:center;gap:10px"><span class="dot" style="border-radius:5px;background:${ct(t.grupo)}"></span><h2 style="font-size:18px">${esc(t.grupo)}</h2></div>
        <span class="nota">${n(cab)} cab${v ? ` · ${n(v)} vendidos` : ''}</span></div>
        <div class="tres" style="margin:14px 0 0"><div style="box-shadow:none;background:#F3F7FC"><div class="num" style="font-size:22px">${n(t.adpv, 2)}</div><div class="lbl">kg/día</div></div>
          <div style="box-shadow:none;background:#F3F7FC"><div class="num" style="font-size:22px">${n(t.conversion, 1)}</div><div class="lbl">Conversión</div></div>
          <div style="box-shadow:none;background:#F3F7FC"><div class="num" style="font-size:22px">${n(t.kg_ms_cab_dia, 1)}</div><div class="lbl">kg MS/cab</div></div></div>
        <div class="tags">${Object.entries(porC).map(([cid, k]) => `<a class="tag" style="color:#1D5FC2;background:#E3EEFD;border:0" href="#corral-${cid}-comida">${esc(cs.find((c) => c.id == cid)?.nombre)} · ${n(k)}</a>`).join('')}</div>
        <div class="nota" style="margin-top:8px">${n(t.pct_dias_pesados_o_interpolados)} % de los días con peso pesado o entre pesadas</div></div>`;
    }).join('')}`, 'resumenes');
}

// ---------- Mixer ----------
async function mixer() {
  const D = await ref();
  const [dias, ins, ops, viajes] = await Promise.all([
    q(sb.from('v_mixer_dia').select('*').gte('fecha', addDias(D, -29)).order('fecha')),
    q(sb.from('v_mixer_insumo_30d').select('*').order('kg_real', { ascending: false })),
    q(sb.from('v_mixer_operador_30d').select('*').order('viajes', { ascending: false })),
    q(sb.from('mx_trips').select('trip_uuid,recipe,total_kg_real_load,total_kg_theoretical_load,score,created_at').eq('fecha', D).order('created_at')),
  ]);
  const u = dias[dias.length - 1] || {}; const nota = Number(u.nota || 0); const ang = Math.min(1, nota / 10) * 2 * Math.PI;
  const x2 = 60 + 52 * Math.sin(ang), y2 = 60 - 52 * Math.cos(ang);
  pintar(`${await topLista('m')}
    <div class="card" style="display:flex;align-items:center;gap:18px">
      <svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="Nota de carga ${n(nota, 1)} de 10"><circle cx="60" cy="60" r="52" fill="none" stroke="#EDF1F7" stroke-width="12"/>
        <path d="M60 8 A52 52 0 ${ang > Math.PI ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${nota >= 9 ? '#16A34A' : nota >= 7 ? '#F59E0B' : '#DC2626'}" stroke-width="12" stroke-linecap="round"/>
        <text x="60" y="68" text-anchor="middle" font-size="28" font-weight="800" fill="#1B2233">${n(nota, 1)}</text></svg>
      <div><h2>Nota de carga</h2><div class="nota">${dm(D)} · ${n(u.viajes)} viajes</div><div class="nota">${n(u.kg_cargados)} de ${n(u.kg_indicados)} kg</div></div></div>
    <div class="card"><h2>Desvío por insumo</h2><div class="nota">Últimos 30 días, cargado vs indicado</div>
      ${ins.map((i) => `<div class="fila-lista"><span style="flex:1"><b>${esc(i.insumo)}</b><div class="nota">${n(i.cargas)} cargas · ${n(i.kg_real - i.kg_indicado)} kg ${i.kg_real >= i.kg_indicado ? 'de más' : 'de menos'}</div></span>
        <b style="color:${Math.abs(i.desvio_pct) <= 2 ? 'var(--verde)' : 'var(--ambart)'}">${i.desvio_pct >= 0 ? '+' : '−'}${n(Math.abs(i.desvio_pct), 1)} %</b></div>`).join('')}</div>
    <div class="card"><h2>Operadores</h2>${ops.map((o) => `<div class="fila-lista"><b>${esc(o.operador)}</b><span class="der">${n(o.viajes)} viajes · nota <b>${n(o.nota, 1)}</b></span></div>`).join('')}</div>
    <div class="card"><h2>Viajes del ${dm(D)}</h2>${viajes.map((v) => `<div class="fila-lista"><span style="flex:1"><b>${esc(v.recipe)}</b><div class="nota">${new Date(v.created_at).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</div></span>
      <span class="der">${n(v.total_kg_real_load)} <span class="nota" style="display:inline">/ ${n(v.total_kg_theoretical_load)}</span> · <b>${n(v.score, 1)}</b></span></div>`).join('') || '<div class="vacio">Sin viajes.</div>'}</div>`, 'resumenes');
}

// ---------- Cambio de corral (carga) ----------
async function movimiento(desdeId = null) {
  const cs = (await corrales()).filter((c) => c.activo); const hoyLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  let tipo = 'cambio';
  const pinta = (msg = '', okmsg = '') => {
    const opts = (sel) => cs.map((c) => `<option value="${c.id}" ${sel == c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('');
    const prev = { d: document.getElementById('desde')?.value || desdeId, h: document.getElementById('hacia')?.value, f: document.getElementById('fecha')?.value, c: document.getElementById('car')?.value };
    pintar(`<div class="top"><div class="fila">${volver('#corrales', 'Cerrar')}<h1>Cambio de corral</h1></div>
        <div class="seg" role="group" aria-label="Tipo de movimiento" style="grid-template-columns:repeat(3,minmax(0,1fr))">
          ${['ingreso', 'cambio', 'egreso'].map((t) => `<button type="button" data-tipo="${t}" class="${t === tipo ? 'on' : ''}" aria-pressed="${t === tipo}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></div>
      <form id="fm">
      <div class="card">${tipo !== 'ingreso' ? `<label class="l" for="desde">Desde</label><select class="inp" id="desde">${opts(prev.d)}</select>` : ''}
        ${tipo !== 'egreso' ? `<label class="l" for="hacia" style="margin-top:12px">Hacia</label><select class="inp" id="hacia">${opts(prev.h || cs[1]?.id)}</select>` : ''}
        <label class="l" for="fecha" style="margin-top:12px">Fecha</label><input class="inp" id="fecha" type="date" value="${esc(prev.f || hoyLocal)}" required></div>
      <div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2>Caravanas</h2><b id="cuenta" style="font-size:22px;color:var(--azul)">0</b></div>
        <label class="l" for="car" style="margin-top:10px">Leé o tipeá, separadas por espacio o renglón</label>
        <textarea class="inp" id="car" placeholder="RP0533 RP0534 …">${esc(prev.c || '')}</textarea>
        <div style="display:grid;grid-template-columns:${tipo !== 'ingreso' ? '1fr 1fr' : '1fr'};gap:10px;margin-top:12px">
          ${tipo !== 'ingreso' ? '<button class="btn s" type="button" id="todo">Todo el corral</button>' : ''}
          <label class="btn s" for="xls" style="cursor:pointer">Subir Excel</label></div>
        <input id="xls" type="file" accept=".xlsx,.xls,.csv,.txt" style="position:absolute;width:1px;height:1px;opacity:0">
        <div class="nota" style="margin-top:8px">El Excel puede ser el mismo de la manga: se toma la columna "Caravana" (o la primera).</div></div>
      ${tipo === 'egreso' ? '<div class="msg info">Ventas, muertes y faenas entran solas desde Insights. Acá cargá solo la vuelta a pastura.</div>' : ''}
      ${msg ? `<div class="msg err">${esc(msg)}</div>` : ''}${okmsg ? `<div class="msg ok">${esc(okmsg)}</div>` : ''}
      <div class="pie"><button class="btn p" type="submit">Guardar ${tipo}</button></div></form>`, 'inicio');
    const car = document.getElementById('car'); const lista = () => car.value.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
    const cuenta = () => (document.getElementById('cuenta').textContent = lista().length); car.oninput = cuenta; cuenta();
    document.querySelectorAll('[data-tipo]').forEach((b) => (b.onclick = () => { tipo = b.dataset.tipo; pinta(); }));
    const todo = document.getElementById('todo');
    if (todo) todo.onclick = async () => {
      const f = document.getElementById('fecha').value; const d = document.getElementById('desde').value;
      const xs = await q(sb.from('mv_animal_dia').select('visual_tag').eq('corral_id', d).eq('fecha', f));
      car.value = xs.map((x) => x.visual_tag).sort().join(' '); cuenta();
    };
    document.getElementById('xls').onchange = async (ev) => {
      const f = ev.target.files[0]; if (!f) return;
      try {
        let filas;
        if (/\.(csv|txt)$/i.test(f.name)) filas = (await f.text()).split(/\r?\n/).map((l) => l.split(/[;,\t]/));
        else { const X = await import('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm'); const wb = X.read(await f.arrayBuffer()); filas = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false }); }
        const cab = (filas[0] || []).map((c) => String(c ?? '').toLowerCase()); let col = cab.findIndex((c) => c.includes('caravana'));
        const datos = col >= 0 ? filas.slice(1) : filas; if (col < 0) col = 0;
        const cars = datos.map((r) => String(r[col] ?? '').trim()).filter(Boolean);
        car.value = [...new Set([...lista(), ...cars])].join(' '); cuenta();
      } catch (e) { pinta('No se pudo leer el archivo: ' + e.message); }
    };
    document.getElementById('fm').onsubmit = async (ev) => {
      ev.preventDefault();
      const cars = lista(); if (!cars.length) return pinta('Cargá al menos una caravana.');
      const desde = Number(document.getElementById('desde')?.value) || null, hacia = Number(document.getElementById('hacia')?.value) || null;
      if (tipo === 'cambio' && desde === hacia) return pinta('El corral de origen y el de destino son el mismo.');
      try {
        const k = await q(sb.rpc('registrar_movimiento', { p_tipo: tipo, p_caravanas: cars, p_desde: desde, p_hasta: hacia, p_fecha: document.getElementById('fecha').value, p_motivo: tipo === 'egreso' ? 'vuelta a pastura' : null }));
        CORRALES = null; car.value = ''; pinta('', `Listo: ${k} animales registrados.`);
      } catch (e) { pinta(e.message); }
    };
  };
  pinta();
}

// ---------- Asignar un nombre nuevo de Mixer One ----------
async function asignar(nombre) {
  const cs = (await corrales()).filter((c) => c.activo); let sel = null;
  const info = (await q(sb.from('v_pendientes').select('*').eq('tipo', 'nombre').eq('clave', nombre)))[0];
  const pinta = (msg = '') => {
    pintar(`<div class="top"><div class="fila">${volver('#corrales')}<div><div class="sub">Nombre nuevo en Mixer One</div><h1>${esc(nombre)}</h1></div></div></div>
      ${info ? `<div class="msg info">${n(info.cab_mixer)} cabezas · con comida desde ${dm(info.desde)}</div>` : ''}
      <div class="titulo-sec">¿Qué es ${esc(nombre)}?</div>
      <div class="cont" role="radiogroup">
        ${cs.map((c) => `<button type="button" role="radio" aria-checked="${sel == c.id}" class="opc ${sel == c.id ? 'on' : ''}" data-c="${c.id}"><span class="radio"></span>
          <span><b>Es ${esc(c.nombre)} con otro nombre</b><div class="nota">Mismo corral físico, le cambiaron el nombre</div></span></button>`).join('')}
        <button type="button" role="radio" aria-checked="${sel === 'nuevo'}" class="opc ${sel === 'nuevo' ? 'on' : ''}" data-c="nuevo"><span class="radio"></span>
          <span><b>Es un corral nuevo</b><div class="nota">Se crea "${esc(nombre)}"</div></span></button>
        ${sel === 'nuevo' ? `<label class="l" for="uso" style="margin-top:12px">Uso</label><select class="inp" id="uso"><option value="engorde">Engorde</option><option value="recria">Recría</option><option value="suplementacion">Suplementación</option></select>` : ''}
      </div>
      ${msg ? `<div class="msg err">${esc(msg)}</div>` : ''}
      <div class="msg info">Si además entraron o salieron animales, cargalo después en Cambio de corral.</div>
      <div class="pie"><button class="btn p" id="ok" type="button" ${sel ? '' : 'disabled'}>Guardar</button></div>`);
    document.querySelectorAll('.opc').forEach((b) => (b.onclick = () => { sel = b.dataset.c === 'nuevo' ? 'nuevo' : Number(b.dataset.c); pinta(); }));
    document.getElementById('ok').onclick = async () => {
      try {
        await q(sb.rpc('asignar_nombre_mixer', { p_nombre: nombre, p_corral: sel === 'nuevo' ? null : sel, p_uso: document.getElementById('uso')?.value || 'engorde', p_renombrar: true }));
        CORRALES = null; location.hash = '#corrales';
      } catch (e) { pinta(e.message); }
    };
  };
  pinta();
}

// ---------- ruteo ----------
async function render() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return login();
  const h = location.hash.slice(1) || 'corrales';
  try {
    let m;
    if (['inicio', 'resumenes', 'corrales'].includes(h)) await listaCorrales();
    else if (h === 'tropas') await tropas();
    else if (h === 'mixer') await mixer();
    else if (h === 'mov') await movimiento();
    else if ((m = h.match(/^mov-(\d+)$/))) await movimiento(m[1]);
    else if ((m = h.match(/^nota-(\d+)$/))) await nota(m[1]);
    else if (h === 'historial') await historial('mov');
    else if (h === 'historial-conv') await historial('conv');
    else if ((m = h.match(/^asignar-(.+)$/))) await asignar(decodeURIComponent(m[1]));
    else if ((m = h.match(/^corral-(\d+)-(comida|animales|medicion)$/))) await ({ comida: corralComida, animales: corralAnimales, medicion: corralMedicion })[m[2]](m[1]);
    else if ((m = h.match(/^animal-(.+)$/))) await animal(m[1]);
    else if ((m = h.match(/^iniciar-(\d+)$/))) await elegirPesada({ id: m[1] });
    else if ((m = h.match(/^cerrar-(\d+)$/))) { const med = (await q(sb.from('medicion_corral').select('*').eq('id', m[1])))[0]; await elegirPesada({ id: med.corral_id, med }); }
    else if ((m = h.match(/^resultado-(\d+)$/))) await resultado(m[1]);
    else await listaCorrales();
  } catch (e) { error(e); }
}
window.addEventListener('hashchange', render);
render();
