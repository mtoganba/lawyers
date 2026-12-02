import { tableGrid } from './print-table.js?v=registry-form-1';
// Searchable A4 PDF generated from the same RU/KZ model as Word.
// Liberation Serif is embedded unchanged; see LIBERATION-LICENSE.txt.
const encoder = new TextEncoder();
const ascii = value => encoder.encode(String(value));
const concat = parts => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const hex = n => n.toString(16).padStart(4, '0').toUpperCase();
const number = n => Number(n.toFixed(3));

function fontData(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = n => view.getUint16(n), i16 = n => view.getInt16(n), u32 = n => view.getUint32(n);
  const tables = {};
  for (let p = 12, n = u16(4); n--; p += 16) {
    const tag = String.fromCharCode(...bytes.subarray(p, p + 4));
    tables[tag] = u32(p + 8);
  }
  const units = u16(tables.head + 18), metrics = u16(tables.hhea + 34);
  const cmap = tables.cmap;
  let sub = 0, format = 0;
  for (let p = cmap + 4, n = u16(cmap + 2); n--; p += 8) {
    const candidate = cmap + u32(p + 4), f = u16(candidate);
    if ((f === 4 || f === 12) && (!sub || f === 12)) { sub = candidate; format = f; }
  }
  if (!sub) throw Error('В шрифте отсутствует таблица Unicode.');
  function glyph(code) {
    if (format === 12) {
      let lo = 0, hi = u32(sub + 12) - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1, p = sub + 16 + mid * 12;
        if (code < u32(p)) hi = mid - 1;
        else if (code > u32(p + 4)) lo = mid + 1;
        else return u32(p + 8) + code - u32(p);
      }
    } else {
      const count = u16(sub + 6) / 2, end = sub + 14, start = end + count * 2 + 2;
      const delta = start + count * 2, range = delta + count * 2;
      for (let i = 0; i < count; i++) if (code <= u16(end + i * 2)) {
        if (code < u16(start + i * 2)) return 0;
        const shift = i16(delta + i * 2), offset = u16(range + i * 2);
        if (!offset) return (code + shift) & 65535;
        const id = u16(range + i * 2 + offset + (code - u16(start + i * 2)) * 2);
        return id ? (id + shift) & 65535 : 0;
      }
    }
    return 0;
  }
  const advance = code => u16(tables.hmtx + Math.min(glyph(code), metrics - 1) * 4) / units * 1000;
  return {
    bytes, glyph, advance,
    ascent: i16(tables.hhea + 4) / units * 1000,
    descent: i16(tables.hhea + 6) / units * 1000,
    bbox: [36, 38, 40, 42].map(p => Math.round(i16(tables.head + p) / units * 1000)),
    width: (text, size) => Array.from(text).reduce((n, c) => n + advance(c.codePointAt(0)), 0) * size / 1000
  };
}

let fontPromise;
export async function loadPdfFonts() {
  fontPromise ||= Promise.all(['liberation-serif-regular.ttf', 'liberation-serif-bold.ttf'].map(async name => {
    const response = await fetch(new URL(name, import.meta.url));
    if (!response.ok) throw Error('Не удалось загрузить шрифт печатной формы.');
    return new Uint8Array(await response.arrayBuffer());
  })).catch(error => { fontPromise = null; throw error; });
  return fontPromise;
}

