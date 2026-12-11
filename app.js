(()=>{'use strict';
const P=window.MOBILE_PLACES||[], $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={all:'M12 3 3 9l9 5 9-5-9-6Zm-9 12 9 5 9-5M3 12l9 5 9-5',nature:'m2 19 6-11 4 7 3-5 7 9H2Zm11-14h.01M16 5h3',food:'M5 3v7m3-7v7M3 3v6a3 3 0 0 0 6 0V3M6 12v9M18 3c-3 3-4 7-1 9h3V3h-2Zm2 9v9',walk:'M4 20V8l7-4v16M11 20V10l9-3v13M2 20h20M7 9v2m0 4v2m8-4v2m3-4v2',play:'m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z',heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',search:'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',close:'m6 6 12 12M6 18 18 6',info:'M12 11v6m0-10h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',compass:'m16 8-3 5-5 3 3-5 5-3ZM21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',fit:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5'};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]||paths.compass}"/></svg>`;
const G=[['全部','all','#245b49'],['看风景','nature','#477b64'],['吃点好的','food','#a86238'],['逛逛走走','walk','#79608b'],['特别体验','play','#3f7f96']];
let state={region:'全部地区',group:'全部',sub:'全部',query:'',favorites:false,unique:false,rated:false,drive:6,sort:'discover'},found=[...P],detailId=null,toastTimer,highlightedId=null;
const regions=['北京京郊','天津市区','天津滨海','天津蓟州','唐山','秦皇岛','保定·易县','白洋淀','石家庄·正定','张家口','承德','大同·应县'];
const priority=['guyaju','ucca-dune','qixin','yinhudong','cangyan','dulesi','national-maritime','yingxian-pagoda','tanzhe-houyuan','baipusi','binhai-library','tulin','huanghuacheng-water-wall','mingliu','datong-volcano'];
let favorites=new Set();try{const a=JSON.parse(localStorage.getItem('weekend-atlas-favorites-v1')||'[]');if(Array.isArray(a))favorites=new Set(a.filter(x=>typeof x==='string'))}catch{}
const countFavorites=()=>P.filter(p=>favorites.has(p.id)).length;
const url=u=>/^https:\/\//.test(u||'')?u:'';
const photo=p=>p.photo?.url||'';
const countText=r=>r.countLabel||String(r.count||0);
const ratingHTML=p=>p.review?.score?`<p class="rating-line"><strong>${p.review.score.toFixed(1)}<small>/5</small></strong><span>${esc(p.review.platform)} · ${esc(countText(p.review))}条点评</span>${p.review.count<30?'<span class="sample">样本少</span>':''}</p>`:'<p class="rating-line">评分待核实</p>';
const map=L.map('map',{zoomControl:false,minZoom:5,maxZoom:15,zoomSnap:.25,preferCanvas:true}).setView([40,116.5],6.25);
L.control.zoom({position:'bottomright'}).addTo(map);map.attributionControl.setPrefix('');
L.geoJSON(window.ATLAS_LAND,{interactive:false,style:{stroke:false,fillColor:'#e9eedf',fillOpacity:1}}).addTo(map);
L.geoJSON(window.ATLAS_REGIONS,{interactive:false,style:f=>({color:'#c9d5bf',weight:.7,fillColor:f.properties.name==='北京市'?'#d4dfc2':'#e9eedf',fillOpacity:1})}).addTo(map);
map.attributionControl.addAttribution('<a href="https://datav.aliyun.com/portal/school/atlas/area_selector" target="_blank" rel="noopener">DataV.GeoAtlas</a>');
[['河北',39.5,116.5],['山西',39.1,112.8],['内蒙古',42,115],['渤海',38.7,119]].forEach(([name,lat,lng])=>L.marker([lat,lng],{icon:L.divIcon({className:'region-label',html:esc(name),iconSize:[50,20]}),interactive:false,keyboard:false}).addTo(map));
L.marker([39.9042,116.4074],{icon:L.divIcon({className:'beijing',html:'<i></i>北京<small>出发点</small>',iconSize:[58,48],iconAnchor:[29,8]}),interactive:false,keyboard:false,zIndexOffset:1000}).addTo(map);

