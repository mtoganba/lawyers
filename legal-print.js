import { CATEGORIES, DOCUMENT_DECISION_VERSION, REGISTRY_FIELDS, choiceLabel, hasDocumentDecisions, documentDecisionField } from './legal-schema.js?v=document-agreement-1';
import { documentRemark } from './legal-model.js?v=document-agreement-1';
import { printModel as vgaPrintModel } from './legal-print-vga.js?v=final-agreement-1';
import { conclusionPreviewHtml as previewHtml } from './print-forms.js?v=final-decision-1';
export { conclusionWord, conclusionFilename } from './print-forms.js?v=final-decision-1';

export function conclusionPreviewHtml(model,zoom){
 let html=previewHtml(model,zoom);
 if(!model.registryTemplate)return html.replace('width:816px;min-height:1056px;','width:794px;min-height:1123px;').replace('@page{size:letter;',model.decisionTemplate?'@page{size:A4;':'@page{size:letter;');
 return html.replace('width:816px;min-height:1056px;padding:76px 76px 76px 94px;','width:1123px;min-height:794px;padding:40px 76px;').replace('</style>',`@page{size:A4 landscape;margin:10mm 20mm}.legal-document{font-size:10pt}.legal-document h1{font-size:12pt;margin-bottom:3pt}.legal-document p{margin-bottom:5pt}.legal-document table{font-size:10pt;line-height:1.05;margin:8pt 0}.legal-document th,.legal-document td{border-color:#000;padding:3pt;vertical-align:top}.legal-document th{background:white}.legal-document tr{break-inside:auto}</style>`);
}
const fmt=value=>value?new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Oral'}).format(new Date(value.includes('T')?value:value+'T12:00:00+05:00')):'—';
function finalDecisionModel(item,version,language){
 const kz=language==='kz',text=(ru,kk)=>kz?kk:ru,empty=text('Не выбрано','Таңдалмаған'),blocks=[];
 const title=text('Решение по результатам юридической экспертизы заключительного этапа','Қорытынды кезеңдегі заң сараптамасының нәтижелері бойынша шешім');
 const p=(content,extra={})=>blocks.push({type:'paragraph',text:String(content??''),...extra});
 const decision=value=>choiceLabel(documentDecisionField(version),value,language)||empty;
 const byDocument=hasDocumentDecisions(version),withRemarks=version.formVersion===DOCUMENT_DECISION_VERSION;
 const completed=version.status==='Активный',agreed=version.route?.status==='Согласовано';
 const confirmation=agreed?text('Согласовано · демо','Келісілді · демо'):text('Утверждено · демо','Бекітілді · демо');
 const documentNames={
  'Аудиторское заключение':'Аудиторлық қорытынды',
  'Предписание на устранение нарушений':'Бұзушылықтарды жою туралы нұсқама',
  'Приказ об утверждении аудиторского заключения':'Аудиторлық қорытындыны бекіту туралы бұйрық'
 };
 p(completed?confirmation:text('Проект · демо','Жоба · демо'),{align:'right',size:10});
 p(title,{style:'Title',align:'center',bold:true,size:14});
 p(text('Юридическая экспертиза 3 · дело № ','Заң сараптамасы 3 · іс № ')+item.id,{align:'center',size:11});
 const context=version.values.context||{};
 p(text('Объект аудита: ','Аудит объектісі: ')+(kz?context.objectKz||item.nameKz||'Көрсетілмеген':context.objectRu||item.name));
 p(text('БИН: ','БСН: ')+item.bin);
 p(text('Аудиторское мероприятие № ','Аудиторлық іс-шара № ')+item.event);
 p(text('Дата экспертизы: ','Сараптама күні: ')+fmt(version.values.quality.date));
 blocks.push({type:'heading',text:text('Рассмотренные документы','Қаралған құжаттар')});
 const columns=kz?['№','Құжаттың атауы','Нөмірі','Күні']:['№','Наименование документа','Номер','Дата'];
 if(byDocument)columns.push(text('Решение','Шешім'));
 if(withRemarks)columns.push(text('Замечания','Ескертулер'));
 const rows=version.sources.map((doc,index)=>{
  const name=kz?doc.titleKz||documentNames[doc.title]||doc.title:doc.title;
  const row=[String(index+1),name,doc.number||'—',fmt(doc.date)];
  const choice=version.values.documentDecisions?.[index];
  if(byDocument)row.push(decision(choice));
  if(withRemarks){
   const remark=choice==='С замечаниями'?documentRemark(version.values,index):null;
   row.push(remark?.[kz?'textKz':'textRu']||'—');
  }
  return row;
 });
 const widths=withRemarks?[400,2420,1630,1100,1350,2738]:byDocument?[450,3200,2050,1238,2700]:[500,4300,2900,1938];
 blocks.push({type:'table',columns,widths,rows});
 if(!byDocument){
  blocks.push({type:'heading',text:text('Решение по результатам экспертизы','Сараптама нәтижелері бойынша шешім')});
  p(decision(version.values.conclusion.decision),{align:'center',bold:true,size:14});
 }
 if(version.attachments?.length){
  blocks.push({type:'heading',text:text('Приложения','Қосымшалар')});
  version.attachments.forEach((file,index)=>p(String(index+1)+'. '+file.name,{size:11}));
 }
 p(text('Юрист: ','Заңгер: ')+(version.owner||item.assigned));
 if(completed&&!agreed&&version.expertMark)p(text('Подписано юристом · демо: ','Заңгер қол қойды · демо: ')+fmt(version.expertMark.at),{size:10});
 p(text('Руководитель юридической экспертизы: ','Заң сараптамасының басшысы: ')+(version.headMark?.by||version.route?.head||version.head||item.head||'—'));
 if(version.headMark)p(confirmation+': '+fmt(version.headMark.at),{size:10});
 p(text('Демонстрационный документ. Реальная ЭЦП не применяется.','Демонстрациялық құжат. Нақты ЭЦҚ қолданылмайды.'),{size:10});
 return {id:item.id,level:3,language,title,draft:!completed,decisionTemplate:true,page:{width:11906,height:16838,contentWidth:9638,margin:{top:1134,bottom:1134,left:1134,right:1134}},blocks};
}
function buildPrintModel(item,version,language){
 if(item.level===3&&(version.formVersion===3||hasDocumentDecisions(version)))return finalDecisionModel(item,version,language);
 if(version.formVersion!==2)return vgaPrintModel(item,version,language);
 const kz=language==='kz',empty=kz?'Толтырылмаған':'Не заполнено',v=version.values,blocks=[];
 const text=(ru,kzText)=>kz?kzText:ru;
 const languageValue=(object,key)=>String(object?.[key+(kz?'Kz':'Ru')]||'').trim()||empty;
 const p=(content,extra={})=>blocks.push({type:'paragraph',text:content,...extra});
 p(text('Юридическое заключение','Заң сараптамасының қорытындысы'),{style:'Title',align:'center',size:12,bold:true});
 p(item.level===2?text('к Аудиторскому отчету, реестру выявленных нарушений по результатам аудиторского мероприятия','Аудиторлық іс-шара нәтижелері бойынша аудиторлық есепке, анықталған бұзушылықтар тізіліміне'):text('к Аудиторскому заключению и предписанию по результатам аудиторского мероприятия','Аудиторлық іс-шара нәтижелері бойынша аудиторлық қорытынды мен нұсқамаға'),{align:'center',size:12,bold:true});
 p(text('Юридическая экспертиза ','Заң сараптамасы ')+item.level+', '+item.id+', '+text('версия №','№ нұсқа ')+version.number,{align:'center',size:9});
 const full=(content,extra={})=>({text:content,span:5,...extra});
 const headers=[
  text('Описание нарушения по реестру (ссылка на проект аудиторского отчета, аудиторский отчет встречной проверки)','Тізілім бойынша бұзушылықтың сипаттамасы (аудиторлық есеп жобасына, үстеме тексерудің аудиторлық есебіне сілтеме)'),
  text('Правильность квалификации по разделу реестра (финансовые, процедурные, иные)','Тізілім бөлімі бойынша саралаудың дұрыстығы (қаржылық, рәсімдік, өзге)'),
  text('Правильность применения законодательства и ссылок на конкретные нормы правовых актов при квалификации','Саралау кезінде заңнаманы және құқықтық актілердің нақты нормаларына сілтемелерді қолданудың дұрыстығы'),
  text('Наличие и полнота документов, подтверждающих нарушение','Бұзушылықты растайтын құжаттардың болуы және толықтығы'),
  text('Правильность применения ссылок на статьи КоАП (при наличии признаков состава административного правонарушения с указанием целесообразности направления в уполномоченные органы)','ӘҚБтК баптарына сілтемелерді қолданудың дұрыстығы (әкімшілік құқық бұзушылық құрамының белгілері болған кезде уәкілетті органдарға жіберудің орындылығын көрсете отырып)')
 ];
 const rows=[
  {header:true,cells:[full(text('Наименование (цель) аудиторского мероприятия: ','Аудиторлық іс-шараның атауы (мақсаты): ')+languageValue(v.context,'purpose'),{bold:true})]},
  {header:true,cells:[full(text('Наименование объекта: ','Объектінің атауы: ')+languageValue(v.context,'object'),{bold:true})]},
  {header:true,cells:[full(text('Правовая оценка выявленных нарушений (по реестру)','Анықталған бұзушылықтарды құқықтық бағалау (тізілім бойынша)'),{bold:true,align:'center'})]},
  {header:true,cells:[{text:headers[0],rowSpan:2,bold:true,align:'center'},{text:text('Выводы о характере нарушения','Бұзушылықтың сипаты туралы қорытындылар'),span:4,bold:true,align:'center'}]},
  {header:true,cells:headers.slice(1).map(label=>({text:label,bold:true,align:'center'}))}
 ];
 const lookup=(key,value,fallback=empty)=>choiceLabel(REGISTRY_FIELDS.find(f=>f.key===key),value,language)||fallback;
 let number=0;
 for(const category of CATEGORIES){
  const matches=(v.registryAssessments||[]).filter(r=>r.category===category.value);
  if(!matches.length)continue;
  rows.push({keepNext:true,cells:[full(category[language],{bold:true,italic:true,align:'center'})]});
  for(const row of matches){
   const kind=lookup('kind',row.kind,'').toLocaleLowerCase(kz?'kk':'ru');
   const qualification=lookup('qualification',row.qualification)+(kind?'\n('+kind+')':'');
   rows.push({cells:[String(++number)+'. '+languageValue(row,'description'),qualification,lookup('legislation',row.legislation),lookup('evidence',row.evidence),row.administrative?lookup('administrative',row.administrative):'—']});
  }
 }
 rows.push({cells:[full(text('ВЫВОДЫ И РЕКОМЕНДАЦИИ ПО РЕЕСТРУ:','ТІЗІЛІМ БОЙЫНША ҚОРЫТЫНДЫЛАР МЕН ҰСЫНЫМДАР:')+'\n'+languageValue(v.conclusion,'text'))]});
 blocks.push({type:'table',widths:[4219,2551,2551,2693,3120],tableRows:rows,fontSize:10,padding:3,borderColor:'000000'});
 const decisions=kz?{'Без замечаний':'Сәйкес келеді','С замечаниями':'Ескертпелермен сәйкес келеді','Не соответствуют':'Сәйкес келмейді'}:{'Без замечаний':'Соответствуют','С замечаниями':'Соответствуют с замечаниями','Не соответствуют':'Не соответствуют'};
 p(text('Решение по выводам: ','Тұжырымдар бойынша шешім: ')+(decisions[v.conclusion.decision]||empty),{size:10});
 for(const [index,row]of (v.remarks||[]).entries()){
  p(text('Замечание к документам ','Құжаттарға ескерту ')+(index+1)+': '+languageValue(row,'remark'),{size:10});
  if(row.recommendationRu||row.recommendationKz)p(text('Рекомендация: ','Ұсыным: ')+languageValue(row,'recommendation'),{size:10});
 }
 p(text('Юрист: ','Заңгер: ')+(version.owner||item.assigned)+'; '+text('дата начала экспертизы: ','сараптаманың басталған күні: ')+fmt(v.quality.date),{size:9});
 p((version.status==='Активный'?text('Сохранённая редакция. ','Сақталған нұсқа. '):text('Проект. ','Жоба. '))+text('Демонстрационный документ. Реальная ЭЦП не применяется.','Демонстрациялық құжат. Нақты ЭЦҚ қолданылмайды.'),{size:9});
 return {id:item.id,level:item.level,language,title:text('Юридическое заключение','Заң сараптамасының қорытындысы'),draft:version.status!=='Активный',registryTemplate:true,page:{width:16838,height:11906,contentWidth:14570,margin:{top:567,bottom:567,left:1134,right:1134}},printStyle:{bodySize:20,titleSize:24,tableSize:20},blocks};
}

export function printModel(item,version,language='ru'){
 const model=buildPrintModel(item,version,language);
 if(version.registrationNumber){
  const titleIndex=model.blocks.findIndex(block=>block.style==='Title');
  const label=language==='kz'?'Тіркеу нөмірі':'Регистрационный номер';
  model.blocks.splice(titleIndex+1,0,{
   type:'paragraph',text:label+' '+version.registrationNumber,align:'center',bold:true,size:11
  });
 }
 return model;
}
