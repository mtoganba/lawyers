import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData, STAFF } from './core.js';
import * as M from './legal-model.js';
import { printModel, conclusionWord } from './legal-print.js';
import { inflateRawSync } from 'node:zlib';
import { CATEGORIES, DOCUMENT_DECISION_VERSION, REGISTRY_FIELDS, registryRowErrors } from './legal-schema.js';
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
test('новый реестр пуст, адресная очистка удаляет задания шести объектов на обоих этапах и сохраняет другие дела',()=>{
 assert.deepEqual(M.initialRecords(),[]);
 const old=seedData(),extra={...old[0],id:'ЮЭ-2026-0099',name:'Другой объект'},sameObjectStage3={...old[0],id:'ЮЭ-2026-0100',level:3};
 const before=M.clone([...old,extra,sameObjectStage3]);
 assert.deepEqual(M.removeRequestedDemoTasks(before),[extra]);
 assert.deepEqual(before,[...old,extra,sameObjectStage3]);
 assert.deepEqual(M.removeRequestedDemoTasks([{...old[2],name:'  ГУ "Учебный центр бухгалтерского учета"  '}]),[]);
});
test('ручное задание создаётся без данных прежних объектов, сохраняет RU/KZ и текущего руководителя',()=>{
 const values={name:' Новый объект ',nameKz:' Жаңа объект ',bin:'000000000123',event:' РУЧ-2026-1 ',level:3,purpose:' Введённая цель ',purposeKz:' Енгізілген мақсат '};
 const i=M.createPacket([],values,T,M.HEAD);
 assert.equal(i.head,M.HEAD);assert.equal(i.assigned,'');assert.equal(i.origin,'manual-demo');
 assert.equal(i.name,'Новый объект');assert.equal(i.nameKz,'Жаңа объект');
 assert.equal(i.purpose,'Введённая цель');assert.equal(i.purposeKz,'Енгізілген мақсат');assert.equal(i.purposeDemo,false);
 assert.deepEqual(i.auditGroup,[]);assert.deepEqual(i.directions,[]);assert.deepEqual(i.vga.revisions,[]);
 assert.equal(i.history[0].author,M.HEAD);assert.match(i.history[0].action,/вручную/);
 assert.ok(!i.history.some(e=>/поступил из ВГА/.test(e.action)));
 assert.deepEqual(i.documents.map(d=>d.id),['conclusion','instruction','approval-order']);
 assert.equal(i.documents[2].title,'Приказ об утверждении аудиторского заключения');
 const assigned=M.action(i,'assign',M.HEAD,{name:STAFF[0]},T),draft=M.action(assigned,'create',STAFF[0],{},T);
 assert.equal(M.latest(draft).values.context.objectRu,i.name);assert.equal(M.latest(draft).values.context.objectKz,i.nameKz);
 assert.equal(M.latest(draft).values.context.purposeRu,i.purpose);assert.equal(M.latest(draft).values.context.purposeKz,i.purposeKz);
});
test('создание доступно руководителю, дубли этапа не создаются, второй этап того же объекта допустим',()=>{
 const i=packet(),values={name:i.name,bin:i.bin,event:' '+i.event+' ',level:2};
 assert.throws(()=>M.createPacket([],values,T,STAFF[0]),/только руководителю/);
 assert.throws(()=>M.createPacket([i],values,T,M.HEAD),/уже существует/);
 const next=M.createPacket([i],{...values,level:3},T,M.HEAD);
 assert.notEqual(next.id,i.id);assert.equal(M.groupCases([i,next],M.HEAD).length,1);
 assert.deepEqual(Object.keys(M.groupCases([i,next],M.HEAD)[0].stages),['2','3']);
});
const assessment = (id='a') => ({id,descriptionRu:'Описание '+id,descriptionKz:'Сипаттама '+id,category:'spending',qualification:'correct',kind:'financial',legislation:'correct',evidence:'complete',administrative:''});
function draft(level=2,source=packet(level)){
 let i=M.action(source,'assign',M.HEAD,{name:STAFF[0]},T);
 i=M.action(i,'create',STAFF[0],{},T);
 const values=M.clone(M.latest(i).values);
 if(level===3)values.documentDecisions=M.latest(i).sources.map(()=>'Без замечаний');
 else{
  values.conclusion.decision='Без замечаний';
  values.conclusion.textRu='Тестовый вывод RU';values.conclusion.textKz='Тест қорытындысы KZ';
  values.registryAssessments=[assessment()];
 }
 return M.action(i,'save',STAFF[0],{values},T);
}
const exampleRemark={id:'r1',document:'Аудиторский отчёт',version:'1',remarkRu:'Замечание RU',remarkKz:'Ескерту KZ',recommendationRu:'Исправить',recommendationKz:'Түзету'};
const documentRemark={textRu:'Уточнить срок исполнения предписания',textKz:'Нұсқаманы орындау мерзімін нақтылау'};
function routed(level=2,remarks=false,source){
 let i=draft(level,source);
 if(remarks){
  const values=M.clone(M.latest(i).values);
  if(level===3){
   values.documentDecisions[1]='С замечаниями';
   values.documentRemarks[1]=documentRemark;
  }
  else{values.conclusion.decision='С замечаниями';values.remarks=[exampleRemark];}
  i=M.action(i,'save',STAFF[0],{values},T);
 }
 if(level===2)i=M.action(i,'sign',STAFF[0],{},T);
 return M.action(i,'submit',STAFF[0],{},T);
}
function legacySigned(item){
 const previous=M.clone(item),version=M.latest(previous);
 version.status='Подписан';
 version.expertMark={by:STAFF[0],at:T,mode:'demo'};
 return previous;
}
test('утверждение присваивает сквозные номера ЮЗ обоим этапам по реквизитам дела ЭВГА',()=>{
 const values={name:'Тестовый объект',bin:'000000001008',event:'30101-26-24885-ТА'};
 const pending=routed(2,false,M.createPacket([],{...values,level:2},T));
 assert.equal(M.latest(pending).registrationNumber,undefined);
 const returned=M.action(pending,'return',M.HEAD,{reason:'Уточнить данные'},T);
 assert.equal(M.latest(returned).registrationNumber,undefined);

 const primary=M.action(pending,'approve',M.HEAD,{},T);
 const saved=M.migrateRecords(JSON.parse(JSON.stringify([primary])))[0];
 assert.equal(M.latest(saved).registrationNumber,'ЮЗ-30101-26-000001/24885');
 const finalStage=routed(3,false,M.createPacket([saved],{...values,level:3},T));
 const final=M.action(finalStage,'approve',M.HEAD,{records:[saved,finalStage]},T);
 assert.equal(M.latest(final).registrationNumber,'ЮЗ-30101-26-000002/24885');
 assert.throws(()=>M.action(final,'approve',M.HEAD,{records:[saved,final]},T),/Согласование доступно/);
});
test('ручные реквизиты ЭВГА учитывают год перечня, а текущий год определяется по времени Казахстана',()=>{
 const values={name:'Тестовый объект',bin:'000000001008',event:'РУЧ-2026-1',level:3,authorityCode:'30102',evgaCaseNumber:'38'};
 const planned=routed(3,false,M.createPacket([],{...values,registrationYear:'2027'},T));
 const first=M.action(planned,'approve',M.HEAD,{},T);
 assert.equal(M.latest(first).registrationNumber,'ЮЗ-30102-27-000001/00038');
 const another=routed(3,false,M.createPacket([first],{...values,event:'РУЧ-2026-2'},T));
 const second=M.action(another,'approve',M.HEAD,{records:[first]},'2026-12-31T20:00:00.000Z');
 assert.equal(M.latest(second).registrationNumber,'ЮЗ-30102-27-000002/00038');
 assert.throws(()=>M.createPacket([],{...values,authorityCode:'301'},T),/пяти цифр/);
 assert.throws(()=>M.createPacket([],{...values,evgaCaseNumber:'А1234'},T),/ЭВГА цифрами/);
});
test('печатные формы RU и KZ содержат номер ЮЗ и замечания по документам заключительного этапа',async()=>{
 for(const level of [2,3]){
  const pending=routed(level,level===3);
  assert.ok(!printModel(pending,M.latest(pending)).blocks.some(block=>block.text?.includes('Регистрационный номер')));
  const approved=M.action(pending,'approve',M.HEAD,{},T);
  const version=M.latest(approved);
  for(const [language,label] of [['ru','Регистрационный номер'],['kz','Тіркеу нөмірі']]){
   const model=printModel(approved,version,language);
   const number=label+' '+version.registrationNumber;
   assert.ok(model.blocks.some(block=>block.text===number));
   const word=await conclusionWord(model);
   const xml=wordXml(await word.arrayBuffer());
   assert.ok(xml.includes(number));
   if(level===3){
    assert.ok(xml.includes(language==='ru'?'Согласовано · демо':'Келісілді · демо'));
    assert.doesNotMatch(xml,/Подписано юристом|Заңгер қол қойды/);
    const table=model.blocks.find(block=>block.type==='table');
    const remark=language==='ru'?documentRemark.textRu:documentRemark.textKz;
    assert.equal(table.rows[1][5],remark);assert.equal(table.rows[0][5],'—');
    assert.ok(xml.includes(remark));
    assert.ok(!xml.includes(language==='ru'?documentRemark.textKz:documentRemark.textRu));
   }
  }
 }
});
test('основной этап содержит оценку по реестру, на заключительном этапе решения заполняются по документам',()=>{
 assert.deepEqual(Object.keys(M.QUALITY_FORMS),['2','3']);
 assert.throws(()=>packet(1),/только/);
 for(const schema of [M.QUALITY_FORMS[2],M.schemaFor(3,{formVersion:2})]){
  for(const key of ['requirements','coverage','coverageSummary','requirementRemarks','remarks'])assert.ok(!schema.sections.some(s=>s.key===key));
  assert.ok(!schema.sections[0].fields.some(f=>f.key==='basis'));
  assert.deepEqual(schema.sections.find(s=>s.key==='context').fields.map(f=>f.key),['object','purpose']);
  assert.equal(schema.sections.find(s=>s.key==='registryAssessments').collection,true);
  assert.equal(schema.sections.find(s=>s.key==='conclusion').title,'Выводы и рекомендации по реестру');
 }
 const final=M.QUALITY_FORMS[3];
 assert.equal(final.version,DOCUMENT_DECISION_VERSION);
 assert.deepEqual(final.sections.map(s=>s.key),['quality','documentDecisions']);
 const previous=M.schemaFor(3,{formVersion:3});
 assert.deepEqual(previous.sections.flatMap(s=>s.fields).map(f=>f.key),['decision']);
 assert.equal(M.latest(draft(2)).formVersion,2);assert.equal(M.latest(draft(3)).formVersion,DOCUMENT_DECISION_VERSION);
});
test('четыре разные категории соответствуют шаблону, вид всегда видим и содержит финансовые и процедурные',()=>{
 assert.equal(CATEGORIES.length,4);assert.equal(new Set(CATEGORIES.map(c=>c.ru)).size,4);
 assert.match(CATEGORIES.at(-1).ru,/процедурным нарушениям/);
 assert.deepEqual(REGISTRY_FIELDS.find(f=>f.key==='kind').options,['financial','procedural']);
 assert.equal(REGISTRY_FIELDS.find(f=>f.key==='kind').showWhen,undefined);
});
test('сводка дат использует даты дела ВГА, сохраняет неполный диапазон и не меняет исходные данные',()=>{
 const i=packet();i.caseDates={periodFrom:'2024-01-01',periodTo:'2024-12-31',start:'2026-10-05',end:'2026-11-20'};
 i.auditPeriod='Прежний период';i.auditDuration='Прежние сроки';const before=M.clone(i),dates=M.auditDateSummary(i);
 assert.equal(dates.period,'01.01.2024 — 31.12.2024');assert.equal(dates.term,'05.10.2026 — 20.11.2026');
 assert.equal(dates.periodDemo,false);assert.equal(dates.termDemo,false);assert.deepEqual(i,before);
 delete i.caseDates.end;assert.equal(M.auditDateSummary(i).term,'05.10.2026 — Не указано');assert.equal(M.auditDateSummary(i).termDemo,false);
});
test('сводка сохраняет прежние периоды и сроки, отсутствующие данные обозначает демонстрационными',()=>{
 const i=packet(),v={values:{context:{period:'Период из сохранённой формы',duration:'Сроки из сохранённой формы'}}};
 assert.deepEqual(M.auditDateSummary(i,v),{period:'Период из сохранённой формы',term:'Сроки из сохранённой формы',periodDemo:false,termDemo:false});
 const dates=M.auditDateSummary(i);assert.equal(dates.period,'01.01.2025 — 31.12.2025');assert.equal(dates.term,'01.12.2026 — 02.12.2026');
 assert.equal(dates.periodDemo,true);assert.equal(dates.termDemo,true);
});
test('признаки аудита читаются из дела ВГА, ложный электронный признак означает традиционный аудит',()=>{
 const source={auditType:'Аудит финансовой отчетности',checkType:'Внеплановый',electronic:false},original=M.clone(source);
 assert.deepEqual(M.auditMetadata(source),{auditType:'Аудит финансовой отчетности',checkType:'Внеплановый',format:'Традиционный аудит',auditTypeDemo:false,checkTypeDemo:false,formatDemo:false});
 assert.deepEqual(source,original);
 source.electronic=true;assert.equal(M.auditMetadata(source).format,'Электронный аудит');
 delete source.checkType;const partial=M.auditMetadata(source);
 assert.equal(partial.auditType,'Аудит финансовой отчетности');assert.equal(partial.auditTypeDemo,false);
 assert.equal(partial.checkType,'Плановый');assert.equal(partial.checkTypeDemo,true);assert.equal(partial.formatDemo,false);
 assert.deepEqual(M.auditMetadata({}),{auditType:'Аудит соответствия',checkType:'Плановый',format:'Традиционный аудит',auditTypeDemo:true,checkTypeDemo:true,formatDemo:true});
});
test('выбранные признаки демонстрационного задания сохраняются после переноса и создания заключения',()=>{
 for(const format of ['false','true']){
  let i=M.createPacket([],{name:'Объект',bin:'000000000123',event:'МЕТА-1',level:2,auditType:M.AUDIT_TYPES[1],checkType:'Внеплановый',electronic:format},T);
  assert.equal(i.electronic,format==='true');
  i=M.action(i,'assign',M.HEAD,{name:STAFF[0]},T);i=M.action(i,'create',STAFF[0],{},T);
  const restored=M.migrateRecords([i])[0],meta=M.auditMetadata(restored);
  assert.equal(meta.auditType,'Аудит финансовой отчетности');assert.equal(meta.checkType,'Внеплановый');
  assert.equal(meta.format,format==='true'?'Электронный аудит':'Традиционный аудит');
  assert.equal(meta.auditTypeDemo,true);assert.equal(meta.checkTypeDemo,true);assert.equal(meta.formatDemo,true);
  assert.deepEqual(M.latest(restored).values,M.latest(i).values);
 }
});
test('описание нарушения допускает любой из двух языков и не принимает пробелы, оценки валидируются отдельно',()=>{
 const row=assessment();row.descriptionRu='  ';
 assert.deepEqual(registryRowErrors(row),[]);
 row.descriptionKz='';assert.ok(registryRowErrors(row).some(e=>e.key==='description'));
 row.descriptionKz='Қазақша мәтін';row.qualification='incorrect';row.kind='';assert.ok(registryRowErrors(row).some(e=>e.key==='kind'));
 row.kind='financial';row.legislation='other';assert.ok(registryRowErrors(row).some(e=>e.key==='legislation'));
 row.legislation='correct';assert.deepEqual(registryRowErrors(row),[]);
});
test('оценки нескольких нарушений и их изменения не смешиваются',()=>{
 let i=draft(),values=M.clone(M.latest(i).values);values.registryAssessments=[assessment('one'),{...assessment('two'),category:'procedural',kind:'procedural'}];
 i=M.action(i,'save',STAFF[0],{values},T);values.registryAssessments[0].descriptionRu='Изменённое первое нарушение';
 const next=M.action(i,'save',STAFF[0],{values},T);
 assert.deepEqual(M.latest(next).values.registryAssessments[1],M.latest(i).values.registryAssessments[1]);
 assert.equal(M.latest(i).values.registryAssessments[0].descriptionRu,'Описание one');
 assert.equal(M.latest(next).values.registryAssessments[0].descriptionRu,'Изменённое первое нарушение');
});
test('замечания по реестру не требуют второй записи в общих замечаниях и исключают вывод без замечаний',()=>{
 let i=draft(),values=M.clone(M.latest(i).values);values.registryAssessments=[{...assessment(),evidence:'incomplete'}];
 i=M.action(i,'save',STAFF[0],{values},T);assert.ok(M.errorsFor(i).some(e=>e.path==='conclusion.decision'));
 assert.throws(()=>M.action(i,'sign',STAFF[0],{},T),/несоответствия/);
 values.conclusion.decision='С замечаниями';i=M.action(i,'save',STAFF[0],{values},T);
 assert.deepEqual(M.errorsFor(i),[]);assert.deepEqual(M.latest(i).values.remarks,[]);
 assert.equal(M.latest(M.action(i,'sign',STAFF[0],{},T)).status,'Подписан');
});
test('цель аудита заполняется демонстрационными RU/KZ, имеющиеся данные сохраняются и не редактируются в заключении',()=>{
 let i=draft();assert.match(i.purpose,/Оценка/);assert.ok(i.purposeKz);assert.equal(i.purposeDemo,true);
 assert.equal(M.latest(i).values.context.purposeRu,i.purpose);assert.equal(M.latest(i).values.context.purposeKz,i.purposeKz);
 const values=M.clone(M.latest(i).values);values.context.purposeRu='Подмена';const next=M.action(i,'save',STAFF[0],{values},T);
 assert.equal(M.latest(next).values.context.purposeRu,i.purpose);
 const custom=M.createPacket([],{name:'Объект',event:'event',bin:'000000000001',level:2,purpose:'Сохранённая цель',purposeKz:'Сақталған мақсат'},T);
 assert.equal(M.migrateRecords([custom])[0].purpose,'Сохранённая цель');
});
test('миграция прежнего черновика архивирует удалённые поля, сохраняя выводы и повторно не дублируя архив',()=>{
 const i=draft(),old=M.latest(i);delete old.formVersion;i.vga.schemaVersion=1;
 old.values.registryAssessments=[];
 old.values.quality.basis='Иное';old.values.requirements.complianceRu='Сохранённая оценка требований';old.values.coverage=[{question:'Старый вопрос'}];
 const before=M.clone(i),next=M.migrateRecords([i])[0],v=M.latest(next);
 assert.deepEqual(i,before);assert.equal(v.formVersion,2);assert.deepEqual(v.values.registryAssessments,[]);
 assert.equal(v.values.conclusion.textRu,old.values.conclusion.textRu);
 assert.equal(next.vga.archivedConclusions.at(-1).revisions[0].values.requirements.complianceRu,'Сохранённая оценка требований');
 assert.deepEqual(M.migrateRecords([next])[0],next);
});
test('подписанная прежняя редакция сохраняет исходные поля и подписи; после возврата используется новая форма',()=>{
 const i=routed();delete M.latest(i).formVersion;i.vga.schemaVersion=1;
 M.latest(i).values.registryAssessments=[];
 M.latest(i).values.quality.basis='Иное';M.latest(i).values.requirements.complianceRu='Старый текст';
 const old=M.clone(M.latest(i)),next=M.migrateRecords([i])[0];
 assert.equal(M.latest(next).formVersion,1);assert.deepEqual(M.latest(next).values,old.values);assert.deepEqual(M.latest(next).expertMark,old.expertMark);
 const returned=M.action(next,'return',M.HEAD,{reason:'Уточнить заключение'},T);
 assert.equal(M.latest(returned).formVersion,2);assert.deepEqual(M.latest(returned).values.registryAssessments,[]);
 assert.equal(returned.vga.revisions[0].values.requirements.complianceRu,'Старый текст');
});
test('казахская форма не подставляет русское описание при отсутствии перевода',()=>{
 const i=draft(),v=M.latest(i),row=assessment();row.descriptionKz='';v.values.registryAssessments=[row];
 const model=printModel(i,v,'kz'),text=JSON.stringify(model.blocks);
 assert.ok(text.includes('Толтырылмаған'));assert.ok(!text.includes(row.descriptionRu));
 const table=model.blocks.find(b=>b.type==='table');
 assert.equal(table.tableRows[3].cells[0].rowSpan,2);assert.equal(table.tableRows[3].cells[1].span,4);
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
test('дела выбывшего руководителя переходят действующему, прежние отметки об утверждении сохраняются',()=>{
 const retired='Касымова Дана Ерлановна',original=routed();
 original.head=retired;M.latest(original).head=retired;M.latest(original).route.head=retired;
 assert.equal(M.ACTORS.some(actor=>actor.name===retired),false);
 assert.equal(M.canView([original],original,retired),false);
 const restored=M.migrateRecords([original])[0],revision=M.latest(restored);
 assert.equal(restored.head,M.HEAD);assert.equal(revision.head,M.HEAD);
 assert.equal(revision.route.head,M.HEAD);assert.equal(revision.status,'На утверждении');
 assert.deepEqual(revision.expertMark,M.latest(original).expertMark);
 assert.throws(()=>M.action(restored,'approve',retired,{},T),/руководителю/);
 assert.throws(()=>M.action(restored,'change-head',M.HEAD,{name:retired,reason:'Замещение'},T),/другого руководителя/);
 const approved=M.action(restored,'approve',M.HEAD,{},T);
 assert.equal(M.latest(approved).headMark.by,M.HEAD);
 approved.head=retired;M.latest(approved).headMark.by=retired;
 assert.deepEqual(M.latest(M.migrateRecords([approved])[0]).headMark,M.latest(approved).headMark);
});
test('замечания исправляет аудитор без новой редакции и без повторной экспертизы',()=>{
 for(const level of [2,3]){
  let i=M.action(routed(level,true),'approve',M.HEAD,{},T);
  assert.equal(M.step(i,level,M.HEAD).tone,'waiting');assert.equal(M.receivedCorrections(i),null);
  const before=structuredClone(M.latest(i));i=M.action(i,'source-correction',STAFF[0],{reason:'Исправлен текст'},T);
  assert.equal(M.latest(i).number,before.number);assert.equal(i.documents[0].version,2);
  assert.deepEqual(M.latest(i).sources,before.sources);assert.deepEqual(M.latest(i).values,before.values);
  assert.deepEqual(M.latest(i).expertMark,before.expertMark);assert.deepEqual(M.latest(i).headMark,before.headMark);
  assert.equal(M.hasRemarks(i),true);assert.equal(M.receivedCorrections(i).detail,'Исправлен текст');
  for(const actor of [M.HEAD,STAFF[0]]){
   const step=M.step(i,level,actor);assert.equal(step.state,'Завершено');assert.equal(step.tone,'done');
   assert.equal(step.step,'Исправления аудитора получены');assert.equal(M.inTab(step,'auditor'),false);
  }
  assert.throws(()=>M.action(i,'renew',STAFF[0],{},T),/повторная/);
  assert.throws(()=>M.action(i,'revise',STAFF[0],{},T),/новая редакция/);
 }
});
test('ранее полученные исправления распознаются после сохранения и переноса без изменения заключения',()=>{
 const original=M.action(M.action(routed(3,true),'approve',M.HEAD,{},T),'source-correction',M.HEAD,{reason:'Ранее полученный комплект'},T);
 const saved=JSON.parse(JSON.stringify(original)),before=M.clone(saved),restored=M.migrateRecords([saved])[0];
 assert.deepEqual(saved,before);assert.deepEqual(restored,before);
 assert.equal(M.receivedCorrections(restored).detail,'Ранее полученный комплект');
 assert.equal(M.queue([restored],M.HEAD)[0].tone,'done');
 assert.equal(M.queue([restored],STAFF[0])[0].tone,'done');
});
test('изменение исходных документов и получение до утверждения не завершают ожидание исправлений',()=>{
 const i=M.action(routed(3,true),'approve',M.HEAD,{},T);i.documents[0].version++;
 assert.equal(M.sourceChanged(i),true);assert.equal(M.receivedCorrections(i),null);
 M.latest(i).history.push({action:'Получены исправления аудитора · демо',time:T,detail:'Старое получение',author:'Аудитор'});
 assert.equal(M.receivedCorrections(i),null);assert.equal(M.step(i,3,M.HEAD).tone,'waiting');
});
test('получение исправлений завершает только свой этап и переводит реестр к следующему заданию',()=>{
 let main=M.action(routed(2,true),'approve',M.HEAD,{},T),final=M.action(routed(3,true),'approve',M.HEAD,{},T);
 final.bin=main.bin;final.event=main.event;
 main=M.action(main,'source-correction',M.HEAD,{reason:'Исправлен основной этап'},T);
 const pending=M.queue([main,final],M.HEAD)[0];assert.equal(pending.level,3);assert.equal(pending.tone,'waiting');
 final=M.action(final,'source-correction',STAFF[0],{reason:'Исправлен заключительный этап'},T);
 const done=M.queue([main,final],M.HEAD)[0];assert.equal(done.tone,'done');assert.equal(M.inTab(done,'auditor'),false);
 const nextPacket=M.queue([main],M.HEAD)[0];assert.equal(nextPacket.level,3);assert.equal(nextPacket.tone,'waiting');
 assert.equal(nextPacket.step,'Аудитор готовит материалы');
});
test('результат «Не соответствуют» после утверждения следует правилу замечаний ВГА',()=>{
 let i=draft(),values=structuredClone(M.latest(i).values);values.conclusion.decision='Не соответствуют';
 i=M.action(i,'save',STAFF[0],{values},T);i=M.action(i,'sign',STAFF[0],{},T);i=M.action(i,'submit',STAFF[0],{},T);i=M.action(i,'approve',M.HEAD,{},T);
 assert.equal(M.hasRemarks(i),true);
});
test('повторная экспертиза актуального изменённого комплекта очищает оценки, сохраняя архив',()=>{
 let i=M.action(routed(),'approve',M.HEAD,{},T);i=M.action(i,'source-correction',M.HEAD,{reason:'Новая редакция документа'},T);
 assert.equal(M.step(i,2,STAFF[0]).tone,'working');assert.equal(M.step(i,2,STAFF[0]).step,'Провести повторную экспертизу');
 i=M.action(i,'renew',STAFF[0],{},T);
 assert.equal(M.latest(i).number,2);assert.equal(M.latest(i).sources[0].version,2);
 assert.equal(M.latest(i).values.conclusion.decision,'');assert.equal(i.vga.revisions[0].values.conclusion.textRu,'Тестовый вывод RU');
});
test('руководитель не может отклонить экспертизу ни до назначения юриста, ни в ходе работы',()=>{
 for(const level of [2,3]){
  const task=packet(level);
  const assigned=M.action(task,'assign',M.HEAD,{name:STAFF[0]},T);
  for(const item of [task,assigned,draft(level)]){
   assert.throws(()=>M.action(item,'decline',M.HEAD,{reason:'Причина'},T),/Неизвестное действие/);
  }
 }
});
test('ранее отклонённое дело сохраняет причину, архив и завершённый статус',()=>{
 const old=draft();
 old.status='completed';
 old.vga.declined={at:T,by:M.HEAD,reason:'Комплект направлен поздно'};
 old.vga.archivedConclusions.push({label:'Проект до отклонения этапа',revisions:old.vga.revisions});
 old.vga.revisions=[];
 const [i]=M.migrateRecords([old]);
 assert.equal(M.latest(i),null);
 assert.deepEqual(i.vga.archivedConclusions,old.vga.archivedConclusions);
 assert.equal(M.step(i,2,M.HEAD).tone,'done');
 assert.equal(M.step(i,2,M.HEAD).detail,old.vga.declined.reason);
 assert.throws(()=>M.action(i,'assign',M.HEAD,{name:STAFF[1]},T),/Назначение/);
 assert.throws(()=>M.action(i,'create',STAFF[0],{},T),/отклонён/);
});
test('ролевой фильтр применяется к этапам до объединения, сохраняет завершённые собственные дела',()=>{
 const a=draft(2),b=draft(3);b.bin=a.bin;b.event=a.event;b.assigned=STAFF[1];M.latest(b).owner=STAFF[1];
 const records=[a,b];const own=M.groupCases(records,STAFF[0]);
 assert.equal(own.length,1);assert.deepEqual(Object.keys(own[0].stages),['2']);
 assert.equal(M.queue(records,STAFF[1])[0].level,3);
 assert.deepEqual(M.visible(records,M.HEAD),records);assert.deepEqual(M.visible(records,''),[]);
});
test('для основного этапа нужна хотя бы одна заполненная оценка, черновик можно сохранить без неё',()=>{
 let i=draft(),values=structuredClone(M.latest(i).values);
 values.registryAssessments=[];
 i=M.action(i,'save',STAFF[0],{values},T);
 assert.deepEqual(M.errorsFor(i).map(error=>error.path),['registryAssessments']);
 assert.throws(()=>M.action(i,'sign',STAFF[0],{},T),/хотя бы одну оценку/);
 values.registryAssessments=[{...assessment(),kind:''}];
 i=M.action(i,'save',STAFF[0],{values},T);
 assert.throws(()=>M.action(i,'sign',STAFF[0],{},T),/Вид/);
 values.registryAssessments=[assessment()];
 i=M.action(i,'save',STAFF[0],{values},T);
 assert.equal(M.latest(M.action(i,'sign',STAFF[0],{},T)).status,'Подписан');
});
test('выводы по реестру допускают замечания без удалённого блока, прежние записи сохраняются',()=>{
 let i=draft(),values=structuredClone(M.latest(i).values);
 values.conclusion={decision:'С замечаниями',textRu:'',textKz:''};i=M.action(i,'save',STAFF[0],{values},T);
 assert.equal(M.latest(i).values.requirementRemarks.present,true);
 assert.deepEqual(M.errorsFor(i),[]);
 for(const language of ['Ru','Kz']){
  values=M.clone(M.latest(i).values);values.conclusion.textRu='';values.conclusion.textKz='';values.conclusion['text'+language]='Выводы '+language;
  i=M.action(i,'save',STAFF[0],{values},T);
  assert.deepEqual(M.errorsFor(i),[]);
  assert.equal(M.action(i,'sign',STAFF[0],{},T).vga.revisions.at(-1).status,'Подписан');
 }
 values=M.clone(M.latest(i).values);values.remarks=[{id:'r',document:'Отчёт',version:'1',remarkKz:'Тек казахский'}];
 i=M.action(i,'save',STAFF[0],{values},T);
 assert.deepEqual(M.latest(i).values.remarks,values.remarks);
 assert.deepEqual(M.errorsFor(i),[]);
 M.latest(i).formVersion=1;
 assert.ok(M.errorsFor(i).some(e=>e.path.endsWith('.remark')));
 M.latest(i).formVersion=2;
 values.conclusion.decision='Без замечаний';i=M.action(i,'save',STAFF[0],{values},T);
 assert.deepEqual(M.latest(i).values.remarks,[]);
});
test('подписание блокируется, если юрист входит в аудиторскую группу',()=>{
 let i=draft();i.auditGroup=[STAFF[0]];
 assert.throws(()=>M.action(i,'sign',STAFF[0],{},T),/аудиторскую группу/);
});
test('печатная таблица Word содержит выбранные категории и вид в скобках для каждого языка',async()=>{
 const i=routed(3,true),v=M.latest(i);
 v.formVersion=2; // Сохранённое заключение прежней формы остаётся доступным в исходном виде.
 v.values.conclusion.decision='С замечаниями';v.values.remarks=[exampleRemark];
 v.values.registryAssessments=[
  {...assessment('one'),descriptionRu:'Описание RU',descriptionKz:'Сипаттама KZ',category:'revenue',legislation:'incorrect',evidence:'incomplete',administrative:'incorrect'},
  {...assessment('two'),category:'procedural',kind:'procedural'}
 ];
 for(const language of ['ru','kz']){
  const model=printModel(i,v,language),text=JSON.stringify(model.blocks);
  assert.ok(text.includes(language==='ru'?'Описание RU':'Сипаттама KZ'));
  assert.ok(!text.includes(language==='ru'?'Сипаттама KZ':'Описание RU'));
  assert.ok(text.includes(language==='ru'?'Замечание RU':'Ескерту KZ'));
  assert.ok(!text.includes('Сводный реестр нарушений'));
  assert.ok(text.includes(language==='ru'?'Правовая оценка выявленных нарушений':'Анықталған бұзушылықтарды құқықтық бағалау'));
  const xml=wordXml(await (await conclusionWord(model)).arrayBuffer());
  assert.ok(xml.includes(language==='ru'?'Описание RU':'Сипаттама KZ'));
  assert.ok(!xml.includes(language==='ru'?'Сипаттама KZ':'Описание RU'));
  assert.ok(xml.includes(language==='ru'?'Замечание RU':'Ескерту KZ'));
  for(const category of CATEGORIES){
   assert.equal(xml.includes(category[language]),['revenue','procedural'].includes(category.value));
  }
  assert.ok(xml.includes(language==='ru'?'(финансовые)':'(қаржылық)'));
  assert.ok(xml.includes(language==='ru'?'(процедурные)':'(рәсімдік)'));
  assert.doesNotMatch(xml,/Вид:|Түрі:/);
  assert.match(xml,/<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/);
  assert.ok(xml.includes('<w:gridSpan w:val="5"/>'));assert.ok(xml.includes('<w:vMerge w:val="restart"/>'));
  assert.ok(xml.includes(language==='ru'?v.values.context.purposeRu:v.values.context.purposeKz));
  assert.ok(!xml.includes('Основание для проведения'));
 }
});

test('заключительный этап требует решения и замечания по документам и готовит согласованные результаты для ВГА',()=>{
 for(const decision of ['Без замечаний','С замечаниями']){
  let i=M.action(packet(3),'assign',M.HEAD,{name:STAFF[0]},T);i=M.action(i,'create',STAFF[0],{},T);
  assert.equal(M.isFinalDecision(i),true);
  assert.deepEqual(M.errorsFor(i).map(e=>e.path),['documentDecisions.0','documentDecisions.1','documentDecisions.2']);
  const values=M.clone(M.latest(i).values);values.documentDecisions=['Без замечаний','Без замечаний',''];
  i=M.action(i,'save',STAFF[0],{values},T);
  assert.deepEqual(M.errorsFor(i).map(e=>e.path),['documentDecisions.2']);
  assert.throws(()=>M.action(i,'submit',STAFF[0],{},T),/Приказ об утверждении/);
  values.documentDecisions[2]=decision;
  i=M.action(i,'save',STAFF[0],{values},T);
  if(decision==='С замечаниями'){
   assert.deepEqual(M.errorsFor(i).map(e=>e.path),['documentRemarks.2.text']);
   assert.throws(()=>M.action(i,'submit',STAFF[0],{},T),/Укажите замечания/);
   values.documentRemarks[2]={textRu:'',textKz:'Бұйрықты нақтылау'};
   i=M.action(i,'save',STAFF[0],{values},T);
  }
  assert.deepEqual(M.errorsFor(i),[]);
  assert.equal(M.latest(i).values.conclusion.textRu,'');assert.equal(M.latest(i).values.conclusion.textKz,'');
  assert.deepEqual(M.latest(i).values.registryAssessments,[]);assert.deepEqual(M.latest(i).attachments,[]);
  assert.throws(()=>M.action(i,'sign',STAFF[0],{},T),/без подписи юриста/);
  i=M.action(i,'submit',STAFF[0],{},T);
  assert.equal(M.latest(i).status,'На согласовании');assert.equal(M.latest(i).expertMark,null);
  assert.equal(M.step(i,3,M.HEAD).step,'Согласование решения');
  assert.equal(M.vgaAgreementResult(i),null);
  i=M.action(i,'approve',M.HEAD,{},T);assert.equal(M.latest(i).status,'Активный');
  assert.equal(M.latest(i).route.status,'Согласовано');
  assert.equal(M.documentStatus(i),'Согласовано');
  assert.deepEqual(M.latest(i).values.documentDecisions,['Без замечаний','Без замечаний',decision]);
  const result=M.vgaAgreementResult(i);
  assert.equal(result.demo,true);assert.equal(result.reviewedBy,STAFF[0]);assert.equal(result.agreedBy,M.HEAD);
  assert.equal(result.registrationNumber,M.latest(i).registrationNumber);
  assert.equal(result.documents[2].id,'approval-order');assert.equal(result.documents[2].decision,decision);
  assert.equal(result.documents[2].remarks.textKz,decision==='С замечаниями'?'Бұйрықты нақтылау':'');
  assert.equal(M.step(i,3,STAFF[0]).tone,decision==='Без замечаний'?'done':'waiting');
  if(decision!=='Без замечаний'){
   i=M.action(i,'source-correction',STAFF[0],{reason:'Доработаны итоговые документы'},T);
   assert.equal(M.step(i,3,STAFF[0]).tone,'done');assert.ok(M.receivedCorrections(i));
   assert.deepEqual(M.vgaAgreementResult(M.migrateRecords([i])[0]),result);
  }
 }
 const i=draft(3);for(const value of ['', 'toString','Любое решение','Не соответствуют']){
  const values=M.clone(M.latest(i).values);values.documentDecisions[0]=value;
  assert.equal(M.errorsFor(i,values).length,1);
 }
});
test('приказ добавляется к черновику с двумя документами и сохраняет выбор по исходным документам',()=>{
 const old=draft(3),v=M.latest(old);
 v.formVersion=4;delete v.values.documentRemarks;
 old.documents.pop();v.sources.pop();v.values.documentDecisions=['С замечаниями','Без замечаний'];
 const migrated=M.migrateRecords([old])[0];
 assert.equal(old.documents.length,2);
 assert.deepEqual(migrated.documents.map(doc=>doc.id),['conclusion','instruction','approval-order']);
 assert.deepEqual(M.latest(migrated).values.documentDecisions,['С замечаниями','Без замечаний','']);
 assert.deepEqual(M.errorsFor(migrated).map(error=>error.path),['documentRemarks.0.text','documentDecisions.2']);
 assert.equal(M.sourceChanged(migrated),false);
 assert.deepEqual(M.migrateRecords([migrated])[0],migrated);
 const signed=legacySigned(old);
 assert.deepEqual(M.migrateRecords([signed])[0],signed);
 assert.equal(M.latest(signed).sources.length,2);
 v.values.documentDecisions=['Не соответствуют','Без замечаний'];
 assert.deepEqual(M.latest(M.migrateRecords([old])[0]).values.documentDecisions,['','Без замечаний','']);
});
test('черновик с общим решением требует выбора по документам, подписанные редакции сохраняют печатный вид',()=>{
 for(const formVersion of [2,3]){
  const old=draft(3),v=M.latest(old);v.formVersion=formVersion;
  old.documents.pop();v.sources.pop();
  delete v.values.documentDecisions;
  delete v.values.documentRemarks;
  v.values.registryAssessments=[assessment('сохранённая')];
  v.values.conclusion={decision:'С замечаниями',textRu:'Прежний русский текст',textKz:'Бұрынғы қазақша мәтін'};
  const before=M.clone(old),next=M.migrateRecords([old])[0];
  assert.deepEqual(old,before);
  assert.equal(M.latest(next).formVersion,DOCUMENT_DECISION_VERSION);
  assert.deepEqual(M.latest(next).values,{...v.values,documentDecisions:['','',''],documentRemarks:Array.from({length:3},()=>({textRu:'',textKz:''}))});
  assert.deepEqual(M.migrateRecords([next])[0],next);
  const signed=legacySigned(old),snapshot=M.clone(signed),printed=printModel(signed,M.latest(signed),'kz');
  const restored=M.migrateRecords([signed])[0];
  assert.deepEqual(restored,snapshot);assert.equal(M.latest(restored).formVersion,formVersion);
  assert.deepEqual(printModel(restored,M.latest(restored),'kz'),printed);
  const revised=M.action(restored,'revise',STAFF[0],{},T);
  assert.equal(M.latest(revised).formVersion,DOCUMENT_DECISION_VERSION);
  assert.deepEqual(M.latest(revised).values.documentDecisions,['','','']);
  assert.deepEqual(revised.vga.revisions[0],snapshot.vga.revisions[0]);
 }
});
test('руководитель указывает документ при возврате, а повторное согласование сохраняет замечания к остальным документам',()=>{
 let i=draft(3);
 const file={name:'Замечания.docx',size:10,data:'data:application/octet-stream;base64,dGVzdA=='};
 const values=M.clone(M.latest(i).values);
 values.documentDecisions[1]='С замечаниями';values.documentRemarks[1]=documentRemark;
 values.documentDecisions[2]='С замечаниями';values.documentRemarks[2]={textRu:'Уточнить дату приказа',textKz:''};
 i=M.action(i,'save',STAFF[0],{values},T);
 i=M.action(i,'attach',STAFF[0],{file},T);
 assert.throws(()=>M.action(i,'submit',STAFF[1],{},T),/назначенному юристу/);
 assert.throws(()=>M.action(i,'approve',M.HEAD,{},T),/Согласование доступно/);
 i=M.action(i,'submit',STAFF[0],{},T);
 assert.equal(i.status,'review');
 assert.throws(()=>M.action(i,'approve',STAFF[0],{},T),/Согласование доступно руководителю/);
 assert.throws(()=>M.action(i,'reject',M.HEAD,{reason:'Причина'},T),/согласовать или вернуть/);
 assert.throws(()=>M.action(i,'return',M.HEAD,{},T),/причину/);
 assert.throws(()=>M.action(i,'return',M.HEAD,{reason:'Уточнить решение'},T),/Укажите документ/);
 const returned=M.action(i,'return',M.HEAD,{documentId:'instruction',reason:'Уточнить решение'},T);
 assert.equal(M.latest(returned).formVersion,DOCUMENT_DECISION_VERSION);assert.equal(M.latest(returned).status,'На доработке');
 assert.deepEqual(M.latest(returned).values.documentDecisions,values.documentDecisions);
 assert.deepEqual(M.latest(returned).values.documentRemarks,values.documentRemarks);
 assert.deepEqual(M.latest(returned).attachments,[file]);assert.equal(M.latest(returned).expertMark,null);
 assert.match(M.latest(returned).history[0].detail,/Предписание.*Уточнить решение/);
 assert.deepEqual(M.latest(returned).returnedDocument,{
  id:'instruction',title:M.latest(i).sources[1].title,number:M.latest(i).sources[1].number,reason:'Уточнить решение'
 });
 assert.equal(M.step(returned,3,STAFF[0]).step,'Доработать решение');
 assert.equal(M.step(returned,3,STAFF[0]).mine,true);
 assert.throws(()=>M.action(returned,'save',STAFF[1],{values:M.latest(returned).values},T),/только для чтения/);
 const revised={...values,documentDecisions:['Без замечаний','Без замечаний','С замечаниями']};
 const saved=M.action(returned,'save',STAFF[0],{values:revised},T);
 const sent=M.action(saved,'submit',STAFF[0],{},T);
 const agreed=M.action(sent,'approve',M.HEAD,{},T),result=M.latest(agreed);
 assert.equal(result.expertMark,null);assert.equal(result.route.status,'Согласовано');
 assert.deepEqual(result.values.documentDecisions,revised.documentDecisions);
 assert.deepEqual(M.vgaAgreementResult(agreed).documents[2].remarks,values.documentRemarks[2]);
 assert.deepEqual(M.vgaAgreementResult(agreed).documents[1].remarks,{textRu:'',textKz:''});
 assert.equal(result.number,2);
});
test('решение из прежнего маршрута остаётся доступно для согласования',()=>{
 const previous=legacySigned(draft(3));
 const restored=M.migrateRecords([previous])[0];
 const pending=M.action(restored,'submit',STAFF[0],{},T);
 const version=M.latest(pending);
 version.status='На утверждении';version.route.status='На утверждении';
 assert.equal(M.documentStatus(pending),'На согласовании');
 const agreed=M.action(M.migrateRecords([pending])[0],'approve',M.HEAD,{},T);
 assert.equal(M.latest(agreed).route.status,'Согласовано');
 assert.deepEqual(M.latest(agreed).expertMark,M.latest(previous).expertMark);
});
test('новая редакция сохраняет решение по неизменившемуся документу при перестановке и требует выбрать решение по изменённому',()=>{
 const i=routed(3,true),v=M.latest(i);
 i.documents.reverse();
 i.documents.at(-1).version++;
 assert.throws(()=>M.action(i,'approve',M.HEAD,{},T),/Комплект изменился/);
 const returned=M.action(i,'return',M.HEAD,{documentId:'conclusion',reason:'Проверить новую версию заключения'},T);
 assert.deepEqual(M.latest(returned).values.documentDecisions,['Без замечаний','С замечаниями','']);
 const next=M.action(i,'recall',STAFF[0],{reason:'Получена новая версия заключения'},T);
 assert.deepEqual(M.latest(next).sources.map(doc=>doc.id),['approval-order','instruction','conclusion']);
 assert.deepEqual(M.latest(next).values.documentDecisions,['Без замечаний','С замечаниями','']);
 assert.deepEqual(M.latest(next).values.documentRemarks[1],documentRemark);
 assert.deepEqual(next.vga.revisions[0].values.documentDecisions,v.values.documentDecisions);
 assert.deepEqual(M.errorsFor(next).map(error=>error.path),['documentDecisions.2']);
});
test('печатное решение прежней редакции RU/KZ сохраняет исходные результаты',async()=>{
 const i=draft(3),v=M.latest(i);i.nameKz='Демонстрациялық аудит объектісі';v.values.context.objectKz=i.nameKz;
 v.formVersion=4;delete v.values.documentRemarks;
 v.values.documentDecisions=['С замечаниями','Не соответствуют','Без замечаний'];
 v.values.conclusion.decision='Без замечаний';v.values.conclusion.textRu='Скрытый прежний текст RU';v.values.conclusion.textKz='Жасырын бұрынғы мәтін KZ';
 v.values.registryAssessments=[assessment('скрытая')];v.attachments=[{name:'Ескертулер.docx',size:10,data:'data:text/plain;base64,dGVzdA=='}];
 const number=v.sources[0].number;i.documents[0].number='Изменённый номер после подготовки';
 for(const language of ['ru','kz']){
  const model=printModel(i,v,language),content=JSON.stringify(model.blocks);
  assert.equal(model.decisionTemplate,true);assert.equal(model.registryTemplate,undefined);
  assert.ok(content.includes(language==='ru'?'Решение по результатам юридической экспертизы заключительного этапа':'Қорытынды кезеңдегі заң сараптамасының нәтижелері бойынша шешім'));
  assert.ok(content.includes(language==='ru'?'Не соответствуют':'Сәйкес келмейді'));
  assert.ok(content.includes(language==='ru'?'Аудиторское заключение':'Аудиторлық қорытынды'));
  assert.ok(content.includes(language==='ru'?'Предписание на устранение нарушений':'Бұзушылықтарды жою туралы нұсқама'));
  assert.ok(content.includes(language==='ru'?'Приказ об утверждении аудиторского заключения':'Аудиторлық қорытындыны бекіту туралы бұйрық'));
  assert.ok(content.includes(number));assert.ok(!content.includes('Изменённый номер после подготовки'));
  assert.ok(content.includes('Ескертулер.docx'));assert.ok(!content.includes('Скрытый прежний текст RU'));assert.ok(!content.includes('Жасырын бұрынғы мәтін KZ'));
  const table=model.blocks.find(b=>b.type==='table');
  assert.equal(table.columns.at(-1),language==='ru'?'Решение':'Шешім');
  assert.deepEqual(table.rows.map(r=>[r[2],r[4]]),[
   [v.sources[0].number,language==='ru'?'Соответствуют с замечаниями':'Ескертпелермен сәйкес келеді'],
   [v.sources[1].number,language==='ru'?'Не соответствуют':'Сәйкес келмейді'],
   [v.sources[2].number,language==='ru'?'Соответствуют':'Сәйкес келеді']
  ]);
  assert.ok(!model.blocks.some(b=>b.text===(language==='ru'?'Соответствуют':'Сәйкес келеді')));
  const xml=wordXml(await (await conclusionWord(model)).arrayBuffer());
  assert.match(xml,/<w:pgSz w:w="11906" w:h="16838"/);assert.ok(!xml.includes('landscape'));
  assert.ok(xml.includes(language==='ru'?'Не соответствуют':'Сәйкес келмейді'));assert.ok(xml.includes(number));
  assert.ok(!xml.includes('Скрытый прежний текст RU'));assert.ok(!xml.includes('Сводный реестр нарушений'));
 }
});
