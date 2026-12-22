/*
 * Mi Anime · statsdash.js
 * Panel principal de Estadísticas (diseño "Descubre tu universo anime en números").
 * Todo sale de tus datos: progreso, actividad diaria, géneros, estudios, formatos, estados…
 * Las estadísticas avanzadas de siempre siguen debajo, en "Más estadísticas".
 */
'use strict';
let dashYear = null;     // año elegido (por defecto, el actual)
let dashRange = 'year';  // year | 6m | 3m | 1m
let dashTop = 'views';   // views | rated | hours

const DASH_COLORS = ['#c0354f', '#d8708a', '#b89564', '#8a5cc4', '#5f4a9e', '#e0803f', '#4f9b72'];
const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const sdIcon = p => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const SD_ICONS = {
    seen: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>',
    eps: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>',
    fire: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    dl: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', pulse: '<path d="M3 12h4l2-6 4 12 2-6h6"/>', heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', flower: '<circle cx="12" cy="12" r="2"/><path d="M12 10c-2-4-1-7 0-7s2 3 0 7zM12 14c2 4 1 7 0 7s-2-3 0-7zM10 12c-4 2-7 1-7 0s3-2 7 0zM14 12c4-2 7-1 7 0s-3 2-7 0z"/>'
};
const nf = n => Math.round(n).toLocaleString(APP_LOCALE);

/** Episodios vistos por día: la actividad registrada o, si no hay, los terminados con su fecha de fin. */
function dashEvents(w) {
    const act = Object.entries(w.activity || {}).filter(([, n]) => Number(n) > 0);
    if (act.length) return act.map(([k, n]) => [k, Number(n)]);
    if (isDone(w) && w.endDate) return [[String(w.endDate).slice(0, 10), Number(w.progress) || Number(getTotal(w)) || 0]];
    return [];
}
const runMin = w => (Number(w.runtime) > 0 ? Number(w.runtime) : 24);
function dashWindow(now) {
    const cur = new Date(now).getFullYear(), y = dashYear || cur;
    const end = y === cur ? dayKey(now) : `${y}-12-31`;
    const back = { '6m': 182, '3m': 91, '1m': 30 }[dashRange];
    const start = back ? dayKey(addDays(new Date(end + 'T12:00:00'), -back)) : `${y}-01-01`;
    return [start, end, y];
}

function dashData(works, now) {
    const [from, to, year] = dashWindow(now);
    const inWin = k => k >= from && k <= to;
    const byDay = new Map(), month = Array(12).fill(0), monthH = Array(12).fill(0), wk = Array(7).fill(0);
    const seenInWin = new Set(); let epsWin = 0, minWin = 0, films = 0;
    works.forEach(w => {
        dashEvents(w).forEach(([k, n]) => {
            if (k.slice(0, 4) === String(year)) { const m = Number(k.slice(5, 7)) - 1; month[m] += n; monthH[m] += n * runMin(w) / 60; }
            if (!inWin(k)) return;
            byDay.set(k, (byDay.get(k) || 0) + n); epsWin += n; minWin += n * runMin(w); seenInWin.add(w.id);
            wk[(new Date(k + 'T12:00:00').getDay() + 6) % 7] += n;
        });
        if (w.animeFormat === 'Película' && isDone(w) && w.endDate && inWin(String(w.endDate).slice(0, 10))) films++;
    });
    const started = works.filter(w => (Number(w.progress) || 0) > 0 || isDone(w));
    const eps = Math.max(epsWin, started.reduce((a, w) => a + (Number(w.progress) || 0), 0));
    const hours = Math.max(minWin / 60, started.reduce((a, w) => a + estimateMinutes(w) / 60, 0));
    return { from, to, year, byDay, month, monthH, wk, epsWin, hoursWin: minWin / 60, seenWin: Math.min(seenInWin.size, started.length), films, started, eps, hours,
        filmsAll: works.filter(w => w.animeFormat === 'Película' && (isDone(w) || Number(w.progress) > 0)).length,
        daysAll: Math.max(byDay.size, activityByDay(works).size) };
}

function sdKpi(icon, label, value, sub, hot) {
    return `<div class="sd-kpi"><i>${sdIcon(SD_ICONS[icon])}</i><div><small>${label}</small><b>${value}</b>${sub ? `<em class="${hot ? 'hot' : ''}">${sub}</em>` : ''}</div></div>`;
}

