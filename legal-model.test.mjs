import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData, STAFF } from './core.js';
import * as M from './legal-model.js';
import { printModel, conclusionWord } from './legal-print.js';
import { inflateRawSync } from 'node:zlib';
function wordXml(bytes){
 const b=Buffer.from(bytes),end=b.lastIndexOf(Buffer.from([80,75,5,6]));
 assert.ok(end>=0,'DOCX содержит ZIP-каталог');
 let at=b.readUInt32LE(end+16);
 for(let n=b.readUInt16LE(end+10);n--;){
  const nameLength=b.readUInt16LE(at+28),extra=b.readUInt16LE(at+30),comment=b.readUInt16LE(at+32);
  const name=b.subarray(at+46,at+46+nameLength).toString();
  if(name==='word/document.xml'){
   const local=b.readUInt32LE(at+42),start=local+30+b.readUInt16LE(local+26)+b.readUInt16LE(local+28);
   const data=b.subarray(start,start+b.readUInt32LE(at+20));
   return (b.readUInt16LE(at+10)===8?inflateRawSync(data):data).toString();
  }
  at+=46+nameLength+extra+comment;
 }
 throw Error('Отсутствует word/document.xml');
}
const T='2026-12-02T05:00:00.000Z';
const packet=(level=2)=>M.createPacket([],{name:'Тестовый объект',bin:'000000001008',event:'ТЕСТ-'+level,level},T);
function draft(level=2){
 let i=M.action(packet(level),'assign',M.HEAD,{name:STAFF[0]},T);
 i=M.action(i,'create',STAFF[0],{},T);
 const values=M.clone(M.latest(i).values);
 values.quality.basis=M.QUALITY_FORMS[level].sections[0].fields[0].options[0];
 values.conclusion.decision='Без замечаний';
 values.conclusion.textRu='Тестовый вывод RU';values.conclusion.textKz='Тест қорытындысы KZ';
 return M.action(i,'save',STAFF[0],{values},T);
}
function routed(level=2,remarks=false){
 let i=draft(level);
 if(remarks){const values=M.clone(M.latest(i).values);values.conclusion.decision='С замечаниями';values.remarks=[{id:'r1',document:'Аудиторский отчёт',version:'1',remarkRu:'Замечание RU',remarkKz:'Ескерту KZ',recommendationRu:'Исправить',recommendationKz:'Түзету'}];i=M.action(i,'save',STAFF[0],{values},T);}
 i=M.action(i,'sign',STAFF[0],{},T);
 return M.action(i,'submit',STAFF[0],{},T);
}
test('перенесены только этапы 2 и 3 с отдельными правилами пункта 15',()=>{
 assert.deepEqual(Object.keys(M.QUALITY_FORMS),['2','3']);
 assert.throws(()=>packet(1),/только/);
 assert.equal(M.QUALITY_FORMS[2].sections.find(s=>s.key==='requirements').fields.find(f=>f.key==='recognition').readOnly,true);
 assert.notEqual(M.QUALITY_FORMS[3].sections.find(s=>s.key==='requirements').fields.find(f=>f.key==='recognition').readOnly,true);
 assert.ok(M.QUALITY_FORMS[3].sections.find(s=>s.key==='coverage').fields.some(f=>f.key==='npa'&&f.type==='bilingual'));
 assert.deepEqual(packet(3).documents.map(d=>d.id),['conclusion','instruction']);
});
test('миграция сохраняет прежние двуязычные тексты, оценки, замечания и передачи',()=>{
 const old=seedData().find(i=>i.level===3&&i.status==='work');
 old.result={outcome:'remarks',text:'Вывод RU',textKz:'Қорытынды KZ',attachments:[]};
 old.assessments.scope={answer:'issue',comment:'Комментарий RU',commentKz:'Пікір KZ',npa:'Норма',recommendation:'Исправление'};
 old.versions=[{number:1,documents:structuredClone(old.documents),assessments:structuredClone(old.assessments)}];
 const before=structuredClone(old),i=M.migrateRecords([old])[0],v=M.latest(i);
 assert.deepEqual(old,before);
 assert.equal(v.values.conclusion.textRu,'Вывод RU');assert.equal(v.values.conclusion.textKz,'Қорытынды KZ');
 assert.equal(v.values.remarks[0].remarkRu,'Комментарий RU');assert.equal(v.values.remarks[0].remarkKz,'Пікір KZ');
 assert.deepEqual(i.legacySource.assessments,before.assessments);
 assert.deepEqual(i.vga.archivedConclusions[0].legacy,before.versions[0]);
 assert.deepEqual(M.migrateRecords([i])[0],i);
});
test('полный маршрут требует подпись назначенного юриста и решение руководителя',()=>{
 let i=draft();
 assert.throws(()=>M.action(i,'sign',STAFF[1],{},T),/назначенному/);
 assert.throws(()=>M.action(i,'submit',STAFF[0],{},T),/Сначала/);
 i=M.action(i,'sign',STAFF[0],{},T);assert.equal(M.latest(i).status,'Подписан');
 assert.equal(M.latest(i).expertMark.mode,'demo');
 i=M.action(i,'submit',STAFF[0],{},T);assert.equal(M.latest(i).status,'На утверждении');
 assert.throws(()=>M.action(i,'approve',STAFF[0],{},T),/руководителю/);
 i=M.action(i,'approve',M.HEAD,{},T);assert.equal(M.latest(i).status,'Активный');assert.equal(M.latest(i).headMark.mode,'demo');
});
test('изменение содержания или версии комплекта блокирует подпись и решение',()=>{
 let i=draft();i.documents[0].content='Изменённое содержание';
 assert.throws(()=>M.action(i,'sign',STAFF[0],{},T),/Комплект изменился/);
 i=routed();i.documents[0].version++;
 assert.throws(()=>M.action(i,'approve',M.HEAD,{},T),/Комплект изменился/);
});
test('возврат автоматически создаёт новую редакцию без переноса подписей',()=>{
 const original=routed(),i=M.action(original,'return',M.HEAD,{reason:'Уточнить выводы'},T);
 assert.equal(i.vga.revisions.length,2);
 assert.equal(i.vga.revisions[0].status,'Возвращен на доработку');
 assert.ok(i.vga.revisions[0].expertMark);
 assert.equal(M.latest(i).status,'На доработке');
 assert.equal(M.latest(i).expertMark,null);assert.equal(M.latest(i).route,null);
 assert.deepEqual(M.latest(i).values,original.vga.revisions[0].values);
 assert.ok(M.editable(i,STAFF[0]));
});
test('отклонение заключения сохраняет редакцию, затем юрист создаёт новую',()=>{
 let i=M.action(routed(),'reject',M.HEAD,{reason:'Недостаточно обосновано'},T);
 assert.equal(i.vga.revisions.length,1);assert.equal(M.latest(i).status,'Отклонен');
 i=M.action(i,'revise',STAFF[0],{},T);
 assert.equal(i.vga.revisions.length,2);assert.equal(M.latest(i).status,'Открыто');
 assert.equal(M.latest(i).expertMark,null);
});
test('замена юриста у подписанной редакции не переносит его подпись новому исполнителю',()=>{
 let i=M.action(draft(),'sign',STAFF[0],{},T);
 M.latest(i).attachments=[{name:'Материалы.pdf',size:24,data:'data:application/pdf;base64,dGVzdA=='}];
 assert.throws(()=>M.action(i,'assign',M.HEAD,{name:STAFF[1]},T),/причину/);
 const next=M.action(i,'assign',M.HEAD,{name:STAFF[1],reason:'Замещение'},T);
 assert.equal(next.assigned,STAFF[1]);assert.equal(M.latest(next).owner,STAFF[1]);
 assert.equal(next.vga.revisions.length,2);assert.equal(M.latest(next).expertMark,null);
 assert.ok(next.vga.revisions[0].expertMark);
 assert.deepEqual(M.latest(next).attachments,M.latest(i).attachments);
 assert.equal(M.canView([next],next,STAFF[0]),false);assert.equal(M.canView([next],next,STAFF[1]),true);
});
test('замена руководителя отменяет прежний маршрут и требует новой подписи юриста',()=>{
 const original=routed();M.latest(original).attachments=[{name:'Приложение.txt',size:4,data:'data:text/plain;base64,dGVzdA=='}];
 const i=M.action(original,'change-head',M.HEAD,{name:M.HEADS[1],reason:'Замещение'},T);
 assert.equal(i.head,M.HEADS[1]);assert.equal(i.vga.revisions[0].route.status,'Заменён');
 assert.equal(M.latest(i).status,'Открыто');assert.equal(M.latest(i).expertMark,null);
 assert.deepEqual(M.latest(i).attachments,M.latest(original).attachments);
 assert.ok(JSON.stringify(printModel(i,i.vga.revisions[0]).blocks).includes(M.HEAD));
 assert.equal(M.latest(i).head,M.HEADS[1]);
});
test('замечания исправляет аудитор без новой редакции и без повторной экспертизы',()=>{
 let i=M.action(routed(3,true),'approve',M.HEAD,{},T);
 const before=structuredClone(M.latest(i));i=M.action(i,'source-correction',STAFF[0],{reason:'Исправлен текст'},T);
 assert.equal(M.latest(i).number,before.number);assert.equal(i.documents[0].version,2);
 assert.deepEqual(M.latest(i).sources,before.sources);
 assert.equal(M.hasRemarks(i),true);
 assert.throws(()=>M.action(i,'renew',STAFF[0],{},T),/повторная/);
 assert.throws(()=>M.action(i,'revise',STAFF[0],{},T),/новая редакция/);
});
test('результат «Не соответствуют» после утверждения следует правилу замечаний ВГА',()=>{
 let i=draft(),values=structuredClone(M.latest(i).values);values.conclusion.decision='Не соответствуют';
 i=M.action(i,'save',STAFF[0],{values},T);i=M.action(i,'sign',STAFF[0],{},T);i=M.action(i,'submit',STAFF[0],{},T);i=M.action(i,'approve',M.HEAD,{},T);
 assert.equal(M.hasRemarks(i),true);
});
test('повторная экспертиза актуального изменённого комплекта очищает оценки, сохраняя архив',()=>{
 let i=M.action(routed(),'approve',M.HEAD,{},T);i=M.action(i,'source-correction',M.HEAD,{reason:'Новая редакция документа'},T);
 i=M.action(i,'renew',STAFF[0],{},T);
 assert.equal(M.latest(i).number,2);assert.equal(M.latest(i).sources[0].version,2);
 assert.equal(M.latest(i).values.conclusion.decision,'');assert.equal(i.vga.revisions[0].values.conclusion.textRu,'Тестовый вывод RU');
});
test('отклонение этапа до подписи сохраняет проект в архиве и блокирует новую работу',()=>{
 const i=M.action(draft(),'decline',M.HEAD,{reason:'Комплект направлен поздно'},T);
 assert.equal(M.latest(i),null);assert.ok(i.vga.archivedConclusions.length);
 assert.throws(()=>M.action(i,'assign',M.HEAD,{name:STAFF[1]},T),/Назначение/);
 assert.throws(()=>M.action(i,'create',STAFF[0],{},T),/отклонён/);
 assert.throws(()=>M.action(M.action(draft(),'sign',STAFF[0],{},T),'decline',M.HEAD,{reason:'Поздно'},T),/до подписи/);
});
test('ролевой фильтр применяется к этапам до объединения, сохраняет завершённые собственные дела',()=>{
 const a=draft(2),b=draft(3);b.bin=a.bin;b.event=a.event;b.assigned=STAFF[1];M.latest(b).owner=STAFF[1];
 const records=[a,b];const own=M.groupCases(records,STAFF[0]);
 assert.equal(own.length,1);assert.deepEqual(Object.keys(own[0].stages),['2']);
 assert.equal(M.queue(records,STAFF[1])[0].level,3);
 assert.deepEqual(M.visible(records,M.HEAD),records);assert.deepEqual(M.visible(records,''),[]);
});
test('решение по выводам управляет замечаниями, обязательные строки проверяются',()=>{
 let i=draft(),values=structuredClone(M.latest(i).values);
 values.conclusion.decision='С замечаниями';i=M.action(i,'save',STAFF[0],{values},T);
 assert.equal(M.latest(i).values.requirementRemarks.present,true);
 assert.ok(M.errorsFor(i).some(e=>e.path==='remarks'));
 values=M.latest(i).values;values.remarks=[{id:'r',document:'Отчёт',version:'1',remarkKz:'Тек казахский'}];
 assert.ok(M.errorsFor(i,values).some(e=>e.path.endsWith('.remark')));
 values.conclusion.decision='Без замечаний';i=M.action(i,'save',STAFF[0],{values},T);
 assert.deepEqual(M.latest(i).values.remarks,[]);
});
test('подписание блокируется, если юрист входит в аудиторскую группу',()=>{
 let i=draft();i.auditGroup=[STAFF[0]];
 assert.throws(()=>M.action(i,'sign',STAFF[0],{},T),/аудиторскую группу/);
});
test('новая печатная форма включает все разделы и только выбранную языковую колонку',async()=>{
 const i=routed(3,true),v=M.latest(i);
 v.values.requirements.complianceRu='Требование RU';v.values.requirements.complianceKz='Талап KZ';
 for(const language of ['ru','kz']){
  const model=printModel(i,v,language),text=JSON.stringify(model.blocks);
  assert.ok(text.includes(language==='ru'?'Требование RU':'Талап KZ'));
  assert.ok(!text.includes(language==='ru'?'Талап KZ':'Требование RU'));
  assert.ok(text.includes(language==='ru'?'Замечание RU':'Ескерту KZ'));
  assert.ok(!text.includes('Сводный реестр нарушений'));
  assert.ok(text.includes(language==='ru'?'Сведения об аудиторском мероприятии':'Аудиторлық іс-шара туралы мәліметтер'));
  const xml=wordXml(await (await conclusionWord(model)).arrayBuffer());
  assert.ok(xml.includes(language==='ru'?'Требование RU':'Талап KZ'));
  assert.ok(!xml.includes(language==='ru'?'Талап KZ':'Требование RU'));
  assert.ok(xml.includes(language==='ru'?'Замечание RU':'Ескерту KZ'));
  assert.match(xml,/<w:pgSz w:w="11906" w:h="16838"/);
  assert.ok(xml.includes(v.sources[0].number));
 }
});
