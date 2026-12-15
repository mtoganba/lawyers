// Read-only source data. Examples are opt-in and never become case records.
export function violationSource(item,{example=false}={}){
 const rows=Array.isArray(item?.violations)?item.violations:[];
 if(rows.length)return {rows:structuredClone(rows),demo:false};
 if(!example)return {rows:[],demo:false};
 return {demo:true,rows:[
  {id:'demo-financial',paragraph:'4',question:'Учебный пример проверки использования средств',riskType:'Демонстрационный тип',riskObject:'Демонстрационный объект риска',riskNumber:'ДЕМО-01',violationType:'Финансовое нарушение · пример',kind:'Финансовые',consequence:'Демонстрационные последствия',principles:'Обоснованность',amount:2500,recovered:500,restored:200,accounted:0,conformed:0,remediation:'Частично устранено',descriptionRu:'Учебный пример: часть расходов не подтверждена документами. Это демонстрация интерфейса, а не нарушение по данному объекту.',descriptionKz:'Оқу мысалы: шығыстардың бір бөлігі құжаттармен расталмаған. Бұл интерфейс көрсетілімі, осы объектіге қатысты бұзушылық емес.',npaRu:'Демонстрационная ссылка на НПА. Реквизиты и нормы будут поступать из ВГА.',npaKz:'НҚА-ға демонстрациялық сілтеме. Деректемелер мен нормалар ІМА модулінен түседі.',files:[{name:'Демонстрационное-подтверждение.txt',data:'data:text/plain;charset=utf-8,'+encodeURIComponent('Демонстрационный файл. Учебный пример подтверждающего документа; реальным доказательством не является.')} ]},
  {id:'demo-procedural',paragraph:'7',question:'Учебный пример проверки оформления документов',violationType:'Процедурное нарушение · пример',kind:'Процедурные',amount:0,recovered:0,restored:0,accounted:0,conformed:0,remediation:'Устранено',descriptionRu:'Учебный пример: замечание к оформлению документа устранено в ходе аудита. Финансовая сумма отсутствует.',descriptionKz:'Оқу мысалы: құжатты ресімдеуге қатысты ескерту аудит барысында жойылған. Қаржылық сома жоқ.',npaRu:'Демонстрационная ссылка на НПА; конкретная статья не задана.',npaKz:'НҚА-ға демонстрациялық сілтеме; нақты бап көрсетілмеген.',files:[]}
 ]};
}
const amountValue=value=>{
 if(value==null||String(value).trim()==='')return null;
 const number=Number(String(value).replace(/\s/g,'').replace(',','.'));
 return Number.isFinite(number)?number:null;
};
export function violationAmounts(row){
 const amount=amountValue(row.amount),explicit=amountValue(row.remaining);
 const measures=['recovered','restored','accounted','conformed'].reduce((sum,key)=>sum+(amountValue(row[key])??0),0);
 const remaining=explicit??(amount==null?null:Math.round((amount-measures)*100)/100);
 return {amount,remaining,resolved:amount==null||remaining==null?null:Math.round((amount-remaining)*100)/100};
}
export const remediationTone=status=>status==='Устранено'?'active':['Частично устранено','Подлежит устранению'].includes(status)?'pending':['Не устранено','Не подлежит устранению'].includes(status)?'rejected':'draft';

// A demo assignment has its own register, unlike the optional read-only examples above.
export function demoViolations(count,report,language){
 const examples=[
  ['Расходы по акту не подтверждены первичными документами.','Акт бойынша шығыстар бастапқы құжаттармен расталмаған.'],
  ['В инвентаризационной описи отсутствуют сведения об объекте учёта.','Түгендеу тізімдемесінде есепке алу объектісі туралы мәліметтер жоқ.'],
  ['Сумма в отчёте расходится с данными бухгалтерского учёта.','Есептегі сома бухгалтерлік есеп деректеріне сәйкес келмейді.'],
  ['Нарушен срок представления отчётности.','Есептілікті ұсыну мерзімі бұзылған.']
 ];
 return Array.from({length:count},(_,index)=>{
  const n=index+1,[ru,kz]=examples[index%examples.length];
  return {id:'demo-'+n,paragraph:String(n),reportNumber:report.number,demo:true,
   descriptionRu:ru+' Материал № '+n+'.',descriptionKz:kz+' № '+n+' материал.',
   amount:index%2?0:125*n,npaRu:'Учебная норма, пункт '+n+' · демо',npaKz:'Оқу нормасы, '+n+'-тармақ · демо',
   files:[{name:'№ '+n+' · '+(language==='kz'?'Растайтын құжат':'Подтверждающий документ')+'.txt',
    data:'data:text/plain;charset=utf-8,'+encodeURIComponent('Демо · '+report.number+' · № '+n)}]};
 });
}

export function reportReference(source,language){
 const kz=language==='kz',reference=source[kz?'referenceKz':'referenceRu'];
 if(reference)return reference;
 const number=source.reportNumber,point=source.paragraph;
 return [number?(kz?'№ '+number+' аудиторлық есеп':'Аудиторский отчёт № '+number):'',
  point!=null&&point!==''?(kz?point+'-тармақ':(number?'п. ':'Пункт отчёта ')+point):''].filter(Boolean).join(', ');
}

// The version owns the register order and source text. Only the legal answers are editable.
export function registryRows(sources,answers=[],previous=sources){
 const old=new Map(previous.map(s=>[s.id,s]));
 const byId=new Map(answers.map(row=>[row.violationId,row]));
 const seen=new Set();
 return sources.map(source=>{
  const key=source.id;
  if(key==null||key===''||seen.has(key))throw Error('В реестре отсутствует или повторяется идентификатор нарушения.');
  seen.add(key);
  const unchanged=previous===sources||JSON.stringify(old.get(key))===JSON.stringify(source);
  const row=unchanged?byId.get(key):null;
  return {...row,id:'assessment-'+key,violationId:key,descriptionRu:source.descriptionRu||'',descriptionKz:source.descriptionKz||''};
 });
}
