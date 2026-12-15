import katex from 'katex';
import 'katex/dist/katex.min.css';
import {
  SWITCH_MODES,
  formatStopwatch,
  formatDurationAuto,
  formatChargeAuto,
  formatCurrentAuto,
} from '../physics/rcEngine.js';

function renderMath(el, tex, displayMode = false) {
  if (!el) return;
  katex.render(tex, el, {
    displayMode,
    throwOnError: false,
    strict: false,
  });
}

export class TheoryPanel {
  constructor(container) {
    this.container = container;
    this.#buildMarkup();
    this.#renderStaticEquations();
    this.#cacheLiveElements();
  }

  #buildMarkup() {
    this.container.innerHTML = `
      <div class="theory-grid">
        <!-- Valores calculados en tiempo real -->
        <div class="theory-live-card">
          <div class="theory-subhead">
            <span class="dot-accent"></span>
            Parámetros Calculados en Tiempo Real
          </div>

          <div class="kpi-grid">
            <div class="kpi-box">
              <div class="kpi-label">Constante de tiempo (<span data-katex-inline="\\tau = RC"></span>)</div>
              <div id="live-tau" class="kpi-value cyan">400.0 s</div>
              <div id="live-5tau" class="kpi-sub">5τ = 2000.0 s (99.3%)</div>
            </div>

            <div class="kpi-box">
              <div class="kpi-label">Carga máxima (<span data-katex-inline="q_f = C \\cdot V"></span>)</div>
              <div id="live-qf" class="kpi-value violet">20.00 mC</div>
              <div id="live-qf-uc" class="kpi-sub">20 000 µC</div>
            </div>

            <div class="kpi-box">
              <div class="kpi-label">Corriente inicial (<span data-katex-inline="i_0 = V / R"></span>)</div>
              <div id="live-i0" class="kpi-value green">0.0500 mA</div>
              <div id="live-i0-ua" class="kpi-sub">50.0 µA</div>
            </div>

            <div class="kpi-box">
              <div class="kpi-label">Tiempo al 99% (<span data-katex-inline="t_{99\\%}"></span>)</div>
              <div id="live-t99" class="kpi-value amber">1842.1 s</div>
              <div id="live-t99-rem" class="kpi-sub">4.605 · τ</div>
            </div>
          </div>

          <!-- Barra de porcentaje de carga y hitos 63% / 37% -->
          <div class="charge-progress-card">
            <div class="charge-progress-header">
              <span>Nivel de carga del condensador (<span data-katex-inline="q / q_f"></span>)</span>
              <strong id="live-pct-text" class="mono">0.00%</strong>
            </div>
            <div class="progress-track">
              <div id="live-pct-bar" class="progress-fill" style="width: 0%"></div>
              <div class="progress-marker" style="left: 36.8%" title="36.8% (1τ en descarga)">
                <span>37%</span>
              </div>
              <div class="progress-marker" style="left: 63.2%" title="63.2% (1τ en carga)">
                <span>63%</span>
              </div>
              <div class="progress-marker" style="left: 99%" title="99% (4.605τ)">
                <span>99%</span>
              </div>
            </div>
            <div class="kirchhoff-bar">
              <span>Ley de Kirchhoff (<span data-katex-inline="V_R + V_C"></span>):</span>
              <span id="live-kirchhoff" class="mono">0.00 V + 0.00 V = 0.00 V</span>
            </div>
          </div>
        </div>

        <!-- Ecuaciones de Carga y Descarga renderizadas con KaTeX -->
        <div class="theory-equations-card">
          <div class="theory-subhead">
            <span class="dot-accent green"></span>
            Modelo Matemático Exacto del Circuito RC
          </div>

          <div class="eq-columns">
            <div id="eq-card-tau" class="eq-block">
              <h4>1. Constante de Tiempo y Hitos</h4>
              <div class="eq-math" data-katex-block="\\tau = R \\cdot C \\qquad t_{99\\%} = -\\ln(0.01)\\,RC \\approx 4.605\\,RC"></div>
              <p class="eq-note">
                En <strong>carga</strong> ($t = \\tau$), el capacitor alcanza el <strong>63.2%</strong> de $V$.
                En <strong>descarga</strong> ($t = \\tau$), cae al <strong>36.8%</strong> de su voltaje inicial.
              </p>
              <div id="live-tau-targets" class="eq-live-note mono">
                En τ: Vc(carga) = 6.32 V · Vc(descarga) = 3.68 V
              </div>
            </div>

            <div id="eq-card-charge" class="eq-block">
              <h4>2. Proceso de Carga (Conmutador en <code>a</code>)</h4>
              <div class="eq-math" data-katex-block="q(t) = q_f + (q_0 - q_f)e^{-t/\\tau} \\;\\xrightarrow{q_0=0}\\; C V\\left(1 - e^{-\\frac{t}{RC}}\\right)"></div>
              <div class="eq-math" data-katex-block="V_C(t) = \\frac{q(t)}{C}, \\quad V_R(t) = V - V_C(t) = i(t)R, \\quad i(t) = \\frac{V - V_C(t)}{R}"></div>
            </div>

            <div id="eq-card-discharge" class="eq-block">
              <h4>3. Proceso de Descarga (Conmutador en <code>b</code>, $V=0$)</h4>
              <div class="eq-math" data-katex-block="q(t) = q_0\\,e^{-\\frac{t}{RC}}, \\qquad V_C(t) = V_{C0}\\,e^{-\\frac{t}{RC}}"></div>
              <div class="eq-math" data-katex-block="i(t) = -i_0\\,e^{-\\frac{t}{RC}} = -\\frac{V_C(t)}{R}, \\qquad V_R(t) = i(t)R = -V_C(t)"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  #renderStaticEquations() {
    this.container.querySelectorAll('[data-katex-inline]').forEach((el) => {
      renderMath(el, el.getAttribute('data-katex-inline'), false);
    });
    this.container.querySelectorAll('[data-katex-block]').forEach((el) => {
      renderMath(el, el.getAttribute('data-katex-block'), true);
    });
    // Renderizar expresiones inline simples $...$ en eq-note
    this.container.querySelectorAll('.eq-note').forEach((note) => {
      note.innerHTML = note.innerHTML.replace(/\$([^$]+)\$/g, (_, tex) =>
        katex.renderToString(tex, { throwOnError: false })
      );
    });
    this.container.querySelectorAll('h4').forEach((h4) => {
      h4.innerHTML = h4.innerHTML.replace(/\$([^$]+)\$/g, (_, tex) =>
        katex.renderToString(tex, { throwOnError: false })
      );
    });
  }

  #cacheLiveElements() {
    const q = (id) => this.container.querySelector(`#${id}`);
    this.live = {
      tau: q('live-tau'),
      fiveTau: q('live-5tau'),
      qf: q('live-qf'),
      qfUc: q('live-qf-uc'),
      i0: q('live-i0'),
      i0Ua: q('live-i0-ua'),
      t99: q('live-t99'),
      t99Rem: q('live-t99-rem'),
      pctText: q('live-pct-text'),
      pctBar: q('live-pct-bar'),
      kirchhoff: q('live-kirchhoff'),
      tauTargets: q('live-tau-targets'),
      cardCharge: q('eq-card-charge'),
      cardDischarge: q('eq-card-discharge'),
    };
  }

  update(snapshot) {
    const {
      V,
      tau,
      t99,
      qf_C,
      qf_uC,
      i0_A,
      i0_uA,
      chargePercent,
      Vc,
      Vr,
      mode,
      remainingTo99,
    } = snapshot;

    this.live.tau.textContent = formatDurationAuto(tau);
    this.live.fiveTau.textContent = `5τ = ${formatDurationAuto(5 * tau)}`;

    this.live.qf.textContent = formatChargeAuto(qf_C);
    this.live.qfUc.textContent = `${qf_C.toExponential(3)} C (${Math.round(qf_uC).toLocaleString('es-ES')} µC)`;

    this.live.i0.textContent = formatCurrentAuto(i0_A, false);
    this.live.i0Ua.textContent = `${i0_uA >= 1 ? i0_uA.toFixed(1) : i0_uA.toExponential(2)} µA`;

    this.live.t99.textContent = formatDurationAuto(t99);
    if (remainingTo99 !== null) {
      this.live.t99Rem.textContent =
        remainingTo99 === 0
          ? '¡99% alcanzado!'
          : `Restante: ${formatDurationAuto(remainingTo99)}`;
    } else {
      this.live.t99Rem.textContent = `4.605 · τ`;
    }

    const pctClamped = Math.max(0, Math.min(100, chargePercent));
    this.live.pctText.textContent = `${chargePercent.toFixed(2)}%`;
    this.live.pctBar.style.width = `${pctClamped.toFixed(2)}%`;

    const sumV = Vr + Vc;
    const vrStr = Vr < 0 ? `(${Vr.toFixed(2)} V)` : `${Vr.toFixed(2)} V`;
    if (mode === SWITCH_MODES.CHARGE) {
      this.live.kirchhoff.textContent = `${vrStr} + ${Vc.toFixed(2)} V = ${sumV.toFixed(2)} V (= V fuente)`;
    } else if (mode === SWITCH_MODES.DISCHARGE) {
      this.live.kirchhoff.textContent = `${vrStr} + ${Vc.toFixed(2)} V = ${sumV.toFixed(2)} V (Lazo cerrado)`;
    } else {
      this.live.kirchhoff.textContent = `0.00 V + ${Vc.toFixed(2)} V (Circuito abierto)`;
    }

    const v63 = (0.63212 * V).toFixed(2);
    const v37 = (0.36788 * V).toFixed(2);
    this.live.tauTargets.textContent = `En t = τ (${formatDurationAuto(tau)}): Carga 63.2% = ${v63} V · Descarga 36.8% = ${v37} V`;

    this.live.cardCharge.classList.toggle('active-eq', mode === SWITCH_MODES.CHARGE);
    this.live.cardDischarge.classList.toggle('active-eq', mode === SWITCH_MODES.DISCHARGE);
  }
}
