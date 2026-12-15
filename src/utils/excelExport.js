import writeXlsxFile from 'write-excel-file/browser';

const UP_BLUE = '#003366';
const UP_RED = '#AD3333';
const UP_GRAY = '#DADADA';
const UP_LIGHT_BG = '#F4F7FB';
const UP_TAU_BG = '#FDECEC';
const BORDER_COLOR = '#B8C4D4';

const BASE_FONT = 'Calibri';

function cellText(value, extra = {}) {
  return {
    value: value ?? '',
    type: String,
    fontFamily: BASE_FONT,
    fontSize: 11,
    alignVertical: 'center',
    ...extra,
  };
}

function cellNum(value, format = '0.000', extra = {}) {
  const num = Number(value);
  return {
    value: Number.isFinite(num) ? num : 0,
    type: Number,
    format,
    fontFamily: BASE_FONT,
    fontSize: 11,
    align: 'right',
    alignVertical: 'center',
    ...extra,
  };
}

function makeBannerRow(title, span, bg = UP_BLUE) {
  const row = [
    cellText(title, {
      columnSpan: span,
      backgroundColor: bg,
      color: '#FFFFFF',
      fontWeight: 'bold',
      fontSize: 12,
      align: 'center',
      height: 24,
      borderColor: bg,
      borderStyle: 'thin',
    }),
  ];
  for (let i = 1; i < span; i++) row.push(null);
  return row;
}

function buildParamsTableRows(snapshot) {
  const headerStyle = {
    backgroundColor: UP_GRAY,
    color: '#002244',
    fontWeight: 'bold',
    align: 'center',
    borderColor: BORDER_COLOR,
    borderStyle: 'thin',
    height: 20,
  };
  const valueStyle = {
    backgroundColor: '#FFFFFF',
    color: '#111827',
    fontWeight: 'bold',
    align: 'center',
    borderColor: BORDER_COLOR,
    borderStyle: 'thin',
    height: 20,
  };

  return [
    [
      cellText('Voltaje Fuente V (V)', headerStyle),
      cellText(`Resistencia R (${snapshot.R_unitSymbol || 'kΩ'})`, headerStyle),
      cellText(`Capacitancia C (${snapshot.C_unitSymbol || 'µF'})`, headerStyle),
      cellText('Constante τ = RC (s)', headerStyle),
      cellText('Carga Máxima qf (mC)', headerStyle),
      cellText('Corriente Inicial i0 (mA)', headerStyle),
      cellText('Tiempo 99% (s)', headerStyle),
    ],
    [
      cellNum(snapshot.V, '0.00', valueStyle),
      cellNum(snapshot.R_value ?? snapshot.R_kOhm, '0.###', valueStyle),
      cellNum(snapshot.C_value ?? snapshot.C_uF, '0.###', valueStyle),
      cellNum(snapshot.tau, '0.000', valueStyle),
      cellNum(snapshot.qf_mC, '0.0000', valueStyle),
      cellNum(snapshot.i0_mA, '0.00000', valueStyle),
      cellNum(snapshot.t99, '0.000', valueStyle),
    ],
  ];
}

function buildPhaseHeaders(accentColor) {
  const style = {
    backgroundColor: accentColor,
    color: '#FFFFFF',
    fontWeight: 'bold',
    align: 'center',
    wrap: true,
    height: 28,
    borderColor: '#FFFFFF',
    borderStyle: 'thin',
  };
  return [
    cellText('N°', style),
    cellText('Tiempo (Cronómetro)', style),
    cellText('Tiempo t (s)', style),
    cellText('Voltaje Resistencia Vr (V)', style),
    cellText('Voltaje Condensador Vc (V)', style),
    cellText('Corriente i = Vr/R (mA)', style),
    cellText('Carga q = C·Vc (mC)', style),
    cellText('% de Carga (Vc/V)', style),
    cellText('Suma Vr + Vc (V)', style),
  ];
}

