const summaryDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'});

const initialRequests = [
  {id:'ЗК-2026-024',title:'Датчик положения KUKA KR C4',category:'Запчасти KUKA',offers:5,price:42800,status:'Есть предложения',state:'received'},
  {id:'ЗК-2026-023',title:'Комплект ножей для линии поддонов',category:'Оборудование для поддонов',offers:3,price:126500,status:'Сравнение цен',state:'review'},
  {id:'ЗК-2026-022',title:'Канцелярия на ноябрь',category:'Канцелярия',offers:7,price:18450,status:'Есть предложения',state:'received'},
  {id:'ЗК-2026-021',title:'Шуруповёрт аккумуляторный 18В',category:'Инструменты',offers:3,price:21990,status:'Ожидаем КП',state:'progress'}
];
const apiMode=window.vectorApi.enabled;
let currentUser=null;
const categoryKey='vector-categories';
const defaultCategories=['Запчасти KUKA','Оборудование для поддонов','Канцелярия','Мебель','Оргтехника','Инструменты'];
let categories;
try{categories=JSON.parse(localStorage.getItem(categoryKey))||defaultCategories;}catch{categories=defaultCategories.slice();}
let categoryRecords=[];
window.vectorCategories=()=>categories.slice();
function saveCategories(){if(!apiMode)localStorage.setItem(categoryKey,JSON.stringify(categories));renderCategoryOptions();renderCatalog();renderOffice();}
function renderCategoryOptions(){
  const select=document.querySelector('#requestForm select[name="category"]');
  if(select){const current=select.value;select.innerHTML=categories.map(c=>`<option>${escapeHtml(c)}</option>`).join('');if(categories.includes(current))select.value=current;}
}
const catalogKey='vector-nomenclature';
let nomenclature;
try{nomenclature=JSON.parse(localStorage.getItem(catalogKey))||[];}catch{nomenclature=[];}
function renderCatalog(){
  const grid=document.getElementById('categoryGrid');const list=document.getElementById('nomenclatureList');if(!grid||!list)return;
  grid.innerHTML=categories.map(category=>{const count=nomenclature.filter(item=>item.category===category).length;return `<button type="button" data-cat="${escapeHtml(category)}">${escapeHtml(category)} <b>${count} позиций</b></button>`;}).join('');
  list.innerHTML=nomenclature.length?`<div class="catalog-list-head"><strong>Номенклатура</strong><span>${nomenclature.length} позиций</span></div><div class="table-wrap"><table><thead><tr><th>НАИМЕНОВАНИЕ</th><th>КАТЕГОРИЯ</th><th></th></tr></thead><tbody>${nomenclature.map((item,index)=>`<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.category)}</td><td><button type="button" class="remove-refresh-item" data-remove-nomenclature="${index}" data-item-id="${item.id||''}">Удалить</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="catalog-empty">Пока нет пользовательских позиций. Добавьте номенклатуру, чтобы использовать её в закупках.</p>';
}
const storageKey='vector-rfq-requests';
let requests;
try { requests=JSON.parse(localStorage.getItem(storageKey)) || JSON.parse(localStorage.getItem('snabzhenie-demo-requests')) || initialRequests; } catch { requests=initialRequests; }
if(!apiMode&&requests===initialRequests)requests.forEach((r,i)=>{
  r.author=i%2?'Елена Смирнова':'Александр Петров';
  r.customer=['Техническая служба','Цех сборки','Офис','Склад'][i];
  r.module=[1,2,3,6][i];
  r.recipients=Array.from({length:r.offers},(_,n)=>'sales'+n+'@example.org');
  r.responses=r.recipients.map((email,n)=>({email,company:'Демо-поставщик '+(n+1),price:r.price+n*120,receivedAt:'2026-11-10T09:00:00Z'}));
});
requests=requests.map((request,index)=>({...request,quantity:request.quantity||1,recipients:Array.isArray(request.recipients)?request.recipients:[],responses:Array.isArray(request.responses)?request.responses:[],id:request.id||`ЗК-2026-${String(index+21).padStart(3,'0')}`}));
let profileKey='vector-procurement-profile';
let profile;
try{profile=JSON.parse(localStorage.getItem(profileKey))||{fullName:'Александр Петров',company:'',phone:'',email:'',contacts:[],requisitesName:''};}catch{profile={fullName:'Александр Петров',company:'',phone:'',email:'',contacts:[],requisitesName:''};}

