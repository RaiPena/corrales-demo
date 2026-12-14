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

function nav(activo) {
  const i = (p) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
  return `<nav class="nav" aria-label="Secciones">
    <a href="#inicio" class="${activo === 'inicio' ? 'on' : ''}">${i('M4 10l8-6 8 6v10h-5v-6H9v6H4z')}Inicio</a>
    <a href="#resumenes" class="${activo === 'resumenes' ? 'on' : ''}">${i('M4 20h16M7 16v-5M12 16V6M17 16v-8')}Resúmenes</a>
    <span class="off" aria-disabled="true" style="display:flex;flex-direction:column;align-items:center;gap:4px;font-size:12px;color:#5B6576">${i('M12 3v3M8 21l4-15 4 15M9 13h6M10 9h4')}Manga</span>
    <button type="button" id="salir">${i('M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10')}Salir</button>
  </nav>`;
}
function pintar(html, activo) {
  app.innerHTML = html + nav(activo);
  const s = document.getElementById('salir');
  if (s) s.onclick = async () => { await sb.auth.signOut(); location.hash = ''; render(); };
  window.scrollTo(0, 0);
}
function error(e) {
  console.error(e);
  app.innerHTML = `<div class="top"><div class="fila">${volver('#inicio')}<h1>No se pudo cargar</h1></div></div>
    <div class="msg err">${esc(e.message || e)}</div>` + nav('');
}

// ---------- login ----------
function login(msg = '') {
  app.innerHTML = `<form class="login" id="f">
    <h1>Corrales</h1><p>Insights + Mixer One · SF - Prueba Rai</p>
    <div class="campo"><label class="l" for="em">Mail</label><input class="inp" id="em" type="email" autocomplete="username" required></div>
    <div class="campo"><label class="l" for="pw">Contraseña</label><input class="inp" id="pw" type="password" autocomplete="current-password" required></div>
    ${msg ? `<div class="msg err" style="margin:0 0 14px">${esc(msg)}</div>` : ''}
    <button class="btn p" type="submit">Entrar</button>
  </form>`;
  document.getElementById('f').onsubmit = async (ev) => {
    ev.preventDefault();
    const { error: e } = await sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value });
    if (e) login('Mail o contraseña incorrectos.'); else { location.hash = '#inicio'; render(); }
  };
}

// ---------- Inicio ----------
async function inicio() {
  const [ctrl, sync] = await Promise.all([q(sb.from('v_control_cabezas').select('*').order('corral')), q(sb.from('v_estado_sync').select('*'))]);
  const tmx = ctrl.reduce((a, r) => a + (r.cab_mixer || 0), 0), tin = ctrl.reduce((a, r) => a + (r.cab_insight || 0), 0);
  const ok = ctrl.every((r) => r.diferencia === 0);
  const horas = (t) => (t ? (Date.now() - new Date(t)) / 36e5 : 999);
  const malSync = sync.filter((s) => !s.ultima_salio_bien || horas(s.ultima_ok) > 36);
  pintar(`<div class="top"><div class="fila"><div style="flex:1"><h1>SF - Prueba Rai</h1><div class="sub">Insights · Corrales</div></div></div></div>
    <a class="card" href="#corrales" style="display:block;border:2px solid ${ok ? 'var(--verdeb)' : 'var(--rojob)'}">
      <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:15px">Cabezas en corrales</h2>
      <span class="chip ${ok ? 'c-normal' : 'c-revisar'}">${ok ? 'COINCIDE' : 'NO COINCIDE'}</span></div>
      <div class="dos"><div class="caja"><div class="lbl">Mixer One</div><div class="num">${n(tmx)}</div></div><div class="caja"><div class="lbl">Insights</div><div class="num">${n(tin)}</div></div></div>
      ${ctrl.map((r) => `<div class="fila-lista" style="font-size:14px"><b>${esc(r.corral)}</b><span class="der"><span style="color:var(--sub)">${n(r.cab_mixer)} · ${n(r.cab_insight)}</span>
        <b style="margin-left:8px;color:${r.diferencia === 0 ? 'var(--verde)' : 'var(--rojo)'}">${r.diferencia === 0 ? '✓' : (r.diferencia > 0 ? '+' : '−') + n(Math.abs(r.diferencia))}</b></span></div>`).join('')}
      <div class="nota" style="margin-top:6px">Mixer One · Insights — al ${dm(ctrl[0]?.al)}</div>
    </a>
    <div class="card" style="display:flex;align-items:center;gap:12px">
      <div class="dot" style="width:16px;height:16px;border-radius:8px;background:${malSync.length ? '#DC2626' : '#16A34A'}"></div>
      <div><b>${malSync.length ? 'Revisar sincronización' : 'Todo sincronizado'}</b>
      <div class="nota">${sync.map((s) => `${esc(s.fuente)}: ${s.ultima_salio_bien ? 'ok' : 'con error'} · ${s.ultima_ok ? new Date(s.ultima_ok).toLocaleDateString('es-AR') : 'nunca'}`).join(' · ')}</div></div>
    </div>
    <div class="titulo-sec">Nuevo Evento</div>
    <div class="cont"><a class="card" href="#mov" style="margin:0;display:flex;align-items:center;gap:14px">
      <div style="width:56px;height:56px;border-radius:16px;background:#D3E4FB;display:flex;align-items:center;justify-content:center"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#1565C0" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20V9l9-5 9 5v11M3 14h18M8 20v-6M16 20v-6"/></svg></div>
      <div><b>Cambio de corral</b><div class="nota">Ingreso, cambio o egreso, por caravana</div></div></a></div>
    <div class="msg info">Muerte, parto, tratamiento y el resto de los eventos se cargan en la app de Insights.</div>`, 'inicio');
}

