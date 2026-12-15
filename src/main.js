import './style.css';
import {
  RCEngine,
  SWITCH_MODES,
  RESISTANCE_UNITS,
  CAPACITANCE_UNITS,
  formatStopwatch,
  formatCurrentAuto,
  formatChargeAuto,
  formatDurationAuto,
} from './physics/rcEngine.js';
import { CircuitSchematic } from './components/circuitSvg.js';
import { ChartsPanel } from './components/chartsPanel.js';
import { DataTablesPanel } from './components/dataTables.js';
import { TheoryPanel } from './components/theoryPanel.js';

console.info('[RC] Módulo principal cargado', {
  url: import.meta.url,
  base: import.meta.env.BASE_URL,
});

const SPEEDS = [1, 5, 10, 20, 50];
const assetUrl = (name) => `${import.meta.env.BASE_URL}${name}`;

function renderAppShell() {
  const app = document.querySelector('#app');
  app.innerHTML = `
    <div class="app-shell">
      <!-- Encabezado Institucional Universidad de Pamplona y Telemetría en Vivo -->
      <header class="uni-banner">
        <div class="uni-top-row">
          <div class="uni-identity">
            <div class="uni-crest-wrap" title="Universidad de Pamplona — 66 Años">
              <img class="uni-crest-img" src="${assetUrl('logo_66_up.png')}" alt="Escudo Universidad de Pamplona 66 Años" />
            </div>
            <div class="brand-block">
              <span class="brand-eyebrow">Universidad de Pamplona · Norte de Santander · Colombia</span>
              <h1 class="brand-title">Emulador de Laboratorio RC — Carga y Descarga de un Condensador</h1>
              <p class="brand-subtitle">Práctica de Electromagnetismo · Osciloscopio Digital e Instrumentación Virtual</p>
            </div>
          </div>

          <div class="uni-seals" aria-label="Sellos de acreditación y aniversario Universidad de Pamplona">
            <div class="seal-pill dark-seal" title="66 Años Universidad de Pamplona">
              <img class="seal-img" src="${assetUrl('66_png.png')}" alt="66 Años Universidad de Pamplona" />
            </div>
            <div class="seal-pill" title="Acreditación Institucional en Alta Calidad Multicampus">
              <img class="seal-img" src="${assetUrl('logo_acreditacion_png.png')}" alt="Acreditación Alta Calidad Multicampus" />
            </div>
            <div class="seal-pill" title="Acreditación Internacional EQUAA">
              <img class="seal-img" src="${assetUrl('logo-equaa.png')}" alt="Acreditación Internacional EQUAA" />
            </div>
          </div>
        </div>

        <div class="header-telemetry">
          <div id="status-pill" class="status-pill mode-neutral">
            <span class="led"></span>
            <span id="status-text">Conmutador Abierto (Neutro)</span>
          </div>

          <div class="telemetry-chips-group">
            <div class="telemetry-chip">
              <span class="label">Cronómetro Fase</span>
              <span id="hdr-stopwatch" class="val mono sky">00.0 s</span>
            </div>

            <div class="telemetry-chip">
              <span class="label">Próx. Registro (20 s)</span>
              <span id="hdr-next-log" class="val mono">20.0 s</span>
            </div>

            <div class="telemetry-chip">
              <span class="label">Vc / Vr</span>
              <span id="hdr-voltages" class="val mono cyan">0.00 / 0.00 V</span>
            </div>

            <div class="telemetry-chip">
              <span class="label">Constante τ = RC</span>
              <span id="hdr-tau" class="val mono amber">400.0 s</span>
            </div>
          </div>
        </div>
      </header>

      <!-- Zona Superior: Circuito + Panel de Control -->
      <div class="main-grid">
        <section class="panel-card">
          <div class="panel-header">
            <h2 class="panel-title">Circuito Esquemático Interactivo</h2>
            <span class="chart-card-sub">Haga clic sobre el conmutador <strong>S</strong> o utilice los botones inferiores</span>
          </div>

          <div id="circuit-container" class="circuit-wrapper"></div>

          <div class="switch-bar" role="group" aria-label="Control del conmutador S">
            <button id="btn-mode-charge" class="switch-btn" type="button">
              <strong>Posición a · CARGA</strong>
              <span>Conecta la fuente ε al lazo RC</span>
            </button>
            <button id="btn-mode-neutral" class="switch-btn active-neutral" type="button">
              <strong>Posición N · ABIERTO</strong>
              <span>Pausa corriente y conserva carga</span>
            </button>
            <button id="btn-mode-discharge" class="switch-btn" type="button">
              <strong>Posición b · DESCARGA</strong>
              <span>Cierra el lazo entre R y C (V = 0)</span>
            </button>
          </div>
        </section>

        <aside class="panel-card accent-red">
          <div class="panel-header">
            <h2 class="panel-title">Panel de Control y Parámetros</h2>
            <button id="btn-preset-lab" class="btn btn-sm" type="button" title="Restaurar valores de la guía de laboratorio (10V, 200kΩ, 2000µF)">
              Guía Lab (τ=400s)
            </button>
          </div>

          <div class="controls-stack">
            <!-- Voltaje V -->
            <div class="control-group">
              <div class="control-top">
                <label for="input-v">Voltaje de la fuente (V)</label>
                <div class="num-input-wrap">
                  <input id="input-v" type="number" min="1" max="50" step="0.5" value="10" />
                  <span>V</span>
                </div>
              </div>
              <input id="range-v" type="range" min="1" max="50" step="0.5" value="10" />
              <div class="range-bounds"><span>1 V</span><span>25 V</span><span>50 V</span></div>
            </div>

            <!-- Resistencia R -->
            <div class="control-group">
              <div class="control-top">
                <label for="input-r">Resistencia (R)</label>
                <div class="num-input-wrap">
                  <input id="input-r" type="number" min="1" max="1000" step="1" value="200" />
                  <select id="unit-r" class="unit-select" aria-label="Unidad de resistencia">
                    <option value="Ohm">Ω</option>
                    <option value="kOhm" selected>kΩ</option>
                    <option value="MOhm">MΩ</option>
                  </select>
                </div>
              </div>
              <input id="range-r" type="range" min="1" max="1000" step="1" value="200" />
              <div id="bounds-r" class="range-bounds"><span>1 kΩ</span><span>500 kΩ</span><span>1000 kΩ</span></div>
            </div>

            <!-- Capacitancia C -->
            <div class="control-group">
              <div class="control-top">
                <label for="input-c">Capacitancia (C)</label>
                <div class="num-input-wrap">
                  <input id="input-c" type="number" min="1" max="10000" step="10" value="2000" />
                  <select id="unit-c" class="unit-select" aria-label="Unidad de capacitancia">
                    <option value="pF">pF</option>
                    <option value="nF">nF</option>
                    <option value="uF" selected>µF</option>
                    <option value="mF">mF</option>
                    <option value="F">F</option>
                  </select>
                </div>
              </div>
              <input id="range-c" type="range" min="1" max="10000" step="10" value="2000" />
              <div id="bounds-c" class="range-bounds"><span>1 µF</span><span>5000 µF</span><span>10000 µF</span></div>
            </div>

            <!-- Velocidad -->
            <div class="control-group">
              <div class="control-top">
                <label>Velocidad de Simulación</label>
                <span id="speed-badge" class="mono" style="font-size: 12px; color: var(--cyan);">10×</span>
              </div>
              <div id="speed-pills" class="speed-pills">
                ${SPEEDS.map(
                  (s) =>
                    `<button type="button" class="speed-btn ${s === 10 ? 'active' : ''}" data-speed="${s}">${s}×</button>`
                ).join('')}
              </div>
            </div>

            <!-- Lectura instantánea rápida -->
            <div class="live-readout-mini">
              <div class="mini-box">
                <div class="mini-lbl">Corriente instantánea i</div>
                <div id="ctrl-i" class="mini-val mono" style="color: #86efac;">0.0000 mA</div>
              </div>
              <div class="mini-box">
                <div class="mini-lbl">Carga almacenada q</div>
                <div id="ctrl-q" class="mini-val mono" style="color: #c4b5fd;">0.000 mC</div>
              </div>
            </div>

            <!-- Botones de acción inmediata -->
            <div class="action-buttons">
              <button id="btn-reset" class="btn btn-danger" type="button">
                Reiniciar / Vaciar (0 V)
              </button>
              <button id="btn-full-charge" class="btn btn-primary" type="button">
                Cargar al 100% ya
              </button>
            </div>
          </div>
        </aside>
      </div>

      <!-- Gráficas en Tiempo Real -->
      <section class="panel-card">
        <div class="panel-header">
          <h2 class="panel-title">Osciloscopio en Tiempo Real (Marcadores en τ y 5τ)</h2>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button id="btn-toggle-5tau" class="btn btn-sm" type="button">Vista Completa 5τ</button>
            <button id="btn-clear-charts" class="btn btn-sm" type="button">Limpiar Gráficas</button>
          </div>
        </div>

        <div class="charts-grid">
          <div class="chart-card">
            <div class="chart-card-head">
              <span>Voltajes V<sub>C</sub> y V<sub>R</sub> vs. Tiempo</span>
              <span class="chart-card-sub">Comprobación V = V<sub>R</sub> + V<sub>C</sub></span>
            </div>
            <div class="chart-canvas-wrap">
              <canvas id="chart-voltage"></canvas>
            </div>
          </div>

          <div class="chart-card">
            <div class="chart-card-head">
              <span>Carga Eléctrica q(t) vs. Tiempo</span>
              <span class="chart-card-sub">Milicoulombs (mC)</span>
            </div>
            <div class="chart-canvas-wrap">
              <canvas id="chart-charge"></canvas>
            </div>
          </div>

          <div class="chart-card">
            <div class="chart-card-head">
              <span>Corriente Eléctrica i(t) vs. Tiempo</span>
              <span class="chart-card-sub">+ Carga / − Descarga (mA)</span>
            </div>
            <div class="chart-canvas-wrap">
              <canvas id="chart-current"></canvas>
            </div>
          </div>
        </div>
      </section>

      <!-- Zona Inferior: Tablas Experimentales + Panel Didáctico -->
      <div class="bottom-grid">
        <section class="panel-card">
          <div class="tabs-header">
            <h2 class="panel-title">Registro Experimental (Cada 20 s)</h2>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button id="btn-export-xlsx" class="btn btn-primary btn-sm" type="button" title="Descarga un libro Excel (.xlsx) con 3 hojas formateadas">
                Exportar Excel (.xlsx)
              </button>
              <button id="btn-export-csv" class="btn btn-sm" type="button" title="Descarga CSV separado por punto y coma (;)">
                CSV (;)
              </button>
            </div>
          </div>

          <div style="margin-bottom: 10px;">
            <div class="tab-buttons">
              <button id="tab-charge" class="tab-btn active" type="button">
                Tabla 1: Carga <span id="badge-charge" class="badge-count">0</span>
              </button>
              <button id="tab-discharge" class="tab-btn" type="button">
                Tabla 2: Descarga <span id="badge-discharge" class="badge-count">0</span>
              </button>
            </div>
          </div>

          <div id="pane-charge" class="table-pane active">
            <div id="scroll-charge" class="table-scroll">
              <table class="lab-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Cronómetro</th>
                    <th>t (s)</th>
                    <th>V<sub>R</sub> (V)</th>
                    <th>V<sub>C</sub> (V)</th>
                    <th>i = V<sub>R</sub>/R (mA)</th>
                    <th>q = C·V<sub>C</sub> (mC)</th>
                  </tr>
                </thead>
                <tbody id="tbody-charge"></tbody>
              </table>
            </div>
            <div class="table-footer-actions">
              <span>Registro automático en múltiplos exactos de 20 s durante carga (a).</span>
              <button id="btn-clear-charge-tbl" class="btn btn-sm" type="button">Limpiar Tabla 1</button>
            </div>
          </div>

          <div id="pane-discharge" class="table-pane">
            <div id="scroll-discharge" class="table-scroll">
              <table class="lab-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Cronómetro</th>
                    <th>t (s)</th>
                    <th>V<sub>R</sub> (V)</th>
                    <th>V<sub>C</sub> (V)</th>
                    <th>i = V<sub>R</sub>/R (mA)</th>
                    <th>q = C·V<sub>C</sub> (mC)</th>
                  </tr>
                </thead>
                <tbody id="tbody-discharge"></tbody>
              </table>
            </div>
            <div class="table-footer-actions">
              <span>Registro automático en múltiplos exactos de 20 s durante descarga (b).</span>
              <button id="btn-clear-discharge-tbl" class="btn btn-sm" type="button">Limpiar Tabla 2</button>
            </div>
          </div>
        </section>

        <section class="panel-card accent-red">
          <div class="panel-header">
            <h2 class="panel-title">Fórmulas, Teoría y Análisis en Vivo</h2>
          </div>
          <div id="theory-container"></div>
        </section>
      </div>

      <!-- Pie de página institucional Universidad de Pamplona -->
      <footer class="uni-footer">
        <div class="uni-footer-left">
          <div class="uni-footer-crest">
            <img src="${assetUrl('escudounipamplona.png')}" alt="Escudo Oficial Universidad de Pamplona" />
          </div>
          <div class="uni-footer-text">
            <strong>Universidad de Pamplona · Norte de Santander, Colombia</strong>
            <span>Emulador de Laboratorio de Electromagnetismo · Circuito RC · "Formando líderes para la construcción de un nuevo país en paz"</span>
          </div>
        </div>
        <div class="uni-footer-logos">
          <div class="footer-logo-badge dark">
            <img src="${assetUrl('66_png.png')}" alt="66 Años Universidad de Pamplona" />
          </div>
          <div class="footer-logo-badge">
            <img src="${assetUrl('logo_acreditacion_png.png')}" alt="Acreditación Alta Calidad Multicampus" />
          </div>
          <div class="footer-logo-badge">
            <img src="${assetUrl('logo-equaa.png')}" alt="Acreditación Internacional EQUAA" />
          </div>
        </div>
      </footer>
    </div>
  `;
}

