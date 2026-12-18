
const refreshRoot=document.getElementById('refreshItems');
const refreshStorageKey='vector-actualization-items';
const actualizationApi=window.vectorApi.enabled;
let refreshItems=[];
if(!actualizationApi){try{refreshItems=JSON.parse(localStorage.getItem(refreshStorageKey))||[];}catch{refreshItems=[];}}
const escRefresh=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const httpUrl=value=>{try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)?url:null;}catch{return null;}};

let monitored=refreshItems;
refreshItems=[];
const monitorList=byId('monitorList');
const selectedItems=new Set();
const createDialog=byId('newMonitor');
const editor=byId('editorContainer');
let priorItem=null;
function updateSelection(){
  const all=byId('markAll');
  const ids=new Set(monitored.map(x=>String(x.id)));
  for(const id of selectedItems)if(!ids.has(id))selectedItems.delete(id);
  all.checked=ids.size>0&&selectedItems.size===ids.size;
  all.indeterminate=selectedItems.size>0&&!all.checked;
  byId('multiTools').hidden=!ids.size;
  byId('multiExcel').disabled=!selectedItems.size;
  byId('multiExcel').textContent='Excel по выбранным ('+selectedItems.size+')';
}
monitorList.onchange=e=>{
  const id=e.target.dataset.pick;
  if(e.target.checked)selectedItems.add(id);else selectedItems.delete(id);
  updateSelection();
};
byId('markAll').onchange=e=>{
  for(const box of monitorList.querySelectorAll('[data-pick]')){
    box.checked=e.target.checked;
    if(box.checked)selectedItems.add(box.dataset.pick);else selectedItems.delete(box.dataset.pick);
  }
  updateSelection();
};
byId('dismissMonitor').onclick=()=>createDialog.close();
createDialog.onclose=()=>{
  monitorList.after(editor);
  if(priorItem)refreshItems=priorItem;
  priorItem=null;
  showMonitor();
};
function persistRefresh(){
  if(!actualizationApi)localStorage.setItem(refreshStorageKey,JSON.stringify(monitored));
  showMonitor();
}
function saveActive(){
  const item=refreshItems[0];
  const index=monitored.findIndex(x=>x.id===item.id);
  if(index<0)monitored.unshift(item);else monitored[index]=item;
  refreshItems=[JSON.parse(JSON.stringify(item))];
  priorItem=null;
  if(createDialog.open)createDialog.close();
  persistRefresh();
}
function showMonitor(){
  monitorList.innerHTML=monitored.map((item,i)=>{
    const prices=item.sources.map(s=>Number(s.price)).filter(n=>n>0);
    const date=item.history?.filter(point=>item.sources.some(s=>s.url===point.source_url)).at(-1)?.observed_at||item.last;
    const due=date?new Date(Date.parse(date)+86400000*(item.period||1)):null;
    return `<div class="vline"><input type="checkbox" aria-label="${escRefresh(item.name)}" data-pick="${escRefresh(item.id)}" ${selectedItems.has(String(item.id))?"checked":""}><strong>${escRefresh(item.name||'Без названия')}</strong><span>Минимум: ${prices.length?formatRefreshMoney(Math.min(...prices)):'—'}</span><small>${date?'Проверено '+new Date(date).toLocaleString('ru-RU')+' / ':''}${due?'Проверить '+due.toLocaleDateString('ru-RU'):'Каждые '+(item.period||1)+' дн.'}</small><button class="secondary-button" data-open="${i}">Открыть</button></div>`
  }).join('')||'<p>Отслеживаемых позиций пока нет.</p>';
  updateSelection();
  document.querySelector('.export-actions').hidden=!refreshItems.length;
  const item=refreshItems[0];
  document.getElementById('refreshResult').hidden=!item?.history?.length;
  for(const id of ['exportExcel','exportPdf'])document.getElementById(id).hidden=!item?.history?.length;
  if(item)renderPriceResults([{item,quotes:item.sources.filter(s=>httpUrl(s.url)&&Number(s.price)>0).map(s=>({url:s.url,price:Number(s.price)})),history:item.history||[]}]);
  renderRefreshItems();
}
monitorList.onclick=async e=>{
  const item=monitored[e.target.dataset.open];if(!item)return;
  try{
    if(actualizationApi)item.history=await vectorApi.request('/prices/items/'+item.id+'/history');
    refreshItems=[JSON.parse(JSON.stringify(item))];showMonitor();
  }catch(err){notice(err.message)}
};