// ---------- Resúmenes ----------
async function resumenes() {
  const ctrl = await q(sb.from('v_control_cabezas').select('cab_insight'));
  const tot = ctrl.reduce((a, r) => a + (r.cab_insight || 0), 0);
  const tarjeta = (href, bg, fg, path, t, s, extra = '') => `<${href ? `a href="${href}"` : 'div aria-disabled="true"'} class="card" style="margin:0;display:flex;flex-direction:column;gap:10px;min-height:140px;${href ? '' : 'opacity:.55'}">
    <div style="width:52px;height:52px;border-radius:14px;background:${bg};display:flex;align-items:center;justify-content:center"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="${fg}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg></div>
    <div style="flex:1"><b>${t}</b><div class="nota">${s}</div></div>${extra}</${href ? 'a' : 'div'}>`;
  pintar(`<div class="top"><h1 style="font-size:26px;font-weight:800">Resúmenes</h1><div class="sub">SF - Prueba Rai</div></div>
    <div class="titulo-sec" style="font-size:13px;color:var(--sub);letter-spacing:.04em">ANIMALES</div>
    <div class="cont" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
      ${tarjeta('', '#E3EEFD', '#1E88F5', 'M11 5c-4 0-6 3-6 7s2 7 6 7zM13 5c4 0 6 3 6 7s-2 7-6 7z', 'Animales', 'En la app de Insights').replace('class="card" style="margin:0;', 'class="card" style="grid-column:span 2;margin:0;')}
      ${tarjeta('#corrales', '#D3E4FB', '#1565C0', 'M3 20V9l9-5 9 5v11M3 14h18M8 20v-6M16 20v-6', 'Corrales', `${n(tot)} cab · comida, ganancia, tropas y mixer`, '<div style="font-size:13px;font-weight:600;color:#1E7FE0">Ver resumen ›</div>')}
      ${tarjeta('', '#CDEFEA', '#12806F', 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z', 'Lotes', 'En la app de Insights')}
    </div>`, 'resumenes');
}

// ---------- barra Corrales · Tropas · Mixer ----------
const barra = (on) => `<div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">
  <a href="#corrales" class="${on === 'c' ? 'on' : ''}">Corrales</a><a href="#tropas" class="${on === 't' ? 'on' : ''}">Tropas</a><a href="#mixer" class="${on === 'm' ? 'on' : ''}">Mixer</a></div>`;
const topLista = async (on) => `<div class="top"><div class="fila">${volver('#resumenes', 'Volver a Resúmenes')}<div><h1>Corrales</h1><div class="sub">Mixer One + Insights · al ${dm(await ref())}</div></div></div>${barra(on)}</div>`;

