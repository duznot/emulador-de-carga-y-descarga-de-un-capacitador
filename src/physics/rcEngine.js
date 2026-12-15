/**
 * Motor físico y matemático para el Emulador de Circuito RC (Carga y Descarga).
 * Utiliza solución analítica exponencial por pasos Δt para exactitud continua
 * sin error de discretización ni pérdida de estado al cambiar el conmutador.
 */

export const SWITCH_MODES = Object.freeze({
  CHARGE: 'charge',       // Posición superior (a)
  NEUTRAL: 'neutral',     // Posición neutra (abierto)
  DISCHARGE: 'discharge', // Posición inferior (b)
});

export const LOG_INTERVAL_S = 20;

export const RESISTANCE_UNITS = Object.freeze({
  Ohm: { key: 'Ohm', symbol: 'Ω', label: 'Ohmios (Ω)', factor: 1, min: 1, max: 1000, step: 1 },
  kOhm: { key: 'kOhm', symbol: 'kΩ', label: 'Kilohmios (kΩ)', factor: 1e3, min: 1, max: 1000, step: 1 },
  MOhm: { key: 'MOhm', symbol: 'MΩ', label: 'Megaohmios (MΩ)', factor: 1e6, min: 0.1, max: 100, step: 0.1 },
});

export const CAPACITANCE_UNITS = Object.freeze({
  pF: { key: 'pF', symbol: 'pF', label: 'Picofaradios (pF)', factor: 1e-12, min: 1, max: 1000, step: 1 },
  nF: { key: 'nF', symbol: 'nF', label: 'Nanofaradios (nF)', factor: 1e-9, min: 1, max: 1000, step: 1 },
  uF: { key: 'uF', symbol: 'µF', label: 'Microfaradios (µF)', factor: 1e-6, min: 1, max: 10000, step: 10 },
  mF: { key: 'mF', symbol: 'mF', label: 'Milifaradios (mF)', factor: 1e-3, min: 0.1, max: 1000, step: 0.1 },
  F: { key: 'F', symbol: 'F', label: 'Faradios (F)', factor: 1, min: 0.01, max: 10, step: 0.01 },
});

export function formatComponentValue(val, symbol) {
  const abs = Math.abs(val);
  let numStr;
  if (abs >= 100 || Number.isInteger(val)) {
    numStr = Number.isInteger(val) ? String(val) : val.toFixed(1);
  } else if (abs >= 1) {
    numStr = Number(val.toFixed(2)).toString();
  } else {
    numStr = Number(val.toFixed(3)).toString();
  }
  return `${numStr} ${symbol}`;
}

export function formatCurrentAuto(i_A, includeSign = true) {
  const abs = Math.abs(i_A);
  const sign = includeSign ? (i_A > 1e-15 ? '+' : i_A < -1e-15 ? '−' : '') : '';
  if (abs < 1e-12) return '0.000 mA';
  if (abs >= 1) return `${sign}${abs.toFixed(3)} A`;
  if (abs >= 1e-3) return `${sign}${(abs * 1e3).toFixed(3)} mA`;
  if (abs >= 1e-6) return `${sign}${(abs * 1e6).toFixed(2)} µA`;
  if (abs >= 1e-9) return `${sign}${(abs * 1e9).toFixed(2)} nA`;
  return `${sign}${(abs * 1e12).toFixed(2)} pA`;
}

export function formatChargeAuto(q_C) {
  const abs = Math.abs(q_C);
  if (abs < 1e-15) return '0.000 mC';
  if (abs >= 1) return `${q_C.toFixed(3)} C`;
  if (abs >= 1e-3) return `${(q_C * 1e3).toFixed(3)} mC`;
  if (abs >= 1e-6) return `${(q_C * 1e6).toFixed(2)} µC`;
  if (abs >= 1e-9) return `${(q_C * 1e9).toFixed(2)} nC`;
  return `${(q_C * 1e12).toFixed(2)} pC`;
}

export function formatDurationAuto(seconds) {
  const s = Math.max(0, seconds);
  if (s === 0) return '0 s';
  if (s < 1e-3) return `${(s * 1e6).toFixed(2)} µs`;
  if (s < 1) return `${(s * 1e3).toFixed(2)} ms`;
  if (s < 600) return `${s.toFixed(1)} s`;
  if (s < 7200) return `${s.toFixed(0)} s (${(s / 60).toFixed(1)} min)`;
  return `${s.toFixed(0)} s (${(s / 3600).toFixed(2)} h)`;
}

