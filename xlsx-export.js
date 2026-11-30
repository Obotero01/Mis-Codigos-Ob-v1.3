/**
 * Generador de archivos Excel (.xlsx) 100% offline y sin dependencias externas.
 * Genera un paquete OOXML completo y compatible con Microsoft Excel, LibreOffice y Google Sheets.
 */
(function (global) {
  'use strict';

  const encoder = new TextEncoder();

  // Tabla CRC32 precalculada para formato ZIP estándar
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function escapeXml(value) {
    const str = String(value == null ? '' : value)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function columnLetter(colIndex) {
    let n = colIndex + 1;
    let letters = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      letters = String.fromCharCode(65 + rem) + letters;
      n = Math.floor((n - 1) / 26);
    }
    return letters;
  }

  function sanitizeSheetName(rawName, usedNames, fallbackIndex) {
    const cleaned = String(rawName == null ? '' : rawName)
      .replace(/[\\/?*\[\]:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^'+|'+$/g, '');
    let base = (cleaned || `Hoja${fallbackIndex}`).slice(0, 31).trim() || `Hoja${fallbackIndex}`;
    let candidate = base;
    let suffix = 2;
    while (usedNames.has(candidate.toLowerCase())) {
      const tag = ` (${suffix++})`;
      candidate = base.slice(0, Math.max(1, 31 - tag.length)) + tag;
    }
    usedNames.add(candidate.toLowerCase());
    return candidate;
  }

  function buildWorkbookSheets(sheets) {
    const sharedStrings = [];
    const stringIndexMap = new Map();
    let totalStringRefs = 0;

    function getStringIndex(text) {
      const val = String(text == null ? '' : text);
      totalStringRefs++;
      if (stringIndexMap.has(val)) {
        return stringIndexMap.get(val);
      }
      const idx = sharedStrings.length;
      sharedStrings.push(val);
      stringIndexMap.set(val, idx);
      return idx;
    }

    const usedNames = new Set();
    const builtSheets = sheets.map((sheet, sIdx) => {
      const rows = Array.isArray(sheet.rows) ? sheet.rows : [];
      const colWidths = Array.isArray(sheet.colWidths) ? sheet.colWidths : [];
      const rowStyles = Array.isArray(sheet.rowStyles) ? sheet.rowStyles : null;
      const merges = Array.isArray(sheet.merges) ? sheet.merges.filter(Boolean) : [];
      const safeName = sanitizeSheetName(sheet.name, usedNames, sIdx + 1);

      const totalRows = Math.max(1, rows.length);
      const totalCols = Math.max(
        1,
        rows.reduce((max, row) => Math.max(max, Array.isArray(row) ? row.length : 0), 0)
      );
      const lastCellRef = `${columnLetter(totalCols - 1)}${totalRows}`;

      const colsXml = colWidths.length
        ? `<cols>${colWidths.map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
        : '';

      const rowsXml = rows.map((row, rIdx) => {
        const rowNum = rIdx + 1;
        const styleIdx = rowStyles && rowStyles[rIdx] != null
          ? String(rowStyles[rIdx])
          : (rIdx === 0 ? '1' : '0');
        const cells = Array.isArray(row) ? row : [];
        if (cells.length === 0) {
          return `<row r="${rowNum}"/>`;
        }
        const cellsXml = cells.map((cellVal, cIdx) => {
          const ref = `${columnLetter(cIdx)}${rowNum}`;
          if (cellVal === null || cellVal === undefined || cellVal === '') {
            return `<c r="${ref}" s="${styleIdx}"/>`;
          }
          const strIdx = getStringIndex(cellVal);
          return `<c r="${ref}" t="s" s="${styleIdx}"><v>${strIdx}</v></c>`;
        }).join('');
        return `<row r="${rowNum}" spans="1:${totalCols}">${cellsXml}</row>`;
      }).join('');

      const mergeCellsXml = merges.length
        ? `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${escapeXml(ref)}"/>`).join('')}</mergeCells>`
        : '';

      const sheetViewXml = sIdx === 0
        ? `<sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews>`
        : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`;

      const sheetXml =
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
        `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<dimension ref="A1:${lastCellRef}"/>` +
        sheetViewXml +
        `<sheetFormatPr defaultRowHeight="15"/>` +
        colsXml +
        `<sheetData>${rowsXml}</sheetData>` +
        mergeCellsXml +
        `</worksheet>`;

      return { name: safeName, sheetXml };
    });

    const siXml = sharedStrings.map((str) => {
      const safe = escapeXml(str);
      return `<si><t xml:space="preserve">${safe}</t></si>`;
    }).join('');

    const sharedStringsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${totalStringRefs}" uniqueCount="${sharedStrings.length}">` +
      siXml +
      `</sst>`;

    return { builtSheets, sharedStringsXml };
  }

  function createZipBlob(entries) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    const now = new Date();
    const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

    for (const entry of entries) {
      const nameBytes = encoder.encode(entry.name);
      const dataBytes = typeof entry.content === 'string' ? encoder.encode(entry.content) : entry.content;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + filename)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      // Central Directory Header (46 bytes + filename)
      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + dataBytes.length;
    }

    const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);

    // End of Central Directory Record (22 bytes)
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  function exportToXlsx({ filename, sheetName = 'Sitios Web', rows = [], colWidths = [], rowStyles = null, merges = null, sheets = null }) {
    const normalizedSheets = Array.isArray(sheets) && sheets.length > 0
      ? sheets
      : [{ name: sheetName, rows, colWidths, rowStyles, merges }];

    const { builtSheets, sharedStringsXml } = buildWorkbookSheets(normalizedSheets);

    const sheetOverridesXml = builtSheets
      .map((_, idx) => `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
      .join('');

    const contentTypesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      sheetOverridesXml +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      `<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>` +
      `</Types>`;

    const rootRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`;

    const workbookSheetsXml = builtSheets
      .map((s, idx) => `<sheet name="${escapeXml(s.name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`)
      .join('');

    const workbookXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
      `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews>` +
      `<sheets>${workbookSheetsXml}</sheets>` +
      `</workbook>`;

    const sheetRelsXml = builtSheets
      .map((_, idx) => `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`)
      .join('');
    const stylesRelId = `rId${builtSheets.length + 1}`;
    const stringsRelId = `rId${builtSheets.length + 2}`;

    const workbookRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      sheetRelsXml +
      `<Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `<Relationship Id="${stringsRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>` +
      `</Relationships>`;

    const stylesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<fonts count="3">` +
      `<font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font>` +
      `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>` +
      `<font><b/><sz val="12"/><color rgb="FF0C4A6E"/><name val="Calibri"/><family val="2"/></font>` +
      `</fonts>` +
      `<fills count="4">` +
      `<fill><patternFill patternType="none"/></fill>` +
      `<fill><patternFill patternType="gray125"/></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FF0284C7"/><bgColor indexed="64"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFE0F2FE"/><bgColor indexed="64"/></patternFill></fill>` +
      `</fills>` +
      `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="3">` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
      `<xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
      `</cellXfs>` +
      `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
      `<dxfs count="0"/>` +
      `<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>` +
      `</styleSheet>`;

    const zipEntries = [
      { name: '[Content_Types].xml', content: contentTypesXml },
      { name: '_rels/.rels', content: rootRelsXml },
      { name: 'xl/workbook.xml', content: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
      { name: 'xl/styles.xml', content: stylesXml },
      { name: 'xl/sharedStrings.xml', content: sharedStringsXml },
      ...builtSheets.map((s, idx) => ({
        name: `xl/worksheets/sheet${idx + 1}.xml`,
        content: s.sheetXml
      }))
    ];

    const blob = createZipBlob(zipEntries);

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'export.xlsx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  global.exportToXlsx = exportToXlsx;
})(window);
