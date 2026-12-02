import moment from "moment";
import {
  buildRowsXml,
  cellRef,
  createCell,
  createSingleSheetWorkbookBlob,
} from "@/app/reports/quotation-xlsx";

const HEADERS = [
  "Sl No",
  "Buyer Name",
  "Total Projects",
  "Total Amount (₹)",
  "Total Received (₹)",
  "Balance (₹)",
];

const COL_WIDTHS = [9, 28, 16, 22, 26, 26];

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="#,##0"/>
    <numFmt numFmtId="165" formatCode="₹#,##0.00;-₹#,##0.00"/>
  </numFmts>
  <fonts count="8">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF475569"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF047857"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFDC2626"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="9">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF3A3EA2"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="thin"><color rgb="FF94A3B8"/></top>
      <bottom style="medium"><color rgb="FF475569"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="19">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
    <xf numFmtId="0" fontId="1" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="2" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="6" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="5" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="7" fillId="6" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="4" fillId="5" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="4" fillId="6" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="165" fontId="4" fillId="5" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="4" fillId="6" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="5" fillId="7" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="6" fillId="8" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="2" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="164" fontId="3" fillId="3" borderId="2" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="165" fontId="3" fillId="3" borderId="2" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="6" fillId="8" borderId="2" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="5" fillId="7" borderId="2" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  <dxfs count="0"/>
  <tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;

export const createStyledOutstandingWorkbook = (items = []) => {
  const rows = new Map();
  const merges = ["A1:F1", "A2:F2"];

  const addCell = (row, col, payload) => {
    if (!rows.has(row)) rows.set(row, new Map());
    rows.get(row).set(col, createCell({ row, col, ...payload }));
  };

  const styleRange = (row, startCol, endCol, style) => {
    for (let col = startCol; col <= endCol; col += 1) {
      addCell(row, col, { style });
    }
  };

  // Title banner
  styleRange(1, 1, 6, 1);
  addCell(1, 1, { value: "MAKc - Payment Outstanding Report", style: 1 });

  // Subtitle
  styleRange(2, 1, 6, 2);
  addCell(2, 1, {
    value: `Generated on ${moment().format("DD-MM-YYYY hh:mm A")}  |  Total Buyers: ${items.length}`,
    style: 2,
  });

  // Table headers
  HEADERS.forEach((header, idx) => {
    addCell(3, idx + 1, { value: header, style: 3 });
  });

  const dataStartRow = 4;
  let totalProjects = 0;
  let sumAmount = 0;
  let sumReceived = 0;
  let sumBalance = 0;

  items.forEach((item, index) => {
    const r = dataStartRow + index;
    const isOdd = index % 2 === 1;

    const projects = Number(item.total_projects ?? 0) || 0;
    const amount = Number(item.total_amount || 0) || 0;
    const received = Number(item.total_received || 0) || 0;
    const balance = Number(item.balance || 0) || 0;

    totalProjects += projects;
    sumAmount += amount;
    sumReceived += received;
    sumBalance += balance;

    addCell(r, 1, { value: index + 1, style: isOdd ? 5 : 4, number: true });
    addCell(r, 2, {
      value: item.buyer_name || "-",
      style: isOdd ? 7 : 6,
    });
    addCell(r, 3, { value: projects, style: isOdd ? 9 : 8, number: true });
    addCell(r, 4, {
      value: amount,
      style: amount < 0 ? 13 : isOdd ? 11 : 10,
      number: true,
    });
    addCell(r, 5, {
      value: received,
      style: received < 0 ? 13 : 12,
      number: true,
    });
    addCell(r, 6, {
      value: balance,
      style: balance < 0 ? 13 : 12,
      number: true,
    });
  });

  const dataEndRow = dataStartRow + items.length - 1;
  const totalRow = dataEndRow + 1;

  merges.push(`A${totalRow}:B${totalRow}`);
  styleRange(totalRow, 1, 6, 14);
  addCell(totalRow, 1, { value: "Grand Total", style: 14 });
  addCell(totalRow, 3, {
    value: totalProjects,
    style: 15,
    formula: items.length ? `SUM(C${dataStartRow}:C${dataEndRow})` : "0",
  });
  addCell(totalRow, 4, {
    value: sumAmount,
    style: sumAmount < 0 ? 17 : 16,
    formula: items.length ? `SUM(D${dataStartRow}:D${dataEndRow})` : "0",
  });
  addCell(totalRow, 5, {
    value: sumReceived,
    style: sumReceived < 0 ? 17 : 18,
    formula: items.length ? `SUM(E${dataStartRow}:E${dataEndRow})` : "0",
  });
  addCell(totalRow, 6, {
    value: sumBalance,
    style: sumBalance < 0 ? 17 : 18,
    formula: items.length ? `SUM(F${dataStartRow}:F${dataEndRow})` : "0",
  });

  const cols = COL_WIDTHS.map(
    (width, index) =>
      `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`
  ).join("");

  const mergeCells = `<mergeCells count="${merges.length}">${merges
    .map((ref) => `<mergeCell ref="${ref}"/>`)
    .join("")}</mergeCells>`;

  const formattedRows = new Map(
    [...rows.entries()].map(([rowNum, colsMap]) => [
      rowNum,
      [...colsMap.entries()]
        .sort(([a], [b]) => a - b)
        .map(([, cellXml]) => cellXml),
    ])
  );

  const worksheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <dimension ref="A1:${cellRef(6, totalRow)}"/>
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${cols}</cols>
  <sheetData>${buildRowsXml(formattedRows)}</sheetData>
  ${mergeCells}
  <pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
  <pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

  return createSingleSheetWorkbookBlob({
    sheetName: "Payment Outstanding",
    docTitle: "Payment Outstanding Report",
    worksheetXml,
    stylesXml: STYLES_XML,
  });
};
