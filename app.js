(() => {
  const D = window.DASHBOARD_DATA;
  const STUDENTS = Object.values(D.students).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const GRUPOS = D.grupos_disponibles;
  const MOMENTOS = D.momentos_disponibles;

  const COLORS = {
    primary: '#234E52',
    primaryDeep: '#16363A',
    accent: '#5B4B8A',
    accentTint: '#B8A9DE',
    high: '#C6493F',
    med: '#C98A26',
    low: '#2F8C63',
    ink: '#1E2A2E',
    inkSoft: '#5C6A6E',
    grid: '#E3E1D9'
  };

  const MOMENTO_LABEL = (m) => {
    const map = { INICIAL: 'Prueba Inicial', SEGUNDA: 'Segunda Prueba', FINAL: 'Prueba Final' };
    return map[m] || (m.charAt(0) + m.slice(1).toLowerCase());
  };

  const ALERT_KEY = (color) => {
    if (!color) return 'verde';
    const c = color.toLowerCase();
    if (c.startsWith('roj')) return 'rojo';
    if (c.startsWith('amar')) return 'amarillo';
    return 'verde';
  };

  const ALERT_LABEL = {
    rojo: 'Riesgo alto',
    amarillo: 'Riesgo medio',
    verde: 'Riesgo bajo'
  };

  const COMP_SHORT = (row) => {
    const subj = row.PRUEBA === 'LENGUAJE' ? 'Lenguaje' : 'Matemáticas';
    return `${row.COMPETENCIA} (${subj})`;
  };

  function semaforoHTML(colorWord) {
    const key = ALERT_KEY(colorWord);
    return `<span class="semaforo semaforo--${key}"><span class="semaforo__dot"></span>${ALERT_LABEL[key]}</span>`;
  }

  function fillSelect(select, options, placeholder) {
    select.innerHTML = '';
    if (placeholder) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = placeholder;
      select.appendChild(opt);
    }
    options.forEach(({ value, label }) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = label;
      select.appendChild(opt);
    });
  }

  function studentsInGrupo(grupo) {
    if (!grupo) return STUDENTS;
    return STUDENTS.filter(s => String(s.grupo) === String(grupo));
  }

  // ============================================================
  // TABS
  // ============================================================
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => { t.classList.remove('is-active'); t.setAttribute('aria-selected', 'false'); });
      document.querySelectorAll('.view').forEach(v => v.classList.remove('is-active'));
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      document.getElementById('view-' + tab.dataset.view).classList.add('is-active');
    });
  });

  // ============================================================
  // ASISTENCIA
  // ============================================================
  const asisDoc = document.getElementById('asis-doc');
  const asisGrupo = document.getElementById('asis-grupo');
  let chartAsisArea, chartAsisGenero;

  function initAsistenciaFilters() {
    fillSelect(asisGrupo, [{ value: '', label: 'Todos' }, ...GRUPOS.map(g => ({ value: g, label: 'Grupo ' + g }))]);
    refreshAsisDocOptions();
    asisGrupo.addEventListener('change', () => { refreshAsisDocOptions(); renderAsistencia(); });
    asisDoc.addEventListener('change', renderAsistencia);
  }

  function refreshAsisDocOptions() {
    const list = studentsInGrupo(asisGrupo.value);
    fillSelect(asisDoc, list.map(s => ({ value: s.doc, label: `${s.nombre} (${s.doc})` })));
  }

  function renderAsistencia() {
    const doc = asisDoc.value;
    const grupo = asisGrupo.value;
    const student = D.students[doc];
    const asis = D.asistencia[doc];

    document.getElementById('asis-nombre').textContent = student ? student.nombre : '—';
    document.getElementById('asis-pct').textContent = asis ? asis.pct_global + '%' : '—';
    document.getElementById('asis-riesgo').innerHTML = asis ? semaforoHTML(asis.alerta) : '';

    // Chart 1: % asistencia por área (líneas) — estudiante seleccionado
    const ctx1 = document.getElementById('chart-asis-area').getContext('2d');
    const areaData = asis ? [asis.pct_mat, asis.pct_len, asis.pct_soc] : [0, 0, 0];
    if (chartAsisArea) chartAsisArea.destroy();
    chartAsisArea = new Chart(ctx1, {
      type: 'line',
      data: {
        labels: ['Matemáticas', 'Lenguaje', 'Socioemocional'],
        datasets: [{
          label: '% Asistencia',
          data: areaData,
          borderColor: COLORS.primary,
          backgroundColor: COLORS.primary,
          tension: 0.3,
          pointRadius: 5,
          pointBackgroundColor: COLORS.primary
        }]
      },
      options: baseLineOptions()
    });

    // Chart 2: género comparativo — filtrado por grupo (no por doc)
    const pool = studentsInGrupo(grupo).map(s => D.asistencia[s.doc]).filter(Boolean);
    const byGender = { Mujer: [], Hombre: [] };
    studentsInGrupo(grupo).forEach(s => {
      const a = D.asistencia[s.doc];
      if (a) byGender[s.genero]?.push(a.pct_global);
    });
    const avg = arr => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

    const ctx2 = document.getElementById('chart-asis-genero').getContext('2d');
    if (chartAsisGenero) chartAsisGenero.destroy();
    chartAsisGenero = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: ['Mujer', 'Hombre'],
        datasets: [{
          label: '% Asistencia promedio',
          data: [avg(byGender.Mujer), avg(byGender.Hombre)],
          backgroundColor: [COLORS.accent, COLORS.primary],
          borderRadius: 6,
          maxBarThickness: 60
        }]
      },
      options: baseBarOptions()
    });
  }

  // ============================================================
  // DESEMPEÑO
  // ============================================================
  const desDoc = document.getElementById('des-doc');
  const desGrupo = document.getElementById('des-grupo');
  const desMomento = document.getElementById('des-momento');
  let chartDesComp, chartDesGenero;

  function initDesempenoFilters() {
    fillSelect(desGrupo, [{ value: '', label: 'Todos' }, ...GRUPOS.map(g => ({ value: g, label: 'Grupo ' + g }))]);
    fillSelect(desMomento, MOMENTOS.map(m => ({ value: m, label: MOMENTO_LABEL(m) })));
    refreshDesDocOptions();
    desGrupo.addEventListener('change', () => { refreshDesDocOptions(); renderDesempeno(); });
    desDoc.addEventListener('change', renderDesempeno);
    desMomento.addEventListener('change', renderDesempeno);
  }

  function refreshDesDocOptions() {
    const list = studentsInGrupo(desGrupo.value);
    fillSelect(desDoc, list.map(s => ({ value: s.doc, label: `${s.nombre} (${s.doc})` })));
  }

  function nivelGeneralLabel(avgPct) {
    if (avgPct >= 70) return 'Alto';
    if (avgPct >= 40) return 'Medio';
    return 'Bajo';
  }

  function renderDesempeno() {
    const doc = desDoc.value;
    const grupo = desGrupo.value;
    const momento = desMomento.value;
    const student = D.students[doc];

    const rows = (D.desempeno[doc] && D.desempeno[doc][momento]) || [];
    const avgPct = rows.length ? rows.reduce((a, r) => a + r.pct_acierto, 0) / rows.length : null;

    document.getElementById('des-nombre').textContent = student ? student.nombre : '—';
    document.getElementById('des-nivel').textContent = avgPct !== null ? `${avgPct.toFixed(1)}% · ${nivelGeneralLabel(avgPct)}` : '—';

    // Chart 1: barras por competencia — estudiante + momento
    const ordered = D.competencias_orden.map(row => {
      const found = rows.find(r => r.prueba === row.PRUEBA && r.competencia === row.COMPETENCIA);
      return { label: COMP_SHORT(row), value: found ? found.pct_acierto : 0 };
    });
    const ctx1 = document.getElementById('chart-des-competencia').getContext('2d');
    if (chartDesComp) chartDesComp.destroy();
    chartDesComp = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels: ordered.map(o => o.label),
        datasets: [{
          label: '% de acierto',
          data: ordered.map(o => o.value),
          backgroundColor: ordered.map(o => o.value >= 70 ? COLORS.low : o.value >= 40 ? COLORS.med : COLORS.high),
          borderRadius: 6
        }]
      },
      options: baseBarOptions(true)
    });

    // Chart 2: líneas por género — filtrado por grupo + momento (no por doc)
    const pool = studentsInGrupo(grupo);
    const byGenderComp = { Mujer: {}, Hombre: {} };
    D.competencias_orden.forEach(row => {
      const key = row.PRUEBA + '|' + row.COMPETENCIA;
      byGenderComp.Mujer[key] = [];
      byGenderComp.Hombre[key] = [];
    });
    pool.forEach(s => {
      const srows = (D.desempeno[s.doc] && D.desempeno[s.doc][momento]) || [];
      srows.forEach(r => {
        const key = r.prueba + '|' + r.competencia;
        if (byGenderComp[s.genero] && byGenderComp[s.genero][key]) {
          byGenderComp[s.genero][key].push(r.pct_acierto);
        }
      });
    });
    const avg = arr => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
    const genderLabels = D.competencias_orden.map(COMP_SHORT);
    const mujerData = D.competencias_orden.map(row => avg(byGenderComp.Mujer[row.PRUEBA + '|' + row.COMPETENCIA]));
    const hombreData = D.competencias_orden.map(row => avg(byGenderComp.Hombre[row.PRUEBA + '|' + row.COMPETENCIA]));

    const ctx2 = document.getElementById('chart-des-genero').getContext('2d');
    if (chartDesGenero) chartDesGenero.destroy();
    chartDesGenero = new Chart(ctx2, {
      type: 'line',
      data: {
        labels: genderLabels,
        datasets: [
          { label: 'Mujer', data: mujerData, borderColor: COLORS.accent, backgroundColor: COLORS.accent, tension: 0.3, pointRadius: 4 },
          { label: 'Hombre', data: hombreData, borderColor: COLORS.primary, backgroundColor: COLORS.primary, tension: 0.3, pointRadius: 4 }
        ]
      },
      options: baseLineOptions(true)
    });
  }

  // ============================================================
  // MOTIVACIÓN
  // ============================================================
  const motDoc = document.getElementById('mot-doc');
  const motGrupo = document.getElementById('mot-grupo');
  let chartMotArea, chartMotComp;
  const SOC_KEYS = Object.keys(D.max_soc);
  const SOC_LABELS = { AUTC: 'Autoconcepto', AUTR: 'Autorregulación', CS: 'Conciencia social', RCD: 'Relac. constructivas', DT: 'Toma de decisiones', TRD: 'Trabajo en equipo' };

  function initMotivacionFilters() {
    fillSelect(motGrupo, [{ value: '', label: 'Todos' }, ...GRUPOS.map(g => ({ value: g, label: 'Grupo ' + g }))]);
    refreshMotDocOptions();
    motGrupo.addEventListener('change', () => { refreshMotDocOptions(); renderMotivacion(); });
    motDoc.addEventListener('change', renderMotivacion);
  }

  function refreshMotDocOptions() {
    const list = studentsInGrupo(motGrupo.value);
    fillSelect(motDoc, [{ value: '', label: 'Todos' }, ...list.map(s => ({ value: s.doc, label: `${s.nombre} (${s.doc})` }))]);
  }

  function renderMotivacion() {
    const doc = motDoc.value;
    const grupo = motGrupo.value;
    const student = D.students[doc];
    const mot = D.motivacion[doc];

    document.getElementById('mot-carrera').textContent = mot && mot.carrera ? mot.carrera : (doc ? 'Sin dato' : '—');
    document.getElementById('mot-nivel').textContent = mot ? mot.nivel_mot : '—';
    document.getElementById('mot-riesgo').innerHTML = mot ? semaforoHTML(mot.alerta) : '';

    // Chart 1: interés por área — todo el grupo filtrado (no depende de doc)
    const pool = studentsInGrupo(grupo);
    const counts = {};
    pool.forEach(s => {
      const m = D.motivacion[s.doc];
      const area = m && m.area_interes ? m.area_interes : 'Sin dato';
      counts[area] = (counts[area] || 0) + 1;
    });
    const areaEntries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const ctx1 = document.getElementById('chart-mot-area').getContext('2d');
    if (chartMotArea) chartMotArea.destroy();
    chartMotArea = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels: areaEntries.map(e => e[0]),
        datasets: [{
          label: 'Estudiantes',
          data: areaEntries.map(e => e[1]),
          backgroundColor: COLORS.accent,
          borderRadius: 6
        }]
      },
      options: { ...baseBarOptions(), indexAxis: 'y' }
    });

    // Chart 2: nivel por competencia socioemocional — afectado por doc + grupo
    const compPool = doc ? [D.students[doc]].filter(Boolean) : pool;
    const compAverages = SOC_KEYS.map(k => {
      const vals = compPool.map(s => D.motivacion[s.doc]?.competencias_pct?.[k]).filter(v => v !== undefined);
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    });
    const ctx2 = document.getElementById('chart-mot-competencia').getContext('2d');
    if (chartMotComp) chartMotComp.destroy();
    chartMotComp = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: SOC_KEYS.map(k => SOC_LABELS[k]),
        datasets: [{
          label: doc ? 'Estudiante seleccionado' : 'Promedio del grupo',
          data: compAverages,
          backgroundColor: compAverages.map(v => v >= 70 ? COLORS.low : v >= 40 ? COLORS.med : COLORS.high),
          borderRadius: 6
        }]
      },
      options: baseBarOptions(true)
    });
  }

  // ============================================================
  // Chart option helpers
  // ============================================================
  function baseBarOptions(pct) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, max: pct ? 100 : undefined, grid: { color: COLORS.grid }, ticks: { color: COLORS.inkSoft } },
        x: { grid: { display: false }, ticks: { color: COLORS.inkSoft, font: { size: 11 } } }
      }
    };
  }
  function baseLineOptions(showLegend) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: !!showLegend, labels: { color: COLORS.ink, font: { size: 11 } } } },
      scales: {
        y: { beginAtZero: true, max: 100, grid: { color: COLORS.grid }, ticks: { color: COLORS.inkSoft } },
        x: { grid: { display: false }, ticks: { color: COLORS.inkSoft, font: { size: 10.5 } } }
      }
    };
  }

  // ============================================================
  // Init
  // ============================================================
  Chart.defaults.font.family = "'Inter', sans-serif";

  initAsistenciaFilters();
  initDesempenoFilters();
  initMotivacionFilters();

  if (asisDoc.options.length) { asisDoc.selectedIndex = 0; }
  if (desDoc.options.length) { desDoc.selectedIndex = 0; }

  renderAsistencia();
  renderDesempeno();
  renderMotivacion();
})();
