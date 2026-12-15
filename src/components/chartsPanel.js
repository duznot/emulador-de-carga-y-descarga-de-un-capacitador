import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  Title,
  Tooltip,
  Legend,
  Filler
);

/**
 * Plugin personalizado de Chart.js para dibujar líneas verticales punteadas en τ y 5τ,
 * línea horizontal de referencia en y = 0 y línea de transición de fase si aplica.
 */
const rcMarkersPlugin = {
  id: 'rcMarkers',
  afterDatasetsDraw(chart) {
    const cfg = chart.options.plugins?.rcMarkers;
    if (!cfg) return;

    const { ctx, chartArea, scales } = chart;
    const xScale = scales.x;
    const yScale = scales.y;
    if (!xScale || !yScale || !chartArea) return;

    const { left, right, top, bottom } = chartArea;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();

    // Línea de referencia y = 0 cuando el rango incluye valores negativos y positivos
    if (yScale.min < 0 && yScale.max > 0) {
      const yZero = yScale.getPixelForValue(0);
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(left, yZero);
      ctx.lineTo(right, yZero);
      ctx.stroke();
      ctx.restore();
    }

    const drawVerticalMarker = (xVal, label, color, dash = [6, 5]) => {
      if (xVal < xScale.min || xVal > xScale.max) return;
      const px = xScale.getPixelForValue(xVal);
      if (px < left || px > right) return;

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(px, top);
      ctx.lineTo(px, bottom);
      ctx.stroke();

      // Etiqueta tipo píldora en la parte superior
      ctx.setLineDash([]);
      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      const padX = 5;
      const textW = ctx.measureText(label).width;
      const boxW = textW + padX * 2;
      const boxH = 18;
      const boxX = Math.min(right - boxW - 2, Math.max(left + 2, px - boxW / 2));
      const boxY = top + 5;

      ctx.fillStyle = 'rgba(9, 14, 24, 0.88)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, boxX + boxW / 2, boxY + boxH / 2 + 0.5);
      ctx.restore();
    };

    const { baseTime, tau, phaseLabel } = cfg;

    if (baseTime > 0.01) {
      drawVerticalMarker(baseTime, phaseLabel || 'Cambio', 'rgba(148, 163, 184, 0.65)', [3, 4]);
    }

    const formatTauShort = (sec) => {
      if (sec < 1e-3) return `${(sec * 1e6).toFixed(1)}µs`;
      if (sec < 1) return `${(sec * 1e3).toFixed(1)}ms`;
      return `${sec.toFixed(sec < 10 ? 2 : 0)}s`;
    };

    if (tau > 0) {
      const t1 = baseTime + tau;
      const t5 = baseTime + 5 * tau;
      drawVerticalMarker(t1, `τ (${formatTauShort(tau)})`, '#38bdf8', [6, 5]);
      drawVerticalMarker(t5, `5τ (${formatTauShort(5 * tau)})`, '#c084fc', [6, 5]);
    }

    ctx.restore();
  },
};

Chart.register(rcMarkersPlugin);

function baseChartOptions(yTitle, markerState) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    parsing: false,
    interaction: {
      mode: 'nearest',
      axis: 'x',
      intersect: false,
    },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        align: 'end',
        labels: {
          color: '#cbd5e1',
          boxWidth: 14,
          boxHeight: 3,
          padding: 12,
          font: {
            size: 11.5,
            weight: '600',
          },
        },
      },
      tooltip: {
        backgroundColor: 'rgba(10, 17, 30, 0.95)',
        borderColor: 'rgba(56, 189, 248, 0.35)',
        borderWidth: 1,
        titleColor: '#f1f5f9',
        bodyColor: '#cbd5e1',
        titleFont: { family: 'monospace', size: 11.5 },
        bodyFont: { family: 'monospace', size: 11.5 },
        callbacks: {
          title(items) {
            if (!items.length) return '';
            const t = items[0].parsed.x;
            return `t = ${t.toFixed(1)} s`;
          },
        },
      },
      rcMarkers: markerState,
    },
    scales: {
      x: {
        type: 'linear',
        min: 0,
        title: {
          display: true,
          text: 'Tiempo t (s)',
          color: '#94a3b8',
          font: { size: 11, weight: '600' },
        },
        grid: {
          color: 'rgba(148, 163, 184, 0.1)',
        },
        ticks: {
          color: '#94a3b8',
          maxTicksLimit: 8,
          font: { family: 'monospace', size: 10.5 },
        },
      },
      y: {
        title: {
          display: true,
          text: yTitle,
          color: '#94a3b8',
          font: { size: 11, weight: '600' },
        },
        grid: {
          color: 'rgba(148, 163, 184, 0.1)',
        },
        ticks: {
          color: '#94a3b8',
          maxTicksLimit: 6,
          font: { family: 'monospace', size: 10.5 },
        },
      },
    },
  };
}

