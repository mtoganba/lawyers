import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData, STAFF, questions, finishReview } from './core.js';
import { DEFAULT_HEAD, objectCases, queueRows, inQueueTab, searchQueue, newPacket, assignExpert, createConclusion, submitConclusion, hasConclusion, isHead, canViewCase, visibleCases } from './workflow.js';

test('этапы одного мероприятия объединяются, одинаковые названия разных мероприятий остаются разными объектами', () => {
  const records = seedData();
  const original = records[0];
  const stage3 = newPacket(records, { ...original, level: 3 });
  const groups = objectCases([...records, stage3]);
  assert.equal(groups.length, records.length);
  assert.equal(groups.find(group => group.id === original.id).stages[3].id, stage3.id);
  const other = newPacket([...records, stage3], { ...original, event: 'ДРУГОЕ-МЕРОПРИЯТИЕ', level: 2 });
  assert.equal(objectCases([...records, stage3, other]).length, records.length + 1);
});

test('мои действия определяются текущим ответственным, на доработке комплект ожидает аудитора', () => {
  const records = seedData();
  const headRows = queueRows(records, DEFAULT_HEAD);
  assert.equal(headRows.filter(row => inQueueTab(row, 'mine')).length, 1);
  const lawyerRows = queueRows(records, STAFF[0]);
  assert.equal(lawyerRows.filter(row => inQueueTab(row, 'mine')).length, 2);
  const rework = queueRows(records, STAFF[2]).find(row => row.stages[2]?.status === 'rework');
  assert.equal(inQueueTab(rework, 'auditor'), true);
  assert.equal(rework.mine, false);
  assert.equal(searchQueue(rework, 'учебный УЧЁТА'), true);
});

test('после завершения экспертизы 2 ожидается заключительный этап, завершённая экспертиза 3 закрывает строку', () => {
  const rows = queueRows(seedData(), DEFAULT_HEAD);
  const main = rows.find(row => row.stages[2]?.status === 'completed');
  assert.equal(main.level, 3);
  assert.equal(main.state, 'Ожидаем аудитора');
  const final = rows.find(row => row.stages[3]?.status === 'completed');
  assert.equal(final.state, 'Завершено');
  const lawyerMain = queueRows(seedData(), STAFF[0]).find(row => row.stages[2]?.status === 'completed');
  assert.equal(lawyerMain.level, 2);
  assert.equal(lawyerMain.state, 'Завершено');
});

test('новые комплекты не наследуют дополнительные проверочные листы и не дублируют существующий этап', () => {
  const values = { name: 'Тестовый объект', bin: '000000001008', event: 'ТЕСТ-1', level: 3 };
  const packet = newPacket([], values);
  assert.deepEqual(packet.directions, []);
  assert.deepEqual(packet.documents.map(doc => doc.id), ['conclusion', 'instruction']);
  assert.equal(questions(packet).length, 9);
  assert.equal(packet.assigned, '');
  assert.equal(hasConclusion(packet), false);
  assert.throws(() => newPacket([packet], values), /уже есть/);
});

test('назначение, создание и рассмотрение заключения сохраняют отдельные роли и исходные черновики', () => {
  const packet = newPacket([], { name: 'Тест', bin: '000000001008', event: 'ТЕСТ-2', level: 2 });
  assert.throws(() => assignExpert(packet, STAFF[0], STAFF[1]), /руководителю/);
  const assigned = assignExpert(packet, STAFF[0], DEFAULT_HEAD);
  assert.equal(packet.assigned, '');
  assert.throws(() => createConclusion(assigned, STAFF[1]), /назначенный юрист/);
  const draft = createConclusion(assigned, STAFF[0]);
  assert.throws(() => submitConclusion(draft, STAFF[0]), /Не проверен критерий/);
  for (const question of questions(draft)) draft.assessments[question.id] = { answer: 'yes' };
  draft.result = { outcome: 'clear', text: 'Правовая оценка завершена.', attachments: [] };
  const review = submitConclusion(draft, STAFF[0]);
  assert.equal(review.status, 'review');
  assert.equal(queueRows([review], DEFAULT_HEAD)[0].mine, true);
  assert.equal(queueRows([review], STAFF[0])[0].mine, false);
  assert.equal(finishReview(review).status, 'completed');
  assert.equal(draft.status, 'work');
});

