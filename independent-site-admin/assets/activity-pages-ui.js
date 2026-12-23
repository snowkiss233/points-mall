const ActivityPagesUI=(()=>{
 let keyword='',statusFilter='',editorId='',sectionSeq=0,slideSeq=0,boardSeq=0,editorAssets={},activeTemplateId='',previewSlides=[];
 const pageData=()=>db.activityPages||[],templateData=()=>db.activityTemplates||[],activities=()=>db.fortuneActivities||[],taskList=()=>db.taskActivities||[],lotteryList=()=>db.lotteryActivities||[];
 const h=esc;
 const statusBadge=status=>`<span class="badge ${status==='启用'?'good':'muted'}">${h(status)}</span>`;
 const productTitle=id=>ActivityPages.productName(db,id);
 const findProduct=id=>(db.products||[]).find(p=>p.uid===id);
 const isAvailableProduct=id=>Boolean((db.products||[]).find(p=>p.uid===id&&p['状态']==='上架'&&p['商品类型']!=='组合商品'));
 const calcDiscount=(price,original)=>original>price&&original>0?Math.round((1-price/original)*100):0;
 function renderPage(){return pages();}
 function head(title,desc,button=''){return `<div class="page-head"><div><h1>${title}</h1><p>${desc}</p></div><div class="btn-row">${button}</div></div>`;}
 function pages(){
  const rows=pageData().filter(row=>(!keyword||`${row.name} ${row.slug}`.toLowerCase().includes(keyword.toLowerCase()))&&(!statusFilter||row.status===statusFilter));
  $('#content').innerHTML=`${head('专题页管理','基于预设模板管理专题页内容、预览与发布。','<button class="btn primary" data-activity="new-page">＋ 新建专题页</button>')}<section class="panel activity-filter"><label class="field"><span>专题页名称</span><input data-activity-search value="${h(keyword)}" placeholder="搜索专题页"></label><label class="field"><span>专题页状态</span><select data-activity-status><option value="">全部状态</option>${['启用','停用'].map(x=>`<option ${statusFilter===x?'selected':''}>${x}</option>`).join('')}</select></label><button class="btn" data-activity="reset">重置</button></section><section class="panel"><div class="panel-title"><h3>专题页列表</h3><span class="muted">共 ${rows.length} 条</span></div><div class="table-wrap"><table><thead><tr><th>专题页名称</th><th>页面路径</th><th>使用模板</th><th>关联活动 / 拓展能力</th><th>状态</th><th>更新时间</th><th class="actions-cell">操作</th></tr></thead><tbody>${rows.map(row=>{
   const tpl=templateData().find(t=>t.id===row.templateId),linked=tpl?.layout==='fortune-bag'?activities().find(a=>a.id===row.fortuneActivityId):null;
   const linkedTask=tpl?.layout==='task-lottery'?taskList().find(t=>t.id===row.taskActivityId):null;
   const linkedLottery=tpl?.layout==='task-lottery'?lotteryList().find(l=>l.id===row.lotteryActivityId):null;
   const rankCount=(row.sections||[]).filter(s=>s.type==='ranking').length;
   const badges=[];
   if(row.bannerMode==='multiGame')badges.push(`多游戏 Banner (${(row.bannerSlides||[]).length}项)`);
   if(rankCount)badges.push(`排行榜区 ×${rankCount}`);
   const linkedCell=tpl?.layout==='fortune-bag'
    ?(linked?`<strong>${h(linked.name)}</strong><small class="muted" style="display:block">${h(linked.status)} · ${linked.prizes.length} 个奖品</small>`:'<span class="muted">未关联 / 已删除</span>')
    :tpl?.layout==='task-lottery'
     ?`<strong>任务：${h(linkedTask?.name||'未关联')}</strong><small class="muted" style="display:block">抽奖：${h(linkedLottery?.name||'未配置')}</small>`
     :(badges.length?badges.map(b=>`<span class="badge info">${h(b)}</span>`).join(' '):'<span class="muted">—</span>');
   return `<tr><td><strong>${h(row.name)}</strong></td><td>/activity/${h(row.slug)}</td><td>${h(tpl?.name||'模板已删除')}</td><td>${linkedCell}</td><td>${statusBadge(row.status)}</td><td>${h(row.updatedAt)}</td><td class="actions-cell"><button class="link-btn" data-activity="preview" data-id="${h(row.id)}">预览</button><button class="link-btn" data-activity="edit" data-id="${h(row.id)}">编辑</button>${row.status==='启用'?`<button class="link-btn" data-activity="toggle-status" data-id="${h(row.id)}">停用</button>`:`<button class="link-btn" data-activity="toggle-status" data-id="${h(row.id)}">启用</button>`}<button class="link-btn danger" ${row.status==='启用'?'disabled title="请先停用专题页，再删除"':''} data-activity="delete" data-id="${h(row.id)}">删除</button></td></tr>`;
  }).join('')||'<tr><td colspan="7" class="empty">暂无专题页，可从预设模板创建。</td></tr>'}</tbody></table></div></section>`;
 }

 function rankingListHtml(ids){
  if(!ids.length)return '<div class="ranking-empty">尚未选择商品（最多 10 条，按以下顺序展示 TOP 1～10）</div>';
  return ids.map((id,idx)=>{
   const prod=findProduct(id),unavailable=!isAvailableProduct(id);
   return `<div class="ranking-item-chip ${unavailable?'unavailable':''}" data-rank-product="${h(id)}"><span class="ranking-num">${idx+1}</span><span class="ranking-name" title="${h(prod?prod['商品名称']:'商品已删除')}">${h(prod?prod['商品名称']:'商品已删除')}${unavailable?'（已下架/不可用）':''}</span><span class="ranking-item-ops"><button type="button" class="mini-op" data-activity="rank-up" ${idx===0?'disabled':''} title="上移">↑</button><button type="button" class="mini-op" data-activity="rank-down" ${idx===ids.length-1?'disabled':''} title="下移">↓</button><button type="button" class="mini-op danger" data-activity="rank-remove" title="移除">×</button></span></div>`;
  }).join('');
 }

 function rankingBoardCard(board,index){
  const ids=(board.productIds||[]).slice(0,10);
  return `<div class="ranking-board-card" data-ranking-board="${h(board.id||'board-'+(++boardSeq))}" data-product-ids="${h(JSON.stringify(ids))}"><div class="ranking-board-head"><strong>排行榜 ${index+1}</strong><span class="muted" data-board-count>${ids.length} / 10 件</span></div><label class="field"><span>榜单标题 *</span><input data-board-title value="${h(board.title||'')}" maxlength="30" placeholder="例如：本周热销 TOP 榜"></label><div class="ranking-board-picker"><span class="muted">上榜商品 *（按顺序排名）</span><button type="button" class="btn small" data-activity="pick-ranking-products">选择商品</button></div><div class="ranking-item-list" data-ranking-list>${rankingListHtml(ids)}</div></div>`;
 }

 function sectionEditor(sections){
  return `<div class="activity-sections" data-sections>${sections.map((section,index)=>sectionRow({...section,order:section.order||index+1})).join('')}</div><div class="activity-section-actions"><details class="activity-add-menu"><summary class="btn small">＋ 添加区域</summary><div class="activity-add-menu-options"><button type="button" data-activity="add-section">商品分区</button><button type="button" data-activity="add-product-card">单商品卡片</button><button type="button" data-activity="add-ranking">商品排行榜</button></div></details></div>`;
 }

 function sectionRow(section){
  const kind=section.type==='ranking'?'ranking':(['singleProduct','game'].includes(section.type)?'singleProduct':'products');
  if(kind==='ranking'){
   const layout=['single','double','triple'].includes(section.rankingLayout)?section.rankingLayout:'single',need=layout==='triple'?3:(layout==='double'?2:1),rawBoards=Array.isArray(section.boards)?section.boards:[];
   const defaultTitles=layout==='triple'?['人气热销榜','高分必玩榜','超值特惠榜']:(layout==='double'?['人气热销榜','高分必玩榜']:['本周热销 TOP 榜']);
   const boards=Array.from({length:need},(_,idx)=>({id:rawBoards[idx]?.id||'board-'+(++boardSeq),title:rawBoards[idx]?.title||defaultTitles[idx],productIds:Array.isArray(rawBoards[idx]?.productIds)?rawBoards[idx].productIds.slice(0,10):[]}));
   return `<div class="activity-section-row activity-ranking-row" data-section="${h(section.id||'section-'+(++sectionSeq))}" data-section-kind="ranking"><div class="inline ranking-top-bar"><label class="field order-field"><span>区域排序</span><input data-section-order type="number" min="1" step="1" required value="${h(section.order||1)}"></label><label class="field"><span>排行榜排布 *</span><select data-ranking-layout><option value="single" ${layout==='single'?'selected':''}>一行 1 个排行榜</option><option value="double" ${layout==='double'?'selected':''}>一行 2 个排行榜</option><option value="triple" ${layout==='triple'?'selected':''}>一行 3 个排行榜</option></select></label><label class="field"><span>点击商品后</span><select data-section-action><option value="detail" ${section.cardAction!=='quick-buy'?'selected':''}>跳转商品详情页</option><option value="quick-buy" ${section.cardAction==='quick-buy'?'selected':''}>在专题页拉起支付</option></select></label></div><div class="ranking-boards-grid ${layout}" data-ranking-boards>${boards.map((b,i)=>rankingBoardCard(b,i)).join('')}</div><div class="activity-section-remove-row"><button type="button" class="btn small danger" data-activity="remove-section">移除区域</button></div></div>`;
  }
  const ids=section.productIds||[];
  if(kind==='singleProduct')return `<div class="activity-section-row activity-single-product-row" data-section="${h(section.id||'section-'+(++sectionSeq))}" data-section-kind="singleProduct" data-product-ids="${h(JSON.stringify(ids.slice(0,1)))}"><div class="inline"><label class="field order-field"><span>区域排序</span><input data-section-order type="number" min="1" step="1" required value="${h(section.order||1)}"></label><div class="field"><span>展示商品 *</span><div class="product-picker-summary"><span data-product-summary>${ids.length?`已选 ${h(productTitle(ids[0]))}`:'尚未选择商品'}</span><button type="button" class="btn small" data-activity="pick-products" data-single="true">选择商品</button></div></div></div><div class="inline activity-game-options"><label class="field"><span>点击商品卡片后</span><select data-section-action><option value="detail" ${section.cardAction!=='quick-buy'?'selected':''}>跳转商品详情页</option><option value="quick-buy" ${section.cardAction==='quick-buy'?'selected':''}>在专题页拉起支付</option></select></label><p class="field-help">单商品卡片展示商品图片、名称、商品类型、平台、售价及原价/折扣；商品简介读取商品详情。</p></div><div class="activity-section-remove-row"><button type="button" class="btn small danger" data-activity="remove-section">移除区域</button></div></div>`;
  return `<div class="activity-section-row" data-section="${h(section.id||'section-'+(++sectionSeq))}" data-section-kind="products" data-product-ids="${h(JSON.stringify(ids))}"><div class="inline"><label class="field order-field"><span>区域排序</span><input data-section-order type="number" min="1" step="1" required value="${h(section.order||1)}"></label><label class="field"><span>分区标题</span><input data-section-title value="${h(section.title)}" maxlength="30" placeholder="例如：热门榜单"></label><label class="field"><span>卡片布局</span><select data-section-layout><option value="grid" ${section.layout==='carousel'?'':'selected'}>商品卡片网格</option><option value="carousel" ${section.layout==='carousel'?'selected':''}>横向商品卡片</option></select></label></div><div class="inline activity-game-options"><label class="field"><span>点击商品卡片后</span><select data-section-action><option value="detail" ${section.cardAction!=='quick-buy'?'selected':''}>跳转商品详情页</option><option value="quick-buy" ${section.cardAction==='quick-buy'?'selected':''}>在专题页拉起支付</option></select></label><div class="field"><span>商品卡片</span><div class="product-picker-summary"><span data-product-summary>${ids.length?`已选 ${ids.length} 件：${h(ids.map(productTitle).join('、'))}`:'尚未选择商品'}</span><button type="button" class="btn small" data-activity="pick-products">选择商品</button></div></div><div class="activity-section-remove-row"><button type="button" class="btn small danger" data-activity="remove-section">移除区域</button></div></div></div>`;
 }

 function assetField(name,title,detail,value='',fileName=''){
  const preview=value?`<img src="${h(value)}" alt="${h(title)}预览"><span>${h(fileName||'已上传素材')}</span><button type="button" class="link-btn danger" data-activity="clear-asset" data-name="${h(name)}">移除素材</button>`:'<span class="muted">尚未上传</span>';
  return `<div class="field span2 activity-asset-field"><span>${title}</span><input type="file" data-asset-field="${h(name)}" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"><small class="field-help">${detail}</small><div class="activity-asset-preview" data-asset-preview="${h(name)}">${preview}</div></div>`;
 }

 function bannerSlideRow(slide,index){
  const sid=slide.id||'slide-'+(++slideSeq),assetKey='slide:'+sid,pid=slide.productId||'';
  if(!editorAssets[assetKey])editorAssets[assetKey]={value:slide.image||'',name:slide.imageName||''};
  const imgVal=editorAssets[assetKey]?.value||'',imgName=editorAssets[assetKey]?.name||'';
  return `<div class="banner-slide-row" data-banner-slide="${h(sid)}" data-product-ids="${h(JSON.stringify(pid?[pid]:[]))}"><div class="banner-slide-head"><strong>游戏 Banner #${index+1}</strong><button type="button" class="link-btn danger" data-activity="remove-banner-slide">移除</button></div><div class="banner-slide-grid"><label class="field order-field"><span>排序 *</span><input data-slide-order type="number" min="1" step="1" required value="${h(slide.order||index+1)}"></label><div class="field"><span>关联商品 *</span><div class="product-picker-summary"><span data-product-summary>${pid?`已选 ${h(productTitle(pid))}`:'请选择商品'}</span><button type="button" class="btn small" data-activity="pick-slide-product">选择商品</button></div></div><label class="field"><span>点击后行为</span><select data-slide-action><option value="quick-buy" ${slide.cardAction!=='detail'?'selected':''}>在专题页拉起支付</option><option value="detail" ${slide.cardAction==='detail'?'selected':''}>跳转商品详情页</option></select></label></div><div class="inline" style="margin-top:10px"><label class="field"><span>Banner 主标题 *</span><input data-slide-title maxlength="24" required value="${h(slide.title||'')}" placeholder="例如：黑神话：悟空"></label><label class="field"><span>Banner 副标题</span><input data-slide-subtitle maxlength="36" value="${h(slide.subtitle||'')}" placeholder="例如：国产动作史诗 · 限时特惠"></label></div><div class="field activity-asset-field" style="margin-top:10px"><span>Banner 底图 *</span><input type="file" data-asset-field="${h(assetKey)}" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"><small class="field-help">JPG / PNG / WebP，≤ 1 MB，建议 1920 × 480 px</small><div class="activity-asset-preview" data-asset-preview="${h(assetKey)}">${imgVal?`<img src="${h(imgVal)}" alt="Banner 底图预览"><span>${h(imgName||'已上传素材')}</span><button type="button" class="link-btn danger" data-activity="clear-asset" data-name="${h(assetKey)}">移除素材</button>`:'<span class="muted">尚未上传</span>'}</div></div></div>`;
 }

 function bannerConfigSection(template,source={}){
  const isFortune=template?.layout==='fortune-bag',isTaskLottery=template?.layout==='task-lottery';
  const mode=!isFortune&&!isTaskLottery&&source.bannerMode==='multiGame'?'multiGame':'static';
  const slides=Array.isArray(source.bannerSlides)&&source.bannerSlides.length?source.bannerSlides:[{id:'slide-'+(++slideSeq),order:1,productId:'',image:'',imageName:'',cardAction:'quick-buy'}];
  if(isFortune||isTaskLottery)return `<div class="field span2" data-banner-config>${assetField('heroImage','主视觉 Banner 图片（选填）','JPG / PNG / WebP，≤ 1 MB，建议 1920 × 480 px',editorAssets.heroImage?.value||'',editorAssets.heroImage?.name||'')}</div>`;
  return `<div class="field span2 banner-config-wrap" data-banner-config><div class="banner-mode-bar"><label class="field"><span>顶部 Banner 类型 *</span><select name="bannerMode"><option value="static" ${mode==='static'?'selected':''}>静态主视觉图</option><option value="multiGame" ${mode==='multiGame'?'selected':''}>多游戏切换大图 Banner</option></select></label></div><div data-banner-static ${mode==='static'?'':'hidden'}>${assetField('heroImage','主视觉 Banner 图片 *','JPG / PNG / WebP，≤ 1 MB，建议 1920 × 480 px',editorAssets.heroImage?.value||'',editorAssets.heroImage?.name||'')}</div><div data-banner-multigame ${mode==='multiGame'?'':'hidden'}><div class="banner-slides-list" data-banner-slides>${slides.map((s,i)=>bannerSlideRow(s,i)).join('')}</div><div class="banner-slide-actions"><button type="button" class="btn small" data-activity="add-banner-slide">＋ 添加游戏 Banner</button><span class="muted">最多 6 项</span></div></div></div>`;
 }

 function openProductPicker(container,{single=false,maxCount=0,onConfirm=null}={}){
  const initial=JSON.parse(container.dataset.productIds||'[]');
  const selectedOrder=[...initial];
  const selected=new Set(initial);
  const allProducts=db.products.filter(product=>product['商品类型']!=='组合商品');
  const products=allProducts.filter(product=>product['状态']==='上架');
  const categories=[...new Set(products.map(product=>product['商品分类']||'未分类'))];
  const limitHint=single?'仅选择一个商品':(maxCount?`最多选择 ${maxCount} 件商品（按选择顺序排列，可在外侧调整名次）`:'');
  const id=modal('选择商品',`<div class="product-picker-toolbar"><label class="field"><span>搜索商品</span><input id="productPickerSearch" placeholder="输入商品名称或商品 ID"></label><label class="field"><span>商品分类</span><select id="productPickerCategory"><option value="">全部分类</option>${categories.map(category=>`<option>${h(category)}</option>`).join('')}</select></label><div class="product-picker-bulk">${single||maxCount?`<span class="muted">${h(limitHint)}</span>`:'<button type="button" class="btn small" id="productPickerSelectVisible">全选当前结果</button>'}<button type="button" class="link-btn" id="productPickerClear">清空已选</button></div></div><div class="product-picker-count" id="productPickerCount"></div><div class="product-picker-results" id="productPickerResults"></div>`,'<button class="btn" data-action="close">取消</button><button class="btn primary" id="productPickerConfirm">确认选择</button>',true);
  const updateCount=availableCount=>{
   $('#productPickerCount').textContent=`已选择 ${selected.size}${maxCount?` / ${maxCount}`:''} 件商品${availableCount!==undefined?` · 当前结果 ${availableCount} 件`:''}（仅上架非组合商品可新增选择）`;
  };
  const renderRows=()=>{
   const query=$('#productPickerSearch').value.trim().toLocaleLowerCase(),category=$('#productPickerCategory').value;
   const available=products.filter(product=>(!query||`${product['商品名称']} ${product['商品ID']}`.toLocaleLowerCase().includes(query))&&(!category||(product['商品分类']||'未分类')===category));
   const unavailableSelected=allProducts.filter(product=>selected.has(product.uid)&&product['状态']!=='上架'&&(!query||`${product['商品名称']} ${product['商品ID']}`.toLocaleLowerCase().includes(query))&&(!category||(product['商品分类']||'未分类')===category));
   const missingSelected=[...selected].filter(uid=>!allProducts.some(product=>product.uid===uid));
   const rows=[...available,...unavailableSelected];
   updateCount(available.length);
   $('#productPickerResults').innerHTML=rows.map(product=>`<label class="product-picker-option"><input type="checkbox" data-picker-product="${h(product.uid)}" data-picker-available="${product['状态']==='上架'}" ${selected.has(product.uid)?'checked':''}><span><strong>${h(product['商品名称'])}</strong><small>${h(product['商品ID'])} · ${h(product['商品分类']||'未分类')} · ${h(product['生效平台']||'')} · ${h(product['状态']||'')}</small></span><b>¥${Number(product['人民币售价']||0).toFixed(2)}</b></label>`).join('')+missingSelected.map(uid=>`<label class="product-picker-option"><input type="checkbox" data-picker-product="${h(uid)}" data-picker-available="false" checked><span><strong>商品已删除</strong><small>${h(uid)} · 已不可用，请移除</small></span></label>`).join('')||'<div class="empty">没有符合条件的商品</div>';
  };
  renderRows();
  $('#productPickerSearch').oninput=renderRows;
  $('#productPickerCategory').onchange=renderRows;
  $('#productPickerResults').onchange=event=>{
   const input=event.target.closest('[data-picker-product]');if(!input)return;
   const pid=input.dataset.pickerProduct;
   if(input.checked&&input.dataset.pickerAvailable!=='true'){input.checked=false;return toast('下架或已删除商品不能加入专题页',true);}
   if(input.checked&&single){
    selected.clear();selectedOrder.length=0;
    $$('#productPickerResults [data-picker-product]').forEach(item=>{if(item!==input)item.checked=false;});
   }
   if(input.checked&&maxCount&&!selected.has(pid)&&selected.size>=maxCount){
    input.checked=false;return toast(`每个排行榜最多选择 ${maxCount} 件商品`,true);
   }
   if(input.checked){selected.add(pid);if(!selectedOrder.includes(pid))selectedOrder.push(pid);}
   else{selected.delete(pid);const idx=selectedOrder.indexOf(pid);if(idx>=0)selectedOrder.splice(idx,1);}
   updateCount();
  };
  const selectAllBtn=$('#productPickerSelectVisible');
  if(selectAllBtn)selectAllBtn.onclick=()=>{$$('#productPickerResults [data-picker-product][data-picker-available="true"]').forEach(input=>{const pid=input.dataset.pickerProduct;selected.add(pid);if(!selectedOrder.includes(pid))selectedOrder.push(pid);input.checked=true;});updateCount();};
  $('#productPickerClear').onclick=()=>{selected.clear();selectedOrder.length=0;renderRows();};
  $('#productPickerConfirm').onclick=()=>{
   const nextIds=selectedOrder.filter(uid=>selected.has(uid));
   container.dataset.productIds=JSON.stringify(nextIds);
   if(onConfirm)onConfirm(nextIds);
   else container.querySelector('[data-product-summary]').textContent=single?(nextIds.length?`已选 ${productTitle(nextIds[0])}`:'尚未选择商品'):(nextIds.length?`已选 ${nextIds.length} 件：${nextIds.map(productTitle).join('、')}`:'尚未选择商品');
   closeModal(id);
  };
 }

 function assetPreview(name){
  const asset=editorAssets[name],host=$(`[data-asset-preview="${CSS.escape(name)}"]`);if(!host)return;
  const label=name.startsWith('slide:')?'Banner 展示大图':'主视觉';
  host.innerHTML=asset?.value?`<img src="${h(asset.value)}" alt="${label}预览"><span>${h(asset.name||'已上传素材')}</span><button type="button" class="link-btn danger" data-activity="clear-asset" data-name="${h(name)}">移除素材</button>`:'<span class="muted">尚未上传</span>';
 }

 function contentConfig(template,source={},sections=[]){
  if(template?.layout==='fortune-bag'){
   const activityId=source.fortuneActivityId||'',enabledList=activities().filter(a=>a.status==='启用'||(activityId&&a.id===activityId));
   return `<div class="activity-content-config span2" data-content-config><div class="form-section-title"><h3>关联福袋活动</h3><p>奖品、概率、购买规则和交换规则由福袋活动独立维护；支持多个专题页关联同一福袋活动（共享交换匹配池）。</p></div><label class="field span2"><span>福袋活动 *</span><select name="fortuneActivityId"><option value="">请选择已启用的福袋活动</option>${enabledList.map(a=>`<option value="${h(a.id)}" ${a.id===activityId?'selected':''} ${a.status!=='启用'?'disabled':''}>${h(a.name)}（${h(a.status)}） · ${a.prizes.length} 个奖品</option>`).join('')}</select><small class="field-help">仅展示「启用」状态的福袋活动。还没有可用活动？<a href="#${ROUTES.fortuneActivities}" target="_blank">前往福袋活动配置</a></small></label></div>`;
  }
  if(template?.layout==='task-lottery'){
   const taskId=source.taskActivityId||'',lotteryId=source.lotteryActivityId||'',cardAction=source.taskCardAction==='detail'?'detail':'quick-buy';
   const enabledTasks=taskList().filter(t=>t.status==='启用'||(taskId&&t.id===taskId));
   const enabledLotteries=lotteryList().filter(l=>l.status==='启用'||(lotteryId&&l.id===lotteryId));
   const chosenTask=taskList().find(t=>t.id===taskId);
   const taskPids=chosenTask?.metricConfig?.productIds||[];
   return `<div class="activity-content-config span2" data-content-config><div class="form-section-title"><h3>关联任务与抽奖活动</h3></div><div class="form-grid" style="margin-top:8px"><label class="field"><span>任务活动 *</span><select name="taskActivityId"><option value="">请选择任务活动</option>${enabledTasks.map(t=>`<option value="${h(t.id)}" ${t.id===taskId?'selected':''} ${t.status!=='启用'?'disabled':''}>${h(t.name)}（${(t.metricConfig?.productIds||[]).length} 件商品）</option>`).join('')}</select><small class="field-help"><a href="#${ROUTES.taskActivities}" target="_blank">前往任务活动配置</a></small></label><label class="field"><span>抽奖活动（选填）</span><select name="lotteryActivityId"><option value="">不关联抽奖活动</option>${enabledLotteries.map(l=>`<option value="${h(l.id)}" ${l.id===lotteryId?'selected':''} ${l.status!=='启用'?'disabled':''}>${h(l.name)}（${(l.prizes||[]).length} 项奖品）</option>`).join('')}</select><small class="field-help"><a href="#${ROUTES.lotteryActivities}" target="_blank">前往抽奖活动配置</a></small></label><label class="field"><span>任务商品点击后</span><select name="taskCardAction"><option value="quick-buy" ${cardAction!=='detail'?'selected':''}>在专题页拉起支付</option><option value="detail" ${cardAction==='detail'?'selected':''}>跳转商品详情页</option></select></label><div class="field"><span>关联任务商品</span><div class="product-picker-summary"><span data-tl-task-summary>${chosenTask?`已关联 ${taskPids.length} 件：${h(taskPids.map(productTitle).join('、'))}`:'—'}</span></div></div><label class="field span2"><span>活动规则（选填）</span><textarea name="rulesText" maxlength="3000" rows="4" placeholder="请输入专题活动规则，留空时客户端不展示规则区块">${h(source.rulesText||'')}</textarea></label></div></div>`;
  }
  return `<div class="activity-content-config span2" data-content-config><div class="form-section-title"><h3>商品配置</h3></div><div class="field span2">${sectionEditor(sections)}</div></div>`;
 }

 function editor(row=null){
  const source=row||{},templateId=source.templateId||templateData().find(t=>t.status==='启用')?.id,template=templateData().find(t=>t.id===templateId)||templateData()[0];
  const sections=(source.sections||(template?.layout==='fortune-bag'?[]:ActivityPages.copy(template?.sections||[]))).map((section,index)=>({...section,type:section.type==='game'?'singleProduct':section.type||'products',productIds:section.type==='game'?(section.productIds||[]).slice(0,1):section.productIds,order:section.order||index+1,cardAction:section.cardAction||'detail'}));
  activeTemplateId=templateId||'';
  editorAssets={heroImage:{value:source.heroImage||'',name:source.heroImageName||''}};
  for(const slide of (source.bannerSlides||[]))editorAssets['slide:'+slide.id]={value:slide.image||'',name:slide.imageName||''};
  editorId='activity-editor-'+Date.now();
  const body=`<form id="${editorId}" data-id="${h(source.id||'')}" class="activity-editor" novalidate><div class="form-grid"><div class="form-section-title"><h3>基础信息</h3></div><label class="field"><span>页面模板 *</span><div class="template-select-row"><select name="templateId">${templateData().filter(t=>t.status==='启用'||t.id===templateId).map(t=>`<option value="${h(t.id)}" ${t.id===templateId?'selected':''}>${h(t.name)}</option>`).join('')}</select><button type="button" class="btn small" data-activity="preview-selected-template">预览</button></div></label><label class="field"><span>专题页名称 *</span><input name="name" required maxlength="60" value="${h(source.name||'')}" placeholder="请输入专题页名称"></label><label class="field"><span>页面路径 *</span><div class="inline"><input name="slug" required pattern="[a-zA-Z0-9\\-]+" value="${h(source.slug||'')}" placeholder="event-name"></div></label><div class="form-section-title"><h3>Banner 与页面样式</h3></div>${bannerConfigSection(template,source)}<label class="field"><span>页面背景色号（选填）</span><input name="backgroundColor" value="${h(source.backgroundColor||'')}" maxlength="7" pattern="#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})" placeholder="#AABBCC"></label>${contentConfig(template,source,sections)}</div></form>`;
  modal(row?'编辑专题页':'新建专题页',body,`<button class="btn" data-action="close">取消</button><button class="btn" data-activity="preview-draft">预览效果</button><button class="btn primary" data-activity="save">保存</button>`,true);
 }

 function readEditor(){
  const form=$('#'+editorId),get=name=>form.elements.namedItem(name)?.value||'';
  const sections=[...form.querySelectorAll('[data-section]')].map(row=>{
   const kind=row.dataset.sectionKind||'products';
   if(kind==='ranking'){
    const rawLayout=row.querySelector('[data-ranking-layout]')?.value,rankingLayout=['single','double','triple'].includes(rawLayout)?rawLayout:'single';
    const boards=[...row.querySelectorAll('[data-ranking-board]')].map(b=>({
     id:b.dataset.rankingBoard,
     title:b.querySelector('[data-board-title]')?.value.trim()||'',
     productIds:JSON.parse(b.dataset.productIds||'[]').slice(0,10)
    }));
    return {id:row.dataset.section,type:'ranking',order:Number(row.querySelector('[data-section-order]')?.value),rankingLayout,cardAction:row.querySelector('[data-section-action]')?.value||'detail',boards};
   }
   return {id:row.dataset.section,type:kind,order:Number(row.querySelector('[data-section-order]')?.value),title:row.querySelector('[data-section-title]')?.value.trim()||'',layout:row.querySelector('[data-section-layout]')?.value||'grid',cardAction:row.querySelector('[data-section-action]')?.value||'detail',productIds:JSON.parse(row.dataset.productIds||'[]')};
  });
  const bannerMode=get('bannerMode')==='multiGame'?'multiGame':'static';
  const bannerSlides=[...form.querySelectorAll('[data-banner-slide]')].map(row=>{
   const sid=row.dataset.bannerSlide,asset=editorAssets['slide:'+sid]||{},pids=JSON.parse(row.dataset.productIds||'[]');
   return {id:sid,order:Number(row.querySelector('[data-slide-order]')?.value),productId:pids[0]||'',title:row.querySelector('[data-slide-title]')?.value.trim()||'',subtitle:row.querySelector('[data-slide-subtitle]')?.value.trim()||'',image:asset.value||'',imageName:asset.name||'',cardAction:row.querySelector('[data-slide-action]')?.value==='detail'?'detail':'quick-buy'};
  });
  const data={id:form.dataset.id||'',name:get('name').trim(),slug:get('slug').trim(),templateId:get('templateId'),bannerMode,bannerSlides,sections,fortuneActivityId:get('fortuneActivityId'),taskActivityId:get('taskActivityId'),lotteryActivityId:get('lotteryActivityId'),taskCardAction:get('taskCardAction')==='detail'?'detail':'quick-buy',rulesText:get('rulesText').trim()};
  data.backgroundColor=get('backgroundColor').trim();
  data.heroImage=editorAssets.heroImage?.value||'';
  data.heroImageName=editorAssets.heroImage?.name||'';
  return data;
 }

 function validate(data,skipProductAvailability=false,requireActiveFortune=false){
  if(!data.name||!data.slug||!data.templateId)return '请填写专题页名称、页面路径和页面模板';
  if(data.backgroundColor&&!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(data.backgroundColor))return '页面背景色号须为 HEX 格式，如 #AABBCC 或 #ABC';
  if(!/^[a-zA-Z0-9-]+$/.test(data.slug))return '页面路径仅支持英文字母、数字和连字符';
  if(pageData().some(row=>row.slug.toLowerCase()===data.slug.toLowerCase()&&row.id!==data.id))return '页面路径已被占用（不区分大小写）';
  if(pageData().some(row=>row.name.trim().toLocaleLowerCase()===data.name.trim().toLocaleLowerCase()&&row.id!==data.id))return '专题页名称已被占用';
  const selectedTemplate=templateData().find(row=>row.id===data.templateId);
  if(!selectedTemplate)return '所选模板不存在';
  const isFortune=selectedTemplate.layout==='fortune-bag',isTaskLottery=selectedTemplate.layout==='task-lottery';
  if(isFortune){
   const activity=activities().find(a=>a.id===data.fortuneActivityId);
   if(!activity)return '请选择已启用的福袋活动';
   if(activity.status!=='启用')return '仅支持关联启用状态的福袋活动，请先启用活动或更换关联';
   return '';
  }
  if(isTaskLottery){
   const task=taskList().find(t=>t.id===data.taskActivityId),lottery=data.lotteryActivityId?lotteryList().find(l=>l.id===data.lotteryActivityId):null;
   if(!task)return '请选择已启用的任务活动';
   if(task.status!=='启用')return '仅支持关联启用状态的任务活动';
   if(data.lotteryActivityId){
    if(!lottery)return '所选抽奖活动不存在';
    if(lottery.status!=='启用')return '仅支持关联启用状态的抽奖活动';
    if(task.rewardType==='LOTTERY_CHANCE'&&task.rewardConfig?.lotteryActivityId&&task.rewardConfig.lotteryActivityId!==lottery.id)return '所选任务奖励指向的抽奖活动与当前关联抽奖活动不一致，请核对';
   }
   return '';
  }
  const bannerMode=data.bannerMode==='multiGame'?'multiGame':'static';
  if(bannerMode==='static'){
   if(!data.heroImage)return '请上传主视觉 Banner 图片';
  }else{
   const slides=data.bannerSlides||[];
   if(!slides.length)return '多游戏切换大图 Banner 至少需配置 1 个游戏项';
   if(slides.length>6)return '多游戏切换大图 Banner 最多配置 6 个游戏项';
   const sOrders=slides.map(s=>Number(s.order));
   if(sOrders.some(o=>!Number.isInteger(o)||o<1))return 'Banner 排序须为大于 0 的整数';
   if(new Set(sOrders).size!==sOrders.length)return 'Banner 排序不能重复';
   if(slides.some(s=>!s.productId||!s.image||!s.title))return '请为每条游戏 Banner 填写主标题、上传底图并选择关联商品';
   if(!skipProductAvailability&&slides.some(s=>!isAvailableProduct(s.productId)))return 'Banner 关联商品已下架或不可用，请更换后再保存或启用';
  }
  if(!data.sections.length)return '至少保留一个内容区域';
  const orders=data.sections.map((section,index)=>section.order===undefined||section.order===null?index+1:Number(section.order));
  if(orders.some(order=>!Number.isInteger(order)||order<1))return '区域排序须为大于 0 的整数';
  if(new Set(orders).size!==orders.length)return '区域排序不能重复';
  for(const section of data.sections){
   if(section.type==='ranking'){
    const need=section.rankingLayout==='triple'?3:(section.rankingLayout==='double'?2:1),boards=section.boards||[];
    if(boards.length!==need)return `排行榜区域配置异常，应包含 ${need} 个排行榜`;
    for(const board of boards){
     if(!board.title||!(board.productIds||[]).length)return '请完善每个排行榜的标题及上榜商品';
     if(board.productIds.length>10)return '单个排行榜最多配置 10 件商品';
     if(!skipProductAvailability&&board.productIds.some(id=>!isAvailableProduct(id)))return '排行榜中包含已下架或不可用商品，请移除后再保存或启用';
    }
   }else if(['singleProduct','game'].includes(section.type)){
    if((section.productIds||[]).length!==1)return '请完善每个单商品卡片的商品配置';
    if(!skipProductAvailability&&!isAvailableProduct(section.productIds[0]))return '所选商品已下架或不可用，请移除后再保存或启用';
   }else{
    if(!section.title||!(section.productIds||[]).length)return '请完善每个商品分区的标题和商品配置';
    if(!skipProductAvailability&&section.productIds.some(id=>!isAvailableProduct(id)))return '所选商品已下架或不可用，请移除后再保存或启用';
   }
  }
  return '';
 }

 function save(){
  const data=readEditor(),old=pageData().find(row=>row.id===data.id),error=validate(data,false,old?.status==='启用');
  if(error)return toast(error,true);
  const time=ActivityPages.now(),saved={...old,...data,id:old?.id||'activity-'+Date.now().toString(36),status:old?.status==='启用'?'启用':'停用',createdAt:old?.createdAt||time,updatedAt:time,refs:old?.refs||{}};
  for(const name of ['buttonImage','buttonImageName','floatingImage','floatingImageName','startAt','endAt','heroTitle','heroSubtitle','backgroundImage','backgroundImageName','drawPrice','activityEndAt','purchaseLimit','exchangeLimit'])delete saved[name];
  if(saved.templateId!=='tpl-task-lottery')delete saved.rulesText;
  if(commit(old?'编辑专题页':'创建专题页',()=>{if(old)db.activityPages=db.activityPages.map(row=>row.id===old.id?saved:row);else db.activityPages.unshift(saved);})){
   closeModal($('#'+editorId).closest('.overlay').id);
   renderPage();
   toast('专题页已保存');
  }
 }

 function previewFortune(data,isTemplate,template,activity){const a=activity,prizes=(a?.prizes||[]).map((row,index)=>({...row,order:Number(row.order||index+1),product:db.products.find(p=>p.uid===row.productId),probability:Number(row.probability||0),displayProbability:Number(row.displayProbability??row.probability??0)})).filter(row=>row.product).sort((x,y)=>x.order-y.order),cycleDays=a?.countdownCycleDays||7,price=Number(a?.drawPrice||0),rules=a?.rulesText||'请先在福袋活动中配置规则。',limitCopy=a?.purchaseLimitType==='UNLIMITED'?'不限购买次数':`每位用户限购 ${h(a?.purchaseLimit||'—')} 次`,exchange=a?.exchange,pageBg=data.backgroundColor?`background:${h(data.backgroundColor)}`:'',heroBg=data.heroImage?`background-image:linear-gradient(90deg,#56250bc8,#6a230c44),url(&quot;${h(data.heroImage)}&quot;);background-size:cover;background-position:center`:'';const exchangeSection=exchange?.enabled?`<section class="fortune-exchange"><h2>福袋交换</h2><p>购买后可选择直接提取激活码，或在自中奖起 ${h(exchange.validDays||7)} 天内提交期望交换的目标游戏参与系统匹配；每位用户最多成功交换 ${h(exchange.maxExchanges)} 次（匹配中占用 1 次，主动取消或超时退还）。双向意向匹配成功后系统自动发放激活码且不可撤销；超过有效期仍未匹配时，系统将自动发放原奖品。</p><div class="fortune-exchange-demo">奖品交换匹配入口　·　单边匹配挂单与双边交换记录由独立业务流程管理${exchange.noticeText?`<span>交换须知预览：${h(exchange.noticeText.split('\n')[0])}</span>`:''}</div></section>`:'';const html=`<div class="fortune-preview" style="${pageBg}"><header class="fortune-preview-head"><b>YOPLAY</b><span>首页　商城　游戏　活动</span><span>登录 / 注册</span></header><section class="fortune-hero" style="${heroBg}"><div><small>限时活动 · 福袋抽选${a&&a.status!=='启用'?` · 关联活动当前${h(a.status)}`:''}</small><h1>${h(data.name||a?.name||'锦鲤焕游福袋')}</h1><p>${prizes.length} 款奖品可抽取 · 每 ${h(cycleDays)} 天轮询倒计时（营销展示）</p></div><div class="fortune-price">¥${price.toFixed(2)}<small> / 次</small></div><div class="fortune-countdown">本轮倒计时　${String(Math.max(0,cycleDays-1)).padStart(2,'0')}天 23时 59分 59秒</div></section><section class="fortune-prizes"><h2>✦ 活动奖品 ✦</h2><div class="fortune-prize-grid">${prizes.map(row=>{const product=row.product,cover=product['横图样式']||product['商品图片'];return `<article class="fortune-prize-card"><div class="fortune-prize-cover" ${cover?`style="background-image:url('${h(cover)}')"`:''}>${cover?'':`<span>${h(product['商品名称'])}</span>`}<b>${row.displayProbability}%</b></div><strong>${h(product['商品名称'])}</strong><small>${h(product['生效平台']||'数字商品')} · ${h(product['商品分类']||'游戏商品')}</small></article>`;}).join('')||'<p>该福袋活动未配置奖品</p>'}</div><button class="fortune-buy" type="button">立即购买福袋 · ¥${price.toFixed(2)} / 次</button><p class="fortune-limit">${limitCopy}　·　每个福袋获得 1 件随机奖品${a?.purchaseLimitType!=='UNLIMITED'&&a?.nonRepeatWithinLimit?'　·　限购范围内奖品不重复':''}</p></section>${exchangeSection}<section class="fortune-rules"><h2>活动规则</h2><div>${h(rules).replaceAll('\n','<br>')}</div></section></div>`;modal(isTemplate?'福袋模板预览':'福袋专题页预览',html,'<button class="btn" data-action="close">关闭预览</button>',true);}

 function renderMultiHeroStage(slide){
  const product=findProduct(slide.productId)||{};
  const price=Number(product['人民币售价']||0),original=Number(product['人民币原价']||0),discount=calcDiscount(price,original);
  const bgStyle=slide.image?`background-image:linear-gradient(90deg,rgba(14,15,20,.90) 0%,rgba(14,15,20,.46) 52%,rgba(14,15,20,.25) 100%),url(&quot;${h(slide.image)}&quot;)`:'';
  const ctaLabel=slide.cardAction==='detail'?'查看商品详情':'立即购买';
  return `<div class="ap-multi-hero-stage" style="${bgStyle}"><div class="ap-multi-hero-overlay"><div class="ap-multi-hero-tags"><span>${h(product['生效平台']||'Steam')}</span>${product['商品分类']?`<span>${h(product['商品分类'])}</span>`:''}<span class="dict-tag">字典控制切换间隔</span></div><h2>${h(product['商品名称']||'未关联商品')}</h2><div class="ap-multi-hero-price">${discount?`<b>-${discount}%</b>`:''}<strong>¥${price.toFixed(2)}</strong>${original>price?`<del>¥${original.toFixed(2)}</del>`:''}</div><button type="button" class="ap-multi-hero-cta" data-preview-card data-preview-action="${h(slide.cardAction||'quick-buy')}" data-preview-product="${h(slide.productId)}">${ctaLabel}</button></div></div>`;
 }

 function resolvePrizeImage(p){
  if(p?.image)return p.image;
  if(p?.prizeType==='PRODUCT'){const prod=findProduct(p.productId);return prod?.['横图样式']||prod?.['商品图片']||'';}
  return '';
 }
 function resolveTaskRewardAsset(task){
  const rc=task?.rewardConfig||{};
  if(rc.rewardImage)return rc.rewardImage;
  if(task?.rewardType==='PRODUCT'){const prod=findProduct(rc.productId);return prod?.['横图样式']||prod?.['商品图片']||'';}
  return '';
 }
 function previewTaskLottery(data,isTemplate,task,lottery){
  const pids=(task?.metricConfig?.productIds||[]).filter(isAvailableProduct);
  const rawPrizes=(lottery?.prizes||[]).slice().sort((a,b)=>Number(a.order||0)-Number(b.order||0));
  const prizes=lottery?Array.from({length:8},(_,i)=>rawPrizes[i]||{id:'pad-'+i,prizeType:'THANKS',label:'谢谢参与',shortLabel:'谢谢参与',image:'',probability:0,displayProbability:0,stockLimitType:'UNLIMITED',_placeholder:true}):[];
  const action=data.taskCardAction==='detail'?'detail':'quick-buy';
  const taskEnded=task&&task.status!=='启用';
  const pageBg=data.backgroundColor?`background:${h(data.backgroundColor)}`:'';
  const heroBg=data.heroImage?`background-image:linear-gradient(90deg,#121318cc,#12131855),url(&quot;${h(data.heroImage)}&quot;);background-size:cover;background-position:center`:'';
  window.__tlPreviewContext={task,lottery,prizes:rawPrizes};
  const lotteryHtml=lottery?`<section class="tl-preview-box"><div class="tl-preview-head"><h2>${h(lottery.name||'幸运九宫格')}（8 格，不足自动谢谢参与占位）</h2><span>剩余抽奖次数：<b id="tlPreviewChances">2</b> 次　<button type="button" class="link-btn" style="color:#ffd08a" data-tl-demo-wins>我的中奖记录</button></span></div><div class="tl-wheel-grid">${prizes.map(p=>{const img=resolvePrizeImage(p),typeName=TaskLottery.PRIZE_TYPES.find(x=>x.value===p.prizeType)?.label||p.prizeType;return `<div class="tl-wheel-cell"><div class="tl-wheel-thumb" ${img?`style="background-image:url('${h(img)}')"`:''}>${img?'':`<em>${h(typeName.slice(0,2))}</em>`}</div><span>${h(typeName)}</span><strong title="${h(p.label||'奖品')}">${h(p.shortLabel||p.label||'奖品')}</strong><small>${p._placeholder?'占位格':`展示概率 ${h(p.displayProbability??p.probability)}%${p.stockLimitType==='LIMITED'?` · 限量 ${h(p.stockLimit)} 件`:' · 兜底不限'}`}</small></div>`;}).join('')}</div><div style="text-align:center;margin-top:16px"><button type="button" class="btn primary" data-tl-demo-draw>立即抽奖（演示）</button></div></section>`:'';
  const rulesText=(data.rulesText||'').trim();
  const rulesHtml=rulesText?`<section class="tl-preview-box"><div class="tl-preview-head"><h2>活动规则</h2></div><div class="tl-rules-copy">${h(rulesText).replaceAll('\n','<br>')}</div></section>`:'';
  const html=`<div class="tl-preview" style="${pageBg}"><div class="activity-preview-top"><b>YOPLAY</b><span>首页　 商城　 游戏　 活动</span><span>176****2323</span></div><section class="tl-preview-hero" style="${heroBg}"><small>任务抽奖专题</small><h1>${h(data.name||task?.name||'冬日购游赢大奖')}</h1></section><div class="tl-preview-body">${taskEnded?'<div class="tl-task-ended-banner">当前任务活动已停用，不再发放新奖励。</div>':''}<section class="tl-preview-box"><div class="tl-preview-head"><h2>${h(task?.name||'任务活动')}</h2><span><button type="button" class="link-btn" style="color:#ffd08a" data-tl-demo-task-reward>查看任务奖励弹窗</button></span></div><div class="activity-preview-products">${pids.map(id=>{const p=findProduct(id);return p?`<article class="activity-product-card" data-preview-card data-preview-action="${h(action)}" data-preview-product="${h(id)}"><div class="activity-product-cover">${h(p['商品名称'].slice(0,18))}</div><b>${h(p['商品名称'])}</b><strong>¥${Number(p['人民币售价']||0).toFixed(2)}</strong><small>${action==='quick-buy'?'点击：专题页拉起支付':'点击：跳转商品详情页'}</small></article>`:'';}).join('')||'<div class="empty">该任务活动暂未配置有效上架商品</div>'}</div></section>${lotteryHtml}${rulesHtml}</div></div>`;
  modal(isTemplate?'任务抽奖模板预览':'任务抽奖专题页预览',html,'<button class="btn" data-action="close">关闭预览</button>',true);
 }

 function preview(data,template=false){
  const chosenTemplate=template?data:templateData().find(t=>t.id===data.templateId),isFortune=chosenTemplate?.layout==='fortune-bag',isTaskLottery=chosenTemplate?.layout==='task-lottery';
  if(isFortune){const activity=template?(activities().find(a=>a.status==='启用')||activities()[0]):activities().find(a=>a.id===data.fortuneActivityId);if(!template&&!activity)return toast('请先选择关联的福袋活动后再预览',true);return previewFortune(data,template,chosenTemplate,activity);}
  if(isTaskLottery){const task=template?(taskList().find(t=>t.status==='启用')||taskList()[0]):taskList().find(t=>t.id===data.taskActivityId),lottery=template?(lotteryList().find(l=>l.status==='启用')||lotteryList()[0]):(data.lotteryActivityId?lotteryList().find(l=>l.id===data.lotteryActivityId):null);if(!template&&!task)return toast('请先选择关联的任务活动后再预览',true);return previewTaskLottery(data,template,task,lottery);}
  const rawSections=(data.sections||[]).map((section,index)=>{
   if(section.type==='ranking'){
    const boards=(section.boards||[]).map(b=>({...b,productIds:(b.productIds||[]).filter(isAvailableProduct)})).filter(b=>b.productIds.length);
    return {...section,order:Number(section.order||index+1),boards};
   }
   return {...section,order:Number(section.order||index+1),productIds:(section.productIds||[]).filter(isAvailableProduct)};
  }).filter(s=>s.type==='ranking'?s.boards.length:s.productIds.length).sort((a,b)=>a.order-b.order);

  const isMultiBanner=!template&&data.bannerMode==='multiGame';
  const validSlides=isMultiBanner?(data.bannerSlides||[]).filter(s=>isAvailableProduct(s.productId)).sort((a,b)=>Number(a.order||0)-Number(b.order||0)):[];
  previewSlides=validSlides;
  let heroHtml='';
  if(isMultiBanner&&validSlides.length){
   heroHtml=`<div class="ap-multi-hero" data-preview-multi-hero><div data-preview-hero-stage>${renderMultiHeroStage(validSlides[0])}</div><aside class="ap-multi-hero-tabs">${validSlides.map((s,idx)=>{const p=findProduct(s.productId)||{};return `<button type="button" class="ap-hero-tab ${idx===0?'active':''}" data-preview-hero-tab="${idx}"><div><strong>${h(s.title||p['商品名称']||'商品')}</strong><small>${h(s.subtitle||`¥${Number(p['人民币售价']||0).toFixed(2)}`)}</small></div></button>`;}).join('')}</aside></div>`;
  }else{
   heroHtml=`<div class="activity-preview-hero">${data.heroImage?`<img src="${h(data.heroImage)}" alt="活动主视觉">`:`<div class="activity-preview-placeholder"><span>专题页主视觉</span></div>`}</div>`;
  }

  const background=data.backgroundColor?`background-color:${h(data.backgroundColor)}`:'';
  const renderRankingBoard=(board,action,compact)=>{
   return `<div class="ap-rank-board ${compact?'compact':''}"><div class="ap-rank-board-head"><h3>${h(board.title)}</h3><span>TOP ${board.productIds.length}</span></div><div class="ap-rank-rows">${board.productIds.map((pid,idx)=>{
    const p=findProduct(pid)||{},price=Number(p['人民币售价']||0),orig=Number(p['人民币原价']||0),disc=calcDiscount(price,orig);
    const rankCls=idx===0?'r1':idx===1?'r2':idx===2?'r3':'';
    if(compact){
     return `<article class="ap-rank-row compact" data-preview-card data-preview-action="${h(action)}" data-preview-product="${h(pid)}"><span class="ap-rank-badge ${rankCls}">${idx+1}</span><div class="ap-rank-meta"><strong>${h(p['商品名称']||'商品')}</strong><small>${h(p['生效平台']||'Steam')}${disc?` · -${disc}%`:''}</small></div><div class="ap-rank-price"><b>¥${price.toFixed(0)}</b></div></article>`;
    }
    return `<article class="ap-rank-row" data-preview-card data-preview-action="${h(action)}" data-preview-product="${h(pid)}"><span class="ap-rank-badge ${rankCls}">${idx+1}</span><div class="ap-rank-thumb">${h((p['绑定游戏类别']||p['商品名称']||'').slice(0,8))}</div><div class="ap-rank-meta"><strong>${h(p['商品名称']||'商品')}</strong><small>${h(p['生效平台']||'Steam')} · ${h(p['商品分类']||'游戏商品')}</small></div><div class="ap-rank-price">${disc?`<em>-${disc}%</em>`:''}${orig>price?`<del>¥${orig.toFixed(2)}</del>`:''}<b>¥${price.toFixed(2)}</b></div><span class="ap-rank-cta">${action==='quick-buy'?'立即购买':'查看详情'}</span></article>`;
   }).join('')}</div></div>`;
  };

  const singleProduct=section=>['singleProduct','game'].includes(section.type);
  const renderSection=(section,i)=>{
   if(section.type==='ranking'){
    const layout=['single','double','triple'].includes(section.rankingLayout)?section.rankingLayout:'single',isCompact=layout!=='single';
    return `<section id="preview-section-${i}" class="activity-preview-section ap-rank-section"><div class="ap-rank-grid ${layout}">${section.boards.map(b=>renderRankingBoard(b,section.cardAction||'detail',isCompact)).join('')}</div></section>`;
   }
   if(singleProduct(section)){const product=findProduct(section.productIds[0])||{},cover=product['横图样式']||product['商品图片']||'',platform=product['生效平台']||'平台信息',category=product['商品分类']||'',price=Number(product['人民币售价']||0),original=Number(product['人民币原价']||0),discount=calcDiscount(price,original),coverStyle=cover?`style="background-image:url(&quot;${h(cover)}&quot;)"`:'';return `<section id="preview-section-${i}" class="activity-preview-single-product" data-preview-card data-preview-action="${h(section.cardAction||'detail')}" data-preview-product="${h(section.productIds[0])}"><div class="activity-preview-product-cover" ${coverStyle}></div><div class="activity-preview-product-info"><h2>${h(product['商品名称']||'请选择商品')}</h2><div class="activity-preview-tags"><span>${h(platform)}</span>${category&&category!=='游戏本体'?`<span>${h(category)}</span>`:''}</div><div class="activity-preview-game-price">¥ ${price.toFixed(2)} ${original>price?`<del>¥ ${original.toFixed(2)}</del> ${discount?`<b>-${discount}%</b>`:''}`:''}</div><p>${h(product['商品详情']||product['商品子标题']||'商品介绍')}</p><div class="activity-preview-thumbs" aria-label="商品截图"><i class="shot shot-1" role="img" aria-label="游戏截图 1"></i><i class="shot shot-2" role="img" aria-label="游戏截图 2"></i><i class="shot shot-3" role="img" aria-label="游戏截图 3"></i></div></div></section>`;}
   return `<section id="preview-section-${i}" class="activity-preview-section"><h2>${h(section.title)}</h2><div class="activity-preview-products ${section.layout==='carousel'?'carousel':''}">${(section.productIds||[]).map(id=>{const product=findProduct(id);return product?`<article class="activity-product-card" data-preview-card data-preview-action="${h(section.cardAction||'detail')}" data-preview-product="${h(id)}"><div class="activity-product-cover">${h(product['商品名称'].slice(0,18))}</div><b>${h(product['商品名称'])}</b><strong>¥${Number(product['人民币售价']||0).toFixed(2)}</strong><small>${section.cardAction==='quick-buy'?'点击：专题页拉起支付':'点击：商品详情页'}</small></article>`:''}).join('')}</div></section>`;
  };
  const html=`<div class="activity-preview" style="${background}"><div class="activity-preview-top"><b>YOPLAY</b><span>首页　 商城　 游戏　 社区</span><span>搜索商品　　登录</span></div>${heroHtml}<div class="activity-preview-body">${rawSections.map(renderSection).join('')||'<div class="empty" style="color:#fff8">暂无可展示内容区域</div>'}</div></div>`;
  modal(template?'模板结构预览':'专题页效果预览',html,'<button class="btn" data-action="close">关闭预览</button>',true);
 }

 function confirmAction(action,id){const row=pageData().find(item=>item.id===id);if(!row)return;const next=row.status==='启用'?'停用':'启用',isDelete=action==='delete',title=isDelete?'确认删除专题页':`确认${next}专题页`,message=isDelete?`删除后，页面“${row.name}”的路径将无法访问，确定删除吗？`:next==='启用'?`确认启用“${row.name}”？启用后客户端可通过配置路径访问该专题页。`:`确认停用“${row.name}”？停用后客户端将无法访问该专题页。`;modal(title,`<p class="confirm-copy">${h(message)}</p>`,`<button class="btn" data-action="close">取消</button><button class="btn ${isDelete?'danger':'primary'}" data-activity-confirm="${isDelete?'delete':next==='启用'?'enable':'disable'}" data-id="${h(id)}">确认${isDelete?'删除':next}</button>`);}
 function finishConfirm(action,id){const row=pageData().find(item=>item.id===id);if(!row)return;const modalEl=$$('.overlay').at(-1);if(action==='delete'){if(row.status==='启用')return toast('请先停用专题页，再删除',true);if(commit('删除专题页',()=>db.activityPages=db.activityPages.filter(item=>item.id!==id))){closeModal(modalEl?.id);renderPage();toast('专题页已删除');}return;}const next=action==='enable'?'启用':'停用';if(next==='启用'){const error=validate(row,true,true);if(error)return toast(`无法启用：${error}`,true);}if(commit(next+'专题页',()=>{row.status=next;row.updatedAt=ActivityPages.now();if(next==='启用')row.publishedAt=row.updatedAt;})){closeModal(modalEl?.id);renderPage();toast('专题页已'+next);}}

 function syncRankingBoard(boardEl,ids){
  boardEl.dataset.productIds=JSON.stringify(ids);
  const countEl=boardEl.querySelector('[data-board-count]');if(countEl)countEl.textContent=`${ids.length} / 10 件`;
  const listEl=boardEl.querySelector('[data-ranking-list]');if(listEl)listEl.innerHTML=rankingListHtml(ids);
 }

 function renumberSlides(){
  const rows=[...document.querySelectorAll('[data-banner-slide]')];
  rows.forEach((row,idx)=>{const title=row.querySelector('.banner-slide-head strong');if(title)title.textContent=`游戏 Banner #${idx+1}`;});
 }

 function act(action,id){
  const row=pageData().find(item=>item.id===id);
  if(action==='new-page')return editor();
  if(action==='edit')return editor(row);
  if(action==='preview')return preview(row||{});
  if(action==='preview-selected-template'){const selected=$('[name="templateId"]')?.value,template=templateData().find(item=>item.id===selected);return template?preview(template,true):toast('请先选择页面模板',true);}
  if(action==='preview-draft')return preview(readEditor());
  if(action==='save')return save();
  if(action==='reset'){keyword='';statusFilter='';return renderPage();}
  if(action==='toggle-status'||action==='delete')return confirmAction(action,id);
  if(action==='add-section'||action==='add-product-card'||action==='add-ranking'){
   const host=$('[data-sections]'),order=(host?.querySelectorAll('[data-section]').length||0)+1;
   if(!host)return;
   if(action==='add-ranking')host.insertAdjacentHTML('beforeend',sectionRow({id:'section-'+(++sectionSeq),type:'ranking',order,rankingLayout:'single',cardAction:'quick-buy',boards:[{id:'board-'+(++boardSeq),title:'新商品排行榜',productIds:[]}]}));
   else if(action==='add-product-card')host.insertAdjacentHTML('beforeend',sectionRow({id:'section-'+(++sectionSeq),type:'singleProduct',order,productIds:[]}));
   else host.insertAdjacentHTML('beforeend',sectionRow({id:'section-'+(++sectionSeq),type:'products',order,title:'新商品分区',layout:'grid',productIds:[]}));
   return;
  }
  if(action==='remove-section'){
   const host=$('[data-sections]');
   if(host.querySelectorAll('[data-section]').length<=1)return toast('至少保留一个内容区域',true);
   return document.querySelector(`[data-section="${CSS.escape(id||'')}"]`)?.remove()||document.activeElement.closest('[data-section]')?.remove();
  }
  if(action==='add-banner-slide'){
   const host=$('[data-banner-slides]');if(!host)return;
   const count=host.querySelectorAll('[data-banner-slide]').length;
   if(count>=6)return toast('多游戏切换大图 Banner 最多配置 6 项',true);
   host.insertAdjacentHTML('beforeend',bannerSlideRow({id:'slide-'+(++slideSeq),order:count+1,productId:'',image:'',imageName:'',cardAction:'quick-buy'},count));
   return;
  }
 }

 document.addEventListener('click',event=>{
  const demoTaskReward=event.target.closest('[data-tl-demo-task-reward]');
  if(demoTaskReward){
   event.preventDefault();
   const t=window.__tlPreviewContext?.task,img=resolveTaskRewardAsset(t);
   const rType=TaskLottery.REWARD_TYPES.find(x=>x.value===t?.rewardType)?.label||'任务奖励';
   return modal('任务完成 · 获得奖励（弹窗素材复用演示）',`<div class="tl-reward-modal-box">${img?`<img src="${h(img)}" alt="任务奖励素材">`:`<div class="tl-reward-modal-fallback">${h(rType)}</div>`}<strong>${h(t?.name||'任务奖励')}</strong><p class="confirm-copy">奖励类型：${h(rType)}</p></div>`,'<button class="btn primary" data-action="close">我知道了</button>');
  }
  const demoWins=event.target.closest('[data-tl-demo-wins]');
  if(demoWins){
   event.preventDefault();
   return modal('我的中奖记录（演示）','<p class="confirm-copy">客户端将展示当前用户在该抽奖活动下的中奖记录、履约状态及跳转个人中心查看订单/优惠券的入口。</p>','<button class="btn primary" data-action="close">知道了</button>');
  }
  const demoDraw=event.target.closest('[data-tl-demo-draw]');
  if(demoDraw){
   event.preventDefault();
   const el=$('#tlPreviewChances'),left=Number(el?.textContent||0);
   if(left<=0)return toast('演示抽奖次数已用完，请先完成上方任务商品购买',true);
   if(el)el.textContent=String(left-1);
   const list=window.__tlPreviewContext?.prizes||[],won=list[Math.floor(Math.random()*list.length)]||list[0];
   if(!won)return toast('演示抽奖成功');
   const img=resolvePrizeImage(won),typeName=TaskLottery.PRIZE_TYPES.find(x=>x.value===won.prizeType)?.label||won.prizeType;
   return modal('恭喜抽中（中奖弹窗素材复用演示）',`<div class="tl-reward-modal-box">${img?`<img src="${h(img)}" alt="奖品素材">`:`<div class="tl-reward-modal-fallback">${h(typeName)}</div>`}<strong>${h(won.shortLabel||won.label||'奖品')}</strong><p class="confirm-copy">${h(won.label||'')}（${h(typeName)}）</p></div>`,'<button class="btn primary" data-action="close">收下奖品</button>');
  }
  const heroTab=event.target.closest('[data-preview-hero-tab]');
  if(heroTab){
   event.preventDefault();
   const idx=Number(heroTab.dataset.previewHeroTab),slide=previewSlides[idx];
   if(!slide)return;
   const wrap=heroTab.closest('[data-preview-multi-hero]');
   wrap?.querySelectorAll('[data-preview-hero-tab]').forEach((t,i)=>t.classList.toggle('active',i===idx));
   const stage=wrap?.querySelector('[data-preview-hero-stage]');
   if(stage)stage.innerHTML=renderMultiHeroStage(slide);
   return;
  }
  const previewCard=event.target.closest('[data-preview-card]');
  if(previewCard){
   event.preventDefault();
   const product=findProduct(previewCard.dataset.previewProduct),action=previewCard.dataset.previewAction;
   if(action==='quick-buy')return modal('确认购买',`<p>演示：将在专题页为「${h(product?.['商品名称']||'当前商品')}」拉起支付。</p><p class="confirm-copy">应付金额：<strong>¥${Number(product?.['人民币售价']||0).toFixed(2)}</strong></p>`,'<button class="btn" data-action="close">取消</button><button class="btn primary" data-action="close">继续支付（演示）</button>');
   return toast(`演示：跳转至「${product?.['商品名称']||'商品'}」商品详情页`);
  }
  const confirmButton=event.target.closest('[data-activity-confirm]');
  if(confirmButton){event.preventDefault();return finishConfirm(confirmButton.dataset.activityConfirm,confirmButton.dataset.id);}
  const button=event.target.closest('[data-activity]');
  if(!button)return;
  event.preventDefault();
  const action=button.dataset.activity;
  if(['add-section','add-product-card','add-ranking'].includes(action))button.closest('.activity-add-menu')?.removeAttribute('open');
  if(action==='remove-section'){const row=button.closest('[data-section]');return act(action,row.dataset.section);}
  if(action==='remove-banner-slide'){
   const host=$('[data-banner-slides]');
   if(host&&host.querySelectorAll('[data-banner-slide]').length<=1)return toast('多游戏 Banner 至少保留 1 项',true);
   const slideRow=button.closest('[data-banner-slide]');
   if(slideRow){delete editorAssets['slide:'+slideRow.dataset.bannerSlide];slideRow.remove();renumberSlides();}
   return;
  }
  if(action==='pick-products')return openProductPicker(button.closest('[data-section]'),{single:button.dataset.single==='true'});
  if(action==='pick-slide-product'){
   const slideEl=button.closest('[data-banner-slide]');
   return openProductPicker(slideEl,{single:true,onConfirm:ids=>{
    slideEl.querySelector('[data-product-summary]').textContent=ids.length?`已选 ${productTitle(ids[0])}`:'请选择商品';
    const titleInp=slideEl.querySelector('[data-slide-title]');
    if(ids.length&&titleInp&&!titleInp.value.trim())titleInp.value=productTitle(ids[0]).slice(0,24);
   }});
  }
  if(action==='pick-ranking-products'){
   const boardEl=button.closest('[data-ranking-board]');
   return openProductPicker(boardEl,{single:false,maxCount:10,onConfirm:ids=>syncRankingBoard(boardEl,ids)});
  }
  if(action==='rank-up'||action==='rank-down'||action==='rank-remove'){
   const chip=button.closest('[data-rank-product]'),boardEl=button.closest('[data-ranking-board]');
   if(!chip||!boardEl)return;
   const ids=JSON.parse(boardEl.dataset.productIds||'[]'),pid=chip.dataset.rankProduct,idx=ids.indexOf(pid);
   if(idx<0)return;
   if(action==='rank-remove')ids.splice(idx,1);
   else if(action==='rank-up'&&idx>0)[ids[idx-1],ids[idx]]=[ids[idx],ids[idx-1]];
   else if(action==='rank-down'&&idx<ids.length-1)[ids[idx+1],ids[idx]]=[ids[idx],ids[idx+1]];
   return syncRankingBoard(boardEl,ids);
  }
  if(action==='clear-asset'){editorAssets[button.dataset.name]={value:'',name:''};assetPreview(button.dataset.name);return;}
  if(action==='preview-draft')return act(action);
  if(action==='save'){if(!$('#'+editorId)?.reportValidity())return;return act(action);}
  return act(action,button.dataset.id);
 });

 document.addEventListener('input',event=>{if(event.target.matches('[data-activity-search]')){keyword=event.target.value;const caret=event.target.selectionStart;renderPage();const next=$('[data-activity-search]');next?.focus();next?.setSelectionRange(caret,caret);}});

 document.addEventListener('change',event=>{
  if(event.target.matches('[data-asset-field]')){
   const input=event.target,name=input.dataset.assetField,file=input.files?.[0];if(!file)return;
   const allowed=['image/jpeg','image/png','image/webp'],maxBytes=1024*1024,label=name.startsWith('slide:')?'Banner 展示大图':'主视觉';
   if(!allowed.includes(file.type)){input.value='';return toast(`${label}素材格式不符合要求`,true);}
   if(file.size>maxBytes){input.value='';return toast(`${label}素材不能超过 1 MB`,true);}
   const reader=new FileReader();
   reader.onload=()=>{editorAssets[name]={value:reader.result,name:file.name};assetPreview(name);};
   reader.readAsDataURL(file);
   return;
  }
  if(event.target.matches('[name="bannerMode"]')){
   const mode=event.target.value==='multiGame'?'multiGame':'static';
   const staticBox=$('[data-banner-static]'),multiBox=$('[data-banner-multigame]');
   if(staticBox)staticBox.hidden=mode!=='static';
   if(multiBox)multiBox.hidden=mode!=='multiGame';
   return;
  }
  if(event.target.matches('[data-ranking-layout]')){
   const select=event.target,sectionEl=select.closest('[data-section]'),grid=sectionEl?.querySelector('[data-ranking-boards]');
   if(!grid)return;
   const layout=['single','double','triple'].includes(select.value)?select.value:'single',need=layout==='triple'?3:(layout==='double'?2:1);
   const existing=[...grid.querySelectorAll('[data-ranking-board]')].map(b=>({
    id:b.dataset.rankingBoard,
    title:b.querySelector('[data-board-title]')?.value.trim()||'',
    productIds:JSON.parse(b.dataset.productIds||'[]').slice(0,10)
   }));
   const defaultTitles=layout==='triple'?['人气热销榜','高分必玩榜','超值特惠榜']:(layout==='double'?['人气热销榜','高分必玩榜']:['本周热销 TOP 榜']);
   const nextBoards=Array.from({length:need},(_,idx)=>existing[idx]||{id:'board-'+(++boardSeq),title:defaultTitles[idx],productIds:[]});
   grid.className=`ranking-boards-grid ${layout}`;
   grid.innerHTML=nextBoards.map((b,i)=>rankingBoardCard(b,i)).join('');
   return;
  }
  if(event.target.matches('[data-activity-status]')){statusFilter=event.target.value;renderPage();return;}
  if(event.target.matches('[name="taskActivityId"]')){
   const t=taskList().find(x=>x.id===event.target.value),form=event.target.closest('form');
   const summary=form?.querySelector('[data-tl-task-summary]');
   if(summary){const pids=t?.metricConfig?.productIds||[];summary.textContent=t?`已关联 ${pids.length} 件商品：${pids.map(productTitle).join('、')}`:'选择任务活动后自动读取参与商品';}
   const lotSel=form?.elements.namedItem('lotteryActivityId');
   if(t?.rewardConfig?.lotteryActivityId&&lotSel)lotSel.value=t.rewardConfig.lotteryActivityId;
   return;
  }
  if(event.target.matches('[name="templateId"]')){
   const select=event.target,nextId=select.value;if(nextId===activeTemplateId)return;
   const template=templateData().find(row=>row.id===nextId);if(!template){select.value=activeTemplateId;return;}
   if(!window.confirm('切换页面模板会重置当前商品区域或活动关联，确认切换吗？')){select.value=activeTemplateId;return;}
   const bannerHost=document.querySelector('[data-banner-config]');
   if(bannerHost)bannerHost.outerHTML=bannerConfigSection(template,{bannerMode:'static',bannerSlides:[]});
   const host=document.querySelector('[data-content-config]');
   if(host)host.outerHTML=contentConfig(template,{},['fortune-bag','task-lottery'].includes(template.layout)?[]:ActivityPages.copy(template.sections||[]));
   activeTemplateId=nextId;
  }
 });

 function render(){if(['fortuneActivities','fortuneRecords'].includes(current))return FortuneCampaignUI.render();return renderPage();}
 return {render};
})();
if(ACTIVITY_PAGE_KEYS[current])try{ActivityPagesUI.render();}catch(error){$('#content').innerHTML=`<section class="panel panel-pad"><h2>专题页模块加载失败</h2><pre>${esc(error.stack||error.message)}</pre></section>`;console.error(error);}