function renderRefreshItems(){
  const categoryOptions=(window.vectorCategories?.()||['Запчасти KUKA','Оборудование','Канцелярия','Мебель','Оргтехника','Инструменты','Другое']);
  refreshRoot.innerHTML=refreshItems.map((item,index)=>{const categories=[...new Set([...categoryOptions,item.category].filter(Boolean))];return `<article class="refresh-item" data-refresh-id="${escRefresh(item.id)}"><div class="refresh-item-head"><span class="refresh-number">${String(index+1).padStart(2,'0')}</span><strong>Позиция ${index+1}</strong><button type="button" class="remove-refresh-item" data-remove-item="${escRefresh(item.id)}">Удалить</button></div><div class="refresh-item-fields"><label>Наименование позиции<input data-field="name" value="${escRefresh(item.name)}" placeholder="Например, подшипник KUKA KR C4" /></label><label>Категория<select data-field="category">${categories.map(category=>`<option ${item.category===category?'selected':''}>${escRefresh(category)}</option>`).join('')}</select></label></div><label>Период проверки, дней <input class="vperiod" data-field="period" type="number" min="1" max="365" value="${escRefresh(item.period||1)}"></label><div class="refresh-links-head"><span>Ссылки и цены</span><button type="button" data-add-source="${escRefresh(item.id)}" >＋ Добавить ссылку <small>${item.sources.length}</small></button></div><div class="refresh-sources">${item.sources.map((source,i)=>`<div class="refresh-source"><span class="source-index">${i+1}</span><input data-source-url="${i}" type="url" value="${escRefresh(source.url)}" placeholder="https://сайт-поставщика.ru/товар" aria-label="Ссылка ${i+1}"/><input data-source-price="${i}" type="number" min="0" step="0.01" value="${escRefresh(source.price)}" placeholder="Цена, ₽" aria-label="Цена ${i+1}"/><button type="button" data-remove-source="${i}" aria-label="Удалить ссылку" ${item.sources.length<=1?'disabled':''}>×</button></div>`).join('')}</div></article>`;}).join('');
  refreshRoot.querySelectorAll('.refresh-item').forEach(card=>{
    const item=refreshItems.find(x=>String(x.id)===card.dataset.refreshId);
    if(actualizationApi){
      item.sources.forEach((source,index)=>{
        if(!source.id)return;
        const button=document.createElement('button');
        button.type='button';button.className='secondary-button';
        button.textContent='Проверить цену на '+new URL(source.url).hostname+' (ссылка '+(index+1)+')';
        button.onclick=async()=>{
          const saved=monitored.find(x=>x.id===item.id);
          if(JSON.stringify(saved)!==JSON.stringify(item))return notice('Сначала сохраните изменения');
          button.disabled=true;
          try{
            const point=await vectorApi.request(`/prices/items/${item.id}/check/${source.id}`,{method:'POST'});
            const target=saved.sources.find(x=>x.id===source.id);
            if(!target||target.url!==point.source_url)return;
            target.price=point.amount;
            saved.history.push(point);
            if(refreshItems[0]===item){
              source.price=point.amount;
              item.history.push(point);
              showMonitor();
            }
          }catch(err){notice(err.message)}
          finally{button.disabled=false}
        };
        card.append(button);
      });
    }
    card.querySelectorAll('[data-field]').forEach(input=>input.addEventListener('change',()=>{item[input.dataset.field]=input.value;}));
    card.querySelectorAll('[data-source-url]').forEach(input=>input.addEventListener('change',()=>{const source=item.sources[Number(input.dataset.sourceUrl)];
      if(source.url!==input.value.trim()){
        source.url=input.value.trim();source.price='';source.id=null;
        card.querySelectorAll('[data-source-price]')[Number(input.dataset.sourceUrl)].value='';
      }}));
    card.querySelectorAll('[data-source-price]').forEach(input=>input.addEventListener('change',()=>{item.sources[Number(input.dataset.sourcePrice)].price=input.value;}));
  });
}
function addRefreshItem(){priorItem=refreshItems;createDialog.append(editor);createDialog.showModal();refreshItems=[];refreshItems.push({period:1,id:`local-${Date.now()}-${Math.random().toString(16).slice(2,7)}`,name:'',category:'Запчасти KUKA',sources:[{url:'',price:''}],history:[]});showMonitor();refreshRoot.querySelector('input').focus();}
document.getElementById('addRefreshItem').addEventListener('click',addRefreshItem);
refreshRoot.addEventListener('click',async event=>{
  const add=event.target.closest('[data-add-source]');const delSource=event.target.closest('[data-remove-source]');const delItem=event.target.closest('[data-remove-item]');
  if(add){const item=refreshItems.find(x=>String(x.id)===add.dataset.addSource);if(item){item.sources.push({url:'',price:''});persistRefresh();}return;}
  if(delSource){const item=refreshItems.find(x=>String(x.id)===delSource.closest('.refresh-item').dataset.refreshId);if(item&&item.sources.length>1)item.sources.splice(Number(delSource.dataset.removeSource),1);persistRefresh();return;}
  if(delItem){if(!await ask('Удалить позицию вместе с историей?',[],'Удалить'))return;const item=refreshItems.find(x=>String(x.id)===delItem.dataset.removeItem);if(actualizationApi&&Number.isInteger(Number(item?.id))){try{await vectorApi.request(`/prices/items/${item.id}`,{method:'DELETE'});}catch(error){notice(error.message||'Не удалось удалить позицию');return;}}monitored=monitored.filter(x=>x.id!==item.id);refreshItems=refreshItems.filter(x=>String(x.id)!==delItem.dataset.removeItem);persistRefresh();}
});

