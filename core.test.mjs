import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData, questionGroups, questions, progress, finishReview, resubmit, completionErrors, expertiseDocuments } from './core.js';

function reviewedItem() {
  const item = seedData().find(i => i.status === 'work' && i.level === 2);
  for (const q of questions(item)) item.assessments[q.id] = { answer: 'yes' };
  item.result = { outcome: 'clear', text: 'Проверка завершена по представленным материалам.', attachments: [] };
  return item;
}

test('завершение блокируется, если остался непроверенный критерий', () => {
  const item = reviewedItem();
  delete item.assessments.edition;
  assert.throws(() => finishReview(item), /Не проверен критерий/);
  assert.equal(item.status, 'work');
});

test('неприменимый критерий требует пояснения и учитывается в прогрессе', () => {
  const item = reviewedItem();
  item.assessments.evidence = { answer: 'na' };
  assert.equal(progress(item).reviewed, progress(item).total);
  assert.throws(() => finishReview(item), /причину неприменимости/);
  item.assessments.evidence.comment = 'Не относится к представленным материалам.';
  assert.equal(finishReview(item).status, 'completed');
});

test('замечание не позволяет автоматически оформить вывод без замечаний', () => {
  const item = reviewedItem();
  item.assessments.edition = { answer: 'issue', comment: 'Требуется уточнить редакцию нормы.', npa: 'НПА, статья, пункт.', recommendation: 'Уточнить правовую ссылку.' };
  assert.throws(() => finishReview(item), /выберите вывод «С замечаниями»/);
  item.result.outcome = 'remarks';
  assert.equal(finishReview(item).status, 'completed');
});

test('замечание не требует выбора документа и пункта', () => {
  const item = reviewedItem();
  item.result.outcome = 'remarks';
  item.assessments.edition = { answer: 'issue', comment: 'Замечание.', npa: 'Норма.', recommendation: 'Исправление.' };
  assert.deepEqual(completionErrors(item), []);
  assert.equal(finishReview(item).status, 'completed');
});

test('замечания и общий вывод принимают казахский текст без обязательного русского перевода', () => {
  const item = reviewedItem();
  item.result = { outcome: 'remarks', text: '', textKz: 'Құқықтық негіздемені нақтылау қажет.', attachments: [] };
  item.assessments.edition = { answer: 'issue', commentKz: 'Норманың редакциясы көрсетілмеген.', npaKz: 'Қолданылатын НҚА.', recommendationKz: 'Норманың редакциясын нақтылау.' };
  assert.deepEqual(completionErrors(item), []);
  assert.equal(finishReview(item).result.textKz, item.result.textKz);
  item.assessments.edition.npaKz = '  ';
  assert.ok(completionErrors(item).some(message => /норму НПА/.test(message)));
});

test('причина неприменимости может быть заполнена на казахском', () => {
  const item = reviewedItem();
  item.assessments.evidence = { answer: 'na', commentKz: 'Бұл материалдарға қолданылмайды.' };
  assert.deepEqual(completionErrors(item), []);
});

test('повторная передача сохраняет прежние замечания и версии без перезаписи', () => {
  const original = seedData().find(i => i.status === 'rework');
  original.assessments.edition.commentKz = 'Бұрынғы ескерту.';
  original.result.textKz = 'Бұрынғы қорытынды.';
  const next = resubmit(original, '2026-11-27T13:00:00+05:00');
  assert.equal(next.iteration, 2);
  assert.equal(next.documents[0].version, 2);
  assert.equal(next.versions[0].documents[0].version, 1);
  assert.deepEqual(next.versions[0].directions, original.directions);
  assert.equal(next.versions[0].assessments.edition.comment, original.assessments.edition.comment);
  assert.deepEqual(next.assessments, {});
  assert.equal(next.versions[0].assessments.edition.commentKz, 'Бұрынғы ескерту.');
  assert.equal(next.versions[0].result.textKz, 'Бұрынғы қорытынды.');
  assert.equal(next.result.textKz, '');
  next.versions[0].assessments.edition.comment = 'Изменённая копия';
  assert.notEqual(original.assessments.edition.comment, 'Изменённая копия');
  assert.equal(original.status, 'rework');
});

test('результат завершения сохраняет явный вывод юриста и автора', () => {
  const item = reviewedItem();
  const next = finishReview(item, '2026-11-27T14:00:00+05:00');
  assert.equal(next.result.outcome, 'clear');
  assert.equal(next.history[0].author, item.assigned);
  assert.equal(next.completedAt, '2026-11-27T14:00:00+05:00');
  assert.equal(item.status, 'work');
});

test('сохранённая карточка с отключённым направлением сохраняет остальные оценки', () => {
  const item = seedData().find(i => i.status === 'work' && i.level === 2);
  item.directions = ['procurement', 'budget'];
  item.assessments = {
    scope: { answer: 'yes' },
    'proc-contract': { answer: 'issue', comment: 'Сохранённый черновик' }
  };
  const oldAnswers = structuredClone(item.assessments);
  assert.deepEqual(questionGroups(item).map(group => group.id), ['common', 'budget']);
  assert.deepEqual(progress(item), { total: 8, reviewed: 1, issues: 0 });
  assert.deepEqual(item.assessments, oldAnswers);
});


test('сводный реестр исключается только из текущего комплекта уровня 3 с сохранением оценок и прежних передач', () => {
  const item = seedData().find(record => record.level === 3 && record.status === 'work');
  const legacy = { id: 'summary', title: 'Сводный реестр нарушений', number: 'СР-ТЕСТ', version: 1, date: item.received };
  item.documents.push(legacy);
  item.assessments.scope = { answer: 'issue', comment: 'Сохранённое замечание', commentKz: 'Сақталған ескерту' };
  item.result.text = 'Сохранённый вывод';
  item.result.textKz = 'Сақталған қорытынды';
  item.versions = [{ number: 0, documents: structuredClone(item.documents) }];
  const saved = structuredClone(item);
  const current = { ...item, documents: expertiseDocuments(item) };
  assert.deepEqual(current.documents.map(doc => doc.id), ['conclusion', 'instruction']);
  assert.deepEqual(current.assessments, saved.assessments);
  assert.deepEqual(current.result, saved.result);
  assert.deepEqual(current.versions, saved.versions);
  assert.deepEqual(item, saved, 'чтение состава не изменяет исходную сохранённую карточку');
  const next = resubmit({ ...item, status: 'rework' });
  assert.deepEqual(next.documents.map(doc => doc.id), ['conclusion', 'instruction']);
  assert.ok(next.versions[0].documents.some(doc => doc.id === 'summary'));
  assert.deepEqual(next.versions[0].assessments, saved.assessments);
  const main = seedData().find(record => record.level === 2);
  assert.deepEqual(expertiseDocuments(main), main.documents);
  assert.ok(main.documents.some(doc => doc.id === 'register'));
});
