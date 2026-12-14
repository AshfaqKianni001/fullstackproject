import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export interface ExportColumn {
  header: string;
  key: string;
}

export interface ExportPayload {
  title: string;
  subtitle?: string;
  filename: string;
  columns: ExportColumn[];
  rows: Array<Record<string, string | number | boolean | null | undefined>>;
}

export function exportToPdf({
  title,
  subtitle,
  filename,
  columns,
  rows,
}: ExportPayload) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });

  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 14, 18);

  if (subtitle) {
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, 14, 25);
  }

  const head = [columns.map((c) => c.header)];
  const body = rows.map((row) =>
    columns.map((c) => {
      const val = row[c.key];
      return val === null || val === undefined ? '' : String(val);
    })
  );

  autoTable(doc, {
    head,
    body,
    startY: subtitle ? 31 : 25,
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
    },
    headStyles: {
      fillColor: [22, 163, 74], // Emerald primary
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  doc.save(`${filename}.pdf`);
}

function buildWorksheetRows(
  columns: ExportColumn[],
  rows: ExportPayload['rows']
) {
  return rows.map((row) => {
    const obj: Record<string, string | number | boolean> = {};
    for (const col of columns) {
      const val = row[col.key];
      obj[col.header] = val === null || val === undefined ? '' : val;
    }
    return obj;
  });
}

export function exportToExcel({
  title,
  filename,
  columns,
  rows,
}: ExportPayload) {
  const formatted = buildWorksheetRows(columns, rows);
  const worksheet = XLSX.utils.json_to_sheet(formatted);
  const workbook = XLSX.utils.book_new();
  const safeSheetName = title.replace(/[\\/?*[\]]/g, '').slice(0, 31) || 'Report';
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export function exportToCsv({
  filename,
  columns,
  rows,
}: ExportPayload) {
  const formatted = buildWorksheetRows(columns, rows);
  const worksheet = XLSX.utils.json_to_sheet(formatted);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