function formatRefreshMoney(value,currency='RUB'){return new Intl.NumberFormat('ru-RU',{style:'currency',currency,maximumFractionDigits:2}).format(value);}
function buildGraph(history){
  const series=new Map();
  history.forEach(point=>{const key=point.source_url;const list=series.get(key)||[];list.push({date:new Date(point.observed_at),amount:Number(point.amount)});series.set(key,list);});
  const valid=[...series.values()].flat().filter(point=>Number.isFinite(point.amount));
  if(!valid.length)return '<p class="empty-responses">Для графика пока нет сохранённых наблюдений.</p>';
  const width=760,height=220,pad={left:58,right:20,top:18,bottom:40};
  let min=Math.min(...valid.map(x=>x.amount)),max=Math.max(...valid.map(x=>x.amount));if(min===max){min*=.95;max*=1.05;if(min===max)max=min+1;}
  const times=valid.map(x=>x.date.getTime()),tMin=Math.min(...times),tMax=Math.max(...times);
  const x=value=>pad.left+(tMax===tMin?(width-pad.left-pad.right)/2:(value-tMin)/(tMax-tMin)*(width-pad.left-pad.right));
  const y=value=>pad.top+(max-value)/(max-min)*(height-pad.top-pad.bottom);
  const colors=['#3779d2','#ee8a32','#188766','#9466c8','#cf5364'];
  const grid=[0,1,2,3].map(i=>{const value=min+(max-min)*i/3,yy=y(value);return `<line x1="${pad.left}" y1="${yy}" x2="${width-pad.right}" y2="${yy}" stroke="#e9edf0"/><text x="${pad.left-8}" y="${yy+4}" text-anchor="end" font-size="10" fill="#86929d">${escRefresh(Math.round(value).toLocaleString('ru-RU'))}</text>`;}).join('');
  const paths=[...series.entries()].map(([url,points],index)=>{points.sort((a,b)=>a.date-b.date);const d=points.map((point,i)=>`${i?'L':'M'} ${x(point.date.getTime())} ${y(point.amount)}`).join(' ');const dots=points.map(point=>`<circle cx="${x(point.date.getTime())}" cy="${y(point.amount)}" r="3.5" fill="${colors[index%colors.length]}"><title>${escRefresh(point.date.toLocaleDateString('ru-RU'))}: ${escRefresh(formatRefreshMoney(point.amount))}</title></circle>`).join('');return `<path d="${d}" fill="none" stroke="${colors[index%colors.length]}" stroke-width="2.5"/>${dots}`;}).join('');
  const labels=[...series.keys()].map((url,index)=>`<span class="price-legend"><i style="background:${colors[index%colors.length]}"></i>${escRefresh(new URL(url).hostname)}</span>`).join('');
  const start=new Date(tMin).toLocaleDateString('ru-RU'),end=new Date(tMax).toLocaleDateString('ru-RU');
  return `<div class="price-history-chart"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="История цены по источникам">${grid}${paths}<text x="${pad.left}" y="${height-12}" font-size="10" fill="#86929d">${escRefresh(start)}</text><text x="${width-pad.right}" y="${height-12}" text-anchor="end" font-size="10" fill="#86929d">${escRefresh(end)}</text></svg><div class="price-legend-list">${labels}</div></div>`;
}
function renderPriceResults(results){
  const out=document.getElementById('refreshResult');
  if(!results.length){out.textContent='Добавьте название позиции, ссылки и внесите хотя бы одну цену.';return;}
  out.innerHTML=`<div class="result-summary"><div class="result-kicker">ОТЧЁТ ПО АКТУАЛИЗАЦИИ</div>${results.map(({item,quotes,history})=>{if(!quotes.length)return `<section class="price-result-item"><h3>${escRefresh(item.name)}</h3><p>Цены не сохранены. Проверьте ссылки и внесите цену вручную.</p></section>`;const average=quotes.reduce((sum,q)=>sum+q.price,0)/quotes.length;const best=quotes.reduce((current,next)=>next.price<current.price?next:current);return `<section class="price-result-item"><h3>${escRefresh(item.name)}</h3><div class="price-result-stats"><span>Средняя цена <b>${formatRefreshMoney(average)}</b></span><span>Лучшее предложение <b>${formatRefreshMoney(best.price)}</b></span><a href="${escRefresh(best.url)}" target="_blank" rel="noopener">${escRefresh(new URL(best.url).hostname)} ↗</a></div><h4>Ежедневная история цены по сайтам</h4>${buildGraph(history)}</section>`;}).join('')}<p class="result-disclaimer">Дата проверки и источник указаны в истории.</p></div>`;
}

