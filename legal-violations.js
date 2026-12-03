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
