import test from 'node:test';
import assert from 'node:assert/strict';
import { violationSource, violationAmounts } from './legal-violations.js';
import * as M from './legal-model.js';
import { printModel } from './legal-print.js';

test('исходные нарушения доступны для просмотра независимо от оценок, пример не заменяет переданные данные',()=>{
 const item={violations:[{id:'v1',paragraph:'4',amount:1200,descriptionRu:'Исходное нарушение',files:[{name:'Доказательство.txt'}]}]};
 const original=structuredClone(item),source=violationSource(item,{example:true});
 assert.equal(source.demo,false);assert.deepEqual(source.rows,item.violations);
 source.rows[0].descriptionRu='Изменение представления';source.rows[0].files[0].name='Другой файл';
 assert.deepEqual(item,original);
 for(const schema of [M.QUALITY_FORMS[2],M.schemaFor(3,{formVersion:2})]){
  const sections=schema.sections,view=sections.find(s=>s.key==='violationsView');
  assert.equal(view.view,'violations');assert.deepEqual(view.fields,[]);
  assert.ok(sections.indexOf(view)<sections.findIndex(s=>s.key==='registryAssessments'));
 }
 assert.ok(!M.QUALITY_FORMS[3].sections.some(s=>s.key==='violationsView'));
});
test('суммы нарушения используют все меры, сохраняют нулевые значения и переданный остаток',()=>{
 assert.deepEqual(violationAmounts({amount:'2 500,5',recovered:500,restored:200,accounted:50,conformed:10.5}),{amount:2500.5,remaining:1740,resolved:760.5});
 assert.deepEqual(violationAmounts({amount:100,recovered:25,remaining:50}),{amount:100,remaining:50,resolved:50});
 assert.deepEqual(violationAmounts({amount:0}),{amount:0,remaining:0,resolved:0});
 assert.deepEqual(violationAmounts({}),{amount:null,remaining:null,resolved:null});
});
test('учебный пример показывается только по запросу и не изменяет дело, оценки и печатную форму',()=>{
 const time='2026-12-03T09:00:00.000Z';
 let item=M.createPacket([],{name:'Тестовый объект',bin:'000000000123',event:'ПРИМЕР-1',level:3},time);
 const actor=M.ACTORS.find(a=>a.role==='Юрист').name;
 item=M.action(item,'assign',M.HEAD,{name:actor},time);item=M.action(item,'create',actor,{},time);
 const original=structuredClone(item),printed=printModel(item,M.latest(item),'ru');
 assert.deepEqual(violationSource(item),{rows:[],demo:false});
 const example=violationSource(item,{example:true});
 assert.equal(example.demo,true);assert.equal(example.rows.length,2);
 assert.ok(example.rows[0].files[0].data.startsWith('data:text/plain'));
 assert.deepEqual(item,original);assert.deepEqual(M.latest(item).values.registryAssessments,[]);
 assert.deepEqual(printModel(item,M.latest(item),'ru'),printed);
 assert.ok(!JSON.stringify(printed).includes('Учебный пример'));
});