function sdLine(d) {
    const W = 640, H = 190, L = 34, R = 40, T = 12, B = 24, iw = W - L - R, ih = H - T - B;
    const cum = a => a.reduce((r, v, i) => (r.push((r[i - 1] || 0) + v), r), []);
    const e = cum(d.month), h = cum(d.monthH), me = Math.max(1, e[11]), mh = Math.max(1, h[11]);
    const x = i => L + iw * i / 11;
    const path = (a, m) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${(T + ih - ih * v / m).toFixed(1)}`).join(' ');
    const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${T + ih * f}" y2="${T + ih * f}"/><text x="${L - 6}" y="${T + ih * f + 3}" text-anchor="end">${nf(me * (1 - f))}</text><text x="${W - R + 6}" y="${T + ih * f + 3}">${nf(mh * (1 - f))}h</text>`).join('');
    const labels = MONTHS_ES.map((m, i) => `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${m[0].toUpperCase() + m.slice(1)}</text>`).join('');
    return `<svg class="sd-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="Episodios y horas acumulados en ${d.year}"><g class="grid">${grid}</g><g class="grid">${labels}</g>
        <path d="${path(h, mh)} L${x(11)} ${T + ih} L${x(0)} ${T + ih}Z" class="area2"/><path d="${path(h, mh)}" class="l2"/><path d="${path(e, me)}" class="l1"/></svg>`;
}
function sdDonut(parts, center, sub) {
    const R = 52, C = 2 * Math.PI * R, tot = parts.reduce((a, p) => a + p.value, 0) || 1;
    let off = 0;
    const arcs = parts.filter(p => p.value > 0).map(p => { const len = C * p.value / tot; const s = `<circle cx="70" cy="70" r="${R}" stroke="${p.color}" stroke-dasharray="${Math.max(0, len - 2).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 70 70)"/>`; off += len; return s; }).join('');
    return `<div class="sd-donut"><svg viewBox="0 0 140 140" fill="none" stroke-width="16"><circle cx="70" cy="70" r="${R}" stroke="rgba(255,255,255,.06)"/>${arcs}</svg><div><b>${center}</b><small>${sub}</small></div></div>`;
}
function sdBars(items, fmt) {
    const max = Math.max(1, ...items.map(i => i.value));
    return `<ul class="sd-hbars">${items.map(i => `<li><span>${esc(i.label)}</span><i><u style="width:${Math.max(2, i.value / max * 100)}%"></u></i><b>${fmt ? fmt(i) : i.value}</b></li>`).join('')}</ul>`;
}
function countBy(list, fn) { const m = new Map(); list.forEach(w => fn(w).forEach(v => { if (v) m.set(v, (m.get(v) || 0) + 1); })); return [...m.entries()].sort((a, b) => b[1] - a[1]); }

function sdTop(d) {
    const list = d.started.slice();
    const key = { views: w => Number(w.progress) || 0, rated: w => Number(w.rating) || 0, hours: w => estimateMinutes(w) }[dashTop];
    list.sort((a, b) => key(b) - key(a) || (Number(b.rating) || 0) - (Number(a.rating) || 0));
    const rows = list.slice(0, 5).map((w, i) => `<button class="sd-top-row" data-open="${w.id}"><s>${i + 1}</s><span>${img(w.image, 'anime', w.title)}</span><div><b>${esc(w.title)}</b><small>${Number(w.progress) || 0} eps · ${fmtMinutes(Math.round(estimateMinutes(w)))}</small></div>${Number(w.rating) ? `<em>★ ${(w.rating * 2).toFixed(1)}</em>` : ''}</button>`).join('');
    return rows || '<p class="sd-empty">Empieza a ver algo para ver tu Top 5.</p>';
}

