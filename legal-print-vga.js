import { QUALITY_FORMS } from './legal-schema-vga.js?v=registry-form-1';
import { DECISIONS, headOf } from './legal-model.js?v=registry-form-1';
import { conclusionPreviewHtml as previewHtml } from './print-forms.js?v=registry-form-1';
export { conclusionWord, conclusionFilename } from './print-forms.js?v=registry-form-1';
export function conclusionPreviewHtml(model, zoom) { return previewHtml(model, zoom).replace('width:816px;min-height:1056px;', 'width:794px;min-height:1123px;'); }
const KZ={
 quality:'Заң сараптамасы туралы мәліметтер',experts:'Тексеруді жүзеге асыратын тұлғалар',context:'Аудиторлық іс-шара туралы мәліметтер · 1, 3–8-тармақтар',requirements:'Талаптардың сақталуын бағалау · 9, 11–15-тармақтар',coverage:'10. Аудит бағдарламасы мәселелерінің қамтылуы және ашылуы',coverageSummary:'Аудит бағдарламасы мәселелерін қамту бойынша қорытындылар',conclusion:'Қорытындылар',requirementRemarks:'Талаптардың сақталуына қатысты ескертулер',remarks:'Құжаттарға ескертулер',violationsView:'Бұзушылықтар',attachments:'Қосымшалар',
 basis:'2. Заң сараптамасын жүргізу негізі',date:'Сараптаманың басталған күні',level:'Сараптама деңгейі',object:'1. Мемлекеттік аудит объектісінің атауы',legalBasis:'Аудиторлық іс-шараны жүргізудің құқықтық негіздері',purpose:'3. Аудиторлық іс-шараның мақсаты (нысанасы)',type:'4. Мемлекеттік аудит түрі',period:'5. Аудит қамтитын кезең',duration:'6. Аудиторлық іс-шараны жүргізу мерзімдері',group:'7. Мемлекеттік аудит тобының құрамы',responsible:'Аудиторлық іс-шараға жауапты тұлға',objects:'8. Аудитпен қамтылған объектілер тізбесі',
 compliance:'9. Аудиторлық іс-шараның дайындық кезеңіне қойылатын талаптардың сақталуы',formCompliance:'11. Аудиторлық құжаттардың нысаны мен құрылымының белгіленген талаптарға сәйкестігі',counter:'12. Үстеме тексеруді жүргізу негіздерінің сақталуы',timeliness:'13. Құжаттар жобаларын объект басшылығына танысуға уақтылы жіберу',measures:'14. Қаржылық бақылаудың ден қою шараларының негізділігі және уақтылығы',recognition:'15. Қаржылық бұзушылықтар сомаларын қалпына келтіру және өтеу жөніндегі шараларды растайтын құжаттарды тану',
 indicator:'Мемлекеттік аудит көрсеткіші',question:'Аудит бағдарламасы мәселесінің нөмірі және атауы',reimbursement:'Өтелуге тиіс, мың теңге',restoration:'Қалпына келтірілуге тиіс, мың теңге',procedural:'Рәсімдік бұзушылықтар, мың теңге',paragraph:'Бұзушылық тармағының нөмірі',assessment:'Мемлекеттік аудитор тұжырымдарының негізділігін бағалау',violationId:'Тізілімдегі бұзушылық',npa:'Нормативтік құқықтық актінің бабы, тармағы және тармақшасы',decision:'Тұжырымдар бойынша шешім',text:'Қорытындылар мен ұсынымдар',document:'Құжат',version:'Құжат нұсқасы',remark:'Ескерту',recommendation:'Ұсыным'
};
const decisionKz={'Без замечаний':'Сәйкес келеді','С замечаниями':'Ескертпелермен сәйкес келеді','Не соответствуют':'Сәйкес келмейді'};
export const labelFor=(section,field,kz)=>kz?(KZ[field?.key||section.key]||field?.label||section.title):(field?.label||section.title);
const fmt=x=>x?new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Oral'}).format(new Date(x.includes('T')?x:x+'T12:00:00+05:00')):'—';
export function printModel(item,version,language='ru'){
 const kz=language==='kz',empty=kz?'Толтырылмаған':'Не заполнено',blocks=[];
 const p=(text,extra={})=>blocks.push({type:'paragraph',text:String(text??''),...extra});
 const field=(label,text)=>blocks.push({type:'field',label,text:String(text||empty)});
 const h=text=>blocks.push({type:'heading',text});
 const table=(columns,rows,widths)=>blocks.push({type:'table',columns,rows:rows.map(r=>r.map(x=>String(x??''))),widths});
 p(version.status==='Активный'?(kz?'Сақталған нәтиже · демонстрация':'Сохранённый результат · демонстрация'):(kz?'Жоба · демонстрация':'Проект · демонстрация'),{align:'right',size:11});
 const approvalLabel=version.route?.status==='Согласовано'
  ? (kz?'Келісілді (демонстрация)':'Согласовано (демонстрация)')
  : (kz?'Бекітемін (демонстрация)':'Утверждаю (демонстрация)');
 p(approvalLabel,{align:'right',bold:true});
 p(version.headMark?.by||version.route?.head||version.head||headOf(item),{align:'right'});p(version.headMark?fmt(version.headMark.at):'«___» __________ 20___',{align:'right'});
 p(kz?'Заң сараптамасының қорытындысы':'Юридическое заключение',{style:'Title',align:'center'});
 p((kz?'Заң сараптамасы ':'Юридическая экспертиза ')+item.level+' · '+item.id,{align:'center',bold:true});
 p((kz?'Нұсқа №':'Версия №')+version.number+' · '+(kz?'Демонстрациялық құжат. Нақты ЭЦҚ жоқ.':'Демонстрационный документ. Реальная ЭЦП не применяется.'),{align:'center',size:10});
 for(const section of QUALITY_FORMS[item.level].sections){
  if(['corrections','violationsView','remarks','requirementRemarks'].includes(section.key))continue;
  if(section.view==='qualityExpert'){h(labelFor(section,null,kz));field(kz?'Заңгер':'Ответственный юрист',version.owner||item.assigned);field(kz?'Лауазымы':'Должность',kz?'Заңгер':'Юрист');continue;}
  h(labelFor(section,null,kz));
  if(section.key==='coverage'){
   const rows=(version.values.coverage||[]).map(r=>[
    [r.indicator,r.question,(kz?'Тармақ: ':'Пункт: ')+(r.paragraph||'—'),(kz?'НҚА: ':'НПА: ')+(r[kz?'npaKz':'npaRu']||empty),(kz?'Бағалау: ':'Оценка: ')+(r[kz?'assessmentKz':'assessmentRu']||empty)].filter(Boolean).join('\n'),
    r.reimbursement??'—',r.restoration??'—',r.procedural??'—']);
   if(rows.length)table(kz?['Көрсеткіш, мәселе, құқықтық бағалау','Өтеу, мың тг','Қалпына келтіру, мың тг','Рәсімдік, мың тг']:['Показатель, вопрос, правовая оценка','Возмещение, тыс. тг','Восстановление, тыс. тг','Процедурные, тыс. тг'],rows,[5000,1500,1500,1688]);
   else p(kz?'Жазбалар жоқ.':'Записи отсутствуют.');
   continue;
  }
  for(const f of section.fields){
   if(f.hidden)continue;const values=version.values[section.key]||{};
   let value=f.type==='bilingual'?values[f.key+(kz?'Kz':'Ru')]:values[f.key];
   if(kz && section.key==='context')value=values[f.key+'Kz']||value;
   if(f.key==='basis'&&kz)value=values.basisKz||f.choices?.find(c=>c.value===value)?.kz||empty;
   if(f.key==='level')value=(kz?'Заң сараптамасы ':'Юридическая экспертиза ')+item.level;
   if(f.key==='decision')value=(kz?decisionKz:DECISIONS)[value]||empty;
   if(f.type==='date')value=fmt(value);
   field(labelFor(section,f,kz),value);
  }
 }
 if(version.values.requirementRemarks.present || version.values.remarks.length){
  h(kz?KZ.remarks:'Замечания к документам');
  for(const [i,r]of version.values.remarks.entries()){
   p(String(i+1)+'. '+(r.document||empty)+' · '+(kz?'Нұсқа ':'Версия ')+(r.version||'—'),{bold:true});
   field(kz?KZ.remark:'Замечание',r[kz?'remarkKz':'remarkRu']);
   field(kz?KZ.recommendation:'Рекомендация',r[kz?'recommendationKz':'recommendationRu']);
  }
 }
 h(kz?'Қаралған құжаттар':'Документы на экспертизе');
 const names={'Аудиторский отчёт':'Аудиторлық есеп','Реестр нарушений':'Бұзушылықтар тізілімі','Аудиторские доказательства':'Аудиторлық дәлелдемелер','Аудиторское заключение':'Аудиторлық қорытынды','Предписание на устранение нарушений':'Бұзушылықтарды жою туралы нұсқама'};
 table(kz?['Құжат','Нөмірі','Нұсқа']:['Документ','Номер','Версия'],version.sources.map(d=>[kz?names[d.title]||d.title:d.title,d.number,d.version]),[4400,3800,1488]);
 if(version.attachments.length){h(kz?KZ.attachments:'Вложения');version.attachments.forEach(f=>p(f.name));}
 field(kz?'Қалыптастырылған күні':'Дата формирования',fmt(new Date().toISOString()));
 return {id:item.id,level:item.level,language,page:{width:11906,height:16838,contentWidth:9354},title:kz?'Заң сараптамасының қорытындысы':'Юридическое заключение',draft:version.status!=='Активный',blocks};
}
