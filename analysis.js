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

const offerList=document.getElementById('analysisOffers');
const addOfferButton=document.getElementById('addAnalysisOffer');
function addOfferRow(){
  const row=document.createElement('div');row.className='analysis-offer-row';
  row.innerHTML='<div class="offer-main"><input name="offerSupplier" aria-label="Поставщик" placeholder="Поставщик" required><input name="offerUrl" type="url" aria-label="Ссылка на предложение" placeholder="https://сайт/товар" required><input name="offerPrice" type="number" min="0.01" step="0.01" aria-label="Цена предложения" placeholder="Цена" required><button type="button" class="remove-offer" aria-label="Удалить предложение">×</button></div><div class="offer-meta"><label>НДС<select name="offerVatStatus"><option value="unknown">Неизвестно</option><option value="included">Включён</option><option value="excluded">Не включён</option></select></label><label>Доставка<input name="offerDelivery" type="number" min="0" step="0.01" placeholder="0" /></label><label>Единица<input name="offerUnit" value="шт" maxlength="80" required /></label></div>';
  row.querySelector('.remove-offer').addEventListener('click',()=>{row.remove();updateCoverage();});offerList.appendChild(row);updateCoverage();
}
const analysisForm=document.getElementById('analysisForm');
const analysisResult=document.getElementById('analysisResult');
const initialResult=analysisResult.innerHTML;
function updateCoverage(){
  const hosts=new Set();
  for(const field of analysisForm.querySelectorAll('[name=sourceUrl],[name=offerUrl]')){
    field.setCustomValidity('');
    const url=safeUrl(field.value);
    if(!url){
      if(field.value) field.setCustomValidity('Укажите ссылку HTTP или HTTPS');
      continue;
    }
    const host=new URL(url).hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'');
    if(hosts.has(host)) field.setCustomValidity('Этот сайт уже указан. Выберите другой сайт.');
    hosts.add(host);
  }
  addOfferButton.disabled=offerList.childElementCount>=19;
  document.getElementById('coverage').textContent='Указано сайтов — '+hosts.size+' из 20. Минимум 5, включая исходный.';
  analysisResult.innerHTML=initialResult;
  return hosts.size;
}
analysisForm.addEventListener('input',updateCoverage);
addOfferButton.addEventListener('click',addOfferRow);
for(let i=0;i<4;i++) addOfferRow();
const formatCurrency=(amount,currency)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency,maximumFractionDigits:2}).format(amount);
function safeUrl(value){try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)?url.href:null;}catch{return null;}}
function safeText(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
analysisForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const siteCount=updateCoverage();
  if(!analysisForm.reportValidity())return;
  if(siteCount<5 || siteCount>20){
    toast('Для расчёта нужны от 5 до 20 разных сайтов, включая исходный');
    return;
  }
  const data=new FormData(analysisForm);const product=data.get('product').trim();const currency=data.get('currency');
  const sourceUrl=safeUrl(data.get('sourceUrl'));const sourcePrice=Number(data.get('sourcePrice'));const sourceVatStatus=data.get('sourceVatStatus');const sourceUnit=String(data.get('sourceUnit')).trim();const sourceDeliveryRaw=String(data.get('sourceDelivery')).trim();const sourceDelivery=sourceDeliveryRaw?Number(sourceDeliveryRaw):0;
  const offers=[...offerList.querySelectorAll('.analysis-offer-row')].map(row=>{const deliveryRaw=row.querySelector('[name="offerDelivery"]').value.trim();return{supplier:row.querySelector('[name="offerSupplier"]').value.trim(),url:safeUrl(row.querySelector('[name="offerUrl"]').value),price:Number(row.querySelector('[name="offerPrice"]').value),vatStatus:row.querySelector('[name="offerVatStatus"]').value,unit:row.querySelector('[name="offerUnit"]').value.trim(),delivery:deliveryRaw?Number(deliveryRaw):0};});
  if(!sourceUrl){analysisForm.querySelector('[name="sourceUrl"]').setCustomValidity('Введите корректную ссылку, начинающуюся с https://');analysisForm.reportValidity();analysisForm.querySelector('[name="sourceUrl"]').setCustomValidity('');return;}
  const invalid=offers.find(o=>!o.supplier||!o.url||!Number.isFinite(o.price)||o.price<=0||!Number.isFinite(o.delivery)||o.delivery<0);
  if(!offers.length||invalid||!sourceUnit||!Number.isFinite(sourceDelivery)||sourceDelivery<0){document.getElementById('toast').textContent='Проверьте поставщика, ссылку, цену, доставку и единицу измерения';document.getElementById('toast').classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>document.getElementById('toast').classList.remove('show'),2800);return;}
  if(offers.some(o=>o.vatStatus!==sourceVatStatus)||offers.some(o=>o.unit.toLocaleLowerCase('ru-RU')!==sourceUnit.toLocaleLowerCase('ru-RU'))){document.getElementById('toast').textContent='Сравнение возможно при одинаковых единицах измерения и статусе НДС';document.getElementById('toast').classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>document.getElementById('toast').classList.remove('show'),2800);return;}
  if(window.vectorApi.enabled){try{await vectorApi.request('/price-analysis',{method:'POST',body:{product,source_url:sourceUrl,source_amount:sourcePrice,currency,source_vat_status:sourceVatStatus,source_delivery_amount:sourceDeliveryRaw?sourceDelivery:null,source_unit:sourceUnit,offers:offers.map(offer=>({supplier:offer.supplier,url:offer.url,amount:offer.price,vat_status:offer.vatStatus,delivery_amount:offer.delivery?offer.delivery:null,unit:offer.unit}))}});}catch(error){document.getElementById('toast').textContent=error.message||'Не удалось сохранить анализ';document.getElementById('toast').classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>document.getElementById('toast').classList.remove('show'),2800);return;}}
  const sourceTotal=sourcePrice+sourceDelivery;const allPrices=[sourceTotal,...offers.map(o=>o.price+o.delivery)];const average=allPrices.reduce((a,b)=>a+b,0)/allPrices.length;
  const bestOffer=offers.reduce((best,current)=>current.price+current.delivery<best.price+best.delivery?current:best,offers[0]);
  const sourceWins=sourceTotal<=bestOffer.price+bestOffer.delivery;const bestPrice=sourceWins?sourceTotal:bestOffer.price+bestOffer.delivery;const saved=sourceTotal-bestPrice;const winner=sourceWins?{supplier:'Исходное предложение',url:sourceUrl}:bestOffer;
  const percent=sourceTotal?Math.max(0,saved/sourceTotal*100):0;
  document.getElementById('analysisResult').innerHTML=`<div class="result-summary"><div class="result-kicker">СРЕДНЯЯ ЦЕНА С ДОСТАВКОЙ</div><div class="result-price">${formatCurrency(average,currency)}</div><small style="display:block;font-size:12px;margin:4px 0 10px">Учтено сайтов — ${siteCount} · Цены введены вручную</small><div class="result-caption">${safeText(product)} · ${safeText(sourceUnit)} · НДС: ${safeText(sourceVatStatus==='unknown'?'неизвестно':sourceVatStatus==='included'?'включён':'не включён')}</div><div class="result-compare"><div class="result-stat"><small>Лучшая цена с доставкой</small><strong>${formatCurrency(bestPrice,currency)}</strong></div><div class="result-stat"><small>${sourceWins?'Исходное предложение':'Экономия к исходной цене'}</small><strong class="${sourceWins?'':'saving-positive'}">${sourceWins?'минимум в выборке':`${formatCurrency(saved,currency)} · ${percent.toFixed(1)}%`}</strong></div></div><div class="result-stat"><small>Максимальная цена с доставкой</small><strong>${formatCurrency(Math.max(...allPrices),currency)}</strong></div><div class="best-source"><span>${sourceWins?'ИСХОДНЫЙ САЙТ — ЛУЧШАЯ ЦЕНА':'САМЫЙ ВЫГОДНЫЙ ПОСТАВЩИК · '+safeText(winner.supplier)}</span><a href="${winner.url}" target="_blank" rel="noopener noreferrer">Открыть предложение ↗</a></div><p class="result-disclaimer">Метод: среднее арифметическое цены товара и указанной доставки. НДС между предложениями не пересчитывается; наличие и совпадение характеристик проверьте вручную.</p></div>`;
});
