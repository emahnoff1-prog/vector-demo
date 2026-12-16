const pages=[...document.querySelectorAll('[data-page]')];
const navLinks=[...document.querySelectorAll('.main-nav .nav-item')];
function showPage(page){
  pages.forEach(el=>el.hidden=el.dataset.page!==page);
  navLinks.forEach(link=>link.classList.toggle('active',(link.dataset.view||'overview')===page));
  window.scrollTo({top:0,behavior:'smooth'});
}
navLinks.forEach(link=>link.addEventListener('click',event=>{
  const target=link.dataset.view||'overview';
  if(pages.some(p=>p.dataset.page===target)){
    event.preventDefault();showPage(target);history.replaceState(null,'',`#${target}`);
  }else{
    event.preventDefault();document.getElementById('toast').textContent='Этот раздел добавим следующим этапом';document.getElementById('toast').classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>document.getElementById('toast').classList.remove('show'),2600);
  }
}));
if(location.hash==='#price-analysis')showPage('price-analysis');


const marketForm=byId('analysisForm'), output=byId('analysisResult');
const initialMarket=output.innerHTML;
byId('marketMode').textContent=apiMode
  ?'Поиск по названию и артикулу в открытом интернете. Цены в рублях без учёта доставки.'
  :'GitHub Pages · демонстрация формы. Поиск по реальным сайтам доступен только на сервере организации.';
const rub=n=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'}).format(n);
function showMarket(data){
  const {source,offers,checked}=data;
  const average=data.average==null?null:Number(data.average);
  const title=escapeHtml(source.name);
  const links=offers.map(o=>`<a class="vline" target="_blank" rel="noopener noreferrer" href="${escapeHtml(o.url)}"><strong>${escapeHtml(new URL(o.url).hostname)} ↗</strong>${rub(o.price)}</a>`).join('');
  const summary=average==null?'<p>Недостаточно данных. Для средней цены нужно минимум пять других сайтов с сопоставимыми предложениями.</p>':
    `<div class="result-kicker">СРЕДНЯЯ ЦЕНА</div><div class="result-price">${rub(average)}</div>
     <p>${source.price==average?'Цена совпадает со средней':`Исходная цена ${source.price>average?'выше':'ниже'} средней на ${rub(Math.abs(source.price-average))}`}</p>
     <div class="result-compare"><div class="result-stat"><small>Минимум</small><strong>${rub(offers[0].price)}</strong></div><div class="result-stat"><small>Максимум</small><strong>${rub(offers.at(-1).price)}</strong></div></div>`;
  output.innerHTML=`<div class="result-summary"><h3>${title}</h3><p>Исходная цена · ${rub(source.price)}</p>${summary}
    <small>Прочитано карточек на других сайтах · ${checked} | Подходящих · ${offers.length}</small>${links}
    <p class="result-disclaimer">Сверьте комплектацию, единицы измерения и НДС. Самое дешёвое предложение указано первым.</p></div>`;
}
marketForm.oninput=()=>output.innerHTML=initialMarket;
marketForm.onsubmit=async e=>{
  e.preventDefault();
  const url=marketForm.elements.sourceUrl.value.trim();
  if(!apiMode){
    output.innerHTML='<div class="result-empty"><strong>Нужен сервер Вектора</strong><p>GitHub Pages не выполняет поиск по магазинам. Ссылка не отправлена. Для реального расчёта откройте серверную версию.</p></div>';
    return;
  }
  const button=marketForm.querySelector('button');
  button.disabled=true;marketForm.elements.sourceUrl.readOnly=true;
  output.innerHTML='<div class="result-empty">Читаем карточку товара и ищем предложения…</div>';
  try{showMarket(await vectorApi.request('/market',{method:'POST',body:{url}}))}
  catch(err){output.innerHTML=`<div class="result-empty">${escapeHtml(err.message)}</div>`}
  finally{button.disabled=false;marketForm.elements.sourceUrl.readOnly=false}
};