async function saveActualizationToServer(){
  const results=[];
  for(const item of refreshItems){
    const previous=monitored.find(x=>x.id===item.id);
    const validSources=item.sources.filter(source=>httpUrl(source.url));
    if(!item.name.trim()||validSources.length<1)continue;
    if(validSources.length!==item.sources.length){notice(`Заполните корректные ссылки для «${item.name}»`);continue;}
    const payload={period:Number(item.period||1),name:item.name.trim(),category:item.category||'Другое',sources:item.sources.map(source=>({url:source.url.trim(),amount:Number(source.price)>0?Number(source.price):null,currency:'RUB'}))};
    const isId=Number.isInteger(Number(item.id));
    const saved=await vectorApi.request(isId?`/prices/items/${item.id}`:'/prices/items',{method:isId?'PUT':'POST',body:payload});
    item.id=saved.id;item.sources=saved.sources.map(source=>({id:source.id,url:source.url,price:source.amount??''}));
    const observations=saved.sources.filter(source=>Number(source.amount)>0&&!previous?.sources.some(old=>old.url===source.url&&Number(old.price)===Number(source.amount)&&previous.history?.some(h=>h.source_url===source.url))).map(source=>({source_url:source.url,amount:Number(source.amount),currency:source.currency||'RUB'}));
    if(observations.length)await vectorApi.request(`/prices/items/${saved.id}/observe`,{method:'POST',body:observations});
    const history=await vectorApi.request(`/prices/items/${saved.id}/history`);item.history=history;
    results.push({item,quotes:observations.map(entry=>({url:entry.source_url,price:entry.amount})),history});
  }
  saveActive();
}

