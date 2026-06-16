/* SVG Icons */
const ICON = {
  sun:   '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>',
  moon:  '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  alert: '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  info:  '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
};

/* DOM helpers */
const $ = id => document.getElementById(id);

/* Validation test cases from the paper */
const TEST_CASES = [
  { C: 540,   BFS: 0,     FlyAsh: 0, W: 162, SP: 2.5, CA: 1040,  FA: 676,   A: 28,  expCS: 79.9861,  paperCS: 78.90573273 },
  { C: 332.5, BFS: 142.5, FlyAsh: 0, W: 228, SP: 0,   CA: 932,   FA: 594,   A: 270, expCS: 40.2695,  paperCS: 39.27461465 },
  { C: 332.5, BFS: 142.5, FlyAsh: 0, W: 228, SP: 0,   CA: 932,   FA: 594,   A: 365, expCS: 41.0528,  paperCS: 41.32193049 },
  { C: 198.6, BFS: 132.4, FlyAsh: 0, W: 192, SP: 0,   CA: 978.4, FA: 825.5, A: 360, expCS: 44.2961,  paperCS: 44.49349331 },
];

/* Theme */
function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('cs-predict-theme', theme);
  $('theme-toggle').innerHTML = theme === 'dark' ? ICON.moon : ICON.sun;
}

$('theme-toggle').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme') || 'dark';
  setTheme(cur === 'dark' ? 'light' : 'dark');
});

/* Tab switching */
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    $('tab-' + tab).classList.add('active');

    if (tab === 'predictor') setTimeout(() => { if (window.sensChart) window.sensChart.resize(); }, 100);
    if (tab === 'equation') renderEquations();
    if (tab === 'validation') renderValidation();
  });
});

/* Read all inputs */
function readInputs() {
  return {
    C:      parseFloat($('C-val').value)      || 0,
    BFS:    parseFloat($('BFS-val').value)    || 0,
    FlyAsh: parseFloat($('FlyAsh-val').value) || 0,
    W:      parseFloat($('W-val').value)      || 0,
    SP:     parseFloat($('SP-val').value)     || 0,
    CA:     parseFloat($('CA-val').value)     || 0,
    FA:     parseFloat($('FA-val').value)     || 0,
    A:      parseFloat($('A-val').value)      || 0,
  };
}

/* Slider <-> number sync */
function linkSlider(sliderId, numId) {
  const slider = $(sliderId);
  const num    = $(numId);

  slider.addEventListener('input', () => {
    num.value = slider.value;
    updateSliderFill(slider);
    update();
  });

  // While typing: update slider + prediction only when the value is a valid number.
  // Do NOT clamp mid-type — that breaks typing "228" when min is 121.75.
  num.addEventListener('input', () => {
    const v   = parseFloat(num.value);
    const min = parseFloat(slider.min);
    const max = parseFloat(slider.max);
    if (!isNaN(v)) {
      slider.value = Math.min(Math.max(v, min), max);
      updateSliderFill(slider);
    }
    update();
  });

  // Clamp to valid range only when the user leaves the field.
  num.addEventListener('blur', () => {
    const v   = parseFloat(num.value);
    const min = parseFloat(slider.min);
    const max = parseFloat(slider.max);
    const clamped = isNaN(v) ? min : Math.min(Math.max(v, min), max);
    num.value    = clamped;
    slider.value = clamped;
    updateSliderFill(slider);
    update();
  });
}

function updateSliderFill(slider) {
  const min = parseFloat(slider.min);
  const max = parseFloat(slider.max);
  const pct = ((parseFloat(slider.value) - min) / (max - min)) * 100;
  slider.style.setProperty('--pct', pct + '%');
}

/* Main update (debounced) */
let sensChart = null;
let updateTimer = null;

function update() {
  clearTimeout(updateTimer);
  updateTimer = setTimeout(doUpdate, 50);
}

