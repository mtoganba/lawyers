import { STATUS, ANSWERS, OUTCOMES, questionGroups, progress, findings } from './core.js?v=no-final-summary-1';
import { tableGrid } from './print-table.js?v=registry-form-1';

const clean = value => String(value ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/\r\n?/g, '\n');
const valueOr = (value, fallback = 'Не указано') => clean(value).trim() || fallback;
const escapeHtml = value => clean(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const formatDate = (value, missing = 'Не указана') => value ? new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Oral' }).format(new Date(value.includes('T') ? value : `${value}T12:00:00+05:00`)) : missing;

const COPY = {
  ru: {
    title: 'Юридическое заключение', draft: 'Проект', completed: 'Результат юридической экспертизы',
    subtitle: level => `По результатам юридической экспертизы ${level}`,
    stage: { 2: 'Основной этап аудиторского мероприятия', 3: 'Заключительный этап аудиторского мероприятия' }, expertise: 'Экспертиза',
    general: 'Общие сведения', object: 'Объект государственного аудита', bin: 'БИН объекта', event: 'Аудиторское мероприятие', received: 'Дата поступления материалов', iteration: 'Передача комплекта документов', status: 'Состояние рассмотрения',
    outcome: 'Общий вывод', result: 'Результат', noOutcome: 'Общий вывод не выбран', justification: 'Обоснование общего вывода',
    documents: 'Рассмотренные документы', documentColumns: ['Документ', 'Номер', 'Дата', 'Версия'], assessment: 'Результаты правовой оценки',
    progress: p => `Проверено критериев: ${p.reviewed} из ${p.total}. Зафиксировано замечаний: ${p.issues}.`, assessmentColumns: ['Критерий', 'Оценка'],
    notApplicable: title => `Неприменимость критерия «${title}»`, remarks: 'Замечания и рекомендации',
    noRemarks: 'Замечания по рассмотренным критериям не зафиксированы.', pendingRemarks: 'На текущем этапе замечания не зафиксированы. Правовая оценка не завершена.',
    finding: 'Замечание', comment: 'Замечание юриста', npa: 'Норма НПА', recommendation: 'Рекомендуемое исправление', reply: 'Ответ аудитора',
    attachments: 'Приложения', author: 'Исполнитель', lawyer: 'Юрист', generated: 'Дата формирования', finished: 'Дата завершения экспертизы',
    missing: 'Не указано', missingDate: 'Не указана', empty: 'Не заполнено', unassigned: 'Не назначен',
    statuses: STATUS, answers: ANSWERS, outcomes: OUTCOMES
  },
  kz: {
    title: 'Заң сараптамасының қорытындысы', draft: 'Жоба', completed: 'Заң сараптамасының нәтижесі',
    subtitle: level => `${level}-деңгейдегі заң сараптамасының нәтижелері бойынша`,
    stage: { 2: 'Аудиторлық іс-шараның негізгі кезеңі', 3: 'Аудиторлық іс-шараның қорытынды кезеңі' }, expertise: 'Сараптама',
    general: 'Жалпы мәліметтер', object: 'Мемлекеттік аудит объектісі', bin: 'Объектінің БСН', event: 'Аудиторлық іс-шара', received: 'Материалдардың келіп түскен күні', iteration: 'Құжаттар топтамасын тапсыру реті', status: 'Қарау мәртебесі',
    outcome: 'Жалпы қорытынды', result: 'Нәтиже', noOutcome: 'Жалпы қорытынды таңдалмаған', justification: 'Жалпы қорытындының негіздемесі',
    documents: 'Қаралған құжаттар', documentColumns: ['Құжат', 'Нөмірі', 'Күні', 'Нұсқа'], assessment: 'Құқықтық бағалау нәтижелері',
    progress: p => `Тексерілген өлшемшарттар: ${p.reviewed} / ${p.total}. Тіркелген ескертулер: ${p.issues}.`, assessmentColumns: ['Өлшемшарт', 'Баға'],
    notApplicable: title => `«${title}» өлшемшартының қолданылмауы`, remarks: 'Ескертулер мен ұсынымдар',
    noRemarks: 'Қаралған өлшемшарттар бойынша ескертулер тіркелмеген.', pendingRemarks: 'Қазіргі кезеңде ескертулер тіркелмеген. Құқықтық бағалау аяқталмаған.',
    finding: 'Ескерту', comment: 'Заңгердің ескертуі', npa: 'НҚА нормасы', recommendation: 'Ұсынылатын түзету', reply: 'Аудитордың жауабы',
    attachments: 'Қосымшалар', author: 'Орындаушы', lawyer: 'Заңгер', generated: 'Қалыптастырылған күні', finished: 'Сараптаманың аяқталған күні',
    missing: 'Көрсетілмеген', missingDate: 'Көрсетілмеген', empty: 'Толтырылмаған', unassigned: 'Тағайындалмаған',
    statuses: { new: 'Жаңа', work: 'Жұмыста', review: 'Қарауда', rework: 'Пысықтауда', completed: 'Аяқталған' },
    answers: { yes: 'Сәйкес келеді', issue: 'Ескертулер бар', na: 'Қолданылмайды', pending: 'Тексерілмеген' },
    outcomes: { clear: 'Ескертулерсіз', remarks: 'Ескертулермен', revised: 'Ескертулер жойылды' }
  }
};
const GROUPS_KZ = { common: 'Жалпы құқықтық бағалау', budget: 'Бюджет заңнамасы', accounting: 'Бухгалтерлік есеп', final: 'Қорытынды құжаттар' };
const QUESTIONS_KZ = {
  scope: 'Құқықтық норманың қолданылуы', edition: 'Заңнаманың редакциясы', grounds: 'Қорытындылардың құқықтық негіздемесі', evidence: 'Растаушы құжаттар', qualification: 'Бұзушылықтарды саралау',
  'bud-norm': 'Бюджет нормаларының қолданылуы', 'bud-funds': 'Қаражатты пайдалану туралы қорытындылардың негіздемесі', 'bud-measures': 'Ұсынылған шаралардың негіздемесі',
  'acc-norm': 'Есепке алу қағидаларының қолданылуы', 'acc-doc': 'Құжаттық негіздеме', 'acc-measures': 'Түзету шараларының негіздемесі',
  'final-consistency': 'Қорытынды құжаттардың өзара сәйкестігі', 'final-recommendations': 'Ұсынымдар мен талаптар', 'final-addressee': 'Нұсқаманың адресаты', 'final-previous': 'Алдыңғы сараптаманы ескеру'
};
const DOCUMENTS_KZ = {
  'Аудиторский отчёт': 'Аудиторлық есеп', 'Реестр нарушений': 'Бұзушылықтар тізілімі', 'Аудиторские доказательства': 'Аудиторлық дәлелдемелер',
  'Аудиторское заключение': 'Аудиторлық қорытынды', 'Предписание на устранение нарушений': 'Бұзушылықтарды жою туралы нұсқама', 'Сводный реестр нарушений': 'Бұзушылықтардың жиынтық тізілімі'
};

export function conclusionModel(item, generatedAt = new Date().toISOString(), language = 'ru') {
  language = language === 'kz' ? 'kz' : 'ru';
  const t = COPY[language];
  const isKz = language === 'kz';
  const narrative = (source, name) => valueOr(source?.[isKz ? `${name}Kz` : name], t.empty);
  const questionTitle = question => isKz ? question.titleKz || QUESTIONS_KZ[question.id] || question.title : question.title;
  const date = value => formatDate(value, t.missingDate);
  const p = progress(item);
  const completed = item.status === 'completed';
  const blocks = [];
  const paragraph = (text, options = {}) => blocks.push({ type: 'paragraph', text: clean(text), ...options });
  const heading = text => blocks.push({ type: 'heading', text });
  const field = (label, value) => blocks.push({ type: 'field', label, text: valueOr(value, t.missing) });
  const table = (columns, rows, widths) => blocks.push({ type: 'table', columns, rows: rows.map(row => row.map(clean)), widths });

  const textField = (label, value) => {
    paragraph(label, { bold: true, keepNext: true });
    paragraph(value);
  };

  paragraph(completed ? t.completed : t.draft, { align: 'right', size: 11 });
  paragraph(t.title, { style: 'Title', align: 'center' });
  paragraph(t.subtitle(item.level), { align: 'center', bold: true });
  paragraph(t.stage[item.level], { align: 'center' });
  paragraph(`${t.expertise} ${item.id}`, { align: 'center', size: 11 });

  heading(t.general);
  field(t.object, isKz ? item.nameKz || item.name : item.name);
  field(t.bin, item.bin);
  field(t.event, item.event);
  field(t.received, date(item.received));
  field(t.iteration, String(item.iteration));
  field(t.status, t.statuses[item.status]);

  heading(t.outcome);
  field(t.result, t.outcomes[item.result.outcome] || t.noOutcome);
  textField(t.justification, narrative(item.result, 'text'));

  heading(t.documents);
  table(t.documentColumns, item.documents.map(doc => [isKz ? doc.titleKz || DOCUMENTS_KZ[doc.title] || doc.title : doc.title, doc.number, date(doc.date), String(doc.version)]), isKz ? [3608, 3100, 1580, 1400] : [3900, 3100, 1580, 1108]);

  heading(t.assessment);
  paragraph(t.progress(p));
  for (const group of questionGroups(item)) {
    paragraph(isKz ? GROUPS_KZ[group.id] || group.title : group.title, { bold: true, keepNext: true });
    table(t.assessmentColumns, group.questions.map(question => [questionTitle(question), t.answers[item.assessments[question.id]?.answer] || t.answers.pending]), [6880, 2808]);
    for (const question of group.questions) {
      const assessment = item.assessments[question.id];
      if (assessment?.answer === 'na') textField(t.notApplicable(questionTitle(question)), narrative(assessment, 'comment'));
    }
  }

  heading(t.remarks);
  const items = findings(item);
  if (!items.length) paragraph(p.reviewed === p.total ? t.noRemarks : t.pendingRemarks);
  items.forEach((finding, index) => {
    paragraph(`${t.finding} ${index + 1}  ${questionTitle(finding)}`, { bold: true, keepNext: true });
    textField(t.comment, narrative(finding, 'comment'));
    textField(t.npa, narrative(finding, 'npa'));
    textField(t.recommendation, narrative(finding, 'recommendation'));
    if (finding.auditorReply || finding.auditorReplyKz) textField(t.reply, narrative(finding, 'auditorReply'));
  });

  if (item.result.attachments?.length) {
    heading(t.attachments);
    item.result.attachments.forEach((file, index) => paragraph(`${index + 1}. ${clean(file.name)}`));
  }
  heading(t.author);
  field(t.lawyer, valueOr(item.assigned, t.unassigned));
  field(t.generated, date(generatedAt));
  if (completed) field(t.finished, date(item.completedAt));

  return { title: t.title, id: item.id, level: item.level, language, draft: !completed, generatedAt, blocks };
}

export function conclusionHtml(model) {
  return model.blocks.map(block => {
    if (block.type === 'heading') return `<h2>${escapeHtml(block.text)}</h2>`;
    if (block.type === 'field') return `<p><strong>${escapeHtml(block.label)}:</strong> ${escapeHtml(block.text).replaceAll('\n', '<br>')}</p>`;
    if (block.type === 'table') {
      const total = block.widths.reduce((sum, width) => sum + width, 0);
      if(block.tableRows){
        const rows=tableGrid(block),headerCount=rows.findIndex(r=>!r.header);
        const renderRows=part=>part.map(row=>`<tr>${row.cells.map(cell=>`<${row.header?'th':'td'} colspan="${cell.span}" rowspan="${cell.rowSpan}" style="text-align:${cell.align||'left'};font-weight:${cell.bold?'bold':'normal'};font-style:${cell.italic?'italic':'normal'}">${escapeHtml(cell.text).replaceAll('\n','<br>')}</${row.header?'th':'td'}>`).join('')}</tr>`).join('');
        return `<table><colgroup>${block.widths.map(w=>`<col style="width:${w/total*100}%">`).join('')}</colgroup><thead>${renderRows(rows.slice(0,headerCount))}</thead><tbody>${renderRows(rows.slice(headerCount))}</tbody></table>`;
      }
      return `<table><colgroup>${block.widths.map(width => `<col style="width:${width / total * 100}%">`).join('')}</colgroup><thead><tr>${block.columns.map(name => `<th scope="col">${escapeHtml(name)}</th>`).join('')}</tr></thead><tbody>${block.rows.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell).replaceAll('\n', '<br>')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }
    const tag = block.style === 'Title' ? 'h1' : 'p';
    return `<${tag}${block.align ? ` style="text-align:${block.align}"` : ''}>${block.bold ? '<strong>' : ''}${escapeHtml(block.text).replaceAll('\n', '<br>')}${block.bold ? '</strong>' : ''}</${tag}>`;
  }).join('\n');
}

export const PRINT_DOCUMENT_CSS = `
@page{size:letter;margin:20mm 20mm 20mm 25mm}
*{box-sizing:border-box}body{margin:0;color:#000;background:#fff}
.legal-document{font-family:"Times New Roman",Times,serif;font-size:12pt;line-height:1.15;color:#000;background:#fff;overflow-wrap:anywhere}
.legal-document h1{font-size:14pt;line-height:1.3;text-align:center;font-weight:bold;margin:0 0 12pt;color:#000}
.legal-document h2{font-size:12pt;line-height:1.3;font-weight:bold;margin:18pt 0 8pt;color:#000;break-after:avoid}
.legal-document p{margin:0 0 6pt;white-space:normal;orphans:2;widows:2}
.legal-document table{width:100%;table-layout:fixed;border-collapse:collapse;margin:8pt 0 12pt;font-size:11pt;line-height:1.15}
.legal-document th,.legal-document td{border:1px solid #d9d9d9;padding:6pt;vertical-align:middle;text-align:left;overflow-wrap:anywhere}
.legal-document th{background:#f2f2f2;color:#000;font-weight:bold}
.legal-document thead{display:table-header-group}.legal-document tr{break-inside:avoid}
@media print{body{margin:0}.legal-document{width:auto!important;min-height:0!important;padding:0!important;margin:0!important;box-shadow:none!important;zoom:1!important}}
`;

export function conclusionPrintHtml(model) {
  return `<!doctype html><html lang="${model.language === 'kz' ? 'kk' : 'ru'}"><head><meta charset="utf-8"><title>${escapeHtml(model.title)} ${escapeHtml(model.id)}</title><style>${PRINT_DOCUMENT_CSS}</style></head><body><article class="legal-document">${conclusionHtml(model)}</article></body></html>`;
}

export function conclusionPreviewHtml(model, zoom = 80) {
  const scale = Math.max(50, Math.min(125, Number(zoom) || 80)) / 100;
  const previewCss = `body{padding:24px;background:#292b2d}.legal-document{width:816px;min-height:1056px;padding:76px 76px 76px 94px;margin:0 auto;zoom:${scale};box-shadow:0 2px 12px #0003}@media print{body{padding:0!important;background:#fff!important}}`;
  return conclusionPrintHtml(model).replace('</style>', `${previewCss}</style>`);
}

export function conclusionFilename(model) {
  const prefix = model.decisionTemplate ? (model.language === 'kz' ? 'Заң_сараптамасының_шешімі' : 'Решение_юридической_экспертизы') : (model.language === 'kz' ? 'Заң_сараптамасының_қорытындысы' : 'Юридическое_заключение');
  return `${prefix}_${clean(model.id).replace(/[^\p{L}\p{N}_-]/gu, '_')}_${model.language === 'kz' ? 'KZ' : 'RU'}.docx`;
}

let enginePromise;
export async function conclusionWord(model) {
  enginePromise ||= import('./docx-9.6.1.js').then(module => module.default);
  const engine = await enginePromise;
  const { Document, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, TableLayoutType, AlignmentType, BorderStyle, VerticalAlign, PageOrientation, Packer } = engine;
  const runs = (text, options = {}) => clean(text).split('\n').map((line, index) => new TextRun({ text: line, ...(index ? { break: 1 } : {}), font: 'Times New Roman', color: '000000', ...options }));
  const alignments = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT };
  const children = model.blocks.map(block => {
    if (block.type === 'table') {
      if(block.tableRows){
        const contentWidth=model.page.contentWidth,total=block.widths.reduce((a,b)=>a+b,0),widths=block.widths.map(w=>Math.round(w*contentWidth/total));
        const border={style:BorderStyle.SINGLE,size:4,color:block.borderColor||'000000'};
        return new Table({width:{size:contentWidth,type:WidthType.DXA},columnWidths:widths,layout:TableLayoutType.FIXED,borders:{top:border,bottom:border,left:border,right:border,insideHorizontal:border,insideVertical:border},rows:tableGrid(block).map(row=>new TableRow({tableHeader:!!row.header,cantSplit:!!row.header,children:row.cells.map(cell=>new TableCell({columnSpan:cell.span,rowSpan:cell.rowSpan,width:{size:widths.slice(cell.column,cell.column+cell.span).reduce((a,b)=>a+b,0),type:WidthType.DXA},verticalAlign:VerticalAlign.TOP,margins:{top:60,bottom:60,left:80,right:80},children:[new Paragraph({alignment:alignments[cell.align||'left'],keepNext:!!row.keepNext,spacing:{after:0,line:220},children:runs(cell.text,{size:(block.fontSize||10)*2,bold:!!cell.bold,italics:!!cell.italic})})]}))}))});
      }
      const border = { style: BorderStyle.SINGLE, size: 6, color: 'D9D9D9' };
      return new Table({
        width: { size: model.page?.contentWidth || 9688, type: WidthType.DXA }, columnWidths: block.widths.map(w => Math.round(w * (model.page?.contentWidth || 9688) / block.widths.reduce((a, b) => a + b, 0))), layout: TableLayoutType.FIXED,
        borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
        rows: [block.columns, ...block.rows].map((row, rowIndex) => new TableRow({
          tableHeader: rowIndex === 0, cantSplit: true,
          children: row.map((text, index) => new TableCell({
            width: { size: Math.round(block.widths[index] * (model.page?.contentWidth || 9688) / block.widths.reduce((a, b) => a + b, 0)), type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER, margins: { top: 110, bottom: 110, left: 120, right: 120 },
            ...(rowIndex === 0 ? { shading: { fill: 'F2F2F2' } } : {}),
            children: [new Paragraph({ spacing: { after: 0, line: 260 }, children: runs(text, { size: 22, bold: rowIndex === 0 }) })]
          }))
        }))
      });
    }
    if (block.type === 'heading') return new Paragraph({ text: block.text, style: 'Heading1', keepNext: true });
    if (block.type === 'field') return new Paragraph({ children: [new TextRun({ text: `${block.label}: `, bold: true }), ...runs(block.text)] });
    return new Paragraph({ children: runs(block.text, { bold: !!block.bold, ...(block.size ? { size: block.size * 2 } : {}) }), ...(block.align ? { alignment: alignments[block.align] } : {}), ...(block.style ? { style: block.style } : {}), keepNext: !!block.keepNext });
  });
  const document = new Document({
    creator: 'SAQ', title: model.title, description: COPY[model.language || 'ru'].subtitle(model.level),
    styles: {
      default: { document: { run: { font: 'Times New Roman', size: model.printStyle?.bodySize||24, color: '000000' }, paragraph: { spacing: { after: 100, line: 276 } } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { font: 'Times New Roman', size: model.printStyle?.titleSize||28, bold: true, color: '000000' }, paragraph: { spacing: { after: model.registryTemplate?60:240 }, alignment: AlignmentType.CENTER } },
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { font: 'Times New Roman', size: 24, bold: true, color: '000000' }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true } }
      ]
    },
    sections: [{ properties: { page: { size: { width: (model.registryTemplate?model.page.height:model.page?.width) || 12240, height: (model.registryTemplate?model.page.width:model.page?.height) || 15840,...(model.registryTemplate?{orientation:PageOrientation.LANDSCAPE}:{}) }, margin: model.page?.margin||{ top: 1134, right: 1134, bottom: 1134, left: 1418 } } }, children }]
  });
  return Packer.toBlob(document);
}

export function remarksText(item) {
  const lines = ['SAQ · ДЕМОНСТРАЦИОННЫЕ ДАННЫЕ', 'Замечания по результатам правовой оценки', item.id, item.name, `БИН: ${item.bin}`, `Аудиторское мероприятие: ${item.event}`];
  for (const [index, finding] of findings(item).entries()) {
    lines.push('', `${index + 1}. ${finding.title}`);
    for (const [field, label] of [['comment', 'Замечание юриста'], ['npa', 'Норма НПА'], ['recommendation', 'Рекомендуемое исправление']]) {
      lines.push(label, `Қазақша: ${valueOr(finding[field + 'Kz'], 'Толтырылмаған')}`, `На русском: ${valueOr(finding[field], 'Не заполнено')}`);
    }
  }
  return lines.join('\n');
}