async function loadServerData(){
  currentUser=await vectorApi.request('/me');
  categoryRecords=await vectorApi.request('/catalog/categories');
  categories=categoryRecords.map(item=>item.name);
  nomenclature=await vectorApi.request('/catalog/items');
  const savedProfile=await vectorApi.request('/profile');
  profile=savedProfile?{fullName:savedProfile.full_name||currentUser.name,company:savedProfile.organization||'',phone:savedProfile.phone||'',email:savedProfile.email||currentUser.email,contacts:savedProfile.contacts||[],requisitesName:savedProfile.requisites_file||''}:{fullName:currentUser.name,company:'',phone:'',email:currentUser.email,contacts:[],requisitesName:''};
  const list=await vectorApi.request('/requests');
  const labels={draft:'Черновик',sent:'Отправлено',partially_sent:'Частично отправлено',send_failed:'Ошибка отправки'};
  requests=list.map(item=>{const responses=(item.quotes||[]).map(quote=>({company:quote.supplier_name,email:quote.supplier_email||'',price:Number(quote.amount)||0,notes:quote.notes||'',receivedAt:quote.received_at,id:quote.id,attachments:quote.attachments||[]}));return{...item,author:item.author_name,id:String(item.id),serverId:item.id,title:item.title,category:item.category||'',quantity:Number(item.quantity)||1,productUrl:item.product_url||'',notes:item.notes||'',recipients:item.recipients||[],attachedFiles:item.attachment_names||[],responses,offers:responses.length,status:responses.length?'Получены КП':labels[item.status]||item.status,state:responses.length?'received':item.status==='send_failed'?'review':'progress',createdAt:item.created_at};});
  staffList=await vectorApi.request("/staff");updateStaff();await loadOffice();renderCategoryOptions();renderCatalog();setProfileForm();updateProfileLabel();render(document.getElementById('searchInput').value);
  window.dispatchEvent(new CustomEvent('vector-auth-ready'));
}
const money = n => new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(n);
const rows=document.getElementById('requestRows');
function render(query='') {
  for(const r of requests){
    if(r.responses.length||r.status==='Отправлено'||r.status==='Ожидаем КП')
      r.status=r.responses.length>=2?'Сравнение цен':'Сбор КП';
  }
  renderOffice();
  const filters=byId('filters');
  const selected=[...filters.children].map(c=>c.value);
  const fields=['author','status','category','module','customer'];
  filters.innerHTML=fields.map((key,i)=>`<select aria-label="${['Автор','Статус','Категория','Модуль','Заказчик'][i]}"><option value="">${['Все авторы','Все статусы','Все категории','Все модули','Все заказчики'][i]}</option>${(key==='module'?moduleOrder:[...new Set(requests.flatMap(r=>key==='category'?positions(r).map(x=>x.category):[r[key]]).filter(Boolean))]).map(x=>`<option value="${escapeHtml(x)}" ${String(x)===selected[i]?'selected':''}>${escapeHtml(key==='module'?group(x):x)}</option>`).join('')}</select>`).join('');
  const filtered=requests.filter(r=>fields.every((key,i)=>!filters.children[i].value||(key==="category"?positions(r).some(x=>x.category===filters.children[i].value):String(r[key])===filters.children[i].value))&&norm([...positions(r).flatMap(x=>[x.title,x.category]),r.customer,r.author,r.id].join(' ')).includes(norm(query)));
  rows.innerHTML=filtered.map(r=>`<tr><td><span class="request-name">${positions(r).map(x=>escapeHtml(x.title)).join("<br>")}</span><span class="request-id">${summary(r)}</span></td><td>${positions(r).map(x=>Number(x.quantity)).join("<br>")}</td><td><span class="offer-count"><strong>${r.recipients.length}</strong> адресов</span></td><td><span class="offer-count"><strong>${r.responses.length||Number(r.offers)||0}</strong> КП</span></td><td><span class="status ${r.state||'progress'}">${escapeHtml(r.status||'Черновик')}</span></td><td><button class="row-more" title="Открыть сводку запроса" data-id="${escapeHtml(r.id)}">›</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty-row">Нет подходящих запросов.</td></tr>';
  document.getElementById('rowCount').textContent=`Показано ${filtered.length} из ${requests.length}`;
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function toast(message){const el=document.getElementById('toast');el.textContent=message;el.classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.classList.remove('show'),2600);}
const profileDialog=document.getElementById('profileDialog');
const profileForm=document.getElementById('profileForm');

const byId=id=>document.getElementById(id);
const rf=byId('requestForm').elements;
const norm=s=>String(s).toLowerCase().replace(/\s+/g,'');
const moduleOrder=[1,2,4,5,3,6];
const modules=['','Модуль обработки пиломатериала','Сборка готовой продукции','Модуль Коммерции','Модуль обучения','Модуль Интеграции','УКС'];
const group=n=>n?`Модуль ${n} — ${modules[n]}`:'';
rf.module.innerHTML='<option value="">Выберите модуль</option>'+moduleOrder.map(n=>`<option value="${n}">${group(n)}</option>`).join('');
const summary=r=>escapeHtml([r.id,r.author,r.customer&&'Для '+r.customer,[...new Set(positions(r).map(x=>x.category))].join(', '),group(r.module),r.card_name].filter(Boolean).join(', '));
let office={cards:[],message:'Добрый день! Просим направить коммерческое предложение.',suppliers:[]};
if(!apiMode)office=JSON.parse(localStorage.getItem('vectorOffice'))||{...office,cards:[{id:1,name:'Основная',filename:'Пример.pdf'},{id:2,name:'Филиал',filename:'Филиал.pdf'}]};
function fillRecipientBox(){
  byId('preview').textContent=[profile.phone,profile.email].filter(Boolean).join(', ')||'Заполните профиль';
  const prev=rf.card.value;
  rf.card.innerHTML='<option value="">Без карты</option>'+office.cards.map(c=>`<option value="${c.id}">${escapeHtml(c.name+' — '+c.filename)}</option>`).join('');
  if(office.cards.some(c=>String(c.id)===prev))rf.card.value=prev;
  suggest();
}
function directory(){
  const list=new Map();
  function add(x){if(x.email)list.set(x.email.toLowerCase()+'|'+x.category,x)}
  requests.forEach(r=>{
    if(positions(r).length===1)r.recipients.forEach(email=>add({email,category:r.category}));
    r.responses.forEach(q=>add({email:q.email,name:q.company,category:r.category}));
  });
  office.suppliers.forEach(add);
  return [...list.values()];
}

function ask(title,fields=[],submit='Сохранить'){
  const dialog=byId('actionBox');
  dialog.innerHTML=`<form><h2>${escapeHtml(title)}</h2>${fields.map(([name,label,type='text',optional=false,value=''])=>{
    const params=`name="${name}" ${optional?'':'required'}`;
    const field=Array.isArray(type)?`<select ${params}>${type.map(x=>`<option>${escapeHtml(x)}</option>`).join('')}</select>`:
      `<input ${params} type="${type}" ${type==='number'?'min="0.01" step="0.01"':''} value="${escapeHtml(value)}">`;
    return `<label class="field-label">${label} ${optional?'<span class="optional">необязательно</span>':''}${field}</label>`;
  }).join('')}<div class="dialog-actions"><button type="button" class="secondary-button">Отмена</button><button class="primary-button">${submit}</button></div></form>`;
  return new Promise(resolve=>{
    dialog.onclose=()=>resolve(null);
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      resolve(Object.fromEntries(new FormData(e.target)));
      dialog.close();
    };
    dialog.showModal();
  });
}
function notice(message){
  const dialog=[...document.querySelectorAll('dialog[open]')].at(-1);
  if(!dialog)return toast(message);
  const el=document.createElement('p');
  el.setAttribute('role','alert');el.textContent=message;
  dialog.prepend(el);dialog.scrollTop=0;setTimeout(()=>el.remove(),5500);
}
function positions(request){
  return request.lines?.length?request.lines:[{title:request.title,quantity:request.quantity,category:request.category,url:request.productUrl}];
}
function collectLines(){
  return [{title:rf.title.value.trim(),quantity:Number(rf.quantity.value),category:rf.category.value,url:rf.productUrl.value.trim()||null},
    ...[...byId('extraLines').children].map(row=>({
      title:row.querySelector('[data-name]').value.trim(),quantity:Number(row.querySelector('[data-quantity]').value),
      category:row.querySelector('select').value,url:row.querySelector('[data-link]').value.trim()||null
    }))];
}
function updateStaff(){
  const previous=rf.customer.value;
  const staff=apiMode?staffList:accounts();
  const members=staff.filter(u=>Number(u.module)===Number(rf.module.value)&&rf.module.value);
  rf.customer.replaceChildren(new Option(members.length?'Выберите сотрудника':'Назначьте сотрудника в админ-панели',''));
  members.forEach(u=>rf.customer.add(new Option(u.name,u.name)));
  if(members.some(u=>u.name===previous))rf.customer.value=previous;
}
let staffList=[];
rf.module.onchange=updateStaff;
byId('appendLine').onclick=()=>{
  const row=document.createElement('div');row.className='extraLine';
  row.innerHTML=`<label class="field-label">Наименование позиции<input required data-name list="suggestions" maxlength="500"></label>
    <label class="field-label">Количество<input required data-quantity type="number" min="1" step="1"></label>
    <label class="field-label">Категория<select required>${rf.category.innerHTML}</select></label>
    <label class="field-label">Ссылка <span class="optional">необязательно</span><input data-link type="url"></label>
    <button class="secondary-button" type="button">Удалить</button>`;
  row.querySelector('select').onchange=resetRecipients;
  row.querySelector('button').onclick=()=>{row.remove();suggest()};
  byId('extraLines').append(row);suggest();
};
function resetRecipients(){byId('matches').replaceChildren();suggest()}
function countRecipients(){
  byId('selectedCount').textContent='Выбрано поставщиков: '+byId('matches').querySelectorAll('input:checked').length;
}
byId('matches').onchange=countRecipients;
byId('editList').onclick=()=>{
  byId('filterSuppliers').value='';suggest();byId('supplierDialog').showModal();
};
byId('doneList').onclick=()=>byId('supplierDialog').close();
byId('filterSuppliers').onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
byId('filterSuppliers').oninput=e=>{
  for(const label of byId('matches').querySelectorAll('label'))label.hidden=!norm(label.textContent).includes(norm(e.target.value));
};
function suggest(){
  const names=[...requests.map(r=>r.title),...nomenclature.map(n=>n.name)];
  byId('suggestions').innerHTML=[...new Set(names)].filter(t=>norm(t).includes(norm(rf.title.value))).slice(0,20).map(t=>`<option value="${escapeHtml(t)}"></option>`).join('');
  const selected=new Set(collectLines().map(x=>x.category));
  const known=[...new Map(directory().filter(x=>selected.has(x.category)).map(x=>[x.email.toLowerCase(),x])).values()];
  const box=byId('matches');
  const excluded=new Set([...box.querySelectorAll('input:not(:checked)')].map(el=>el.value));
  box.innerHTML=known.map(x=>`<label class="checkline"><input type="checkbox" value="${escapeHtml(x.email)}" ${excluded.has(x.email)?'':'checked'}>${escapeHtml([x.name,x.email].filter(Boolean).join(', '))}</label>`).join('')||'<small>В базе пока нет поставщиков этой категории. Можно сохранить черновик без адресов.</small>';
  countRecipients();
  if(rf.title.value.trim())box.innerHTML+=`<a target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${encodeURIComponent(rf.title.value+' поставщик контакты')}">Искать новых поставщиков ↗</a>`;
}
rf.title.oninput=suggest;
rf.title.onchange=()=>{rf.title.value=[...requests.map(r=>r.title),...nomenclature.map(n=>n.name)].find(t=>norm(t)===norm(rf.title.value))||rf.title.value};
rf.category.onchange=resetRecipients;
byId('filters').onchange=()=>render(byId('searchInput').value);

function updateDailySummary(){
  const now=new Date();
  const day=summaryDay.format(now);
  function isToday(value){
    const time=Date.parse(value);
    return Number.isFinite(time)&&summaryDay.format(time)===day;
  }
  const created=requests.filter(r=>isToday(r.createdAt||r.created_at)).length;
  const received=requests.reduce((sum,r)=>sum+r.responses.filter(q=>isToday(q.receivedAt||q.received_at)).length,0);
  byId('counts').textContent=`Запросов КП: ${created}     Ответов: ${received}`;
  byId('today').innerHTML=now.toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow',weekday:'short',day:'numeric',month:'long'}).replace(/(\d+)/,'<b>$1</b>').replace(',','');
}
function renderOffice(){
  updateDailySummary();
  byId('adminLink').hidden=currentUser?.role!=='admin';
  byId('settingsLink').hidden=currentUser?.role!=='admin';
  document.querySelector('#profileButton small').textContent=currentUser?.role==='admin'?'Администратор':'Закупщик';
  if(byId('settingsLink').hidden&&!document.querySelector('[data-page="settings"]').hidden)showPage('overview');
  byId('supplierForm').elements.category.innerHTML=categories.map(c=>`<option>${escapeHtml(c)}</option>`).join('');
  byId('cards').innerHTML=office.cards.map(c=>`<div class="vline"><strong>${escapeHtml(c.name)}</strong>${escapeHtml(c.filename)}<button class="secondary-button" data-archive="${c.id}">Убрать из списка</button></div>`).join('');
  const history=requests.flatMap(r=>r.responses.map(q=>({q,r}))).sort((a,b)=>Date.parse(b.q.receivedAt)-Date.parse(a.q.receivedAt));
  function line({r,q}){return `<div class="vline"><strong>${escapeHtml(r.title)}</strong>${escapeHtml(q.company)} — ${q.price?money(q.price):'Цена не внесена'} — ${new Date(q.receivedAt).toLocaleDateString('ru-RU')}<button class="secondary-button" data-rfq="${escapeHtml(r.id)}">К заявке ${escapeHtml(r.id)}</button></div>`}
  byId('quotesHistory').innerHTML=history.map(line).join('')||'Пока нет ответов с ценами.';
  byId('partners').innerHTML=directory().map(x=>`<details><summary>${escapeHtml([x.name,x.email,x.category].filter(Boolean).join(', '))}</summary>${history.filter(({q,r})=>q.email?.toLowerCase()===x.email.toLowerCase()&&r.category===x.category).map(line).join('')||'Нет ответов по этой категории'}</details>`).join('')||'Добавьте поставщика или создайте запрос.';
  suggest();
}
document.addEventListener('click',e=>{if(e.target.dataset.rfq)openRequestDetails(requests.find(r=>r.id===e.target.dataset.rfq))});
async function loadOffice(){
  if(apiMode)office=await vectorApi.request('/office');
  byId('templateForm').elements.message.value=office.message;
  fillRecipientBox();renderOffice();
}
async function modify(path,method,body,local,form){
  try{
    if(apiMode)await vectorApi.request(path,{method,body});
    else{local();localStorage.setItem('vectorOffice',JSON.stringify(office))}
    form?.reset();await loadOffice();toast('Сохранено');
  }catch(e){toast(e.message)}
}
byId('supplierForm').onsubmit=e=>{
  e.preventDefault();const x=Object.fromEntries(new FormData(e.target));
  modify('/suppliers','POST',x,()=>office.suppliers.push(x),e.target);
};
byId('templateForm').onsubmit=e=>{
  e.preventDefault();const message=e.target.elements.message.value;
  modify('/office','PUT',{message},()=>office.message=message);
};
byId('cardForm').onsubmit=e=>{
  e.preventDefault();const data=new FormData(e.target);
  modify('/cards','POST',data,()=>office.cards.push({id:Date.now(),name:data.get('name'),filename:data.get('file').name}),e.target);
};
byId('cards').onclick=async e=>{
  const id=Number(e.target.dataset.archive);
  if(id&&await ask('Убрать карту из новых запросов?'))modify('/cards/'+id,'DELETE',undefined,()=>office.cards=office.cards.filter(c=>c.id!==id));
};
function setProfileForm(){for(const key of ['fullName','phone','email'])profileForm.elements[key].value=profile[key]||''}





function updateProfileLabel(){const name=profile.fullName||'Профиль закупщика';document.getElementById('profileNameLabel').textContent=name;document.getElementById('profileAvatar').textContent=name.split(/\s+/).slice(0,2).map(part=>part[0]||'').join('').toLocaleUpperCase();document.querySelector('.page-heading h1').innerHTML=`Обзор закупок`;fillRecipientBox();}
function openProfile(){setProfileForm();profileDialog.showModal();}
byId('personal').onclick=openProfile;

document.getElementById('closeProfileDialog').addEventListener('click',()=>profileDialog.close());
document.getElementById('cancelProfileDialog').addEventListener('click',()=>profileDialog.close());




profileForm.onsubmit=async e=>{
  e.preventDefault();
  const x=Object.fromEntries(new FormData(profileForm));
  try{
    if(apiMode)await vectorApi.request('/profile',{method:'PUT',body:{full_name:x.fullName,email:x.email,phone:x.phone,organization:profile.company,contacts:profile.contacts}});
    else localStorage.setItem(profileKey,JSON.stringify(x));
    Object.assign(profile,x);updateProfileLabel();profileDialog.close();
  }catch(err){notice(err.message)}
};
async function scrollToComposer(){if(apiMode){try{staffList=await vectorApi.request('/staff')}catch(err){notice(err.message);return}}updateStaff();suggest();byId('requestComposer').showModal();document.getElementById('requestComposer').scrollIntoView({behavior:'smooth',block:'start'});document.querySelector('#requestForm [name="title"]').focus({preventScroll:true});}
document.getElementById('newRequest').addEventListener('click',scrollToComposer);

document.getElementById('requestForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const data=new FormData(form);const title=String(data.get('title')||'').trim();const category=String(data.get('category')||'').trim();const recipients=[...new Set([...byId('matches').querySelectorAll('input:checked')].map(el=>el.value).concat(String(data.get('recipients')||'').split(/[\n,;]+/)).map(v=>v.trim().toLowerCase()).filter(Boolean))];
if(!title){toast('Укажите позицию');return}
if(recipients.length>50||recipients.some(v=>!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))){notice('Проверьте адреса. За одну отправку доступно до 50 адресов.');return}
const requestFile=form.elements.requestFile.files?.[0];const customer=data.get('customer').trim(),module=Number(data.get('module')),card=office.cards.find(c=>c.id===Number(data.get('card')));const lines=collectLines();if(!customer||lines.some(x=>!x.title||(x.url&&!/^https?:\/\//i.test(x.url)))){notice('Проверьте заказчика, названия и ссылки');return;}if(apiMode){if(recipients.length&&!await ask(`Отправить запрос «${title}» отдельными письмами ${recipients.length} получателям?\n${recipients.join(", ")}\nКарта: ${card?.name||"нет"}\nЛичные контакты: ${data.has("share")?"да":"нет"}`,[],"Отправить"))return;try{const created=await vectorApi.request('/requests',{method:'POST',body:{lines,title,customer,module,category,quantity:Number(data.get('quantity'))||1,product_url:lines[0].url,notes:String(data.get('notes')||'').trim()}});if(requestFile){const upload=new FormData();upload.append('file',requestFile);await vectorApi.request(`/requests/${created.id}/attachments`,{method:'POST',body:upload});}const result=recipients.length?await vectorApi.request(`/requests/${created.id}/send`,{method:'POST',body:{recipients,card_id:card?.id||null,include_contacts:data.has('share')}}):null;await loadServerData();form.reset();byId('requestComposer').close();byId('extraLines').replaceChildren();byId('matches').replaceChildren();fillRecipientBox();byId('filters').replaceChildren();byId('searchInput').value='';render();toast(!result?'Черновик сохранён без отправки. Добавьте поставщика и откройте запрос.':result.failed?`Отправлено: ${result.sent}, с ошибкой: ${result.failed}. Статусы сохранены.`:`Запрос отправлен ${result.sent} получателям`);}catch(error){await loadServerData().catch(()=>{});notice(error.message||'Не удалось отправить запрос');}document.getElementById('requests').scrollIntoView({behavior:'smooth',block:'start'});return;}const id=`ЗК-${new Date().getFullYear()}-${Date.now()}`;requests.unshift({id,lines,title,customer,module,author:profile.fullName,card_name:card?.name,contacts:data.has('share')?[profile.phone,profile.email].filter(Boolean).join(', '):'',category,quantity:Number(data.get('quantity'))||1,productUrl:String(data.get('productUrl')||'').trim(),notes:String(data.get('notes')||'').trim(),recipients,attachedFiles:[requestFile?.name||'',card?.filename].filter(Boolean),responses:[],offers:0,price:0,status:'Черновик запроса КП',state:'progress',createdAt:new Date().toISOString()});localStorage.setItem(storageKey,JSON.stringify(requests));form.reset();byId('requestComposer').close();byId('extraLines').replaceChildren();byId('matches').replaceChildren();fillRecipientBox();byId('filters').replaceChildren();byId('searchInput').value='';render();render(document.getElementById('searchInput').value);toast('Черновик сохранён');document.getElementById('requests').scrollIntoView({behavior:'smooth',block:'start'});});
document.getElementById('searchInput').addEventListener('input',e=>render(e.target.value));
document.getElementById('refreshRequests').addEventListener('click',event=>{
  const button=event.currentTarget;button.classList.add('is-refreshing');button.disabled=true;
  if(apiMode){(async()=>{try{const sync=await vectorApi.request('/mail/sync',{method:'POST'});await loadServerData();toast(`Получено новых ответов: ${sync.imported}`);}catch(error){await loadServerData().catch(()=>{});toast(error.message||'Не удалось обновить ответы');}finally{button.classList.remove('is-refreshing');button.disabled=false;}})();return;}
  try{requests=JSON.parse(localStorage.getItem(storageKey))||requests;}catch{;}
  render(document.getElementById('searchInput').value);
  window.setTimeout(()=>{button.classList.remove('is-refreshing');button.disabled=false;toast('Список обновлён');},450);
});



const requestDetailsDialog=document.getElementById('requestDetailsDialog');
function openRequestDetails(request){
  document.getElementById('requestDetailsTitle').textContent=request.title;
  const body=document.getElementById('requestDetailsBody');
  const replies=request.responses||[];
  body.innerHTML=`<p>${summary(request)}</p><div class="request-summary-grid"><div><small>Позиций</small><strong>${positions(request).length}</strong></div><div><small>Контрагентов</small><strong>${(request.recipients||[]).length}</strong></div><div><small>Получено КП</small><strong>${replies.length||Number(request.offers)||0}</strong></div></div>${positions(request).map(x=>`<p>${escapeHtml(x.title)} — ${Number(x.quantity)} шт. (${escapeHtml(x.category)}) ${/^https?:\/\//i.test(x.url)?`<a href="${escapeHtml(x.url)}" target="_blank" rel="noopener">Открыть товар</a>`:''}</p>`).join('')}<p>${!apiMode?'Личные контакты в письме — '+escapeHtml(request.contacts||'не указаны'):''}</p><p><b>Получатели:</b> ${escapeHtml((request.recipients||[]).join(', ')||'не добавлены')}</p><p><b>Вложения запроса:</b> ${escapeHtml((request.attachedFiles||[]).join(', ')||'нет')}</p><div class="request-response-head"><h3>Сводка ответов контрагентов</h3><span><button type="button" class="secondary-button" id="addResponseDemo">${apiMode?'Обновить ответы':'＋ Внести полученное КП'}</button> ${apiMode&&request.user_id===currentUser.id?'<button type="button" class="secondary-button" id="addQuoteManual">Добавить КП</button>':''}</span></div>${replies.length?`<div class="table-wrap"><table><thead><tr><th>КОНТРАГЕНТ</th><th>КОНТАКТ</th><th>ЦЕНА</th><th>КОММЕНТАРИЙ И ФАЙЛЫ</th></tr></thead><tbody>${replies.map(reply=>`<tr><td>${escapeHtml(reply.company)}</td><td>${escapeHtml(reply.email||'—')}</td><td>${reply.price?money(Number(reply.price)):'—'}</td><td>${escapeHtml(reply.notes||'—')}${(reply.attachments||[]).map(file=>`<div><button type="button" class="text-link" data-quote-attachment="${file.id}" data-quote-id="${reply.id}" data-filename="${escapeHtml(file.original_name)}">Скачать: ${escapeHtml(file.original_name)}</button></div>`).join('')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty-responses">Ответов по запросу пока нет. Нажмите «Обновить ответы», чтобы проверить почту.</p>'}<div class="search-supplier-note">Ответы из почты привязываются по коду заявки в теме письма.</div>`;
  body.onclick=async event=>{
    const button=event.target.closest('[data-quote-attachment]');
    if(!button)return;
    try{
      if(apiMode)await vectorApi.download(`/quotes/${button.dataset.quoteId}/attachments/${button.dataset.quoteAttachment}`,button.dataset.filename);
      else{
        const file=replies.flatMap(q=>q.attachments||[]).find(x=>x.id===button.dataset.quoteAttachment);
        const link=document.createElement('a');
        link.href=file.content;link.download=file.original_name;link.click();
      }
    }catch(error){notice(error.message)}
  };
  async function manualQuote(){
    const data=await ask('Полученное КП',[
      ['company','Поставщик'],['email','Почта','email',true],['price','Сумма предложения, ₽','number'],
      ['notes','Дополнительные сведения','text',true],['file','Файл КП','file',true]
    ]);
    if(!data)return;
    const {company,email,price,notes,file}=data;
    try{
      if(apiMode){
        const body=new FormData();
        body.append('details',JSON.stringify({supplier_name:company.trim(),supplier_email:email||null,amount:Number(price),notes}));
        if(file?.name)body.append('file',file);
        await vectorApi.request(`/requests/${request.id}/manual`,{method:'POST',body});
        await loadServerData();
      }else{
        const attachments=[];
        if(file?.name){
          const content=await new Promise((resolve,reject)=>{
            const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);
          });
          attachments.push({id:crypto.randomUUID(),original_name:file.name,content});
        }
        const responses=[...replies,{company,email,price:Number(price),notes,attachments,receivedAt:new Date().toISOString()}];
        const updated={...request,responses,offers:responses.length,state:'received'};
        const next=requests.map(x=>x.id===request.id?updated:x);
        localStorage.setItem(storageKey,JSON.stringify(next));requests=next;render();
      }
      openRequestDetails(requests.find(x=>x.id===request.id));
    }catch(err){notice(err.message)}
  }
  body.querySelector('#addResponseDemo').onclick=async()=>{
    if(apiMode){try{const result=await vectorApi.request('/mail/sync',{method:'POST'});await loadServerData();const fresh=requests.find(item=>item.id===request.id)||request;openRequestDetails(fresh);toast(`Добавлено ответов: ${result.imported}`);}catch(error){toast(error.message||'Не удалось проверить почту');}return;}
    await manualQuote();
  };
  const manual=body.querySelector('#addQuoteManual');
  if(manual)manual.onclick=manualQuote;
  if(!request.recipients.length&&(!apiMode||request.user_id===currentUser.id)){
    const retry=document.createElement('button');
    retry.className='secondary-button';retry.textContent='Подобрать получателей';
    retry.onclick=async()=>{
      const values=directory().filter(x=>positions(request).some(line=>line.category===x.category)).map(x=>x.email);
      const input=(await ask('Получатели',[['list','Адреса через запятую','text',false,values.join(', ')]]))?.list;
      const recipients=[...new Set((input||'').split(/[,;\n]/).map(s=>s.trim().toLowerCase()).filter(Boolean))];
      if(!recipients.length)return;
      try{
        if(apiMode){
          if(!await ask('Отправить запрос с сохранёнными файлами без карты и личных контактов?\\n'+recipients.join(', ')))return;
          const result=await vectorApi.request('/requests/'+request.id+'/send',{method:'POST',body:{recipients}});
          await loadServerData(); toast('Отправлено: '+result.sent+' — Ошибок: '+result.failed);
        }else{
          request.recipients=recipients;localStorage.setItem(storageKey,JSON.stringify(requests));render();
        }
        requestDetailsDialog.close();
      }catch(err){notice(err.message)}
    };
    body.prepend(retry);
  }
  if(!requestDetailsDialog.open)requestDetailsDialog.showModal();
}
document.getElementById('closeRequestDetails').addEventListener('click',()=>requestDetailsDialog.close());
rows.addEventListener('click',e=>{const button=e.target.closest('[data-id]');if(button){const request=requests.find(item=>item.id===button.dataset.id);if(request)openRequestDetails(request);}});
document.getElementById('addCategory')?.addEventListener('click',async()=>{const name=(await ask('Добавить категорию',[['name','Название']]))?.name;if(!name?.trim())return;const clean=name.trim();if(categories.some(c=>c.toLocaleLowerCase()===clean.toLocaleLowerCase())){toast('Такая категория уже есть');return;}if(apiMode){try{await vectorApi.request('/catalog/categories',{method:'POST',body:{name:clean}});await loadServerData();toast('Категория добавлена в общий каталог');}catch(error){toast(error.message||'Не удалось добавить категорию');}return;}categories.push(clean);saveCategories();toast('Категория добавлена');});
document.getElementById('addNomenclature')?.addEventListener('click',async()=>{const item=await ask('Добавить позицию',[['name','Наименование'],['category','Категория',categories]]);
if(!item?.name.trim())return;
const {name,category}=item;const clean=category.trim();if(apiMode){try{let record=categoryRecords.find(item=>item.name.toLocaleLowerCase()===clean.toLocaleLowerCase());if(!record){record=await vectorApi.request('/catalog/categories',{method:'POST',body:{name:clean}});}await vectorApi.request('/catalog/items',{method:'POST',body:{name:name.trim(),category_id:record.id}});await loadServerData();toast('Позиция добавлена в общий каталог');}catch(error){toast(error.message||'Не удалось добавить позицию');}return;}if(!categories.includes(clean)){categories.push(clean);localStorage.setItem(categoryKey,JSON.stringify(categories));}nomenclature.push({name:name.trim(),category:clean});localStorage.setItem(catalogKey,JSON.stringify(nomenclature));saveCategories();toast('Позиция добавлена в каталог');});
document.getElementById('categoryGrid')?.addEventListener('click',event=>{const card=event.target.closest('[data-cat]');if(card)toast(`Категория: ${card.dataset.cat}`);});
document.getElementById('nomenclatureList')?.addEventListener('click',async event=>{const button=event.target.closest('[data-remove-nomenclature]');if(!button)return;if(apiMode&&button.dataset.itemId){try{await vectorApi.request(`/catalog/items/${button.dataset.itemId}`,{method:'DELETE'});nomenclature.splice(Number(button.dataset.removeNomenclature),1);renderCatalog();}catch(error){toast(error.message||'Не удалось удалить позицию');}return;}nomenclature.splice(Number(button.dataset.removeNomenclature),1);localStorage.setItem(catalogKey,JSON.stringify(nomenclature));renderCatalog();});
const themeToggle=document.getElementById('themeToggle');
function applyTheme(theme){document.body.dataset.theme=theme;localStorage.setItem('vector-theme',theme);if(themeToggle){const dark=theme==='dark';themeToggle.setAttribute('aria-pressed',String(dark));themeToggle.innerHTML=`<span aria-hidden="true">${dark?'☀':'◐'}</span> ${dark?'Светлая тема':'Тёмная тема'}`;}}
applyTheme(localStorage.getItem('vector-theme')||'light');
themeToggle?.addEventListener('click',()=>applyTheme(document.body.dataset.theme==='dark'?'light':'dark'));
if(apiMode){requests=[];nomenclature=[];profile={};categories=[]}renderCategoryOptions();renderCatalog();
setProfileForm();updateProfileLabel();
render();
if(apiMode){
  byId('modeNote').textContent='Без адресов запрос сохранится как черновик.';
  const loginDialog=document.getElementById('loginDialog');
  const loginForm=document.getElementById('loginForm');
  const loginError=document.getElementById('loginError');
  const logoutButton=document.getElementById('logoutButton');
  logoutButton.hidden=false;
  document.querySelector('#requestForm button[type="submit"]').innerHTML='Продолжить <span>→</span>';
  loginDialog.addEventListener('cancel',event=>event.preventDefault());
  loginForm.addEventListener('submit',async event=>{
    event.preventDefault();
    const submit=loginForm.querySelector('button[type="submit"]');
    submit.disabled=true;loginError.textContent='';
    try{await vectorApi.login(loginForm.elements.email.value.trim(),loginForm.elements.password.value);await loadServerData();loginForm.reset();loginDialog.close();toast('Данные загружены из общей базы');}
    catch(error){loginError.textContent=error.message||'Проверьте почту и пароль';}
    finally{submit.disabled=false;}
  });
  logoutButton.onclick=()=>{vectorApi.logout();location.reload()};
  if(vectorApi.hasToken){loginDialog.showModal();loadServerData().then(()=>loginDialog.close()).catch(error=>{loginError.textContent=error.message; if(!loginDialog.open)loginDialog.showModal();});}
  else loginDialog.showModal();
}else{

  const dialog=byId('loginDialog'), form=byId('loginForm');
  form.querySelector('h2').textContent='Вход в демоверсию';
  form.querySelector('p').textContent='Данные хранятся в этом браузере. Используйте тестовый пароль.';
  const first=!localStorage.getItem('vectorAccounts');
  if(first){
    form.elements.password.autocomplete='new-password';
    form.querySelector('h2').textContent='Первый вход в демоверсию';
    form.elements.password.minLength=12;
    form.querySelector('button').textContent='Создать и войти';
    form.querySelector('p').textContent+=' Минимум 12 символов.';
  }
  dialog.oncancel=e=>e.preventDefault();
  form.onsubmit=async e=>{
    e.preventDefault();
    try{
      const email=form.elements.email.value.trim().toLowerCase(),password=form.elements.password.value;
      if(first&&!localStorage.getItem('vectorAccounts'))await addLocal({email,password,name:'Администратор'},'admin');
      const u=accounts().find(x=>x.email===email);
      if(!u||await digest(password,u.salt)!==u.hash)throw Error('Проверьте почту и пароль');
      currentUser=u;profileKey='vectorProfile:'+email;
      profile=JSON.parse(localStorage.getItem(profileKey))||{fullName:u.name,email,phone:''};
      setProfileForm();updateProfileLabel();await loadOffice();dialog.close();form.reset();
    }catch(err){byId('loginError').textContent=err.message}
  };
  byId('logoutButton').hidden=false;
  byId('logoutButton').onclick=()=>location.reload();
  dialog.showModal();
}
function accounts(){return JSON.parse(localStorage.getItem('vectorAccounts')||'[]')}
async function digest(password,salt){
  const enc=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:enc.encode(salt)},key,256))));
}
async function addLocal({name,email,password},role){
  const salt=crypto.randomUUID(),hash=await digest(password,salt),list=accounts();
  if(list.some(x=>x.email===email||role==='admin'))throw Error('Учётная запись уже существует');
  localStorage.setItem('vectorAccounts',JSON.stringify([...list,{name,email,role,salt,hash}]));
}
async function people(){
  if(currentUser?.role!=='admin')return;
  try{
    const list=apiMode?await vectorApi.request('/users'):accounts();
    byId('people').innerHTML=list.map(x=>`<div class="vline"><strong>${escapeHtml(x.name)}</strong>${escapeHtml(x.email)} <select class="vperiod" aria-label="Модуль сотрудника" data-member="${escapeHtml(x.email)}" data-id="${x.id||0}"><option value="0">Без модуля</option>${moduleOrder.map(n=>`<option value="${n}" ${x.module==n?'selected':''}>${group(n)}</option>`).join('')}</select> ${x.role==='admin'?'Администратор':'Закупщик'}</div>`).join('');
  }catch(err){notice(err.message)}
}
byId('buyer').onsubmit=async e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(e.target));data.email=data.email.trim().toLowerCase();
  try{
    if(apiMode)await vectorApi.request('/users',{method:'POST',body:data});
    else await addLocal(data,'purchaser');
    e.target.reset();await people();toast('Закупщик добавлен');
  }catch(err){notice(err.message)}
};
byId('passForm').onsubmit=async e=>{
  e.preventDefault();const {current,password,repeat}=Object.fromEntries(new FormData(e.target));
  if(password!==repeat||current===password)return notice('Проверьте повтор и отличие нового пароля от текущего');
  try{
    if(apiMode)await vectorApi.request('/password',{method:'PUT',body:{current,password}});
    else{
      const list=accounts(),u=list.find(x=>x.email===currentUser.email);
      if(await digest(current,u.salt)!==u.hash)throw Error('Неверный текущий пароль');
      u.salt=crypto.randomUUID();u.hash=await digest(password,u.salt);
      localStorage.setItem('vectorAccounts',JSON.stringify(list));
    }
    byId('logoutButton').click();
  }catch(err){notice(err.message)}
};
setInterval(updateDailySummary,30000);
byId('compose').onclick=scrollToComposer;
byId('hideCompose').onclick=()=>byId('requestComposer').close();
byId('monitor').onclick=()=>showPage('actualization');
byId('compare').onclick=()=>showPage('price-analysis');
byId('jump').onclick=()=>byId('requests').scrollIntoView({behavior:'smooth'});
byId('profileButton').title='Личный кабинет';
byId('profileButton').onclick=()=>{
  byId('who').textContent=profile.fullName;
  byId('roleLabel').textContent=currentUser.role==='admin'?'Администратор':'Закупщик';
  byId('account').hidden=!byId('account').hidden;
};
document.addEventListener('click',e=>{if(!e.target.closest('#profileButton'))byId('account').hidden=true});
byId('adminLink').onclick=()=>byId('settingsLink').click();
byId('settingsLink').addEventListener('click',people);
byId('exitLink').onclick=()=>byId('logoutButton').click();
byId('passLink').onclick=()=>{byId('passForm').reset();byId('passwordBox').showModal()};
byId('cancelPass').onclick=()=>byId('passwordBox').close();

byId('people').onchange=async e=>{
  const field=e.target;
  const module=Number(field.value);
  try{
    if(apiMode){
      await vectorApi.request(`/users/${field.dataset.id}/module/${module}`,{method:'PUT'});
      staffList=await vectorApi.request('/staff');
    }else{
      const list=accounts();
      list.find(x=>x.email===field.dataset.member).module=module;
      localStorage.setItem('vectorAccounts',JSON.stringify(list));
    }
    updateStaff();toast('Модуль сохранён');
  }catch(err){notice(err.message);await people()}
};
