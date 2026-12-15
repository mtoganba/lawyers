import { demoViolations, registryRows } from './legal-violations.js?v=registry-source-1';
import { STAFF, expertiseDocuments, caseNumber, nextCaseNumber } from './core.js?v=case-number-1';
export { caseNumber };
import { DOCUMENT_DECISION_VERSION, DOCUMENT_REMARK_FIELD, REGISTRY_DECISION_FIELD, QUALITY_FORMS, schemaFor, fieldComplete, languageSuffix, registryRowErrors, requiresKind, hasNegativeAssessment, hasRegistryDecisions, hasDocumentDecisions, documentDecisionField, choiceLabel } from './legal-schema.js?v=registry-source-1';
export { QUALITY_FORMS, schemaFor, fieldComplete, registryRowErrors, hasNegativeAssessment, hasRegistryDecisions, hasDocumentDecisions, documentDecisionField };
export const HEAD = 'Ахметова Алия Маратовна';
export const HEADS = [HEAD];
export const ACTORS = [...HEADS.map(name => ({ name, role: 'Руководитель юридической экспертизы' })), ...STAFF.map(name => ({ name, role: 'Юрист' }))];
export const DRAFTS = ['Открыто', 'Проект', 'На доработке'];
export const DECISIONS = { 'Без замечаний': 'Соответствуют', 'С замечаниями': 'Соответствуют с замечаниями', 'Не соответствуют': 'Не соответствуют' };
export const AUDIT_TYPES = ['Аудит соответствия','Аудит финансовой отчетности'];
export const CHECK_TYPES = ['Плановый','Внеплановый'];
export const TABS = {
 mine: {title:'Мои действия',description:'Объекты и этапы, по которым действие требуется от вашей учётной записи.',emptyTitle:'Сейчас от вас не требуется действие',emptyText:'Здесь появятся объекты, когда вам потребуется назначить юриста, подготовить или рассмотреть результат экспертизы.'},
 legal:{title:'В работе ЮЭ',description:'Задания: назначение юриста, подготовка и рассмотрение результатов экспертиз.',emptyTitle:'В работе ЮЭ пока нет заданий',emptyText:'Пока ВГА не подключена, руководитель создаёт демонстрационные задания вручную.'},
 auditor:{title:'Ожидаем аудитора',description:'Материалы готовятся, ожидают передачи или исправления замечаний.',emptyTitle:'Нет объектов, ожидающих аудитора',emptyText:'Здесь появятся объекты, по которым аудитор готовит материалы или исправляет замечания.'},
 all:{title:'Все объекты',description:'Текущий шаг по каждому доступному объекту.',emptyTitle:'Объекты не найдены',emptyText:'Здесь появятся доступные вам аудиторские мероприятия.'}
};
export const clone = value => structuredClone(value);
export const headOf = item => HEADS.includes(item.head)?item.head:HEAD;
export const latest = item => item?.vga?.revisions?.at(-1) || null;
export const CASE_LANGUAGES={ru:'Русский',kz:'Қазақша'};
function languageCode(value){
 const code=String(value||'').trim().toLowerCase();
 return code==='kk'?'kz':Object.hasOwn(CASE_LANGUAGES,code)?code:null;
}
export const caseLanguage=item=>languageCode(item?.caseLanguage)||'ru';
export const caseSuffix=item=>languageSuffix(caseLanguage(item));
export function auditDetails(item,version){
 const context=version?.values?.context||{},suffix=caseSuffix(item);
 return {
  name:context['object'+suffix]||(suffix==='Kz'?item.nameKz:item.name)||'',
  purpose:context['purpose'+suffix]||(suffix==='Kz'?item.purposeKz:item.purpose)||''
 };
}
// The old demo required Russian source details, but legal text could be entered only in Kazakh.
// Keep the original language columns intact, including submitted revisions.
function restoreCaseLanguages(records){
 const groups=new Map();
 for(const record of records){
  const key=record.bin+'|'+record.event;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(record);
 }
 for(const group of groups.values()){
  const known=group.map(i=>languageCode(i.caseLanguage)).find(Boolean);
  const hasText=suffix=>group.some(i=>{
   const values=latest(i)?.values||{};
   return [values.conclusion?.['text'+suffix],i.result?.[suffix==='Kz'?'textKz':'text'],
    ...(values.registryAssessments||[]).map(row=>row['description'+suffix]),
    ...(values.documentRemarks||[]).map(row=>row?.['text'+suffix])
   ].some(text=>String(text||'').trim());
  });
  const fallback=known||((hasText('Kz')&&!hasText('Ru'))||group.some(i=>!i.name&&i.nameKz)?'kz':'ru');
  for(const i of group)i.caseLanguage=languageCode(i.caseLanguage)||fallback;
 }
}
export const isInReview = version => ['На утверждении','На согласовании'].includes(version?.status);
export function documentStatus(item,version=latest(item)){
 if(item?.level===3){
  if(isInReview(version))return 'На согласовании';
  if(version?.status==='Активный')return 'Согласовано';
  if(version?.status==='Подписан')return 'Готово к согласованию';
 }
 return version?.status;
}
export const isFinalDecision = (item,version=latest(item)) => item?.level===3&&(!version||version.formVersion===3||hasDocumentDecisions(version));
export const isHead = (_records, actor) => HEADS.includes(actor);
export const canView = (records, item, actor) => Boolean(item && actor && (isHead(records, actor) || item.assigned === actor));
export const visible = (records, actor) => records.filter(item => canView(records,item,actor));
export function documentDecision(values,index,version){
 const value=values.documentDecisions?.[index];
 return documentDecisionField(version).options.includes(value)?value:'';
}
export function documentRemark(values,index){
 const remark=values.documentRemarks?.[index];
 return {textRu:String(remark?.textRu??'').trim(),textKz:String(remark?.textKz??'').trim()};
}
function reviewValues(version,values=version.values){
 const documentDecisions=version.sources.map((_,index)=>documentDecision(values,index,version));
 if(version.formVersion!==DOCUMENT_DECISION_VERSION)return {documentDecisions};
 const documentRemarks=documentDecisions.map((decision,index)=>documentRemark(decision==='С замечаниями'?values:{},index));
 return {documentDecisions,documentRemarks};
}
export function hasDocumentRemarks(version,values=version.values){
 return version.sources.some((_,index)=>{
  const decision=documentDecision(values,index,version);
  return decision&&decision!=='Без замечаний';
 });
}
export function vgaAgreementResult(item,version=latest(item)){
 if(item?.level!==3||version?.formVersion!==DOCUMENT_DECISION_VERSION||version.status!=='Активный'||version.route?.status!=='Согласовано')return null;
 return {
  demo:true,
  caseLanguage:caseLanguage(item),
  auditEventNumber:item.event,
  evgaCaseNumber:auditRegistration(item).evgaCaseNumber,
  registrationNumber:version.registrationNumber,
  revision:version.number,
  reviewedBy:version.route.expert,
  agreedBy:version.headMark.by,
  agreedAt:version.headMark.at,
  documents:version.sources.map((doc,index)=>({
   id:doc.id,title:doc.title,number:doc.number,version:doc.version,
   decision:documentDecision(version.values,index,version),
   remarks:{textRu:'',textKz:'',['text'+caseSuffix(item)]:documentRemark(version.values,index)['text'+caseSuffix(item)]}
  }))
 };
}
export const assessmentHasRemarks=row=>row.decision==='С замечаниями'||row.decision==='Не соответствуют';
export const assessmentLabel=(item,row)=>choiceLabel(REGISTRY_DECISION_FIELD,row.decision,caseLanguage(item));
export function assessmentSummary(item,version=latest(item)){
 if(!hasRegistryDecisions(version))return DECISIONS[version?.values.conclusion?.decision]||'';
 const rows=version.values.registryAssessments;
 return REGISTRY_DECISION_FIELD.options.map(decision=>{
  const count=rows.filter(row=>row.decision===decision).length;
  return count?assessmentLabel(item,{decision})+' — '+count:'';
 }).filter(Boolean).join(' · ');
}
export function hasRemarks(item){
 const version=latest(item);
 if(version?.status!=='Активный')return false;
 if(hasRegistryDecisions(version))return version.values.registryAssessments.some(assessmentHasRemarks);
 if(hasDocumentDecisions(version))return hasDocumentRemarks(version);
 return version.values.conclusion.decision!=='Без замечаний';
}
export const editable = (item, actor) => Boolean(latest(item) && DRAFTS.includes(latest(item).status) && item.assigned === actor && latest(item).owner === actor && !item.vga.declined);
export const outsideGroup = (item, actor) => ![item.auditor, ...(item.auditGroup || [])].some(person => (typeof person === 'string' ? person : person.name) === actor);
const documentRevision = doc => [doc.id,doc.version,doc.content||''];
export function sourceChanged(item){
 const v=latest(item);
 return Boolean(v&&(JSON.stringify(v.sources.map(documentRevision))!==JSON.stringify(item.documents.map(documentRevision))||
  v.registrySources&&JSON.stringify(v.registrySources)!==JSON.stringify(item.violations||[])));
}
const SOURCE_CORRECTION_EVENT='Получены исправления аудитора · демо';
const DECISION_AGREED_EVENT='Решение согласовано · демо';
export function receivedCorrections(item){
 const v=latest(item);
 if(v?.status!=='Активный'||!sourceChanged(item))return null;
 const history=v.history||[],approvedIndex=history.findIndex(e=>['Заключение утверждено · демо','Решение утверждено · демо',DECISION_AGREED_EVENT].includes(e.action)),approvedAt=Date.parse(v.headMark?.at||v.createdAt);
 // История редакции хранится от новых событий к старым. Учитываем получение после её утверждения,
 // в том числе сохранённое прежней версией макета, без изменения заключения или повторного нажатия.
 return history.find((e,index)=>e.action===SOURCE_CORRECTION_EVENT&&(approvedIndex<0||index<approvedIndex)&&(Number.isNaN(approvedAt)||Date.parse(e.time)>=approvedAt))||null;
}
const blankValues = item => ({
 quality:{basis:'',basisKz:'',date:item.received || new Date().toISOString().slice(0,10),level:String(item.level),receivedAt:item.received||''},
 context:{object:item.name,objectKz:item.nameKz||'',legalBasis:item.legalBasis||'',purpose:item.purpose||'',type:item.auditType||'Аудит соответствия',period:item.auditPeriod||'',duration:item.auditDuration||'',group:(item.auditGroup||[item.auditor]).map(x=>typeof x==='string'?x:x.name).filter(Boolean).join('; '),responsible:item.auditor||'',objects:item.name},
 requirements:{},coverage:[],coverageSummary:{},registryAssessments:[],conclusion:{decision:'',textRu:'',textKz:''},requirementRemarks:{present:false},remarks:[],corrections:[]
});
export function auditPurpose(item){
 const saved=latest(item)?.values.context;
 if(!String(item.purpose||'').trim())item.purpose=saved?.purposeRu||saved?.purpose||'';
 item.purposeKz ||= saved?.purposeKz||'';
 if(!item.purpose&&!item.purposeKz){
  const efficiency=(item.event||'').includes('ЭА');
  item.purpose=efficiency?'Оценка эффективности использования бюджетных средств и активов.':'Оценка соблюдения законодательства при использовании бюджетных средств и активов.';
  item.purposeKz=efficiency?'Бюджет қаражаты мен активтерді пайдалану тиімділігін бағалау.':'Бюджет қаражаты мен активтерді пайдалану кезінде заңнаманың сақталуын бағалау.';
  item.purposeDemo=true;
 }
 return item;
}
export function auditMetadata(item){
 const auditType=String(item.auditType||'').trim(),checkType=String(item.checkType||'').trim(),hasFormat=typeof item.electronic==='boolean',manual=item.origin==='manual-demo';
 return {
  auditType:auditType||AUDIT_TYPES[0],checkType:checkType||CHECK_TYPES[0],
  format:hasFormat&&item.electronic?'Электронный аудит':'Традиционный аудит',
  auditTypeDemo:manual||!auditType,checkTypeDemo:manual||!checkType,formatDemo:manual||!hasFormat
 };
}
export function auditDateSummary(item,version=latest(item)){
 const context=version?.values.context||{},dates=item.caseDates||{};
 const dateText=value=>{
  if(!value)return '';
  const text=String(value),date=new Date(text.length===10?text+'T12:00:00+05:00':text);
  return Number.isNaN(date.getTime())?text:new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Oral',dateStyle:'short'}).format(date);
 };
 const range=(from,to)=>from||to?(dateText(from)||'Не указано')+' — '+(dateText(to)||'Не указано'):'';
 const period=range(dates.periodFrom,dates.periodTo)||String(item.auditPeriod||context.period||'').trim();
 const term=range(dates.start,dates.end)||String(item.auditDuration||context.duration||'').trim();
 const anchor=String(item.received||version?.createdAt||'').slice(0,10),hasAnchor=/^\d{4}-\d{2}-\d{2}$/.test(anchor)&&!Number.isNaN(new Date(anchor).getTime()),year=Number(anchor.slice(0,4));
 return {
  period:period||(hasAnchor?range((year-1)+'-01-01',(year-1)+'-12-31'):'Не передан'),
  term:term||(hasAnchor?range(anchor.slice(0,7)+'-01',anchor):'Не переданы'),
  periodDemo:!period&&hasAnchor,termDemo:!term&&hasAnchor
 };
}
function registryValues(item,values){
 const next=clone(values),context=next.context||{};
 next.context={...context,objectRu:context.objectRu||context.object||item.name||'',objectKz:context.objectKz||item.nameKz||'',purposeRu:context.purposeRu||context.purpose||item.purpose||'',purposeKz:context.purposeKz||item.purposeKz||''};
 next.registryAssessments ||= [];
 return next;
}
const kazakhDocumentNames={
 'Аудиторский отчёт':'Аудиторлық есеп',
 'Реестр нарушений':'Бұзушылықтар тізілімі',
 'Аудиторские доказательства':'Аудиторлық дәлелдемелер',
 'Аудиторское заключение':'Аудиторлық қорытынды',
 'Предписание на устранение нарушений':'Бұзушылықтарды жою туралы нұсқама',
 'Приказ об утверждении аудиторского заключения':'Аудиторлық қорытындыны бекіту туралы бұйрық'
};
export function documentTitle(item,doc){
 return caseLanguage(item)==='kz'?doc.titleKz||kazakhDocumentNames[doc.title]||doc.title:doc.title;
}
function demoDocument(item,id,title,prefix,kind){
 return {
  id,title:documentTitle(item,{title}),kind,number:prefix+'-'+item.event,version:1,date:item.received,history:[],
  content:caseLanguage(item)==='kz'?'Қолмен жасалған тапсырманың демонстрациялық құжаты. ВГА жүйесімен интеграция қосылмаған.':'Демонстрационный документ ручного задания. Интеграция с ВГА не подключена.'
 };
}
const isUnsignedDraft=version=>DRAFTS.includes(version.status)&&!version.expertMark&&!version.headMark&&!version.route;
function upgradeForms(item){
 auditPurpose(item);
 const current=latest(item);
 if(current&&isUnsignedDraft(current)&&item.level===3){
  // Filter the draft snapshot independently of the incoming documents to retain version checks.
  const sources=expertiseDocuments({level:3,documents:current.sources});
  if(hasDocumentDecisions(current)){
   Object.assign(current.values,reviewForSources(current,sources,current.values));
   current.formVersion=DOCUMENT_DECISION_VERSION;
  }
  current.sources=sources;
  if(current.returnedDocument&&!sources.some(d=>d.id===current.returnedDocument.id))delete current.returnedDocument;
 }
 if(current&&([...DRAFTS,'Подписан'].includes(current.status)||isInReview(current))){
  if(!HEADS.includes(current.head))current.head=item.head;
  if(isInReview(current)&&current.route&&!HEADS.includes(current.route.head)){
   current.route.head=item.head;
  }
 }
 for(const v of item.vga.revisions){
  if(hasDocumentDecisions(v)||hasRegistryDecisions(v))continue;
  const unsignedDraft=isUnsignedDraft(v);
  if(![2,3].includes(v.formVersion)&&unsignedDraft){
   if(!v.formVersion&&(v.values.quality.basis||['legalBasis','type','period','duration','group','responsible','objects'].some(k=>v.values.context?.[k])||Object.values(v.values.requirements||{}).some(Boolean)||v.values.coverage?.length||Object.values(v.values.coverageSummary||{}).some(Boolean))){
    item.vga.archivedConclusions.push({label:'Форма до перехода к оценке по реестру',revisions:[{...clone(v),formVersion:1}]});
   }
   v.values=registryValues(item,v.values);v.formVersion=2;
  }else if(![2,3].includes(v.formVersion))v.formVersion=1;
  // A former overall decision is not evidence of a decision on any particular row.
  if(item.level===2&&unsignedDraft)v.formVersion=QUALITY_FORMS[2].version;
  if(item.level===3&&unsignedDraft){
   v.formVersion=DOCUMENT_DECISION_VERSION;
   Object.assign(v.values,reviewValues(v,{}));
  }
 }
 // Bind empty drafts only. Never overwrite previously entered manual assessments.
 if(item.level===2&&current&&isUnsignedDraft(current)&&item.violations?.length&&!current.registrySources&&!current.values.registryAssessments.length){
  current.registrySources=clone(item.violations);
  current.values.registryAssessments=registryRows(current.registrySources);
 }
 item.vga.schemaVersion=2;
 return item;
}
const event = (item, text, detail, actor, now) => {
 const e={time:now,action:text,detail:detail||'',author:actor};
 item.history.unshift(e); if(latest(item)) latest(item).history.unshift(clone(e));
};
// Keep decisions and remarks attached to the same document revision, even after reordering or removal.
function reviewForSources(previous,sources,values){
 const reviewed=new Map(hasDocumentDecisions(previous)?previous.sources.map((doc,index)=>[JSON.stringify(documentRevision(doc)),index]):[]);
 const indices=sources.map(doc=>reviewed.get(JSON.stringify(documentRevision(doc))));
 return reviewValues({sources,formVersion:DOCUMENT_DECISION_VERSION},{
  documentDecisions:indices.map(index=>documentDecision(values,index)),
  documentRemarks:indices.map(index=>documentRemark(values,index))
 });
}
function revision(item,values,actor,now,status='Открыто'){
 item.documents=expertiseDocuments(item);
 const previous=latest(item),sources=clone(item.documents),nextValues=registryValues(auditPurpose(item),values);
 const registrySources=item.level===2&&(item.violations?.length||previous?.registrySources)?clone(item.violations||[]):null;
 if(registrySources)nextValues.registryAssessments=registryRows(registrySources,nextValues.registryAssessments,previous?.registrySources||[]);
 if(item.level===3)Object.assign(nextValues,reviewForSources(previous,sources,values));
 return {
  number:(previous?.number||0)+1,status,formVersion:QUALITY_FORMS[item.level].version,
  ...(registrySources?{registrySources}:{}),values:nextValues,owner:actor,head:headOf(item),createdAt:now,sources,
  attachments:[],history:[],expertMark:null,headMark:null,route:null
 };
}
export function migrateRecords(input) {
 const records=clone(input).filter(item=>[2,3].includes(Number(item.level)));
 restoreCaseLanguages(records);
 return records.map(item=>{
  item.level=Number(item.level);
  // A submitted or approved edition retains the exact set reviewed at that time.
  const current=latest(item);
  if(!current||isUnsignedDraft(current))item.documents=expertiseDocuments(item);
  item.head=headOf(item); item.history ||= []; item.versions ||= []; item.documents.forEach(doc=>{doc.history ||= [];});
  if([1,2].includes(item.vga?.schemaVersion)) return upgradeForms(item);
  auditPurpose(item);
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
   v.attachments=clone(item.result?.attachments||[]);v.history=clone(item.history);v.legacy=true;if(item.status==='completed')v.formVersion=1; item.vga.revisions.push(v);
   for(const old of item.versions){
    item.vga.archivedConclusions.push({label:'Прежняя передача '+old.number,legacy:clone(old)});
   }
   if(item.status==='review') event(item,'Форма перенесена из прежнего макета',item.level===3?'Заполните решения по документам и направьте их на согласование.':'Данные сохранены. Для нового маршрута требуется демонстрационное подписание.',item.assigned,new Date().toISOString());
  }
  return upgradeForms(item);
 });
}
export const initialRecords = () => [];
const retiredDemoObjects = new Set([
 'ГУ «Учебный центр государственных закупок»',
 'ГУ «Центр развития городской инфраструктуры»',
 'ГУ «Учебный центр бухгалтерского учёта»',
 'АО «Региональная сервисная компания»',
 'ГУ «Центр образовательных программ»',
 'ГУ «Учебный центр инфраструктуры»'
].map(normalizeObjectName));
function normalizeObjectName(name){return String(name||'').toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[«»„“”"']/g,'').replace(/\s+/g,' ').trim();}
// Applied once to existing browser data; the same objects can be created manually later.
export const removeRequestedDemoTasks = records => records.filter(item=>!retiredDemoObjects.has(normalizeObjectName(item.name)));
export function alignValues(values,version) {
 const next=clone(values);
 for(const row of next.registryAssessments||[]){
  delete row.category;
  if(!requiresKind(row))delete row.kind;
 }
 if(hasRegistryDecisions(version))return next;
 const decision=next.conclusion.decision;
 if(decision==='Без замечаний'){next.requirementRemarks.present=false;next.remarks=[];}
 if(decision==='С замечаниями')next.requirementRemarks.present=true;
 return next;
}
export function errorsFor(item,values=latest(item)?.values) {
 if(!values)return [{path:'',message:item.level===3?'Сначала создайте решение.':'Сначала создайте заключение.'}];
 const version=latest(item),language=caseLanguage(item);
 if(hasDocumentDecisions(version)){
  if(!version.sources.length)return [{path:'documentDecisions',message:'Дождитесь поступления документов на экспертизу.'}];
  return version.sources.flatMap((doc,index)=>{
   const decision=documentDecision(values,index,version),description='по документу «'+doc.title+'»'+(doc.number?' № '+doc.number:'')+'.';
   if(!decision)return [{path:'documentDecisions.'+index,message:'Выберите решение '+description}];
   if(version.formVersion===DOCUMENT_DECISION_VERSION&&decision==='С замечаниями'&&!fieldComplete(DOCUMENT_REMARK_FIELD,documentRemark(values,index),language)){
    return [{path:'documentRemarks.'+index+'.text',message:'Укажите замечания '+description}];
   }
   return [];
  });
 }
 if(isFinalDecision(item))return Object.hasOwn(DECISIONS,values.conclusion?.decision)?[]:[{path:'conclusion.decision',message:'Выберите решение по результатам экспертизы.'}];
 const errors=[];
 if(version.registrySources){
  const rows=values.registryAssessments||[];
  if(rows.length!==version.registrySources.length||version.registrySources.some((s,i)=>s.id!==rows[i]?.violationId))
   return [{path:'registryAssessments',message:'Проверьте все пункты реестра нарушений.'}];
 }
 for(const section of schemaFor(item.level,latest(item)).sections){
  if(section.view || section.key==='corrections')continue;
  const rows=section.collection?(values[section.key]||[]):[values[section.key]||{}];
  if(section.minRows&&rows.length<section.minRows)errors.push({path:section.key,message:'Добавьте хотя бы одну оценку по реестру.'});
  if(section.key==='registryAssessments'){
   rows.forEach((row,index)=>{
    for(const e of registryRowErrors(row,language,section.fields))errors.push({path:'registryAssessments.'+index+'.'+e.key,message:'Оценка №'+(index+1)+'. '+e.message});
   });
   continue;
  }
  for(let i=0;i<rows.length;i++)for(const f of section.fields){
   if(f.hidden || f.readOnly || !f.required)continue;
   if(!fieldComplete(f,rows[i],language))errors.push({path:section.key+(section.collection?'.'+i:'')+'.'+f.key,message:'Заполните «'+f.label+'».'});
  }
 }
 // Earlier aggregate fields apply only to the original VGA form, not to registry assessments.
 if(version.formVersion!==1)return errors;
 if(!DECISIONS[values.conclusion.decision]) errors.push({path:'conclusion.decision',message:'Выберите решение по выводам.'});
 if(values.conclusion.decision==='С замечаниями'&&!values.remarks.length&&!values.registryAssessments?.length){
  errors.push({path:'registryAssessments',message:'Добавьте оценку по реестру или замечание к документам.'});
 }
 for(let i=0;i<values.coverage.length;i++)for(const k of ['reimbursement','restoration','procedural']){
  const v=values.coverage[i][k];if(v!==''&&v!=null&&(!Number.isFinite(Number(v))||Number(v)<0))errors.push({path:'coverage.'+i+'.'+k,message:'Сумма должна быть неотрицательным числом.'});
 }
 return errors;
}
function assert(ok,message){if(!ok)throw Error(message);}

const legalRegistrationPattern=/^ЮЗ-\d{5}-(\d{2})-(\d{6})\/\d+$/;
const localYear=new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Oral'});

function auditRegistration(item){
 const auditNumber=/^(\d{5})-\d{2}-(\d+)(?:-[А-ЯA-Z]{2})?$/.exec(item.event);
 return {
  authorityCode:item.authorityCode||auditNumber?.[1]||'30101',
  evgaCaseNumber:item.evgaCaseNumber||auditNumber?.[2]||item.id.match(/\d+$/)?.[0]||'1'
 };
}

function nextRegistrationNumber(item,records,now){
 const {authorityCode,evgaCaseNumber}=auditRegistration(item);
 const year=String(item.registrationYear||localYear.format(new Date(now))).slice(-2);
 let last=0;
 for(const record of [item,...records]){
  const {revisions=[],archivedConclusions=[]}=record.vga||{};
  for(const version of [...revisions,...archivedConclusions.flatMap(entry=>entry.revisions||[])]){
   const match=legalRegistrationPattern.exec(version.registrationNumber);
   if(match?.[1]===year)last=Math.max(last,Number(match[2]));
  }
 }
 assert(last<999999,'Годовая последовательность регистрационных номеров ЮЗ исчерпана.');
 const serial=String(last+1).padStart(6,'0');
 return `ЮЗ-${authorityCode}-${year}-${serial}/${evgaCaseNumber.padStart(5,'0')}`;
}
function refreshed(item,actor,now,values,status='Открыто'){
 const v=revision(item,values,actor,now,status);item.vga.revisions.push(v);return v;
}
function expert(item,actor){assert(item.assigned===actor && outsideGroup(item,actor),'Действие доступно назначенному юристу, не входящему в аудиторскую группу.');}
function currentSources(item){assert(!sourceChanged(item),isFinalDecision(item)?'Комплект изменился. Создайте актуальную редакцию решения.':'Комплект изменился. Создайте актуальную редакцию заключения.');}
function requireComplete(item){
 const errors=errorsFor(item);
 assert(!errors.length,errors.map(error=>error.message).join('\n'));
}
export function action(input,kind,actor,data={},now=new Date().toISOString()){
 const item=clone(input);let v=latest(item);const head=actor===headOf(item),finalStage=item.level===3;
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
 }else if(kind==='create'){
  expert(item,actor);assert(!v&&!item.vga.declined,isFinalDecision(item)?'Решение уже создано или этап отклонён.':'Заключение уже создано или этап отклонён.');
  const values=blankValues(item);
  values.coverage=(item.programQuestions||[]).map((q,i)=>({id:'coverage-'+i,indicator:q.indicator||'',question:q.number+'. '+q.title,paragraph:(item.violations||[]).filter(x=>x.questionId===q.id).map(x=>x.paragraph).join(', '),reimbursement:(item.violations||[]).filter(x=>x.questionId===q.id).reduce((s,x)=>s+Number(x.reimbursement||0),0)/1000,restoration:(item.violations||[]).filter(x=>x.questionId===q.id).reduce((s,x)=>s+Number(x.restoration||0),0)/1000,procedural:0,assessmentRu:'',assessmentKz:'',npaRu:(item.violations||[]).filter(x=>x.questionId===q.id).map(x=>x.npaRu).filter(Boolean).join('; '),npaKz:''}));
  v=refreshed(item,actor,now,values);event(item,isFinalDecision(item)?'Создан проект решения юридической экспертизы':'Создан проект юридического заключения','Версия №'+v.number,actor,now);
 }else if(kind==='save'){
  assert(editable(item,actor),'Эта редакция доступна только для чтения.');
  if(hasDocumentDecisions(v)){
   Object.assign(v.values,reviewValues(v,data.values));
  }else{
   const values=alignValues(data.values,v);values.quality.level=String(item.level);
   if([2,3].includes(v.formVersion)||hasRegistryDecisions(v)){values.context=clone(v.values.context);values.registryAssessments ||= [];}
   if(v.registrySources)values.registryAssessments=registryRows(v.registrySources,values.registryAssessments);
   v.values=values;
  }
  event(item,isFinalDecision(item)?'Сохранено решение юридической экспертизы':'Сохранены поля заключения','Версия №'+v.number,actor,now);
 }else if(kind==='sign'){
  assert(!finalStage,'Решение заключительного этапа направляется на согласование без подписи юриста.');
  expert(item,actor);assert(editable(item,actor),'Редакция не ожидает подписи юриста.');currentSources(item);
  requireComplete(item);
  v.status='Подписан';v.expertMark={by:actor,at:now,mode:'demo'};event(item,'Демонстрация подписи юриста','Реальная ЭЦП не применяется.',actor,now);
 }else if(kind==='submit'){
  expert(item,actor);
  if(finalStage){
   assert(editable(item,actor)||v?.status==='Подписан'&&v.owner===actor,'На согласование можно направить проект решения или редакцию после доработки.');
   requireComplete(item);
  }else{
   assert(v?.status==='Подписан'&&v.expertMark,'Сначала подпишите заключение в демонстрационном режиме.');
   if(hasRegistryDecisions(v))requireComplete(item);
  }
  currentSources(item);
  v.status=finalStage?'На согласовании':'На утверждении';
  v.route={expert:actor,head:headOf(item),status:v.status,sentAt:now};
  event(item,finalStage?'Решение направлено на согласование':'Заключение направлено руководителю',headOf(item),actor,now);
 }else if(['approve','return','reject'].includes(kind)){
  assert(head&&isInReview(v),finalStage?'Согласование доступно руководителю, которому направлено решение.':'Утверждение доступно руководителю, которому направлен документ.');
  assert(!(finalStage&&kind==='reject'),'Решение можно согласовать или вернуть юристу на доработку.');
  if(!finalStage||kind!=='return')currentSources(item);
  if(kind==='approve'){
   if(!finalStage)assert(v.expertMark,'В этой редакции отсутствует демонстрационная подпись юриста.');
   if(hasRegistryDecisions(v)||finalStage&&v.formVersion===DOCUMENT_DECISION_VERSION)requireComplete(item);
   v.registrationNumber ||= nextRegistrationNumber(item,data.records||[],now);
   v.status='Активный';v.headMark={by:actor,at:now,mode:'demo'};v.route.status=finalStage?'Согласовано':'Утверждено';
   let result;
   if(hasRegistryDecisions(v)){
    const label=caseLanguage(item)==='kz'?'Бағалау':'Оценка';
    result=v.values.registryAssessments.map((row,index)=>label+' №'+(index+1)+' — '+assessmentLabel(item,row)).join('\n');
   }else if(hasDocumentDecisions(v)){
    result=v.sources.map((doc,index)=>documentTitle(item,doc)+' — '+choiceLabel(documentDecisionField(v),documentDecision(v.values,index,v),caseLanguage(item))).join('\n');
   }else result=DECISIONS[v.values.conclusion.decision];
   event(item,finalStage?DECISION_AGREED_EVENT:'Заключение утверждено · демо',result,actor,now);
  }
  else{
   assert(data.reason?.trim(),'Укажите причину решения.');
   let returnedDocument=null,detail=data.reason;
   if(finalStage){
    const doc=v.sources.find(doc=>String(doc.id)===String(data.documentId));
    assert(doc,'Укажите документ, который нужно вернуть на доработку.');
    returnedDocument={id:doc.id,title:doc.title,number:doc.number,reason:data.reason.trim()};
    detail=doc.title+(doc.number?' № '+doc.number:'')+' — '+returnedDocument.reason;
   }
   v.status=kind==='return'?'Возвращен на доработку':'Отклонен';if(v.route)v.route.status=v.status;
   event(item,v.status,detail,actor,now);
   if(kind==='return'){
    const old=v;
    v=refreshed(item,item.assigned,now,old.values,'На доработке');
    v.attachments=clone(old.attachments);
    if(returnedDocument&&v.sources.some(d=>d.id===returnedDocument.id))v.returnedDocument=returnedDocument;
    event(item,'Создана редакция на доработку',detail,actor,now);
   }
  }
 }else if(['revise','renew','recall'].includes(kind)){
  expert(item,actor);assert(v&&!item.vga.declined,'Заключение не создано.');
  if(kind==='recall'){assert(isInReview(v)&&data.reason?.trim(),finalStage?'Укажите причину отзыва направленного решения.':'Укажите причину отзыва направленного заключения.');if(v.route)v.route.status='Отозвано';}
  else if(kind==='renew'){assert(v.status==='Активный'&&!hasRemarks(item),'После утверждения с замечаниями повторная экспертиза не проводится. Замечания устраняет аудитор.');assert(sourceChanged(item),'Текущий комплект уже проверен.');}
  else {assert(!hasRemarks(item),'После утверждения с замечаниями новая редакция не создаётся. Замечания устраняет аудитор.');assert(['Подписан','Возвращен на доработку','Отклонен'].includes(v.status)||sourceChanged(item),'Создание новой редакции сейчас недоступно.');}
  const old=v,values=kind==='renew'?{...blankValues(item),quality:clone(v.values.quality)}:v.values;
  v=refreshed(item,actor,now,values);if(kind!=='renew')v.attachments=clone(old.attachments);
  event(item,kind==='renew'?'Начата повторная юридическая экспертиза':kind==='recall'?(isFinalDecision(item)?'Решение отозвано, создана новая редакция':'Заключение отозвано, создана новая редакция'):(isFinalDecision(item)?'Создана новая редакция решения':'Создана новая редакция заключения'),data.reason||'Обновлены версии документов комплекта.',actor,now);
 }else if(kind==='source-correction'){
  assert(actor===headOf(item)||actor===item.assigned,'Дело доступно руководителю и назначенному юристу.');assert(v?.status==='Активный',finalStage?'Демонстрация исправлений доступна после согласования решения.':'Демонстрация исправлений доступна после утверждения заключения.');assert(data.reason?.trim(),'Опишите исправления аудитора.');
  item.documents.forEach(doc=>{doc.history.push(clone({...doc,history:[]}));doc.version++;doc.date=now.slice(0,10);doc.content=(doc.content||'Демонстрационный фрагмент документа.')+'\nИсправления аудитора: '+data.reason;});
  event(item,SOURCE_CORRECTION_EVENT,data.reason,item.auditor||'Аудитор',now);
 }else if(kind==='attach'){
  assert(editable(item,actor),'Вложения доступны для чтения.');assert(data.file?.size<=1048576,'Размер файла — не более 1 МБ.');v.attachments.push(clone(data.file));event(item,'Добавлено вложение',data.file.name,actor,now);
 }else if(kind==='remove-attachment'){
  assert(editable(item,actor),'Вложения доступны для чтения.');const f=v.attachments.splice(data.index,1)[0];event(item,'Удалено вложение',f?.name||'',actor,now);
 }else throw Error('Неизвестное действие.');
 const current=latest(item);item.status=item.vga.declined||current?.status==='Активный'?'completed':isInReview(current)?'review':item.assigned?'work':'new';
 return item;
}
export function linkedPacket(records,bin,auditEvent){
 return records.find(record=>record.bin===bin.trim()&&record.event.trim()===auditEvent.trim());
}
export function createPacket(records,values,now=new Date().toISOString(),actor=HEAD){
 assert(isHead(records,actor),'Создание задания доступно только руководителю юридической экспертизы.');
 const level=Number(values.level);assert([2,3].includes(level),'Доступны только юридическая экспертиза 2 и 3.');
 const bin=String(values.bin||'').trim(),auditEvent=String(values.event||'').trim();
 assert(/^\d{12}$/.test(bin)&&auditEvent,'Укажите БИН из 12 цифр и номер мероприятия.');
 assert(!records.some(x=>x.bin===bin&&x.event.trim()===auditEvent&&x.level===level),'Задание этого этапа уже существует.');
 const linkedCase=linkedPacket(records,bin,auditEvent);
 const requested=languageCode(values.caseLanguage);
 assert(values.caseLanguage==null||requested,'Выберите язык дела.');
 const language=linkedCase?caseLanguage(linkedCase):requested||'ru';
 assert(!requested||language===requested,'У этого аудиторского дела уже задан язык «'+CASE_LANGUAGES[language]+'».');
 const sourceText=key=>String(values[key]??linkedCase?.[key]??'').trim();
 const details={name:sourceText('name'),nameKz:sourceText('nameKz'),purpose:sourceText('purpose'),purposeKz:sourceText('purposeKz'),caseLanguage:language};
 const selected=auditDetails(details);
 assert(selected.name,'Укажите наименование объекта на языке дела.');
 assert(!requested||selected.purpose,'Укажите цель (предмет) аудита на языке дела.');
 const auditType=String(values.auditType||AUDIT_TYPES[0]).trim(),checkType=String(values.checkType||CHECK_TYPES[0]).trim(),electronic=values.electronic??false;
 assert(AUDIT_TYPES.includes(auditType)&&CHECK_TYPES.includes(checkType),'Выберите тип аудита и тип проверки из списка.');
 assert([true,false,'true','false'].includes(electronic),'Выберите электронный или традиционный аудит.');
 const authorityCode=String(values.authorityCode||'').trim(),evgaCaseNumber=String(values.evgaCaseNumber||'').trim(),registrationYear=String(values.registrationYear||'').trim();
 assert(!authorityCode||/^\d{5}$/.test(authorityCode),'Укажите код органа СУР/ФК из пяти цифр.');
 assert(!evgaCaseNumber||/^\d+$/.test(evgaCaseNumber),'Укажите порядковый номер дела ЭВГА цифрами.');
 assert(!registrationYear||/^[1-9]\d{3}$/.test(registrationYear),'Укажите год по утверждённому перечню четырьмя цифрами.');
 const item={id:nextCaseNumber(records),...details,bin,event:auditEvent,purposeDemo:false,level,assigned:'',head:actor,status:'new',received:now.slice(0,10),origin:'manual-demo',directions:[],iteration:1,auditor:'Аудитор · демо',auditGroup:[],programQuestions:[],violations:[],history:[],versions:[],assessments:{},result:{outcome:'',text:'',textKz:'',attachments:[]},conclusionCreated:false,vga:{schemaVersion:2,revisions:[],archivedConclusions:[],declined:null}};
 Object.assign(item,{auditType,checkType,electronic:electronic===true||electronic==='true'});
 const registration=auditRegistration(linkedCase||item);
 item.authorityCode=authorityCode||registration.authorityCode;
 item.evgaCaseNumber=evgaCaseNumber||registration.evgaCaseNumber;
 item.registrationYear=registrationYear||linkedCase?.registrationYear||'';
 const specs=level===2?[['report','Аудиторский отчёт','АО','Основной документ'],['register','Реестр нарушений','РН','Приложение'],['proof','Аудиторские доказательства','АД','Подтверждающие материалы']]:[['conclusion','Аудиторское заключение','АЗ','Основной документ'],['instruction','Предписание на устранение нарушений','П','Итоговый документ']];
 item.documents=specs.map(spec=>demoDocument(item,...spec));
 if(level===2&&Array.isArray(values.violations)&&values.violations.length){
  item.violations=clone(values.violations);
  registryRows(item.violations);
 }else if(level===2&&values.violationCount!=null){
  const count=Number(values.violationCount);
  assert(Number.isInteger(count)&&count>=1&&count<=1000,'Укажите от 1 до 1000 нарушений для демонстрации.');
  item.violations=demoViolations(count,item.documents[0],caseLanguage(item));
 }
 auditPurpose(item);event(item,'Задание создано вручную · демо','Юридическая экспертиза '+level,actor,now);return item;
}
export function groupCases(records,actor){
 const map=new Map();
 for(const item of visible(records,actor)){
  const key=item.bin+'|'+item.event;
  if(!map.has(key)){
   const details=auditDetails(item);
   map.set(key,{id:item.id,key,name:details.name||item.name||item.bin,nameKz:item.nameKz||'',bin:item.bin,event:item.event,purpose:details.purpose,caseLanguage:caseLanguage(item),stages:{}});
  }
  map.get(key).stages[item.level]=item;
 }
 return [...map.values()];
}
export function step(item,level,actor){
 let s={level,state:'Ожидаем аудитора',tone:'waiting',step:'Аудитор готовит материалы',detail:level===2?'Ожидается передача отчёта и реестра нарушений':'Ожидается передача итоговых документов',responsible:item?.auditor||'Аудитор',mine:false};
 if(!item)return s;const v=latest(item),finalStage=item.level===3;
 if(item.vga.declined)return {...s,state:'Отклонена',tone:'done',step:'Юридическая экспертиза этапа отклонена',detail:item.vga.declined.reason,responsible:'—'};
 if(!item.assigned)return {...s,state:'В работе ЮЭ',tone:'working',step:'Назначить юриста',detail:'Руководитель назначает ответственного юриста на этап',responsible:headOf(item),mine:actor===headOf(item)};
 if(!v)return {...s,state:'В работе ЮЭ',tone:'working',step:isFinalDecision(item)?'Создать решение':'Создать заключение',detail:'Комплект передан назначенному юристу',responsible:item.assigned,mine:actor===item.assigned};
 if(isInReview(v))return {...s,state:documentStatus(item,v),tone:'working',step:finalStage?'Согласование решения':'Рассмотрение заключения',detail:finalStage?'Решение направлено руководителю на согласование':'Заключение направлено руководителю юридической экспертизы',responsible:headOf(item),mine:actor===headOf(item)};
 if(v.status==='Активный'){
  if(hasRemarks(item)){
   if(receivedCorrections(item))return {...s,state:'Завершено',tone:'done',step:'Исправления аудитора получены',detail:'Исправленные документы получены. Повторная юридическая экспертиза не требуется.',responsible:'—'};
   return {...s,state:'С замечаниями',step:'Аудитор устраняет замечания',detail:'Исправления без повторной юридической экспертизы',responsible:item.auditor};
  }
  if(sourceChanged(item))return {...s,state:'Комплект изменился',tone:'working',step:'Провести повторную экспертизу',detail:'Появились новые редакции документов',responsible:item.assigned,mine:actor===item.assigned};
  return {...s,state:finalStage?'Согласовано':'Завершено',tone:'done',step:'Юридическая экспертиза завершена',detail:'',responsible:'—'};
 }
 if(finalStage&&v.status==='На доработке')return {...s,state:v.status,tone:'working',step:'Доработать решение',detail:'Руководитель вернул решение юристу',responsible:item.assigned,mine:actor===item.assigned};
 const preparation=hasDocumentDecisions(v)?'Выбрать решение по каждому документу':isFinalDecision(item)?'Выбрать решение по результатам экспертизы':'Юрист готовит заключение';
 const ready=finalStage&&(DRAFTS.includes(v.status)||v.status==='Подписан')&&!sourceChanged(item)&&!errorsFor(item).length;
 return {...s,state:documentStatus(item,v),tone:'working',step:ready?'Направить на согласование':v.status==='Подписан'?'Направить руководителю':v.status==='Отклонен'?'Создать новую редакцию':preparation,detail:'Версия №'+v.number,responsible:item.assigned,mine:actor===item.assigned};
}
export function queue(records,actor){
 return groupCases(records,actor).map(o=>{const pending=[o.stages[2],o.stages[3]].find(i=>i&&step(i,i.level,actor).tone!=='done');const item=pending||o.stages[3]||o.stages[2];if(!pending&&!o.stages[3]&&isHead(records,actor))return {...o,...step(null,3,actor),responsible:item.auditor};return {...o,...step(item,item.level,actor)};});
}
export const inTab=(row,tab)=>tab==='all'||tab==='mine'&&row.mine||tab==='legal'&&row.tone==='working'||tab==='auditor'&&row.tone==='waiting';
export function search(row,query){
 const norm=x=>String(x).toLocaleLowerCase('ru').replaceAll('ё','е');
 const words=norm(query).trim().split(/\s+/).filter(Boolean),hay=norm([row.name,row.nameKz,row.bin,row.event,row.responsible,row.step,...Object.values(row.stages).map(x=>caseNumber(x.id))].join(' '));
 return words.every(w=>hay.includes(norm(caseNumber(w))));
}