function doUpdate() {
  const inp = readInputs();
  const { C, BFS, FlyAsh, W, SP, CA, FA, A } = inp;
  const res = predictRaw(C, BFS, FlyAsh, W, SP, CA, FA, A);

  $('cs-result').textContent = res.clipped.toFixed(2);
  document.querySelector('.cs-unit-label').textContent = 'MPa';
  $('cs-result').classList.remove('loading');

  const domW = domainWarnings(C, BFS, FlyAsh, W, SP, CA, FA, A);
  const warnEl = $('cs-warning');
  if (domW.length > 0) {
    warnEl.innerHTML = domW.map(w =>
      `<div class="warning-banner info"><span class="icon">${ICON.info}</span><div class="banner-body"><div class="banner-text">${w.label} near domain ${w.side === 'min' ? 'minimum' : 'maximum'} (${w.bound}).</div></div></div>`
    ).join('');
    warnEl.style.display = '';
  } else {
    warnEl.style.display = 'none';
  }

  updateValueTags(inp);
  renderParamSummary(inp);

  const sens = runSensitivity(C, BFS, FlyAsh, W, SP, CA, FA, A);
  renderSensitivity(sens);
}

function updateValueTags(inp) {
  const tags = {
    'C-tag':      inp.C.toFixed(1) + ' kg/m³',
    'BFS-tag':    inp.BFS.toFixed(1) + ' kg/m³',
    'FlyAsh-tag': inp.FlyAsh.toFixed(1) + ' kg/m³',
    'W-tag':      inp.W.toFixed(1) + ' kg/m³',
    'SP-tag':     inp.SP.toFixed(2) + ' kg/m³',
    'CA-tag':     inp.CA.toFixed(1) + ' kg/m³',
    'FA-tag':     inp.FA.toFixed(1) + ' kg/m³',
    'A-tag':      inp.A.toFixed(0) + ' days',
  };
  for (const [id, text] of Object.entries(tags)) {
    const el = $(id);
    if (el) el.textContent = text;
  }
}

function renderParamSummary(inp) {
  const el = $('param-summary');
  if (!el) return;
  const fields = [
    { label: 'Cement',            value: inp.C.toFixed(1) + ' kg/m³' },
    { label: 'Blast Furnace Slag',value: inp.BFS.toFixed(1) + ' kg/m³' },
    { label: 'Fly Ash',           value: inp.FlyAsh.toFixed(1) + ' kg/m³' },
    { label: 'Water',             value: inp.W.toFixed(1) + ' kg/m³' },
    { label: 'Superplasticizer',  value: inp.SP.toFixed(2) + ' kg/m³' },
    { label: 'Coarse Aggregate',  value: inp.CA.toFixed(1) + ' kg/m³' },
    { label: 'Fine Aggregate',    value: inp.FA.toFixed(1) + ' kg/m³' },
    { label: 'Age',               value: inp.A.toFixed(0) + ' days' },
  ];
  el.innerHTML = fields.map(f =>
    `<div class="param-item"><span class="label">${f.label}</span><span class="value">${f.value}</span></div>`
  ).join('');
}

/* Sensitivity chart */
function renderSensitivity(sens) {
  if (sensChart) { sensChart.destroy(); sensChart = null; }

  const chartParent = $('chart-wrapper');
  const hasData = sens.results.some(r => Math.abs(r.lowDelta) > 0.001 || Math.abs(r.highDelta) > 0.001);
  if (!hasData) {
    chartParent.innerHTML = '<div class="empty-state">Adjust parameters to see sensitivity analysis</div>';
    return;
  }

  if (!chartParent.querySelector('canvas')) {
    chartParent.innerHTML = '<canvas id="sensitivity-chart"></canvas>';
  }

  const ctx = document.getElementById('sensitivity-chart').getContext('2d');
  const labels   = sens.results.map(r => r.label);
  const lowData  = sens.results.map(r => r.lowDelta);
  const highData = sens.results.map(r => r.highDelta);

  sensChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Decrease CS', data: lowData,  backgroundColor: 'rgba(248,113,113,0.65)', borderColor: 'rgba(248,113,113,0.9)', borderWidth: 1, borderRadius: 3 },
        { label: 'Increase CS', data: highData, backgroundColor: 'rgba(52,211,153,0.65)',  borderColor: 'rgba(52,211,153,0.9)',  borderWidth: 1, borderRadius: 3 },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400 },
      plugins: {
        legend: { display: true, position: 'bottom', labels: { color: '#7b8cae', boxWidth: 12, padding: 12, font: { size: 11 } } },
        tooltip: {
          callbacks: {
            label: ctx => {
              const v = ctx.parsed.x;
              const dir = ctx.dataset.label.includes('Decrease') ? 'down' : 'up';
              return `${dir} ${Math.abs(v).toFixed(2)} MPa`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.04)' },
          ticks: { color: '#7b8cae', font: { size: 10 }, callback: v => (v > 0 ? '+' : '') + v.toFixed(1) },
          title: { display: true, text: 'delta CS (MPa)', color: '#7b8cae', font: { size: 11 } },
        },
        y: { grid: { display: false }, ticks: { color: '#e8edf5', font: { size: 11 } } },
      },
    },
  });
}

