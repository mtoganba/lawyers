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