const lawyer=M.ACTORS.find(a=>a.role==='Юрист').name;
const assignment={level:2,bin:'000000000123',event:'30101-26-00042-ТА',name:'Центр',purpose:'Проверка',nameKz:'Орталық',purposeKz:'Тексеру',violationCount:50};
function newDraft(params={}){
 const i=M.createPacket([],{...assignment,...params});
 return M.action(M.action(i,'assign',M.HEAD,{name:lawyer}),'create',lawyer);
}
const answer={qualification:'correct',legislation:'correct',evidence:'complete',decision:'Без замечаний'};
const printedRows=i=>printModel(i,M.latest(i)).blocks.find(b=>b.type==='table').tableRows.filter(r=>typeof r.cells[0]==='string');
test('все 50 пунктов реестра создаются сразу, пропуск даже одного препятствует подписи',()=>{
 let i=newDraft(),v=M.latest(i);
 assert.equal(v.values.registryAssessments.length,50);
 assert.equal(M.schemaFor(2,v).sections.some(s=>s.key==='violationsView'),false);
 const values=structuredClone(v.values);
 values.registryAssessments.forEach(r=>Object.assign(r,answer));
 values.registryAssessments.splice(24,1);
 values.registryAssessments.push({violationId:'extra',...answer});
 values.registryAssessments.reverse();
 i=M.action(i,'save',lawyer,{values});
 const rows=M.latest(i).values.registryAssessments;
 assert.deepEqual(rows.map(r=>r.violationId),i.violations.map(s=>s.id));
 assert.ok(M.errorsFor(i).every(e=>e.path.startsWith('registryAssessments.24.')));
 assert.throws(()=>M.action(i,'sign',lawyer),/Оценка №25/);
 Object.assign(rows[24],answer);
 assert.doesNotThrow(()=>M.action(i,'sign',lawyer));
 assert.deepEqual(M.latest(M.migrateRecords([i])[0]).values.registryAssessments,rows);
});
for(const lang of ['ru','kz'])test('печать из исходного реестра в порядке пунктов, язык '+lang,()=>{
 const fields=lang==='ru'?['descriptionRu','referenceRu']:['descriptionKz','referenceKz'];
 const violations=[{id:'z',descriptionRu:'Первый',descriptionKz:'Бірінші',referenceRu:'Встречная проверка, п. 4',referenceKz:'Үстеме тексеру, 4-тармақ'},{id:'a',descriptionRu:'Второй',descriptionKz:'Екінші',paragraph:'8'}];
 let i=newDraft({caseLanguage:lang,violations});
 const v=M.latest(i),values=structuredClone(v.values);
 values.registryAssessments[0][fields[0]]='Изменено';
 Object.assign(values.registryAssessments[1],answer,{noteRu:'2',noteKz:'2'});
 i=M.action(i,'save',lawyer,{values});
 assert.equal(M.latest(i).values.registryAssessments[0][fields[0]],violations[0][fields[0]]);
 M.latest(i).values.registryAssessments.reverse();
 i.violations[0][fields[0]]='Обновлено';
 const [a,b]=printedRows(i);
 assert.equal(a.cells[0],'1. '+violations[0][fields[0]]+'\n'+violations[0][fields[1]]);
 assert.ok(b.cells[0].startsWith('2. '+violations[1][fields[0]]));
 assert.equal(b.cells[5],'2');
 assert.ok(M.sourceChanged(i));
 assert.throws(()=>M.action(i,'sign',lawyer),/Комплект изменился/);
});
test('в новой редакции повторно оцениваются изменённые пункты, остальные ответы привязаны по id',()=>{
 const i=newDraft({violationCount:2}),v=M.latest(i);
 v.values.registryAssessments.forEach(r=>Object.assign(r,answer,{noteRu:r.violationId}));
 i.violations.reverse();
 i.violations[1].descriptionRu='Новая редакция';
 const updated=M.action(i,'revise',lawyer);
 const [unchanged,changed]=M.latest(updated).values.registryAssessments;
 assert.equal(unchanged.noteRu,'demo-2');
 assert.equal(changed.descriptionRu,'Новая редакция');
 assert.equal(changed.decision,undefined);
 assert.equal(changed.noteRu,undefined);
 assert.equal(M.sourceChanged(updated),false);
 assert.deepEqual(updated.vga.revisions[0],v);
});
test('счётчик действует только на основном этапе и не подменяет входящий реестр',()=>{
 for(const violationCount of [0,1.5,'abc',1001])assert.throws(()=>newDraft({violationCount}),/нарушений/);
 assert.throws(()=>newDraft({violations:[{id:'x'},{id:'x'}]}),/идентификатор/);
 const i=newDraft({level:3});
 assert.deepEqual(i.violations,[]);
 assert.equal(M.latest(i).registrySources,undefined);
});
