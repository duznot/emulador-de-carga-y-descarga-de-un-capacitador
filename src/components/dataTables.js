import { exportTablesToExcel, exportTablesToCSV } from '../utils/excelExport.js';

function fmtVoltage(val) {
  return val.toFixed(3);
}

function fmtCurrentMa(val) {
  const abs = Math.abs(val);
  if (abs < 1e-6) return '0.0000';
  if (abs >= 10) return val.toFixed(3);
  if (abs >= 0.1) return val.toFixed(4);
  return val.toFixed(5);
}

function fmtChargeMc(val) {
  const abs = Math.abs(val);
  if (abs < 1e-7) return '0.000';
  if (abs >= 10) return val.toFixed(3);
  return val.toFixed(4);
}

export class DataTablesPanel {
  constructor(elements, { onClearTable }) {
    this.el = elements;
    this.onClearTable = onClearTable;
    this.lastChargeCount = -1;
    this.lastDischargeCount = -1;

    this.#bindEvents();
  }

  #bindEvents() {
    this.el.tabCharge.addEventListener('click', () => this.setActiveTab('charge'));
    this.el.tabDischarge.addEventListener('click', () => this.setActiveTab('discharge'));
    this.el.clearChargeBtn.addEventListener('click', () => this.onClearTable?.('charge'));
    this.el.clearDischargeBtn.addEventListener('click', () => this.onClearTable?.('discharge'));
  }

  setActiveTab(tab) {
    const isCharge = tab === 'charge';
    this.el.tabCharge.classList.toggle('active', isCharge);
    this.el.tabDischarge.classList.toggle('active', !isCharge);
    this.el.paneCharge.classList.toggle('active', isCharge);
    this.el.paneDischarge.classList.toggle('active', !isCharge);
  }

  render(chargeRows, dischargeRows) {
    this.el.badgeCharge.textContent = String(chargeRows.length);
    this.el.badgeDischarge.textContent = String(dischargeRows.length);

    if (chargeRows.length !== this.lastChargeCount) {
      this.#renderRows(this.el.tbodyCharge, this.el.scrollCharge, chargeRows);
      this.lastChargeCount = chargeRows.length;
    }

    if (dischargeRows.length !== this.lastDischargeCount) {
      this.#renderRows(this.el.tbodyDischarge, this.el.scrollDischarge, dischargeRows);
      this.lastDischargeCount = dischargeRows.length;
    }
  }

  #renderRows(tbody, scrollBox, rows) {
    if (rows.length === 0) {
      tbody.innerHTML = `
        <tr class="empty-row">
          <td colspan="7">
            Sin registros aún. Cambie el conmutador a <strong>Carga (a)</strong> o <strong>Descarga (b)</strong> para capturar filas cada 20 s.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = rows
      .map((r, idx) => {
        const isLast = idx === rows.length - 1;
        const cls = [r.isTau ? 'row-tau' : '', isLast ? 'row-latest' : ''].filter(Boolean).join(' ');
        const tauTag = r.isTau ? ' <span class="tau-pill" title="Cercano a τ = RC">≈ τ</span>' : '';
        return `
          <tr class="${cls}">
            <td class="mono muted-cell">${idx + 1}</td>
            <td class="mono">${r.timeLabel}${tauTag}</td>
            <td class="mono">${r.timeS} s</td>
            <td class="mono num-vr">${fmtVoltage(r.Vr)}</td>
            <td class="mono num-vc">${fmtVoltage(r.Vc)}</td>
            <td class="mono num-i">${fmtCurrentMa(r.i_mA)}</td>
            <td class="mono num-q">${fmtChargeMc(r.q_mC)}</td>
          </tr>
        `;
      })
      .join('');

    scrollBox.scrollTop = scrollBox.scrollHeight;
  }

  async exportExcel(snapshot, chargeRows, dischargeRows) {
    await exportTablesToExcel(snapshot, chargeRows, dischargeRows);
  }

  exportCSV(snapshot, chargeRows, dischargeRows) {
    exportTablesToCSV(snapshot, chargeRows, dischargeRows);
  }
}