export async function conclusionPdf(model, fonts) {
  const faces = (fonts || await loadPdfFonts()).map(fontData);
  const used = new Map(), codes = [];
  function textHex(text) {
    let result = '';
    for (const c of text) {
      if (!used.has(c)) { used.set(c, codes.length + 1); codes.push(c); }
      result += hex(used.get(c));
    }
    return result;
  }
  const margin=model.page?.margin;
  const pages = [[]], W = model.page?.width/20||595.28, H = model.page?.height/20||841.89, L = margin?.left/20||70.9, R = margin?.right/20||56.7, TOP = margin?.top/20||56.7, BOTTOM = Math.max(margin?.bottom/20||60,48);
  const width = W - L - R;
  let y = TOP;
  const page = () => pages.at(-1);
  function nextPage() { pages.push([]); y = TOP; }
  function ensure(height) { if (y + height > H - BOTTOM) nextPage(); }
  function draw(text, x, top, size = 12, bold = false) {
    page().push(`BT /F${bold ? 2 : 1} ${size} Tf 1 0 0 1 ${number(x)} ${number(H - top - size)} Tm <${textHex(text)}> Tj ET`);
  }
  function lines(text, available, size, bold) {
    const result = [], font = faces[bold ? 1 : 0];
    for (const part of String(text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
      let line = '';
      for (const word of part.split(/\s+/).filter(Boolean)) {
        if (line && font.width(line + ' ' + word, size) > available) { result.push(line); line = ''; }
        if (font.width(word, size) <= available) { line += (line ? ' ' : '') + word; continue; }
        for (const c of word) {
          if (line && font.width(line + c, size) > available) { result.push(line); line = ''; }
          line += c;
        }
      }
      result.push(line);
    }
    return result;
  }
  function paragraph(text, { size = 12, bold = false, align = 'left', before = 0, after = 5, keepNext = false } = {}) {
    const wrapped = lines(text, width, size, bold), height = size * 1.22;
    ensure(before + height * Math.min(wrapped.length, keepNext ? 3 : 2) + (keepNext ? 30 : 0));
    y += before;
    for (const line of wrapped) {
      ensure(height);
      const measured = faces[bold ? 1 : 0].width(line, size);
      draw(line, align === 'right' ? W - R - measured : align === 'center' ? L + (width - measured) / 2 : L, y, size, bold);
      y += height;
    }
    y += after;
  }
  function table(block) {
    if(block.tableRows){registryTable(block);return;}
    const ratios = block.widths || block.columns.map(() => 1), sum = ratios.reduce((a, b) => a + b, 0);
    const widths = ratios.map(n => width * n / sum), lineHeight = 12.5, pad = 5;
    function row(cells, bold, continuation = false) {
      const wrapped = cells.map((cell, i) => lines(cell, widths[i] - pad * 2, 10, bold));
      const count = Math.max(...wrapped.map(a => a.length));
      let start = 0;
      do {
        let capacity = Math.floor((H - BOTTOM - y - pad * 2) / lineHeight);
        if (capacity < Math.min(count - start, 3)) { nextPage(); if (!bold) header(); capacity = Math.floor((H - BOTTOM - y - pad * 2) / lineHeight); }
        const take = Math.min(capacity, count - start), height = take * lineHeight + pad * 2;
        let x = L;
        for (let col = 0; col < widths.length; col++) {
          page().push(`q ${bold ? '0.94 0.95 0.96 rg' : '1 1 1 rg'} 0.75 0.75 0.75 RG 0.4 w ${number(x)} ${number(H - y - height)} ${number(widths[col])} ${number(height)} re B Q`);
          wrapped[col].slice(start, start + take).forEach((line, j) => draw(line, x + pad, y + pad + j * lineHeight, 10, bold));
          x += widths[col];
        }
        y += height; start += take;
        if (start < count) { nextPage(); if (!bold) header(); }
      } while (start < count);
    }
    const header = () => row(block.columns, true);
    ensure(65); header();
    for (const cells of block.rows) row(cells, false);
    y += 8;
  }
  function registryTable(block){
    const fontSize=block.fontSize||10,lineHeight=fontSize*1.1,pad=block.padding||3,total=block.widths.reduce((a,b)=>a+b,0);
    const widths=block.widths.map(n=>width*n/total),rows=tableGrid(block);
    const xFor=column=>L+widths.slice(0,column).reduce((a,b)=>a+b,0);
    for(const row of rows)for(const cell of row.cells){
      cell.width=widths.slice(cell.column,cell.column+cell.span).reduce((a,b)=>a+b,0);
      cell.lines=lines(cell.text,cell.width-pad*2,fontSize,cell.bold);
    }
    const heights=rows.map(row=>Math.max(lineHeight+pad*2,...row.cells.filter(c=>c.rowSpan===1).map(c=>c.lines.length*lineHeight+pad*2)));
    rows.forEach((row,index)=>row.cells.filter(c=>c.rowSpan>1).forEach(cell=>{
      const current=heights.slice(index,index+cell.rowSpan).reduce((a,b)=>a+b,0),needed=cell.lines.length*lineHeight+pad*2;
      if(needed>current)heights[index+cell.rowSpan-1]+=needed-current;
    }));
    let headerCount=rows.findIndex(r=>!r.header);if(headerCount<0)headerCount=rows.length;
    const headerHeight=heights.slice(0,headerCount).reduce((a,b)=>a+b,0);
    if(headerHeight>H-TOP-BOTTOM-40)throw Error('Заголовок печатной таблицы слишком велик. Сократите цель аудита или наименование объекта.');
    function cellSegment(cell,top,height,start=0,count=cell.lines.length){
      const x=xFor(cell.column);
      page().push(`q 1 1 1 rg 0 0 0 RG 0.4 w ${number(x)} ${number(H-top-height)} ${number(cell.width)} ${number(height)} re B Q`);
      cell.lines.slice(start,start+count).forEach((line,j)=>{
        const measured=faces[cell.bold?1:0].width(line,fontSize);
        draw(line,cell.align==='center'?x+(cell.width-measured)/2:cell.align==='right'?x+cell.width-pad-measured:x+pad,top+pad+j*lineHeight,fontSize,cell.bold);
      });
    }
    function header(){
      for(let n=0;n<headerCount;n++){
        for(const cell of rows[n].cells)cellSegment(cell,y,heights.slice(n,n+cell.rowSpan).reduce((a,b)=>a+b,0));
        y+=heights[n];
      }
    }
    function pageWithHeader(){nextPage();header();}
    ensure(headerHeight+35);header();
    for(let n=headerCount;n<rows.length;n++){
      const row=rows[n],count=Math.max(...row.cells.map(c=>c.lines.length));
      if(row.keepNext&&y+heights[n]+Math.min(heights[n+1]||20,35)>H-BOTTOM)pageWithHeader();
      if(heights[n]<=H-TOP-BOTTOM-headerHeight&&y+heights[n]>H-BOTTOM)pageWithHeader();
      let start=0;
      while(start<count){
        let capacity=Math.floor((H-BOTTOM-y-pad*2)/lineHeight);
        if(capacity<1){pageWithHeader();capacity=Math.floor((H-BOTTOM-y-pad*2)/lineHeight);}
        const take=Math.min(count-start,capacity),height=take*lineHeight+pad*2;
        for(const cell of row.cells)cellSegment(cell,y,height,start,take);
        y+=height;start+=take;
        if(start<count)pageWithHeader();
      }
    }
    y+=8;
  }
  for (const block of model.blocks) {
    if (block.type === 'table') table(block);
    else if (block.type === 'heading') paragraph(block.text, { bold: true, before: 10, after: 7, keepNext: true });
    else if (block.type === 'field') {
      paragraph(block.label + ':', { bold: true, after: 2, keepNext: true });
      paragraph(block.text);
    } else paragraph(block.text, { size: block.size || (block.style === 'Title' ? 14 : 12), bold: block.bold || block.style === 'Title', align: block.align, before: block.style === 'Title' ? (model.registryTemplate?0:14) : 0 });
  }
  pages.forEach((commands, i) => {
    const footer = `${i + 1} / ${pages.length}`, size = 9;
    commands.push(`BT /F1 ${size} Tf 1 0 0 1 ${number((W - faces[0].width(footer, size)) / 2)} 30 Tm <${textHex(footer)}> Tj ET`);
  });

  const objects = [null], add = value => (objects.push(value), objects.length - 1);
  const stream = (data, props = '') => concat([ascii(`<< /Length ${data.length} ${props} >>\nstream\n`), data, ascii('\nendstream')]);
  const fontIds = faces.map((face, i) => {
    const name = i ? 'LiberationSerif-Bold' : 'LiberationSerif';
    const file = add(stream(face.bytes, `/Length1 ${face.bytes.length}`));
    const descriptor = add(ascii(`<< /Type /FontDescriptor /FontName /${name} /Flags 34 /FontBBox [${face.bbox.join(' ')}] /ItalicAngle 0 /Ascent ${number(face.ascent)} /Descent ${number(face.descent)} /CapHeight 660 /StemV ${i ? 120 : 80} /FontFile2 ${file} 0 R >>`));
    const gid = new Uint8Array((codes.length + 1) * 2), gd = new DataView(gid.buffer);
    const widths = codes.map((c, k) => { gd.setUint16((k + 1) * 2, face.glyph(c.codePointAt(0))); return number(face.advance(c.codePointAt(0))); });
    const mapping = add(stream(gid));
    const cid = add(ascii(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /CIDToGIDMap ${mapping} 0 R /W [1 [${widths.join(' ')}]] >>`));
    const pairs = codes.map((c, k) => `<${hex(k + 1)}> <${Array.from({ length: c.length }, (_, n) => hex(c.charCodeAt(n))).join('')}>`);
    const batches = [];
    for (let p = 0; p < pairs.length; p += 100) batches.push(`${Math.min(100, pairs.length - p)} beginbfchar\n${pairs.slice(p, p + 100).join('\n')}\nendbfchar`);
    const unicode = add(stream(ascii(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${batches.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`)));
    return add(ascii(`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${unicode} 0 R >>`));
  });
  const pageTree = add(null);
  const pageIds = pages.map(commands => {
    const content = add(stream(ascii(commands.join('\n'))));
    return add(ascii(`<< /Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${fontIds[0]} 0 R /F2 ${fontIds[1]} 0 R >> >> /Contents ${content} 0 R >>`));
  });
  objects[pageTree] = ascii(`<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
  const title = model.title + ' · ' + model.id + ' · ' + model.language.toUpperCase();
  const unicodeTitle = Array.from({ length: title.length }, (_, n) => hex(title.charCodeAt(n))).join('');
  const info = add(ascii(`<< /Title <FEFF${unicodeTitle}> /Creator (SAQ) /Producer (SAQ Lawyers) >>`));
  const root = add(ascii(`<< /Type /Catalog /Pages ${pageTree} 0 R /Lang (${model.language === 'kz' ? 'kk-KZ' : 'ru-RU'}) /ViewerPreferences << /DisplayDocTitle true >> >>`));
  const parts = [ascii('%PDF-1.7\n%SAQ\n')], offsets = [0];
  let length = parts[0].length;
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = length;
    const data = concat([ascii(`${id} 0 obj\n`), objects[id], ascii('\nendobj\n')]);
    parts.push(data); length += data.length;
  }
  parts.push(ascii(`xref\n0 ${objects.length}\n0000000000 65535 f \n${offsets.slice(1).map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objects.length} /Root ${root} 0 R /Info ${info} 0 R >>\nstartxref\n${length}\n%%EOF\n`));
  return new Blob([concat(parts)], { type: 'application/pdf' });
}
