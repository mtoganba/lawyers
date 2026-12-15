import * as M from './legal-model.js?v=registry-source-1';
import { DOCUMENT_DECISION_VERSION, DOCUMENT_REMARK_FIELD, REGISTRY_FIELDS, requiresKind } from './legal-schema.js?v=registry-source-1';
import { registryRows, reportReference, violationSource, violationAmounts, remediationTone } from './legal-violations.js?v=registry-source-1';
import { printModel, conclusionWord, conclusionFilename, conclusionPreviewHtml } from './legal-print.js?v=registry-source-1';
import { conclusionPdf } from './legal-pdf.js?v=registry-form-1';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const h=(tag,attrs={},...body)=>'<'+tag+Object.entries(attrs).filter(([k,v])=>v!=null&&(v!==false||k.startsWith('aria-'))).map(([k,v])=>' '+k+(v===true&&!k.startsWith('aria-')?'':'="'+esc(v)+'"')).join('')+'>'+body.flat().join('')+'</'+tag+'>';
const btn=(action,text,attrs={},primary=false)=>h('button',{type:'button',class:'button '+(primary?'primary':'neutral'),'data-action':action,...attrs},text);
const link=(url,text,attrs={})=>h('a',{href:url,...attrs},esc(text));
const fmt=x=>x?new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Oral',dateStyle:'short'}).format(new Date(x.includes('T')?x:x+'T12:00:00+05:00')):'—';
const fullDate=x=>x?new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Oral',dateStyle:'short',timeStyle:'short'}).format(new Date(x)):'—';
const iconPlus='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const KEY='saq-lawyers-v1',BACKUP='saq-lawyers-before-registry-form-v2',DEMO_CLEANUP='saq-lawyers-retired-demo-tasks-2026-12-03';
let original;try{original=JSON.parse(localStorage.getItem(KEY)||'null');}catch{}
let demoCleanupPending=true;try{demoCleanupPending=localStorage.getItem(DEMO_CLEANUP)!=='done';}catch{}
const storedRecords=Array.isArray(original)?original:M.initialRecords();
let records=M.migrateRecords(demoCleanupPending?M.removeRequestedDemoTasks(storedRecords):storedRecords);
const state={actor:M.ACTORS.find(actor=>actor.role==='Юрист').name,tab:'mine',search:'',version:null,editing:false,draft:null,zoom:80,errors:[],row:null};
const main=document.querySelector('main'),modal=document.querySelector('#modal'),toastNode=document.querySelector('#toast');
const collapsed=new Map(),violationExamples=new Set();let saveTimer,toastTimer;
const pdfCache=new Map();let pdfMount=0;
async function pdfEntry(model){
 const key=JSON.stringify(model);
 if(!pdfCache.has(key)){
  const pending=conclusionPdf(model).then(blob=>({blob,url:URL.createObjectURL(blob)})).catch(error=>{pdfCache.delete(key);throw error;});
  pdfCache.set(key,pending);
  if(pdfCache.size>6){const oldest=pdfCache.keys().next().value;pdfCache.get(oldest).then(entry=>URL.revokeObjectURL(entry.url)).catch(()=>{});pdfCache.delete(oldest);}
 }
 return pdfCache.get(key);
}
async function mountPdf(){
 const serial=++pdfMount,i=item(),v=viewVersion(i),actor=state.actor;
 if(!i||!v)return;
 try{
  const entry=await pdfEntry(printModel(i,v)),frame=document.querySelector('#word-document-frame');
  if(serial!==pdfMount||!frame||!allowed(i.id)||item()?.id!==i.id||state.actor!==actor||viewVersion(item())?.number!==v.number)return;
  frame.removeAttribute('srcdoc');frame.removeAttribute('sandbox');
  frame.src=entry.url+'#toolbar=1&navpanes=0&view=FitH';
  frame.dataset.pdfReady='true';
  if(state.printAfterRender){state.printAfterRender=false;frame.addEventListener('load',()=>{if(allowed(i.id)){frame.contentWindow.focus();frame.contentWindow.print();}},{once:true});}
 }catch(error){notify(error.message);state.printAfterRender=false;}
}
function route(){const p=location.hash.replace(/^#\/?/,'').split('/').map(decodeURIComponent);return {view:p[0]||'registry',id:p[1],tab:p[2]||'form',doc:p[2],sourceVersion:Number(p[3])};}
function allowed(id){const item=records.find(x=>x.id===id);return M.canView(records,item,state.actor)?item:null;}
function object(id){return M.groupCases(records,state.actor).find(o=>o.id===id||Object.values(o.stages).some(i=>i.id===id));}
function item(){return allowed(route().id);}
function viewVersion(i){return i?.vga.revisions.find(v=>v.number===state.version)||M.latest(i);}
function currentView(i){return viewVersion(i)?.number===M.latest(i)?.number;}
function canEdit(i){return M.editable(i,state.actor)&&currentView(i);}
function notify(text){toastNode.textContent=text;toastNode.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastNode.classList.remove('show'),4500);}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(records));if(demoCleanupPending){localStorage.setItem(DEMO_CLEANUP,'done');demoCleanupPending=false;}return true;}catch(e){notify('Не удалось сохранить в браузере. Скачайте резервную копию через главное меню.');return false;}}
function backup(){try{if(!localStorage.getItem(BACKUP)&&original)localStorage.setItem(BACKUP,JSON.stringify(original));}catch{}}
function replace(next){records[records.findIndex(x=>x.id===next.id)]=next;return persist();}
function approveRevision(scope,actor){
 const register=()=>{
  const saved=JSON.parse(localStorage.getItem(KEY)||'null');
  const current=Array.isArray(saved)?saved:[...records];
  const index=current.findIndex(record=>record.id===scope?.id);
  if(index<0||M.latest(current[index])?.number!==M.latest(scope)?.number){
   throw Error('Редакция изменилась. Откройте актуальную версию документа.');
  }
  current[index]=M.action(current[index],'approve',actor,{records:current});
  try{localStorage.setItem(KEY,JSON.stringify(current));}
  catch{throw Error('Не удалось сохранить регистрационный номер в браузере.');}
  records=current;
 };
 return navigator.locks?navigator.locks.request(KEY,register):register();
}
function perform(kind,data={}){const i=item();if(!i)throw Error('Дело недоступно.');const next=M.action(i,kind,state.actor,data);replace(next);state.version=null;state.editing=false;state.draft=null;state.errors=[];close();render();return next;}
function open(title,body,footer=''){document.querySelector('#modal-content').innerHTML=h('div',{class:'modal-head'},h('h2',{id:'modal-title'},esc(title)),btn('close','×',{'aria-label':'Закрыть',class:'icon-btn'}))+h('div',{class:'modal-body'},body)+(footer?h('div',{class:'modal-footer'},footer):'');if(!modal.open)modal.showModal();}
function close(){if(modal.open)modal.close();state.row=null;}
function download(name,data,type='text/plain;charset=utf-8'){const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function flush(){clearTimeout(saveTimer);if(state.editing&&state.draft&&allowed(state.editId||route().id)&&M.editable(allowed(state.editId||route().id),state.actor))saveDraft(true);}
function go(hash){flush();state.errors=[];state.editing=false;state.editId=null;state.draft=null;state.version=null;close();if(location.hash===hash)render();else location.hash=hash;document.querySelector('#sidebar').classList.remove('open');}
const objectUrl=o=>'#/object/'+encodeURIComponent(o.id);
const reviewUrl=i=> '#/review/'+encodeURIComponent(i.id)+'/form';
const sourceUrl=(i,d,n)=>'#/source/'+encodeURIComponent(i.id)+'/'+encodeURIComponent(d.id)+'/'+n;
function badge(status,demo=false){const tone=['Активный','Завершено','Согласовано'].includes(status)?'active':/Отклон|Возвращ|доработ/.test(status)?'returned':'pending';return h('span',{class:'status '+tone},esc(status)+(demo?' · демо':''));}
function fact(label,value,wide=false){return h('div',{class:'qc-fact'+(wide?' qc-fact-wide':'')},h('span',{},esc(label)),h('strong',{},esc(value||'—')));}
function unavailable(){main.innerHTML=h('section',{class:'panel quality-empty-state'},h('h2',{},'Дело недоступно'),h('p',{},'Вернитесь в реестр и выберите доступную юридическую экспертизу.'),btn('home','К реестру'));}
function registry(){
 const rows=M.queue(records,state.actor),visible=rows.filter(r=>M.inTab(r,state.tab)&&M.search(r,state.search)),tab=M.TABS[state.tab];
 const tabs=Object.entries(M.TABS).map(([key,t])=>btn('tab',esc(t.title)+h('span',{class:'quality-tab-count'},rows.filter(r=>M.inTab(r,key)).length),{role:'tab','aria-selected':state.tab===key,class:state.tab===key?'active':'','data-tab':key})).join('');
 const filter=h('section',{class:'panel quality-filters','aria-label':'Поиск и фильтры'},h('div',{class:'quality-filter-row'},h('div',{class:'quality-tabs',role:'tablist','aria-label':'Объекты юридической экспертизы'},tabs),h('label',{class:'quality-search'},'<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/></svg>','<input id="registry-search" aria-label="Поиск объекта" placeholder="Наименование, БИН, № дела или мероприятия" value="'+esc(state.search)+'">')),h('div',{class:'quality-filter-summary'},h('span',{},esc(tab.description)),h('span',{role:'status','aria-live':'polite'},'Найдено: ',h('strong',{},visible.length))));
 const body=visible.length?table(['Объект аудита','Этап','Следующий шаг','Ответственный','Действие'],visible.map(r=>[
  link(objectUrl(r),r.name,{class:'quality-object-link'})+h('small',{},esc(r.event)+' · БИН '+esc(r.bin)+' · '+r.caseLanguage.toUpperCase()),
  h('strong',{},'Юридическая экспертиза '+r.level)+h('small',{},r.level===2?'Основной этап':'Заключительный этап'),
  h('span',{class:'quality-state '+r.tone},esc(r.state))+h('strong',{class:'quality-step'},esc(r.step))+h('small',{},esc(r.detail)),
  esc(r.responsible||'—'),link(objectUrl(r),'Открыть объект →',{class:'button neutral'})
 ]),'quality-objects-table'):h('div',{class:'quality-empty-state'},h('h4',{},state.search?'Объекты не найдены':tab.emptyTitle),h('p',{},state.search?'Измените условия поиска.':tab.emptyText),state.tab!=='all'?btn('show-all','Показать все объекты'):'');
 main.innerHTML=h('div',{class:'quality-registry legal-vga'},h('div',{class:'quality-registry-head'},h('div',{},h('h2',{},'Юридическая экспертиза'),h('p',{},M.isHead(records,state.actor)?'Что требует действия и кто продолжает работу':'Дела, поступившие вам в работу')),M.isHead(records,state.actor)?btn('manual-task',iconPlus+'Создать задание · демо',{},true):''),M.isHead(records,state.actor)?h('p',{class:'manual-task-notice'},'Интеграция с ВГА пока не подключена. Задания создаются вручную и сохраняются в этом браузере.'):'',filter,h('section',{class:'panel quality-objects-panel','aria-label':'Реестр объектов юридической экспертизы'},body));
}
function table(cols,rows,cls=''){return h('div',{class:'table-wrap'},h('table',{class:cls},h('thead',{},h('tr',{},cols.map(c=>h('th',{},esc(c))))),h('tbody',{},rows.map(row=>h('tr',{},row.map(cell=>h('td',{},cell)))))));}
function stage(o,level){
 const i=o.stages[level],v=M.latest(i),s=M.step(i,level,state.actor),head=i&&state.actor===M.headOf(i),declined=i?.vga.declined;
 const action=i&&!declined?(v?link(reviewUrl(i),M.isFinalDecision(i,v)?'Открыть решение':'Открыть заключение',{class:'button neutral'}):i.assigned===state.actor?btn('create',M.isFinalDecision(i)?'Создать решение':'Создать заключение',{'data-item':i.id},true):''):'';
 const docs=i?h('details',{class:'qc-sources'},h('summary',{},i.documents.length+' '+(i.documents.length===1?'документ':i.documents.length<5?'документа':'документов')),h('ul',{},i.documents.map(d=>h('li',{},link(sourceUrl(i,d,d.version),M.documentTitle(i,d)),h('span',{},'v'+d.version))))):h('strong',{class:'qc-empty'},'Пока нет');
 const canReplaceHead=head&&!declined&&M.HEADS.some(name=>name!==M.headOf(i));
 const facts=(i?fact('Дело юридической экспертизы','№ '+M.caseNumber(i.id)):'')+h('div',{class:'qc-fact'},h('span',{},'Руководитель юридической экспертизы'),h('strong',{},esc(i?M.headOf(i):'Не назначен')),canReplaceHead?btn('show-head','Изменить',{class:'qc-link','data-item':i.id}):'')+fact('Ответственный юрист',i?.assigned||'Не назначен')+h('div',{class:'qc-fact'},h('span',{},'Документы этапа'),docs)+(declined?fact('Юридическая экспертиза отклонена · '+fullDate(declined.at)+' · '+declined.by,declined.reason,true):'');
 let assign='';
 if(head&&!declined){
  const select=h('select',{name:'expert',class:'select','aria-label':(i.assigned?'Новый юрист':'Юрист')+' — юридическая экспертиза '+level},h('option',{value:''},i.assigned?'Новый юрист: не выбран':'Юрист: не выбран'),M.ACTORS.filter(a=>a.role==='Юрист'&&a.name!==i.assigned).map(a=>h('option',{value:a.name},esc(a.name))));
  const reason=h('label',{class:'field','data-assignment-reason':true,hidden:true},h('span',{class:'field-label'},'Причина замены юриста ',h('b',{class:'required'},'*')),'<textarea name="reason" placeholder="Укажите причину замены" disabled></textarea>');
  assign=h('form',{class:'qc-form','data-assignment':i.id},h('div',{class:'qc-form-row'},select,h('button',{type:'submit',class:'button '+(i.assigned?'neutral':'primary'),disabled:true},i.assigned?'Заменить юриста':'Назначить юриста')),i.assigned?reason:'');
 }
 const content=h('header',{class:'qc-stage-head'},h('span',{class:'qc-stage-number'},level),h('h3',{},level===2?'Основной этап':'Заключительный этап'),badge(declined?'Отклонена':M.documentStatus(i,v)||(i?'В работе':'Материалы не поступили'),Boolean(v?.headMark||level===2&&v?.expertMark)),h('p',{class:'workflow-note neutral',role:'status'},esc(s.step)),action)+h('div',{class:'quality-assignment'},h('div',{class:'qc-facts'},facts),assign,!i&&M.isHead(records,state.actor)?h('div',{class:'stage-footnote'},h('span',{},'Интеграция с ВГА пока не подключена. Создайте демонстрационное задание для этого этапа.'),btn('manual-stage','Создать задание · демо',{'data-object':o.id,'data-level':level,class:'qc-link'})):'');
 return h('section',{class:'qc-stage','aria-label':'Юридическая экспертиза '+level},content);
}
function objectPage(o){
 main.innerHTML=h('div',{class:'quality-registry legal-vga'},h('div',{class:'page-toolbar'},btn('home','← Все объекты'),btn('progress','Ход исполнения',{'data-item':o.id})),h('section',{class:'qc-object'},h('div',{class:'qc-object-head'},h('h2',{},esc(o.name)),badge(Object.values(o.stages).every(x=>M.latest(x)?.status==='Активный')?'Рассмотрено':'Открыто')),h('div',{class:'qc-facts'},fact('Регистрационный номер',o.event),fact('БИН',o.bin),fact('Язык дела',M.CASE_LANGUAGES[o.caseLanguage]),fact('Цель (предмет) аудита',o.purpose||'—',true))),h('h3',{class:'qc-section-title'},'Результаты юридической экспертизы'),h('div',{class:'qc-stages'},[2,3].filter(n=>M.isHead(records,state.actor)||o.stages[n]).map(n=>stage(o,n))));
}
function pathValue(values,path){return path.split('.').reduce((a,k)=>a?.[k],values);}
function setValue(values,path,value){const keys=path.split('.');let target=values;for(const k of keys.slice(0,-1))target=target[k]??=(/^\d+$/.test(k)?[]:{});target[keys.at(-1)]=value;}
function fieldNode(f,values,base,editing,standalone=false){
 const i=item(),language=M.caseLanguage(i);
 if(f.hidden||f.showWhen&&!values[f.showWhen])return '';const path=base+'.'+f.key,locked=!editing||f.readOnly,error=state.errors.find(e=>e.path===path)?.message;
 const column=standalone?'':f.half?' half':' full';
 const label=esc(f.label)+(f.required?h('b',{class:'required'},' *'):'');
 if(f.type==='bilingual'){
  const suffix=M.caseSuffix(i),lang=language==='kz'?'kk':'ru',value=values[f.key+suffix]||'';
  if(locked)return h('div',{class:'info'+column},h('span',{},label),h('strong',{class:'read-value',lang},esc(value||'—')));
  const languageLabel=language==='kz'?'Қазақша':'На русском';
  const control=h('textarea',{'data-field':path+suffix,lang,'aria-label':f.label+' — '+languageLabel,'aria-required':f.required||null,'aria-invalid':error?true:null,placeholder:language==='kz'?'Мәтін енгізіңіз':'Введите текст'},esc(value));
  return h('label',{class:'field case-text'+column},h('span',{class:'field-label'},label,h('small',{},languageLabel)),control,error?h('span',{class:'field-error'},esc(error)):'');
 }
 const value=values[f.key];
 if(locked)return h('div',{class:'info'+column},h('span',{},label),h('strong',{class:'read-value'},esc(f.type==='date'?fmt(value):f.type==='boolean'?(value?'Да':'Нет'):f.choices?.find(c=>c.value===value)?.[language]||value||'—')));
 let control;
 if(f.type==='select')control=h('select',{'data-field':path,'aria-label':f.ariaLabel||f.label,disabled:f.disabled,'aria-required':f.required||null,'aria-invalid':error?true:null},h('option',{value:''},esc(f.placeholder||'Выберите')),f.options.map(option=>h('option',{value:option,selected:String(value)===option},esc(f.choices?.find(c=>c.value===option)?.[language]||option))));
 else if(f.type==='long')control=h('textarea',{'data-field':path,'aria-label':f.label,placeholder:'Добавить описание'},esc(value||''));
 else if(f.type==='boolean'){
  const decision=state.draft?.conclusion?.decision,forced=base==='requirementRemarks'&&['Без замечаний','С замечаниями'].includes(decision);
  return h('label',{class:'check-option full'},'<input type="checkbox" data-field="'+esc(path)+'" '+(value?'checked ':'')+(forced?'disabled ':'')+' aria-label="'+esc(f.label)+'">',h('span',{},label),forced?h('small',{},'Определяется решением по выводам'):'');
 }else control='<input type="'+(f.type==='date'?'date':f.type==='number'?'number':'text')+'" data-field="'+esc(path)+'" aria-label="'+esc(f.label)+'" value="'+esc(value??'')+'" '+(f.type==='number'?'min="0" step="any"':'')+'>';
 return h('label',{class:'field'+column},h('span',{class:'field-label'},label),control,f.hint?h('small',{class:'muted'},esc(f.hint)):'',error?h('span',{class:'field-error'},esc(error)):'');
}
function assessmentField(f,values,base,editing){
 if(!requiresKind(values)){
  if(f.key==='kind'){
   if(!editing)return '';
   const placeholder=values.qualification==='correct'?'Не требуется':'Сначала выберите квалификацию';
   return fieldNode({...f,disabled:true,required:false,placeholder},{},base,editing);
  }
  if(!editing&&f.key==='qualification')return fieldNode({...f,half:false},values,base,editing);
 }
 return fieldNode(f,values,base,editing);
}
function fields(section,values,base,editing){
 const renderField=section.key==='registryAssessments'?assessmentField:fieldNode;
 return h('div',{class:'form-grid legal-fields'},section.fields.map(f=>renderField(f,values,base,editing)));
}
function vgaFields(section,values,base,editing){
 const visible=section.fields.filter(f=>!f.hidden),nodes=[];
 for(let index=0;index<visible.length;index++){
  const field=visible[index],next=visible[index+1],node=fieldNode(field,values,base,editing,true);
  if(field.half&&next?.half){nodes.push(h('div',{class:'form-grid two field-pair'},node,fieldNode(next,values,base,editing,true)));index++;}
  else nodes.push(node);
 }
 return nodes.join('');
}
function progressFor(section,values,language){
 if(section.minRows){
  const filled=(values||[]).filter(row=>!M.registryRowErrors(row,language).length).length;
  return {total:Math.max(section.minRows,values?.length||0),filled,units:'оценок',doneLabel:'Все оценки заполнены'};
 }
 const fields=section.fields.filter(f=>f.required&&!f.hidden&&!f.readOnly);
 const rows=section.collection?(values||[]):[values||{}];
 return {total:fields.length*rows.length,filled:rows.reduce((n,r)=>n+fields.filter(f=>M.fieldComplete(f,r,language)).length,0)};
}
function panel(key,title,body,actions='',progress=null){
 const i=item(),v=viewVersion(i),id=(i?.id||'')+'|'+(v?.number||0),closed=collapsed.get(id)?.has(key);
 const vga=['approved-remarks','quality','experts','conclusion','violationsView','registryAssessments','documents','documentDecisions'].includes(key),editing=state.editing&&canEdit(i),view=vga&&key!=='approved-remarks'&&!editing;
 if(vga&&!editing)progress=null;
 const counter=progress?.total?h('span',{class:'section-progress '+(progress.filled===progress.total?'is-done':'')},'Заполнено '+progress.filled+'/'+progress.total+' обязательных '+(progress.units||'полей')):'';
 const check=vga&&progress?.total&&progress.filled>=progress.total?h('span',{class:'section-check',role:'img','aria-label':progress.doneLabel||'Обязательные поля заполнены'},'✓'):'';
 return h('section',{id:'form-'+key,class:'panel document-panel is-collapsible'+(vga?' vga-quality-panel':'')+(view?' is-view':'')+(key==='approved-remarks'?' remarks-check':'')+(closed?' is-collapsed':'')},h('div',{class:'panel-heading'},h('h3',{},btn('collapse',h('span',{},esc(title))+check,{class:'panel-toggle','data-panel':key,'aria-expanded':!closed,title:closed?'Развернуть раздел':'Свернуть раздел'})),counter||actions?h('div',{class:'panel-heading-actions'},counter,actions):''),h('div',{class:'document-inner panel-body'},body));
}
function collection(section,rows,editing){
 if(!rows.length)return h('p',{class:'muted'},editing&&section.minRows?'Добавьте хотя бы одну оценку по реестру.':'Записей пока нет');
 if(section.key==='registryAssessments')return rows.map((r,index)=>{
  const i=item(),v=viewVersion(i),key='assessment-'+(r.id||'index-'+index),closed=collapsed.get(i.id+'|'+v.number)?.has(key)||false,id='record-'+section.key+'-'+index,title='Оценка №'+(index+1);
  const result=M.assessmentLabel(i,r);
  const summary=M.hasRegistryDecisions(v)?h('span',{class:'assessment-result'+(result?'':' missing')},esc(result||'Решение не выбрано')):'';
  const toggle=btn('collapse-assessment',h('span',{class:'assessment-title'},esc(title),summary),{class:'assessment-toggle','data-key':key,'data-index':index,'aria-expanded':!closed,'aria-controls':id+'-body',title:closed?'Развернуть оценку':'Свернуть оценку'});
  const actions=editing?h('div',{class:'action-row'},btn('edit-row','Изменить',{'data-section':section.key,'data-index':index}),btn('remove-row','Удалить',{'data-section':section.key,'data-index':index})):'';
  return h('article',{class:'record-card registry-violation registry-assessment'+(closed?' is-collapsed':''),id,'aria-label':title},h('div',{class:'record-top'},toggle,actions),h('div',{id:id+'-body',class:'assessment-body',hidden:closed},fields(section,r,section.key+'.'+index,false)));
 }).join('');
 return rows.map((r,index)=>h('article',{class:'record-card',id:'record-'+section.key+'-'+index},h('div',{class:'record-top'},h('h4',{},String(index+1)+'. '+esc(r.question||r.document||section.title)),editing?h('div',{class:'action-row'},btn('edit-row','Изменить',{'data-section':section.key,'data-index':index}),btn('remove-row','Удалить',{'data-section':section.key,'data-index':index})):''),fields(section,r,section.key+'.'+index,false))).join('');
}
const sourceViolationKey=(i,v)=>i.id+'|'+v.number;
const sourceViolationRows=(i,v)=>v.registrySources?{rows:v.registrySources,demo:false}:violationSource(i,{example:violationExamples.has(sourceViolationKey(i,v))});
const sourceMoney=value=>{
 if(value==null||String(value).trim()==='')return '—';
 const number=Number(String(value).replace(/\s/g,'').replace(',','.'));
 return Number.isFinite(number)?new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(number)+' тыс. тенге':'—';
};
function violationsPanel(i,v){
 const source=sourceViolationRows(i,v),hasSource=Array.isArray(i.violations)&&i.violations.length>0;
 const note=h('p',{class:'muted source-data-note'},source.demo?'Учебный пример · демо. Эти записи показывают возможности блока и не являются нарушениями по данному объекту.':hasSource?'Исходные нарушения из данных дела · только для просмотра. Правовую оценку юрист заполняет в следующем блоке.':'Сведения о нарушениях пока не поступили. Интеграция с ВГА не подключена.');
 const example=!hasSource?btn('violation-example',source.demo?'Скрыть пример':'Показать пример · демо',{'aria-pressed':source.demo}):'';
 const list=source.rows.length?h('ol',{class:'popup-rows quality-violation-rows','aria-label':source.demo?'Демонстрационные нарушения':'Исходные нарушения'},source.rows.map((row,index)=>{
  const title=row.violationType||row.kind||'Нарушение',action={'data-index':index,'aria-label':'Открыть нарушение №'+(index+1)};
  return h('li',{},h('span',{class:'record-index'},index+1),btn('violation',h('strong',{},esc(title))+h('small',{},'Пункт отчёта '+esc(row.paragraph||'—')+' · '+sourceMoney(violationAmounts(row).amount)),{...action,class:'popup-row-title'}),h('span',{class:'document-state'},h('span',{class:'status '+remediationTone(row.remediation)},esc(row.remediation||'Статус не указан'))),btn('violation','Открыть',action));
 })):'';
 return note+(example?h('div',{class:'source-violation-tools'},example):'')+list;
}
function openViolation(i,index){
 const language=M.caseSuffix(i);
 const v=viewVersion(i),source=sourceViolationRows(i,v),row=source.rows[index];if(!row)return;
 const amounts=violationAmounts(row),pair=(label,value)=>h('div',{},h('dt',{},esc(label)),h('dd',{},esc(value==null||value===''?'—':value)));
 const qualified=[row.violationTypeCode,row.violationType||row.kind].filter(Boolean).join(' ');
 const context=h('div',{class:'violation-view-context'},h('span',{},'Вопрос аудита'),h('strong',{},esc(row.question||row.questionId||'Не указан')),h('dl',{},pair('Тип объекта риска',row.riskType),pair('Объект риска',row.riskObject),pair('Номер объекта риска',row.riskNumber)));
 const kind=h('div',{class:'violation-view-kind'},h('strong',{},esc(qualified||'Тип нарушения не указан')),h('dl',{},pair('Вид',row.kind),row.consequence?pair('Последствия',[row.consequenceCode,row.consequence].filter(Boolean).join(' · ')):'',row.principles?pair('Принципы',row.principles):''));
 const measures=[['Возмещено',row.recovered],['Восстановлено',row.restored],['Отражено по учёту',row.accounted],['Приведено в соответствие',row.conformed]].filter(([,value])=>value!=null&&String(value).trim()!==''&&Number(value)!==0);
 const sums=h('section',{class:'violation-view-sums','aria-label':'Суммы, тыс. тенге'},h('dl',{},pair('Сумма нарушения',sourceMoney(amounts.amount)),pair('− Устранено в ходе аудита',sourceMoney(amounts.resolved)),h('div',{class:amounts.remaining==null?'':amounts.remaining>0?'warn':'ok'},h('dt',{},'= Остаток неустранённых нарушений'),h('dd',{},sourceMoney(amounts.remaining)))),measures.length?h('div',{class:'violation-view-sums-measures'},h('span',{},'Устранено в ходе аудита, в том числе:'),h('dl',{},measures.map(([label,value])=>pair(label,sourceMoney(value))))):'',row.inefficientAmount!=null?h('p',{},'Неэффективно использованные средства: '+sourceMoney(row.inefficientAmount)):'');
 const description=h('section',{class:'violation-view-desc'},h('div',{class:'violation-view-title'},h('h4',{},'Описание нарушения'),h('span',{class:'case-language'},M.CASE_LANGUAGES[M.caseLanguage(i)])),h('div',{class:'violation-view-text',lang:language==='Kz'?'kk':'ru'},h('p',{},esc(row['description'+language]||'Описание не заполнено')),row['npa'+language]?h('p',{class:'violation-view-npa'},h('span',{},'Нарушенные положения НПА'),esc(row['npa'+language])):''));
 const files=Array.isArray(row.files)?row.files:[];
 const attachments=files.length?h('section',{},h('h4',{},'Подтверждающие файлы'),h('div',{class:'source-violation-files'},files.map((file,fileIndex)=>h('div',{},h('span',{},esc(file.name||file.title||'Документ '+(fileIndex+1))),typeof file.data==='string'&&file.data.startsWith('data:')?btn('violation-file','Скачать',{'data-index':index,'data-file':fileIndex}):h('small',{class:'muted'},'Файл не передан'))))):h('p',{class:'muted'},'Подтверждающие файлы не переданы.');
 const body=h('div',{class:'quality-violation-modal'},source.demo?h('p',{class:'source-violation-demo'},'Учебный пример · демо. Данные и файл не являются материалами данного дела.'):'',h('div',{class:'violation-view'},h('div',{class:'violation-view-head'},h('span',{},'Пункт отчёта ',h('strong',{},esc(row.paragraph||'—'))),h('span',{class:'violation-view-status '+remediationTone(row.remediation)},esc(row.remediation||'Статус не указан'))),context,kind,sums,description,attachments));
 open('Нарушение №'+(index+1),body,btn('close','Закрыть'));
}
function documentDecisionsPanel(i,v,values,editing){
 if(!v.sources.length)return h('p',{class:'muted'},'Документы на экспертизу пока не поступили.');
 const choice=M.documentDecisionField(v),withRemarks=v.formVersion===DOCUMENT_DECISION_VERSION;
 return v.sources.map((doc,index)=>{
  const documentLabel=M.documentTitle(i,doc)+(doc.number?' № '+doc.number:'');
  const field={...choice,key:String(index),ariaLabel:choice.label+' — '+documentLabel};
  const details=[doc.number,doc.date?fmt(doc.date):''].filter(Boolean).join(' · ');
  const returned=v.returnedDocument?.id===doc.id
   ? h('p',{class:'workflow-note'},h('strong',{},'Причина возврата'), ' · '+esc(v.returnedDocument.reason))
   : '';
  const remarks=withRemarks&&M.documentDecision(values,index,v)==='С замечаниями'
   ? h('div',{class:'form-grid legal-fields'},
    fieldNode(DOCUMENT_REMARK_FIELD,M.documentRemark(values,index),'documentRemarks.'+index,editing))
   : '';
  return h('article',{class:'record-card','aria-label':documentLabel},
   h('div',{class:'record-top'},
    h('div',{},h('h4',{},esc(M.documentTitle(i,doc))),h('small',{class:'muted'},esc(details))),
    link(sourceUrl(i,doc,doc.version),'Открыть документ',{class:'button neutral','aria-label':'Открыть '+documentLabel})
   ),
   returned,fieldNode(field,values.documentDecisions||[],'documentDecisions',editing,true),remarks
  );
 }).join('');
}
const reviewFilters={all:'Все',empty:'Не заполнены',partial:'В работе',done:'Заполнены'};
const reviewLabels={empty:'Не заполнена',partial:'В работе',done:'Заполнена'};
const answerFields=REGISTRY_FIELDS.filter(f=>f.key!=='description');
function registerView(i,v){
 const key=sourceViolationKey(i,v)+'|'+state.actor;
 if(state.register?.key!==key)state.register={key,filter:'all',query:'',open:-1};
 return state.register;
}
function reviewStats(i,rows){
 const language=M.caseLanguage(i),counts={all:rows.length,empty:0,partial:0,done:0};
 const statuses=rows.map(row=>{
  const status=!M.registryRowErrors(row,language).length?'done':
   answerFields.some(f=>M.fieldComplete(f,row,language))?'partial':'empty';
  counts[status]++;
  return status;
 });
 return {counts,statuses};
}
function reviewBadge(status){
 return h('span',{class:'review-badge '+status},reviewLabels[status]);
}
function registerDetails(i,source,row,index,editing){
 const suffix=M.caseSuffix(i),language=M.caseLanguage(i),ref=reportReference(source,language);
 const files=(source.files||[]).map((file,n)=>typeof file.data==='string'&&file.data.startsWith('data:')?
  btn('violation-file',esc(file.name||'Скачать документ'),{'data-index':index,'data-file':n}):esc(file.name||'Файл не передан'));
 const info=h('div',{class:'review-source'},
  h('div',{class:'review-line'},h('strong',{},'Сведения из ВГА'+(source.demo?' · демо':'')),btn('violation','Подробнее',{'data-index':index})),
  h('p',{lang:language==='kz'?'kk':'ru'},esc(source['description'+suffix]||'Описание на языке дела не передано')),
  ref?h('p',{},esc(ref)):'',
  h('dl',{},h('dt',{},'Сумма нарушения'),h('dd',{},sourceMoney(source.amount)),
   h('dt',{},'Нарушенные нормы НПА'),h('dd',{},esc(source['npa'+suffix]||'Не переданы')),
   h('dt',{},'Подтверждающие документы'),h('dd',{},files.length?files:'Не переданы')));
 return h('div',{class:'review-details'},info,h('h4',{},'Правовая оценка юриста'),
  fields({key:'registryAssessments',fields:answerFields},row,'registryAssessments.'+index,editing),
  editing?h('div',{class:'action-row end'},btn('review-save','Сохранить'),btn('review-next','Сохранить и перейти к следующему',{},true)):'');
}
function registerList(i,v,rows,statuses,editing){
 const view=registerView(i,v),query=view.query.trim().toLowerCase().replace(/^№\s*/,'');
 const list=[];
 rows.forEach((row,index)=>{
  const source=v.registrySources[index],status=statuses[index],expanded=view.open===index;
  const text=source['description'+M.caseSuffix(i)]||'Описание на языке дела не передано';
  if(!expanded&&view.filter!=='all'&&view.filter!==status)return;
  if(query&&(/^\d+$/.test(query)?String(index+1)!==query&&String(source.paragraph)!==query:!text.toLowerCase().includes(query)))return;
  const summary=h('span',{class:'review-number'},'№ '+(index+1))+h('span',{class:'review-text'},esc(text))+
   h('span',{class:'review-result'},esc(M.assessmentLabel(i,row)))+reviewBadge(status);
  list.push(h('article',{class:'review-item',id:'review-item-'+index},
   btn('review-open',summary,{class:'review-toggle','data-index':index,'aria-expanded':expanded}),
   expanded?registerDetails(i,source,row,index,editing):''));
 });
 return list.length?list.join(''):h('p',{class:'muted'},'По заданным условиям пунктов нет.');
}
function registerPanel(i,v,rows,editing){
 const view=registerView(i,v),{counts,statuses}=reviewStats(i,rows);
 const filters=Object.entries(reviewFilters).map(([key,label])=>btn('review-filter',label+' '+h('span',{},counts[key]),
  {class:'review-filter','data-filter':key,'aria-pressed':view.filter===key}));
 return h('div',{class:'review-register'},
  h('div',{class:'review-line'},h('div',{class:'review-filters'},filters),
   '<input type="search" id="review-search" aria-label="Поиск по номеру или описанию нарушения" placeholder="Номер или текст нарушения" value="'+esc(view.query)+'">'),
  h('div',{class:'review-line'},h('strong',{class:'review-count','aria-live':'polite'},'Проверено '+counts.done+' из '+counts.all),
   editing||canEdit(i)?btn('review-continue','К первому незаполненному',{disabled:counts.done===counts.all}):''),
  h('div',{class:'review-list'},registerList(i,v,rows,statuses,editing)));
}
function refreshRegister(i,index=-1){
 const version=viewVersion(i),editing=state.editing&&canEdit(i),rows=(editing?state.draft:version.values).registryAssessments;
 document.querySelector('.review-register').outerHTML=registerPanel(i,version,rows,editing);
 const toggle=document.querySelector('#review-item-'+index+' .review-toggle');
 if(toggle){
  toggle.focus({preventScroll:true});
  toggle.scrollIntoView({block:'start'});
 }
}
function updateReviewInput(i,el){
 const [,index,key]=el.dataset.field.split('.'),rows=state.draft.registryAssessments,row=rows[index];
 const card=el.closest('.review-item');
 if(key==='qualification'&&!requiresKind(row))delete row.kind;
 if(state.errors.length){
  const box=document.querySelector('.error-box');
  if(box){
   state.errors=M.errorsFor(i,state.draft);
   box.outerHTML=errorSummary(viewVersion(i));
  }else{
   const prefix='registryAssessments.'+index+'.';
   if(state.errors.some(e=>e.path.startsWith(prefix)))state.errors=M.errorsFor(i,state.draft).filter(e=>e.path.startsWith(prefix));
  }
 }
 const {counts,statuses}=reviewStats(i,rows);
 document.querySelectorAll('.review-filter').forEach(b=>b.querySelector('span').textContent=counts[b.dataset.filter]);
 document.querySelector('.review-count').textContent='Проверено '+counts.done+' из '+counts.all;
 document.querySelector('[data-action="review-continue"]').disabled=counts.done===counts.all;
 card.querySelector('.review-badge').outerHTML=reviewBadge(statuses[index]);
 card.querySelector('.review-result').textContent=M.assessmentLabel(i,row);
 if(el.tagName==='SELECT'){
  const base='registryAssessments.'+index;
  for(const f of answerFields.filter(f=>f.type==='select')){
   const input=card.querySelector('[data-field="'+base+'.'+f.key+'"]');
   if((f.key==='kind'&&key==='qualification')||input.hasAttribute('aria-invalid')||state.errors.some(e=>e.path===base+'.'+f.key)){
    input.closest('label').outerHTML=assessmentField(f,row,base,true);
    if(input===el)card.querySelector('[data-field="'+base+'.'+key+'"]').focus({preventScroll:true});
   }
  }
 }
}
function reviewAction(i,name,button){
 const v=viewVersion(i),view=registerView(i,v);
 if(name==='review-filter'){
  view.filter=button.dataset.filter;view.open=-1;
  refreshRegister(i);
  document.querySelector('.review-filter[aria-pressed="true"]').focus({preventScroll:true});
  return;
 }
 if(name==='review-save'||name==='review-next'){
  if(!state.editing||!canEdit(i)||view.open<0||!saveDraft(true))return;
  i=item();
  const row=state.draft.registryAssessments[view.open];
  if(M.registryRowErrors(row,M.caseLanguage(i)).length){
   if(!document.querySelector('.error-box'))state.errors=M.errorsFor(i,state.draft).filter(e=>e.path.startsWith('registryAssessments.'+view.open+'.'));
   refreshRegister(i,view.open);
   document.querySelector('.review-item [aria-invalid="true"]')?.focus();
   notify('Черновик сохранён. Заполните обязательные поля оценки.');
   return;
  }
  if(name==='review-save'){
   const index=view.open;
   view.open=-1;refreshRegister(i,index);notify('Оценка сохранена');return;
  }
 }
 const rows=(state.editing?state.draft:v.values).registryAssessments;
 if(name==='review-open'){
  const index=Number(button.dataset.index);
  view.open=view.open===index?-1:index;
 }else{
  const {statuses}=reviewStats(i,rows);
  const first=statuses.findIndex(s=>s!=='done');
  const next=name==='review-next'?statuses.findIndex((s,n)=>n>view.open&&s!=='done'):-1;
  Object.assign(view,{filter:'all',query:'',open:next<0?first:next});
  if(view.open<0)notify('Все оценки заполнены');
 }
 if(view.open>=0&&!state.editing&&canEdit(i))beginEdit(i);
 refreshRegister(i,view.open<0&&name==='review-open'?Number(button.dataset.index):view.open);
 if(view.open<0&&name==='review-next')document.querySelector('.review-count').scrollIntoView({block:'center'});
}
function errorSummary(v){
 if(!state.errors.length)return '';
 const messages=state.errors.filter(e=>!v.registrySources||!e.path.startsWith('registryAssessments.')).map(e=>e.message);
 if(messages.length!==state.errors.length)messages.push('Заполните обязательные поля всех оценок по реестру.');
 return h('div',{class:'error-box',role:'alert',tabindex:-1},h('strong',{},'Проверьте заполнение'),h('ul',{},messages.map(message=>h('li',{},esc(message)))));
}
function formPanel(i,v){
 const values=state.editing?state.draft:v.values,schema=M.schemaFor(i.level,v),editing=state.editing&&canEdit(i),decision=M.isFinalDecision(i,v);
 const html=schema.sections.filter(s=>!s.embedded&&(s.view||s.fields.some(f=>!f.hidden))).map(s=>{
  let body='',actions='',progress=s.view?null:progressFor(s,values[s.key],M.caseLanguage(i));
  if(s.view==='finalDecisionInfo')body=h('div',{class:'qc-facts'},fact('Объект аудита',M.auditDetails(i,v).name),fact('БИН',i.bin),fact('Номер аудиторского мероприятия',i.event),fact('Дата экспертизы',fmt(values.quality.date)),fact('Уровень экспертизы','Юридическая экспертиза 3'),fact('Ответственный юрист',v.owner||i.assigned));
  else if(s.view==='finalDecisionDocuments')body=table(['Документ','Номер','Дата',''],v.sources.map(d=>[esc(M.documentTitle(i,d)),esc(d.number),fmt(d.date),link(sourceUrl(i,d,d.version),'Открыть',{class:'button neutral'})]));
  else if(s.view==='finalDocumentDecisions'){
   body=documentDecisionsPanel(i,v,values,editing);
   progress={total:v.sources.length,filled:Math.max(0,v.sources.length-M.errorsFor(i,values).length)};
  }
  else if(s.view==='qualityExpert')body=h('div',{class:'object-details section-view person-card'},h('strong',{},esc(v.owner||i.assigned)),h('span',{},'Юрист'),h('span',{},'Правовое подразделение · демонстрация'));
  else if(s.view==='violations')body=violationsPanel(i,v);
  else if(s.key==='registryAssessments'&&v.registrySources){
   body=registerPanel(i,v,values.registryAssessments,editing);
   progress=null;
  }
  else if(s.collection){body=collection(s,values[s.key]||[],editing);if(editing)actions=btn('add-row',iconPlus+esc(s.addLabel||'Добавить'),{'data-section':s.key});}
  else body=['quality','conclusion'].includes(s.key)?vgaFields(s,values[s.key]||{},s.key,editing):fields(s,values[s.key]||{},s.key,editing);
  if(s.key==='requirementRemarks'&&(values.requirementRemarks.present||values.remarks.length)){
   const remarks=schema.sections.find(x=>x.key==='remarks');
   body+=h('div',{class:'embedded-collection'},h('div',{class:'embedded-collection-head'},h('h4',{},'Замечания к документам (при наличии)'),editing?btn('add-row',iconPlus+'Добавить',{'data-section':'remarks'}):''),collection(remarks,values.remarks,editing));
  }
  if(s.key==='registryAssessments'&&v.formVersion===2&&M.assessmentSummary(i,v)){
   body=h('p',{class:'muted source-data-note'},'В этой редакции принято одно решение по всему реестру — '+esc(M.assessmentSummary(i,v))+'.')+body;
  }
  if(s.key==='context'&&(v.formVersion===2||M.hasRegistryDecisions(v)))body+=h('p',{class:'muted source-data-note'},i.origin==='manual-demo'?'Сведения подставлены из ручного демонстрационного задания. Интеграция с ВГА пока не подключена.':'Сведения подставлены из демонстрационного комплекта ВГА. Интеграция пока не подключена.');
  if(decision&&s.key==='quality')body+=h('p',{class:'muted source-data-note'},'Сведения подставлены из демонстрационного задания. Интеграция с ВГА пока не подключена.');
  if(decision&&['conclusion','documentDecisions'].includes(s.key)){
   const remarks=M.hasDocumentDecisions(v)
    ? M.hasDocumentRemarks(v,values)
    : values.conclusion.decision&&values.conclusion.decision!=='Без замечаний';
   if(editing&&remarks&&v.formVersion!==DOCUMENT_DECISION_VERSION)body+=h('p',{class:'muted'},'При необходимости добавьте готовый файл с замечаниями в блоке «Приложения».');
   if(currentView(i)&&M.hasRemarks(i))body+=h('p',{class:'workflow-note neutral',role:'status'},M.receivedCorrections(i)?'Исправления аудитора получены · '+fullDate(M.receivedCorrections(i).time):'Ожидаются исправления документов аудитора. Повторная юридическая экспертиза не проводится.');
  }
  return (s.heading?h('h2',{class:'document-heading'},esc(s.heading)):'')+panel(s.key,s.title,body,actions,progress);
 }).join('');
 return (M.hasRemarks(i)&&currentView(i)&&!decision?remarksPanel(i,v):'')+html+panel('attachments',decision?'Приложения':'Вложения',h('div',{class:'attachments'},v.attachments.map((f,index)=>h('div',{class:'attachment'},h('span',{},esc(f.name)),btn('download-attachment','Скачать',{'data-index':index}),editing?btn('remove-attachment','Удалить',{'data-index':index}):'')),editing?h('label',{class:'file-attach'},'Прикрепить файл<input type="file" id="legal-attachment" accept=".pdf,.docx,.xlsx,.txt,.png,.jpg,.jpeg" hidden multiple>'):'',h('small',{class:'muted'},'PDF, DOCX, XLSX, TXT, PNG, JPG · до 1 МБ на файл')))+(editing?h('div',{class:'action-row end'},btn('save','Сохранить',{},true)):'')+panel('history','История документа',historyHtml(v.history.length?v.history:i.history));
}
function historyHtml(events){return h('ol',{class:'history-timeline'},events.map(e=>h('li',{class:/возвращ|отклон/i.test(e.action)?'returned':'sent'},h('div',{class:'history-timeline-head'},h('strong',{},esc(e.action)),h('time',{},fullDate(e.time))),h('span',{class:'history-timeline-actor'},esc(e.author)),e.detail?h('p',{class:'history-timeline-comment'},esc(e.detail)):'')));}
function remarksPanel(i,v){
 const received=M.receivedCorrections(i),receipt=received?h('p',{class:'workflow-note neutral',role:'status'},'Исправления аудитора получены · '+fullDate(received.time)):'';
 const documents=h('div',{class:'remarks-check-docs'},h('span',{},'Документы этапа'),h('ul',{},i.documents.map(d=>{
  const old=v.sources.find(x=>x.id===d.id);
  return h('li',{class:old?.version!==d.version?'is-changed':''},h('span',{class:'remarks-check-doc'},esc(M.documentTitle(i,d)),h('small',{},old?.version===d.version?' · версия '+d.version+', без изменений':' · доработан: версия '+old?.version+' → '+d.version)));
 })));
 const suffix=M.caseSuffix(i);
 const rows=M.hasRegistryDecisions(v)
  ? v.values.registryAssessments.flatMap((row,index)=>M.assessmentHasRemarks(row)?[{
     number:index+1,title:'Оценка №'+(index+1)+' · '+M.assessmentLabel(i,row),
     text:row['description'+suffix],note:row['note'+suffix]
    }]:[])
  : (v.values.remarks||[]).filter(row=>row['remark'+suffix]).map((row,index)=>({number:index+1,title:row.document,text:row['remark'+suffix]}));
 const remarks=rows.length?h('ol',{class:'remarks-check-list'},rows.map(row=>
  h('li',{},h('span',{class:'remarks-check-index'},row.number),h('div',{class:'remarks-check-body'},
   h('strong',{},esc(row.title)),h('p',{},esc(row.text)),row.note?h('p',{},esc(row.note)):''
  )))):'';
 const lead=received?'Ожидание исправлений по этому этапу завершено. Утверждённое заключение и его замечания сохранены; повторная юридическая экспертиза не проводится.':'Заключение утверждено с замечаниями. Повторная юридическая экспертиза не проводится: аудитор устраняет замечания в документах этапа новыми редакциями и продолжает процесс — ответственность за устранение на аудиторе.';
 return panel('approved-remarks','Замечания юридической экспертизы',receipt+h('p',{class:'remarks-check-lead'},lead)+documents+remarks);
}
function sourceDocument(i,id){
 return i.documents.find(d=>d.id===id)||i.vga.revisions.flatMap(v=>v.sources).findLast(d=>d.id===id);
}
function sourceTable(i,v){
 return h('section',{class:'qc-controlled'},h('header',{class:'qc-controlled-head'},h('div',{},h('h3',{},'Документы на контроле'),h('p',{},(i.level===2?'Основной':'Заключительный')+' этап: документы, которые входят в комплект юридической экспертизы этапа.')),h('span',{class:'qc-controlled-count'},'Документов: ',h('strong',{},v.sources.length))),table(['Документ','Версия на экспертизе','Текущая версия','Статус',''],v.sources.map(d=>{const latest=i.documents.find(x=>x.id===d.id);return [h('strong',{},esc(M.documentTitle(i,d)))+h('small',{},esc(d.number)),'v'+d.version+(latest&&latest.version!==d.version?h('span',{class:'qc-changed'},'есть новая версия'):''),latest?'v'+latest.version:'—',badge(latest?'Активный':'В прежней редакции'),link(sourceUrl(i,d,d.version),'Открыть версию на экспертизе',{class:'button neutral'})];}),'qc-controlled-table'));
}
function workflowButtons(i,v){
 if(!currentView(i))return '';
 const own=i.assigned===state.actor&&v.owner===state.actor,head=M.headOf(i)===state.actor,finalStage=i.level===3;
 const submit=finalStage?'Направить на согласование':'Направить руководителю';
 if(state.editing)return h('span',{class:'autosave-state',role:'status'},'Черновик сохраняется автоматически')+
  btn('clear','Очистить все')+btn('save','Сохранить',{},!finalStage)+(finalStage?btn('submit',submit,{},true):'');
 let out='';
 if(own&&M.DRAFTS.includes(v.status))out+=btn('edit','Редактировать')+(finalStage?btn('submit',submit,{},true):btn('sign','Подписать · демо',{},true));
 if(own&&v.status==='Подписан')out+=btn('submit',submit,{},true)+btn('revise','Новая редакция');
 if(own&&v.status==='Отклонен')out+=btn('revise','Новая редакция',{},true);
 if(M.isInReview(v)){
  if(head)out+=btn('approve',finalStage?'Согласовать · демо':'Утвердить · демо',{},true)+btn('return','Вернуть на доработку')+(finalStage?'':btn('reject','Отклонить заключение'));
  if(own)out+=btn('recall','Отозвать');
 }
 if(own&&v.status==='Активный'&&!M.hasRemarks(i)&&M.sourceChanged(i))out+=btn('renew','Повторная экспертиза',{},true);
 if(M.vgaAgreementResult(i,v))out+=btn('vga-result','Скачать результаты для ВГА · демо');
 if(v.status==='Активный')out+=btn('source-correction','Получить исправления аудитора · демо');
 return out;
}
const shortPersonName=name=>{const [last,...rest]=String(name||'—').trim().split(/\s+/);return rest.length?last+' '+rest.map(part=>part[0]+'.').join(' '):last;};
const personInitials=name=>String(name||'').trim().split(/\s+/).slice(0,2).map(part=>part[0]||'').join('').toUpperCase();
const summaryRow=(label,value,fullValue)=>h('div',{},h('dt',{},esc(label)),h('dd',fullValue?{title:fullValue}:{},esc(value||'—')));
function sidePanel(title,body){return h('section',{class:'panel','aria-label':title},h('div',{class:'panel-heading'},h('h3',{},esc(title))),body);}
function documentParticipants(i,v){
 const head=v.headMark?.by||v.route?.head||v.head||M.headOf(i),routeStatus=v.route?.status,finalStage=i.level===3;
 let headState='Не направлено',headTone='',comment='';
 if(v.headMark){headState=finalStage?'Согласовано · демо':'Утверждено · демо';headTone='approved';}
 else if(finalStage&&v.status==='На доработке'){
  headState='Возвращено на доработку';headTone='returned';
  comment=v.history.find(e=>e.action==='Создана редакция на доработку')?.detail||'';
 }
 else if(routeStatus==='Возвращен на доработку'||v.status==='Возвращен на доработку'){headState='На доработку';headTone='returned';}
 else if(routeStatus==='Отклонен'||v.status==='Отклонен'){headState='Отклонено';headTone='rejected';}
 else if(['Заменён','Отозвано'].includes(routeStatus)){headState=routeStatus;headTone='cancelled';}
 else if(M.isInReview(v)){headState=finalStage?'На согласовании':'На рассмотрении';headTone='pending';}
 if(!comment&&['returned','rejected'].includes(headTone))comment=v.history.find(e=>e.action===v.status)?.detail||'';
 const step=(name,role,state,tone,mark,detail='')=>h('li',{class:'review-step '+tone,title:mark?fullDate(mark.at):role},h('span',{class:'review-step-avatar','aria-hidden':true},esc(personInitials(name)||'—')),h('span',{class:'review-step-person'},h('strong',{},esc(name||'Не назначен')),h('span',{},esc(role)),mark?h('span',{class:'review-step-date'},esc(fullDate(mark.at))):'',detail?h('q',{},esc(detail)):''),h('span',{class:'review-step-state'},esc(state)));
 const sent=finalStage&&v.route?.sentAt;
 const expert=finalStage
  ? step(v.owner||i.assigned,'Юрист',sent?'Направлено на согласование':'Подготовка',sent?'approved':'pending',sent?{at:sent}:null)
  : step(v.owner||i.assigned,'Юрист',v.expertMark?'Подписано · демо':v.status==='Активный'?'Нет ЭЦП':'Подготовка',v.expertMark?'signed':M.DRAFTS.includes(v.status)?'pending':'',v.expertMark);
 const steps=h('ol',{class:'review-route','aria-label':'Участники маршрута'},expert,step(head,'Руководитель юридической экспертизы',headState,headTone,v.headMark,comment));
 const sources=h('ul',{class:'related-documents','aria-label':'Связанные документы'},v.sources.map(d=>h('li',{},h('a',{href:sourceUrl(i,d,d.version)},h('span',{class:'related-document-name'},esc(M.documentTitle(i,d))),h('span',{class:'related-document-meta'},esc(d.number||'Номер не присвоен')+' · версия №'+d.version)))));
 return h('div',{class:'document-participants side-participants'},steps,v.legacy&&!v.expertMark?h('p',{class:'muted participant-note'},'Ранее сохранённые данные. Реальная ЭЦП отсутствует.'):'',sources);
}
function summary(i,v){
 const author=v.owner||i.assigned,sameResponsible=!i.assigned||i.assigned===author;
 const registration=v.registrationNumber||'Номер не присвоен';
 const dates=M.auditDateSummary(i,v),audit=M.auditMetadata(i),details=M.auditDetails(i,v);
 const tag=(title,value,demo)=>h('li',{title,'aria-label':title+': '+value+(demo?' · демо':'')},esc(value)+(demo?' · демо':''));
 const meta=h('section',{class:'evga-document-details document-info-side doc-summary','aria-label':'Сведения о документе'},h('h3',{class:'doc-summary-title'},'Сведения о документе'),h('div',{class:'doc-summary-block'},h('strong',{class:'doc-summary-number'},esc(registration)),v.headMark?h('span',{class:'doc-summary-muted'},(v.registrationNumber?'Зарегистрирован ':i.level===3?'Согласовано ':'Утверждён ')+fmt(v.headMark.at)):'',h('span',{class:'doc-summary-muted'},'Создан '+fullDate(v.createdAt))),h('dl',{class:'doc-summary-rows'},summaryRow(sameResponsible?'Автор и ответственный':'Автор',shortPersonName(author),author),!sameResponsible?summaryRow('Ответственный',shortPersonName(i.assigned),i.assigned):''),h('div',{class:'doc-summary-block doc-summary-audit'},h('span',{class:'doc-summary-caption'},'Дело '+esc(i.event)),h('strong',{class:'doc-summary-object'},esc(details.name||'—')),h('span',{class:'doc-summary-muted'},'БИН '+esc(i.bin)),h('dl',{class:'doc-summary-rows doc-summary-dates'},summaryRow('Язык дела',M.CASE_LANGUAGES[M.caseLanguage(i)]),summaryRow('Цель (предмет) аудита',details.purpose||'—'),summaryRow('Период аудита',dates.period+(dates.periodDemo?' · демо':'')),summaryRow('Сроки аудита',dates.term+(dates.termDemo?' · демо':''))),h('ul',{class:'doc-summary-tags','aria-label':'Признаки аудита'},tag('Тип аудита',audit.auditType,audit.auditTypeDemo),tag('Тип проверки',audit.checkType,audit.checkTypeDemo),tag('Формат аудита',audit.format,audit.formatDemo),h('li',{title:'Признак ДСП'},'ДСП: нет'))));
 const nav=M.schemaFor(i.level,v).sections.filter(s=>!s.embedded&&(s.view||s.fields.some(f=>!f.hidden))).map(s=>btn('scroll','• '+esc(s.title),{class:'anchor-link','data-section':s.key}));
 nav.push(btn('scroll',M.isFinalDecision(i,v)?'• Приложения':'• Вложения',{class:'anchor-link','data-section':'attachments'}));
 const versions=[...i.vga.revisions].reverse().map(r=>btn('version',h('strong',{},'Версия №'+r.number)+h('span',{},esc(M.documentStatus(i,r)))+h('time',{},fullDate(r.createdAt)),{class:v.number===r.number?'selected':'','data-version':r.number,disabled:state.editing}));
 return meta+sidePanel('Разделы',h('nav',{'aria-label':'Разделы документа'},nav))+sidePanel('Версии документа',h('nav',{class:'document-versions','aria-label':'Версии документа'},versions))+sidePanel('Участники и связанные документы',documentParticipants(i,v));
}
function printView(i,v){
 const model=printModel(i,v);
 return h('section',{class:'evga-server-print'},h('div',{class:'evga-server-print-bar'},h('span',{class:'case-language'},'Язык дела · '+M.CASE_LANGUAGES[model.language]),h('p',{class:'evga-server-print-note'},v.status==='Активный'?'Сохранённая редакция · демонстрация без реальной ЭЦП':'Проект: сформирован по текущим данным с отметкой «Проект»'),btn('pdf','Скачать PDF'),btn('word','Скачать Word · '+model.language.toUpperCase()),btn('print','Печать')),h('section',{class:'word-viewer','aria-label':'Просмотр печатной формы'},h('iframe',{id:'word-document-frame',title:model.title,class:'word-document-frame',sandbox:'allow-same-origin allow-modals',srcdoc:conclusionPreviewHtml(model,state.zoom)})));
}
function detail(i){
 const v=viewVersion(i);if(!v){go(objectUrl(object(i.id)));return;}
 const r=route(),view=r.tab;
 const tabs=h('nav',{class:'tabs document-view-tabs','aria-label':M.isFinalDecision(i,v)?'Представление решения':'Представление заключения'},btn('view',M.isFinalDecision(i,v)?'Форма решения':'Форма заключения',{'data-view':'form',class:view==='form'?'active':'','aria-current':view==='form'?'page':null}),btn('view','Документы на контроле',{'data-view':'sources',class:view==='sources'?'active':'','aria-current':view==='sources'?'page':null}));
 const selector=h('select',{'aria-label':'Версия документа',id:'document-version',disabled:state.editing},i.vga.revisions.map(x=>h('option',{value:x.number,selected:v.number===x.number},'Версия №'+x.number+' · '+M.documentStatus(i,x))));
 const toolbar=h('div',{class:'page-toolbar evga-document-toolbar'},tabs,h('div',{class:'document-view-actions'},btn('view',view==='print'?'Электронная форма':'Печатная форма',{'data-view':view==='print'?'form':'print'}),btn('print','Печать'),badge(M.documentStatus(i,v),Boolean(v.headMark||i.level===2&&v.expertMark))),h('div',{class:'action-row'},workflowButtons(i,v)),h('div',{class:'document-version-actions'},selector));
 const error=errorSummary(v);
 const body=view==='print'?printView(i,v):view==='sources'?sourceTable(i,v):h('div',{class:'document-layout'},h('div',{class:'document-main'},error,M.sourceChanged(i)&&!M.hasRemarks(i)?h('p',{class:'workflow-note',role:'status'},i.level===3?'Комплект изменился. Для согласования нужна редакция решения с актуальными версиями документов.':'Комплект изменился: в заключении сохранены прежние версии. Для подписания нужна актуальная редакция.'):'',formPanel(i,v)),h('aside',{class:'document-sidebar','aria-label':'Сведения, навигация и участники документа',tabindex:0},summary(i,v)));
 main.innerHTML=h('div',{class:'legal-vga quality-document-workspace'},h('div',{class:'action-row quality-document-links'},btn('object','← К объекту юридической экспертизы'),btn('progress','Ход исполнения')),toolbar,h('div',{class:'document-title'},h('h2',{},M.isFinalDecision(i,v)?'Решение юридической экспертизы':'Юридическое заключение'),h('p',{},'Юридическая экспертиза '+i.level+' · '+(i.level===2?'Основной этап':'Заключительный этап')+' · '+esc(M.caseNumber(i.id))+' · '+M.caseLanguage(i).toUpperCase())),body);
}
function renderSource(i){
 const r=route(),current=sourceDocument(i,r.doc);
 const version=current?.version===r.sourceVersion?current:current?.history?.find(v=>v.version===r.sourceVersion)||i.vga.revisions.flatMap(v=>v.sources).find(d=>d.id===r.doc&&d.version===r.sourceVersion);
 if(!version){unavailable();return;}
 const versions=[...(current.history||[]),current].sort((a,b)=>b.version-a.version);
 main.innerHTML=h('div',{class:'legal-vga quality-document-workspace'},h('div',{class:'page-toolbar'},btn('object','← К объекту юридической экспертизы'),M.latest(i)?link(reviewUrl(i),M.isFinalDecision(i)?'К решению':'К заключению',{class:'button neutral'}):''),h('section',{class:'panel'},h('div',{class:'document-title'},h('h2',{},esc(M.documentTitle(i,version))),badge('Версия №'+version.version)),h('p',{class:'workflow-note neutral'},i.origin==='manual-demo'?'Демонстрационный документ ручного задания. Файлы из ВГА пока не поступают.':'Документ из переданного комплекта ВГА. В макете показан демонстрационный фрагмент.'),h('div',{class:'object-details'},fact('Номер',version.number),fact('Объект аудита',M.auditDetails(i).name),fact('Дата',fmt(version.date))),h('div',{class:'action-row'},h('select',{id:'source-version','aria-label':'Версия исходного документа'},versions.map(v=>h('option',{value:v.version,selected:v.version===r.sourceVersion},'Версия №'+v.version+' · '+fmt(v.date)))),btn('source-download','Скачать фрагмент TXT')),h('article',{class:'source-document'},h('h3',{},esc(M.documentTitle(i,version))),h('p',{},esc(version.content||'Демонстрационный документ. Содержание будет загружаться из модуля ВГА после подключения интеграции.')),h('p',{},'Связано с аудиторским мероприятием № '+esc(i.event)))));
}
function executionStage(i){
 const v=M.latest(i),signal=M.step(i,i.level,state.actor),declined=Boolean(i.vga.declined);
 const finalStage=i.level===3,inReview=M.isInReview(v);
 const repeat=Boolean(v&&(v.status==='Отклонен'||M.sourceChanged(i)&&!M.hasRemarks(i)));
 const approved=v?.status==='Активный'&&!repeat,signed=!finalStage&&Boolean(v?.expertMark||approved)&&!repeat;
 const sent=(inReview||approved)&&!repeat,prepared=finalStage?sent||signal.step==='Направить на согласование':signed;
 const href=v?reviewUrl(i):objectUrl(object(i.id)),title=i.level===2?'Основной этап':'Заключительный этап';
 const documentDecisions=M.hasDocumentDecisions(v);
 const result=approved
  ? finalStage?'Решение согласовано':M.assessmentSummary(i,v)||'Заключение утверждено'
  : '';
 const steps=[
  {title:'Комплект поступил',done:true,detail:'Просмотреть документы, переданные на экспертизу',doneNote:'Получен '+fmt(i.received)+' · '+i.documents.length+' док.',href:v?href.replace(/\/form$/,'/sources'):href},
  {title:'Назначение юриста',done:Boolean(i.assigned),detail:'Назначить ответственного юриста на этап',doneNote:i.assigned,actor:M.headOf(i),href:objectUrl(object(i.id))},
  {title:finalStage?'Выбор решения':'Подготовка заключения',done:prepared,detail:finalStage?repeat?'Создать новую редакцию решения':v?.status==='На доработке'?'Доработать решение с учётом замечаний руководителя':documentDecisions?'Выбрать решение по каждому документу':'Выбрать решение по результатам экспертизы':repeat?'Создать новую редакцию заключения':v?'Заполнить правовую оценку и выбрать решение по каждому нарушению':'Создать проект юридического заключения',doneNote:v?'Подготовлена версия №'+v.number:'',actor:i.assigned,href},
  finalStage
   ? {title:'Направление на согласование',done:sent,detail:'Направить решения по документам руководителю',doneNote:v?.route?.sentAt?'Направлено '+fullDate(v.route.sentAt):'',actor:i.assigned,href}
   : {title:'Подпись юриста · демо',done:signed,detail:'Подписать заполненное заключение в демонстрационном режиме',doneNote:v?.expertMark?fullDate(v.expertMark.at)+' · демо':'',actor:i.assigned,href},
  {title:finalStage?'Согласование руководителем':'Рассмотрение руководителем',done:approved,detail:finalStage?'Согласовать решение или вернуть его юристу на доработку':v?.status==='Подписан'?'Направить подписанное заключение руководителю':'Рассмотреть заключение и принять решение',doneNote:v?.headMark?(finalStage?'Согласовано ':'Утверждено ')+fullDate(v.headMark.at)+' · демо':'',actor:!finalStage&&v?.status==='Подписан'?i.assigned:M.headOf(i),href},
  {title:'Результат',done:approved,detail:'Просмотреть результат юридической экспертизы',doneNote:result,href}
 ];
 let current=-1;
 if(!declined&&!approved){
  current=i.assigned?2:1;
  if(sent||!finalStage&&v?.status==='Подписан'&&!repeat)current=4;
  else if(finalStage&&prepared)current=3;
 }
 return {item:i,title,signal,steps,current,declined,href};
}
function progressPage(o){
 const stages=[2,3].filter(n=>o.stages[n]).map(n=>executionStage(o.stages[n])),next=stages.find(s=>s.signal.tone!=='done');
 const nextDetail=next&&(next.steps[next.current]?.detail||next.signal.detail||next.signal.step);
 const nextCard=h('section',{class:'qc-object execution-next','aria-label':'Текущий шаг'},h('div',{class:'qc-object-head'},h('div',{},h('span',{class:'execution-eyebrow'},'Ход исполнения · '+esc(o.event)),h('h2',{},esc(next?next.signal.step:'Рассмотрение завершено'))),h('span',{class:'document-state'},h('span',{class:'status '+(next?'pending':'active')},next?next.signal.tone==='waiting'?'Ожидаем аудитора':'Следующий шаг':'Завершено')),next?link(next.href,next.signal.tone==='waiting'?(M.isFinalDecision(next.item)?'Открыть решение':'Открыть заключение'):'Перейти к действию',{class:'button primary'}):''),h('div',{class:'qc-facts'},next?fact('Что сделать',nextDetail)+fact('Исполнитель',next.signal.responsible)+fact('Этап',next.title+' · Юридическая экспертиза '+next.item.level):fact('Итог',stages.some(s=>s.declined)?'Рассмотрение поступивших заданий завершено. Результаты и причины отклонения сохранены в карточке объекта.':'Юридическая экспертиза по поступившим заданиям завершена.',true)));
 const cards=stages.map(s=>h('section',{class:'qc-stage execution-stage'+(s===next?' current':''),'aria-label':'Юридическая экспертиза '+s.item.level},h('header',{class:'qc-stage-head'},h('span',{class:'qc-stage-number'},s.item.level),h('h3',{},s.title),h('span',{class:'document-state'},badge(s.signal.state)),h('span',{class:'execution-count','aria-label':'Выполнено шагов'},s.steps.filter(step=>step.done).length+' из '+s.steps.length)),s.declined?h('p',{class:'workflow-note'},esc(s.item.vga.declined.reason)):'',h('ol',{class:'execution-steps','aria-label':'Шаги этапа'},s.steps.map((step,index)=>{
  const current=s===next&&index===s.current;
  return h('li',{class:step.done?'done':current?'current':'','aria-current':current?'step':null},h('span',{class:'execution-marker','aria-hidden':true},step.done?'✓':index+1),h('div',{class:'execution-step-text'},h('strong',{},esc(step.title)),h('span',{},esc(step.done?step.doneNote||'Выполнено':s.declined?'Не выполняется: экспертиза этапа отклонена':step.detail))),!step.done&&!s.declined&&step.actor?h('span',{class:'execution-actor',title:'Исполнитель'},esc(step.actor)):'',link(step.href,current?'Перейти':'Открыть',{class:'button '+(current?'primary':'neutral'),'aria-label':(current?'Перейти: ':'Открыть: ')+step.title+' · Юридическая экспертиза '+s.item.level}));
 }))));
 main.innerHTML=h('div',{class:'quality-registry legal-vga execution-workspace'},h('div',{class:'page-toolbar'},btn('object','← К объекту юридической экспертизы')),h('div',{class:'quality-registry-head'},h('div',{},h('h2',{},esc(o.name)),h('p',{},'Юридическая экспертиза · БИН '+esc(o.bin)))),h('div',{class:'execution-progress'},nextCard,h('div',{class:'qc-stages'},cards)),h('section',{class:'panel execution-history'},h('div',{class:'panel-heading'},h('h3',{},'История рассмотрения')),historyHtml(Object.values(o.stages).flatMap(x=>x.history).sort((a,b)=>b.time.localeCompare(a.time)))));
}
function renderActor(){
 const select=document.querySelector('#actor-select');
 select.innerHTML=M.ACTORS.map(a=>h('option',{value:a.name,selected:state.actor===a.name},a.name+(M.isHead(records,a.name)?' · руководитель':' · юрист'))).join('');
 document.querySelector('#actor-name').textContent=state.actor;
 document.querySelector('#actor-role').textContent=M.isHead(records,state.actor)?'Руководитель юридической экспертизы':'Юрист';
 document.querySelector('#actor-avatar').textContent=state.actor.split(' ').slice(0,2).map(x=>x[0]).join('');
}
function render(){
 const r=route();if(r.view==='templates'){go('#/registry');return;}renderActor();
 const icons={grid:'<rect x="3" y="3" width="6" height="6"/><rect x="15" y="3" width="6" height="6"/><rect x="3" y="15" width="6" height="6"/><rect x="15" y="15" width="6" height="6"/>',scale:'<path d="M12 3v17m-5 1h10M5 7h14M6 7l-4 8h8L6 7Zm12 0-4 8h8l-4-8Z"/>',checklist:'<rect x="5" y="3" width="15" height="19" rx="2"/><path d="M8 8h9M8 13h9M8 18h9"/>',link:'<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3v.1"/>'};
 document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">'+(icons[el.dataset.icon]||icons.grid)+'</svg>');
 if(r.view==='registry'||!r.id)registry();
 else if(r.view==='object'){const o=object(r.id);o?objectPage(o):unavailable();}
 else if(r.view==='review'){const i=allowed(r.id);i?detail(i):unavailable();}
 else if(r.view==='source'){const i=allowed(r.id);i?renderSource(i):unavailable();}
 else if(r.view==='progress'){const o=object(r.id);o?progressPage(o):unavailable();}
 else unavailable();
 if(r.view==='review'&&r.tab==='print'&&item())mountPdf();else pdfMount++;
}
function saveDraft(quiet=false){
 clearTimeout(saveTimer);const i=allowed(state.editId||route().id);
 if(!i||!state.draft||!M.editable(i,state.actor))return;
 try{
  const next=M.action(i,'save',state.actor,{values:state.draft});
  if(!replace(next)){
   document.querySelectorAll('.autosave-state').forEach(n=>n.textContent='Не удалось сохранить черновик');
   return false;
  }
  state.draft=M.clone(M.latest(next).values);
  if(quiet){document.querySelectorAll('.autosave-state').forEach(el=>el.textContent='Сохранено автоматически · '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}));}
  else {state.editing=false;state.editId=null;state.errors=[];render();notify('Изменения сохранены');}
  return true;
 }catch(e){notify(e.message);}
}
function beginEdit(i){state.version=null;state.editing=true;state.editId=i.id;state.draft=M.clone(M.latest(i).values);state.errors=[];render();}
function showErrors(i,errors){
 state.errors=errors;
 if(M.editable(i,state.actor)){state.editing=true;state.editId=i.id;state.draft=M.clone(M.latest(i).values);}
 const first=errors.find(e=>e.path.startsWith('registryAssessments.'));
 if(first&&M.latest(i).registrySources)Object.assign(registerView(i,M.latest(i)),{query:'',filter:'all',open:Number(first.path.split('.')[1])});
 const closed=collapsed.get(i.id+'|'+M.latest(i)?.number);
 for(const error of errors){
  const [key,index]=error.path.split('.');
  if(key==='registryAssessments'&&index!=null){
   const row=state.draft?.registryAssessments[index];
   closed?.delete('assessment-'+(row?.id||'index-'+index));
  }
  closed?.delete(key==='remarks'?'requirementRemarks':key==='documentRemarks'?'documentDecisions':key);
 }
 render();
 if(first===errors[0]&&M.latest(i).registrySources)document.querySelector('.review-item [aria-invalid="true"]')?.focus();
 else document.querySelector('.error-box')?.focus();
}
function reasonDialog(kind,title,description,id){
 const scope=allowed(id),v=M.latest(scope),targetDocument=kind==='return'&&scope?.level===3;
 state.pendingAction={kind,id,revision:targetDocument?v.number:null};
 const target=targetDocument?h('label',{class:'field'},
  h('span',{class:'field-label'},'Документ на доработку ',h('b',{class:'required'},'*')),
  h('select',{id:'action-document','aria-required':true},h('option',{value:''},'Выберите документ'),
   v.sources.map(doc=>h('option',{value:doc.id},esc(M.documentTitle(scope,doc)+(doc.number?' № '+doc.number:'')))))):'';
 const reason=h('label',{class:'field'},h('span',{class:'field-label'},'Причина ',h('b',{class:'required'},'*')),h('textarea',{id:'action-reason','aria-label':'Причина',placeholder:'Укажите причину'},''));
 open(title,h('p',{},esc(description))+target+reason,btn('close','Отмена')+btn('confirm-reason','Подтвердить',{},true));
}
function rowDialog(sectionKey,index=null){
 const i=item();if(!i||!canEdit(i)||!state.editing)return;
 state.row={sectionKey,index,step:sectionKey==='registryAssessments'&&index==null?'description':'details',values:index==null?{id:crypto.randomUUID()}:M.clone(state.draft[sectionKey][index])};
 renderRowEditor();
}
function renderRowEditor(){
 const row=state.row,i=item();if(!row||!i)return;
 const section=M.schemaFor(i.level,viewVersion(i)).sections.find(s=>s.key===row.sectionKey),registry=row.sectionKey==='registryAssessments';
 const description=registry&&row.step==='description';
 const current=description?{...section,fields:section.fields.filter(f=>f.key==='description')}:section;
 const complete=M.fieldComplete(section.fields[0],row.values,M.caseLanguage(i));
 open(registry?(row.index==null?'Добавить оценку':'Изменить оценку'):(row.index==null?'Добавить запись':'Изменить запись'),h('p',{class:'row-step'},registry?(description?'Шаг 1 из 2. Введите описание нарушения '+(M.caseLanguage(i)==='kz'?'на казахском языке.':'на русском языке.'):'Шаг 2 из 2. Оцените нарушение и выберите решение по выводам.'):esc(section.title)),btn('close','Отмена')+(description?btn('row-next','Продолжить',{disabled:!complete},true):btn('save-row','Сохранить',{},true)));
 document.querySelector('.modal-body').insertAdjacentHTML('beforeend',h('div',{'data-row-editor':true},fields(current,row.values,'row',true)));
}
function manualTaskDialog(values={}){
 if(!M.isHead(records,state.actor))return;
 const o=values.object;
 const label=(text,control,required=false)=>h('label',{class:'field'},h('span',{class:'field-label'},esc(text),required?h('b',{class:'required'},' *'):''),control);
 const input=(name,value,attrs={})=>'<input '+Object.entries({name,value:value||'',...attrs}).map(([k,v])=>k+'="'+esc(v)+'"').join(' ')+'>';
 const source=o&&Object.values(o.stages).find(Boolean),audit=source?M.auditMetadata(source):null;
 const select=(name,options,value)=>h('select',{name},options.map(option=>{const [key,text]=Array.isArray(option)?option:[option,option];return h('option',{value:String(key),selected:String(value)===String(key)},esc(text));}));
 const body=h('p',{class:'manual-task-description'},'Демонстрационное создание вручную. Интеграция с ВГА не подключена. После создания назначьте ответственного юриста в карточке объекта.')+
  h('form',{id:'manual-task-form','data-manual-task-form':true},
   h('div',{class:'legal-fields manual-task-fields'},
    label('Уровень экспертизы',h('select',{name:'level'},[2,3].map(n=>h('option',{value:n,selected:values.level===n},'Юридическая экспертиза '+n))),true),
    label('Язык дела',select('caseLanguage',Object.entries(M.CASE_LANGUAGES),M.caseLanguage(source)),true),
    label('БИН объекта',input('bin',o?.bin,{required:'required',inputmode:'numeric',maxlength:12,minlength:12,pattern:'[0-9]{12}',placeholder:'12 цифр'}),true),
    label('Номер аудиторского мероприятия',input('event',o?.event,{required:'required'}),true),
    label('Код органа СУР/ФК',input('authorityCode',source?.authorityCode,{inputmode:'numeric',maxlength:5,pattern:'[0-9]{5}',placeholder:'Автоматически или 5 цифр'})),
    label('Номер дела ЭВГА',input('evgaCaseNumber',source?.evgaCaseNumber,{inputmode:'numeric',pattern:'[0-9]+',placeholder:'Автоматически или из ВГА'})),
    label('Год по утверждённому перечню',input('registrationYear',source?.registrationYear,{inputmode:'numeric',maxlength:4,pattern:'[1-9][0-9]{3}',placeholder:'Текущий год'})),
    label('Тип аудита',select('auditType',M.AUDIT_TYPES,audit?.auditType||M.AUDIT_TYPES[0])),
    label('Тип проверки',select('checkType',M.CHECK_TYPES,audit?.checkType||M.CHECK_TYPES[0])),
    label('Формат аудита',select('electronic',[[false,'Традиционный аудит'],[true,'Электронный аудит']],source?.electronic===true)),
    label('Количество нарушений · демо',input('violationCount',3,{type:'number',required:'required',min:1,max:1000,step:1}),true),
    h('div',{class:'full manual-case-text',id:'manual-case-text'})),
   h('p',{class:'muted'},'Указанные сведения сохраняются в задании и подставляются в результат экспертизы. Документы этапа пока представлены демонстрационными фрагментами.'));
 open('Создать задание · демо',body,btn('close','Отмена')+h('button',{type:'submit',form:'manual-task-form',class:'button primary'},'Создать задание'));
 const form=modal.querySelector('#manual-task-form'),controls=form.elements;
 function refreshCount(){
  const hidden=controls.level.value!=='2';
  controls.violationCount.disabled=hidden;
  controls.violationCount.closest('label').hidden=hidden;
 }
 controls.level.addEventListener('change',refreshCount);
 refreshCount();
 const textFields=form.querySelector('#manual-case-text');
 const drafts={};
 let previousKey;
 function refreshLanguage(){
  const linked=M.linkedPacket(records,controls.bin.value,controls.event.value);
  const picker=controls.caseLanguage;
  if(linked)picker.value=M.caseLanguage(linked);
  picker.disabled=Boolean(linked);
  const language=picker.value,lang=language==='kz'?'kk':'ru',suffix=language==='kz'?'Kz':'';
  const key=(linked?.id||'new')+'-'+language;
  if(key===previousKey)return;
  if(previousKey)drafts[previousKey]=Object.fromEntries([...textFields.querySelectorAll('input,textarea')].map(el=>[el.name,el.value]));
  previousKey=key;
  const data=drafts[key]||linked||{},languageLabel=language==='kz'?'Қазақша':'На русском';
  const hint=linked?'Язык унаследован из аудиторского дела.':'Выбранный язык определяет заполнение и печать на обоих этапах.';
  textFields.innerHTML=h('p',{class:'muted'},hint)+
   label('Наименование объекта аудита · '+languageLabel,input('name'+suffix,data['name'+suffix],{required:'required',lang}),true)+
   label('Цель (предмет) аудита · '+languageLabel,h('textarea',{name:'purpose'+suffix,rows:3,required:true,lang},esc(data['purpose'+suffix])),true);
 }
 form.addEventListener('change',e=>{if(['bin','event','caseLanguage'].includes(e.target.name))refreshLanguage();});
 refreshLanguage();
}
function exportRegistry(){
 const allowed=M.visible(records,state.actor),rows=M.queue(records,state.actor).filter(r=>M.inTab(r,state.tab)&&M.search(r,state.search));
 const ids=new Set(rows.flatMap(r=>Object.values(r.stages).map(i=>i.id)));
 const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"';
 const csv=[['Номер дела','Объект','БИН','Мероприятие','Уровень','Статус','Исполнитель'],...allowed.filter(i=>ids.has(i.id)).map(i=>[M.caseNumber(i.id),M.auditDetails(i).name,i.bin,i.event,'Юридическая экспертиза '+i.level,M.documentStatus(i)||'Новая',i.assigned])];
 download('Реестр-юридической-экспертизы.csv','\uFEFF'+csv.map(r=>r.map(quote).join(';')).join('\r\n'),'text/csv;charset=utf-8');
}
async function word(){
 const i=item(),v=viewVersion(i);if(!i||!v)return;flush();
 const model=printModel(i,v);const blob=await conclusionWord(model);if(!allowed(i.id))return;download(conclusionFilename(model),blob,blob.type);notify('Печатная форма Word сформирована');
}
function updateAssignment(form){
 const selected=Boolean(form.elements.expert.value),reason=form.querySelector('[data-assignment-reason]');
 if(reason){reason.hidden=!selected;form.elements.reason.disabled=!selected;form.elements.reason.required=selected;}
 form.querySelector('button[type="submit"]').disabled=!selected||Boolean(reason&&!form.elements.reason.value.trim());
}
document.addEventListener('submit',async e=>{
 const taskForm=e.target.closest('[data-manual-task-form]');
 if(taskForm){
  e.preventDefault();if(!M.isHead(records,state.actor))return;
  try{
   const values=Object.fromEntries(new FormData(taskForm));
   values.caseLanguage=taskForm.elements.caseLanguage.value;
   const actor=state.actor;
   const create=()=>{
    // Read and allocate together so two open tabs cannot issue the same case number.
    const saved=JSON.parse(localStorage.getItem(KEY)||'null');
    const current=Array.isArray(saved)?saved:records;
    const next=M.createPacket(current,values,new Date().toISOString(),actor);
    const updated=[next,...current];
    localStorage.setItem(KEY,JSON.stringify(updated));
    records=updated;
    return next;
   };
   const next=navigator.locks?await navigator.locks.request(KEY,create):create();
   close();go(objectUrl(next));notify('Демонстрационное задание создано. Назначьте ответственного юриста.');
  }catch(error){notify(error.message);}
  return;
 }
 const form=e.target.closest('[data-assignment]');if(!form)return;e.preventDefault();
 const i=allowed(form.dataset.assignment);if(!i)return;
 try{replace(M.action(i,'assign',state.actor,{name:form.elements.expert.value,reason:form.elements.reason?.value||''}));render();notify('Ответственный юрист назначен');}catch(error){notify(error.message);}
});
document.addEventListener('input',e=>{
 const el=e.target,assignment=el.closest('[data-assignment]');
 if(assignment){updateAssignment(assignment);return;}
 if(el.id==='review-search'){
  const i=item(),v=viewVersion(i),view=registerView(i,v),editing=state.editing&&canEdit(i);
  view.query=el.value;view.open=-1;
  const rows=(editing?state.draft:v.values).registryAssessments;
  document.querySelector('.review-list').innerHTML=registerList(i,v,rows,reviewStats(i,rows).statuses,editing);
  return;
 }
 if(el.id==='registry-search'){
  const caret=el.selectionStart;state.search=el.value;registry();const input=document.querySelector('#registry-search');input.focus();input.setSelectionRange(caret,caret);return;
 }
 if(!el.dataset.field)return;
 if(el.dataset.field.startsWith('row.')&&state.row){
  setValue(state.row.values,el.dataset.field.slice(4),el.type==='checkbox'?el.checked:el.value);
  modal.querySelector('#row-error')?.remove();
  const invalid=modal.querySelector('[aria-describedby="row-error"]');
  invalid?.removeAttribute('aria-invalid');invalid?.removeAttribute('aria-describedby');
  const next=modal.querySelector('[data-action="row-next"]');
  if(next)next.disabled=!M.fieldComplete(REGISTRY_FIELDS[0],state.row.values,M.caseLanguage(item()));
  return;
 }
 if(!state.editing||!state.draft||!canEdit(item()))return;
 setValue(state.draft,el.dataset.field,el.type==='checkbox'?el.checked:el.value);
 if(el.closest('.review-item'))updateReviewInput(item(),el);
 document.querySelectorAll('.autosave-state').forEach(n=>n.textContent='Есть несохранённые правки…');
 clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveDraft(true),600);
});
document.addEventListener('change',async e=>{
 const el=e.target;
 if(el.dataset.field==='row.qualification'&&state.row?.sectionKey==='registryAssessments'){
  const values=state.row.values;
  values.qualification=el.value;
  if(!requiresKind(values))delete values.kind;
  const kind=modal.querySelector('[data-field="row.kind"]');
  const field=REGISTRY_FIELDS.find(f=>f.key==='kind');
  kind.closest('label').outerHTML=assessmentField(field,values,'row',true);
  return;
 }
 if(el.id==='actor-select'){flush();close();Object.assign(state,{actor:el.value,version:null,editing:false,draft:null,editId:null,errors:[],actionItem:null,pendingAction:null});render();return;}
 if(el.id==='document-version'){state.version=Number(el.value);state.errors=[];render();return;}
 if(el.id==='source-version'){const i=item(),d=sourceDocument(i,route().doc);go(sourceUrl(i,d,Number(el.value)));return;}
 if(el.dataset.field?.startsWith('documentDecisions.')&&state.draft&&canEdit(item())){
  const path=el.dataset.field,scroll=window.scrollY;
  const remarkPath='documentRemarks.'+path.split('.').at(-1)+'.text';
  state.errors=state.errors.filter(error=>error.path!==path&&error.path!==remarkPath);
  render();
  document.querySelector('[data-field="'+path+'"]')?.focus({preventScroll:true});
  window.scrollTo(0,scroll);
  saveDraft(true);
  return;
 }
 if(el.dataset.field==='conclusion.decision'&&state.draft){state.draft=M.alignValues(state.draft);const y=window.scrollY;render();window.scrollTo(0,y);saveDraft(true);return;}
 if(el.dataset.field==='requirementRemarks.present'&&state.draft){state.draft.requirementRemarks.present=el.checked;const y=window.scrollY;render();window.scrollTo(0,y);saveDraft(true);return;}
 if(el.id==='legal-attachment'){
  flush();const i=item();if(!i||!canEdit(i))return;
  for(const file of el.files){
   if(!/\.(pdf|docx|xlsx|txt|png|jpe?g)$/i.test(file.name)||file.size>1048576){notify('Допустимы PDF, DOCX, XLSX, TXT, PNG, JPG до 1 МБ.');continue;}
   try{
    const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});
    const current=allowed(i.id);if(!current||!M.editable(current,state.actor))return;
    replace(M.action(current,'attach',state.actor,{file:{name:file.name,size:file.size,type:file.type,data}}));
   }catch(error){notify(error.message);}
  }
  render();
 }
});
document.addEventListener('click',async e=>{
 const anchor=e.target.closest('a[href^="#/"]');
 if(anchor&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();go(anchor.getAttribute('href'));return;}
 const button=e.target.closest('button,[data-action],a[data-nav]');if(!button||button.disabled)return;
 if(button.dataset.nav){e.preventDefault();go('#/registry');return;}
 const name=button.dataset.action;if(!name)return;
 const explicit=button.dataset.item,scope=explicit?allowed(explicit):item();
 if(explicit&&!scope)return;
 try{
  if(name==='home'){go('#/registry');return;}
  if(name==='main-menu'){
   open('Юридическая экспертиза',h('div',{class:'menu-options'},btn('home','Реестр экспертиз'),btn('export','Выгрузить реестр'),M.isHead(records,state.actor)?btn('manual-task','Создать задание · демо'):'',btn('backup','Скачать резервную копию')),btn('close','Закрыть'));return;
  }
  if(name==='close'){close();return;}
  if(name==='tab'){flush();state.tab=button.dataset.tab;registry();return;}
  if(name==='show-all'){state.tab='all';registry();return;}
  if(name==='sidebar-collapse'){const side=document.querySelector('#sidebar'),closed=side.classList.toggle('collapsed');button.setAttribute('aria-expanded',String(!closed));button.setAttribute('aria-label',closed?'Развернуть меню':'Свернуть меню');button.querySelector('span').textContent=closed?'›':'‹';return;}
  if(name==='menu'){document.querySelector('#sidebar').classList.toggle('open');return;}
  if(name==='help'){open('Как работать с юридической экспертизой',h('div',{class:'help-step'},h('strong',{},'Маршрут по образцу ВГА'),h('p',{},'Пока ВГА не подключена, руководитель создаёт задание вручную кнопкой «Создать задание · демо» и назначает юриста. На основном этапе юрист добавляет оценку по каждому нарушению и выбирает «Решение по выводам» в каждой оценке. Затем он подписывает заключение в демонстрационном режиме и направляет его руководителю на утверждение. На заключительном этапе юрист выбирает «Без замечаний» или «С замечаниями» по каждому документу. Замечания указываются рядом с решением. Руководитель согласовывает комплект или указывает документ и причину возврата.'))+h('div',{class:'help-step'},h('strong',{},'Если есть замечания к документам'),h('p',{},'Аудитор исправляет документы без повторной юридической экспертизы. Результат, замечания и прежние редакции сохраняются.'))+h('div',{class:'help-step'},h('p',{},'ВГА и настоящая ЭЦП не подключены. Это демонстрационный модуль.')),btn('close','Понятно'));return;}
  if(name==='manual-task'){manualTaskDialog();return;}
  if(name==='manual-stage'){manualTaskDialog({object:object(button.dataset.object),level:Number(button.dataset.level)});return;}
  if(name==='export'){exportRegistry();return;}
  if(name==='backup'){download('Юридическая-экспертиза-резервная-копия.json',JSON.stringify(M.visible(records,state.actor),null,2),'application/json');return;}
  if(!scope&& !['confirm-reason','confirm-head'].includes(name))return;
  if(name.startsWith('review-')){reviewAction(scope,name,button);return;}
  if(name==='object'){const o=object(scope.id);if(o)go(objectUrl(o));return;}
  if(name==='progress'){const o=object(scope.id);if(o)go('#/progress/'+encodeURIComponent(o.id));return;}
  if(name==='create'){const next=M.action(scope,'create',state.actor);replace(next);go(reviewUrl(next));beginEdit(next);return;}
  if(name==='show-head'){
   state.pendingAction={kind:'change-head',id:scope.id};
   open('Заменить руководителя юридической экспертизы',h('label',{class:'field'},h('span',{},'Новый руководитель'),h('select',{id:'new-head'},h('option',{value:''},'Выберите руководителя'),M.HEADS.filter(n=>n!==M.headOf(scope)).map(n=>h('option',{value:n},esc(n))))),btn('close','Отмена')+btn('confirm-head','Заменить руководителя',{},true));
   document.querySelector('.modal-body').insertAdjacentHTML('beforeend',h('label',{class:'field'},h('span',{},'Причина замены ',h('b',{class:'required'},'*')),h('textarea',{id:'action-reason','aria-label':'Причина замены'},'')));return;
  }
  if(name==='confirm-head'){const pending=state.pendingAction,i=allowed(pending?.id);if(i){replace(M.action(i,'change-head',state.actor,{name:document.querySelector('#new-head').value,reason:document.querySelector('#action-reason').value}));close();render();}return;}
  if(name==='confirm-reason'){
   const pending=state.pendingAction,i=allowed(pending?.id);
   if(!i)return;
   if(pending.revision!=null&&M.latest(i)?.number!==pending.revision)throw Error('Редакция изменилась. Откройте актуальное решение.');
   const reason=document.querySelector('#action-reason').value,documentId=document.querySelector('#action-document')?.value;
   replace(M.action(i,pending.kind,state.actor,{reason,documentId}));
   state.version=null;state.editing=false;state.draft=null;close();render();return;
  }
  if(name==='edit'){beginEdit(scope);return;}
  if(name==='save'){saveDraft();return;}
  if(name==='clear'){
   open('Очистить все',h('p',{},'Очистить введённые поля документа? Сохранённая версия останется без изменений до сохранения.'),btn('close','Отмена')+btn('confirm-clear','Очистить',{},true));return;
  }
  if(name==='confirm-clear'){
   const version=viewVersion(scope);
   if(M.hasDocumentDecisions(version)){
    state.draft.documentDecisions=version.sources.map(()=>'');
    if(version.formVersion===DOCUMENT_DECISION_VERSION)state.draft.documentRemarks=version.sources.map(()=>({textRu:'',textKz:''}));
    state.errors=[];
    close();render();return;
   }
   const schema=M.schemaFor(scope.level,version);
   for(const s of schema.sections)if(!s.view&&!s.collection)for(const f of s.fields)if(!f.hidden&&!f.readOnly){if(f.type==='bilingual'){state.draft[s.key][f.key+M.caseSuffix(scope)]='';}else state.draft[s.key][f.key]=f.type==='boolean'?false:'';}
   state.draft.coverage=[];state.draft.registryAssessments=version.registrySources?registryRows(version.registrySources):[];state.draft.remarks=[];state.errors=[];close();render();return;
  }
  if(name==='view'){
   flush();state.editing=false;state.draft=null;location.hash='#/review/'+encodeURIComponent(scope.id)+'/'+button.dataset.view;return;
  }
  if(name==='version'){state.version=Number(button.dataset.version);state.errors=[];render();return;}
  if(name==='collapse'){
   const v=viewVersion(scope),key=scope.id+'|'+v.number,set=collapsed.get(key)||new Set(),id=button.dataset.panel;
   if(set.has(id))set.delete(id);else set.add(id);collapsed.set(key,set);
   const section=document.getElementById('form-'+id);section.classList.toggle('is-collapsed',set.has(id));button.setAttribute('aria-expanded',String(!set.has(id)));return;
  }
  if(name==='collapse-assessment'){
   const v=viewVersion(scope),key=scope.id+'|'+v.number,set=collapsed.get(key)||new Set(),id=button.dataset.key;
   if(set.has(id))set.delete(id);else set.add(id);collapsed.set(key,set);
   const closed=set.has(id),card=button.closest('.registry-assessment');
   card.classList.toggle('is-collapsed',closed);document.getElementById(button.getAttribute('aria-controls')).hidden=closed;
   button.setAttribute('aria-expanded',String(!closed));button.title=closed?'Развернуть оценку':'Свернуть оценку';return;
  }
  if(name==='scroll'){
   const section=document.getElementById('form-'+button.dataset.section);section?.classList.remove('is-collapsed');section?.querySelector('.panel-toggle')?.setAttribute('aria-expanded','true');section?.scrollIntoView({behavior:'smooth',block:'start'});return;
  }
  if(name==='add-row'||name==='edit-row'){rowDialog(button.dataset.section,name==='edit-row'?Number(button.dataset.index):null);return;}
  if(name==='row-next'){const row=state.row;if(!row||!M.fieldComplete(REGISTRY_FIELDS[0],row.values,M.caseLanguage(scope)))return;row.step='details';renderRowEditor();return;}
  if(name==='save-row'){
   const row=state.row;if(!row)return;
   const section=M.schemaFor(scope.level,viewVersion(scope)).sections.find(s=>s.key===row.sectionKey);
   if(row.sectionKey==='registryAssessments'){
    const [error]=M.registryRowErrors(row.values,M.caseLanguage(scope));
    if(error){
     const field=error.key==='description'?error.key+M.caseSuffix(scope):error.key;
     const input=modal.querySelector('[data-field="row.'+field+'"]');
     modal.querySelector('#row-error')?.remove();
     input.insertAdjacentHTML('afterend',h('span',{id:'row-error',role:'alert',class:'field-error'},esc(error.message)));
     input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby','row-error');
     input.focus();input.closest('label').scrollIntoView({block:'nearest'});return;
    }
   }
   else{
    const missing=section.fields.find(f=>f.required&&!f.hidden&&!M.fieldComplete(f,row.values,M.caseLanguage(scope)));
    if(missing){notify('Заполните «'+missing.label+'».');return;}
   }
   if(row.sectionKey==='coverage'&&['reimbursement','restoration','procedural'].some(k=>Number(row.values[k])<0)){notify('Суммы не могут быть отрицательными.');return;}
   if(row.index==null)state.draft[row.sectionKey].push(row.values);else state.draft[row.sectionKey][row.index]=row.values;
   if(row.sectionKey==='registryAssessments'&&state.errors.length)state.errors=M.errorsFor(scope,state.draft);
   close();render();saveDraft(true);return;
  }
  if(name==='remove-row'){
   state.draft[button.dataset.section].splice(Number(button.dataset.index),1);
   if(state.errors.length)state.errors=M.errorsFor(scope,state.draft);
   render();saveDraft(true);return;
  }
  if(name==='sign'){
   flush();const i=allowed(scope.id),errors=M.errorsFor(i);if(errors.length){showErrors(i,errors);return;}replace(M.action(i,'sign',state.actor));state.editing=false;state.draft=null;render();return;
  }
  if(name==='submit'){
   flush();
   if(scope.level===3){
    const current=allowed(scope.id),errors=M.errorsFor(current);
    if(errors.length){showErrors(current,errors);return;}
   }
   perform('submit');return;
  }
  if(name==='approve'){
   const finalStage=scope.level===3;
   const title=finalStage?'Согласование решения юридической экспертизы':'Утверждение юридического заключения';
   const prompt=finalStage?'Согласовать решения по документам заключительного этапа?':'Выполнить демонстрационное утверждение заключения? Реальная ЭЦП не применяется.';
   open(title,h('p',{},prompt),btn('close','Отмена')+btn('confirm-approve',finalStage?'Согласовать · демо':'Утвердить · демо',{},true));return;
  }
  if(name==='confirm-approve'){
   button.disabled=true;
   try{await approveRevision(scope,state.actor);close();render();}
   finally{button.disabled=false;}
   return;
  }
  if(['return','reject','recall','source-correction'].includes(name)){reasonDialog(name,{'return':M.isFinalDecision(scope)?'Вернуть решение на доработку':'Вернуть заключение на доработку','reject':M.isFinalDecision(scope)?'Отклонить решение':'Отклонить заключение','recall':M.isFinalDecision(scope)?'Отозвать решение':'Отозвать заключение','source-correction':'Исправления аудитора · демонстрация'}[name],name==='source-correction'?'Опишите исправления, чтобы показать новые версии документов из ВГА. Настоящий обмен с ВГА сейчас не выполняется.':name==='return'&&scope.level===3?'Укажите документ и причину доработки.':'Укажите причину решения.',scope.id);return;}
  if(['revise','renew'].includes(name)){const next=M.action(scope,name,state.actor);replace(next);state.version=null;beginEdit(next);return;}
   if(name==='zoom'){state.zoom=Math.max(50,Math.min(125,state.zoom+Number(button.dataset.step)));render();return;}
  if(name==='word'){await word();return;}
  if(name==='vga-result'){
   const result=M.vgaAgreementResult(scope,viewVersion(scope));
   if(result)download('ВГА-'+result.registrationNumber.replace('/','-')+'.json',JSON.stringify(result,null,2),'application/json;charset=utf-8');
   return;
  }
  if(name==='pdf'){
   const model=printModel(scope,viewVersion(scope)),entry=await pdfEntry(model);
   if(allowed(scope.id))download(conclusionFilename(model).replace(/\.docx$/i,'.pdf'),entry.blob);return;
  }
  if(name==='print'){
   flush();if(route().tab!=='print'){state.printAfterRender=true;location.hash='#/review/'+encodeURIComponent(scope.id)+'/print';return;}
   const frame=document.querySelector('#word-document-frame');
   if(frame?.dataset.pdfReady){frame.contentWindow.focus();frame.contentWindow.print();}else {state.printAfterRender=true;mountPdf();}return;
  }
  if(name==='download-attachment'){
   const f=viewVersion(scope).attachments[Number(button.dataset.index)];if(f?.data){const a=document.createElement('a');a.href=f.data;a.download=f.name;a.click();}return;
  }
  if(name==='remove-attachment'){replace(M.action(scope,'remove-attachment',state.actor,{index:Number(button.dataset.index)}));render();return;}
  if(name==='source-download'){const r=route(),d=sourceDocument(scope,r.doc),v=d.version===r.sourceVersion?d:d.history?.find(v=>v.version===r.sourceVersion)||scope.vga.revisions.flatMap(v=>v.sources).find(x=>x.id===r.doc&&x.version===r.sourceVersion);if(v)download(M.documentTitle(scope,v)+'-v'+v.version+'.txt',document.querySelector('.source-document').innerText);return;}
  if(name==='violation-example'){const key=sourceViolationKey(scope,viewVersion(scope));if(violationExamples.has(key))violationExamples.delete(key);else violationExamples.add(key);render();return;}
  if(name==='violation'){openViolation(scope,Number(button.dataset.index));return;}
  if(name==='violation-file'){
   const row=sourceViolationRows(scope,viewVersion(scope)).rows[Number(button.dataset.index)],file=row?.files?.[Number(button.dataset.file)];
   if(typeof file?.data==='string'&&file.data.startsWith('data:')){const response=await fetch(file.data),blob=await response.blob();if(allowed(scope.id))download(file.name||'Подтверждающий-документ',blob,blob.type);}return;
  }
 }catch(error){notify(error.message||'Не удалось выполнить действие.');}
});
window.addEventListener('hashchange',()=>{flush();if(state.editId!==route().id){state.editing=false;state.draft=null;state.editId=null;}state.errors=[];render();window.scrollTo(0,0);});
window.addEventListener('pagehide',flush);
backup();render();persist();