test('замена назначенного юриста требует причину и сохраняет заполненную оценку', () => {
  const item = seedData().find(item => item.status === 'work' && item.level === 2);
  assert.throws(() => assignExpert(item, STAFF[1], DEFAULT_HEAD), /причину/);
  const next = assignExpert(item, STAFF[1], DEFAULT_HEAD, 'Перераспределение нагрузки');
  assert.deepEqual(next.assessments, item.assessments);
  assert.equal(next.history[0].author, DEFAULT_HEAD);
});

test('руководитель видит все дела, юристы — только назначенные, неизвестная роль не получает доступ', () => {
  const records = seedData();
  assert.deepEqual(visibleCases(records, DEFAULT_HEAD), records);
  for (const actor of STAFF) {
    const allowed = records.filter(item => item.assigned === actor);
    assert.deepEqual(visibleCases(records, actor), allowed);
    for (const item of records) assert.equal(canViewCase(item, actor, records), item.assigned === actor);
    const rows = queueRows(records, actor);
    for (const tab of ['mine', 'legal', 'auditor', 'all']) {
      for (const row of rows.filter(row => inQueueTab(row, tab))) {
        assert.ok(Object.values(row.stages).every(item => item.assigned === actor));
      }
    }
  }
  assert.deepEqual(visibleCases(records, ''), []);
  assert.deepEqual(queueRows(records, 'Неизвестный пользователь'), []);
  assert.equal(canViewCase(null, DEFAULT_HEAD, records), false);
  assert.equal(isHead([], DEFAULT_HEAD), true);
});

test('этапы разных исполнителей фильтруются до объединения объекта, чужой этап не влияет на поиск и мои действия', () => {
  const records = seedData();
  const main = records.find(item => item.level === 2 && item.status === 'work');
  const final = { ...newPacket(records, { ...main, level: 3 }), assigned: STAFF[1], status: 'work' };
  records.push(final);
  const own = queueRows(records, STAFF[1]).find(row => row.stages[3]?.id === final.id);
  assert.deepEqual(Object.keys(own.stages), ['3']);
  assert.equal(own.level, 3);
  assert.equal(own.mine, true);
  assert.equal(searchQueue(own, main.id), false);
  assert.equal(searchQueue(own, final.id), true);
  const head = queueRows(records, DEFAULT_HEAD).find(row => row.stages[2]?.id === main.id);
  assert.deepEqual(Object.keys(head.stages), ['2', '3']);
});

test('замена исполнителя передаёт видимость новому юристу без изменения документов и результатов', () => {
  const records = seedData();
  const item = records.find(item => item.status === 'work' && item.level === 2);
  const next = assignExpert(item, STAFF[1], DEFAULT_HEAD, 'Перераспределение нагрузки');
  const updated = records.map(record => record.id === item.id ? next : record);
  assert.equal(canViewCase(next, item.assigned, updated), false);
  assert.equal(canViewCase(next, STAFF[1], updated), true);
  assert.equal(visibleCases(updated, item.assigned).some(record => record.id === item.id), false);
  assert.deepEqual(next.documents, item.documents);
  assert.deepEqual(next.result, item.result);
  assert.deepEqual(next.assessments, item.assessments);
});

test('назначенное дело остаётся доступно исполнителю при рассмотрении, доработке и завершении', () => {
  const records = seedData();
  const original = records.find(item => item.assigned === STAFF[0]);
  for (const status of ['work', 'review', 'rework', 'completed']) {
    const item = { ...original, status };
    assert.equal(canViewCase(item, STAFF[0], [item]), true);
    assert.equal(canViewCase(item, STAFF[1], [item]), false);
  }
  const delegated = records.map(item => ({ ...item, head: STAFF[1] }));
  assert.equal(isHead(delegated, STAFF[1]), true);
  assert.deepEqual(visibleCases(delegated, STAFF[1]), delegated);
  assert.deepEqual(visibleCases(delegated, DEFAULT_HEAD), delegated);
});