/**
 * Formatea un tiempo en segundos al formato de cronómetro de práctica:
 * 0 s, 20 s, 40 s, 1', 1' 20'', 2', ...
 */
export function formatLabTime(totalSeconds) {
  const rounded = Math.round(totalSeconds);
  if (rounded < 60) {
    return `${rounded} s`;
  }
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  if (secs === 0) {
    return `${mins}'`;
  }
  return `${mins}' ${secs}''`;
}

/**
 * Formatea tiempo continuo para el cronómetro digital en vivo.
 */
export function formatStopwatch(seconds) {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const secStr = secs.toFixed(1).padStart(4, '0');
  if (mins === 0) {
    return `${secStr} s`;
  }
  return `${String(mins).padStart(2, '0')}' ${secStr}''`;
}

function createPhaseState() {
  return {
    started: false,
    elapsed: 0,
    nextLogTime: 0,
    startGlobalTime: 0,
    initialVc: 0,
    rows: [],
  };
}

export class RCEngine {
  constructor(options = {}) {
    // Parámetros por defecto según guía de laboratorio: V=10V, R=200kΩ, C=2000µF -> τ = 400 s
    this.V = options.V ?? 10;          // Voltios [1, 50]

    this.R_unit = options.R_unit && RESISTANCE_UNITS[options.R_unit] ? options.R_unit : 'kOhm';
    if (typeof options.R_Ohm === 'number') {
      this.R_Ohm = Math.max(0.1, options.R_Ohm);
      this.R_value = this.R_Ohm / RESISTANCE_UNITS[this.R_unit].factor;
    } else if (typeof options.R_kOhm === 'number') {
      this.R_unit = 'kOhm';
      this.R_value = options.R_kOhm;
      this.R_Ohm = this.R_value * 1e3;
    } else {
      this.R_value = options.R_value ?? 200;
      this.R_Ohm = this.R_value * RESISTANCE_UNITS[this.R_unit].factor;
    }

    this.C_unit = options.C_unit && CAPACITANCE_UNITS[options.C_unit] ? options.C_unit : 'uF';
    if (typeof options.C_F === 'number') {
      this.C_F = Math.max(1e-13, options.C_F);
      this.C_value = this.C_F / CAPACITANCE_UNITS[this.C_unit].factor;
    } else if (typeof options.C_uF === 'number') {
      this.C_unit = 'uF';
      this.C_value = options.C_uF;
      this.C_F = this.C_value * 1e-6;
    } else {
      this.C_value = options.C_value ?? 2000;
      this.C_F = this.C_value * CAPACITANCE_UNITS[this.C_unit].factor;
    }

    this.mode = SWITCH_MODES.NEUTRAL;
    this.lastActiveMode = null;

    // Estado físico fundamental: carga q en Coulombs
    this.q_C = 0;

    // Tiempos simulados (segundos)
    this.tGlobal = 0;

    // Fases de registro (Tablas 1 y 2)
    this.chargePhase = createPhaseState();
    this.dischargePhase = createPhaseState();

    // Historial para gráficas en tiempo real
    this.history = [];
    this.lastChartSampleTime = -Infinity;
    this.maxHistoryPoints = 2400;

    // Callbacks de notificación
    this.onDataLogged = options.onDataLogged ?? null;
  }

  /** Resistencia en Ohmios */
  get R() {
    return this.R_Ohm;
  }

  /** Capacitancia en Faradios */
  get C() {
    return this.C_F;
  }

  /** Compatibilidad en kΩ */
  get R_kOhm() {
    return this.R_Ohm / 1e3;
  }

  /** Compatibilidad en µF */
  get C_uF() {
    return this.C_F * 1e6;
  }

  /** Constante de tiempo τ = R·C en segundos */
  get tau() {
    return this.R * this.C;
  }

  /** Carga final de equilibrio q_f = C·V en Coulombs */
  get qf_C() {
    return this.C * this.V;
  }

  /** Corriente inicial máxima i_0 = V/R en Amperios */
  get i0_A() {
    return this.V / this.R;
  }

  /** Tiempo teórico para alcanzar el 99% de carga: -ln(0.01) * τ */
  get t99() {
    return -Math.log(0.01) * this.tau;
  }

  /** Voltaje actual en el condensador V_C = q / C */
  get Vc() {
    return this.q_C / this.C;
  }

  /** Voltaje actual en la resistencia V_R (según posición del conmutador) */
  get Vr() {
    if (this.mode === SWITCH_MODES.CHARGE) {
      return this.V - this.Vc;
    }
    if (this.mode === SWITCH_MODES.DISCHARGE) {
      return -this.Vc;
    }
    return 0;
  }