function initApp() {
  renderAppShell();

  const engine = new RCEngine({
    V: 10,
    R_kOhm: 200,
    C_uF: 2000,
  });

  let simSpeed = 10;

  const tables = new DataTablesPanel(
    {
      tabCharge: document.querySelector('#tab-charge'),
      tabDischarge: document.querySelector('#tab-discharge'),
      paneCharge: document.querySelector('#pane-charge'),
      paneDischarge: document.querySelector('#pane-discharge'),
      badgeCharge: document.querySelector('#badge-charge'),
      badgeDischarge: document.querySelector('#badge-discharge'),
      tbodyCharge: document.querySelector('#tbody-charge'),
      tbodyDischarge: document.querySelector('#tbody-discharge'),
      scrollCharge: document.querySelector('#scroll-charge'),
      scrollDischarge: document.querySelector('#scroll-discharge'),
      clearChargeBtn: document.querySelector('#btn-clear-charge-tbl'),
      clearDischargeBtn: document.querySelector('#btn-clear-discharge-tbl'),
    },
    {
      onClearTable: (type) => {
        engine.clearTable(type);
        tables.render(engine.chargePhase.rows, engine.dischargePhase.rows);
      },
    }
  );

  const charts = new ChartsPanel({
    voltageCanvas: document.querySelector('#chart-voltage'),
    chargeCanvas: document.querySelector('#chart-charge'),
    currentCanvas: document.querySelector('#chart-current'),
  });

  const theory = new TheoryPanel(document.querySelector('#theory-container'));

  const handleSwitchMode = (newMode) => {
    engine.setSwitchMode(newMode);
    if (newMode === SWITCH_MODES.CHARGE) {
      tables.setActiveTab('charge');
    } else if (newMode === SWITCH_MODES.DISCHARGE) {
      tables.setActiveTab('discharge');
    }
    syncUI(0);
  };

  const circuit = new CircuitSchematic(document.querySelector('#circuit-container'), {
    onSwitchChange: handleSwitchMode,
  });

  // Botones de conmutador
  const btnCharge = document.querySelector('#btn-mode-charge');
  const btnNeutral = document.querySelector('#btn-mode-neutral');
  const btnDischarge = document.querySelector('#btn-mode-discharge');

  btnCharge.addEventListener('click', () => handleSwitchMode(SWITCH_MODES.CHARGE));
  btnNeutral.addEventListener('click', () => handleSwitchMode(SWITCH_MODES.NEUTRAL));
  btnDischarge.addEventListener('click', () => handleSwitchMode(SWITCH_MODES.DISCHARGE));

  // Control de Voltaje V
  const rangeV = document.querySelector('#range-v');
  const inputV = document.querySelector('#input-v');
  const applyV = (raw) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    const clamped = Math.min(50, Math.max(1, num));
    rangeV.value = String(clamped);
    inputV.value = String(clamped);
    engine.setParameters({ V: clamped });
    syncUI(0);
  };
  rangeV.addEventListener('input', (e) => applyV(e.target.value));
  inputV.addEventListener('change', (e) => applyV(e.target.value));
  inputV.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    if (Number.isFinite(val) && val >= 1 && val <= 50) {
      rangeV.value = String(val);
      engine.setParameters({ V: val });
      syncUI(0);
    }
  });

  // Controles con cambio de escala (Ω / kΩ / MΩ y pF / nF / µF / mF / F)
  function bindScaledControl({
    rangeId,
    inputId,
    selectId,
    boundsId,
    unitsMap,
    unitKey,
    valueKey,
    getBaseSI,
  }) {
    const range = document.querySelector(`#${rangeId}`);
    const input = document.querySelector(`#${inputId}`);
    const select = document.querySelector(`#${selectId}`);
    const bounds = document.querySelector(`#${boundsId}`);

    const syncSliderMeta = (unit) => {
      const meta = unitsMap[unit];
      range.min = String(meta.min);
      range.max = String(meta.max);
      range.step = String(meta.step);
      input.min = String(meta.min);
      input.max = String(meta.max);
      input.step = String(meta.step);
      const mid = Number(((meta.min + meta.max) / 2).toFixed(2));
      bounds.innerHTML = `<span>${meta.min} ${meta.symbol}</span><span>${mid} ${meta.symbol}</span><span>${meta.max} ${meta.symbol}</span>`;
    };

    const applyValue = (raw) => {
      const unit = select.value;
      const meta = unitsMap[unit];
      const num = Number(raw);
      if (!Number.isFinite(num)) return;
      const clamped = Math.min(meta.max, Math.max(meta.min, num));
      const rounded = Number(clamped.toFixed(4));
      range.value = String(rounded);
      input.value = String(rounded);
      engine.setParameters({ [unitKey]: unit, [valueKey]: rounded });
      syncUI(0);
    };

    range.addEventListener('input', (e) => applyValue(e.target.value));
    input.addEventListener('change', (e) => applyValue(e.target.value));
    input.addEventListener('input', (e) => {
      const meta = unitsMap[select.value];
      const val = Number(e.target.value);
      if (Number.isFinite(val) && val >= meta.min && val <= meta.max) {
        range.value = String(val);
        engine.setParameters({ [unitKey]: select.value, [valueKey]: val });
        syncUI(0);
      }
    });

    select.addEventListener('change', () => {
      const newUnit = select.value;
      const meta = unitsMap[newUnit];
      const converted = getBaseSI() / meta.factor;
      const clamped = Math.min(meta.max, Math.max(meta.min, converted));
      const clean = Number(clamped.toPrecision(4));
      syncSliderMeta(newUnit);
      range.value = String(clean);
      input.value = String(clean);
      engine.setParameters({ [unitKey]: newUnit, [valueKey]: clean });
      syncUI(0);
    });

    syncSliderMeta(select.value);

    return (unit, value) => {
      select.value = unit;
      syncSliderMeta(unit);
      range.value = String(value);
      input.value = String(value);
    };
  }

  const setRUI = bindScaledControl({
    rangeId: 'range-r',
    inputId: 'input-r',
    selectId: 'unit-r',
    boundsId: 'bounds-r',
    unitsMap: RESISTANCE_UNITS,
    unitKey: 'R_unit',
    valueKey: 'R_value',
    getBaseSI: () => engine.R_Ohm,
  });

  const setCUI = bindScaledControl({
    rangeId: 'range-c',
    inputId: 'input-c',
    selectId: 'unit-c',
    boundsId: 'bounds-c',
    unitsMap: CAPACITANCE_UNITS,
    unitKey: 'C_unit',
    valueKey: 'C_value',
    getBaseSI: () => engine.C_F,
  });

  document.querySelector('#btn-preset-lab').addEventListener('click', () => {
    rangeV.value = '10';
    inputV.value = '10';
    setRUI('kOhm', 200);
    setCUI('uF', 2000);
    engine.setParameters({ V: 10, R_unit: 'kOhm', R_value: 200, C_unit: 'uF', C_value: 2000 });
    syncUI(0);
  });

  // Selector de velocidad
  const speedBadge = document.querySelector('#speed-badge');
  document.querySelector('#speed-pills').addEventListener('click', (e) => {
    const btn = e.target.closest('.speed-btn');
    if (!btn) return;
    simSpeed = Number(btn.getAttribute('data-speed')) || 1;
    speedBadge.textContent = `${simSpeed}×`;
    document.querySelectorAll('.speed-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
  });

  // Acciones de reinicio y carga instantánea
  document.querySelector('#btn-reset').addEventListener('click', () => {
    engine.resetAll();
    tables.setActiveTab('charge');
    syncUI(0);
  });

  document.querySelector('#btn-full-charge').addEventListener('click', () => {
    engine.chargeInstantFull();
    syncUI(0);
  });

  // Controles de gráficas
  const btn5Tau = document.querySelector('#btn-toggle-5tau');
  let zoom5Tau = false;
  btn5Tau.addEventListener('click', () => {
    zoom5Tau = !zoom5Tau;
    charts.setZoom5Tau(zoom5Tau);
    btn5Tau.classList.toggle('active-toggle', zoom5Tau);
    btn5Tau.textContent = zoom5Tau ? 'Vista Completa 5τ (Activa)' : 'Vista Completa 5τ';
    syncUI(0);
  });

  document.querySelector('#btn-clear-charts').addEventListener('click', () => {
    engine.clearCharts();
    syncUI(0);
  });

  // Exportar Excel nativo (.xlsx) y CSV (;)
  const btnExportXlsx = document.querySelector('#btn-export-xlsx');
  btnExportXlsx.addEventListener('click', async () => {
    const prevText = btnExportXlsx.textContent;
    btnExportXlsx.disabled = true;
    btnExportXlsx.textContent = 'Generando Excel...';
    try {
      await tables.exportExcel(
        engine.getSnapshot(),
        engine.chargePhase.rows,
        engine.dischargePhase.rows
      );
    } finally {
      btnExportXlsx.disabled = false;
      btnExportXlsx.textContent = prevText;
    }
  });

  document.querySelector('#btn-export-csv').addEventListener('click', () => {
    tables.exportCSV(
      engine.getSnapshot(),
      engine.chargePhase.rows,
      engine.dischargePhase.rows
    );
  });

  // Elementos de telemetría rápida
  const statusPill = document.querySelector('#status-pill');
  const statusText = document.querySelector('#status-text');
  const hdrStopwatch = document.querySelector('#hdr-stopwatch');
  const hdrNextLog = document.querySelector('#hdr-next-log');
  const hdrVoltages = document.querySelector('#hdr-voltages');
  const hdrTau = document.querySelector('#hdr-tau');
  const ctrlI = document.querySelector('#ctrl-i');
  const ctrlQ = document.querySelector('#ctrl-q');

  let lastChartDraw = 0;

  function syncUI(dtReal, forceChart = true) {
    const snap = engine.getSnapshot();

    // Estado en barra superior
    statusPill.className = `status-pill mode-${snap.mode}`;
    if (snap.mode === SWITCH_MODES.CHARGE) {
      statusText.textContent = 'Proceso de Carga (Posición a)';
    } else if (snap.mode === SWITCH_MODES.DISCHARGE) {
      statusText.textContent = 'Proceso de Descarga (Posición b)';
    } else {
      statusText.textContent = 'Conmutador Abierto (Neutro)';
    }

    btnCharge.classList.toggle('active-charge', snap.mode === SWITCH_MODES.CHARGE);
    btnNeutral.classList.toggle('active-neutral', snap.mode === SWITCH_MODES.NEUTRAL);
    btnDischarge.classList.toggle('active-discharge', snap.mode === SWITCH_MODES.DISCHARGE);

    hdrStopwatch.textContent = formatStopwatch(snap.phaseElapsed);
    hdrNextLog.textContent =
      snap.mode === SWITCH_MODES.NEUTRAL
        ? 'En pausa'
        : `${snap.nextLogIn.toFixed(1)} s`;
    hdrVoltages.textContent = `${snap.Vc.toFixed(2)} / ${snap.Vr.toFixed(2)} V`;
    hdrTau.textContent = formatDurationAuto(snap.tau);

    ctrlI.textContent = formatCurrentAuto(snap.i_A);
    ctrlI.style.color = snap.i_A < -1e-15 ? '#fda4af' : snap.i_A > 1e-15 ? '#86efac' : '#94a3b8';
    ctrlQ.textContent = formatChargeAuto(snap.q_C);

    circuit.update(snap, dtReal);
    theory.update(snap);
    tables.render(engine.chargePhase.rows, engine.dischargePhase.rows);

    const now = performance.now();
    if (forceChart || now - lastChartDraw >= 45) {
      charts.update(engine.history, snap);
      lastChartDraw = now;
    }
  }

  // Bucle principal de simulación a 60 FPS
  let lastTimestamp = performance.now();
  function frame(now) {
    const dtReal = Math.min(0.1, (now - lastTimestamp) / 1000);
    lastTimestamp = now;

    if (engine.mode !== SWITCH_MODES.NEUTRAL) {
      const dtSim = dtReal * simSpeed;
      engine.step(dtSim);
      syncUI(dtReal, false);
    } else {
      // Mantiene responsividad visual sin avanzar tiempo simulado
      circuit.update(engine.getSnapshot(), dtReal);
    }

    requestAnimationFrame(frame);
  }

  syncUI(0, true);
  requestAnimationFrame(frame);
}

initApp();