// ---------- Corrales ----------
async function listaCorrales() {
  const D = await ref();
  const [sem, dia, res, med] = await Promise.all([
    q(sb.from('v_corral_semaforo').select('*')),
    q(sb.from('v_corral_dia').select('corral_id,corral,uso,cab_insight,kg_ms_cab,receta').eq('fecha', D)),
    q(sb.rpc('f_resultado', { p_desde: addDias(D, -30), p_hasta: D, p_agrupar: 'corral' })),
    q(sb.from('medicion_corral').select('id,corral_id,inicio').eq('estado', 'activa')),
  ]);
  const filas = dia.filter((d) => d.cab_insight > 0).sort((a, b) => a.corral.localeCompare(b.corral));
  const html = filas.map((d) => {
    const s = sem.find((x) => x.corral_id === d.corral_id) || {}; const r = res.find((x) => x.grupo === d.corral) || {};
    const m = med.find((x) => x.corral_id === d.corral_id); const e = s.estado || 'NORMAL';
    const dias = m ? difDias(m.inicio, D) : 0;
    return `<div class="corral e-${e}"><a class="in" href="#corral-${d.corral_id}-comida">
      <div class="cab"><div class="nom"><span class="dot" style="background:${colorEstado[e]}"></span>${esc(d.corral)}</div>${estadoChip(e)}</div>
      <div class="nota" style="margin-top:6px">${esc((d.receta || '').split(',')[0] || usoTxt[d.uso] || '')} · ${n(d.cab_insight)} cab</div>
      <div class="dos"><div class="caja" style="background:rgba(255,255,255,.75)"><span class="num">${n(d.kg_ms_cab, 1)}</span> <span class="lbl">kg MS/cab</span></div>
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
  pintar(`${await topLista('c')}<div class="titulo-sec">${n(filas.reduce((a, d) => a + d.cab_insight, 0))} cab · ${filas.length} con animales<small>ganancia últimos 30 días</small></div>${html}
    ${htmlVacios ? `<div class="titulo-sec">Vacíos</div>${htmlVacios}` : ''}`, 'resumenes');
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
    ...trab.filter((t) => t.fecha > med.inicio && t.pesados > 0).map((t) => ({ f: t.fecha, cls: 'parcial', t: `Pesada · ${n(t.pesados)} de ${n(t.en_corral)}`, d: 'Parcial: no corta la medición' })),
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
  const trab = (await q(sb.rpc('f_trabajos_corral', { p_corral: corral }))).filter((t) => t.en_corral > 0 && t.pesados > 0 && (!med || t.fecha > med.inicio));
  const cierre = !!med; let sel = trab[0]?.trabajo_id || null;
  const pinta = async (msg = '') => {
    const t = trab.find((x) => x.trabajo_id === sel);
    const falt = t ? await q(sb.rpc('f_medicion_faltantes', { p_corral: corral, p_fecha: t.fecha, p_trabajo: t.trabajo_id })) : [];
    pintar(`<div class="top"><div class="fila">${volver(`#corral-${id}-medicion`)}<div><div class="sub">${cierre ? 'Cerrar' : 'Iniciar'} medición</div><h1>${esc(c?.nombre)}</h1></div></div></div>
      <div class="titulo-sec">¿Con qué pesada ${cierre ? 'cierra' : 'arranca'}?</div>
      <div class="cont" role="radiogroup">${trab.map((x) => `<button type="button" role="radio" aria-checked="${x.trabajo_id === sel}" class="opc ${x.trabajo_id === sel ? 'on' : ''}" data-t="${esc(x.trabajo_id)}">
        <span class="radio"></span><span style="flex:1"><b>${esc(x.trabajo)}</b><div class="nota">${dm(x.fecha)}${cierre ? ` · día ${difDias(med.inicio, x.fecha)}` : ''}</div></span>
        <b style="color:${x.pesados >= x.en_corral ? 'var(--verde)' : 'var(--ambart)'}">${n(x.pesados)}/${n(x.en_corral)}</b></button>`).join('') || '<div class="msg info" style="margin:0">No hay pesadas de este corral' + (cierre ? ' después del inicio' : '') + '. Pesalo en la manga y volvé.</div>'}</div>
      ${t && falt.length ? `<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2>Faltan ${n(falt.length)}</h2><span class="nota">de ${n(t.en_corral)}</span></div>
        <div class="nota">Cargá su peso de ese día o pesalos en la manga.</div>
        ${falt.slice(0, 30).map((f) => `<div class="fila-lista"><span style="flex:1"><b>${esc(f.visual_tag)}</b><div class="nota">${esc(f.tropa)} · est. ${n(f.peso_estimado)} kg</div></span>
          <label class="l" for="p-${esc(f.animal_id)}" style="position:absolute;width:1px;height:1px;overflow:hidden">Peso de ${esc(f.visual_tag)}</label>
          <input class="inp" style="width:92px;height:46px;text-align:right" id="p-${esc(f.animal_id)}" data-a="${esc(f.animal_id)}" inputmode="numeric" placeholder="kg"></div>`).join('')}
        ${falt.length > 30 ? `<div class="nota">y ${n(falt.length - 30)} más</div>` : ''}
        <button class="btn s" id="guardarPesos" type="button" style="margin-top:12px">Guardar pesos</button></div>` : ''}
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
  const c = (await corrales()).find((x) => x.id === m.corral_id); const est = m.estimado_inicio || m.estimado_cierre;
  const fila = (k, v, s = '') => `<div class="fila-lista" style="${s}"><span>${k}</span><b class="der">${v}</b></div>`;
  pintar(`<div class="top alto" style="text-align:center"><div class="sub">${esc(c?.nombre)} · medición cerrada</div><div style="font-weight:600;margin-top:4px">${dm(m.inicio)} → ${dm(m.cierre)} · ${n(m.dias)} días</div>
      <span class="chip ${est ? 'c-irregular' : 'c-normal'}" style="display:inline-block;margin-top:10px">${est ? 'ESTIMADO' : 'PESADO'} · ${n(m.pct_kg_pesados)} % de kg pesados</span></div>
    <div class="card" style="margin-top:-62px;text-align:center;box-shadow:0 8px 24px rgba(30,60,110,.10)"><div class="lbl" style="font-size:14px">Conversión</div>
      <div style="font-size:56px;font-weight:800;line-height:1.1">${n(m.conversion, 1)}</div><div class="nota">kg de MS por kg ganado</div>
      <div class="dos"><div class="caja"><div class="num">${n(m.adpv, 2)}</div><div class="lbl">kg/día</div></div><div class="caja"><div class="num">${n(m.kg_producidos)}</div><div class="lbl">kg producidos</div></div></div></div>
    <div class="card"><h2>Balance</h2>${fila('Al cierre', n(m.kg_cierre) + ' kg')}${fila('+ Salieron', n(m.kg_salidas) + ' kg')}${fila('− Al inicio', n(m.kg_inicio) + ' kg')}${fila('− Entraron', n(m.kg_entradas) + ' kg')}${fila('<b>= Producidos</b>', n(m.kg_producidos) + ' kg', 'color:var(--verde)')}</div>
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
async function movimiento() {
  const cs = (await corrales()).filter((c) => c.activo); const hoyLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  let tipo = 'cambio';
  const pinta = (msg = '', okmsg = '') => {
    const opts = (sel) => cs.map((c) => `<option value="${c.id}" ${sel == c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('');
    const prev = { d: document.getElementById('desde')?.value, h: document.getElementById('hacia')?.value, f: document.getElementById('fecha')?.value, c: document.getElementById('car')?.value };
    pintar(`<div class="top"><div class="fila">${volver('#inicio', 'Cerrar')}<h1>Cambio de corral</h1></div>
        <div class="seg" role="group" aria-label="Tipo de movimiento" style="grid-template-columns:repeat(3,minmax(0,1fr))">
          ${['ingreso', 'cambio', 'egreso'].map((t) => `<button type="button" data-tipo="${t}" class="${t === tipo ? 'on' : ''}" aria-pressed="${t === tipo}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></div>
      <form id="fm">
      <div class="card">${tipo !== 'ingreso' ? `<label class="l" for="desde">Desde</label><select class="inp" id="desde">${opts(prev.d)}</select>` : ''}
        ${tipo !== 'egreso' ? `<label class="l" for="hacia" style="margin-top:12px">Hacia</label><select class="inp" id="hacia">${opts(prev.h || cs[1]?.id)}</select>` : ''}
        <label class="l" for="fecha" style="margin-top:12px">Fecha</label><input class="inp" id="fecha" type="date" value="${esc(prev.f || hoyLocal)}" required></div>
      <div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2>Caravanas</h2><b id="cuenta" style="font-size:22px;color:var(--azul)">0</b></div>
        <label class="l" for="car" style="margin-top:10px">Leé o tipeá, separadas por espacio o renglón</label>
        <textarea class="inp" id="car" placeholder="RP0533 RP0534 …">${esc(prev.c || '')}</textarea>
        ${tipo !== 'ingreso' ? '<button class="btn s" type="button" id="todo" style="margin-top:12px">Todo el corral</button>' : ''}</div>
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

// ---------- ruteo ----------
async function render() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return login();
  const h = location.hash.slice(1) || 'inicio';
  try {
    let m;
    if (h === 'inicio') await inicio();
    else if (h === 'resumenes') await resumenes();
    else if (h === 'corrales') await listaCorrales();
    else if (h === 'tropas') await tropas();
    else if (h === 'mixer') await mixer();
    else if (h === 'mov') await movimiento();
    else if ((m = h.match(/^corral-(\d+)-(comida|animales|medicion)$/))) await ({ comida: corralComida, animales: corralAnimales, medicion: corralMedicion })[m[2]](m[1]);
    else if ((m = h.match(/^animal-(.+)$/))) await animal(m[1]);
    else if ((m = h.match(/^iniciar-(\d+)$/))) await elegirPesada({ id: m[1] });
    else if ((m = h.match(/^cerrar-(\d+)$/))) { const med = (await q(sb.from('medicion_corral').select('*').eq('id', m[1])))[0]; await elegirPesada({ id: med.corral_id, med }); }
    else if ((m = h.match(/^resultado-(\d+)$/))) await resultado(m[1]);
    else await inicio();
  } catch (e) { error(e); }
}
window.addEventListener('hashchange', render);
render();