function buildPhaseDataRow(row, index, snapshot, isAlternate) {
  const bg = row.isTau ? UP_TAU_BG : isAlternate ? UP_LIGHT_BG : '#FFFFFF';
  const baseStyle = {
    backgroundColor: bg,
    color: '#111827',
    borderColor: BORDER_COLOR,
    borderStyle: 'thin',
    height: 19,
  };
  const pct = snapshot.V > 0 ? row.Vc / snapshot.V : 0;
  const label = row.isTau ? `${row.timeLabel} (≈ τ)` : row.timeLabel;

  return [
    cellNum(index + 1, '0', { ...baseStyle, align: 'center' }),
    cellText(label, { ...baseStyle, align: 'center', fontWeight: row.isTau ? 'bold' : undefined }),
    cellNum(row.timeS, '0', { ...baseStyle, align: 'center' }),
    cellNum(row.Vr, '0.0000', baseStyle),
    cellNum(row.Vc, '0.0000', baseStyle),
    cellNum(row.i_mA, '0.00000', baseStyle),
    cellNum(row.q_mC, '0.0000', baseStyle),
    cellNum(pct, '0.00%', baseStyle),
    cellNum(row.Vr + row.Vc, '0.0000', baseStyle),
  ];
}

function buildSingleTableSheet(sheetName, title, accentColor, snapshot, rows) {
  const colCount = 9;
  const data = [
    makeBannerRow('UNIVERSIDAD DE PAMPLONA · NORTE DE SANTANDER — LABORATORIO DE ELECTROMAGNETISMO (CIRCUITO RC)', colCount, UP_BLUE),
    makeBannerRow(title, colCount, accentColor),
    [],
    ...buildParamsTableRows(snapshot).map((r) => [...r, null, null]),
    [],
    buildPhaseHeaders(accentColor),
  ];

  if (rows.length === 0) {
    const emptyRow = [
      cellText('No hay registros capturados para esta tabla. Inicia la simulación en esta posición y vuelve a exportar.', {
        columnSpan: colCount,
        align: 'center',
        fontStyle: 'italic',
        color: '#4B5563',
        backgroundColor: UP_LIGHT_BG,
        borderColor: BORDER_COLOR,
        borderStyle: 'thin',
        height: 22,
      }),
    ];
    for (let i = 1; i < colCount; i++) emptyRow.push(null);
    data.push(emptyRow);
  } else {
    rows.forEach((r, idx) => {
      data.push(buildPhaseDataRow(r, idx, snapshot, idx % 2 === 1));
    });
  }

  return {
    sheet: sheetName,
    data,
    columns: [
      { width: 7 },
      { width: 20 },
      { width: 14 },
      { width: 23 },
      { width: 24 },
      { width: 23 },
      { width: 21 },
      { width: 17 },
      { width: 18 },
    ],
  };
}