export class ChartsPanel {
  constructor(elements) {
    this.markerState = {
      baseTime: 0,
      tau: 400,
      phaseLabel: 'Inicio',
    };
    this.zoomTo5Tau = false;

    this.voltageChart = new Chart(elements.voltageCanvas, {
      type: 'line',
      data: {
        datasets: [
          {
            label: 'Vc (Condensador)',
            data: [],
            borderColor: '#00e5ff',
            backgroundColor: 'rgba(0, 229, 255, 0.10)',
            borderWidth: 2.3,
            pointRadius: 0,
            tension: 0,
            fill: true,
          },
          {
            label: 'Vr (Resistencia)',
            data: [],
            borderColor: '#ffab00',
            backgroundColor: 'rgba(255, 171, 0, 0.08)',
            borderWidth: 2.1,
            pointRadius: 0,
            tension: 0,
            fill: false,
          },
        ],
      },
      options: baseChartOptions('Voltaje (V)', this.markerState),
    });

    this.chargeChart = new Chart(elements.chargeCanvas, {
      type: 'line',
      data: {
        datasets: [
          {
            label: 'Carga q(t) [mC]',
            data: [],
            borderColor: '#a78bfa',
            backgroundColor: 'rgba(167, 139, 250, 0.14)',
            borderWidth: 2.3,
            pointRadius: 0,
            tension: 0,
            fill: true,
          },
        ],
      },
      options: baseChartOptions('Carga q (mC)', this.markerState),
    });

    this.currentChart = new Chart(elements.currentCanvas, {
      type: 'line',
      data: {
        datasets: [
          {
            label: 'Corriente i(t) [mA]',
            data: [],
            borderColor: '#22c55e',
            backgroundColor: 'rgba(34, 197, 94, 0.12)',
            borderWidth: 2.2,
            pointRadius: 0,
            tension: 0,
            fill: true,
            segment: {
              borderColor: (ctx) => {
                const y = ctx.p1?.parsed?.y ?? 0;
                return y < -1e-9 ? '#fb7185' : '#22c55e';
              },
              backgroundColor: (ctx) => {
                const y = ctx.p1?.parsed?.y ?? 0;
                return y < -1e-9 ? 'rgba(251, 113, 133, 0.14)' : 'rgba(34, 197, 94, 0.12)';
              },
            },
          },
        ],
      },
      options: baseChartOptions('Corriente i (mA)', this.markerState),
    });
  }

  setZoom5Tau(enabled) {
    this.zoomTo5Tau = enabled;
  }

  update(history, snapshot) {
    const { tau, activeMarkerBaseTime, lastActiveMode } = snapshot;

    this.markerState.tau = tau;
    this.markerState.baseTime = activeMarkerBaseTime;
    this.markerState.phaseLabel =
      lastActiveMode === 'discharge' ? 'Inicio Descarga' : 'Inicio Carga';

    // Selección automática de escala de carga (C, mC, µC, nC, pC)
    let qScale = 1e3;
    let qUnit = 'mC';
    if (snapshot.qf_C >= 1) { qScale = 1; qUnit = 'C'; }
    else if (snapshot.qf_C >= 1e-3) { qScale = 1e3; qUnit = 'mC'; }
    else if (snapshot.qf_C >= 1e-6) { qScale = 1e6; qUnit = 'µC'; }
    else if (snapshot.qf_C >= 1e-9) { qScale = 1e9; qUnit = 'nC'; }
    else { qScale = 1e12; qUnit = 'pC'; }

    // Selección automática de escala de corriente (A, mA, µA, nA)
    let iScale = 1e3;
    let iUnit = 'mA';
    if (snapshot.i0_A >= 1) { iScale = 1; iUnit = 'A'; }
    else if (snapshot.i0_A >= 1e-3) { iScale = 1e3; iUnit = 'mA'; }
    else if (snapshot.i0_A >= 1e-6) { iScale = 1e6; iUnit = 'µA'; }
    else { iScale = 1e9; iUnit = 'nA'; }

    const vCapPts = [];
    const vResPts = [];
    const qPts = [];
    const iPts = [];

    let maxT = 0;
    for (let k = 0; k < history.length; k++) {
      const p = history[k];
      if (p.t > maxT) maxT = p.t;
      const qBase = p.q_C ?? p.q_mC * 1e-3;
      const iBase = p.i_A ?? p.i_mA * 1e-3;
      vCapPts.push({ x: p.t, y: p.Vc });
      vResPts.push({ x: p.t, y: p.Vr });
      qPts.push({ x: p.t, y: qBase * qScale });
      iPts.push({ x: p.t, y: iBase * iScale });
    }

    const xMax = this.zoomTo5Tau
      ? Math.max(maxT, activeMarkerBaseTime + 5.2 * tau)
      : Math.max(Math.min(60, Math.max(0.05, 5 * tau)), maxT * 1.08);

    // Actualizar datos y escala X sincronizada en las 3 gráficas
    this.voltageChart.data.datasets[0].data = vCapPts;
    this.voltageChart.data.datasets[1].data = vResPts;
    this.voltageChart.options.scales.x.max = xMax;
    this.voltageChart.options.scales.y.suggestedMax = Math.max(snapshot.V * 1.05, 1);

    this.chargeChart.data.datasets[0].label = `Carga q(t) [${qUnit}]`;
    this.chargeChart.data.datasets[0].data = qPts;
    this.chargeChart.options.scales.x.max = xMax;
    this.chargeChart.options.scales.y.title.text = `Carga q (${qUnit})`;
    this.chargeChart.options.scales.y.min = 0;
    this.chargeChart.options.scales.y.suggestedMax = Math.max(snapshot.qf_C * qScale * 1.05, 0.1);

    this.currentChart.data.datasets[0].label = `Corriente i(t) [${iUnit}]`;
    this.currentChart.data.datasets[0].data = iPts;
    this.currentChart.options.scales.x.max = xMax;
    this.currentChart.options.scales.y.title.text = `Corriente i (${iUnit})`;
    const i0Scaled = snapshot.i0_A * iScale;
    this.currentChart.options.scales.y.suggestedMax = i0Scaled * 1.08;
    this.currentChart.options.scales.y.suggestedMin =
      snapshot.lastActiveMode === 'discharge' || iPts.some((pt) => pt.y < -1e-12)
        ? -i0Scaled * 1.08
        : 0;

    this.voltageChart.update('none');
    this.chargeChart.update('none');
    this.currentChart.update('none');
  }
}
