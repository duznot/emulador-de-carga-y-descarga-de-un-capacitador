import { SWITCH_MODES, formatCurrentAuto } from '../physics/rcEngine.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Renderiza y controla el circuito esquemático SVG dinámico e interactivo.
 */
export class CircuitSchematic {
  constructor(container, { onSwitchChange }) {
    this.container = container;
    this.onSwitchChange = onSwitchChange;

    this.particleCount = 16;
    this.particleOffset = 0;
    this.currentSnapshot = null;

    this.#buildMarkup();
    this.#cacheElements();
    this.#bindEvents();
  }

  #buildMarkup() {
    this.container.innerHTML = `
      <svg class="circuit-svg" viewBox="0 0 760 390" role="img" aria-label="Esquema interactivo del circuito RC">
        <defs>
          <filter id="glow-cyan" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="glow-amber" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="cap-fill-grad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#00e5ff" stop-opacity="0.15" />
            <stop offset="100%" stop-color="#00e5ff" stop-opacity="0.72" />
          </linearGradient>
        </defs>

        <!-- Cuadrícula sutil de laboratorio Unipamplona -->
        <pattern id="lab-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(218, 218, 218, 0.07)" stroke-width="1" />
        </pattern>
        <rect x="0" y="0" width="760" height="390" fill="#031122" rx="12" />
        <rect x="0" y="0" width="760" height="390" fill="url(#lab-grid)" rx="12" />

        <!-- Cables base (inactivos) -->
        <g class="wires-base" stroke="#3c5a7c" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <!-- Rama de fuente V hasta terminal a -->
          <path d="M 110 170 L 110 80 L 210 80" />
          <!-- Rama inferior desde - de V hasta condensador -->
          <path d="M 110 240 L 110 325 L 590 325" />
          <!-- Rama de terminal b hasta bus inferior -->
          <path d="M 210 180 L 210 325" />
          <!-- Rama superior desde pivote de S hasta resistencia R y condensador C -->
          <path d="M 295 130 L 295 80 L 348 80" />
          <path d="M 462 80 L 590 80 L 590 172" />
          <!-- Rama inferior desde placa inferior de C hasta bus inferior -->
          <path d="M 590 228 L 590 325" />
        </g>

        <!-- Resaltado dinámico del lazo activo -->
        <path id="active-loop-charge"
          d="M 110 170 L 110 80 L 210 80 L 295 130 L 295 80 L 348 80 M 462 80 L 590 80 L 590 172 M 590 228 L 590 325 L 110 325 L 110 240"
          fill="none" stroke="#22c55e" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" opacity="0" />

        <path id="active-loop-discharge"
          d="M 590 172 L 590 80 L 462 80 M 348 80 L 295 80 L 295 130 L 210 180 L 210 325 L 590 325 L 590 228"
          fill="none" stroke="#e05252" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" opacity="0" />

        <!-- Trayectorias geométricas continuas para partículas de corriente -->
        <path id="path-charge-particles"
          d="M 110 170 L 110 80 L 210 80 L 295 130 L 295 80 L 590 80 L 590 325 L 110 325 Z"
          fill="none" stroke="none" />
        <path id="path-discharge-particles"
          d="M 590 228 L 590 80 L 295 80 L 295 130 L 210 180 L 210 325 L 590 325 Z"
          fill="none" stroke="none" />

        <!-- Nodos de conexión -->
        <g fill="#64748b">
          <circle cx="210" cy="325" r="4.5" />
          <circle cx="332" cy="80" r="4" />
          <circle cx="478" cy="80" r="4" />
          <circle cx="590" cy="130" r="4" />
          <circle cx="590" cy="272" r="4" />
        </g>

        <!-- Fuente de alimentación (ε / V) -->
        <g id="component-source">
          <rect x="64" y="168" width="92" height="74" rx="8" fill="#041933" stroke="#dadada" stroke-opacity="0.32" stroke-width="1.5" />
          <!-- Placas batería DC -->
          <line x1="86" y1="194" x2="134" y2="194" stroke="#38bdf8" stroke-width="4" stroke-linecap="round" />
          <line x1="97" y1="205" x2="123" y2="205" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round" />
          <line x1="86" y1="216" x2="134" y2="216" stroke="#38bdf8" stroke-width="4" stroke-linecap="round" />
          <line x1="97" y1="227" x2="123" y2="227" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round" />
          <!-- Polaridad + y - -->
          <text x="128" y="185" fill="#22c55e" font-size="16" font-weight="700" font-family="monospace">+</text>
          <text x="128" y="238" fill="#fb7185" font-size="17" font-weight="700" font-family="monospace">−</text>
          <!-- Etiqueta fuente -->
          <text x="54" y="198" text-anchor="end" fill="#94a3b8" font-size="12" font-weight="600">Fuente ε</text>
          <text id="svg-source-val" x="54" y="217" text-anchor="end" fill="#e2e8f0" font-size="14" font-weight="700" font-family="monospace">10.0 V</text>
        </g>

        <!-- Conmutador S (3 estados interactivos) -->
        <g id="component-switch">
          <rect x="164" y="54" width="148" height="152" rx="10" fill="rgba(0, 51, 102, 0.42)" stroke="rgba(218, 218, 218, 0.35)" stroke-width="1.5" stroke-dasharray="4 3" />
          <text x="238" y="46" text-anchor="middle" fill="#cbd5e1" font-size="12" font-weight="600">Conmutador S (clic para cambiar)</text>

          <!-- Terminales a, N, b -->
          <g class="switch-target" data-switch-mode="${SWITCH_MODES.CHARGE}" style="cursor: pointer;">
            <rect x="168" y="63" width="66" height="32" rx="6" fill="transparent" />
            <circle id="sw-dot-charge" cx="210" cy="80" r="6" fill="#0f172a" stroke="#22c55e" stroke-width="2.5" />
            <text x="195" y="84" text-anchor="end" fill="#4ade80" font-size="13" font-weight="700" font-family="monospace">a</text>
            <text x="174" y="72" fill="#86efac" font-size="9.5" font-weight="600">CARGA</text>
          </g>

          <g class="switch-target" data-switch-mode="${SWITCH_MODES.NEUTRAL}" style="cursor: pointer;">
            <rect x="168" y="114" width="76" height="32" rx="6" fill="transparent" />
            <circle id="sw-dot-neutral" cx="222" cy="130" r="5" fill="#0f172a" stroke="#94a3b8" stroke-width="2" />
            <text x="204" y="134" text-anchor="end" fill="#cbd5e1" font-size="11.5" font-weight="700" font-family="monospace">N</text>
            <text x="174" y="123" fill="#94a3b8" font-size="9" font-weight="600">ABIERTO</text>
          </g>

          <g class="switch-target" data-switch-mode="${SWITCH_MODES.DISCHARGE}" style="cursor: pointer;">
            <rect x="168" y="164" width="76" height="34" rx="6" fill="transparent" />
            <circle id="sw-dot-discharge" cx="210" cy="180" r="6" fill="#0f172a" stroke="#fb7185" stroke-width="2.5" />
            <text x="195" y="184" text-anchor="end" fill="#fda4af" font-size="13" font-weight="700" font-family="monospace">b</text>
            <text x="174" y="196" fill="#fda4af" font-size="9.5" font-weight="600">DESCARGA</text>
          </g>

          <!-- Brazo móvil del conmutador -->
          <line id="switch-lever" x1="295" y1="130" x2="225" y2="130" stroke="#e2e8f0" stroke-width="4.5" stroke-linecap="round" style="cursor: pointer;" />
          <circle cx="295" cy="130" r="5.5" fill="#38bdf8" stroke="#0f172a" stroke-width="2" />
        </g>

        <!-- Voltímetro VR en paralelo sobre la resistencia R -->
        <g id="voltmeter-vr">
          <!-- Cables de sonda -->
          <polyline points="332,80 332,32 349,32" fill="none" stroke="#ffab00" stroke-width="1.8" stroke-dasharray="3 2" opacity="0.85" />
          <polyline points="478,80 478,32 461,32" fill="none" stroke="#ffab00" stroke-width="1.8" stroke-dasharray="3 2" opacity="0.85" />
          <text x="339" y="45" fill="#ffab00" font-size="11" font-weight="700">+</text>
          <text x="466" y="45" fill="#94a3b8" font-size="12" font-weight="700">−</text>
          <!-- Cuerpo del instrumento -->
          <rect x="349" y="10" width="112" height="44" rx="8" fill="#09111e" stroke="#ffab00" stroke-width="2" />
          <text x="357" y="25" fill="#fcd34d" font-size="10.5" font-weight="700">VOLTÍMETRO V_R</text>
          <text id="svg-vr-val" x="405" y="45" text-anchor="middle" fill="#ffab00" font-size="15" font-weight="700" font-family="monospace">0.00 V</text>
        </g>

        <!-- Resistencia R -->
        <g id="component-resistor">
          <rect x="346" y="64" width="118" height="32" rx="6" fill="#0b1220" opacity="0.85" />
          <path d="M 348 80 L 357 80 L 363 68 L 374 92 L 385 68 L 396 92 L 407 68 L 418 92 L 429 68 L 440 92 L 446 80 L 462 80"
            fill="none" stroke="#f59e0b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
          <text x="405" y="114" text-anchor="middle" fill="#cbd5e1" font-size="12" font-weight="600">
            Resistencia R = <tspan id="svg-r-val" fill="#fcd34d" font-family="monospace" font-weight="700">200 kΩ</tspan>
          </text>
        </g>

        <!-- Condensador C con relleno visual proporcional a la carga -->
        <g id="component-capacitor">
          <!-- Cámara dieléctrica de carga visual -->
          <rect x="546" y="172" width="88" height="56" rx="4" fill="#070d18" stroke="#1e293b" stroke-width="1" />
          <!-- Relleno dinámico desde abajo hacia arriba -->
          <rect id="cap-charge-fill" x="547" y="227" width="86" height="0" rx="2" fill="url(#cap-fill-grad)" />
          <!-- Líneas de campo eléctrico sutiles -->
          <g id="cap-field-lines" stroke="#00e5ff" stroke-width="1.2" stroke-dasharray="3 3" opacity="0">
            <line x1="564" y1="179" x2="564" y2="221" />
            <line x1="590" y1="179" x2="590" y2="221" />
            <line x1="616" y1="179" x2="616" y2="221" />
          </g>
          <!-- Placa superior (+) -->
          <line id="cap-plate-top" x1="544" y1="172" x2="636" y2="172" stroke="#00e5ff" stroke-width="5.5" stroke-linecap="round" />
          <!-- Placa inferior (-) -->
          <line id="cap-plate-bot" x1="544" y1="228" x2="636" y2="228" stroke="#64748b" stroke-width="5.5" stroke-linecap="round" />

          <!-- Indicadores + y - en las placas -->
          <text id="cap-signs-pos" x="590" y="164" text-anchor="middle" fill="#00e5ff" font-size="12" font-weight="700" font-family="monospace" opacity="0">+ + + +</text>
          <text id="cap-signs-neg" x="590" y="244" text-anchor="middle" fill="#94a3b8" font-size="12" font-weight="700" font-family="monospace" opacity="0">− − − −</text>

          <!-- Porcentaje en el centro del capacitor -->
          <text id="svg-cap-pct" x="590" y="205" text-anchor="middle" fill="#e2e8f0" font-size="13" font-weight="700" font-family="monospace">0.0%</text>

          <!-- Etiqueta C -->
          <text x="536" y="196" text-anchor="end" fill="#cbd5e1" font-size="12" font-weight="600">Condensador C</text>
          <text id="svg-c-val" x="536" y="214" text-anchor="end" fill="#67e8f9" font-size="13" font-weight="700" font-family="monospace">2000 µF</text>
        </g>

        <!-- Voltímetro VC en paralelo al condensador C -->
        <g id="voltmeter-vc">
          <polyline points="590,130 688,130 688,175" fill="none" stroke="#00e5ff" stroke-width="1.8" stroke-dasharray="3 2" opacity="0.85" />
          <polyline points="590,272 688,272 688,225" fill="none" stroke="#00e5ff" stroke-width="1.8" stroke-dasharray="3 2" opacity="0.85" />
          <text x="696" y="167" fill="#00e5ff" font-size="12" font-weight="700">+</text>
          <text x="696" y="242" fill="#94a3b8" font-size="13" font-weight="700">−</text>
          <rect x="630" y="175" width="116" height="50" rx="8" fill="#09111e" stroke="#00e5ff" stroke-width="2" />
          <text x="688" y="193" text-anchor="middle" fill="#67e8f9" font-size="10.5" font-weight="700">VOLTÍMETRO V_C</text>
          <text id="svg-vc-val" x="688" y="215" text-anchor="middle" fill="#00e5ff" font-size="15.5" font-weight="700" font-family="monospace">0.00 V</text>
        </g>

        <!-- Indicador digital de corriente i y sentido en el bus inferior -->
        <g id="current-indicator">
          <rect x="265" y="342" width="270" height="32" rx="16" fill="#041933" stroke="rgba(218, 218, 218, 0.35)" stroke-width="1.5" />
          <text id="svg-current-badge" x="400" y="362" text-anchor="middle" fill="#94a3b8" font-size="13" font-weight="700" font-family="monospace">
            i = 0.000 mA (Circuito abierto)
          </text>
        </g>

        <!-- Capa de partículas animadas -->
        <g id="particles-layer"></g>
      </svg>
    `;
  }

  #cacheElements() {
    const q = (sel) => this.container.querySelector(sel);
    this.el = {
      svg: q('.circuit-svg'),
      loopCharge: q('#active-loop-charge'),
      loopDischarge: q('#active-loop-discharge'),
      pathCharge: q('#path-charge-particles'),
      pathDischarge: q('#path-discharge-particles'),
      lever: q('#switch-lever'),
      dotCharge: q('#sw-dot-charge'),
      dotNeutral: q('#sw-dot-neutral'),
      dotDischarge: q('#sw-dot-discharge'),
      sourceVal: q('#svg-source-val'),
      rVal: q('#svg-r-val'),
      cVal: q('#svg-c-val'),
      vrVal: q('#svg-vr-val'),
      vcVal: q('#svg-vc-val'),
      capFill: q('#cap-charge-fill'),
      capFieldLines: q('#cap-field-lines'),
      capPlateTop: q('#cap-plate-top'),
      capSignsPos: q('#cap-signs-pos'),
      capSignsNeg: q('#cap-signs-neg'),
      capPct: q('#svg-cap-pct'),
      currentBadge: q('#svg-current-badge'),
      particlesLayer: q('#particles-layer'),
    };

    // Crear nodos círculo para las partículas de corriente
    this.particles = [];
    for (let i = 0; i < this.particleCount; i++) {
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('r', '4.2');
      circle.setAttribute('opacity', '0');
      this.el.particlesLayer.appendChild(circle);
      this.particles.push(circle);
    }

    this.chargePathLength = this.el.pathCharge.getTotalLength();
    this.dischargePathLength = this.el.pathDischarge.getTotalLength();
  }

  #bindEvents() {
    // Clic directo sobre los terminales a, N, b
    const targets = this.container.querySelectorAll('.switch-target');
    targets.forEach((target) => {
      target.addEventListener('click', (e) => {
        e.stopPropagation();
        const mode = target.getAttribute('data-switch-mode');
        if (mode && this.onSwitchChange) {
          this.onSwitchChange(mode);
        }
      });
    });

    // Clic sobre el brazo del conmutador: cicla a -> N -> b -> a
    this.el.lever.addEventListener('click', () => {
      if (!this.currentSnapshot || !this.onSwitchChange) return;
      const order = [SWITCH_MODES.CHARGE, SWITCH_MODES.NEUTRAL, SWITCH_MODES.DISCHARGE];
      const idx = order.indexOf(this.currentSnapshot.mode);
      const nextMode = order[(idx + 1) % order.length];
      this.onSwitchChange(nextMode);
    });
  }

  /**
   * Actualiza los valores mostrados y avanza la animación de partículas según dtReal (segundos reales).
   */
  update(snapshot, dtReal = 0) {
    this.currentSnapshot = snapshot;
    const { V, R_label, C_label, Vc, Vr, i_A, i0_A, mode, chargePercent } = snapshot;

    // Etiquetas de componentes
    this.el.sourceVal.textContent = `${V.toFixed(1)} V`;
    this.el.rVal.textContent = R_label;
    this.el.cVal.textContent = C_label;

    // Lecturas digitales de voltímetros
    const vrSign = Vr < -0.004 ? '−' : Vr > 0.004 ? '+' : '';
    this.el.vrVal.textContent = `${vrSign}${Math.abs(Vr).toFixed(2)} V`;
    this.el.vcVal.textContent = `${Vc.toFixed(2)} V`;

    // Posición del brazo del conmutador y lazos activos
    if (mode === SWITCH_MODES.CHARGE) {
      this.el.lever.setAttribute('x2', '210');
      this.el.lever.setAttribute('y2', '80');
      this.el.lever.setAttribute('stroke', '#4ade80');
      this.el.dotCharge.setAttribute('fill', '#22c55e');
      this.el.dotNeutral.setAttribute('fill', '#0f172a');
      this.el.dotDischarge.setAttribute('fill', '#0f172a');
      this.el.loopCharge.setAttribute('opacity', '0.85');
      this.el.loopDischarge.setAttribute('opacity', '0');
    } else if (mode === SWITCH_MODES.DISCHARGE) {
      this.el.lever.setAttribute('x2', '210');
      this.el.lever.setAttribute('y2', '180');
      this.el.lever.setAttribute('stroke', '#fda4af');
      this.el.dotCharge.setAttribute('fill', '#0f172a');
      this.el.dotNeutral.setAttribute('fill', '#0f172a');
      this.el.dotDischarge.setAttribute('fill', '#fb7185');
      this.el.loopCharge.setAttribute('opacity', '0');
      this.el.loopDischarge.setAttribute('opacity', '0.85');
    } else {
      this.el.lever.setAttribute('x2', '224');
      this.el.lever.setAttribute('y2', '130');
      this.el.lever.setAttribute('stroke', '#cbd5e1');
      this.el.dotCharge.setAttribute('fill', '#0f172a');
      this.el.dotNeutral.setAttribute('fill', '#94a3b8');
      this.el.dotDischarge.setAttribute('fill', '#0f172a');
      this.el.loopCharge.setAttribute('opacity', '0');
      this.el.loopDischarge.setAttribute('opacity', '0');
    }

    // Relleno visual del condensador proporcional a su porcentaje de carga (0% a 100%)
    const clampedRatio = Math.max(0, Math.min(1, chargePercent / 100));
    const maxFillH = 54;
    const fillH = clampedRatio * maxFillH;
    this.el.capFill.setAttribute('y', (227 - fillH).toFixed(2));
    this.el.capFill.setAttribute('height', fillH.toFixed(2));
    this.el.capFieldLines.setAttribute('opacity', (clampedRatio * 0.65).toFixed(2));
    this.el.capSignsPos.setAttribute('opacity', clampedRatio > 0.02 ? Math.min(1, 0.25 + clampedRatio).toFixed(2) : '0');
    this.el.capSignsNeg.setAttribute('opacity', clampedRatio > 0.02 ? Math.min(1, 0.25 + clampedRatio).toFixed(2) : '0');
    this.el.capPct.textContent = `${chargePercent.toFixed(1)}%`;

    // Indicador de corriente
    const absI = Math.abs(i_A);
    const refI = Math.max(i0_A, 1e-12);
    const relStrength = absI / refI;

    if (mode === SWITCH_MODES.NEUTRAL) {
      this.el.currentBadge.textContent = 'i = 0.000 mA (Abierto)';
      this.el.currentBadge.setAttribute('fill', '#94a3b8');
    } else if (i_A > 1e-15) {
      this.el.currentBadge.textContent = `↻ Sentido horario · i = ${formatCurrentAuto(i_A)}`;
      this.el.currentBadge.setAttribute('fill', '#4ade80');
    } else if (i_A < -1e-15) {
      this.el.currentBadge.textContent = `↺ Sentido antihorario · i = ${formatCurrentAuto(i_A)}`;
      this.el.currentBadge.setAttribute('fill', '#fda4af');
    } else {
      this.el.currentBadge.textContent = 'i ≈ 0 (Equilibrio)';
      this.el.currentBadge.setAttribute('fill', '#38bdf8');
    }

    // Animar partículas a lo largo del lazo cerrado activo
    this.#updateParticles(mode, i_A, relStrength, dtReal);
  }

  #updateParticles(mode, i_A, relStrength, dtReal) {
    const isFlowing = mode !== SWITCH_MODES.NEUTRAL && relStrength > 0.002 && Math.abs(i_A) > 1e-15;
    if (!isFlowing) {
      for (const p of this.particles) {
        p.setAttribute('opacity', '0');
      }
      return;
    }

    const activePath = mode === SWITCH_MODES.CHARGE ? this.el.pathCharge : this.el.pathDischarge;
    const totalLen = mode === SWITCH_MODES.CHARGE ? this.chargePathLength : this.dischargePathLength;

    // Velocidad visual en px/s proporcional a la magnitud relativa (suavizada para legibilidad)
    const speedPxPerSec = (35 + 210 * Math.pow(Math.min(1.5, relStrength), 0.6));
    // Dirección: en CHARGE el path es horario (+ para i>0, - si V bajó y i<0);
    // en DISCHARGE el path está definido en sentido antihorario (+ para i<0, - si i>0).
    const dir = mode === SWITCH_MODES.CHARGE ? (i_A >= 0 ? 1 : -1) : (i_A <= 0 ? 1 : -1);

    this.particleOffset = (this.particleOffset + dir * speedPxPerSec * Math.min(dtReal, 0.05) + totalLen) % totalLen;

    const color = i_A >= 0 ? '#4ade80' : '#fb7185';
    const particleAlpha = Math.max(0.22, Math.min(0.96, 0.22 + 0.78 * Math.pow(Math.min(1, relStrength), 0.45)));

    for (let k = 0; k < this.particleCount; k++) {
      const dist = (this.particleOffset + (k / this.particleCount) * totalLen) % totalLen;
      const pt = activePath.getPointAtLength(dist);
      const p = this.particles[k];
      p.setAttribute('cx', pt.x.toFixed(1));
      p.setAttribute('cy', pt.y.toFixed(1));
      p.setAttribute('fill', color);
      p.setAttribute('opacity', particleAlpha.toFixed(2));
    }
  }
}
