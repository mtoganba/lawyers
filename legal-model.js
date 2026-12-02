import { STAFF, seedData, expertiseDocuments } from './core.js?v=no-final-summary-1';
import { QUALITY_FORMS } from './legal-schema.js?v=vga-port-1';
export { QUALITY_FORMS };
export const HEAD = 'Ахметова Алия Маратовна';
export const HEADS = [HEAD, 'Касымова Дана Ерлановна'];
export const ACTORS = [...HEADS.map(name => ({ name, role: 'Руководитель юридической экспертизы' })), ...STAFF.map(name => ({ name, role: 'Юрист' }))];
export const DRAFTS = ['Открыто', 'Проект', 'На доработке'];
export const DECISIONS = { 'Без замечаний': 'Соответствуют', 'С замечаниями': 'Соответствуют с замечаниями', 'Не соответствуют': 'Не соответствуют' };
export const TABS = {
 mine: {title:'Мои действия',description:'Объекты и этапы, по которым действие требуется от вашей учётной записи.',emptyTitle:'Сейчас от вас не требуется действие',emptyText:'Здесь появятся объекты, когда вам потребуется назначить юриста, подготовить или рассмотреть заключение.'},
 legal:{title:'В работе ЮЭ',description:'Переданные комплекты: назначение юриста, подготовка и рассмотрение заключений.',emptyTitle:'В работе ЮЭ пока нет комплектов',emptyText:'Комплект появится после передачи аудитором на юридическую экспертизу.'},
 auditor:{title:'Ожидаем аудитора',description:'Материалы готовятся, ожидают передачи или исправления замечаний.',emptyTitle:'Нет объектов, ожидающих аудитора',emptyText:'Здесь появятся объекты, по которым аудитор готовит материалы или исправляет замечания.'},
 all:{title:'Все объекты',description:'Текущий шаг по каждому доступному объекту.',emptyTitle:'Объекты не найдены',emptyText:'Здесь появятся доступные вам аудиторские мероприятия.'}
};
export const clone = value => structuredClone(value);
export const headOf = item => item.head || HEAD;
export const latest = item => item?.vga?.revisions?.at(-1) || null;
export const isHead = (records, actor) => HEADS.includes(actor) || records.some(item => item.head === actor);
export const canView = (records, item, actor) => Boolean(item && actor && (isHead(records, actor) || item.assigned === actor));
export const visible = (records, actor) => records.filter(item => canView(records,item,actor));
export const hasRemarks = item => latest(item)?.status === 'Активный' && latest(item).values.conclusion.decision !== 'Без замечаний';
export const editable = (item, actor) => Boolean(latest(item) && DRAFTS.includes(latest(item).status) && item.assigned === actor && latest(item).owner === actor && !item.vga.declined);
export const outsideGroup = (item, actor) => ![item.auditor, ...(item.auditGroup || [])].some(person => (typeof person === 'string' ? person : person.name) === actor);
export const sourceChanged = item => Boolean(latest(item) && JSON.stringify(latest(item).sources.map(d=>[d.id,d.version,d.content||''])) !== JSON.stringify(item.documents.map(d=>[d.id,d.version,d.content||''])));
const blankValues = item => ({
 quality:{basis:'',basisKz:'',date:item.received || new Date().toISOString().slice(0,10),level:String(item.level),receivedAt:item.received||''},
 context:{object:item.name,objectKz:item.nameKz||'',legalBasis:item.legalBasis||'',purpose:item.purpose||'',type:item.auditType||'Аудит соответствия',period:item.auditPeriod||'',duration:item.auditDuration||'',group:(item.auditGroup||[item.auditor]).map(x=>typeof x==='string'?x:x.name).filter(Boolean).join('; '),responsible:item.auditor||'',objects:item.name},
 requirements:{},coverage:[],coverageSummary:{},conclusion:{decision:'',textRu:'',textKz:''},requirementRemarks:{present:false},remarks:[],corrections:[]
});
const event = (item, text, detail, actor, now) => {
 const e={time:now,action:text,detail:detail||'',author:actor};
 item.history.unshift(e); if(latest(item)) latest(item).history.unshift(clone(e));
};
const revision = (item, values, actor, now, status='Открыто') => ({
 number:(latest(item)?.number || 0)+1,status,values:clone(values),owner:actor,head:headOf(item),createdAt:now,
 sources:clone(item.documents),attachments:[],history:[],expertMark:null,headMark:null,route:null
});
export function migrateRecords(input) {
 return clone(input).filter(item=>[2,3].includes(Number(item.level))).map(item=>{
  item.level=Number(item.level); item.documents=expertiseDocuments(item);
  item.head ||= HEAD; item.history ||= []; item.versions ||= []; item.documents.forEach(doc=>{doc.history ||= [];});
  if(item.vga?.schemaVersion===1) return item;
  const values=blankValues(item);
  const oldIssues=Object.entries(item.assessments||{}).filter(([,a])=>a.answer==='issue');
  values.remarks=oldIssues.map(([key,a],i)=>({id:'legacy-'+key,document:'Комплект этапа',version:String(item.documents[0]?.version||1),remarkRu:a.comment||'',remarkKz:a.commentKz||'',recommendationRu:[a.npa,a.recommendation].filter(Boolean).join('\n'),recommendationKz:[a.npaKz,a.recommendationKz].filter(Boolean).join('\n'),legacyCriterion:key}));
  values.conclusion={decision:oldIssues.length?'С замечаниями':({clear:'Без замечаний',remarks:'С замечаниями',revised:'Без замечаний'}[item.result?.outcome]||''),textRu:item.result?.text||'',textKz:item.result?.textKz||''};
  values.requirementRemarks.present=Boolean(values.remarks.length || values.conclusion.decision==='С замечаниями');
  item.legacySource={status:item.status,assessments:clone(item.assessments||{}),result:clone(item.result||{}),versions:clone(item.versions)};
  item.vga={schemaVersion:1,revisions:[],archivedConclusions:[],declined:null};
  const created=Boolean(item.conclusionCreated || Object.keys(item.assessments||{}).length || item.result?.outcome || item.result?.text || item.result?.textKz || ['completed','review','rework'].includes(item.status));
  if(created){
   const v=revision(item,values,item.assigned,item.received+'T10:00:00+05:00',item.status==='completed'?'Активный':item.status==='review'?'На доработке':'Открыто');
   v.attachments=clone(item.result?.attachments||[]);v.history=clone(item.history);v.legacy=true; item.vga.revisions.push(v);
   for(const old of item.versions){
    item.vga.archivedConclusions.push({label:'Прежняя передача '+old.number,legacy:clone(old)});
   }
   if(item.status==='review') event(item,'Форма перенесена из прежнего макета','Данные сохранены. Для нового маршрута требуется демонстрационное подписание.',item.assigned,new Date().toISOString());
  }
  return item;
 });
}
export const initialRecords = () => migrateRecords(seedData());
export function alignValues(values) {
 const next=clone(values), decision=next.conclusion.decision;
 if(decision==='Без замечаний'){next.requirementRemarks.present=false;next.remarks=[];}
 if(decision==='С замечаниями')next.requirementRemarks.present=true;
 return next;
}
export function errorsFor(item,values=latest(item)?.values) {
 if(!values)return [{path:'',message:'Сначала создайте заключение.'}];
 const errors=[];
 for(const section of QUALITY_FORMS[item.level].sections){
  if(section.view || section.key==='corrections')continue;
  const rows=section.collection?(values[section.key]||[]):[values[section.key]||{}];
  for(let i=0;i<rows.length;i++)for(const f of section.fields){
   if(f.hidden || f.readOnly || !f.required)continue;
   const value=rows[i][f.type==='bilingual'?f.key+'Ru':f.key];
   if(value==null || String(value).trim()==='')errors.push({path:section.key+(section.collection?'.'+i:'')+'.'+f.key,message:'Заполните «'+f.label+'».'});
  }
 }
 if(!DECISIONS[values.conclusion.decision]) errors.push({path:'conclusion.decision',message:'Выберите решение по выводам.'});
 if(values.conclusion.decision==='С замечаниями' && !values.remarks.length)errors.push({path:'remarks',message:'Добавьте хотя бы одно замечание к документам.'});
 for(let i=0;i<values.coverage.length;i++)for(const k of ['reimbursement','restoration','procedural']){
  const v=values.coverage[i][k];if(v!==''&&v!=null&&(!Number.isFinite(Number(v))||Number(v)<0))errors.push({path:'coverage.'+i+'.'+k,message:'Сумма должна быть неотрицательным числом.'});
 }
 return errors;
}
function assert(ok,message){if(!ok)throw Error(message);}
function refreshed(item,actor,now,values,status='Открыто'){
 const v=revision(item,values,actor,now,status);item.vga.revisions.push(v);return v;
}
function expert(item,actor){assert(item.assigned===actor && outsideGroup(item,actor),'Действие доступно назначенному юристу, не входящему в аудиторскую группу.');}
function currentSources(item){assert(!sourceChanged(item),'Комплект изменился. Создайте актуальную редакцию заключения.');}
export function action(input,kind,actor,data={},now=new Date().toISOString()){
 const item=clone(input);let v=latest(item);const head=actor===headOf(item);
 if(kind==='assign'){
  assert(head&&!item.vga.declined,'Назначение доступно руководителю этапа.');
  assert(STAFF.includes(data.name)&&data.name!==item.assigned,'Выберите другого юриста.');
  assert(outsideGroup(item,data.name),'Юрист не должен входить в проверяемую аудиторскую группу.');
  assert(!item.assigned||data.reason?.trim(),'Укажите причину замены юриста.');
  if(v && v.status!=='Активный'){
   if(v.expertMark||v.route){const old=v;if(v.route)v.route.status='Заменён';v=refreshed(item,data.name,now,old.values);v.attachments=clone(old.attachments);}
   else v.owner=data.name;
  }
  item.assigned=data.name;event(item,'Назначен ответственный юрист',data.name+(data.reason?'. Причина: '+data.reason:''),actor,now);
 }else if(kind==='change-head'){
  assert(head && HEADS.includes(data.name)&&data.name!==item.head,'Выберите другого руководителя.');
  assert(data.reason?.trim(),'Укажите причину замены руководителя.');
  if(v && v.status!=='Активный' && (v.expertMark||v.route)){const old=v;if(v.route)v.route.status='Заменён';v=refreshed(item,item.assigned,now,old.values);v.attachments=clone(old.attachments);}
  item.head=data.name;if(v&&v.status!=='Активный')v.head=data.name;event(item,'Заменён руководитель юридической экспертизы',data.name+'. Причина: '+data.reason,actor,now);
 }else if(kind==='decline'){
  assert(head&&!item.vga.declined&&(!v||DRAFTS.includes(v.status)),'Отклонить этап можно до подписи юриста.');
  assert(data.reason?.trim(),'Укажите причину отклонения.');
  item.vga.declined={at:now,by:actor,reason:data.reason};
  if(v)item.vga.archivedConclusions.push({label:'Проект до отклонения этапа',revisions:clone(item.vga.revisions)});
  item.vga.revisions=[];event(item,'Юридическая экспертиза этапа отклонена',data.reason,actor,now);
 }else if(kind==='create'){
  expert(item,actor);assert(!v&&!item.vga.declined,'Заключение уже создано или этап отклонён.');
  const values=blankValues(item);
  values.coverage=(item.programQuestions||[]).map((q,i)=>({id:'coverage-'+i,indicator:q.indicator||'',question:q.number+'. '+q.title,paragraph:(item.violations||[]).filter(x=>x.questionId===q.id).map(x=>x.paragraph).join(', '),reimbursement:(item.violations||[]).filter(x=>x.questionId===q.id).reduce((s,x)=>s+Number(x.reimbursement||0),0)/1000,restoration:(item.violations||[]).filter(x=>x.questionId===q.id).reduce((s,x)=>s+Number(x.restoration||0),0)/1000,procedural:0,assessmentRu:'',assessmentKz:'',npaRu:(item.violations||[]).filter(x=>x.questionId===q.id).map(x=>x.npaRu).filter(Boolean).join('; '),npaKz:''}));
  v=refreshed(item,actor,now,values);event(item,'Создан проект юридического заключения','Версия №'+v.number,actor,now);
 }else if(kind==='save'){
  assert(editable(item,actor),'Эта редакция доступна только для чтения.');
  const values=alignValues(data.values);values.quality.level=String(item.level);
  if(item.level===2){values.requirements.recognitionRu=v.values.requirements.recognitionRu||'';values.requirements.recognitionKz=v.values.requirements.recognitionKz||'';}
  v.values=values;event(item,'Сохранены поля заключения','Версия №'+v.number,actor,now);
 }else if(kind==='sign'){
  expert(item,actor);assert(editable(item,actor),'Редакция не ожидает подписи юриста.');currentSources(item);
  const errors=errorsFor(item);assert(!errors.length,errors.map(e=>e.message).join('\n'));
  v.status='Подписан';v.expertMark={by:actor,at:now,mode:'demo'};event(item,'Демонстрация подписи юриста','Реальная ЭЦП не применяется.',actor,now);
 }else if(kind==='submit'){
  expert(item,actor);assert(v?.status==='Подписан'&&v.expertMark,'Сначала подпишите заключение в демонстрационном режиме.');currentSources(item);
  v.status='На утверждении';v.route={expert:actor,head:headOf(item),status:'На утверждении',sentAt:now};
  event(item,'Заключение направлено руководителю',headOf(item),actor,now);
 }else if(['approve','return','reject'].includes(kind)){
  assert(head&&v?.status==='На утверждении','Решение доступно руководителю, которому направлено заключение.');currentSources(item);
  if(kind==='approve'){assert(v.expertMark,'В этой редакции отсутствует демонстрационная подпись юриста.');v.status='Активный';v.headMark={by:actor,at:now,mode:'demo'};v.route.status='Утверждено';event(item,'Заключение утверждено · демо',DECISIONS[v.values.conclusion.decision],actor,now);}
  else{
   assert(data.reason?.trim(),'Укажите причину решения.');
   v.status=kind==='return'?'Возвращен на доработку':'Отклонен';if(v.route)v.route.status=v.status;
   event(item,v.status,data.reason,actor,now);
   if(kind==='return'){const old=v;v=refreshed(item,item.assigned,now,old.values,'На доработке');v.attachments=clone(old.attachments);event(item,'Создана редакция на доработку',data.reason,actor,now);}
  }
 }else if(['revise','renew','recall'].includes(kind)){
  expert(item,actor);assert(v&&!item.vga.declined,'Заключение не создано.');
  if(kind==='recall'){assert(v.status==='На утверждении'&&data.reason?.trim(),'Укажите причину отзыва направленного заключения.');if(v.route)v.route.status='Отозвано';}
  else if(kind==='renew'){assert(v.status==='Активный'&&!hasRemarks(item),'После утверждения с замечаниями повторная экспертиза не проводится. Замечания устраняет аудитор.');assert(sourceChanged(item),'Текущий комплект уже проверен.');}
  else {assert(!hasRemarks(item),'После утверждения с замечаниями новая редакция не создаётся. Замечания устраняет аудитор.');assert(['Подписан','Возвращен на доработку','Отклонен'].includes(v.status)||sourceChanged(item),'Создание новой редакции сейчас недоступно.');}
  const old=v,values=kind==='renew'?{...blankValues(item),quality:clone(v.values.quality)}:v.values;
  v=refreshed(item,actor,now,values);if(kind!=='renew')v.attachments=clone(old.attachments);
  event(item,kind==='renew'?'Начата повторная юридическая экспертиза':kind==='recall'?'Заключение отозвано, создана новая редакция':'Создана новая редакция заключения',data.reason||'Обновлены версии документов комплекта.',actor,now);
 }else if(kind==='source-correction'){
  assert(actor===headOf(item)||actor===item.assigned,'Дело доступно руководителю и назначенному юристу.');assert(v?.status==='Активный','Демонстрация исправлений доступна после утверждения заключения.');assert(data.reason?.trim(),'Опишите исправления аудитора.');
  item.documents.forEach(doc=>{doc.history.push(clone({...doc,history:[]}));doc.version++;doc.date=now.slice(0,10);doc.content=(doc.content||'Демонстрационный фрагмент документа.')+'\nИсправления аудитора: '+data.reason;});
  event(item,'Получены исправления аудитора · демо',data.reason,item.auditor||'Аудитор',now);
 }else if(kind==='attach'){
  assert(editable(item,actor),'Вложения доступны для чтения.');assert(data.file?.size<=1048576,'Размер файла — не более 1 МБ.');v.attachments.push(clone(data.file));event(item,'Добавлено вложение',data.file.name,actor,now);
 }else if(kind==='remove-attachment'){
  assert(editable(item,actor),'Вложения доступны для чтения.');const f=v.attachments.splice(data.index,1)[0];event(item,'Удалено вложение',f?.name||'',actor,now);
 }else throw Error('Неизвестное действие.');
 const status=latest(item)?.status;item.status=item.vga.declined||status==='Активный'?'completed':status==='На утверждении'?'review':item.assigned?'work':'new';
 return item;
}
export function createPacket(records,values,now=new Date().toISOString()){
 const level=Number(values.level);assert([2,3].includes(level),'Доступны только юридическая экспертиза 2 и 3.');
 assert(values.name?.trim()&&/^\d{12}$/.test(values.bin||'')&&values.event?.trim(),'Укажите наименование, БИН из 12 цифр и номер мероприятия.');
 assert(!records.some(x=>x.bin===values.bin&&x.event===values.event&&x.level===level),'Комплект этого этапа уже существует.');
 const item=clone(initialRecords().find(x=>x.level===level));const n=Math.max(12,...records.map(x=>Number(x.id.split('-').at(-1))||0))+1;
 Object.assign(item,{id:'ЮЭ-'+now.slice(0,4)+'-'+String(n).padStart(4,'0'),name:values.name.trim(),bin:values.bin,event:values.event.trim(),purpose:values.purpose||'',level,assigned:'',head:HEAD,status:'new',received:now.slice(0,10),history:[],versions:[],assessments:{},result:{outcome:'',text:'',textKz:'',attachments:[]},conclusionCreated:false});
 item.documents=item.documents.map(d=>({...d,number:d.id.toUpperCase()+'-'+item.event,version:1,date:item.received,history:[]}));
 item.vga={schemaVersion:1,revisions:[],archivedConclusions:[],declined:null};delete item.legacySource;
 event(item,'Комплект поступил из ВГА · демо','Юридическая экспертиза '+level,'ВГА · демонстрация',now);return item;
}
export function groupCases(records,actor){
 const map=new Map();
 for(const item of visible(records,actor)){const key=item.bin+'|'+item.event;if(!map.has(key))map.set(key,{id:item.id,key,name:item.name,nameKz:item.nameKz||'',bin:item.bin,event:item.event,purpose:item.purpose||'',stages:{}});map.get(key).stages[item.level]=item;}
 return [...map.values()];
}
export function step(item,level,actor){
 let s={level,state:'Ожидаем аудитора',tone:'waiting',step:'Аудитор готовит материалы',detail:level===2?'Ожидается передача отчёта и реестра нарушений':'Ожидается передача итоговых документов',responsible:item?.auditor||'Аудитор',mine:false};
 if(!item)return s;const v=latest(item);
 if(item.vga.declined)return {...s,state:'Отклонена',tone:'done',step:'Юридическая экспертиза этапа отклонена',detail:item.vga.declined.reason,responsible:'—'};
 if(!item.assigned)return {...s,state:'В работе ЮЭ',tone:'working',step:'Назначить юриста',detail:'Руководитель назначает ответственного юриста на этап',responsible:headOf(item),mine:actor===headOf(item)};
 if(!v)return {...s,state:'В работе ЮЭ',tone:'working',step:'Создать заключение',detail:'Комплект передан назначенному юристу',responsible:item.assigned,mine:actor===item.assigned};
 if(v.status==='На утверждении')return {...s,state:'На утверждении',tone:'working',step:'Рассмотрение заключения',detail:'Заключение направлено руководителю юридической экспертизы',responsible:headOf(item),mine:actor===headOf(item)};
 if(v.status==='Активный'){
  if(hasRemarks(item))return {...s,state:'С замечаниями',step:'Аудитор устраняет замечания',detail:'Исправления без повторной юридической экспертизы',responsible:item.auditor};
  if(sourceChanged(item))return {...s,state:'Комплект изменился',tone:'working',step:'Провести повторную экспертизу',detail:'Появились новые редакции документов',responsible:item.assigned,mine:actor===item.assigned};
  return {...s,state:'Завершено',tone:'done',step:'Юридическая экспертиза завершена',detail:'',responsible:'—'};
 }
 return {...s,state:v.status,tone:'working',step:v.status==='Подписан'?'Направить руководителю':v.status==='Отклонен'?'Создать новую редакцию':'Юрист готовит заключение',detail:'Версия №'+v.number,responsible:item.assigned,mine:actor===item.assigned};
}
export function queue(records,actor){
 return groupCases(records,actor).map(o=>{const pending=[o.stages[2],o.stages[3]].find(i=>i&&step(i,i.level,actor).tone!=='done');const item=pending||o.stages[3]||o.stages[2];if(!pending&&!o.stages[3]&&isHead(records,actor))return {...o,...step(null,3,actor),responsible:item.auditor};return {...o,...step(item,item.level,actor)};});
}
export const inTab=(row,tab)=>tab==='all'||tab==='mine'&&row.mine||tab==='legal'&&row.tone==='working'||tab==='auditor'&&row.tone==='waiting';
export function search(row,query){
 const norm=x=>String(x).toLocaleLowerCase('ru').replaceAll('ё','е');
 const words=norm(query).trim().split(/\s+/).filter(Boolean),hay=norm([row.name,row.nameKz,row.bin,row.event,row.responsible,row.step,...Object.values(row.stages).map(x=>x.id)].join(' '));
 return words.every(w=>hay.includes(w));
}