document.getElementById('recheckPrices').addEventListener('click',async()=>{
  const active=refreshItems[0];
  if(!active?.name.trim()||!Number.isInteger(Number(active.period??1))||Number(active.period??1)<1||Number(active.period??1)>365||active.sources.some(s=>!httpUrl(s.url)||!(Number(s.price)>0))||new Set(active.sources.map(s=>httpUrl(s.url).href)).size!==active.sources.length){notice('Укажите название, период 1–365 дней, разные ссылки и цены больше нуля');return}

  if(actualizationApi){try{await saveActualizationToServer();}catch(error){notice(error.message||'Не удалось сохранить цены');}return;}
  const results=refreshItems.map(item=>{const quotes=item.sources.filter(source=>httpUrl(source.url)&&Number(source.price)>0).map(source=>({...source,price:Number(source.price)}));const now=new Date().toISOString();item.history=item.history||[];quotes.filter(q=>Number(item.history.filter(h=>h.source_url===q.url).at(-1)?.amount)!==q.price).forEach(q=>item.history.push({source_url:q.url,amount:q.price,observed_at:now}));return{item,quotes,history:item.history};}).filter(result=>result.quotes.length);
  saveActive();
});
function currentRows(items){
  const rows=[['Позиция','Категория','Сайт','Ссылка','Цена, ₽','Проверено (МСК)']];
  for(const item of items){
    for(const source of item.sources){
      const last=item.history?.filter(h=>h.source_url===source.url&&Number(h.amount)>0)
        .sort((a,b)=>Date.parse(b.observed_at)-Date.parse(a.observed_at))[0];
      const checked=source.last_checked_at||last?.observed_at;
      const price=Number(source.amount??source.price??last?.amount);
      if(!httpUrl(source.url)||!(price>0))continue;
      rows.push([item.name,item.category,new URL(source.url).hostname,source.url,price,
        checked?new Date(checked).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'}):'']);
    }
  }
  return rows;
}
async function downloadPrices(ids){
  try{
    const list=actualizationApi?await vectorApi.request('/prices/items'):monitored;
    const items=list.filter(x=>ids.has(String(x.id)));
    const rows=currentRows(items);
    if(items.length!==ids.size||rows.length===1)return notice('Обновите список позиций и проверьте цены');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(buildWorkbook(rows));
    link.download='Вектор-цены-'+summaryDay.format(new Date())+'.xlsx';
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }catch(err){notice(err.message)}
}
byId('multiExcel').onclick=()=>downloadPrices(new Set(selectedItems));
byId('exportExcel').onclick=()=>downloadPrices(new Set([String(refreshItems[0].id)]));
document.getElementById('exportPdf').addEventListener('click',()=>{
  const item=monitored.find(x=>x.id===refreshItems[0]?.id);
  if(!item)return;
  renderPriceResults([{item,quotes:item.sources.map(s=>({url:s.url,price:Number(s.price)})),history:item.history||[]}]);
  window.print();
});
function loadActualizationFromServer(){vectorApi.request('/prices/items').then(items=>{refreshItems=[];monitored=items.map(item=>({period:item.period,last:item.sources.map(s=>s.last_checked_at).filter(Boolean).sort().at(-1),id:item.id,name:item.name,category:item.category,sources:item.sources.map(source=>({id:source.id,url:source.url,price:source.amount??''})),history:[]}));showMonitor();}).catch(error=>notice(error.message||'Не удалось загрузить актуализацию'));}
if(actualizationApi){window.addEventListener('vector-auth-ready',loadActualizationFromServer);}
else showMonitor();
// Store the small Open XML parts in an uncompressed ZIP for offline export.
function workbookZip(parts){
  const encoder=new TextEncoder();
  const data=[],directory=[];
  let offset=0;
  function header(size,signature){
    const view=new DataView(new ArrayBuffer(size));
    view.setUint32(0,signature,true);
    return view;
  }
  for(const [path,xml] of Object.entries(parts)){
    const name=encoder.encode(path),bytes=encoder.encode(xml);
    let crc=0xffffffff;
    for(const byte of bytes){
      crc^=byte;
      for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    const local=header(30,0x04034b50);
    local.setUint16(4,20,true);
    local.setUint16(12,33,true);
    local.setUint32(14,~crc,true);
    local.setUint32(18,bytes.length,true);
    local.setUint32(22,bytes.length,true);
    local.setUint16(26,name.length,true);
    const central=header(46,0x02014b50);
    central.setUint16(4,20,true);
    new Uint8Array(central.buffer).set(new Uint8Array(local.buffer,4),6);
    central.setUint32(42,offset,true);
    directory.push(central.buffer,name);
    data.push(local.buffer,name,bytes);
    offset+=30+name.length+bytes.length;
  }
  const end=header(22,0x06054b50);
  end.setUint16(8,directory.length/2,true);
  end.setUint16(10,directory.length/2,true);
  end.setUint32(12,directory.reduce((n,x)=>n+x.byteLength,0),true);
  end.setUint32(16,offset,true);
  return new Blob([...data,...directory,end.buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function buildWorkbook(rows){
  const base='http://schemas.openxmlformats.org';
  const ns=base+'/spreadsheetml/2006/main';
  const rel=base+'/officeDocument/2006/relationships';
  const mime='application/vnd.openxmlformats-officedocument.spreadsheetml';
  const relationships=entries=>`<Relationships xmlns="${base}/package/2006/relationships">${entries.map(([type,target],i)=>`<Relationship Id="rId${i+1}" Type="${rel}/${type}" Target="${target}"/>`).join('')}</Relationships>`;
  const cols=[40,28,30,65,18,26].map((width,i)=>`<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join('');
  const content=rows.map((row,i)=>`<row r="${i+1}" ht="23" customHeight="1">${row.map((value,j)=>{
    const address=String.fromCharCode(65+j)+(i+1);
    if(typeof value==='number')return `<c r="${address}" s="2"><v>${value}</v></c>`;
    const text=escRefresh(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
    return `<c r="${address}" t="inlineStr" s="${i?0:1}"><is><t>${text}</t></is></c>`;
  }).join('')}</row>`).join('');
  return workbookZip({
    '[Content_Types].xml':`<Types xmlns="${base}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${mime}.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}.worksheet+xml"/></Types>`,
    '_rels/.rels':relationships([['officeDocument','xl/workbook.xml']]),
    'xl/workbook.xml':`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Актуальные цены" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':relationships([['worksheet','worksheets/sheet1.xml'],['styles','styles.xml']]),
    'xl/styles.xml':`<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2356BC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" numFmtId="4" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml':`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${content}</sheetData><autoFilter ref="A1:F${rows.length}"/></worksheet>`
  });
}