function buildSummarySheet(snapshot, chargeRows, dischargeRows) {
  // Hoja 1: Parámetros + Tabla 1 (Cols A..G) y Tabla 2 (Cols I..O) lado a lado
  const totalCols = 15;
  const data = [
    makeBannerRow('UNIVERSIDAD DE PAMPLONA · NORTE DE SANTANDER — PRÁCTICA CIRCUITO RC', totalCols, UP_BLUE),
    makeBannerRow('REPORTE EXPERIMENTAL COMPLETO: CARGA Y DESCARGA DE UN CONDENSADOR', totalCols, UP_RED),
    [],
    ...buildParamsTableRows(snapshot),
    [],
  ];

  const subHeaderLeft = makeBannerRow('TABLA 1: PROCESO DE CARGA (Conmutador en a)', 7, UP_BLUE).slice(0, 7);
  const subHeaderRight = makeBannerRow('TABLA 2: PROCESO DE DESCARGA (Conmutador en b)', 7, UP_RED).slice(0, 7);
  data.push([...subHeaderLeft, null, ...subHeaderRight]);

  const makeCompactHeader = (bg) => {
    const st = {
      backgroundColor: bg,
      color: '#FFFFFF',
      fontWeight: 'bold',
      align: 'center',
      wrap: true,
      height: 26,
      borderColor: '#FFFFFF',
      borderStyle: 'thin',
    };
    return [
      cellText('N°', st),
      cellText('Cronómetro', st),
      cellText('t (s)', st),
      cellText('Vr (V)', st),
      cellText('Vc (V)', st),
      cellText('i (mA)', st),
      cellText('q (mC)', st),
    ];
  };

  data.push([...makeCompactHeader(UP_BLUE), null, ...makeCompactHeader(UP_RED)]);

  const makeCompactCells = (row, idx, alt) => {
    if (!row) {
      const emptySt = { backgroundColor: '#FFFFFF', borderColor: '#E5E7EB', borderStyle: 'hair' };
      return [
        cellText('', emptySt),
        cellText('', emptySt),
        cellText('', emptySt),
        cellText('', emptySt),
        cellText('', emptySt),
        cellText('', emptySt),
        cellText('', emptySt),
      ];
    }
    const bg = row.isTau ? UP_TAU_BG : alt ? UP_LIGHT_BG : '#FFFFFF';
    const st = {
      backgroundColor: bg,
      color: '#111827',
      borderColor: BORDER_COLOR,
      borderStyle: 'thin',
      height: 19,
    };
    return [
      cellNum(idx + 1, '0', { ...st, align: 'center' }),
      cellText(row.isTau ? `${row.timeLabel} (≈τ)` : row.timeLabel, { ...st, align: 'center' }),
      cellNum(row.timeS, '0', { ...st, align: 'center' }),
      cellNum(row.Vr, '0.0000', st),
      cellNum(row.Vc, '0.0000', st),
      cellNum(row.i_mA, '0.00000', st),
      cellNum(row.q_mC, '0.0000', st),
    ];
  };

  const maxRows = Math.max(chargeRows.length, dischargeRows.length, 1);
  for (let i = 0; i < maxRows; i++) {
    const left = chargeRows.length === 0 && i === 0
      ? (() => {
          const r = [
            cellText('Sin datos de carga registrados', {
              columnSpan: 7,
              align: 'center',
              fontStyle: 'italic',
              color: '#4B5563',
              backgroundColor: UP_LIGHT_BG,
              borderColor: BORDER_COLOR,
              borderStyle: 'thin',
            }),
          ];
          for (let k = 1; k < 7; k++) r.push(null);
          return r;
        })()
      : makeCompactCells(chargeRows[i], i, i % 2 === 1);

    const right = dischargeRows.length === 0 && i === 0
      ? (() => {
          const r = [
            cellText('Sin datos de descarga registrados', {
              columnSpan: 7,
              align: 'center',
              fontStyle: 'italic',
              color: '#4B5563',
              backgroundColor: UP_LIGHT_BG,
              borderColor: BORDER_COLOR,
              borderStyle: 'thin',
            }),
          ];
          for (let k = 1; k < 7; k++) r.push(null);
          return r;
        })()
      : makeCompactCells(dischargeRows[i], i, i % 2 === 1);

    data.push([...left, null, ...right]);
  }

  return {
    sheet: 'Resumen Carga y Descarga',
    data,
    columns: [
      { width: 6 },
      { width: 14 },
      { width: 9 },
      { width: 13 },
      { width: 13 },
      { width: 14 },
      { width: 13 },
      { width: 4 },
      { width: 6 },
      { width: 14 },
      { width: 9 },
      { width: 13 },
      { width: 13 },
      { width: 14 },
      { width: 13 },
    ],
  };
}

/**
 * Construye las 3 hojas de Excel (.xlsx) estructuradas con los datos experimentales.
 */