  /** Corriente instantánea i = V_R / R en Amperios (+ carga, - descarga) */
  get current_A() {
    return this.Vr / this.R;
  }

  /** Instantánea completa del estado eléctrico actual */
  getSnapshot() {
    const Vc = this.Vc;
    const Vr = this.Vr;
    const i_A = this.current_A;
    const q_C = this.q_C;
    const qf_C = this.qf_C;
    const chargeRatio = qf_C > 0 ? q_C / qf_C : 0;

    let activePhase = null;
    if (this.mode === SWITCH_MODES.CHARGE) {
      activePhase = this.chargePhase;
    } else if (this.mode === SWITCH_MODES.DISCHARGE) {
      activePhase = this.dischargePhase;
    } else if (this.lastActiveMode === SWITCH_MODES.CHARGE) {
      activePhase = this.chargePhase;
    } else if (this.lastActiveMode === SWITCH_MODES.DISCHARGE) {
      activePhase = this.dischargePhase;
    }

    const phaseElapsed = activePhase ? activePhase.elapsed : 0;
    const nextLogIn = activePhase && activePhase.started
      ? Math.max(0, activePhase.nextLogTime - activePhase.elapsed)
      : LOG_INTERVAL_S;

    // Tiempo estimado restante al 99% de carga (en modo carga cuando Vc < 0.99*V)
    let remainingTo99 = null;
    if (this.mode === SWITCH_MODES.CHARGE && this.V > 0) {
      const targetVc = 0.99 * this.V;
      if (Vc < targetVc) {
        const ratio = (this.V - targetVc) / (this.V - Vc);
        remainingTo99 = Math.max(0, -this.tau * Math.log(ratio));
      } else {
        remainingTo99 = 0;
      }
    }

    const rMeta = RESISTANCE_UNITS[this.R_unit];
    const cMeta = CAPACITANCE_UNITS[this.C_unit];

    return {
      V: this.V,
      R_kOhm: this.R_kOhm,
      C_uF: this.C_uF,
      R_Ohm: this.R_Ohm,
      C_F: this.C_F,
      R_unit: this.R_unit,
      R_unitSymbol: rMeta.symbol,
      R_value: this.R_value,
      R_label: formatComponentValue(this.R_value, rMeta.symbol),
      C_unit: this.C_unit,
      C_unitSymbol: cMeta.symbol,
      C_value: this.C_value,
      C_label: formatComponentValue(this.C_value, cMeta.symbol),
      R: this.R,
      C: this.C,
      tau: this.tau,
      t99: this.t99,
      qf_C,
      qf_mC: qf_C * 1e3,
      qf_uC: qf_C * 1e6,
      i0_A: this.i0_A,
      i0_mA: this.i0_A * 1e3,
      i0_uA: this.i0_A * 1e6,
      mode: this.mode,
      lastActiveMode: this.lastActiveMode,
      tGlobal: this.tGlobal,
      phaseElapsed,
      nextLogIn,
      Vc,
      Vr,
      i_A,
      i_mA: i_A * 1e3,
      i_uA: i_A * 1e6,
      q_C,
      q_mC: q_C * 1e3,
      q_uC: q_C * 1e6,
      chargeRatio,
      chargePercent: chargeRatio * 100,
      remainingTo99,
      activeMarkerBaseTime: activePhase && activePhase.started ? activePhase.startGlobalTime : 0,
    };
  }

