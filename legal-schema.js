import { QUALITY_FORMS as VGA_FORMS } from './legal-schema-vga.js?v=registry-form-1';

const correct = [{value:'correct',ru:'Правильная',kz:'Дұрыс'},{value:'incorrect',ru:'Неправильная',kz:'Дұрыс емес'}];
export const QUALIFICATIONS = [
 {value:'correct',ru:'Квалификация по разделу реестра правильная',kz:'Тізілім бөлімі бойынша саралау дұрыс'},
 {value:'incorrect',ru:'Квалификация по разделу реестра неправильная',kz:'Тізілім бөлімі бойынша саралау дұрыс емес'}
];
export const VIOLATION_KINDS = [{value:'financial',ru:'Финансовые',kz:'Қаржылық'},{value:'procedural',ru:'Процедурные',kz:'Рәсімдік'}];
export const EVIDENCE = [{value:'complete',ru:'Обеспечена',kz:'Қамтамасыз етілген'},{value:'incomplete',ru:'Не обеспечена',kz:'Қамтамасыз етілмеген'}];
const select = (key,label,choices,extra={}) => ({key,label,type:'select',required:true,choices,options:choices.map(c=>c.value),...extra});
const originalDecision=level=>structuredClone(VGA_FORMS[level].sections.find(s=>s.key==='conclusion').fields.find(f=>f.key==='decision'));
export const REGISTRY_DECISION_VERSION=6;
export const hasRegistryDecisions=version=>version?.formVersion===REGISTRY_DECISION_VERSION;
export const REGISTRY_DECISION_FIELD=originalDecision(2);
export const REGISTRY_FIELDS = [
 {key:'description',label:'Описание нарушения по реестру (ссылка на проект аудиторского отчета, аудиторский отчет встречной проверки)',type:'bilingual',required:true},
 select('qualification','Правильность квалификации по разделу реестра (финансовые, процедурные, иные)',QUALIFICATIONS,{half:true}),
 select('kind','Вид',VIOLATION_KINDS,{half:true}),
 select('legislation','Правильность применения законодательства и ссылок на конкретные нормы правовых актов при квалификации',correct),
 select('evidence','Наличие и полнота документов, подтверждающих нарушение',EVIDENCE),
 select('administrative','Правильность применения ссылок на статьи КоАП (при наличии признаков состава административного правонарушения с указанием целесообразности направления в уполномоченные органы)',correct,{required:false,placeholder:'Не указано',hint:'Заполняется при наличии признаков состава административного правонарушения'}),
 REGISTRY_DECISION_FIELD,
 {key:'note',label:'Примечание',type:'bilingual',required:false}
];
export const REGISTRY_FORMS = Object.fromEntries([2,3].map(level=>{
 const original=structuredClone(VGA_FORMS[level]);
 const get=key=>original.sections.find(s=>s.key===key);
 const quality=get('quality');quality.fields=quality.fields.filter(f=>f.key!=='basis');
 const context={key:'context',title:'Сведения об аудиторском мероприятии',fields:[
  {key:'object',label:'Наименование объекта государственного аудита',type:'bilingual',readOnly:true},
  {key:'purpose',label:'Цель (предмет) аудита',type:'bilingual',readOnly:true}
 ]};
 const registry={
  key:'registryAssessments',title:'Правовая оценка выявленных нарушений (по реестру)',
  collection:true,minRows:level===2?1:0,addLabel:'Добавить оценку',fields:structuredClone(REGISTRY_FIELDS.filter(f=>f.key!=='decision'))
 };
 original.sections=[quality,get('experts'),context,{key:'violationsView',title:'Нарушения',fields:[],view:'violations'},registry];
 return [level,{...original,version:2}];
}));
export const FINAL_DECISION_FIELD = {
 ...originalDecision(3),
 label:'Решение по результатам экспертизы',
 placeholder:'Выберите решение'
};
const finalInfo={key:'quality',title:'Сведения о юридической экспертизе',heading:'Общая информация',fields:[],view:'finalDecisionInfo'};
const previousFinalForm={...REGISTRY_FORMS[3],version:3,sections:[
 finalInfo,
 {key:'documents',title:'Документы на экспертизе',fields:[],view:'finalDecisionDocuments'},
 {key:'conclusion',title:FINAL_DECISION_FIELD.label,fields:[FINAL_DECISION_FIELD]}
]};
export const DOCUMENT_DECISION_VERSION=5;
const documentDecision={
 ...FINAL_DECISION_FIELD,
 options:['Без замечаний','С замечаниями'],
 choices:[
  {value:'Без замечаний',ru:'Без замечаний',kz:'Ескертусіз'},
  {value:'С замечаниями',ru:'С замечаниями',kz:'Ескертулермен'}
 ]
};
export const hasDocumentDecisions=version=>[4,DOCUMENT_DECISION_VERSION].includes(version?.formVersion);
export const documentDecisionField=version=>version?.formVersion===DOCUMENT_DECISION_VERSION?documentDecision:FINAL_DECISION_FIELD;
export const DOCUMENT_REMARK_FIELD={key:'text',label:'Замечания к документу',type:'bilingual',required:true};
// Version 2 remains available for read-only revisions with a single historical decision.
const mainForm=structuredClone(REGISTRY_FORMS[2]);
mainForm.version=REGISTRY_DECISION_VERSION;
mainForm.sections.find(s=>s.key==='registryAssessments').fields=REGISTRY_FIELDS;
export const QUALITY_FORMS = {
 2:mainForm,
 3:{...previousFinalForm,version:DOCUMENT_DECISION_VERSION,sections:[
  finalInfo,
  {key:'documentDecisions',title:'Решения по документам',fields:[],view:'finalDocumentDecisions'}
 ]}
};
const linkedForm={...mainForm,sections:mainForm.sections.filter(s=>s.key!=='violationsView')};
export function schemaFor(level,version){
 if(level===2&&version?.registrySources)return linkedForm;
 if(version?.formVersion===1)return VGA_FORMS[level];
 if(version?.formVersion===2)return REGISTRY_FORMS[level];
 if(level===3&&version?.formVersion===3)return previousFinalForm;
 return QUALITY_FORMS[level];
}
export const languageSuffix = language => language==='kz'?'Kz':'Ru';
export function fieldComplete(field,values,language='ru'){
 const key=field.type==='bilingual'?field.key+languageSuffix(language):field.key;
 return String(values[key]??'').trim()!=='';
}
export const hasNegativeAssessment = row => row.qualification==='incorrect'||row.legislation==='incorrect'||row.evidence==='incomplete'||row.administrative==='incorrect';
export const choiceLabel = (field,value,language='ru') => field.choices?.find(c=>c.value===value)?.[language]||'';
export const requiresKind = row => row.qualification==='incorrect';
export function registryRowErrors(row,language='ru',fields=REGISTRY_FIELDS){
 const errors=[];
 for(const field of fields){
  if(field.key==='kind'&&!requiresKind(row))continue;
  if(field.required&&!fieldComplete(field,row,language))errors.push({key:field.key,message:'Заполните «'+field.label+'».'});
  else if(field.options&&row[field.key]&&!field.options.includes(row[field.key]))errors.push({key:field.key,message:'Выберите допустимое значение поля «'+field.label+'».'});
  else if(field.key==='decision'&&row.decision==='Без замечаний'&&hasNegativeAssessment(row)){
   errors.push({key:'decision',message:'В этом пункте есть несоответствия. Уточните оценку или выберите другое решение по выводам.'});
  }
 }
 return errors;
}
