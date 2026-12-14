import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData, STAFF } from './core.js';
import * as M from './legal-model.js';
import { printModel, conclusionWord, conclusionPreviewHtml, conclusionFilename } from './legal-print.js';
import { inflateRawSync } from 'node:zlib';
import { DOCUMENT_DECISION_VERSION, REGISTRY_DECISION_VERSION, REGISTRY_FIELDS, registryRowErrors, requiresKind } from './legal-schema.js';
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
test('дела получают сквозные номера ЮЭ с единицы на обоих этапах, включая смену года',()=>{
 const first=packet(2);
 const second=M.createPacket([first],{...first,level:3},'2027-01-04T08:00:00.000Z');
 assert.equal(first.id,'ЮЭ-1');
 assert.equal(second.id,'ЮЭ-2');
 assert.equal(first.evgaCaseNumber,second.evgaCaseNumber);
 const old={...first,id:'ЮЭ-2026-0013'};
 const next=M.createPacket([old,second],{...first,event:'Другое мероприятие'},T);
 assert.equal(next.id,'ЮЭ-14');
 assert.equal(M.createPacket([{...old,id:'ЮЭ-9999'}],{...next,event:'Пятое'},T).id,'ЮЭ-10000');
});
test('исходные ссылки сохраняются, старый и короткий номера доступны в поиске',()=>{
 const old={...packet(),id:'ЮЭ-2026-0013'};
 const [item]=M.migrateRecords([old]);
 const [row]=M.queue([item],M.HEAD);
 assert.equal(item.id,old.id);
 assert.equal(row.id,old.id);
 assert.equal(M.caseNumber(item.id),'ЮЭ-13');
 assert.ok(M.search(row,'юэ-13'));
 assert.ok(M.search(row,old.id));
 assert.equal(M.search(row,'ЮЭ-2'),false);
});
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
 assert.deepEqual(i.documents.map(d=>d.id),['conclusion','instruction']);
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
const assessment = (id='a') => ({id,decision:'Без замечаний',descriptionRu:'Описание '+id,descriptionKz:'Сипаттама '+id,qualification:'correct',legislation:'correct',evidence:'complete',administrative:''});
function draft(level=2,source=packet(level)){
 let i=M.action(source,'assign',M.HEAD,{name:STAFF[0]},T);
 i=M.action(i,'create',STAFF[0],{},T);
 const values=M.clone(M.latest(i).values);
 if(level===3)values.documentDecisions=M.latest(i).sources.map(()=>'Без замечаний');
 else{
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
  else{values.registryAssessments[0].decision='С замечаниями';values.remarks=[exampleRemark];}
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
test('Word, предпросмотр и имена файлов на обоих этапах используют короткий номер без изменения ЮЗ',async()=>{
 for(const level of [2,3]){
  const approved=M.action(routed(level),'approve',M.HEAD,{},T);
  approved.id='ЮЭ-2026-0013';
  const version=M.latest(approved),registration=version.registrationNumber;
  for(const language of ['ru','kz']){
   const model=printModel({...approved,caseLanguage:language},version);
   assert.equal(model.id,'ЮЭ-13');
   assert.ok(conclusionFilename(model).includes('ЮЭ-13'));
   for(const text of [conclusionPreviewHtml(model,100),wordXml(await (await conclusionWord(model)).arrayBuffer())]){
    assert.ok(text.includes('ЮЭ-13'));
    assert.ok(!text.includes(approved.id));
    assert.ok(text.includes(registration));
   }
  }
  assert.equal(approved.id,'ЮЭ-2026-0013');
  assert.equal(version.registrationNumber,registration);
 }
});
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
   const model=printModel({...approved,caseLanguage:language},version);
   const number=label+' '+version.registrationNumber;
   assert.ok(model.blocks.some(block=>block.text===number));
   const word=await conclusionWord(model);
   const xml=wordXml(await word.arrayBuffer());
   assert.ok(xml.includes(number));
   if(level===3){
    assert.equal(model.blocks.find(b=>b.type==='table').rows.length,2);
    assert.doesNotMatch(xml,/Приказ об утверждении|бекіту туралы бұйрық/);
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
  assert.ok(!schema.sections.some(s=>s.key==='conclusion'));
 }
 const final=M.QUALITY_FORMS[3];
 assert.equal(final.version,DOCUMENT_DECISION_VERSION);
 assert.deepEqual(final.sections.map(s=>s.key),['quality','documentDecisions']);
 const previous=M.schemaFor(3,{formVersion:3});
 assert.deepEqual(previous.sections.flatMap(s=>s.fields).map(f=>f.key),['decision']);
 assert.equal(M.latest(draft(2)).formVersion,REGISTRY_DECISION_VERSION);assert.equal(M.latest(draft(3)).formVersion,DOCUMENT_DECISION_VERSION);
});
test('оценка без категории, вид нужен только для неправильной квалификации, примечание необязательно',()=>{
 assert.ok(!REGISTRY_FIELDS.some(f=>f.key==='category'));
 assert.deepEqual(REGISTRY_FIELDS.find(f=>f.key==='kind').options,['financial','procedural']);
 const note=REGISTRY_FIELDS.find(f=>f.key==='note');
 assert.equal(note.type,'bilingual');assert.equal(note.required,false);
 assert.equal(requiresKind({}),false);
 assert.equal(requiresKind(assessment()),false);
 const row={...assessment(),qualification:'incorrect',decision:'С замечаниями'};
 assert.equal(requiresKind(row),true);
 assert.deepEqual(registryRowErrors(row).map(e=>e.key),['kind']);
 assert.deepEqual(registryRowErrors({...row,kind:'unknown'}).map(e=>e.key),['kind']);
 for(const kind of ['financial','procedural'])assert.deepEqual(registryRowErrors({...row,kind}),[]);
});
test('после исправления квалификации вид очищается, оба примечания остаются в черновике',()=>{
 let i=draft(),values=M.clone(M.latest(i).values);
 const row={...assessment(),category:'revenue',kind:'financial',qualification:'incorrect',noteRu:'Текст',noteKz:'Мәтін'};
 values.registryAssessments=[row];
 i=M.action(i,'save',STAFF[0],{values},T);
 assert.equal(M.latest(i).values.registryAssessments[0].kind,'financial');
 row.qualification='correct';
 i=M.action(i,'save',STAFF[0],{values},T);
 const restored=M.migrateRecords([i])[0];
 assert.deepEqual(M.latest(restored).values.registryAssessments,[{...assessment(),noteRu:'Текст',noteKz:'Мәтін'}]);
 assert.deepEqual(M.errorsFor(restored),[]);
 assert.equal(M.latest(M.action(restored,'sign',STAFF[0],{},T)).status,'Подписан');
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
test('описание нарушения требуется на языке дела, пробелы и текст на другом языке не подходят',()=>{
 const row=assessment();row.descriptionRu='  ';
 assert.deepEqual(registryRowErrors(row,'kz'),[]);
 assert.deepEqual(registryRowErrors(row,'ru').map(e=>e.key),['description']);
 row.descriptionKz='';assert.ok(registryRowErrors(row,'kz').some(e=>e.key==='description'));
 row.descriptionKz='Қазақша мәтін';row.qualification='incorrect';row.decision='Не соответствуют';row.kind='';assert.ok(registryRowErrors(row,'kz').some(e=>e.key==='kind'));
 row.kind='financial';row.legislation='other';assert.ok(registryRowErrors(row,'kz').some(e=>e.key==='legislation'));
 row.legislation='correct';assert.deepEqual(registryRowErrors(row,'kz'),[]);
});
test('оценки нескольких нарушений и их изменения не смешиваются',()=>{
 let i=draft(),values=M.clone(M.latest(i).values);values.registryAssessments=[assessment('one'),{...assessment('two'),qualification:'incorrect',kind:'procedural',noteKz:'Мәтін'}];
 i=M.action(i,'save',STAFF[0],{values},T);values.registryAssessments[0].descriptionRu='Изменённое первое нарушение';
 const next=M.action(i,'save',STAFF[0],{values},T);
 assert.deepEqual(M.latest(next).values.registryAssessments[1],M.latest(i).values.registryAssessments[1]);
 assert.equal(M.latest(i).values.registryAssessments[0].descriptionRu,'Описание one');
 assert.equal(M.latest(next).values.registryAssessments[0].descriptionRu,'Изменённое первое нарушение');
});
test('замечания по реестру не требуют второй записи в общих замечаниях и исключают вывод без замечаний',()=>{
 let i=draft(),values=M.clone(M.latest(i).values);values.registryAssessments=[{...assessment(),evidence:'incomplete'}];
 i=M.action(i,'save',STAFF[0],{values},T);assert.ok(M.errorsFor(i).some(e=>e.path==='registryAssessments.0.decision'));
 assert.throws(()=>M.action(i,'sign',STAFF[0],{},T),/несоответствия/);
 values.registryAssessments[0].decision='С замечаниями';i=M.action(i,'save',STAFF[0],{values},T);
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
 assert.deepEqual(i,before);assert.equal(v.formVersion,REGISTRY_DECISION_VERSION);assert.deepEqual(v.values.registryAssessments,[]);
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
 assert.equal(M.latest(returned).formVersion,REGISTRY_DECISION_VERSION);assert.deepEqual(M.latest(returned).values.registryAssessments,[]);
 assert.equal(returned.vga.revisions[0].values.requirements.complianceRu,'Старый текст');
});
test('казахская форма не подставляет русское описание при отсутствии перевода',()=>{
 const i=draft(),v=M.latest(i),row=assessment();row.descriptionKz='';v.values.registryAssessments=[row];
 const model=printModel({...i,caseLanguage:'kz'},v),text=JSON.stringify(model.blocks);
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
 let i=draft(),values=structuredClone(M.latest(i).values);values.registryAssessments[0].decision='Не соответствуют';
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
 values.registryAssessments=[{...assessment(),qualification:'incorrect',kind:''}];
 i=M.action(i,'save',STAFF[0],{values},T);
 assert.throws(()=>M.action(i,'sign',STAFF[0],{},T),/Вид/);
 values.registryAssessments=[assessment()];
 i=M.action(i,'save',STAFF[0],{values},T);
 assert.equal(M.latest(M.action(i,'sign',STAFF[0],{},T)).status,'Подписан');
});
test('решение обязательно по каждому нарушению, прежнее общее решение его не заменяет',()=>{
 const schema=M.QUALITY_FORMS[2];
 const fields=schema.sections.find(s=>s.key==='registryAssessments').fields;
 assert.ok(!schema.sections.some(s=>s.key==='conclusion'));
 assert.equal(fields.filter(f=>f.key==='decision').length,1);
 const field=fields.find(f=>f.key==='decision');
 assert.equal(field.required,true);assert.equal(field.label,'Решение по выводам');
 assert.deepEqual(field.choices.map(c=>c.ru),['Соответствуют','Соответствуют с замечаниями','Не соответствуют']);
 assert.deepEqual(field.choices.map(c=>c.kz),['Сәйкес келеді','Ескертпелермен сәйкес келеді','Сәйкес келмейді']);
 const item=draft(),values=M.clone(M.latest(item).values);
 values.conclusion.decision='Без замечаний';
 values.registryAssessments.push({...assessment('b'),decision:''});
 for(const decision of ['',undefined,'   ','иное']){
  values.registryAssessments[1].decision=decision;
  const saved=M.action(item,'save',STAFF[0],{values},T);
  assert.deepEqual(M.errorsFor(saved).map(e=>e.path),['registryAssessments.1.decision']);
  assert.throws(()=>M.action(saved,'sign',STAFF[0],{},T),/Оценка №2.*Решение по выводам/);
 }
 values.registryAssessments[1].decision='С замечаниями';
 delete values.conclusion;
 const saved=M.action(item,'save',STAFF[0],{values},T);
 assert.deepEqual(M.errorsFor(saved),[]);
 assert.equal(M.latest(M.action(saved,'sign',STAFF[0],{},T)).status,'Подписан');
});
test('три разных решения остаются у своих оценок при возврате, перестановке и удалении',()=>{
 let item=draft(),values=M.clone(M.latest(item).values);
 values.conclusion.decision='Без замечаний';
 values.registryAssessments=[assessment('a'),{...assessment('b'),decision:'Не соответствуют',evidence:'incomplete'},
  {...assessment('c'),decision:'С замечаниями',legislation:'incorrect'}];
 const submit=i=>M.action(M.action(i,'sign',STAFF[0],{},T),'submit',STAFF[0],{},T);
 item=submit(M.action(item,'save',STAFF[0],{values},T));
 const returned=M.action(item,'return',M.HEAD,{reason:'Проверить пункт 2'},T);
 assert.deepEqual(M.latest(returned).values.registryAssessments,values.registryAssessments);
 const revised=M.clone(M.latest(returned).values);
 revised.registryAssessments.splice(1,1);revised.registryAssessments.reverse();
 const saved=M.migrateRecords([M.action(returned,'save',STAFF[0],{values:revised},T)])[0];
 assert.deepEqual(M.latest(saved).values.registryAssessments.map(r=>[r.id,r.decision]),[['c','С замечаниями'],['a','Без замечаний']]);
 assert.deepEqual(saved.vga.revisions[0].values.registryAssessments,values.registryAssessments);
 const approved=M.action(submit(saved),'approve',M.HEAD,{},T);
 assert.equal(M.hasRemarks(approved),true);
 assert.equal(M.step(approved,2,M.HEAD).tone,'waiting');
 assert.equal(M.assessmentSummary(approved),'Соответствуют — 1 · Соответствуют с замечаниями — 1');
 assert.deepEqual(M.latest(approved).history[0].detail.split('\n'),['Оценка №1 — Соответствуют с замечаниями','Оценка №2 — Соответствуют']);
 const corrected=M.action(approved,'source-correction',M.HEAD,{reason:'Исправлено'},T);
 assert.equal(M.step(corrected,2,M.HEAD).tone,'done');
});
test('решение без замечаний несовместимо только с ошибками той же оценки',()=>{
 for(const bad of [{qualification:'incorrect',kind:'financial'},{legislation:'incorrect'},{evidence:'incomplete'},{administrative:'incorrect'}]){
  const item=draft(),v=M.latest(item);
  v.values.registryAssessments.push({...assessment('b'),...bad});
  assert.deepEqual(M.errorsFor(item).map(e=>e.path),['registryAssessments.1.decision']);
  v.values.registryAssessments[1].decision='С замечаниями';
  assert.deepEqual(M.errorsFor(item),[]);
 }
});
test('перенос черновика сохраняет данные без автоматического решения за юриста, подписанная редакция остаётся прежней',()=>{
 const old=draft(),v=M.latest(old);
 v.formVersion=2;
 v.values.conclusion.decision='С замечаниями';
 v.values.registryAssessments.push(assessment('b'));
 for(const row of v.values.registryAssessments)delete row.decision;
 const before=M.clone(old),[next]=M.migrateRecords([old]);
 assert.deepEqual(old,before);
 assert.deepEqual(M.latest(next).values,v.values);
 assert.equal(M.latest(next).formVersion,REGISTRY_DECISION_VERSION);
 assert.deepEqual(M.errorsFor(next).map(e=>e.path),['registryAssessments.0.decision','registryAssessments.1.decision']);
 assert.deepEqual(M.migrateRecords([next])[0],next);
 const signed=legacySigned(old),[restored]=M.migrateRecords([signed]);
 assert.deepEqual(restored,signed);
 const pending=M.action(restored,'submit',STAFF[0],{},T);
 const approved=M.action(pending,'approve',M.HEAD,{},T);
 assert.equal(M.hasRemarks(approved),true);
 assert.equal(M.assessmentSummary(approved),'Соответствуют с замечаниями');
 assert.deepEqual(M.latest(approved).values,v.values);
 assert.doesNotMatch(JSON.stringify(printModel(approved,M.latest(approved)).blocks),/Тестовый вывод RU|ВЫВОДЫ И РЕКОМЕНДАЦИИ/);
 const returned=M.action(pending,'return',M.HEAD,{reason:'Проверить оценки'},T);
 assert.equal(M.latest(returned).formVersion,REGISTRY_DECISION_VERSION);
 assert.equal(M.errorsFor(returned).length,2);
 const answers=M.clone(M.latest(returned).values);
 for(const row of answers.registryAssessments)row.decision='Без замечаний';
 const saved=M.action(returned,'save',STAFF[0],{values:answers},T);
 const resubmitted=M.action(M.action(saved,'sign',STAFF[0],{},T),'submit',STAFF[0],{},T);
 assert.equal(M.hasRemarks(M.action(resubmitted,'approve',M.HEAD,{},T)),false);
});
test('подписание блокируется, если юрист входит в аудиторскую группу',()=>{
 let i=draft();i.auditGroup=[STAFF[0]];
 assert.throws(()=>M.action(i,'sign',STAFF[0],{},T),/аудиторскую группу/);
});
test('печать RU и KZ содержит шесть столбцов, вид при ошибке и примечания по каждой оценке',async()=>{
 const i=routed(2,true),v=M.latest(i);
 v.values.registryAssessments=[
  {...assessment('one'),descriptionRu:'Описание RU',descriptionKz:'Сипаттама KZ',category:'procedural',kind:'financial',noteRu:'Первое пояснение',noteKz:'Бірінші түсініктеме'},
  {...assessment('two'),category:'revenue',qualification:'incorrect',kind:'procedural',noteRu:'Второе пояснение'},
  {...assessment('three'),qualification:'incorrect',kind:'financial',administrative:'incorrect'}
 ];
 for(const language of ['ru','kz']){
  const ru=language==='ru',model=printModel({...i,caseLanguage:language},v);
  const table=model.blocks.find(b=>b.type==='table');
  assert.equal(table.widths.length,6);
  const rows=table.tableRows.filter(row=>!row.header);
  assert.equal(rows.length,3);
  const [a,b,c]=rows.map(row=>row.cells);
  assert.equal(a[0],ru?'1. Описание RU':'1. Сипаттама KZ');
  assert.doesNotMatch(a[1],/\(/);
  assert.ok(b[1].endsWith(ru?'(процедурные)':'(рәсімдік)'));
  assert.ok(c[1].endsWith(ru?'(финансовые)':'(қаржылық)'));
  assert.equal(a[5],ru?'Первое пояснение':'Бірінші түсініктеме');
  assert.equal(b[5],ru?'Второе пояснение':'');assert.equal(c[5],'');
  assert.equal(c[4],ru?'Неправильная':'Дұрыс емес');
  assert.ok(rows.every(r=>r.cells.length===6));
  assert.equal(rows.length,v.values.registryAssessments.length);
  const xml=wordXml(await (await conclusionWord(model)).arrayBuffer());
  for(const output of [xml,conclusionPreviewHtml(model,100)]){
   assert.ok(output.includes(ru?'Примечание':'Ескертпе'));
   assert.doesNotMatch(output,/ВЫВОДЫ И РЕКОМЕНДАЦИИ ПО РЕЕСТРУ|ТІЗІЛІМ БОЙЫНША ҚОРЫТЫНДЫЛАР МЕН ҰСЫНЫМДАР|Тестовый вывод RU|Тест қорытындысы KZ/i);
   assert.ok(output.includes(a[5]));
   assert.ok(!output.includes(ru?'Бірінші түсініктеме':'Первое пояснение'));
   assert.ok(!output.includes(ru?'Сипаттама KZ':'Описание RU'));
   assert.ok(output.includes(ru?'Правильность применения ссылок на статьи КоАП':'ӘҚБтК баптарына сілтемелерді қолданудың дұрыстығы'));
   assert.doesNotMatch(output,/при наличии признаков|әкімшілік құқық бұзушылық құрамының|Тұжырымдар бойынша шешім|Решение по выводам|Соответствуют с замечаниями|Ескертпелермен сәйкес келеді/);
   assert.doesNotMatch(output,/При поступлении средств в бюджет|Бюджетке қаражат түскен кезде|По процедурным нарушениям|рәсімдік бұзушылықтары бойынша|Вид:|Түрі:/);
   assert.ok(output.includes(ru?'(финансовые)':'(қаржылық)'));
   assert.ok(output.includes(ru?'(процедурные)':'(рәсімдік)'));
   assert.ok(output.includes(ru?'Замечание RU':'Ескерту KZ'));
  }
  assert.match(xml,/<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/);
  assert.ok(xml.includes('<w:gridSpan w:val="6"/>'));
  assert.equal((xml.match(/<w:vMerge w:val="restart"/g)||[]).length,2);
  assert.ok(xml.includes(ru?v.values.context.purposeRu:v.values.context.purposeKz));
  assert.ok(!xml.includes('Основание для проведения'));
 }
});
test('в прежнем шаблоне также не печатается решение по выводам',()=>{
 const i=draft(),v=M.latest(i);v.formVersion=1;
 for(const language of ['ru','kz']){
  const text=JSON.stringify(printModel({...i,caseLanguage:language},v).blocks);
  assert.doesNotMatch(text,/Решение по выводам|Тұжырымдар бойынша шешім/);
 }
});

test('заключительный этап требует решения и замечания по документам и готовит согласованные результаты для ВГА',()=>{
 for(const decision of ['Без замечаний','С замечаниями']){
  let i=M.action(packet(3),'assign',M.HEAD,{name:STAFF[0]},T);i=M.action(i,'create',STAFF[0],{},T);
  assert.equal(M.isFinalDecision(i),true);
  assert.deepEqual(M.errorsFor(i).map(e=>e.path),['documentDecisions.0','documentDecisions.1']);
  const values=M.clone(M.latest(i).values);values.documentDecisions=['Без замечаний',''];
  i=M.action(i,'save',STAFF[0],{values},T);
  assert.deepEqual(M.errorsFor(i).map(e=>e.path),['documentDecisions.1']);
  assert.throws(()=>M.action(i,'submit',STAFF[0],{},T),/Предписание на устранение/);
  values.documentDecisions[1]=decision;
  i=M.action(i,'save',STAFF[0],{values},T);
  if(decision==='С замечаниями'){
   assert.deepEqual(M.errorsFor(i).map(e=>e.path),['documentRemarks.1.text']);
   assert.throws(()=>M.action(i,'submit',STAFF[0],{},T),/Укажите замечания/);
   values.documentRemarks[1]={textRu:'',textKz:'Нұсқаманы нақтылау'};
   i=M.action(i,'save',STAFF[0],{values},T);
   assert.throws(()=>M.action(i,'submit',STAFF[0],{},T),/Укажите замечания/);
   values.documentRemarks[1].textRu='Уточнить предписание';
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
  assert.deepEqual(M.latest(i).values.documentDecisions,['Без замечаний',decision]);
  const result=M.vgaAgreementResult(i);
  assert.equal(result.demo,true);assert.equal(result.reviewedBy,STAFF[0]);assert.equal(result.agreedBy,M.HEAD);
  assert.equal(result.registrationNumber,M.latest(i).registrationNumber);
  assert.deepEqual(result.documents.map(d=>d.id),['conclusion','instruction']);assert.equal(result.documents[1].decision,decision);
  assert.equal(result.caseLanguage,'ru');
  assert.equal(result.documents[1].remarks.textRu,decision==='С замечаниями'?'Уточнить предписание':'');
  assert.equal(result.documents[1].remarks.textKz,'');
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
const oldOrder={id:'approval-order',title:'Приказ об утверждении аудиторского заключения',number:'ПР-ИСТ',version:1,date:'2026-12-02',history:[]};
function withOrder(item){
 const v=M.latest(item);
 item.documents.splice(1,0,M.clone(oldOrder));
 v.sources.splice(1,0,M.clone(oldOrder));
 v.values.documentDecisions.splice(1,0,'С замечаниями');
 v.values.documentRemarks.splice(1,0,{textRu:'Только для приказа',textKz:''});
 return item;
}
test('приказ не приходит на третий этап, замечания остаются у своего документа в старом черновике',()=>{
 const task=packet(3);
 task.documents.push({...oldOrder,id:'other',title:'  ПРИКАЗ ОБ УТВЕРЖДЕНИИ АУДИТОРСКОГО ЗАКЛЮЧЕНИЯ '});
 assert.deepEqual(M.migrateRecords([task])[0].documents.map(d=>d.id),['conclusion','instruction']);
 const old=withOrder(draft(3)),v=M.latest(old);
 v.values.documentDecisions[2]='С замечаниями';v.values.documentRemarks[2]=documentRemark;
 const migrated=M.migrateRecords([old])[0],current=M.latest(migrated);
 assert.equal(old.documents.length,3);
 assert.deepEqual(migrated.documents.map(doc=>doc.id),['conclusion','instruction']);
 assert.deepEqual(current.sources.map(doc=>doc.id),['conclusion','instruction']);
 assert.deepEqual(current.values.documentDecisions,['Без замечаний','С замечаниями']);
 assert.deepEqual(current.values.documentRemarks,[{textRu:'',textKz:''},documentRemark]);
 assert.deepEqual(M.errorsFor(migrated),[]);assert.equal(M.sourceChanged(migrated),false);
 assert.deepEqual(M.migrateRecords([migrated])[0],migrated);
 const agreed=M.action(M.action(migrated,'submit',STAFF[0],{},T),'approve',M.HEAD,{},T);
 assert.deepEqual(M.vgaAgreementResult(agreed).documents.map(d=>d.id),['conclusion','instruction']);
});
test('отправленные и согласованные комплекты сохраняют приказ только в прежней редакции',()=>{
 const pending=withOrder(routed(3,true));
 const restored=M.migrateRecords([pending])[0];
 assert.deepEqual(restored,pending);
 const agreed=M.action(restored,'approve',M.HEAD,{},T);
 assert.deepEqual(M.migrateRecords([agreed])[0],agreed);
 assert.equal(M.sourceChanged(agreed),false);
 const returned=M.action(restored,'return',M.HEAD,{reason:'Проверить',documentId:'instruction'},T);
 assert.equal(returned.vga.revisions[0].sources.length,3);
 assert.deepEqual(M.latest(returned).sources.map(d=>d.id),['conclusion','instruction']);
 assert.deepEqual(M.latest(returned).values.documentRemarks[1],documentRemark);
 assert.equal(M.sourceChanged(returned),false);
});
test('при переходе к двум вариантам решений не подменяется недействительный выбор',()=>{
 const old=draft(3),v=M.latest(old);
 v.formVersion=4;delete v.values.documentRemarks;
 v.values.documentDecisions=['С замечаниями','Без замечаний'];
 const migrated=M.migrateRecords([old])[0];
 assert.deepEqual(M.latest(migrated).values.documentDecisions,['С замечаниями','Без замечаний']);
 assert.deepEqual(M.errorsFor(migrated).map(error=>error.path),['documentRemarks.0.text']);
 const signed=legacySigned(old);
 assert.deepEqual(M.migrateRecords([signed])[0],signed);
 v.values.documentDecisions=['Не соответствуют','Без замечаний'];
 assert.deepEqual(M.latest(M.migrateRecords([old])[0]).values.documentDecisions,['','Без замечаний']);
});
test('черновик с общим решением требует выбора по документам, подписанные редакции сохраняют печатный вид',()=>{
 for(const formVersion of [2,3]){
  const old=draft(3),v=M.latest(old);v.formVersion=formVersion;
  delete v.values.documentDecisions;
  delete v.values.documentRemarks;
  v.values.registryAssessments=[assessment('сохранённая')];
  v.values.conclusion={decision:'С замечаниями',textRu:'Прежний русский текст',textKz:'Бұрынғы қазақша мәтін'};
  const before=M.clone(old),next=M.migrateRecords([old])[0];
  assert.deepEqual(old,before);
  assert.equal(M.latest(next).formVersion,DOCUMENT_DECISION_VERSION);
  assert.deepEqual(M.latest(next).values,{...v.values,documentDecisions:['',''],documentRemarks:Array.from({length:2},()=>({textRu:'',textKz:''}))});
  assert.deepEqual(M.migrateRecords([next])[0],next);
  const signed=legacySigned({...old,caseLanguage:'kz'}),snapshot=M.clone(signed),printed=printModel(signed,M.latest(signed));
  const restored=M.migrateRecords([signed])[0];
  assert.deepEqual(restored,snapshot);assert.equal(M.latest(restored).formVersion,formVersion);
  assert.deepEqual(printModel(restored,M.latest(restored)),printed);
  const revised=M.action(restored,'revise',STAFF[0],{},T);
  assert.equal(M.latest(revised).formVersion,DOCUMENT_DECISION_VERSION);
  assert.deepEqual(M.latest(revised).values.documentDecisions,['','']);
  assert.deepEqual(revised.vga.revisions[0],snapshot.vga.revisions[0]);
 }
});
test('руководитель указывает документ при возврате, а повторное согласование сохраняет замечания к остальным документам',()=>{
 let i=draft(3);
 const file={name:'Замечания.docx',size:10,data:'data:application/octet-stream;base64,dGVzdA=='};
 const values=M.clone(M.latest(i).values);
 values.documentDecisions[1]='С замечаниями';values.documentRemarks[1]=documentRemark;
 values.documentDecisions[0]='С замечаниями';values.documentRemarks[0]={textRu:'Уточнить дату заключения',textKz:''};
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
 const revised={...values,documentDecisions:['С замечаниями','Без замечаний']};
 const saved=M.action(returned,'save',STAFF[0],{values:revised},T);
 const sent=M.action(saved,'submit',STAFF[0],{},T);
 const agreed=M.action(sent,'approve',M.HEAD,{},T),result=M.latest(agreed);
 assert.equal(result.expertMark,null);assert.equal(result.route.status,'Согласовано');
 assert.deepEqual(result.values.documentDecisions,revised.documentDecisions);
 assert.deepEqual(M.vgaAgreementResult(agreed).documents[0].remarks,values.documentRemarks[0]);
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
 assert.deepEqual(M.latest(returned).values.documentDecisions,['С замечаниями','']);
 const next=M.action(i,'recall',STAFF[0],{reason:'Получена новая версия заключения'},T);
 assert.deepEqual(M.latest(next).sources.map(doc=>doc.id),['instruction','conclusion']);
 assert.deepEqual(M.latest(next).values.documentDecisions,['С замечаниями','']);
 assert.deepEqual(M.latest(next).values.documentRemarks[0],documentRemark);
 assert.deepEqual(next.vga.revisions[0].values.documentDecisions,v.values.documentDecisions);
 assert.deepEqual(M.errorsFor(next).map(error=>error.path),['documentDecisions.1']);
});
test('печатное решение прежней редакции RU/KZ сохраняет исходные результаты',async()=>{
 const i=draft(3),v=M.latest(i);i.nameKz='Демонстрациялық аудит объектісі';v.values.context.objectKz=i.nameKz;
 v.formVersion=4;v.sources.push(M.clone(oldOrder));delete v.values.documentRemarks;
 v.values.documentDecisions=['С замечаниями','Не соответствуют','Без замечаний'];
 v.values.conclusion.decision='Без замечаний';v.values.conclusion.textRu='Скрытый прежний текст RU';v.values.conclusion.textKz='Жасырын бұрынғы мәтін KZ';
 v.values.registryAssessments=[assessment('скрытая')];v.attachments=[{name:'Ескертулер.docx',size:10,data:'data:text/plain;base64,dGVzdA=='}];
 const number=v.sources[0].number;i.documents[0].number='Изменённый номер после подготовки';
 for(const language of ['ru','kz']){
  const model=printModel({...i,caseLanguage:language},v),content=JSON.stringify(model.blocks);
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

const kzCase={bin:'000000001234',event:'30101-26-12345-ТА',level:2,caseLanguage:'kz',nameKz:'«Оқу орталығы» ММ',purposeKz:'Бюджет қаражатын тексеру'};
test('казахское дело создаётся без русских полей, язык наследуется между этапами в обоих направлениях',()=>{
 for(const level of [2,3]){
  const first=M.createPacket([],{...kzCase,level},T);
  assert.equal(first.name,'');assert.equal(first.purpose,'');assert.equal(first.purposeDemo,false);
  const other={bin:first.bin,event:first.event,level:5-level};
  const second=M.createPacket([first],other,T);
  assert.equal(second.caseLanguage,'kz');
  assert.equal(second.nameKz,kzCase.nameKz);assert.equal(second.purposeKz,kzCase.purposeKz);
  assert.throws(()=>M.createPacket([first],{...other,caseLanguage:'ru',name:'Имя',purpose:'Цель'},T),/уже задан язык/);
  const [group]=M.groupCases([first,second],M.HEAD);
  assert.equal(group.name,kzCase.nameKz);assert.equal(group.purpose,kzCase.purposeKz);
  assert.equal(M.search(group,'Оқу орталығы'),true);
 }
 assert.throws(()=>M.createPacket([],{...kzCase,caseLanguage:'en'},T),/язык дела/);
 assert.throws(()=>M.createPacket([],{...kzCase,nameKz:'  ',name:'Имя'},T),/наименование/);
 assert.throws(()=>M.createPacket([],{...kzCase,purposeKz:'',purpose:'Цель'},T),/цель/);
 assert.throws(()=>M.createPacket([],{...kzCase,caseLanguage:'ru'},T),/наименование/);
 assert.equal(M.createPacket([],{...kzCase,caseLanguage:'kk'},T).caseLanguage,'kz');
});
test('при подписании учитывается только описание на языке аудиторского дела',()=>{
 for(const [language,suffix] of [['ru','Ru'],['kz','Kz']]){
  const item=draft(2,language==='ru'?packet(2):M.createPacket([],kzCase,T));
  const row=M.latest(item).values.registryAssessments[0];
  row['description'+suffix]='   ';
  assert.deepEqual(M.errorsFor(item).map(e=>e.path),['registryAssessments.0.description']);
  assert.throws(()=>M.action(item,'sign',STAFF[0],{},T),/Описание нарушения/);
  row['description'+suffix]=assessment()['description'+suffix];
  assert.equal(M.latest(M.action(item,'sign',STAFF[0],{},T)).status,'Подписан');
 }
});
test('замечания к документу проверяются на казахском языке и остаются на нём при возврате',()=>{
 const item=draft(3,M.createPacket([],{...kzCase,level:3},T));
 const values=M.clone(M.latest(item).values);
 values.documentDecisions[1]='С замечаниями';values.documentRemarks[1]={textRu:'Только по-русски',textKz:'  '};
 const incomplete=M.action(item,'save',STAFF[0],{values},T);
 assert.throws(()=>M.action(incomplete,'submit',STAFF[0],{},T),/Укажите замечания/);
 values.documentRemarks[1].textKz='Нұсқаманы нақтылау';
 const pending=M.action(M.action(incomplete,'save',STAFF[0],{values},T),'submit',STAFF[0],{},T);
 const returned=M.action(pending,'return',M.HEAD,{documentId:'instruction',reason:'Мерзімін нақтылау'},T);
 const sent=M.action(M.migrateRecords([returned])[0],'submit',STAFF[0],{},T);
 const result=M.vgaAgreementResult(M.action(sent,'approve',M.HEAD,{},T));
 assert.equal(result.caseLanguage,'kz');assert.deepEqual(result.documents[1].remarks,{textRu:'',textKz:'Нұсқаманы нақтылау'});
});
test('язык печати определяет дело, даже при запросе другого языка, для Word и предпросмотра на обоих этапах',async()=>{
 for(const level of [2,3])for(const language of ['ru','kz']){
  const source=M.createPacket([],{...kzCase,level,caseLanguage:language,name:'Русский объект',purpose:'Русская цель'},T);
  const item=M.action(routed(level,level===3,source),'approve',M.HEAD,{},T);
  const other=language==='ru'?'kz':'ru',version=M.latest(item);
  const model=printModel(item,version,other);
  assert.equal(model.language,language);
  assert.ok(conclusionFilename(model).endsWith('_'+language.toUpperCase()+'.docx'));
  const text=level===2?{textRu:assessment().descriptionRu,textKz:assessment().descriptionKz}:documentRemark;
  for(const output of [conclusionPreviewHtml(model,100),wordXml(await (await conclusionWord(model)).arrayBuffer())]){
   assert.ok(output.includes(language==='kz'?kzCase.nameKz:'Русский объект'));
   assert.ok(!output.includes(language==='kz'?'Русский объект':kzCase.nameKz));
   assert.ok(output.includes(language==='kz'?text.textKz:text.textRu));
   assert.ok(!output.includes(language==='kz'?text.textRu:text.textKz));
  }
 }
});
test('миграция старых дел сохраняет тексты и ссылки и учитывает язык ранее заполненных результатов',()=>{
 const old=draft(2);delete old.caseLanguage;old.id='ЮЭ-2026-0005';
 const values=M.latest(old).values;
 values.registryAssessments[0].descriptionRu='';values.conclusion.textRu='';
 const other={...packet(3),bin:old.bin,event:old.event,id:'ЮЭ-2026-0006'};delete other.caseLanguage;
 const input=[old,other],before=M.clone(input),restored=M.migrateRecords(input);
 assert.deepEqual(input,before);
 assert.deepEqual(restored.map(i=>i.caseLanguage),['kz','kz']);
 assert.equal(restored[0].id,old.id);
 assert.deepEqual(M.latest(restored[0]).values,values);
 assert.deepEqual(M.migrateRecords(restored),restored);
 values.conclusion.textRu='Сохранённый текст';
 const [both]=M.migrateRecords([old]);
 assert.equal(both.caseLanguage,'ru');assert.deepEqual(M.latest(both).values,values);
});