const pointLayer=L.layerGroup().addTo(map);
$('#search-icon').innerHTML=icon('search');$('#help-open').innerHTML=icon('info');$('#floating-map').innerHTML=icon('compass')+'<span>看地图</span>';$('#detail-close').innerHTML=icon('close');document.querySelectorAll('[data-close]').forEach(b=>{b.innerHTML=icon('close');b.onclick=()=>$('#'+b.dataset.close).close()});
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2400)}
function save(id){favorites.has(id)?favorites.delete(id):favorites.add(id);try{localStorage.setItem('weekend-atlas-favorites-v1',JSON.stringify([...favorites]))}catch{toast('当前浏览器不能保存，请导出备份。')}if(detailId)renderDetail(detailId);apply(false)}
function groupUI(){
 $('#groups').innerHTML=G.map(([name,i,c])=>`<button class="group" data-group="${name}" aria-pressed="${state.group===name}">${icon(i)}<span>${name==='全部'?'全部玩法':name}</span></button>`).join('');
 const subs=state.group==='全部'?[]:[...new Set(P.filter(p=>p.groups.includes(state.group)).flatMap(p=>p.subtypes))];
 $('#subtypes').hidden=!subs.length;$('#subtypes').innerHTML=['全部',...subs].map(s=>`<button data-sub="${s}" aria-pressed="${state.sub===s}">${s==='全部'?'全部子类':s}</button>`).join('');
 const matched=filtered(true);
 $('#regions').innerHTML=['全部地区',...regions].map(r=>`<button class="region-choice" data-region="${r}" aria-pressed="${state.region===r}"><span>${r}</span><small>${matched.filter(p=>r==='全部地区'||p.region===r).length}处</small></button>`).join('');
 $('#region-select').innerHTML=['全部地区',...regions].map(r=>`<option value="${r}" ${state.region===r?'selected':''}>${r}</option>`).join('');
}
function filtered(ignoreRegion=false){
 const list=P.filter(p=>(ignoreRegion||state.region==='全部地区'||p.region===state.region)&&(state.group==='全部'||p.groups.includes(state.group))&&(state.sub==='全部'||p.subtypes.includes(state.sub))&&(!state.unique||p.special)&&(!state.rated||p.review?.score)&&(!state.favorites||favorites.has(p.id))&&p.driveHours<=state.drive&&(!state.query||[p.name,p.area,p.city,p.region,p.pitch,p.special,p.group,...p.subtypes].join(' ').toLowerCase().includes(state.query.toLowerCase())));
 const rank=p=>priority.includes(p.id)?priority.indexOf(p.id):100+(!p.special?100:0)+p.driveHours;
 return list.sort((a,b)=>state.sort==='reviews'?(b.review?.count||0)-(a.review?.count||0):state.sort==='rating'?(b.review?.score||0)-(a.review?.score||0)||(b.review?.count||0)-(a.review?.count||0):state.sort==='distance'?a.driveHours-b.driveHours:rank(a)-rank(b));
}
function card(p){return `<article class="place-card" data-id="${p.id}"><div class="card-visual"><button class="photo-open" data-place="${p.id}" aria-label="查看${esc(p.name)}照片与详情"><img src="${photo(p)}" alt="${esc(p.name)}资料图" loading="lazy"></button><span class="photo-category">${icon(G.find(g=>g[0]===p.group)?.[1]||'walk')}${esc(p.subtypes[0])}</span><button class="save-card" data-save="${p.id}" aria-label="${favorites.has(p.id)?'取消收藏':'收藏'}${esc(p.name)}" aria-pressed="${favorites.has(p.id)}">${icon('heart')}</button></div><div class="card-body"><p class="card-meta">${esc(p.city)} · ${esc(p.area)}<span>约${esc(p.driveShort)}</span></p><button class="card-open" data-place="${p.id}"><h3 class="card-title">${esc(p.name)}</h3></button>${ratingHTML(p)}<p class="card-pitch">${esc(p.pitch)}</p>${p.statusNote?`<p class="warning">${esc(p.statusNote)}</p>`:''}${p.special?`<p class="feature-line">${icon('play')}<span>${p.caution?'谨慎选 · ':''}${esc(p.special)}</span></p>`:''}${p.review?.summary?`<p class="review-teaser">${esc(p.review.summary)}</p>`:''}<div class="card-bottom"><span class="card-tags">${p.subtypes.slice(0,2).map(esc).join(' / ')}</span><button class="locate-card" data-locate="${p.id}">${icon('compass')}看位置</button></div></div></article>`}
function apply(fit=true){
 found=filtered();if(highlightedId&&!found.some(p=>p.id===highlightedId))highlightedId=null;groupUI();$('#unique-toggle').setAttribute('aria-pressed',state.unique);$('#rated-toggle').setAttribute('aria-pressed',state.rated);$('#favorite-toggle').setAttribute('aria-pressed',state.favorites);$('#favorite-toggle').innerHTML=icon('heart')+`<span>想去${countFavorites()?' '+countFavorites():''}</span>`;
 $('#scope-label').textContent=state.query?'搜索结果':state.favorites?'想去的地方':state.region==='全部地区'?'所有去处':state.region;
 $('#result-count').textContent=`${found.length}处可选 · ${found.filter(p=>p.review?.score).length}处已核实评分`;
 $('#results').innerHTML=found.map(card).join('');$('#empty').hidden=!!found.length;
 $('#map-title').textContent=state.region==='全部地区'?'周边地点分布':state.region+' · 地点分布';$('#map-note').textContent=state.region==='全部地区'?'点地区名称，看看这一带':'点地名看详情 · 放大可看更多名称';
 document.body.dataset.results=found.length;document.body.dataset.region=state.region;document.body.dataset.ready='true';
 requestAnimationFrame(()=>{map.invalidateSize();if(fit)fitResults();renderLabels();renderPeek()});
}
function fitResults(){if(!found.length)return;const coords=found.map(p=>[p.lat,p.lng]);if(state.region==='全部地区')coords.push([39.9042,116.4074]);map.fitBounds(L.latLngBounds(coords),{paddingTopLeft:[18,20],paddingBottomRight:[20,35],maxZoom:found.length===1?11:10,animate:false})}
function setRegion(r){highlightedId=null;state.region=r;apply();$('#results').scrollTop=0}
function renderLabels(){
 const w=map.getSize().x,h=map.getSize().y;if(!w||!h)return;
 const root=$('#map-labels');root.innerHTML='';$('#leaders').innerHTML='';pointLayer.clearLayers();
 const overview=state.region==='全部地区'&&found.length>8&&!highlightedId;
 let nodes=overview?regions.map(r=>{const items=found.filter(p=>p.region===r);return items.length?{name:r,region:r,lat:items.reduce((a,p)=>a+p.lat,0)/items.length,lng:items.reduce((a,p)=>a+p.lng,0)/items.length,tone:'#245b49',cover:photo(items[0])}:null}).filter(Boolean):found.map(p=>({name:p.name,id:p.id,lat:p.lat,lng:p.lng,tone:G.find(g=>g[0]===p.group)?.[2]||'#245b49'}));
 const occupied=[{x:0,y:0,w:w,h:43},{x:0,y:h-34,w:w,h:34},{x:w-48,y:h-106,w:48,h:106}],overlap=(a,b)=>a.x<b.x+b.w+3&&a.x+a.w+3>b.x&&a.y<b.y+b.h+3&&a.y+a.h+3>b.y;
 for(const n of nodes){
 const pt=map.latLngToContainerPoint([n.lat,n.lng]);if(pt.x<0||pt.y<0||pt.x>w||pt.y>h)continue;
 if(n.id)L.circleMarker([n.lat,n.lng],{radius:4,color:'#fff',weight:1,fillColor:n.tone,fillOpacity:1}).on('click',()=>openDetail(n.id)).addTo(pointLayer);
 const displayName=overview?({'北京京郊':'京郊','天津市区':'天津','天津滨海':'滨海','天津蓟州':'蓟州','保定·易县':'保定','石家庄·正定':'石家庄','大同·应县':'大同'}[n.name]||n.name):n.name;
 const label=document.createElement('button');label.className='map-marker'+(n.id?' is-place':'')+(highlightedId===n.id?' is-selected':'');label.innerHTML=`${overview&&innerWidth>=1000?`<img src="${n.cover}" alt="">`:"<i></i>"}${esc(displayName)}`;label.style.setProperty('--tone',n.tone);label.dataset[n.id?'place':'region']=n.id||n.region;label.setAttribute('aria-label',(n.id?'查看':'筛选')+n.name);root.append(label);
 const pw=label.offsetWidth,ph=label.offsetHeight;
 const offsets=[[8,-ph/2],[-pw-8,-ph/2],[-pw/2,-ph-9],[-pw/2,9],[8,-ph-12],[-pw-8,-ph-12],[8,13],[-pw-8,13],[-pw/2,-ph-36],[-pw/2,37]];
 
 if(overview)for(const dy of [-45,45])for(const dx of [-35,0,35])offsets.push([dx-pw/2,dy-ph/2]);
 if(overview){const fallback=[];for(let y=46;y<h-ph-34;y+=ph+7)for(let x=5;x<w-pw-4;x+=8)fallback.push([x-pt.x,y-pt.y]);fallback.sort((a,b)=>Math.hypot(a[0]+pw/2,a[1]+ph/2)-Math.hypot(b[0]+pw/2,b[1]+ph/2));offsets.push(...fallback)}
 const pos=offsets.map(([x,y])=>({x:pt.x+x,y:pt.y+y,w:pw,h:ph})).find(a=>a.x>=4&&a.y>=4&&a.x+a.w<=w-4&&a.y+a.h<=h-30&&!occupied.some(b=>overlap(a,b)));
 if(!pos){label.remove();continue}occupied.push(pos);label.style.left=pos.x+'px';label.style.top=pos.y+'px';
 const dot=document.createElement('span');dot.className='map-dot';dot.style.cssText=`left:${pt.x-4}px;top:${pt.y-4}px;--tone:${n.tone}`;root.append(dot);
 const line=document.createElementNS('http://www.w3.org/2000/svg','line');line.setAttribute('x1',pt.x);line.setAttribute('y1',pt.y);line.setAttribute('x2',Math.max(pos.x,Math.min(pt.x,pos.x+pw)));line.setAttribute('y2',Math.max(pos.y,Math.min(pt.y,pos.y+ph)));$('#leaders').append(line);
 }
}
function renderDetail(id){const p=P.find(p=>p.id===id);if(!p)return;const related=(p.pairedIds||[]).map(id=>P.find(q=>q.id===id)).filter(Boolean);$('#detail-content').innerHTML=`<img class="detail-photo" src="${photo(p)}" alt="${esc(p.photo?.caption||p.name+'实景参考')}"><div class="detail-body"><div class="detail-category"><span>${esc(p.area)} / ${esc(p.subtypes[0])}</span><button class="save-detail" id="save-detail" aria-pressed="${favorites.has(id)}">${icon('heart')}${favorites.has(id)?'已想去':'想去'}</button></div><h2>${esc(p.name)}</h2><p class="detail-lead">${esc(p.pitch)}</p><dl class="facts"><div><dt>北京出发</dt><dd>约${esc(p.driveShort)}</dd></div><div><dt>适合停留</dt><dd>${esc(p.duration)}</dd></div><div><dt>适合季节</dt><dd>${p.season.map(esc).join(' / ')}</dd></div></dl>${p.special?`<p class="special-reason">特别在哪 · ${esc(p.special)}</p>`:''}${p.review?`<section class="review-note"><h3>评分与游客反馈</h3>${p.review.score?`<p class="review-score"><strong>${p.review.score}<small>/5</small></strong><span>${esc(p.review.platform)} · ${esc(countText(p.review))}条点评${p.review.count<30?' · 样本较少':''}</span></p>`:''}<p class="prose">${esc(p.review.summary)}</p><p class="review-fit">${esc(p.review.verdict)}</p><a href="${esc(url(p.review.url))}" target="_blank" rel="noopener">看原始评价 ↗</a><small class="review-date">2026.12.11 查询的平台快照，非实时评分</small></section>`:''}<h3>两个人可以这样玩</h3><p class="prose">${esc(p.plan)}</p><div class="season-note">${esc(p.seasonNote)}</div>${related.length?`<h3>附近还能看</h3><div class="nearby">${related.map(q=>`<button data-place="${q.id}">${esc(q.name)}</button>`).join('')}</div>`:''}<h3>出发前知道</h3><p class="prose">${esc(p.practical)}</p><div class="detail-sources">玩法为规划建议，未替你核实具体日期的余票、道路和天气。<br>${url(p.sourceUrl)?`<a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">查看地点资料</a>`:''} · ${url(p.photo?.page)?`<a href="${esc(p.photo.page)}" target="_blank" rel="noopener">照片原出处</a>`:''}<br>${esc(p.photo?.credit)} ${esc(p.photo?.license)}<br>${esc(p.photo?.caption)}<br>照片非当天实况 · 资料核对 2026.12.11</div></div>`;$('#save-detail').onclick=()=>save(id)}
function openDetail(id){detailId=id;renderDetail(id);if(!$('#detail').open)$('#detail').showModal();$('#detail-content').scrollTop=0;$('#detail-close').focus({preventScroll:true})}
$('#detail-close').onclick=()=>$('#detail').close();$('#detail').addEventListener('close',()=>{detailId=null});

document.addEventListener('click',event=>{const b=event.target.closest('[data-place]'),r=event.target.closest('[data-region]'),s=event.target.closest('[data-save]'),loc=event.target.closest('[data-locate]');if(loc)locate(loc.dataset.locate);else if(s)save(s.dataset.save);else if(b)openDetail(b.dataset.place);else if(r)setRegion(r.dataset.region)});
$('#groups').onclick=e=>{const b=e.target.closest('[data-group]');if(!b)return;state.group=b.dataset.group;state.sub='全部';apply()};$('#subtypes').onclick=e=>{const b=e.target.closest('[data-sub]');if(!b)return;state.sub=b.dataset.sub;apply()};
$('#unique-toggle').onclick=()=>{state.unique=!state.unique;apply()};$('#rated-toggle').onclick=()=>{state.rated=!state.rated;apply()};$('#region-select').onchange=e=>setRegion(e.target.value);$('#drive-select').onchange=e=>{state.drive=Number(e.target.value);apply()};$('#sort').onchange=e=>{state.sort=e.target.value;apply(false)};
$('#fit').onclick=()=>{highlightedId=null;state.region='全部地区';apply()};$('#map-toggle').onclick=()=>{const hidden=$('.map-column').classList.toggle('collapsed');$('#map-toggle').textContent=hidden?'展开地图':'收起地图';$('#map-toggle').setAttribute('aria-expanded',!hidden);if(!hidden)requestAnimationFrame(()=>{map.invalidateSize();fitResults();renderLabels()})};
const reset=()=>{highlightedId=null;state={region:'全部地区',group:'全部',sub:'全部',query:'',favorites:false,unique:false,rated:false,drive:6,sort:'discover'};$('#search').value='';$('#drive-select').value='6';$('#sort').value='discover';apply()};$('#reset').onclick=reset;$('#clear').onclick=reset;
let searchTimer;$('#search').oninput=e=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{state.query=e.target.value.trim();apply()},180)};
$('#favorite-toggle').onclick=()=>{const f=!state.favorites;reset();state.favorites=f;apply()};$('#help-open').onclick=()=>$('#help-dialog').showModal();
$('#export').onclick=()=>{const data={format:'beijing-weekend-favorites-v1',savedAt:new Date().toISOString(),places:P.filter(p=>favorites.has(p.id)).map(p=>({id:p.id,name:p.name}))};const a=document.createElement('a');const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=u;a.download='周末想去清单.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
$('#import').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>100000)throw Error();const data=JSON.parse(await file.text());if(data.format!=='beijing-weekend-favorites-v1'||!Array.isArray(data.places))throw Error();for(const x of data.places)if(P.some(p=>p.id===x.id))favorites.add(x.id);localStorage.setItem('weekend-atlas-favorites-v1',JSON.stringify([...favorites]));apply(false);toast('已合并想去清单')}catch{toast('请选择这张地图导出的收藏文件')}e.target.value=''};
function renderPeek(){const p=P.find(p=>p.id===highlightedId);$('#map-peek').hidden=!p;if(!p)return;$('#map-peek').innerHTML=`<button data-place="${p.id}"><img src="${photo(p)}" alt=""><span><strong>${esc(p.name)}</strong><small>${esc(p.area)} · ${p.review?.score?p.review.score+'/5':'评分待核实'}</small></span><b>查看详情</b></button>`}
function locate(id){const p=P.find(p=>p.id===id);if(!p)return;highlightedId=id;state.region=p.region;$('.map-column').classList.remove('collapsed');$('#map-toggle').textContent='收起地图';$('#map-toggle').setAttribute('aria-expanded','true');apply(false);requestAnimationFrame(()=>{map.invalidateSize();map.setView([p.lat,p.lng],9,{animate:false});renderLabels();renderPeek();if(innerWidth<1000)$('.map-column').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})})}
$('#floating-map').onclick=()=>{$('.map-column').classList.remove('collapsed');$('#map-toggle').textContent='收起地图';$('#map-toggle').setAttribute('aria-expanded','true');map.invalidateSize();fitResults();$('.map-column').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})};
new IntersectionObserver(([entry])=>{$('#floating-map').classList.toggle('visible',!entry.isIntersecting)},{threshold:0}).observe($('.map-column'));
map.on('move zoom resize',renderLabels);new ResizeObserver(()=>{map.invalidateSize();fitResults();renderLabels()}).observe($('.map-wrap'));apply();
})();
