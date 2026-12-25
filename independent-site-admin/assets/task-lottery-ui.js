/* 任务活动、任务记录、抽奖活动、抽奖记录后台交互。 */
const TaskLotteryUI=(()=>{
 const h=esc;
 const tasks=()=>db.taskActivities||[],taskRecs=()=>db.taskRecords||[],lotteries=()=>db.lotteryActivities||[],lotteryRecs=()=>db.lotteryRecords||[],chanceLogs=()=>db.lotteryChanceLogs||[];
 const couponBatches=()=>db.couponData?.batches||[];
 const availableApiCouponBatches=(includeId='')=>couponBatches().filter(b=>b.method==='SYSTEM'&&((typeof Coupons!=='undefined'?Coupons.batchState(b)==='ENABLED':b.status==='ENABLED')||b.id===includeId));
 const validProducts=()=>(db.products||[]).filter(p=>p['商品类型']!=='组合商品');
 const onSaleProducts=(includeId='')=>validProducts().filter(p=>p['状态']==='上架'||p.uid===includeId);
 const findProduct=id=>(db.products||[]).find(p=>p.uid===id);
 const findLottery=id=>lotteries().find(l=>l.id===id);
 const findTask=id=>tasks().find(t=>t.id===id);
 const findCouponBatch=id=>couponBatches().find(b=>b.id===id);
 let q='',statusF='',actFilter='',lotteryTab='wins',tlAssets={};

 const pageHead=(title,desc,btns='')=>`<div class="page-head"><div><h1>${title}</h1><p>${desc}</p></div><div class="btn-row">${btns}</div></div>`;
 const badge=s=>{const cls={'启用':'good','已发放':'good','任务发放':'good','无需履约':'muted','停用':'muted','抽奖消耗':'warn','发放失败':'bad'}[s]||'muted';return `<span class="badge ${cls}">${h(s)}</span>`;};
 const metricLabel=v=>TaskLottery.METRIC_TYPES.find(x=>x.value===v)?.label||v;
 const rewardLabel=v=>TaskLottery.REWARD_TYPES.find(x=>x.value===v)?.label||v;
 const prizeTypeLabel=v=>TaskLottery.PRIZE_TYPES.find(x=>x.value===(v==='COUPON'?'COUPON_PLAN':v))?.label||v;
 const linkedPagesByTask=id=>(db.activityPages||[]).filter(p=>p.taskActivityId===id);
 const linkedPagesByLottery=id=>(db.activityPages||[]).filter(p=>p.lotteryActivityId===id);
 const formatTaskReward=t=>{
  const rc=t.rewardConfig||{};
  if(t.rewardType==='LOTTERY_CHANCE'){const lot=findLottery(rc.lotteryActivityId);return lot?`${lot.name} +${rc.grantCount||1} 次`:'未关联抽奖活动';}
  if(t.rewardType==='ACCELERATOR_DURATION')return `雷神加速器 ${rc.durationHours||0} 小时（${rc.durationType||'可暂停时长'}）`;
  if(t.rewardType==='PRODUCT')return findProduct(rc.productId)?.['商品名称']||'未选择商品';
  if(t.rewardType==='COUPON_PLAN')return findCouponBatch(rc.couponBatchId)?.name||'未选择发放计划';
  return rewardLabel(t.rewardType);
 };
 const assetBoxHtml=(key,title='奖励素材图',emptyText='留空使用默认素材')=>{
  const asset=tlAssets[key]||{};
  const preview=asset.value?`<img src="${h(asset.value)}" alt="${h(title)}"><span>${h(asset.name||'已上传')}</span><button type="button" class="link-btn danger" data-tl="clear-asset" data-asset-key="${h(key)}">移除</button>`:`<span class="muted">${h(emptyText)}</span>`;
  return `<div class="field tl-asset-field"><span>${h(title)}</span><div class="tl-asset-inline"><input type="file" data-tl-asset="${h(key)}" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"><div class="tl-asset-preview" data-tl-asset-preview="${h(key)}">${preview}</div></div></div>`;
 };
 const refreshAssetBox=key=>{
  const host=document.querySelector(`[data-tl-asset-preview="${CSS.escape(key)}"]`);if(!host)return;
  const asset=tlAssets[key]||{};
  host.innerHTML=asset.value?`<img src="${h(asset.value)}" alt="素材预览"><span>${h(asset.name||'已上传')}</span><button type="button" class="link-btn danger" data-tl="clear-asset" data-asset-key="${h(key)}">移除</button>`:'<span class="muted">留空使用默认素材</span>';
 };

 /* ---------------- 任务活动 ---------------- */
 function renderTaskActivities(){
  const rows=tasks().filter(t=>(!q||`${t.name} ${t.id}`.toLowerCase().includes(q.toLowerCase()))&&(!statusF||t.status===statusF));
  $('#content').innerHTML=`${pageHead('任务活动','管理任务活动及下属子任务指标与奖励配置。','<button class="btn primary" data-tl="new-task">＋ 新建任务活动</button>')}<section class="panel activity-filter"><label class="field"><span>任务活动名称 / ID</span><input data-tl-q value="${h(q)}" placeholder="搜索任务活动"></label><label class="field"><span>状态</span><select data-tl-status><option value="">全部状态</option><option ${statusF==='启用'?'selected':''}>启用</option><option ${statusF==='停用'?'selected':''}>停用</option></select></label><button class="btn" data-tl="reset">重置</button></section><section class="panel"><div class="panel-title"><h3>任务活动列表</h3><span class="muted">共 ${rows.length} 条</span></div><div class="table-wrap"><table><thead><tr><th>任务活动名称 / ID</th><th>子任务数</th><th>子任务与奖励概览</th><th>关联专题页</th><th>状态</th><th class="actions-cell">操作</th></tr></thead><tbody>${rows.map(t=>{
   const items=(t.items||[]).slice().sort((a,b)=>Number(a.order||0)-Number(b.order||0)),pages=linkedPagesByTask(t.id);
   const overview=items.map(st=>`<div style="margin-bottom:4px"><strong>${h(st.name)}</strong> <span class="muted">（${(st.metricConfig?.productIds||[]).length} 件商品 · ${st.limitType==='UNLIMITED'?'不限次数':`上限 ${st.maxCompletions} 次`} → ${h(formatTaskReward(st))}）</span></div>`).join('');
   return `<tr><td><strong>${h(t.name)}</strong><small class="muted" style="display:block">${h(t.id)}</small></td><td><strong>${items.length} 条</strong></td><td>${overview||'<span class="muted">—</span>'}</td><td>${pages.length?`${pages.length} 个专题页<small class="muted" style="display:block">${h(pages.map(p=>p.name).join('、'))}</small>`:'<span class="muted">未关联</span>'}</td><td>${badge(t.status)}</td><td class="actions-cell"><button class="link-btn" data-tl="edit-task" data-id="${h(t.id)}">配置</button><button class="link-btn" data-tl="go-task-records" data-id="${h(t.id)}">任务记录</button><button class="link-btn" data-tl="toggle-task" data-id="${h(t.id)}">${t.status==='启用'?'停用':'启用'}</button></td></tr>`;
  }).join('')||'<tr><td colspan="6" class="empty">暂无任务活动</td></tr>'}</tbody></table></div></section>`;
 }

 function openTaskProductPicker(container){
  const selected=new Set(JSON.parse(container.dataset.productIds||'[]'));
  const all=validProducts(),avail=all.filter(p=>p['状态']==='上架'),cats=[...new Set(avail.map(p=>p['商品分类']||'未分类'))];
  const id=modal('选择任务参与商品',`<div class="product-picker-toolbar"><label class="field"><span>搜索商品</span><input id="tlPickerQ" placeholder="输入商品名称或 ID"></label><label class="field"><span>商品分类</span><select id="tlPickerCat"><option value="">全部分类</option>${cats.map(c=>`<option>${h(c)}</option>`).join('')}</select></label><div class="product-picker-bulk"><button type="button" class="link-btn" id="tlPickerClear">清空已选</button></div></div><div class="product-picker-count" id="tlPickerCount"></div><div class="product-picker-results" id="tlPickerRes"></div>`,'<button class="btn" data-action="close">取消</button><button class="btn primary" id="tlPickerOk">确认选择</button>',true);
  const draw=()=>{
   const kw=$('#tlPickerQ').value.trim().toLowerCase(),cat=$('#tlPickerCat').value;
   const rows=avail.filter(p=>(!kw||`${p['商品名称']} ${p['商品ID']}`.toLowerCase().includes(kw))&&(!cat||(p['商品分类']||'未分类')===cat));
   $('#tlPickerCount').textContent=`已选 ${selected.size} 件 · 共 ${rows.length} 件上架商品`;
   $('#tlPickerRes').innerHTML=rows.map(p=>`<label class="product-picker-option"><input type="checkbox" data-tl-pid="${h(p.uid)}" ${selected.has(p.uid)?'checked':''}><span><strong>${h(p['商品名称'])}</strong><small>${h(p['商品ID'])} · ${h(p['生效平台']||'')} · ${h(p['商品分类']||'未分类')}</small></span><b>¥${Number(p['人民币售价']||0).toFixed(2)}</b></label>`).join('')||'<div class="empty">没有符合条件的商品</div>';
  };
  draw();
  $('#tlPickerQ').oninput=draw;$('#tlPickerCat').onchange=draw;
  $('#tlPickerRes').onchange=e=>{const el=e.target.closest('[data-tl-pid]');if(!el)return;el.checked?selected.add(el.dataset.tlPid):selected.delete(el.dataset.tlPid);$('#tlPickerCount').textContent=`已选 ${selected.size} 件商品`;};
  $('#tlPickerClear').onclick=()=>{selected.clear();draw();};
  $('#tlPickerOk').onclick=()=>{
   const ids=[...selected];
   container.dataset.productIds=JSON.stringify(ids);
   container.querySelector('[data-product-summary]').textContent=ids.length?`已选 ${ids.length} 件：${ids.map(x=>findProduct(x)?.['商品名称']||'已删除').join('、')}`:'尚未选择参与商品';
   closeModal(id);
  };
 }

 function subTaskRowHtml(st,idx){
  const sid=st.id||('st-'+Date.now().toString(36)+'-'+idx);
  const pids=st.metricConfig?.productIds||[],unlimited=st.limitType==='UNLIMITED',rc=st.rewardConfig||{},rt=st.rewardType||'LOTTERY_CHANCE';
  tlAssets['st:'+sid]={value:rc.rewardImage||'',name:rc.rewardImageName||''};
  tlAssets['stbg:'+sid]={value:st.bannerBgImage||'',name:st.bannerBgImageName||''};
  const enabledLots=lotteries().filter(l=>l.status==='启用'||l.id===rc.lotteryActivityId);
  const prodOpts=onSaleProducts(rc.productId).map(x=>`<option value="${h(x.uid)}" ${rc.productId===x.uid?'selected':''}>${h(x['商品名称'])}（¥${Number(x['人民币售价']||0).toFixed(0)}）</option>`).join('');
  const cpnOpts=availableApiCouponBatches(rc.couponBatchId).map(b=>`<option value="${h(b.id)}" ${rc.couponBatchId===b.id?'selected':''}>${h(b.name)}（${h(b.ruleSnapshot?.name||'优惠券')}）</option>`).join('');
  return `<div class="panel" style="padding:14px;margin-bottom:12px;border:1px solid #e2e8f0" data-st-row data-id="${h(sid)}">
   <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
    <strong>子任务 #${idx+1}</strong>
    <button type="button" class="link-btn danger" data-tl="remove-st">移除</button>
   </div>
   <div class="form-grid">
    <label class="field"><span>排序 *</span><input data-st-order type="number" min="1" step="1" value="${h(st.order||idx+1)}"></label>
    <label class="field"><span>子任务名称 *</span><input data-st-name maxlength="40" value="${h(st.name||'')}" placeholder="例如：购买指定大作赢抽奖"></label>
    <label class="field"><span>任务指标 *</span><select data-st-metric>${TaskLottery.METRIC_TYPES.map(m=>`<option value="${h(m.value)}" ${st.metricType===m.value?'selected':''}>${h(m.label)}</option>`).join('')}</select></label>
    <div class="field" data-task-products data-product-ids="${h(JSON.stringify(pids))}"><span>参与商品 *</span><div class="product-picker-summary"><span data-product-summary>${pids.length?`已选 ${pids.length} 件：${h(pids.map(x=>findProduct(x)?.['商品名称']||'已删除').join('、'))}`:'请选择商品'}</span><button type="button" class="btn small" data-tl="pick-task-products">选择商品</button></div></div>
    <label class="field"><span>单用户完成次数限制 *</span><select data-st-limit-type><option value="LIMITED" ${!unlimited?'selected':''}>限制次数</option><option value="UNLIMITED" ${unlimited?'selected':''}>不限次数</option></select></label>
    <label class="field" data-st-limit-wrap ${unlimited?'hidden':''}><span>单用户最多完成次数 *</span><input data-st-max type="number" min="1" step="1" ${unlimited?'disabled':'required'} value="${h(st.maxCompletions||3)}"></label>
    <label class="field"><span>奖励类型 *</span><select data-st-reward-type>${TaskLottery.REWARD_TYPES.map(r=>`<option value="${h(r.value)}" ${rt===r.value?'selected':''}>${h(r.label)}</option>`).join('')}</select></label>
    <label class="field" data-st-rw="LOTTERY_CHANCE" ${rt==='LOTTERY_CHANCE'?'':'hidden'}><span>关联抽奖活动 *</span><select data-st-lottery><option value="">请选择抽奖活动</option>${enabledLots.map(l=>`<option value="${h(l.id)}" ${rc.lotteryActivityId===l.id?'selected':''} ${l.status!=='启用'?'disabled':''}>${h(l.name)}${l.status!=='启用'?'（停用）':''}</option>`).join('')}</select></label>
    <label class="field" data-st-rw="LOTTERY_CHANCE" ${rt==='LOTTERY_CHANCE'?'':'hidden'}><span>单次发放抽奖次数 *</span><input data-st-grant type="number" min="1" step="1" value="${h(rc.grantCount||1)}"></label>
    <label class="field" data-st-rw="ACCELERATOR_DURATION" ${rt==='ACCELERATOR_DURATION'?'':'hidden'}><span>时长类型 *</span><select data-st-dur-type>${TaskLottery.DURATION_TYPES.map(dt=>`<option value="${h(dt)}" ${(rc.durationType||'可暂停时长')===dt?'selected':''}>${h(dt)}</option>`).join('')}</select></label>
    <label class="field" data-st-rw="ACCELERATOR_DURATION" ${rt==='ACCELERATOR_DURATION'?'':'hidden'}><span>时长（小时）*</span><input data-st-dur-hours type="number" min="1" step="1" value="${h(rc.durationHours||24)}"></label>
    <label class="field" data-st-rw="PRODUCT" ${rt==='PRODUCT'?'':'hidden'}><span>商城在售商品 *</span><select data-st-prod><option value="">请选择在售商品</option>${prodOpts}</select></label>
    <label class="field" data-st-rw="COUPON_PLAN" ${rt==='COUPON_PLAN'?'':'hidden'}><span>接口发放计划 *</span><select data-st-cpn><option value="">请选择可用的接口发放计划</option>${cpnOpts}</select></label>
    <div class="span2">${assetBoxHtml('st:'+sid,'奖励素材图','JPG/PNG/WebP ≤1MB，建议 200×200 px（1:1，推荐透明底 PNG）；商城商品留空默认读取商品封面')}</div>
    <div class="span2">${assetBoxHtml('stbg:'+sid,'任务条右侧底图（选填）','JPG/PNG/WebP ≤1MB，建议 960×180 px 或 1200×240 px（约 5:1，主体图标与文案靠右，左侧留渐隐区）；留空使用客户端默认氛围底图')}</div>
   </div>
  </div>`;
 }

 function taskForm(row=null){
  const t=row?TaskLottery.copy(row):TaskLottery.makeTask('',{name:'',items:[TaskLottery.makeSubTask('st-new-1',{order:1,name:'',metricConfig:{productIds:[]},rewardConfig:{lotteryActivityId:lotteries().find(l=>l.status==='启用')?.id||'',grantCount:1,productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:24,rewardImage:'',rewardImageName:''}})]});
  const fid='task-form-'+Date.now(),items=(t.items||[]).slice().sort((a,b)=>Number(a.order||0)-Number(b.order||0));
  tlAssets={};
  const body=`<form id="${fid}" class="activity-editor" data-id="${h(row?.id||'')}"><div class="form-grid"><div class="form-section-title"><h3>基础信息</h3></div><label class="field span2"><span>任务活动名称 *</span><input name="name" required maxlength="60" value="${h(t.name)}" placeholder="请输入任务活动名称"></label><div class="form-section-title"><h3>子任务列表（1～5 项）</h3></div><div class="field span2"><div id="taskSubRows">${items.map((st,i)=>subTaskRowHtml(st,i)).join('')}</div><div class="btn-row" style="margin-top:8px"><button type="button" class="btn small" data-tl="add-st">＋ 添加子任务</button></div></div></div></form>`;
  modal(row?'配置任务活动':'新建任务活动',body,`<button class="btn" data-action="close">取消</button><button class="btn primary" data-tl="save-task" data-form="${fid}">保存</button>`,true);
 }

 function saveTask(fid){
  const form=$('#'+fid),id=form.dataset.id||'';
  const name=form.elements.namedItem('name').value.trim();
  if(!name)return toast('请填写任务活动名称',true);
  if(tasks().some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase()))return toast('任务活动名称已存在',true);
  const subRows=[...form.querySelectorAll('[data-st-row]')];
  if(!subRows.length||subRows.length>5)return toast('子任务须配置 1～5 项',true);
  const items=[];
  for(let i=0;i<subRows.length;i++){
   const r=subRows[i],sid=r.dataset.id;
   const order=Number(r.querySelector('[data-st-order]').value);
   const stName=r.querySelector('[data-st-name]').value.trim();
   const metricType=r.querySelector('[data-st-metric]').value;
   const pids=JSON.parse(r.querySelector('[data-task-products]')?.dataset.productIds||'[]');
   const limitType=r.querySelector('[data-st-limit-type]').value==='UNLIMITED'?'UNLIMITED':'LIMITED';
   const maxCompletions=limitType==='UNLIMITED'?null:Number(r.querySelector('[data-st-max]').value);
   const rewardType=r.querySelector('[data-st-reward-type]').value;
   const lotteryActivityId=r.querySelector('[data-st-lottery]').value;
   const grantCount=Number(r.querySelector('[data-st-grant]').value);
   const durationType=r.querySelector('[data-st-dur-type]').value;
   const durationHours=Number(r.querySelector('[data-st-dur-hours]').value);
   const rewardProductId=r.querySelector('[data-st-prod]').value;
   const couponBatchId=r.querySelector('[data-st-cpn]').value;
   if(!Number.isInteger(order)||order<1)return toast(`子任务 #${i+1} 排序须为大于 0 的整数`,true);
   if(!stName)return toast(`请填写子任务 #${i+1} 名称`,true);
   if(!pids.length)return toast(`请为子任务「${stName}」至少选择 1 件参与商品`,true);
   if(pids.some(pid=>{const p=findProduct(pid);return !p||p['状态']!=='上架'||p['商品类型']==='组合商品';}))return toast(`子任务「${stName}」含下架或不可用商品，请移除`,true);
   if(limitType==='LIMITED'&&(!Number.isInteger(maxCompletions)||maxCompletions<1))return toast(`子任务「${stName}」单用户最多完成次数须为大于 0 的整数`,true);
   if(rewardType==='LOTTERY_CHANCE'){
    if(!lotteryActivityId)return toast(`请为子任务「${stName}」选择关联抽奖活动`,true);
    if(!Number.isInteger(grantCount)||grantCount<1)return toast(`子任务「${stName}」单次发放抽奖次数须为大于 0 的整数`,true);
   }else if(rewardType==='ACCELERATOR_DURATION'){
    if(!TaskLottery.DURATION_TYPES.includes(durationType))return toast(`请为子任务「${stName}」选择时长类型`,true);
    if(!Number.isInteger(durationHours)||durationHours<1)return toast(`子任务「${stName}」加速器时长须为大于 0 的整数小时`,true);
   }else if(rewardType==='PRODUCT'){
    const p=findProduct(rewardProductId);
    if(!p||p['状态']!=='上架'||p['商品类型']==='组合商品')return toast(`请为子任务「${stName}」选择有效的商城在售商品`,true);
   }else if(rewardType==='COUPON_PLAN'){
    const b=availableApiCouponBatches().find(x=>x.id===couponBatchId);
    if(!b)return toast(`请为子任务「${stName}」选择可用的接口发放计划`,true);
   }
   const img=tlAssets['st:'+sid]||{},bg=tlAssets['stbg:'+sid]||{};
   items.push({
    id:sid,order,name:stName,metricType,metricConfig:{productIds:pids,minOrderAmount:null},limitType,maxCompletions,rewardType,
    bannerBgImage:bg.value||'',bannerBgImageName:bg.name||'',
    rewardConfig:{
     lotteryActivityId:rewardType==='LOTTERY_CHANCE'?lotteryActivityId:'',
     grantCount:rewardType==='LOTTERY_CHANCE'?grantCount:1,
     durationType:rewardType==='ACCELERATOR_DURATION'?durationType:'可暂停时长',
     durationHours:rewardType==='ACCELERATOR_DURATION'?durationHours:null,
     productId:rewardType==='PRODUCT'?rewardProductId:'',
     couponBatchId:rewardType==='COUPON_PLAN'?couponBatchId:'',
     rewardImage:img.value||'',
     rewardImageName:img.name||''
    }
   });
  }
  if(new Set(items.map(x=>x.order)).size!==items.length)return toast('子任务排序不能重复',true);
  items.sort((a,b)=>a.order-b.order);
  if(id){
   for(const st of items.filter(x=>x.rewardType==='LOTTERY_CHANCE'&&x.rewardConfig?.lotteryActivityId)){
    const conflictPages=linkedPagesByTask(id).filter(p=>p.lotteryActivityId&&p.lotteryActivityId!==st.rewardConfig.lotteryActivityId);
    if(conflictPages.length)return toast(`子任务「${st.name}」指向的抽奖活动与已关联专题页「${conflictPages.map(p=>p.name).join('、')}」配置不一致`,true);
   }
  }
  const old=findTask(id),nowStr=TaskLottery.now();
  const saved={...(old||TaskLottery.makeTask('task-'+Date.now().toString(36))),name,items,grantMode:'AUTO',status:old?.status||'启用',createdAt:old?.createdAt||nowStr,updatedAt:nowStr,refs:old?.refs||{}};
  if(commit(old?'编辑任务活动':'新建任务活动',()=>{if(old)db.taskActivities=db.taskActivities.map(x=>x.id===old.id?saved:x);else db.taskActivities.unshift(saved);})){
   closeModal(form.closest('.overlay').id);renderTaskActivities();toast('任务活动已保存');
  }
 }

 /* ---------------- 任务记录 ---------------- */
 function renderTaskRecords(){
  const rows=taskRecs().filter(r=>(!actFilter||r.taskId===actFilter)&&(!q||`${r.userUid} ${r.userPhone} ${r.orderId} ${r.productName} ${r.subTaskName||''}`.toLowerCase().includes(q.toLowerCase()))&&(!statusF||r.status===statusF));
  $('#content').innerHTML=`${pageHead('任务记录','查询用户任务完成与奖励发放明细。')}<section class="panel activity-filter"><label class="field"><span>任务活动</span><select data-tl-act><option value="">全部任务活动</option>${tasks().map(t=>`<option value="${h(t.id)}" ${actFilter===t.id?'selected':''}>${h(t.name)}</option>`).join('')}</select></label><label class="field"><span>用户 / 订单 / 商品</span><input data-tl-q value="${h(q)}" placeholder="UID / 手机号 / 关联订单号"></label><label class="field"><span>发放状态</span><select data-tl-status><option value="">全部状态</option><option ${statusF==='已发放'?'selected':''}>已发放</option><option ${statusF==='发放失败'?'selected':''}>发放失败</option></select></label><button class="btn" data-tl="reset">重置</button></section><section class="panel"><div class="panel-title"><h3>任务完成记录</h3><span class="muted">共 ${rows.length} 条</span></div><div class="table-wrap"><table><thead><tr><th>记录 ID</th><th>所属任务活动 / 子任务</th><th>用户 UID / 手机号</th><th>关联订单号</th><th>购买商品</th><th>任务指标</th><th>发放奖励</th><th>发放状态</th><th>完成时间</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${h(r.id)}</td><td><strong>${h(r.taskName)}</strong><small class="muted" style="display:block">${h(r.subTaskName||'—')}</small></td><td><strong>${h(r.userUid)}</strong><small class="muted" style="display:block">${h(r.userPhone)}</small></td><td>${h(r.orderId)}</td><td>${h(r.productName)}</td><td>${h(metricLabel(r.metricType))}</td><td>${h(r.rewardSummary)}</td><td>${badge(r.status)}</td><td>${h(r.completedAt)}</td></tr>`).join('')||'<tr><td colspan="9" class="empty">暂无任务记录</td></tr>'}</tbody></table></div></section>`;
 }

 /* ---------------- 抽奖活动 ---------------- */
 function renderLotteryActivities(){
  const rows=lotteries().filter(l=>(!q||`${l.name} ${l.id}`.toLowerCase().includes(q.toLowerCase()))&&(!statusF||l.status===statusF));
  $('#content').innerHTML=`${pageHead('抽奖活动','管理抽奖轮盘奖品池、概率与库存。','<button class="btn primary" data-tl="new-lottery">＋ 新建抽奖活动</button>')}<section class="panel activity-filter"><label class="field"><span>抽奖活动名称 / ID</span><input data-tl-q value="${h(q)}" placeholder="搜索抽奖活动"></label><label class="field"><span>状态</span><select data-tl-status><option value="">全部状态</option><option ${statusF==='启用'?'selected':''}>启用</option><option ${statusF==='停用'?'selected':''}>停用</option></select></label><button class="btn" data-tl="reset">重置</button></section><section class="panel"><div class="panel-title"><h3>抽奖活动列表</h3><span class="muted">共 ${rows.length} 条</span></div><div class="table-wrap"><table><thead><tr><th>抽奖活动名称 / ID</th><th>奖品项数</th><th>奖品类型概览</th><th>关联专题页</th><th>状态</th><th>更新时间</th><th class="actions-cell">操作</th></tr></thead><tbody>${rows.map(l=>{
   const pages=linkedPagesByLottery(l.id);
   const typeSummary=[...new Set((l.prizes||[]).map(p=>prizeTypeLabel(p.prizeType)))].join(' / ');
   return `<tr><td><strong>${h(l.name)}</strong><small class="muted" style="display:block">${h(l.id)}</small></td><td>${(l.prizes||[]).length} 项</td><td>${h(typeSummary||'—')}</td><td>${pages.length?`${pages.length} 个专题页<small class="muted" style="display:block">${h(pages.map(p=>p.name).join('、'))}</small>`:'<span class="muted">未关联</span>'}</td><td>${badge(l.status)}</td><td>${h(l.updatedAt)}</td><td class="actions-cell"><button class="link-btn" data-tl="edit-lottery" data-id="${h(l.id)}">配置</button><button class="link-btn" data-tl="go-lottery-records" data-id="${h(l.id)}">抽奖记录</button><button class="link-btn" data-tl="toggle-lottery" data-id="${h(l.id)}">${l.status==='启用'?'停用':'启用'}</button></td></tr>`;
  }).join('')||'<tr><td colspan="7" class="empty">暂无抽奖活动</td></tr>'}</tbody></table></div></section>`;
 }

 function lotteryPrizeRowHtml(p,i){
  const pid=p.id||'lp-'+Math.random().toString(36).slice(2,8);
  const type=p.prizeType==='COUPON'?'COUPON_PLAN':(p.prizeType||'THANKS'),limited=p.stockLimitType==='LIMITED';
  const aKey='lp:'+pid;
  if(!tlAssets[aKey])tlAssets[aKey]={value:p.image||'',name:p.imageName||''};
  const prodOpts=onSaleProducts(p.productId).map(x=>`<option value="${h(x.uid)}" ${p.productId===x.uid?'selected':''}>${h(x['商品名称'])}（¥${Number(x['人民币售价']||0).toFixed(0)}）</option>`).join('');
  const cpnOpts=availableApiCouponBatches(p.couponBatchId).map(b=>`<option value="${h(b.id)}" ${p.couponBatchId===b.id?'selected':''}>${h(b.name)}（${h(b.ruleSnapshot?.name||'优惠券')}）</option>`).join('');
  return `<div class="tl-prize-row" data-lp-row data-id="${h(pid)}">
   <div class="tl-prize-line tl-prize-line-1">
    <label class="field"><span>排序 *</span><input data-lp-order type="number" min="1" step="1" required value="${h(p.order||i+1)}"></label>
    <label class="field"><span>奖品类型 *</span><select data-lp-type>${TaskLottery.PRIZE_TYPES.map(t=>`<option value="${h(t.value)}" ${type===t.value?'selected':''}>${h(t.label)}</option>`).join('')}</select></label>
    <label class="field" data-lp-prod-wrap ${type==='PRODUCT'?'':'hidden'}><span>商城在售商品 *</span><select data-lp-prod><option value="">请选择在售商品</option>${prodOpts}</select></label>
    <div class="tl-acc-inline" data-lp-acc-wrap ${type==='ACCELERATOR_DURATION'?'':'hidden'}>
     <label class="field"><span>时长类型 *</span><select data-lp-dur-type>${TaskLottery.DURATION_TYPES.map(dt=>`<option value="${h(dt)}" ${(p.durationType||'可暂停时长')===dt?'selected':''}>${h(dt)}</option>`).join('')}</select></label>
     <label class="field"><span>时长（小时）*</span><input data-lp-dur-hours type="number" min="1" step="1" value="${h(p.durationHours||24)}"></label>
    </div>
    <label class="field" data-lp-cpn-wrap ${type==='COUPON_PLAN'?'':'hidden'}><span>接口发放计划 *</span><select data-lp-cpn><option value="">请选择可用的接口发放计划</option>${cpnOpts}</select></label>
    <label class="field" data-lp-label-wrap ${type==='THANKS'?'':'hidden'}><span>展示名称 *</span><input data-lp-label maxlength="12" value="${h(p.label||'谢谢参与')}" placeholder="例如：谢谢参与"></label>
    <label class="field" data-lp-short-wrap ${type==='THANKS'?'hidden':''}><span>轮盘简称（选填）</span><input data-lp-short maxlength="12" value="${h(p.shortLabel||'')}" placeholder="留空默认读奖品名"></label>
   </div>
   <div class="tl-prize-line tl-prize-line-2">
    <label class="field"><span>真实概率(%) *</span><input data-lp-prob type="number" min="0.01" max="100" step="0.01" required value="${h(p.probability??'')}"></label>
    <label class="field"><span>展示概率(%) *</span><input data-lp-dprob type="number" min="0.01" max="100" step="0.01" required value="${h(p.displayProbability??p.probability??'')}"></label>
    <label class="field"><span>库存上限</span><select data-lp-stock-type><option value="UNLIMITED" ${!limited?'selected':''}>不限</option><option value="LIMITED" ${limited?'selected':''}>限量</option></select></label>
    <label class="field" data-lp-stock-wrap ${limited?'':'hidden'}><span>限量件数 *</span><input data-lp-stock type="number" min="1" step="1" value="${h(p.stockLimit||10)}"></label>
    <button type="button" class="btn small danger" data-tl="remove-lp">移除</button>
   </div>
   <div class="tl-prize-line tl-prize-line-3">${assetBoxHtml(aKey,'奖品素材图','JPG/PNG/WebP ≤1MB，建议 200×200 px（1:1，推荐透明底 PNG）；商城商品留空默认读取商品封面')}</div>
  </div>`;
 }

 function syncLotteryProbTotal(){
  const host=$('#lotteryPrizeRows');if(!host)return;
  const rows=[...host.querySelectorAll('[data-lp-row]')];
  const rSum=rows.reduce((s,r)=>s+Number(r.querySelector('[data-lp-prob]')?.value||0),0);
  const dSum=rows.reduce((s,r)=>s+Number(r.querySelector('[data-lp-dprob]')?.value||0),0);
  const el=$('#lotteryProbTotal');
  if(el)el.textContent=`${rows.length} / 8 项 ｜ 真实概率总和 ${rSum.toFixed(2)}% ｜ 展示概率总和 ${dSum.toFixed(2)}%`;
 }

 function lotteryForm(row=null){
  const l=row?TaskLottery.copy(row):TaskLottery.makeLottery('',{name:''});
  tlAssets={};
  const fid='lottery-form-'+Date.now(),prizes=(l.prizes||[]).sort((a,b)=>Number(a.order||0)-Number(b.order||0));
  const rSum=prizes.reduce((s,p)=>s+Number(p.probability||0),0),dSum=prizes.reduce((s,p)=>s+Number((p.displayProbability??p.probability)||0),0);
  const body=`<form id="${fid}" class="activity-editor" data-id="${h(row?.id||'')}"><div class="form-grid"><div class="form-section-title"><h3>基础信息</h3></div><label class="field span2"><span>抽奖活动名称 *</span><input name="name" required maxlength="60" value="${h(l.name)}" placeholder="请输入抽奖活动名称"></label><div class="form-section-title"><h3>奖品池</h3></div><div class="field span2"><div id="lotteryPrizeRows">${prizes.map((p,i)=>lotteryPrizeRowHtml(p,i)).join('')}</div><div class="btn-row" style="margin-top:8px"><button type="button" class="btn small" data-tl="add-lp">＋ 添加奖品项</button></div><p class="field-help" id="lotteryProbTotal">${prizes.length} / 8 项 ｜ 真实概率总和 ${rSum.toFixed(2)}% ｜ 展示概率总和 ${dSum.toFixed(2)}%</p></div></div></form>`;
  modal(row?'配置抽奖活动':'新建抽奖活动',body,`<button class="btn" data-action="close">取消</button><button class="btn primary" data-tl="save-lottery" data-form="${fid}">保存</button>`,true);
 }

 function saveLottery(fid){
  const form=$('#'+fid),id=form.dataset.id||'',name=form.elements.namedItem('name').value.trim();
  if(!name)return toast('请填写抽奖活动名称',true);
  const old=findLottery(id);
  const oldPrizeMap=new Map((old?.prizes||[]).map(x=>[x.id,x]));
  const prizes=[...form.querySelectorAll('[data-lp-row]')].map(r=>{
   const pid=r.dataset.id,prizeType=r.querySelector('[data-lp-type]').value,productId=r.querySelector('[data-lp-prod]').value,couponBatchId=r.querySelector('[data-lp-cpn]').value;
   const durationType=r.querySelector('[data-lp-dur-type]')?.value||'可暂停时长',durationHours=Number(r.querySelector('[data-lp-dur-hours]')?.value);
   const stockLimitType=r.querySelector('[data-lp-stock-type]').value,stockLimit=stockLimitType==='LIMITED'?Number(r.querySelector('[data-lp-stock]').value):null;
   const label=prizeType==='PRODUCT'?(findProduct(productId)?.['商品名称']||'')
    :prizeType==='ACCELERATOR_DURATION'?`雷神加速器 ${durationHours||0} 小时（${durationType}）`
    :prizeType==='COUPON_PLAN'?(findCouponBatch(couponBatchId)?.name||'')
    :(r.querySelector('[data-lp-label]').value.trim()||'谢谢参与');
   const shortLabel=prizeType==='THANKS'?'':(r.querySelector('[data-lp-short]')?.value.trim()||'');
   const asset=tlAssets['lp:'+pid]||{},prev=oldPrizeMap.get(pid);
   return {id:pid,order:Number(r.querySelector('[data-lp-order]').value),prizeType,productId:prizeType==='PRODUCT'?productId:'',couponBatchId:prizeType==='COUPON_PLAN'?couponBatchId:'',durationType:prizeType==='ACCELERATOR_DURATION'?durationType:'可暂停时长',durationHours:prizeType==='ACCELERATOR_DURATION'?durationHours:null,label,shortLabel,image:asset.value||'',imageName:asset.name||'',stockLimitType,stockLimit,stockUsed:Number(prev?.stockUsed||0),probability:Number(r.querySelector('[data-lp-prob]').value),displayProbability:Number(r.querySelector('[data-lp-dprob]').value)};
  }).sort((a,b)=>a.order-b.order);
  if(prizes.length<4||prizes.length>8)return toast('轮盘奖品项须配置 4～8 项',true);
  if(prizes.some(p=>!Number.isInteger(p.order)||p.order<1))return toast('奖品排序须为大于 0 的整数',true);
  if(new Set(prizes.map(p=>p.order)).size!==prizes.length)return toast('奖品排序不能重复',true);
  if(prizes.some(p=>p.prizeType==='PRODUCT'&&(!findProduct(p.productId)||findProduct(p.productId)['状态']!=='上架')))return toast('请为商城在售商品奖品选择有效的在售商品',true);
  if(prizes.some(p=>p.prizeType==='ACCELERATOR_DURATION'&&(!TaskLottery.DURATION_TYPES.includes(p.durationType)||!Number.isInteger(p.durationHours)||p.durationHours<1)))return toast('请完善加速器时长奖品的时长类型与小时数',true);
  if(prizes.some(p=>p.prizeType==='COUPON_PLAN'&&!availableApiCouponBatches().some(b=>b.id===p.couponBatchId)))return toast('请为可用优惠券奖品选择有效的接口发放计划',true);
  if(prizes.some(p=>!(p.probability>0)||!(p.displayProbability>0)||p.displayProbability>100))return toast('请填写有效的真实概率与展示概率（0.01~100%）',true);
  if(prizes.some(p=>p.stockLimitType==='LIMITED'&&(!Number.isInteger(p.stockLimit)||p.stockLimit<1)))return toast('限量奖品库存上限须为大于 0 的整数',true);
  if(!prizes.some(p=>p.stockLimitType==='UNLIMITED'))return toast('轮盘至少需包含 1 个库存不限的兜底奖品（如谢谢参与）',true);
  const sum=prizes.reduce((s,p)=>s+p.probability,0);
  if(Math.abs(sum-100)>0.01)return toast(`真实概率总和须为 100%，当前为 ${sum.toFixed(2)}%`,true);
  const dSum=prizes.reduce((s,p)=>s+p.displayProbability,0);
  if(Math.abs(dSum-100)>0.01)return toast(`展示概率总和须为 100%，当前为 ${dSum.toFixed(2)}%`,true);
  if(lotteries().some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase()))return toast('抽奖活动名称已存在',true);
  const nowStr=TaskLottery.now();
  const saved={...(old||TaskLottery.makeLottery('lottery-'+Date.now().toString(36))),name,rulesText:'',prizes,status:old?.status||'启用',createdAt:old?.createdAt||nowStr,updatedAt:nowStr,refs:old?.refs||{}};
  if(commit(old?'编辑抽奖活动':'新建抽奖活动',()=>{if(old)db.lotteryActivities=db.lotteryActivities.map(x=>x.id===old.id?saved:x);else db.lotteryActivities.unshift(saved);})){
   closeModal(form.closest('.overlay').id);renderLotteryActivities();toast('抽奖活动已保存');
  }
 }

 /* ---------------- 抽奖记录 ---------------- */
 function renderLotteryRecords(){
  const filterHtml=`<section class="panel activity-filter"><label class="field"><span>抽奖活动</span><select data-tl-act><option value="">全部抽奖活动</option>${lotteries().map(l=>`<option value="${h(l.id)}" ${actFilter===l.id?'selected':''}>${h(l.name)}</option>`).join('')}</select></label><label class="field"><span>用户 / 单号 / 奖品</span><input data-tl-q value="${h(q)}" placeholder="UID / 手机号 / 关联订单号 / 奖品"></label><button class="btn" data-tl="reset">重置</button></section>`;
  const rows=lotteryRecs().filter(r=>(!actFilter||r.lotteryId===actFilter)&&(!q||`${r.userUid} ${r.userPhone} ${r.prizeLabel} ${r.fulfillRef}`.toLowerCase().includes(q.toLowerCase())));
  const tableHtml=`<section class="panel"><div class="panel-title"><h3>中奖记录</h3><span class="muted">共 ${rows.length} 条</span></div><div class="table-wrap"><table><thead><tr><th>记录 ID</th><th>所属抽奖活动</th><th>用户 UID / 手机号</th><th>奖品类型</th><th>奖品名称</th><th>履约状态</th><th>关联订单号</th><th>抽奖时间</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${h(r.id)}</td><td>${h(r.lotteryName)}</td><td><strong>${h(r.userUid)}</strong><small class="muted" style="display:block">${h(r.userPhone)}</small></td><td>${h(prizeTypeLabel(r.prizeType))}</td><td><strong>${h(r.prizeLabel)}</strong></td><td>${badge(r.fulfillStatus)}</td><td>${h(r.fulfillRef)}</td><td>${h(r.drawnAt)}</td></tr>`).join('')||'<tr><td colspan="8" class="empty">暂无中奖记录</td></tr>'}</tbody></table></div></section>`;
  $('#content').innerHTML=`${pageHead('抽奖记录','查询用户抽奖中奖与履约明细。')}${filterHtml}${tableHtml}`;
 }

 document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-tl]');if(!btn)return;
  e.preventDefault();const a=btn.dataset.tl,id=btn.dataset.id;
  if(a==='reset'){q='';statusF='';actFilter='';return render();}
  if(a==='new-task')return taskForm();
  if(a==='edit-task')return taskForm(findTask(id));
  if(a==='add-st'){const host=$('#taskSubRows');if(!host)return;const count=host.querySelectorAll('[data-st-row]').length;if(count>=5)return toast('单个任务活动最多配置 5 条子任务',true);host.insertAdjacentHTML('beforeend',subTaskRowHtml(TaskLottery.makeSubTask('st-'+Date.now().toString(36)+'-'+count,{order:count+1,name:'',metricConfig:{productIds:[]},rewardType:'ACCELERATOR_DURATION',rewardConfig:{durationType:'可暂停时长',durationHours:24}}),count));return;}
  if(a==='remove-st'){const host=$('#taskSubRows');if(host&&host.querySelectorAll('[data-st-row]').length<=1)return toast('至少保留 1 条子任务',true);btn.closest('[data-st-row]')?.remove();return;}
  if(a==='pick-task-products')return openTaskProductPicker(btn.closest('[data-task-products]'));
  if(a==='save-task')return saveTask(btn.dataset.form);
  if(a==='toggle-task'){const t=findTask(id);if(!t)return;const next=t.status==='启用'?'停用':'启用';if(commit(next+'任务活动',()=>{t.status=next;t.updatedAt=TaskLottery.now();})){renderTaskActivities();toast(next==='停用'?'任务活动已停用（不再发放新次数，已获次数的用户仍可完成剩余抽奖）':'任务活动已启用');}return;}
  if(a==='go-task-records'){actFilter=id||'';q='';statusF='';location.hash='#'+ROUTES.taskRecords;return;}
  if(a==='new-lottery')return lotteryForm();
  if(a==='edit-lottery')return lotteryForm(findLottery(id));
  if(a==='add-lp'){const host=$('#lotteryPrizeRows');if(!host)return;const count=host.querySelectorAll('[data-lp-row]').length;if(count>=8)return toast('轮盘最多配置 8 个奖品项',true);host.insertAdjacentHTML('beforeend',lotteryPrizeRowHtml({order:count+1,prizeType:'THANKS',label:'谢谢参与',shortLabel:'',stockLimitType:'UNLIMITED',probability:'',displayProbability:''},count));syncLotteryProbTotal();return;}
  if(a==='remove-lp'){const host=$('#lotteryPrizeRows');if(host&&host.querySelectorAll('[data-lp-row]').length<=4)return toast('轮盘至少保留 4 个奖品项',true);btn.closest('[data-lp-row]')?.remove();syncLotteryProbTotal();return;}
  if(a==='save-lottery')return saveLottery(btn.dataset.form);
  if(a==='toggle-lottery'){const l=findLottery(id);if(!l)return;const next=l.status==='启用'?'停用':'启用';if(commit(next+'抽奖活动',()=>{l.status=next;l.updatedAt=TaskLottery.now();})){renderLotteryActivities();toast('抽奖活动已'+next);}return;}
  if(a==='go-lottery-records'){actFilter=id||'';q='';statusF='';lotteryTab='wins';location.hash='#'+ROUTES.lotteryRecords;return;}
  if(a==='clear-asset'){const k=btn.dataset.assetKey;if(k){tlAssets[k]={value:'',name:''};refreshAssetBox(k);}return;}
  if(a==='tab-wins'){lotteryTab='wins';return renderLotteryRecords();}
  if(a==='tab-chances'){lotteryTab='chances';return renderLotteryRecords();}
 });

 document.addEventListener('input',e=>{
  if(e.target.matches('[data-tl-q]')){q=e.target.value;const pos=e.target.selectionStart;render();const el=$('[data-tl-q]');el?.focus();el?.setSelectionRange(pos,pos);return;}
  if(e.target.matches('[data-lp-prob],[data-lp-dprob]'))syncLotteryProbTotal();
 });

 document.addEventListener('change',e=>{
  if(e.target.matches('[data-tl-asset]')){
   const input=e.target,key=input.dataset.tlAsset,file=input.files?.[0];if(!file)return;
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)){input.value='';return toast('素材仅支持 JPG / PNG / WebP',true);}
   if(file.size>1024*1024){input.value='';return toast('素材大小不能超过 1 MB',true);}
   const reader=new FileReader();
   reader.onload=()=>{tlAssets[key]={value:reader.result,name:file.name};refreshAssetBox(key);};
   reader.readAsDataURL(file);
   return;
  }
  if(e.target.matches('[data-tl-status]')){statusF=e.target.value;return render();}
  if(e.target.matches('[data-tl-act]')){actFilter=e.target.value;return render();}
  if(e.target.matches('[data-st-limit-type]')){const row=e.target.closest('[data-st-row]'),unlim=e.target.value==='UNLIMITED',w=row?.querySelector('[data-st-limit-wrap]'),inp=w?.querySelector('input');if(w)w.hidden=unlim;if(inp){inp.disabled=unlim;inp.required=!unlim;}return;}
  if(e.target.matches('[data-st-reward-type]')){
   const row=e.target.closest('[data-st-row]'),rt=e.target.value;
   row?.querySelectorAll('[data-st-rw]').forEach(el=>{el.hidden=el.dataset.stRw!==rt;});
   return;
  }
  if(e.target.matches('[data-lp-type]')){
   const row=e.target.closest('[data-lp-row]'),v=e.target.value;
   row.querySelector('[data-lp-prod-wrap]').hidden=v!=='PRODUCT';
   const aw=row.querySelector('[data-lp-acc-wrap]');if(aw)aw.hidden=v!=='ACCELERATOR_DURATION';
   row.querySelector('[data-lp-cpn-wrap]').hidden=v!=='COUPON_PLAN';
   row.querySelector('[data-lp-label-wrap]').hidden=v!=='THANKS';
   const sw=row.querySelector('[data-lp-short-wrap]');if(sw)sw.hidden=v==='THANKS';
   return;
  }
  if(e.target.matches('[data-lp-stock-type]')){
   const row=e.target.closest('[data-lp-row]');
   row.querySelector('[data-lp-stock-wrap]').hidden=e.target.value!=='LIMITED';
  }
 });

 function render(){
  if(current==='taskActivities')return renderTaskActivities();
  if(current==='taskRecords')return renderTaskRecords();
  if(current==='lotteryActivities')return renderLotteryActivities();
  if(current==='lotteryRecords')return renderLotteryRecords();
 }
 return {render};
})();
if(TASK_LOTTERY_KEYS[current])try{TaskLotteryUI.render();}catch(error){$('#content').innerHTML=`<section class="panel panel-pad"><h2>任务/抽奖模块加载失败</h2><pre>${esc(error.stack||error.message)}</pre></section>`;console.error(error);}
