import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { seedData, questionGroups } from './core.js';
import { conclusionModel, conclusionHtml, conclusionWord, conclusionFilename, conclusionPrintHtml, remarksText } from './print-forms.js';

function zipEntry(bytes, filename) {
  const buffer = Buffer.from(bytes);
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(end >= 0, 'ZIP directory must exist');
  const count = buffer.readUInt16LE(end + 10);
  let offset = buffer.readUInt32LE(end + 16);
  for (let index = 0; index < count; index++) {
    assert.equal(buffer.readUInt32LE(offset), 0x02014b50);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString();
    if (name === filename) {
      const method = buffer.readUInt16LE(offset + 10);
      const length = buffer.readUInt32LE(offset + 20);
      const local = buffer.readUInt32LE(offset + 42);
      const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
      const data = buffer.subarray(start, start + length);
      return (method === 8 ? inflateRawSync(data) : data).toString('utf8');
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error(`Missing ZIP entry: ${filename}`);
}

function bilingualItem() {
  const item = seedData().find(record => record.status === 'rework');
  item.result.outcome = 'remarks';
  item.result.text = 'Вывод юриста по представленным документам.';
  item.result.textKz = 'Ұсынылған материалдар бойынша заңгердің қорытындысы.';
  item.assessments.edition.commentKz = 'Норманың редакциясын нақтылау қажет.';
  item.assessments.edition.npaKz = 'Қолданылатын НҚА <редакциясы> & 4-тармақ.';
  item.assessments.edition.recommendationKz = 'Құқықтық негіздемені нақтылау.';
  item.assessments.edition.point = 'HIDDEN-LEGACY-POINT';
  item.assessments.edition.documentId = 'HIDDEN-LEGACY-DOCUMENT';
  item.assessments.edition.npa = 'Норма <пример> & пункт 4';
  item.assessments.scope = { answer: 'na', comment: 'Причина неприменимости на русском.', commentKz: 'Қазақша қолданылмау себебі.' };
  return item;
}

for (const language of ['ru', 'kz']) {
  test(`${language.toUpperCase()}: просмотр и DOCX содержат только текст выбранного языка`, async () => {
    const item = bilingualItem();
    const kz = language === 'kz';
    const model = conclusionModel(item, '2026-11-30T14:00:00+05:00', language);
    const html = conclusionHtml(model);
    const ownText = kz ? item.result.textKz : item.result.text;
    const otherText = kz ? item.result.text : item.result.textKz;
    const npa = kz ? 'Қолданылатын НҚА &lt;редакциясы&gt; &amp; 4-тармақ.' : 'Норма &lt;пример&gt; &amp; пункт 4';
    const reason = kz ? item.assessments.scope.commentKz : item.assessments.scope.comment;
    const otherReason = kz ? item.assessments.scope.comment : item.assessments.scope.commentKz;
    assert.equal(model.language, language);
    for (const text of [ownText, npa, reason, kz ? 'Заң сараптамасының қорытындысы' : 'Юридическое заключение']) assert.ok(html.includes(text), text);
    for (const text of [otherText, otherReason, 'HIDDEN-LEGACY', '<th scope="col">Қазақша</th>', 'Документ не выбран']) assert.ok(!html.includes(text), text);
    assert.ok(conclusionPrintHtml(model).includes(`<html lang="${kz ? 'kk' : 'ru'}">`));
    assert.equal(item.assessments.edition.point, 'HIDDEN-LEGACY-POINT');
    const blob = await conclusionWord(model);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
    const xml = zipEntry(bytes, 'word/document.xml');
    assert.ok(zipEntry(bytes, '[Content_Types].xml').includes('wordprocessingml.document.main+xml'));
    for (const text of [item.name, item.event, ownText, npa, reason, item.documents[0].number]) assert.ok(xml.includes(text), text);
    for (const text of [otherText, otherReason, 'HIDDEN-LEGACY']) assert.ok(!xml.includes(text), text);
    assert.match(conclusionFilename(model), new RegExp(`_${language.toUpperCase()}\\.docx$`));
  });
}

test('при отсутствии перевода печатная версия показывает незаполненное поле без подстановки другого языка', () => {
  const item = bilingualItem();
  const saved = structuredClone(item);
  delete item.result.textKz;
  delete item.assessments.edition.commentKz;
  const kz = conclusionHtml(conclusionModel(item, undefined, 'kz'));
  assert.ok(kz.includes('Толтырылмаған'));
  assert.ok(!kz.includes(item.result.text));
  assert.ok(!kz.includes(item.assessments.edition.comment));
  delete item.result.text;
  item.result.textKz = saved.result.textKz;
  const ru = conclusionHtml(conclusionModel(item));
  assert.ok(ru.includes('Не заполнено'));
  assert.ok(!ru.includes(item.result.textKz));
});

test('казахская версия переводит шаблон, документы, все направления и критерии уровней 2 и 3', () => {
  for (const level of [2, 3]) {
    const item = { ...bilingualItem(), level, directions: ['budget', 'accounting'] };
    const groups = questionGroups(item);
    const html = conclusionHtml(conclusionModel(item, undefined, 'kz'));
    for (const label of [...groups.map(g => g.title), ...groups.flatMap(g => g.questions.map(q => q.title)), 'Состояние рассмотрения', 'Не проверено', 'Есть замечания', 'Аудиторский отчёт']) assert.ok(!html.includes(label), label);
    assert.ok(html.includes('Заңгердің ескертуі'));
    assert.ok(html.includes('Ескертулермен'));
    assert.ok(html.includes('Аудиторлық есеп'));
  }
});

test('TXT сохраняет обе колонки независимо от отдельной печатной версии', () => {
  const item = bilingualItem();
  const txt = remarksText(item);
  assert.ok(txt.includes(item.assessments.edition.commentKz));
  assert.ok(txt.includes(item.assessments.edition.npa));
  assert.ok(!txt.includes('HIDDEN-LEGACY'));
});

test('незавершённые формы помечаются проектом, завершённые — результатом без отметки о подписи', () => {
  for (const language of ['ru', 'kz']) {
    const item = seedData().find(record => record.status === 'new');
    const model = conclusionModel(item, '2026-11-30T14:00:00+05:00', language);
    const html = conclusionHtml(model);
    assert.equal(model.draft, true);
    assert.ok(html.includes(language === 'kz' ? 'Жоба' : 'Проект'));
    assert.ok(html.includes(language === 'kz' ? 'Тексерілмеген' : 'Не проверено'));
    assert.ok(html.includes(language === 'kz' ? 'Жалпы қорытынды таңдалмаған' : 'Общий вывод не выбран'));
    const complete = seedData().find(record => record.status === 'completed');
    const completeModel = conclusionModel(complete, undefined, language);
    assert.equal(completeModel.draft, false);
    assert.ok(!conclusionHtml(completeModel).includes(language === 'kz' ? 'Жоба' : 'Проект'));
    assert.ok(!html.includes('подписан'));
  }
});

test('печатные формы уровня 3 содержат заключение и предписание без сводного реестра', async () => {
  const item = seedData().find(record => record.level === 3);
  for (const language of ['ru', 'kz']) {
    const model = conclusionModel(item, undefined, language);
    const documents = model.blocks.find(block => block.type === 'table');
    assert.equal(documents.rows.length, 2);
    const html = conclusionHtml(model);
    const blob = await conclusionWord(model);
    const xml = zipEntry(new Uint8Array(await blob.arrayBuffer()), 'word/document.xml');
    for (const text of ['Сводный реестр нарушений', 'Бұзушылықтардың жиынтық тізілімі']) {
      assert.ok(!html.includes(text));
      assert.ok(!xml.includes(text));
    }
    for (const doc of item.documents) assert.ok(xml.includes(doc.number));
  }
});
