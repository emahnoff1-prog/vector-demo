const initialRequests = [
  {id:'ЗК-2026-024',title:'Датчик положения KUKA KR C4',category:'Запчасти KUKA',offers:5,price:42800,status:'Есть предложения',state:'received'},
  {id:'ЗК-2026-023',title:'Комплект ножей для линии поддонов',category:'Оборудование',offers:3,price:126500,status:'Сравнение цен',state:'review'},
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
function saveCategories(){if(!apiMode)localStorage.setItem(categoryKey,JSON.stringify(categories));renderCategoryOptions();renderCatalog();}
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
requests=requests.map((request,index)=>({...request,quantity:request.quantity||1,recipients:Array.isArray(request.recipients)?request.recipients:[],responses:Array.isArray(request.responses)?request.responses:[],id:request.id||`ЗК-2026-${String(index+21).padStart(3,'0')}`}));
const profileKey='vector-procurement-profile';
let profile;
try{profile=JSON.parse(localStorage.getItem(profileKey))||{fullName:'Александр Петров',company:'',phone:'',email:'',contacts:[],requisitesName:''};}catch{profile={fullName:'Александр Петров',company:'',phone:'',email:'',contacts:[],requisitesName:''};}
let profileRequisitesFile=null;
async function loadServerData(){
  currentUser=await vectorApi.request('/me');
  categoryRecords=await vectorApi.request('/catalog/categories');
  categories=categoryRecords.map(item=>item.name);
  nomenclature=await vectorApi.request('/catalog/items');
  const savedProfile=await vectorApi.request('/profile');
  profile=savedProfile?{fullName:savedProfile.full_name||currentUser.name,company:savedProfile.organization||'',phone:savedProfile.phone||'',email:savedProfile.email||currentUser.email,contacts:savedProfile.contacts||[],requisitesName:savedProfile.requisites_file||''}:{fullName:currentUser.name,company:'',phone:'',email:currentUser.email,contacts:[],requisitesName:''};
  const list=await vectorApi.request('/requests');
  const labels={draft:'Черновик',sent:'Отправлено',partially_sent:'Частично отправлено',send_failed:'Ошибка отправки'};
  requests=list.map(item=>{const responses=(item.quotes||[]).map(quote=>({company:quote.supplier_name,email:quote.supplier_email||'',price:Number(quote.amount)||0,notes:quote.notes||'',receivedAt:quote.received_at,id:quote.id,attachments:quote.attachments||[]}));return{id:String(item.id),serverId:item.id,title:item.title,category:item.category||'',quantity:Number(item.quantity)||1,productUrl:item.product_url||'',notes:item.notes||'',recipients:item.recipients||[],attachedFiles:item.attachment_names||[],responses,offers:responses.length,status:responses.length?'Получены КП':labels[item.status]||item.status,state:responses.length?'received':item.status==='send_failed'?'review':'progress',createdAt:item.created_at};});
  renderCategoryOptions();setProfileForm();updateProfileLabel();render(document.getElementById('searchInput').value);
  window.dispatchEvent(new CustomEvent('vector-auth-ready'));
}
const money = n => new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(n);
const rows=document.getElementById('requestRows');
function render(query='') {
  const filtered=requests.filter(r=>(r.title+' '+r.category+' '+r.id).toLowerCase().includes(query.toLowerCase()));
  rows.innerHTML=filtered.map(r=>`<tr><td><span class="request-name">${escapeHtml(r.title)}</span><span class="request-id">${escapeHtml(r.id)}</span></td><td>${Number(r.quantity)||1}</td><td><span class="offer-count"><strong>${r.recipients.length}</strong> адресов</span></td><td><span class="offer-count"><strong>${r.responses.length||Number(r.offers)||0}</strong> КП</span></td><td><span class="status ${r.state||'progress'}">${escapeHtml(r.status||'Черновик')}</span></td><td><button class="row-more" title="Открыть сводку запроса" data-id="${escapeHtml(r.id)}">···</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty-row">Запросов пока нет. Создайте первый запрос КП выше.</td></tr>';
  document.getElementById('rowCount').textContent=`Все запросы · ${requests.length}`;
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function toast(message){const el=document.getElementById('toast');el.textContent=message;el.classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.classList.remove('show'),2600);}
const profileDialog=document.getElementById('profileDialog');
const profileForm=document.getElementById('profileForm');
const profileContacts=document.getElementById('profileContacts');
function requestEmails(){return [...new Set([profile.email,...profile.contacts.map(c=>c.email)].map(value=>(value||'').trim()).filter(Boolean))];}
function fillRecipientBox(){const field=document.querySelector('#requestForm [name="recipients"]');if(field&&(!field.value||field.dataset.profileRevision!==String(profile.updatedAt||''))){field.value=requestEmails().join(', ');field.dataset.profileRevision=String(profile.updatedAt||'');}}
function renderProfileContacts(){profileContacts.innerHTML=(profile.contacts||[]).map((contact,index)=>`<div class="profile-contact-row" data-contact-row="${index}"><input data-contact-name placeholder="Имя контакта" aria-label="Имя контакта" value="${escapeHtml(contact.name||'')}"/><input data-contact-email type="email" placeholder="email@company.ru" aria-label="Почта контакта" value="${escapeHtml(contact.email||'')}"/><input data-contact-phone type="tel" placeholder="Телефон" aria-label="Телефон контакта" value="${escapeHtml(contact.phone||'')}"/><button type="button" data-remove-contact="${index}" aria-label="Удалить контакт">×</button></div>`).join('');}
function setProfileForm(){for(const key of ['fullName','company','phone','email'])profileForm.elements[key].value=profile[key]||'';profileForm.elements.requisites.value='';profileRequisitesFile=null;renderProfileContacts();document.getElementById('profileRequisitesName').textContent=profile.requisitesName?`Выбран файл: ${profile.requisitesName}`:'Файл не выбран';document.getElementById('profileFileHint').textContent=profile.requisitesName?`Из профиля: ${profile.requisitesName}`:'Файл реквизитов пока не добавлен в профиль';}
function updateProfileLabel(){const name=profile.fullName||'Профиль закупщика';document.getElementById('profileNameLabel').textContent=name;document.getElementById('profileAvatar').textContent=name.split(/\s+/).slice(0,2).map(part=>part[0]||'').join('').toLocaleUpperCase();document.querySelector('.page-heading h1').innerHTML=`Обзор закупок <span class="wave">✳</span>`;fillRecipientBox();}
function openProfile(){setProfileForm();profileDialog.showModal();}
document.getElementById('profileButton').addEventListener('click',openProfile);
document.getElementById('editProfileAction').addEventListener('click',openProfile);
document.getElementById('closeProfileDialog').addEventListener('click',()=>profileDialog.close());
document.getElementById('cancelProfileDialog').addEventListener('click',()=>profileDialog.close());
document.getElementById('addProfileContact').addEventListener('click',()=>{profile.contacts.push({name:'',email:'',phone:''});renderProfileContacts();});
profileContacts.addEventListener('click',event=>{const remove=event.target.closest('[data-remove-contact]');if(!remove)return;profile.contacts.splice(Number(remove.dataset.removeContact),1);renderProfileContacts();});
profileContacts.addEventListener('input',event=>{const row=event.target.closest('[data-contact-row]');if(!row)return;const index=Number(row.dataset.contactRow);if(!profile.contacts[index])profile.contacts[index]={};profile.contacts[index]={name:row.querySelector('[data-contact-name]').value,email:row.querySelector('[data-contact-email]').value,phone:row.querySelector('[data-contact-phone]').value};});
profileForm.elements.requisites.addEventListener('change',event=>{profileRequisitesFile=event.target.files?.[0]||null;if(profileRequisitesFile)document.getElementById('profileRequisitesName').textContent=`Будет добавлен: ${profileRequisitesFile.name}`;});
profileForm.addEventListener('submit',async event=>{event.preventDefault();const data=new FormData(profileForm);profile.fullName=String(data.get('fullName')||'').trim();profile.company=String(data.get('company')||'').trim();profile.phone=String(data.get('phone')||'').trim();profile.email=String(data.get('email')||'').trim();profile.contacts=[...profileContacts.querySelectorAll('.profile-contact-row')].map(row=>({name:row.querySelector('[data-contact-name]').value.trim(),email:row.querySelector('[data-contact-email]').value.trim(),phone:row.querySelector('[data-contact-phone]').value.trim()})).filter(contact=>contact.name||contact.email||contact.phone);profile.updatedAt=Date.now();if(apiMode){try{const saved=await vectorApi.request('/profile',{method:'PUT',body:{full_name:profile.fullName,email:profile.email,organization:profile.company,phone:profile.phone,contacts:profile.contacts}});if(profileRequisitesFile){const upload=new FormData();upload.append('file',profileRequisitesFile);const uploaded=await vectorApi.request('/profile/requisites',{method:'POST',body:upload});profile.requisitesName=uploaded.requisites_file||profileRequisitesFile.name;}else profile.requisitesName=saved.requisites_file||profile.requisitesName;updateProfileLabel();setProfileForm();profileDialog.close();toast('Профиль сохранён в общей базе');}catch(error){toast(error.message||'Не удалось сохранить профиль');}return;}if(profileRequisitesFile)profile.requisitesName=profileRequisitesFile.name;localStorage.setItem(profileKey,JSON.stringify(profile));updateProfileLabel();setProfileForm();profileDialog.close();toast('Профиль закупщика сохранён');});
function scrollToComposer(){document.getElementById('requestComposer').scrollIntoView({behavior:'smooth',block:'start'});document.querySelector('#requestForm [name="title"]').focus({preventScroll:true});}
document.getElementById('newRequest').addEventListener('click',scrollToComposer);
document.getElementById('quickNew').addEventListener('click',scrollToComposer);
document.getElementById('requestForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const data=new FormData(form);const title=String(data.get('title')||'').trim();const category=String(data.get('category')||'').trim();const recipients=[...new Set(String(data.get('recipients')||'').split(/[\n,;]+/).map(value=>value.trim()).filter(Boolean))];if(!title||!recipients.length){toast('Добавьте контакты для ответа в профиле или в поле запроса');return;}const requestFile=form.elements.requestFile.files?.[0];const attachRequisites=data.get('attachRequisites')==='on';if(apiMode){if(!window.confirm(`Отправить запрос «${title}» отдельными письмами ${recipients.length} получателям?`))return;try{const created=await vectorApi.request('/requests',{method:'POST',body:{title,category,quantity:Number(data.get('quantity'))||1,product_url:String(data.get('productUrl')||'').trim(),notes:String(data.get('notes')||'').trim()}});if(requestFile){const upload=new FormData();upload.append('file',requestFile);await vectorApi.request(`/requests/${created.id}/attachments`,{method:'POST',body:upload});}const result=await vectorApi.request(`/requests/${created.id}/send`,{method:'POST',body:{recipients,attach_requisites:attachRequisites}});await loadServerData();form.reset();form.elements.attachRequisites.checked=false;fillRecipientBox();toast(result.failed?`Отправлено: ${result.sent}, с ошибкой: ${result.failed}. Статусы сохранены.`:`Запрос отправлен ${result.sent} получателям`);}catch(error){await loadServerData().catch(()=>{});toast(error.message||'Не удалось отправить запрос');}document.getElementById('requests').scrollIntoView({behavior:'smooth',block:'start'});return;}const id=`ЗК-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;requests.unshift({id,title,category,quantity:Number(data.get('quantity'))||1,productUrl:String(data.get('productUrl')||'').trim(),notes:String(data.get('notes')||'').trim(),recipients,attachedFiles:[requestFile?.name||'',attachRequisites?profile.requisitesName:''].filter(Boolean),responses:[],offers:0,price:0,status:'Черновик запроса КП',state:'progress',createdAt:new Date().toISOString()});localStorage.setItem(storageKey,JSON.stringify(requests));form.reset();form.elements.attachRequisites.checked=false;fillRecipientBox();render(document.getElementById('searchInput').value);toast('Черновик запроса сохранён. Рассылка появится после подключения почтового сервиса.');document.getElementById('requests').scrollIntoView({behavior:'smooth',block:'start'});});
document.getElementById('searchInput').addEventListener('input',e=>render(e.target.value));
document.getElementById('refreshRequests').addEventListener('click',event=>{
  const button=event.currentTarget;button.classList.add('is-refreshing');button.disabled=true;
  if(apiMode){(async()=>{try{const sync=await vectorApi.request('/mail/sync',{method:'POST'});await loadServerData();toast(`Получено новых ответов: ${sync.imported}`);}catch(error){toast(error.message||'Не удалось обновить ответы');}finally{button.classList.remove('is-refreshing');button.disabled=false;}})();return;}
  try{requests=JSON.parse(localStorage.getItem(storageKey))||initialRequests;}catch{requests=initialRequests;}
  render(document.getElementById('searchInput').value);
  window.setTimeout(()=>{button.classList.remove('is-refreshing');button.disabled=false;toast('Список обновлён. Новые КП появятся после подключения общей базы и почты.');},450);
});
document.getElementById('filterButton').addEventListener('click',()=>toast('Фильтры по статусу и категории появятся в следующем обновлении'));
document.getElementById('addOffer')?.addEventListener('click',()=>toast('Откройте запрос КП, чтобы посмотреть сводку ответов'));
document.getElementById('addSupplier').addEventListener('click',()=>toast('Раздел поставщиков подготовим следующим этапом'));
const requestDetailsDialog=document.getElementById('requestDetailsDialog');
function openRequestDetails(request){
  document.getElementById('requestDetailsTitle').textContent=request.title;
  const body=document.getElementById('requestDetailsBody');
  const replies=request.responses||[];
  body.innerHTML=`<div class="request-summary-grid"><div><small>Количество</small><strong>${Number(request.quantity)||1}</strong></div><div><small>Контрагентов</small><strong>${(request.recipients||[]).length}</strong></div><div><small>Получено КП</small><strong>${replies.length||Number(request.offers)||0}</strong></div></div><p><b>Ссылка на позицию:</b> ${request.productUrl?`<a href="${escapeHtml(request.productUrl)}" target="_blank" rel="noopener">Открыть сайт</a>`:'не указана'}</p><p><b>Получатели:</b> ${escapeHtml((request.recipients||[]).join(', ')||'не добавлены')}</p><p><b>Вложения запроса:</b> ${escapeHtml((request.attachedFiles||[]).join(', ')||'нет')}</p><div class="request-response-head"><h3>Сводка ответов контрагентов</h3><span><button type="button" class="secondary-button" id="addResponseDemo">${apiMode?'Обновить ответы':'＋ Внести полученное КП'}</button> ${apiMode?'<button type="button" class="secondary-button" id="addQuoteManual">Внести цену из КП</button>':''}</span></div>${replies.length?`<div class="table-wrap"><table><thead><tr><th>КОНТРАГЕНТ</th><th>КОНТАКТ</th><th>ЦЕНА</th><th>КОММЕНТАРИЙ И ФАЙЛЫ</th></tr></thead><tbody>${replies.map(reply=>`<tr><td>${escapeHtml(reply.company)}</td><td>${escapeHtml(reply.email||'—')}</td><td>${reply.price?money(Number(reply.price)):'—'}</td><td>${escapeHtml(reply.notes||'—')}${(reply.attachments||[]).map(file=>`<div><button type="button" class="text-link" data-quote-attachment="${file.id}" data-quote-id="${reply.id}" data-filename="${escapeHtml(file.original_name)}">Скачать: ${escapeHtml(file.original_name)}</button></div>`).join('')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty-responses">Ответов по запросу пока нет. Нажмите «Обновить ответы», чтобы проверить почту.</p>'}<div class="search-supplier-note">Ответы из почты привязываются по коду заявки в теме письма.</div>`;
  body.addEventListener('click',async event=>{const button=event.target.closest('[data-quote-attachment]');if(!button)return;try{await vectorApi.download(`/quotes/${button.dataset.quoteId}/attachments/${button.dataset.quoteAttachment}`,button.dataset.filename);}catch(error){toast(error.message||'Не удалось скачать файл');}});
  body.querySelector('#addResponseDemo').addEventListener('click',async()=>{
    if(apiMode){try{const result=await vectorApi.request('/mail/sync',{method:'POST'});await loadServerData();const fresh=requests.find(item=>item.id===request.id)||request;openRequestDetails(fresh);toast(`Добавлено ответов: ${result.imported}`);}catch(error){toast(error.message||'Не удалось проверить почту');}return;}
    const company=prompt('Название контрагента');if(!company?.trim())return;
    const email=prompt('Почта контрагента','')||'';
    const price=Number(prompt('Цена по КП, ₽','0'));
    if(!Number.isFinite(price)||price<0){toast('Проверьте сумму КП');return;}
    const notes=prompt('Комментарий к предложению','')||'';
    request.responses.push({company:company.trim(),email:email.trim(),price,notes,receivedAt:new Date().toISOString()});request.offers=request.responses.length;request.status='Получены КП';request.state='received';localStorage.setItem(storageKey,JSON.stringify(requests));render(document.getElementById('searchInput').value);openRequestDetails(request);
  });
  body.querySelector('#addQuoteManual')?.addEventListener('click',async()=>{
    const company=prompt('Название контрагента');if(!company?.trim())return;
    const email=prompt('Почта контрагента','')||'';
    const price=Number(prompt('Цена по КП, ₽','0'));
    if(!Number.isFinite(price)||price<=0){toast('Укажите цену больше нуля');return;}
    const notes=prompt('Комментарий к предложению','')||'';
    try{await vectorApi.request(`/requests/${request.id}/quotes`,{method:'POST',body:{supplier_name:company.trim(),supplier_email:email.trim()||null,amount:price,currency:'RUB',notes}});await loadServerData();const fresh=requests.find(item=>item.id===request.id)||request;openRequestDetails(fresh);toast('Цена из КП добавлена в общую сводку');}catch(error){toast(error.message||'Не удалось сохранить цену');}
  });
  requestDetailsDialog.showModal();
}
document.getElementById('closeRequestDetails').addEventListener('click',()=>requestDetailsDialog.close());
rows.addEventListener('click',e=>{const button=e.target.closest('[data-id]');if(button){const request=requests.find(item=>item.id===button.dataset.id);if(request)openRequestDetails(request);}});
document.getElementById('addCategory')?.addEventListener('click',async()=>{const name=prompt('Название новой категории');if(!name?.trim())return;const clean=name.trim();if(categories.some(c=>c.toLocaleLowerCase()===clean.toLocaleLowerCase())){toast('Такая категория уже есть');return;}if(apiMode){try{await vectorApi.request('/catalog/categories',{method:'POST',body:{name:clean}});await loadServerData();toast('Категория добавлена в общий каталог');}catch(error){toast(error.message||'Не удалось добавить категорию');}return;}categories.push(clean);saveCategories();toast('Категория добавлена');});
document.getElementById('addNomenclature')?.addEventListener('click',async()=>{const name=prompt('Наименование позиции');if(!name?.trim())return;const category=prompt(`Категория позиции:\n${categories.join(', ')}`,categories[0]||'Другое');if(!category?.trim())return;const clean=category.trim();if(apiMode){try{let record=categoryRecords.find(item=>item.name.toLocaleLowerCase()===clean.toLocaleLowerCase());if(!record){record=await vectorApi.request('/catalog/categories',{method:'POST',body:{name:clean}});}await vectorApi.request('/catalog/items',{method:'POST',body:{name:name.trim(),category_id:record.id}});await loadServerData();toast('Позиция добавлена в общий каталог');}catch(error){toast(error.message||'Не удалось добавить позицию');}return;}if(!categories.includes(clean)){categories.push(clean);localStorage.setItem(categoryKey,JSON.stringify(categories));}nomenclature.push({name:name.trim(),category:clean});localStorage.setItem(catalogKey,JSON.stringify(nomenclature));saveCategories();toast('Позиция добавлена в каталог');});
document.getElementById('categoryGrid')?.addEventListener('click',event=>{const card=event.target.closest('[data-cat]');if(card)toast(`Категория: ${card.dataset.cat}`);});
document.getElementById('nomenclatureList')?.addEventListener('click',async event=>{const button=event.target.closest('[data-remove-nomenclature]');if(!button)return;if(apiMode&&button.dataset.itemId){try{await vectorApi.request(`/catalog/items/${button.dataset.itemId}`,{method:'DELETE'});nomenclature.splice(Number(button.dataset.removeNomenclature),1);renderCatalog();}catch(error){toast(error.message||'Не удалось удалить позицию');}return;}nomenclature.splice(Number(button.dataset.removeNomenclature),1);localStorage.setItem(catalogKey,JSON.stringify(nomenclature));renderCatalog();});
const themeToggle=document.getElementById('themeToggle');
function applyTheme(theme){document.body.dataset.theme=theme;localStorage.setItem('vector-theme',theme);if(themeToggle){const dark=theme==='dark';themeToggle.setAttribute('aria-pressed',String(dark));themeToggle.innerHTML=`<span aria-hidden="true">${dark?'☀':'◐'}</span> ${dark?'Светлая тема':'Тёмная тема'}`;}}
applyTheme(localStorage.getItem('vector-theme')||'light');
themeToggle?.addEventListener('click',()=>applyTheme(document.body.dataset.theme==='dark'?'light':'dark'));
renderCategoryOptions();renderCatalog();
setProfileForm();updateProfileLabel();
render();
if(apiMode){
  const loginDialog=document.getElementById('loginDialog');
  const loginForm=document.getElementById('loginForm');
  const loginError=document.getElementById('loginError');
  const logoutButton=document.getElementById('logoutButton');
  logoutButton.hidden=false;
  document.querySelector('#requestForm button[type="submit"]').innerHTML='Отправить запрос КП <span>→</span>';
  loginDialog.addEventListener('cancel',event=>event.preventDefault());
  loginForm.addEventListener('submit',async event=>{
    event.preventDefault();
    const submit=loginForm.querySelector('button[type="submit"]');
    submit.disabled=true;loginError.textContent='';
    try{await vectorApi.login(loginForm.elements.email.value.trim(),loginForm.elements.password.value);await loadServerData();loginForm.reset();loginDialog.close();toast('Данные загружены из общей базы');}
    catch(error){loginError.textContent=error.message||'Проверьте почту и пароль';}
    finally{submit.disabled=false;}
  });
  logoutButton.addEventListener('click',()=>{profileDialog.close();vectorApi.logout();requests=[];render();loginDialog.showModal();});
  if(vectorApi.hasToken){loadServerData().catch(error=>{loginError.textContent=error.message; if(!loginDialog.open)loginDialog.showModal();});}
  else loginDialog.showModal();
}