  setParameters({ V, R_kOhm, C_uF, R_unit, R_value, C_unit, C_value }) {
    if (typeof V === 'number' && Number.isFinite(V)) {
      this.V = Math.min(50, Math.max(1, V));
    }

    if (R_unit && RESISTANCE_UNITS[R_unit]) {
      this.R_unit = R_unit;
    }
    if (typeof R_value === 'number' && Number.isFinite(R_value) && R_value > 0) {
      const meta = RESISTANCE_UNITS[this.R_unit];
      this.R_value = Math.min(meta.max, Math.max(meta.min, R_value));
      this.R_Ohm = this.R_value * meta.factor;
    } else if (typeof R_kOhm === 'number' && Number.isFinite(R_kOhm) && R_kOhm > 0) {
      this.R_unit = 'kOhm';
      this.R_value = Math.min(1000, Math.max(0.001, R_kOhm));
      this.R_Ohm = this.R_value * 1e3;
    }

    if (C_unit && CAPACITANCE_UNITS[C_unit]) {
      this.C_unit = C_unit;
    }
    if (typeof C_value === 'number' && Number.isFinite(C_value) && C_value > 0) {
      // Conservamos la carga q_C existente al variar la capacitancia
      const meta = CAPACITANCE_UNITS[this.C_unit];
      this.C_value = Math.min(meta.max, Math.max(meta.min, C_value));
      this.C_F = this.C_value * meta.factor;
    } else if (typeof C_uF === 'number' && Number.isFinite(C_uF) && C_uF > 0) {
      this.C_unit = 'uF';
      this.C_value = Math.min(10000, Math.max(0.001, C_uF));
      this.C_F = this.C_value * 1e-6;
    }
  }
//casi que no paso electro al fin despues de 12 intentos 
// y 5 años viendo electro seguido logre pasar gracias a esto siiiiiiiii
  /**
   * Cambia la posición del conmutador S ('charge', 'neutral', 'discharge').
   * Maneja transiciones continuas desde q0 y discontinuidades exactas en gráficas.
   */
  setSwitchMode(newMode) {
    if (!Object.values(SWITCH_MODES).includes(newMode) || newMode === this.mode) {
      return;
    }

    // Registrar punto previo exacto en la gráfica para dibujar el salto escalón en Vr e i
    if (this.history.length > 0) {
      this.#pushChartPoint(true);
    }

    this.mode = newMode;

    if (newMode === SWITCH_MODES.CHARGE) {
      if (this.lastActiveMode !== SWITCH_MODES.CHARGE || !this.chargePhase.started) {
        this.chargePhase = {
          started: true,
          elapsed: 0,
          nextLogTime: 0,
          startGlobalTime: this.tGlobal,
          initialVc: this.Vc,
          rows: [],
        };
        this.#logCurrentRow('charge');
        this.chargePhase.nextLogTime = LOG_INTERVAL_S;
      }
      this.lastActiveMode = SWITCH_MODES.CHARGE;
    } else if (newMode === SWITCH_MODES.DISCHARGE) {
      if (this.lastActiveMode !== SWITCH_MODES.DISCHARGE || !this.dischargePhase.started) {
        this.dischargePhase = {
          started: true,
          elapsed: 0,
          nextLogTime: 0,
          startGlobalTime: this.tGlobal,
          initialVc: this.Vc,
          rows: [],
        };
        this.#logCurrentRow('discharge');
        this.dischargePhase.nextLogTime = LOG_INTERVAL_S;
      }
      this.lastActiveMode = SWITCH_MODES.DISCHARGE;
    }

    // Registrar punto posterior inmediato tras conmutar
    this.#pushChartPoint(true);
  }