function renderStatsDash() {
    const host = $('statsDash'); if (!host) return;
    const works = appData.works, now = Date.now(), cur = new Date(now).getFullYear();
    if (!dashYear) dashYear = cur;
    const d = dashData(works, now), st = streaks(activityByDay(works), now);
    const years = [...new Set([cur, ...works.flatMap(w => [w.year, String(w.endDate || '').slice(0, 4), String(w.startDate || '').slice(0, 4)]).map(Number).filter(y => y > 1990 && y <= cur)])].sort((a, b) => b - a).slice(0, 12);
    if (!years.includes(dashYear)) years.unshift(dashYear);
    const ranges = [['year', 'Año'], ['6m', '6 meses'], ['3m', '3 meses'], ['1m', 'Mes']];
    const rangeWord = { year: 'este año', '6m': 'en 6 meses', '3m': 'en 3 meses', '1m': 'este mes' }[dashRange];

    // géneros, formatos, estados, estudios, países, años
    const gAll = countBy(d.started, w => splitList(w.genre)), gTot = gAll.reduce((a, g) => a + g[1], 0) || 1;
    const gTop = gAll.slice(0, 7), gRest = gAll.slice(7).reduce((a, g) => a + g[1], 0);
    const gParts = gTop.map((g, i) => ({ label: g[0], value: g[1], color: DASH_COLORS[i] })).concat(gRest ? [{ label: 'Otros', value: gRest, color: '#4b4650' }] : []);
    const fmts = countBy(d.started, w => [w.animeFormat === 'Serie' || !w.animeFormat ? 'Serie TV' : w.animeFormat]), fTot = fmts.reduce((a, f) => a + f[1], 0) || 1;
    const stat = { terminado: ['Completados', '#4f9b72'], viendo: ['Viendo', '#c0354f'], 'quiero ver': ['Por ver', '#e0803f'], 'para rever': ['En pausa', '#8a5cc4'], abandonado: ['Abandonados', '#6b6670'] };
    const sCount = Object.keys(stat).map(k => ({ label: stat[k][0], color: stat[k][1], value: works.filter(w => w.status === k).length }));
    const studios = countBy(works.filter(w => w.studio), w => splitList(w.studio)), top1 = studios[0];
    const studioWorks = top1 ? works.filter(w => splitList(w.studio).includes(top1[0])) : [];
    const stEps = studioWorks.reduce((a, w) => a + (Number(w.progress) || 0), 0), stH = studioWorks.reduce((a, w) => a + estimateMinutes(w) / 60, 0);
    const countries = countBy(works, w => splitList(w.country)), cTot = countries.reduce((a, c) => a + c[1], 0) || 1;
    const basedOn = countBy(works, w => [w.basedOn]).slice(0, 3);
    const yrs = works.map(w => Number(w.year)).filter(y => y > 1950);
    const yMax = yrs.length ? Math.max(...yrs) : cur, yearBars = Array.from({ length: 10 }, (_, i) => yMax - 9 + i).map(y => ({ y, n: yrs.filter(v => v === y).length })), yTop = Math.max(1, ...yearBars.map(b => b.n));
    const avgH = d.started.length ? d.hours / d.started.length : 0;
    const wkMax = Math.max(1, ...d.wk), bestDay = d.wk.indexOf(Math.max(...d.wk));
    const activeDays = d.byDay.size, perDay = activeDays ? d.epsWin / activeDays : 0;
    const marathon = perDay >= 5 ? 'Intenso' : perDay >= 2.5 ? 'Moderado' : perDay > 0 ? 'Tranquilo' : '–';
    const rated = works.filter(w => Number(w.rating) > 0), modeRate = rated.length ? [...countBy(rated, w => [String(w.rating)])][0] : null;
    const span = Math.max(1, Math.round((new Date(d.to) - new Date(d.from)) / 86400000) + 1);
    const bw = works.find(w => w.banner) || works.find(w => w.image);
    const artSrc = bw ? imageSrc(bw.banner || bw.image) : 'assets/hero-moon.jpg';

    host.innerHTML = `
      <div class="sd-head">
        <div><h2>Estadísticas <span>❀</span></h2><p>Descubre tu universo anime en números.</p></div>
        <div class="sd-controls">
          <label class="sd-year"><select data-dash-year aria-label="Año">${years.map(y => `<option value="${y}" ${y === d.year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
          <div class="sd-seg" role="group" aria-label="Periodo">${ranges.map(([k, l]) => `<button data-act="dash-range" data-id="${k}" class="${dashRange === k ? 'is-on' : ''}">${l}</button>`).join('')}</div>
          <button class="sd-ghost" data-act="wrapped">🎁 Tu año</button>
          <button class="sd-ghost" data-act="stats-export">${sdIcon(SD_ICONS.dl).replace('22', '16').replace('22', '16')} Exportar datos</button>
        </div>
      </div>
      <div class="sd-grid">
        <div class="sd-left">
          <div class="sd-kpis">
            ${sdKpi('seen', 'Animes vistos', nf(d.started.length), `↑ ${d.seenWin} ${rangeWord}`)}
            ${sdKpi('eps', 'Episodios vistos', nf(d.eps), `↑ ${nf(d.epsWin)} ${rangeWord}`)}
            ${sdKpi('film', 'Películas vistas', nf(d.filmsAll), `↑ ${d.films} ${rangeWord}`)}
            ${sdKpi('clock', 'Horas invertidas', nf(d.hours) + 'h', `↑ ${nf(d.hoursWin)}h ${rangeWord}`)}
            ${sdKpi('cal', 'Días de visionado', nf(d.daysAll), `↑ ${activeDays} ${rangeWord}`)}
            ${sdKpi('fire', 'Racha actual', `${st.current} <small>${st.current === 1 ? 'día' : 'días'}</small>`, st.current ? '¡Sigue así!' : 'Empieza hoy', true)}
          </div>
          <div class="sd-row r1">
            <section class="sd-card"><header><h3>Evolución de tu año</h3><span class="sd-legend"><i class="a"></i>Episodios <i class="b"></i>Horas</span></header>${d.month.some(Boolean) ? sdLine(d) : '<p class="sd-empty">Cuando avances episodios, tu evolución aparecerá aquí.</p>'}</section>
            <section class="sd-card"><header><h3>Géneros más vistos</h3></header>${gAll.length ? `<div class="sd-genres">${sdDonut(gParts, '100%', 'Distribución')}<ul>${gParts.map(g => `<li><i style="background:${g.color}"></i><span>${esc(g.label)}</span><b>${(g.value / gTot * 100).toFixed(1)}%</b></li>`).join('')}</ul></div>` : '<p class="sd-empty">Añade géneros a tus animes.</p>'}</section>
          </div>
          <div class="sd-row r2">
            <section class="sd-card"><header><h3>Actividad por día de la semana</h3></header>${d.wk.some(Boolean) ? `<div class="sd-cols">${d.wk.map((v, i) => `<div><u style="height:${Math.max(4, v / wkMax * 100)}%" title="${v} episodios"></u><small>${DAY_NAMES[i]}</small></div>`).join('')}</div>` : '<p class="sd-empty">Sin actividad en este periodo.</p>'}</section>
            <section class="sd-card"><header><h3>Duración promedio por anime</h3></header><div class="sd-gauge"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" class="bg"/><circle cx="60" cy="60" r="46" class="fg" stroke-dasharray="${(289 * Math.min(1, avgH / 40)).toFixed(1)} 289" transform="rotate(-90 60 60)"/></svg><div><b>${avgH.toFixed(1)}</b><small>horas<br>por anime</small></div></div><p class="sd-cap">Promedio general</p></section>
            <section class="sd-card"><header><h3>Formatos más vistos</h3></header>${fmts.length ? sdBars(fmts.slice(0, 4).map(f => ({ label: f[0], value: f[1], pct: f[1] / fTot * 100 })), i => i.pct.toFixed(1) + '%') : '<p class="sd-empty">Sin datos todavía.</p>'}</section>
          </div>
          <div class="sd-row r3">
            <section class="sd-card"><header><h3>Estados de tu biblioteca</h3></header><div class="sd-genres">${sdDonut(sCount, nf(works.length), 'Total')}<ul>${sCount.map(s => `<li><i style="background:${s.color}"></i><span>${s.label}</span><b>${s.value} <small>(${Math.round(s.value / Math.max(1, works.length) * 100)}%)</small></b></li>`).join('')}</ul></div></section>
            <section class="sd-card"><header><h3>Studio más visto</h3></header>${top1 ? `<div class="sd-studio"><b>${esc(top1[0])}</b><small>${top1[1]} ${top1[1] === 1 ? 'anime' : 'animes'} · ${nf(stEps)} episodios · ${nf(stH)}h</small><div>${studioWorks.slice(0, 5).map(w => `<button data-open="${w.id}" title="${esc(w.title)}">${img(w.image, 'anime', w.title)}</button>`).join('')}</div></div>` : '<p class="sd-empty">Añade el estudio a tus animes.</p>'}</section>
            <section class="sd-card"><header><h3>Origen de los animes</h3></header>${countries.length ? sdBars(countries.slice(0, 4).map(c => ({ label: c[0], value: c[1], pct: c[1] / cTot * 100 })), i => i.pct.toFixed(1) + '%') + (basedOn.length ? `<p class="sd-cap">Basados en: ${basedOn.map(b => `${esc(b[0])} (${b[1]})`).join(' · ')}</p>` : '') : '<p class="sd-empty">Añade el país a tus animes.</p>'}</section>
          </div>
          <div class="sd-row r4">
            <section class="sd-card sd-mini"><h3>Mejor día de la semana</h3><div><i>${sdIcon(SD_ICONS.clock)}</i><div><b>${d.wk.some(Boolean) ? ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][bestDay] : '–'}</b><small>Es el día en que más episodios ves</small></div></div></section>
            <section class="sd-card sd-mini"><h3>Nota que más repites</h3><div><i>${sdIcon(SD_ICONS.heart)}</i><div><b>${modeRate ? '★ ' + ratingText(Number(modeRate[0])) : '–'}</b><small>${modeRate ? `${modeRate[1]} de tus ${rated.length} animes valorados` : 'Valora para verlo aquí'}</small></div></div></section>
            <section class="sd-card sd-mini"><h3>Tipo de maratón</h3><div><i>${sdIcon(SD_ICONS.bolt)}</i><div><b>${marathon}</b><small>Promedio de ${perDay ? perDay.toFixed(1) : 0} episodios por día activo</small></div></div></section>
            <section class="sd-card sd-mini"><h3>Dato curioso</h3><div><i>${sdIcon(SD_ICONS.flower)}</i><div><small class="sd-fact">${activeDays ? `Has visto anime durante <b>${activeDays}</b> días ${rangeWord}. Eso es el <b>${Math.round(activeDays / span * 100)}%</b> del periodo.` : 'Aún no hay días de visionado en este periodo.'}</small></div></div></section>
          </div>
        </div>
        <div class="sd-right">
          <section class="sd-hero" style="--art:url('${esc(artSrc)}')"><h3>Tu universo en resumen</h3><blockquote><span>“</span>No es solo ver anime, es vivir mil historias.<span>”</span></blockquote></section>
          <section class="sd-card"><header><h3>Top 5 animes</h3><button class="sd-link" data-act="dash-all">Ver todos ›</button></header>
            <div class="sd-tabs" role="group" aria-label="Orden del top">${[['views', 'Más vistos'], ['rated', 'Mejor valorados'], ['hours', 'Más horas']].map(([k, l]) => `<button data-act="dash-top" data-id="${k}" class="${dashTop === k ? 'is-on' : ''}">${l}</button>`).join('')}</div>${sdTop(d)}</section>
          <section class="sd-card"><header><h3>Distribución por año de estreno</h3></header>${yrs.length ? `<div class="sd-cols sm">${yearBars.map(b => `<div><u style="height:${Math.max(3, b.n / yTop * 100)}%" title="${b.n} animes"></u><small>${String(b.y).slice(2)}</small></div>`).join('')}</div>` : '<p class="sd-empty">Añade el año a tus animes.</p>'}</section>
          <section class="sd-promo"><p>Cada historia cuenta.<br>Cada número también.</p></section>
        </div>
      </div>`;
}

FEATURE_ACTIONS['dash-range'] = id => { dashRange = id; renderStatsDash(); };
FEATURE_ACTIONS['dash-top'] = id => { dashTop = id; renderStatsDash(); };
FEATURE_ACTIONS['dash-all'] = () => navigateTo('books');
FEATURE_ACTIONS['stats-export'] = () => {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['Título', 'Estado', 'Episodios vistos', 'Episodios totales', 'Nota', 'Año', 'Estudio', 'Géneros', 'Horas'];
    const rows = appData.works.map(w => [w.title, w.status, Number(w.progress) || 0, getTotal(w) || '', w.rating || '', w.year || '', w.studio || '', w.genre || '', (estimateMinutes(w) / 60).toFixed(1)].map(q).join(','));
    downloadBlob(new Blob(['\ufeff' + [head.map(q).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' }), 'mi-anime-estadisticas.csv');
    showToast('📥 Estadísticas exportadas', 'success');
};
document.addEventListener('change', e => {
    const s = e.target.closest && e.target.closest('[data-dash-year]');
    if (s) { dashYear = Number(s.value); renderStatsDash(); }
});