export function buildExcelSheets(snapshot, chargeRows, dischargeRows) {
  return [
    buildSummarySheet(snapshot, chargeRows, dischargeRows),
    buildSingleTableSheet(
      'Tabla 1 - Carga',
      'TABLA 1: PROCESO DE CARGA DEL CONDENSADOR (Conmutador en posición a)',
      UP_BLUE,
      snapshot,
      chargeRows
    ),
    buildSingleTableSheet(
      'Tabla 2 - Descarga',
      'TABLA 2: PROCESO DE DESCARGA DEL CONDENSADOR (Conmutador en posición b)',
      UP_RED,
      snapshot,
      dischargeRows
    ),
  ];
}

/**
 * Genera y descarga un archivo Excel nativo (.xlsx) compatible con todas las versiones de Excel.
 */
export async function exportTablesToExcel(snapshot, chargeRows, dischargeRows) {
  const sheets = buildExcelSheets(snapshot, chargeRows, dischargeRows);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const fileName = `Unipamplona-Lab-RC-${stamp}.xlsx`;

  await writeXlsxFile(sheets, {
    fontFamily: BASE_FONT,
    fontSize: 11,
    worker: false,
  }).toFile(fileName);
}

/**
 * Genera y descarga un CSV con separador ";" y directiva sep=; para Excel en español.
 */
export function exportTablesToCSV(snapshot, chargeRows, dischargeRows) {
  const sep = ';';
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [];

  // Directiva explícita para que Excel en cualquier configuración regional divida columnas por ';'
  lines.push('sep=;');
  lines.push([esc('UNIVERSIDAD DE PAMPLONA - NORTE DE SANTANDER'), esc('LABORATORIO CIRCUITO RC')].join(sep));
  lines.push([
    esc('V (V)'),
    snapshot.V,
    esc(`R (${snapshot.R_unitSymbol || 'kOhm'})`),
    snapshot.R_value ?? snapshot.R_kOhm,
    esc(`C (${snapshot.C_unitSymbol || 'uF'})`),
    snapshot.C_value ?? snapshot.C_uF,
    esc('tau (s)'),
    snapshot.tau.toFixed(3),
  ].join(sep));
  lines.push('');

  lines.push(esc('TABLA 1: PROCESO DE CARGA (Conmutador en a)'));
  lines.push([
    esc('N°'),
    esc('Cronometro'),
    esc('Tiempo t (s)'),
    esc('Vr (V)'),
    esc('Vc (V)'),
    esc('Corriente i (mA)'),
    esc('Carga q (mC)'),
  ].join(sep));

  if (chargeRows.length === 0) {
    lines.push(esc('Sin datos registrados'));
  } else {
    chargeRows.forEach((r, idx) => {
      lines.push([
        idx + 1,
        esc(r.timeLabel),
        r.timeS,
        r.Vr.toFixed(4),
        r.Vc.toFixed(4),
        r.i_mA.toFixed(5),
        r.q_mC.toFixed(4),
      ].join(sep));
    });
  }

  lines.push('');
  lines.push(esc('TABLA 2: PROCESO DE DESCARGA (Conmutador en b)'));
  lines.push([
    esc('N°'),
    esc('Cronometro'),
    esc('Tiempo t (s)'),
    esc('Vr (V)'),
    esc('Vc (V)'),
    esc('Corriente i (mA)'),
    esc('Carga q (mC)'),
  ].join(sep));

  if (dischargeRows.length === 0) {
    lines.push(esc('Sin datos registrados'));
  } else {
    dischargeRows.forEach((r, idx) => {
      lines.push([
        idx + 1,
        esc(r.timeLabel),
        r.timeS,
        r.Vr.toFixed(4),
        r.Vc.toFixed(4),
        r.i_mA.toFixed(5),
        r.q_mC.toFixed(4),
      ].join(sep));
    });
  }

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  link.href = url;
  link.download = `Unipamplona-Lab-RC-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