  /**
   * Carga el condensador al 100% instantáneamente (Vc = V, q = C·V).
   * Permite iniciar directamente pruebas de descarga desde carga completa.
   */
  chargeInstantFull() {
    if (this.history.length > 0) {
      this.#pushChartPoint(true);
    }
    this.q_C = this.C * this.V;
    // Reiniciamos la referencia de fase para que el próximo cambio a descarga comience Tabla 2 en 0 s
    this.lastActiveMode = null;
    if (this.mode === SWITCH_MODES.CHARGE) {
      this.chargePhase = {
        started: true,
        elapsed: 0,
        nextLogTime: LOG_INTERVAL_S,
        startGlobalTime: this.tGlobal,
        initialVc: this.Vc,
        rows: [this.#buildRowObject(0)],
      };
      this.lastActiveMode = SWITCH_MODES.CHARGE;
      if (this.onDataLogged) this.onDataLogged('charge');
    }
    this.#pushChartPoint(true);
  }

  /**
   * Reinicia el experimento completo y descarga el capacitor a 0 V.
   */
  resetAll() {
    this.mode = SWITCH_MODES.NEUTRAL;
    this.lastActiveMode = null;
    this.q_C = 0;
    this.tGlobal = 0;
    this.chargePhase = createPhaseState();
    this.dischargePhase = createPhaseState();
    this.history = [];
    this.lastChartSampleTime = -Infinity;
  }

  /**
   * Limpia únicamente las gráficas manteniendo el estado físico actual.
   */
  clearCharts() {
    this.history = [];
    this.lastChartSampleTime = -Infinity;
    if (this.mode !== SWITCH_MODES.NEUTRAL) {
      this.#pushChartPoint(true);
    }
  }

  /**
   * Limpia una tabla específica ('charge' o 'discharge').
   */
  clearTable(type) {
    if (type === 'charge') {
      this.chargePhase.rows = [];
    } else if (type === 'discharge') {
      this.dischargePhase.rows = [];
    }
  }

  /**
   * Avanza la simulación un paso de tiempo simulado dt (en segundos).
   * Subdivide en los múltiplos exactos de 20 s para registrar datos sin error temporal.
   */
  step(dt) {
    if (dt <= 0 || this.mode === SWITCH_MODES.NEUTRAL) {
      return;
    }

    const activeType = this.mode === SWITCH_MODES.CHARGE ? 'charge' : 'discharge';
    const phase = activeType === 'charge' ? this.chargePhase : this.dischargePhase;

    let remaining = dt;
    // Evitar bucles excesivos si dt es enorme
    let safety = 0;
    while (remaining > 1e-9 && safety < 500) {
      safety++;
      const timeToNextLog = phase.nextLogTime - phase.elapsed;

      if (timeToNextLog <= remaining + 1e-9 && timeToNextLog >= 0) {
        const subDt = Math.max(0, timeToNextLog);
        this.#integrateExact(subDt);
        this.tGlobal += subDt;
        phase.elapsed = phase.nextLogTime;
        this.#logCurrentRow(activeType);
        phase.nextLogTime += LOG_INTERVAL_S;
        remaining -= subDt;
      } else {
        this.#integrateExact(remaining);
        this.tGlobal += remaining;
        phase.elapsed += remaining;
        remaining = 0;
      }
    }

    // Muestreo adaptativo para las gráficas (resolución alta cerca de cambios y suave en mesetas)
    const minSampleInterval = Math.max(1e-6, Math.min(2.0, this.tau / 120));
    if (this.tGlobal - this.lastChartSampleTime >= minSampleInterval) {
      this.#pushChartPoint(false);
    }
  }

  /**
   * Integración analítica exacta sobre un intervalo dt:
   * Carga:    q(t+dt) = q_f + (q(t) - q_f) * exp(-dt / τ)
   * Descarga: q(t+dt) = q(t) * exp(-dt / τ)
   */
  #integrateExact(dt) {
    if (dt <= 0) return;
    const decay = Math.exp(-dt / this.tau);
    if (this.mode === SWITCH_MODES.CHARGE) {
      const qf = this.qf_C;
      this.q_C = qf + (this.q_C - qf) * decay;
    } else if (this.mode === SWITCH_MODES.DISCHARGE) {
      this.q_C = this.q_C * decay;
      if (this.q_C < 1e-18) this.q_C = 0;
    }
  }

  #buildRowObject(phaseSeconds) {
    const Vc = this.Vc;
    const Vr = this.Vr;
    const i_mA = (Vr / this.R) * 1e3;
    const q_mC = this.q_C * 1e3;
    return {
      timeS: Math.round(phaseSeconds),
      timeLabel: formatLabTime(phaseSeconds),
      Vr,
      Vc,
      i_mA,
      q_mC,
      isTau: Math.abs(phaseSeconds - this.tau) < LOG_INTERVAL_S / 2 && phaseSeconds > 0,
    };
  }

  #logCurrentRow(type) {
    const phase = type === 'charge' ? this.chargePhase : this.dischargePhase;
    // Evitar duplicados en el mismo segundo
    const tRounded = Math.round(phase.elapsed);
    const last = phase.rows[phase.rows.length - 1];
    if (last && last.timeS === tRounded) return;

    phase.rows.push(this.#buildRowObject(tRounded));
    if (this.onDataLogged) {
      this.onDataLogged(type);
    }
  }

  #pushChartPoint(force = false) {
    if (!force && this.history.length > 0) {
      const lastT = this.history[this.history.length - 1].t;
      if (Math.abs(this.tGlobal - lastT) < 1e-6) return;
    }

    this.history.push({
      t: this.tGlobal,
      Vc: this.Vc,
      Vr: this.Vr,
      q_C: this.q_C,
      q_mC: this.q_C * 1e3,
      i_A: this.current_A,
      i_mA: this.current_A * 1e3,
    });
    this.lastChartSampleTime = this.tGlobal;

    // Compactación suave si supera maxHistoryPoints (conservando puntos pares e impares recientes)
    if (this.history.length > this.maxHistoryPoints) {
      const keepRecent = 400;
      const head = this.history.slice(0, this.history.length - keepRecent);
      const tail = this.history.slice(this.history.length - keepRecent);
      const thinned = head.filter((_, idx) => idx % 2 === 0 || idx === head.length - 1);
      this.history = thinned.concat(tail);
    }
  }
}