/* Validation tab */
function renderValidation() {
  const tbody = $('val-tbody');
  if (!tbody) return;

  tbody.innerHTML = TEST_CASES.map((tc, i) => {
    const computed  = predictRaw(tc.C, tc.BFS, tc.FlyAsh, tc.W, tc.SP, tc.CA, tc.FA, tc.A).clipped;
    const errPaper  = ((computed - tc.paperCS) / tc.paperCS * 100);
    const errExp    = ((computed - tc.expCS)   / tc.expCS   * 100);
    const errSign   = errPaper >= 0 ? '+' : '';
    const errClass  = Math.abs(errPaper) < 0.01 ? 'err-ok' : Math.abs(errPaper) < 1 ? 'err-warn' : 'err-bad';
    const errExpSign = errExp >= 0 ? '+' : '';
    const errExpClass = Math.abs(errExp) < 3 ? 'err-ok' : Math.abs(errExp) < 6 ? 'err-warn' : 'err-bad';

    return `<tr>
      <td class="val-idx">${i + 1}</td>
      <td>${tc.C}</td>
      <td>${tc.BFS}</td>
      <td>${tc.FlyAsh}</td>
      <td>${tc.W}</td>
      <td>${tc.SP}</td>
      <td>${tc.CA}</td>
      <td>${tc.FA}</td>
      <td>${tc.A}</td>
      <td class="val-exp">${tc.expCS.toFixed(4)}</td>
      <td class="val-paper">${tc.paperCS.toFixed(4)}</td>
      <td class="val-computed">${computed.toFixed(4)}</td>
      <td class="${errClass}">${errSign}${errPaper.toFixed(4)}%</td>
      <td class="${errExpClass}">${errExpSign}${errExp.toFixed(2)}%</td>
      <td><button class="load-btn" data-idx="${i}">Load</button></td>
    </tr>`;
  }).join('');

  tbody.querySelectorAll('.load-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tc = TEST_CASES[+btn.dataset.idx];
      loadValues(tc);
      // Switch to predictor tab
      document.querySelector('.tab-btn[data-tab="predictor"]').click();
    });
  });

}

function loadValues(tc) {
  const fields = [
    ['C', tc.C], ['BFS', tc.BFS], ['FlyAsh', tc.FlyAsh], ['W', tc.W],
    ['SP', tc.SP], ['CA', tc.CA], ['FA', tc.FA], ['A', tc.A],
  ];
  for (const [key, val] of fields) {
    $(key + '-val').value = val;
    $(key).value = val;
    updateSliderFill($(key));
  }
  update();
}

/* KaTeX equation rendering */
function renderEquations() {
  if (!window.katex) return;
  document.querySelectorAll('.eq:not([data-rendered])').forEach(el => {
    try {
      katex.render(el.textContent, el, { displayMode: el.dataset.display === 'true', throwOnError: false });
      el.setAttribute('data-rendered', '1');
    } catch (_) {}
  });
}

/* Init */
document.addEventListener('DOMContentLoaded', () => {
  const pairs = [
    ['C', 'C-val'], ['BFS', 'BFS-val'], ['FlyAsh', 'FlyAsh-val'], ['W', 'W-val'],
    ['SP', 'SP-val'], ['CA', 'CA-val'], ['FA', 'FA-val'], ['A', 'A-val'],
  ];
  for (const [s, n] of pairs) linkSlider(s, n);

  document.querySelectorAll('input[type="range"]').forEach(updateSliderFill);

  const saved = localStorage.getItem('cs-predict-theme') || 'dark';
  setTheme(saved);

  renderEquations();
  update();
});

window.addEventListener('resize', () => { if (sensChart) sensChart.resize(); });
