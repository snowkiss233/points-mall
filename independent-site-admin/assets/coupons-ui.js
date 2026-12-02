/* 营销管理 / 优惠券。沿用后台弹窗、表格和下拉控件。 */
const CouponUI = (() => {
  const C=Coupons,tabs={templates:'优惠券模板',batches:'发放计划'};
  let tab='',query={},cpPage=1,cpSize=10,selected=new Set(),afterNavigation=null;
  let routeToken='';
  function templateUrl(id){const hash=ROUTES.couponGrants+(id?'?'+new URLSearchParams({templateId:id}):'');history.replaceState(null,'','#'+hash);routeToken='batches:'+location.hash;}
  function go(view,after){const key=Object.keys(COUPON_PAGES).find(k=>COUPON_PAGES[k].view===view);query={};routeToken='';cpPage=1;selected.clear();if(current===key){render();after?.();}else{afterNavigation=after;navigate(key);}}
  const h=esc,by=(key,id)=>C.get(db,key,id),template=id=>by('templates',id),batch=id=>by('batches',id),user=id=>Model.get(db,'users',id),userName=id=>user(id)?.['用户UID']||'—';
  const button=(label,action,id='',extra='')=>`<button type="button" class="link-btn" data-cp="${action}" data-id="${h(id)}" ${extra}>${h(label)}</button>`;
  const pill=(status,label=C.labels[status]||status)=>`<span class="badge ${['AVAILABLE','ENABLED','OPEN','SUCCESS','REDEEMED','RETURNED','ISSUED'].includes(status)?'good':['LOCKED','PAUSED','PARTIAL_SUCCESS','PENDING','ISSUING'].includes(status)?'warn':['FAILED'].includes(status)?'bad':''}">${h(label)}</span>`;
  const local=t=>t?C.date(t).replace(' ','T').slice(0,16):'';
  const summary=t=>t.ruleType==='DISCOUNT'?`${t.threshold?'满 '+C.money(t.threshold)+' 元，':'无门槛 '}${t.discountTenths/10} 折`:t.threshold?`满 ${C.money(t.threshold)} 减 ${C.money(t.face)}`:`无门槛减 ${C.money(t.face)}`;
  const sel=(name,opts,value='',multiple=false)=>`<select aria-label="${h(({status:'状态',skuIds:'适用商品',method:'发放方式',batchId:'发放计划',templateId:'优惠券模板'})[name]||name)}" name="${h(name)}" ${multiple?'multiple':''}>${multiple?'':'<option value="">全部</option>'}${opts.map(([v,l])=>`<option value="${h(v)}" ${(multiple?value.includes(v):value===v)?'selected':''}>${h(l)}</option>`).join('')}</select>`;
  const field=(name,control,help='',required=false,wide=false)=>`<div class="field ${wide?'span2':''}"><span class="${required?'required':''}">${h(name)}</span>${control}${help?`<div class="field-help">${h(help)}</div>`:''}</div>`;
  const input=(name,value='',type='text',attrs='')=>`<input aria-label="${h(({issueFrom:'开始发放时间',validFrom:'券生效时间',validTo:'券失效时间',validDays:'有效天数',validHours:'有效小时',validMinutes:'有效分钟',validSeconds:'有效秒',name:'模板名称',face:'券面额（元）',threshold:'使用门槛（元）',quantity:'数量',keyword:'名称或编号',user:'用户 UID',order:'订单编号',usePath:'页面路径'})[name]||name)}" name="${h(name)}" type="${type}" value="${h(value)}" ${attrs}>`;
  const table=(headers,rows)=>`<div class="table-wrap"><table class="coupon-table"><thead><tr>${headers.map(x=>`<th class="${x==='操作'?'actions-cell':''}">${x}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(cells=>`<tr>${cells.map((x,i)=>`<td class="${headers[i]==='操作'?'actions-cell':''}">${x}</td>`).join('')}</tr>`).join(''):`<tr><td class="empty" colspan="${headers.length}">暂无符合条件的数据</td></tr>`}</tbody></table></div>`;
  const dl=rows=>`<dl class="detail-grid coupon-details">${rows.map(([label,value])=>`<div><dt>${h(label)}</dt><dd>${h(value??'—')}</dd></div>`).join('')}</dl>`;
  function run(action,fn,done){let result;if(commit(action,()=>{result=fn();})){done?.(result);return true;}return false;}
  function error(form,message){const box=form.querySelector('[data-cp-error]');box.textContent=message;box.hidden=false;box.scrollIntoView({block:'nearest'});}
  const templatePill=t=>`<span class="badge ${t.status==='ENABLED'?'good':t.status==='PAUSED'?'warn':''}">${h(C.templateStatus(t))}</span>`;
  const sourceOf=c=>by('grantTasks',by('grantItems',c.grantItemId)?.taskId);
  let recipientState=null;
  function records(){
    return (tab==='templates'?db.couponData.templates.filter(t=>!t.deletedAt):db.couponData.batches).filter(r=>{
      const text=[r.id,r.name,r.ruleSnapshot?.name,template(r.templateId)?.name].join(' ').toLowerCase(),status=tab==='templates'?r.status:C.planState(r),issueStatus=tab==='batches'?C.issueState(db,r):'';
      return (!query.keyword||text.includes(query.keyword.toLowerCase()))&&(tab==='templates'?(!query.status||status===query.status):(!query.planStatus||status===query.planStatus)&&(!query.issueStatus||issueStatus===query.issueStatus))&&(!query.method||r.method===query.method)&&(!query.templateId||r.templateId===query.templateId);
    });
  }
  function render(){
    const pageInfo=COUPON_PAGES[current];if(!pageInfo)return;if(tab!==pageInfo.view){tab=pageInfo.view;query={};cpPage=1;selected.clear();}
    const token=tab+':'+location.hash;if(routeToken!==token){query={};if(tab==='batches')query.templateId=new URLSearchParams(location.hash.split('?')[1]||'').get('templateId')||'';routeToken=token;cpPage=1;}
    const d=db.couponData,all=records(),pages=Math.max(1,Math.ceil(all.length/cpSize));cpPage=Math.max(1,Math.min(cpPage,pages));const rows=all.slice((cpPage-1)*cpSize,cpPage*cpSize);
    const templateStates=[['ENABLED','已上架'],['PAUSED','已下架']],planStates=[['OPEN','开启'],['ENDED','结束']],issueStates=['ISSUING','ISSUED'].map(v=>[v,C.labels[v]]);
    const filtersHtml=`<form id="couponFilters" class="panel"><div class="filters">${field(tab==='templates'?'模板名称 / 编号':'计划 / 模板',input('keyword',query.keyword||'','text','placeholder="请输入"'))}${tab==='batches'?field('优惠券模板',sel('templateId',d.templates.map(t=>[t.id,t.name+' · '+t.id+(t.deletedAt?'（已删除）':'')]),query.templateId||''))+field('发放方式',sel('method',Object.entries(C.methodLabels),query.method||''))+field('计划状态',sel('planStatus',planStates,query.planStatus||''))+field('发放状态',sel('issueStatus',issueStates,query.issueStatus||'')):field('状态',sel('status',templateStates,query.status||''))}</div><div class="filter-actions"><button type="submit" class="btn primary">查询</button><button type="button" class="btn" data-cp="reset">重置</button></div></form>`;
    let headers,cells;
    if(tab==='templates'){
      headers=['优惠券 ID','优惠券名称','优惠规则','适用范围','关联发放计划数','模板状态','操作'];
      cells=rows.map(t=>{const issuing=d.batches.some(b=>b.templateId===t.id&&C.batchState(b)==='ENABLED'),voided=t.status==='VOID';return [`<span class="coupon-number">${h(t.id)}</span>`,`<strong>${h(t.name)}</strong>`,h(summary(t)),t.scope==='ALL'?'全部商品':`指定 ${d.scopes.filter(x=>x.templateId===t.id).length} 个商品`,button(String(d.batches.filter(b=>b.templateId===t.id).length),'relatedPlans',t.id),templatePill(t),`<div class="coupon-actions">${button('编辑','editTemplate',t.id,issuing?'disabled title="存在发放中的计划，当前模板不可编辑"':'')}${!voided&&t.status==='ENABLED'?button('新建发放','planFromTemplate',t.id):''}${!voided?button(t.status==='ENABLED'?'下架':'上架',t.status==='ENABLED'?'disableTemplate':'enableTemplate',t.id):''}${!voided?button('作废','deleteTemplate',t.id):''}</div>`];});
    }else{
      headers=['计划 ID','计划名称','优惠券模板','发放方式','发放人群','开启时间','券有效期','已发数量','计划状态','发放状态','操作'];
      cells=rows.map(b=>{const planState=C.planState(b),issueState=C.issueState(db,b),canOperate=planState==='OPEN'&&issueState!=='ISSUED',canEdit=canOperate&&template(b.templateId)?.status!=='VOID';return [`<span class="coupon-number">${h(b.id)}</span>`,`<strong>${h(b.name)}</strong>`,button(b.ruleSnapshot?.name||template(b.templateId)?.name,'planRule',b.id),h(C.methodLabels[b.method]),h(C.audienceText(b)),h(C.date(b.publishedAt)),`<span class="coupon-wrap coupon-date">${h(C.validityText(b))}</span>`,`${b.issued}`,pill(planState),pill(issueState),`<div class="coupon-actions">${button('发放详情','batchDetail',b.id)}${canEdit?button('编辑','editBatch',b.id):''}${canOperate?button('结束','endBatch',b.id):''}</div>`];});
    }
    const actions=tab==='templates'?'<button class="btn primary" data-cp="newTemplate">＋ 新建模板</button>':'<button class="btn primary" data-cp="newBatch">＋ 新建发放计划</button>';
    $('#content').innerHTML=`<div class="page-head"><div><h1>${h(pageInfo.name)}</h1><p>${h(pageInfo.desc)}</p></div><div class="btn-row"><a class="btn" href="coupon-client.html?v=v124-coupon-guide-20261123" target="_blank" rel="noopener">客户端领券演示</a>${actions}</div></div>${filtersHtml}<section class="panel"><div class="panel-title"><h3>${tabs[tab]}</h3><span class="muted">共 ${all.length} 条</span></div>${table(headers,cells)}<div class="pagination"><button class="btn small" data-cp="prev" ${cpPage===1?'disabled':''}>上一页</button><span>${cpPage} / ${pages}</span><button class="btn small" data-cp="next" ${cpPage===pages?'disabled':''}>下一页</button><select aria-label="优惠券每页条数" id="cpPageSize">${[10,20,50].map(n=>`<option value="${n}" ${n===cpSize?'selected':''}>${n} 条/页</option>`).join('')}</select></div></section>`;
    SelectControls.refresh($('#content'));const done=afterNavigation;afterNavigation=null;done?.();
  }
  function showTemplate(templateId='',readOnly=false,snapshot=null){
    const old=templateId?template(templateId):null,d=snapshot?{...snapshot}:old?{...old}:{name:'',face:2000,threshold:6000,scope:'ALL'};
    let skus=[...(snapshot?snapshot.skuIds:old?db.couponData.scopes.filter(x=>x.templateId===old.id).map(x=>x.skuId):[])];
    const body=`<form id="cpTemplateForm" class="form-grid" novalidate><div class="error-msg span2" data-cp-error hidden role="alert"></div>${field('模板名称',input('name',d.name,'text','maxlength="40" placeholder="请输入模板名称"'),'',true)}${field('券类型',`<select name="ruleType" aria-label="券类型"><option value="FIXED_AMOUNT">满减券</option><option value="DISCOUNT">折扣券</option></select>`,'门槛为 0 时表示无门槛。')}<div id="cpFace">${field('券面额（元）',input('face',C.money(d.face),'number','min="0.01" step="0.01"'),'',true)}</div><div id="cpDiscount">${field('折扣（折）',input('discount',d.discountTenths?d.discountTenths/10:8,'number','min="0.1" max="9.9" step="0.1"'),'如 8 折，最多一位小数。',true)}</div>${field('使用门槛（元）',input('threshold',C.money(d.threshold),'number','min="0" step="0.01"'),'按适用商品的活动折后金额判断门槛。',true)}${field('适用范围',`<select name="scope" aria-label="适用范围"><option value="ALL" ${d.scope==='ALL'?'selected':''}>全部商品</option><option value="SKU" ${d.scope==='SKU'?'selected':''}>指定商品</option></select>`,'',true)}<div class="field span2" id="cpScopeField" ${d.scope==='ALL'?'hidden':''}><span class="required">适用商品</span><div id="cpSelectedSkus"></div></div>${field('使用引导页面',`<select name="useDestination" aria-label="使用引导页面"><option value="SEARCH">商品搜索页</option><option value="CUSTOM">自定义页面</option></select>`,'客户端点击该券的「去使用」时生效。',true)}<div class="field" id="cpUsePathField" hidden><span class="required">页面路径</span>${input('usePath',d.usePath||'','text','maxlength="300" placeholder="例如：#/activity/summer"')}<div class="field-help">仅支持站内路径，以 /、./ 或 #/ 开头。</div></div><div class="notice span2">模板编辑和下架仅影响新建计划；存在发放中计划时不可编辑。作废会停止关联计划继续发券，并使尚未使用的已发券失效。</div></form>`;
    const mid=modal(snapshot?'计划券规则':readOnly?'优惠券模板详情':templateId?'编辑优惠券模板':'新建优惠券模板',body,readOnly?'<button class="btn" data-action="close">关闭</button>':'<button class="btn" data-action="close">取消</button><button class="btn primary" type="submit" form="cpTemplateForm">保存</button>',true);
    const form=$('#cpTemplateForm');
    const showSelection=()=>{
      const box=form.querySelector('#cpSelectedSkus');
      box.innerHTML=`<div class="coupon-sku-summary"><span aria-live="polite">${skus.length?'已选择 '+skus.length+' 个商品':'尚未选择商品'}</span>${readOnly?'':'<button type="button" class="btn small" data-sku-choose>＋ 选择商品</button>'}${skus.length?'<button type="button" class="link-btn" data-sku-selected>'+ (readOnly?'查看适用商品':'查看 / 调整已选商品')+'</button>':''}</div>`+(skus.length?`<div class="field-help">${h(skus.slice(0,3).map(id=>Model.get(db,'products',id)?.['商品名称']||id).join('、'))}${skus.length>3?' 等':''}</div>`:'');
      const apply=ids=>{skus=ids;showSelection();};
      box.querySelector('[data-sku-choose]')?.addEventListener('click',()=>chooseSkus(skus,apply));
      box.querySelector('[data-sku-selected]')?.addEventListener('click',()=>readOnly?showSkus(skus):chooseSkus(skus,apply,true));
    };
    form.elements.scope.onchange=()=>{form.querySelector('#cpScopeField').hidden=form.elements.scope.value!=='SKU';SelectControls.refresh(form);};form.elements.scope.onchange();
    form.elements.ruleType.value=d.ruleType||'FIXED_AMOUNT';
    const toggleRule=()=>{const discount=form.elements.ruleType.value==='DISCOUNT';form.querySelector('#cpFace').hidden=discount;form.querySelector('#cpDiscount').hidden=!discount;};form.elements.ruleType.onchange=toggleRule;toggleRule();
    form.elements.useDestination.value=d.useDestination||'SEARCH';
    const toggleDestination=()=>{const custom=form.elements.useDestination.value==='CUSTOM';form.querySelector('#cpUsePathField').hidden=!custom;form.elements.usePath.disabled=!custom;SelectControls.refresh(form);};form.elements.useDestination.onchange=toggleDestination;toggleDestination();
    showSelection();
    if(readOnly){form.querySelectorAll('input,select,textarea').forEach(n=>n.disabled=true);form.classList.add('coupon-readonly');SelectControls.refresh(form);return;}
    form.onsubmit=e=>{e.preventDefault();try{const fd=new FormData(form),data=Object.fromEntries(fd),payload={name:data.name,currency:'CNY',ruleType:data.ruleType,discountTenths:Number(data.discount)*10,face:data.ruleType==='DISCOUNT'?0:C.minor(data.face),threshold:C.minor(data.threshold),scope:data.scope,skuIds:data.scope==='SKU'?[...skus]:[],useDestination:data.useDestination,usePath:data.useDestination==='CUSTOM'?data.usePath.trim():''};if(!run('保存优惠券模板',()=>C.saveTemplate(db,payload,templateId),()=>{closeModal(mid);go('templates',()=>toast('模板已保存；已有计划和已发券不受影响'));}))error(form,lastCommitError);}catch(err){error(form,err.message);}};SelectControls.refresh(form);
  }
  function chooseSkus(initialIds,onConfirm,selectedOnly=false){
    const picked=new Set(initialIds);let keyword='',status='',page=1;const size=10;
    const mid=modal('选择适用商品',`<form class="coupon-recipient-filters" data-sku-filters><input name="keyword" aria-label="商品名称 / 商品 ID" placeholder="输入商品名称或商品 ID"><select name="status" aria-label="商品状态"><option value="">全部状态</option><option>上架</option><option>下架</option></select><button type="submit" class="btn primary">查询</button><button type="button" class="btn" data-sku-reset>重置</button></form><div class="coupon-sku-toolbar"><label><input type="checkbox" data-sku-only ${selectedOnly?'checked':''}>仅看已选商品</label><span class="field-help">翻页、查询后保留已选；确认后回填表单。</span></div><div data-sku-table></div>`,`<span class="coupon-sku-count" aria-live="polite"></span><button type="button" class="link-btn" data-sku-clear>清空已选</button><button type="button" class="btn" data-action="close">取消</button><button type="button" class="btn primary" data-sku-confirm>确认选择</button>`,true);
    const root=$('#'+mid),form=root.querySelector('[data-sku-filters]'),list=root.querySelector('[data-sku-table]');let visible=[];
    function sync(){
      const all=list.querySelector('[data-sku-all]'),count=visible.filter(p=>picked.has(p.uid)).length;
      all.checked=visible.length>0&&count===visible.length;all.indeterminate=count>0&&count<visible.length;all.disabled=!visible.length;
      root.querySelector('.coupon-sku-count').textContent='已选择 '+picked.size+' 个商品';root.querySelector('[data-sku-clear]').disabled=!picked.size;
    }
    function draw(){
      const all=db.products.filter(p=>(!keyword||[p['商品名称'],p['商品ID']].join(' ').toLowerCase().includes(keyword.toLowerCase()))&&(!status||p['状态']===status)&&(!selectedOnly||picked.has(p.uid))),pages=Math.max(1,Math.ceil(all.length/size));page=Math.max(1,Math.min(page,pages));visible=all.slice((page-1)*size,page*size);
      list.innerHTML=table(['<input type="checkbox" aria-label="选择本页商品" data-sku-all>','商品 ID','商品名称','游戏类别','商品类型','履约方式','状态'],visible.map(p=>[`<input type="checkbox" data-sku-id="${h(p.uid)}" aria-label="选择商品 ${h(p['商品ID'])}" ${picked.has(p.uid)?'checked':''}>`,h(p['商品ID']),`<span class="coupon-wrap">${h(p['商品名称'])}</span>`,h(Model.get(db,'games',p.refs?.['绑定游戏类别'])?.['游戏名称']||p['绑定游戏类别']||'—'),h(p['商品类型']),h(p['账号类型']),`<span class="badge ${p['状态']==='上架'?'good':''}">${h(p['状态'])}</span>`]))+`<div class="pagination"><span>共 ${all.length} 条 · ${size} 条/页</span><button type="button" class="btn small" data-sku-prev ${page===1?'disabled':''}>上一页</button><span>${page} / ${pages}</span><button type="button" class="btn small" data-sku-next ${page===pages?'disabled':''}>下一页</button></div>`;
      list.querySelector('[data-sku-prev]').onclick=()=>{page--;draw();};list.querySelector('[data-sku-next]').onclick=()=>{page++;draw();};sync();
    }
    form.onsubmit=e=>{e.preventDefault();keyword=form.elements.keyword.value.trim();status=form.elements.status.value;page=1;draw();};
    root.querySelector('[data-sku-reset]').onclick=()=>{form.reset();keyword='';status='';selectedOnly=false;root.querySelector('[data-sku-only]').checked=false;page=1;SelectControls.refresh(form);draw();};
    root.querySelector('[data-sku-only]').onchange=e=>{selectedOnly=e.target.checked;page=1;draw();};
    list.onchange=e=>{const check=e.target;if(check.hasAttribute('data-sku-all')){visible.forEach(p=>check.checked?picked.add(p.uid):picked.delete(p.uid));draw();}else if(check.hasAttribute('data-sku-id')){check.checked?picked.add(check.dataset.skuId):picked.delete(check.dataset.skuId);if(selectedOnly)draw();else sync();}};
    root.querySelector('[data-sku-clear]').onclick=()=>{picked.clear();draw();};
    root.querySelector('[data-sku-confirm]').onclick=()=>{onConfirm([...picked]);closeModal(mid);};
    SelectControls.refresh(form);draw();
  }
  function readOnlyList(title,headers,rows,metadata,searchLabel){
    const mid=modal(title,dl(metadata)+'<div class="cp-readonly-list"></div>','<button class="btn" data-action="close">关闭</button>',true),root=$('#'+mid+' .cp-readonly-list');
    let keyword='',page=1;const size=20;
    function draw(){
      const all=rows.filter(row=>!keyword||row.join(' ').toLowerCase().includes(keyword.toLowerCase())),pages=Math.max(1,Math.ceil(all.length/size));page=Math.max(1,Math.min(page,pages));
      root.innerHTML=`<form class="coupon-recipient-filters"><input name="keyword" aria-label="${h(searchLabel)}" value="${h(keyword)}" placeholder="${h(searchLabel)}"><button type="submit" class="btn primary">查询</button><button type="button" class="btn" data-list="reset">重置</button></form><p class="field-help">共 ${all.length} 条</p>`+table(headers,all.slice((page-1)*size,page*size).map(row=>row.map(h)))+`<div class="pagination"><button class="btn small" type="button" data-list="prev" ${page===1?'disabled':''}>上一页</button><span>${page} / ${pages}</span><button class="btn small" type="button" data-list="next" ${page===pages?'disabled':''}>下一页</button></div>`;
      root.querySelector('form').onsubmit=e=>{e.preventDefault();keyword=e.target.elements.keyword.value.trim();page=1;draw();};
      root.querySelector('[data-list="reset"]').onclick=()=>{keyword='';page=1;draw();};
      root.querySelector('[data-list="prev"]').onclick=()=>{page--;draw();};root.querySelector('[data-list="next"]').onclick=()=>{page++;draw();};
    }draw();
  }
  function showSkus(ids){readOnlyList('适用商品明细',['商品 ID','商品名称'],ids.map(id=>{const p=Model.get(db,'products',id);return [p?.['商品ID']||id,p?.['商品名称']||'历史商品（已不存在）'];}),[['适用商品数',ids.length+' 个']],'搜索商品 ID / 名称');}
  function showAudience(id){const b=batch(id);if(b.method!=='MANUAL')return;readOnlyList('发放人群名单',['用户 UID','用户昵称'],(b.recipientSnapshot||C.audienceUsers(db,b)).map(uid=>{const u=db.users.find(u=>u['用户UID']===uid);return [uid,u?(u['用户昵称']||u['昵称']||'未设置昵称'):'历史用户（已不存在）'];}),[['计划名称',b.name],['计划 ID',b.id],['人群条件',C.audienceText(b)],['注册时间范围',b.audienceConditions?.registeredFrom?C.date(b.audienceConditions.registeredFrom)+' 至 '+C.date(b.audienceConditions.registeredTo):'不限'],['消费商品',(b.audienceConditions?.paidSkuIds||[]).map(pid=>Model.get(db,'products',pid)?.['商品名称']||pid).join('、')||'不限'],['名单口径','创建时固定名单'],['导入文件',b.audienceFileName||'未使用 Excel 名单'],['名单人数',(b.recipientSnapshot||C.audienceUsers(db,b)).length+' 人']],'搜索用户 UID / 昵称');}
  const quotaFull=b=>b.limit!==null&&b.issued>=b.limit;
  const closingRule=b=>b.method==='MANUAL'&&!b.legacyPlan?'执行完成后自动结束':b.issueTo?C.date(b.issueTo):'历史计划未设截止时间';
  const closingReason=b=>C.batchState(b)!=='CLOSED'?'—':b.endReason||(b.endedAt?'历史结束（未记录原因）':'到达发放截止时间');
  function showBatch(batchId='',templateId=''){
    const editing=Boolean(batchId),old=batchId?batch(batchId):null,d=old?{...old}:{name:'',templateId,method:'MANUAL',limit:null,userLimit:null,validityType:'FIXED',validFrom:C.now(),validTo:C.at(C.now(),30),validDays:7,audienceType:'ALL',audienceUids:[],audienceFileName:'',timingType:'IMMEDIATE'};
    const choices=db.couponData.templates.filter(t=>t.status==='ENABLED'&&!t.deletedAt);
    if(batchId&&!choices.some(t=>t.id===d.templateId))choices.unshift({...template(d.templateId),name:d.ruleSnapshot.name+'（原计划保留）'});
    const radios=(name,options,value)=>`<div class="coupon-radio-row">${options.map(([v,l,disabled])=>`<label class="coupon-radio ${disabled?'disabled':''}"><input type="radio" name="${name}" aria-label="${l}" value="${v}" ${v===value?'checked':''} ${disabled?'disabled':''}><span>${l}</span></label>`).join('')}</div>`;
    const body=`<form id="cpBatchForm" class="form-grid" novalidate>
      <div class="error-msg span2" data-cp-error hidden role="alert"></div>
      ${field('计划名称','<input name="batchName" aria-label="计划名称" maxlength="60" placeholder="如：10月运营发券" value="'+h(d.name)+'">','',true)}
      ${field('优惠券模板',`<select name="templateId" aria-label="优惠券模板"><option value="">请选择已上架模板</option>${choices.map(t=>`<option value="${h(t.id)}" ${t.id===d.templateId?'selected':''}>${h(t.name)} · ${h(t.id)} · ${h(summary(t))}</option>`).join('')}</select>`,'',true)}
      <div class="notice span2" id="cpBatchRule">请选择模板查看优惠规则。</div>
      ${field('发放方式',`<select name="method" aria-label="发放方式">${Object.entries(C.methodLabels).map(([v,l])=>`<option value="${v}" ${v===d.method?'selected':''}>${l}</option>`).join('')}</select>`,'人工发放由所选场景事件触发。',true)}
      <div class="field span2" id="cpTriggerScenes"><span class="required">触发场景</span><div class="coupon-scene-groups"><fieldset class="coupon-scene-group"><legend>页面访问</legend><div class="coupon-check-grid">${[['HOME','首页'],['PRODUCT_DETAIL','商品详情页'],['GAME_LIST','游戏列表']].map(([v,l])=>`<label><input type="checkbox" name="triggerScenes" value="${v}"> ${l}</label>`).join('')}</div><small>用户进入所选商城页面时命中；商品详情页触发计划仅支持单商品模板。</small></fieldset><fieldset class="coupon-scene-group"><legend>业务事件</legend><div class="coupon-check-grid">${[['NEW_USER_REGISTERED','账号创建成功'],['CREATE_ORDER','订单创建成功'],['PAYMENT_SUCCESS','支付成功']].map(([v,l])=>`<label><input type="checkbox" name="triggerScenes" value="${v}"> ${l}</label>`).join('')}</div><small>以 YOPLAY 服务端确认的事件触发；同一账号或订单事件按唯一事件标识处理。订单创建成功后发放的券用于后续订单。</small></fieldset></div><div class="field-help">页面访问与业务事件可组合选择；命中任一已选场景时校验计划、人群与额度。领取规则在同一计划内共享。</div></div>
      <div class="field span2" id="cpEventRepeat"><span class="required">领取规则</span>${radios('repeatPolicy',Object.entries(C.repeatPolicyLabels),d.repeatPolicy||'CYCLE')}<div class="field-help">仅领取一次：每人本计划最多领取一张。可重复领取：仅在上张券原有效期结束后再次命中触发条件时发放；注册场景不会因重复登录再次发券。</div></div>
      ${field('发放人群',radios('audienceType',[['ALL','全部用户'],['UIDS','模板导入 UID 名单'],['CONDITIONS','条件组合指定人群']],d.audienceType),'触发时实时校验人群资格；新注册场景以新建的 YOPLAY UID 校验。',true)}
      <div class="field span2" id="cpConditions"><span>指定人群条件（同时满足）</span><label><input type="checkbox" name="useRegistration">指定注册时间用户</label><div class="coupon-date-inputs"><input type="datetime-local" name="registeredFrom" aria-label="注册开始时间"><span>至</span><input type="datetime-local" name="registeredTo" aria-label="注册结束时间"></div><select name="paymentAudience" aria-label="付费条件"><option value="">不限付费状态</option><option value="UNPAID">未付费用户</option><option value="PAID_ANY">已付费用户 · 任意消费</option><option value="PAID_SKU">已付费用户 · 指定商品消费</option></select><div id="cpPaidSkus"><button type="button" class="btn small" id="cpChoosePaid">选择消费商品</button><span id="cpPaidCount"></span></div><div class="field-help">多个条件同时满足，取交集；付费按支付成功订单判断。</div></div>
      <div class="field span2" id="cpAudienceField"><span class="required">导入用户 UID</span><div class="coupon-upload"><a class="btn small" href="assets/templates/coupon-audience-template.xlsx" download="优惠券指定人群导入模板.xlsx">下载 Excel 模板</a><input name="audienceFile" type="file" aria-label="上传指定人群 Excel" accept=".xlsx"></div><div class="field-help">仅支持 .xlsx，且只能有一个含数据的工作表；首列为 UID，从第 2 行起每行填写一个，使用文本格式保留前导零与长 UID。重复 UID 自动去重。原型单次最多 10,000 行，文件不超过 5 MB。</div><div class="coupon-import-result" id="cpImportResult" aria-live="polite"></div></div>
      ${field('发放时间',radios('timingType',[['IMMEDIATE','立即发放'],['SCHEDULED','定时发放（暂不支持）',true]],'IMMEDIATE'),'创建后立即生效。',true,true)}
      <div class="field span2" id="cpTimingHelp"><div class="field-help"></div></div>
      ${field('券有效期',radios('validityType',[['FIXED','固定周期'],['AFTER_RECEIPT','领取后有效']],d.validityType),'',true,true)}
      <div class="field span2" id="cpFixedDates"><span class="required">券有效期</span><div class="coupon-date-inputs">${input('validFrom',local(d.validFrom),'datetime-local')}<span>至</span>${input('validTo',local(d.validTo),'datetime-local')}</div></div>
      <div class="field span2" id="cpRelativeDays"><span class="required">领取后有效时长</span><div class="coupon-days">领取后 ${input('validDays',Math.floor((d.validDurationSeconds??(d.validDays||7)*86400)/86400),'number','min="0" step="1"')} 天 ${input('validHours',Math.floor(((d.validDurationSeconds??(d.validDays||7)*86400)%86400)/3600),'number','min="0" max="23" step="1"')} 小时 ${input('validMinutes',Math.floor(((d.validDurationSeconds??(d.validDays||7)*86400)%3600)/60),'number','min="0" max="59" step="1"')} 分 ${input('validSeconds',(d.validDurationSeconds??(d.validDays||7)*86400)%60,'number','min="0" max="59" step="1"')} 秒内有效</div><div class="field-help">有效期从实际到账时刻起算，按天、时、分、秒累加；到达失效时刻后不可使用。</div></div>
       <div class="field span2" id="cpIssueDeadline"><span class="required">发放截止时间</span>${input('issueTo',local(d.issueTo),'datetime-local','required')}<div class="field-help">场景触发或接口发放须设置截止时间；截止后不再新发券。</div></div>
      <div class="notice span2">计划创建后立即开启。未结束前可编辑有效期、接口截止时间及触发场景等允许字段；结束后仅供查看。模板作废会停止本计划继续发券。</div>
    </form>`;
    const mid=modal(batchId?'编辑发放计划':'新建发放计划',body,'<button class="btn" data-action="close">取消</button><button class="btn primary" type="submit" form="cpBatchForm">'+(editing?'保存':'创建')+'</button>',true),form=$('#cpBatchForm');
    let importedUids=[...(d.audienceUids||[])],importedFile=d.audienceFileName||'',uploadVersion=0,uploading=false;
    $('#cpImportResult').textContent=d.audienceType==='UIDS'&&importedUids.length?`已导入 ${importedUids.length} 个 UID（${importedFile||'历史指定人群'}）`:'尚未导入 UID';
    let paidSkuIds=[...(d.audienceConditions?.paidSkuIds||[])];
    const ac=d.audienceConditions||{};form.elements.useRegistration.checked=!!ac.registeredFrom;form.elements.registeredFrom.value=local(ac.registeredFrom);form.elements.registeredTo.value=local(ac.registeredTo);form.elements.paymentAudience.value=ac.payment||'';form.querySelectorAll('input[name="triggerScenes"]').forEach(n=>n.checked=(d.triggerScenes||[]).includes(n.value));
    const conditions=()=>({registeredFrom:form.elements.useRegistration.checked&&form.elements.registeredFrom.value?new Date(form.elements.registeredFrom.value).toISOString():null,registeredTo:form.elements.useRegistration.checked&&form.elements.registeredTo.value?new Date(form.elements.registeredTo.value).toISOString():null,payment:form.elements.paymentAudience.value,paidSkuIds:[...paidSkuIds]});
    const lockEditFields=()=>{
      if(!editing)return;
       const editable=new Set(['triggerScenes','validityType','validFrom','validTo','validDays','validHours','validMinutes','validSeconds','issueTo']);
      form.classList.add('coupon-editing');
      form.querySelectorAll('input,select,textarea,button').forEach(el=>{
        if(el.type==='submit')return;
        el.disabled=!(el.name&&editable.has(el.name));
      });
    };
    $('#cpChoosePaid').onclick=()=>chooseSkus(paidSkuIds,ids=>{paidSkuIds=ids;update();});
    const update=()=>{
      const manual=form.elements.method.value==='MANUAL',audience=manual,selectedScenes=[...form.querySelectorAll('input[name="triggerScenes"]:checked')].map(n=>n.value),triggered=manual&&selectedScenes.length>0;if(triggered&&!editing)form.elements.validityType.value='AFTER_RECEIPT';const relative=form.elements.validityType.value==='AFTER_RECEIPT',pack=audience&&form.elements.audienceType.value==='CONDITIONS',uids=audience&&form.elements.audienceType.value==='UIDS';
      $('#cpEventRepeat').hidden=!triggered;$('#cpTriggerScenes').hidden=!manual;form.querySelectorAll('input[name="triggerScenes"]').forEach(n=>n.disabled=!manual);
      form.elements.audienceType[0].closest('.field').hidden=!audience;$('#cpConditions').hidden=!pack;$('#cpAudienceField').hidden=!uids;form.elements.audienceFile.disabled=!uids;$('#cpPaidSkus').hidden=!pack||form.elements.paymentAudience.value!=='PAID_SKU';$('#cpPaidCount').textContent='已选 '+paidSkuIds.length+' 个商品';
      $('#cpIssueDeadline').hidden=manual&&!triggered;form.elements.issueTo.disabled=manual&&!triggered;
      $('#cpFixedDates').hidden=relative;form.elements.validFrom.disabled=relative;form.elements.validTo.disabled=relative;
      $('#cpRelativeDays').hidden=!relative;for(const key of ['validDays','validHours','validMinutes','validSeconds'])form.elements[key].disabled=!relative;
      if(editing){
         form.elements.issueTo.disabled=manual&&!triggered;
        lockEditFields();
      }

      const count=pack?C.audienceUsers(db,{audienceType:'CONDITIONS',audienceConditions:conditions()}).length:uids?importedUids.length:db.users.length;
      $('#cpTimingHelp .field-help').textContent=triggered?`当前符合条件 ${count} 人（仅供预览）；命中所选场景事件时实时校验资格。`:manual?'请至少选择一个触发场景。':'创建后立即接收接口请求；无需选择发放人群，由接口调用方传入用户 UID、业务名称、来源系统及唯一奖励明细编号。';
      SelectControls.refresh(form);
    };
    form.elements.templateId.onchange=()=>{
      const t=template(form.elements.templateId.value),saved=batchId&&d.templateId===form.elements.templateId.value?d.ruleSnapshot:null;
      const ids=saved?saved.skuIds:db.couponData.scopes.filter(x=>x.templateId===t?.id).map(x=>x.skuId),box=$('#cpBatchRule');
      box.textContent=t?summary(saved||t)+'；'+((saved||t).scope==='ALL'?'全部商品':'指定 '+ids.length+' 个商品')+'。规则随计划保存，后续模板变更不影响本计划。':'请选择模板查看优惠规则。';
      if(t&&(saved||t).scope==='SKU'){box.insertAdjacentHTML('beforeend',' <button type="button" class="link-btn">查看适用商品</button>');box.querySelector('button').onclick=()=>showSkus(ids);}update();
    };
    form.addEventListener('change',e=>{if(['method','triggerScenes','audienceType','validityType','useRegistration','paymentAudience','registeredFrom','registeredTo'].includes(e.target.name))update();});form.elements.templateId.onchange();
    form.elements.audienceFile.onchange=async()=>{
      const file=form.elements.audienceFile.files[0],ticket=++uploadVersion,box=$('#cpImportResult'),submit=$('#'+mid+' .modal-foot button[type=submit]');
      importedUids=[];importedFile='';uploading=false;box.classList.remove('bad');update();
      if(!file){box.textContent='尚未导入 UID';submit.disabled=false;return;}
      uploading=true;submit.disabled=true;box.textContent='正在读取并校验 UID…';
      try{
        if(!/\.xlsx$/i.test(file.name))throw Error('仅支持 .xlsx Excel 文件');
        if(file.size>CouponAudience.maxBytes)throw Error('Excel 文件不能超过 5 MB');
        const parsed=CouponAudience.parse(await file.arrayBuffer());
        if(ticket!==uploadVersion||!form.isConnected)return;
        const issue=C.audienceIssue(db,parsed.uids);if(issue)throw Error(issue);
        importedUids=parsed.uids;importedFile=file.name;box.textContent=`${file.name}：已导入 ${parsed.uids.length} 个有效 UID`+(parsed.duplicates?`，已去除 ${parsed.duplicates} 条重复记录`:'');
      }catch(err){if(ticket===uploadVersion&&form.isConnected){box.classList.add('bad');box.textContent='导入失败：'+err.message;}}
      finally{if(ticket===uploadVersion&&form.isConnected){uploading=false;submit.disabled=false;update();}}
    };
    form.onsubmit=e=>{e.preventDefault();try{
      if(uploading)throw Error('请等待 Excel 校验完成');
      const fd=new FormData(form),data=Object.fromEntries(fd),time=C.now();
      if(editing){
        data.batchName=d.name;data.templateId=d.templateId;data.method=d.method;data.audienceType=d.audienceType;data.timingType=d.timingType;data.repeatPolicy=d.repeatPolicy||'CYCLE';
        data.audienceConditions=d.audienceConditions||{};data.audienceUids=d.audienceUids||[];data.audienceFileName=d.audienceFileName||'';
        data.validityType=data.validityType||d.validityType;data.validDays=data.validDays||d.validDays;
      }
      const durationSeconds=['validDays','validHours','validMinutes','validSeconds'].reduce((sum,k)=>sum+(Number(data[k])||0)*({validDays:86400,validHours:3600,validMinutes:60,validSeconds:1}[k]),0);
       const hasAudience=data.method==='MANUAL',triggerScenes=[...form.querySelectorAll('input[name="triggerScenes"]:checked')].map(n=>n.value),triggered=hasAudience&&triggerScenes.length>0;
       const payload={name:data.batchName,templateId:data.templateId,method:data.method,eventType:null,repeatPolicy:triggered?(editing?d.repeatPolicy:data.repeatPolicy):null,limit:editing?d.limit:null,userLimit:editing?d.userLimit:null,audienceType:hasAudience?data.audienceType:'ALL',audienceConditions:hasAudience&&data.audienceType==='CONDITIONS'?(editing?data.audienceConditions:conditions()):{},audienceUids:hasAudience&&data.audienceType==='UIDS'?(editing?[...data.audienceUids]:[...importedUids]):[],audienceFileName:hasAudience&&data.audienceType==='UIDS'?(editing?data.audienceFileName:importedFile):'',timingType:data.timingType,validityType:data.validityType,validDays:durationSeconds%86400===0?durationSeconds/86400:null,validDurationSeconds:data.validityType==='AFTER_RECEIPT'?durationSeconds:null,issueFrom:editing?d.issueFrom:time,triggerScenes:hasAudience?triggerScenes:['API_REQUEST'],issueTo:data.issueTo?new Date(data.issueTo).toISOString():(editing?d.issueTo:null)};
      for(const k of ['validFrom','validTo'])payload[k]=data[k]?new Date(data[k]).toISOString():null;
      if(hasAudience&&payload.audienceType==='UIDS'&&!importedUids.length)throw Error('请上传 Excel 导入指定人群 UID');
      if(payload.audienceType==='CONDITIONS'&&form.elements.useRegistration.checked&&(!payload.audienceConditions.registeredFrom||!payload.audienceConditions.registeredTo))throw Error('请完整填写注册时间范围');
       if(!run(editing?'编辑发放计划':'创建发放计划',()=>{const b=C.saveBatch(db,payload,batchId,time);if(!editing)C.activatePlan(db,b.id,time);return b;},b=>{closeModal(mid);if(current==='couponGrants')templateUrl('');go('batches',()=>toast(editing?'发放计划已保存':b.method==='MANUAL'?'场景触发计划已创建并开启':'接口发放计划已创建并开启'));}))error(form,lastCommitError);
    }catch(err){error(form,err.message==='Invalid time value'?'请完整填写有效日期时间':err.message);}};
  }
  function batchDetail(id){
    const b=batch(id);recipientState={id,uidPhone:'',orderId:'',redeemed:'',page:1};
      modal('发放详情',dl([['发放方式',C.methodLabels[b.method]],['发放人群',C.audienceText(b)],['触发场景',(b.triggerScenes||[]).map(scene=>C.triggerSceneLabels[scene]||scene).join('、')||'历史计划未配置'],['领取规则',b.method==='MANUAL'&&b.repeatPolicy?C.repeatPolicyLabels[b.repeatPolicy]:'不适用'],['发放截止时间',b.method==='MANUAL'&&!b.repeatPolicy?'不适用':C.date(b.issueTo)]])+'<div id="cpPlanRecipients"></div>','<button class="btn" data-action="close">关闭</button>',true);refreshRecipients();
  }
  function refreshRecipients(){
    const root=$('#cpPlanRecipients');if(!root||!recipientState)return;const q=recipientState;
    const all=C.recipients(db,q.id).filter(r=>{const phone=Model.get(db,'users',r.coupon.userId)?.['手机号']||'';const orderIds=r.uses.map(u=>u.orderId||'').join(' ');const redeemed=r.uses.some(u=>u.status==='REDEEMED'||u.status==='RETURNED'||u.redeemedAt);return (!q.uidPhone||[r.uid,phone].join(' ').toLowerCase().includes(q.uidPhone.toLowerCase()))&&(!q.orderId||orderIds.toLowerCase().includes(q.orderId.toLowerCase()))&&(q.redeemed===''||(q.redeemed==='YES'?redeemed:!redeemed));}).sort((a,b)=>Date.parse(b.receivedAt)-Date.parse(a.receivedAt));
    const size=10,pages=Math.max(1,Math.ceil(all.length/size));q.page=Math.min(q.page,pages);const rows=all.slice((q.page-1)*size,q.page*size);
    root.innerHTML='<h3 class="section-title">发放明细</h3><p class="field-help">每张已到账的券一条记录。查询支持 UID/手机号、订单编号和是否核销。</p>'+`<form id="cpRecipientFilters" class="coupon-recipient-filters"><input name="uidPhone" aria-label="UID/手机号" value="${h(q.uidPhone)}" placeholder="请输入 UID 或手机号"><input name="orderId" aria-label="订单编号" value="${h(q.orderId)}" placeholder="请输入订单编号">${sel('redeemed',[['','全部'],['YES','已核销'],['NO','未核销']],q.redeemed).replace('aria-label="redeemed"','aria-label="是否核销"')}<button class="btn primary" type="submit">查询</button><button class="btn" type="button" id="cpRecipientReset">重置</button></form><div class="coupon-recipient-tools">共 ${all.length} 张券<button type="button" class="btn small" id="cpRecipientExport">导出当前查询结果（CSV）</button></div>`+table(['用户 UID','用户手机号','用户昵称','获券来源','领取时间','有效期','券使用状态','最近核销时间','订单编号'],rows.map(r=>{const c=r.coupon;const phone=Model.get(db,'users',r.coupon.userId)?.['手机号']||'—';const orderIds=r.uses.map(u=>u.orderId).filter(Boolean).join('、')||'—';return [h(r.uid),h(phone),h(r.nickname),`<strong>${h(r.channel)}</strong><small class="coupon-source">${h(r.channel!=='后台发放'?'业务：'+(r.activityName||r.sourceSystem):'操作人：'+r.operator)}</small>`,`<span class="coupon-date">${h(C.date(r.receivedAt))}</span>`,`<span class="coupon-date">${h(C.date(c.validFrom))}<br>至 ${h(C.date(c.validTo))}</span>`,pill(C.displayStatus(c),c.revokeReason==='优惠券模板作废'?'已作废':undefined),h(C.date(r.redeemedAt)),h(orderIds)];}))+`<div class="pagination"><button type="button" class="btn small" id="cpRecipientPrev" ${q.page===1?'disabled':''}>上一页</button><span>${q.page} / ${pages}</span><button type="button" class="btn small" id="cpRecipientNext" ${q.page===pages?'disabled':''}>下一页</button></div>`;
    SelectControls.refresh(root);
    $('#cpRecipientFilters').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);q.uidPhone=f.get('uidPhone').trim();q.orderId=f.get('orderId').trim();q.redeemed=f.get('redeemed')||'';q.page=1;refreshRecipients();};
    $('#cpRecipientReset').onclick=()=>{q.uidPhone='';q.orderId='';q.redeemed='';q.page=1;refreshRecipients();};
    $('#cpRecipientExport').onclick=()=>exportRecipients(all,q.id);
    $('#cpRecipientPrev').onclick=()=>{q.page--;refreshRecipients();};$('#cpRecipientNext').onclick=()=>{q.page++;refreshRecipients();};
  }
  function exportRecipients(rows,batchId){
    const headers=['用户 UID','用户手机号','用户昵称','获券来源','来源系统/操作人','领取时间','有效期开始','有效期结束','券使用状态','最近核销时间','订单编号'];
    const values=rows.map(r=>{const c=r.coupon,phone=Model.get(db,'users',c.userId)?.['手机号']||'—',source=r.channel==='后台发放'?'操作人：'+(r.operator||'—'):'业务：'+(r.activityName||r.sourceSystem||'—'),status=c.revokeReason==='优惠券模板作废'?'已作废':C.labels[C.displayStatus(c)]||C.displayStatus(c);return [r.uid,phone,r.nickname,r.channel,source,C.date(r.receivedAt),C.date(c.validFrom),C.date(c.validTo),status,C.date(r.redeemedAt),r.uses.map(u=>u.orderId).filter(Boolean).join('、')||'—'];});
    const csv=[headers,...values].map(row=>row.map(v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(',')).join('\r\n'),blob=new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`发放明细_${batchId}_${new Date().toISOString().slice(0,10)}.csv`;a.click();URL.revokeObjectURL(url);
  }
  function pricingHtml(r){return `<div class="coupon-price-grid">${[['商品折后金额','¥ '+C.money(r.total)],['优惠券抵扣','− ¥ '+C.money(r.discount)],['券后应付','¥ '+C.money(r.payable)]].map(([l,v])=>`<div><small>${l}</small><strong>${v}</strong></div>`).join('')}</div>`+dl([['券名称',r.ruleSnapshot.name],['供货商活动',r.promotion],['优惠承担方','平台'],['供货商结算','沿用原结算规则'],['适用商品门槛金额','¥ '+C.money(r.base)],['优惠规则',summary(r.ruleSnapshot)]])+'<h3 class="section-title">商品金额快照</h3>'+table(['商品','数量','折后金额','券优惠分摊','券后金额'],r.lines.map(l=>{const discount=r.allocations.find(a=>a.skuId===l.skuId)?.discount||0;return [h(l.name||Model.get(db,'products',l.skuId)?.['商品名称']||l.skuId),l.quantity,'¥ '+C.money(l.amountMinor),'¥ '+C.money(discount),'¥ '+C.money(l.amountMinor-discount)];}));}
  document.addEventListener('submit',e=>{if(e.target.id==='couponFilters'){e.preventDefault();query=Object.fromEntries(new FormData(e.target));if(tab==='batches')templateUrl(query.templateId||'');cpPage=1;selected.clear();render();}});
  document.addEventListener('change',e=>{if(e.target.id==='cpPageSize'){cpSize=Number(e.target.value);cpPage=1;render();}});
  document.addEventListener('click',e=>{const b=e.target.closest('[data-cp]');if(!b||b.disabled)return;const action=b.dataset.cp,id=b.dataset.id;
    if(action==='relatedPlans')return navigate('couponGrants',{templateId:id});
    if(action==='reset'){if(tab==='batches')templateUrl('');query={};cpPage=1;selected.clear();return render();}if(['prev','next'].includes(action)){cpPage+=action==='prev'?-1:1;selected.clear();return render();}
    if(action==='viewAudience')return showAudience(id);
    if(action==='newBatch')return showBatch();if(action==='editBatch')return showBatch(id);if(action==='batchDetail')return batchDetail(id);
    if(action==='newTemplate')return showTemplate();if(action==='editTemplate')return showTemplate(id);if(action==='planFromTemplate')return showBatch('',id);if(action==='planRule')return showTemplate(batch(id).templateId,true,batch(id).ruleSnapshot);
    if(['disableTemplate','enableTemplate'].includes(action)){const state=action==='disableTemplate'?'PAUSED':'ENABLED',name=state==='PAUSED'?'下架模板':'上架模板';return confirmAction(name,'仅影响后续新建计划；已有计划和已发券继续按保存的规则执行。',()=>run(name,()=>C.setTemplateStatus(db,id,state),()=>{render();toast('模板状态已更新');}));}
    if(action==='deleteTemplate')return confirmAction('作废模板','作废后停止关联计划继续发券，并将已发放但尚未使用的券置为不可用；历史订单和核销记录保留。确认作废？',()=>run('作废优惠券模板',()=>C.deleteTemplate(db,id),()=>{render();toast('模板已作废；关联计划已停止发放');}));
    if(action==='endBatch'){
      const name='结束计划',b=batch(id),message='结束后不能继续发券，也不能重新开启；已发券仍按原有效期使用。';
      return confirmAction(name,message,()=>run(name,()=>C.setBatchStatus(db,id,'CLOSED'),()=>{render();toast('计划已结束');}));
    }
  });
  const baseDetails=details;details=function(key,row){baseDetails(key,row);const order=key==='orders'?row:key==='refunds'?db.orders.find(o=>o['订单编号']===row['订单编号']):null;if(!order?.couponRedemptionId)return;const r=by('redemptions',order.couponRedemptionId);if(!r)return;const root=$$('.overlay').at(-1);root.querySelector('.modal-body').insertAdjacentHTML('beforeend','<h3 class="section-title">优惠券信息</h3>'+pricingHtml(r)+dl([['用券状态',C.labels[r.status]],['退款返券',C.labels[r.returnResult]],['用户券编号',r.couponId]]));};
  setInterval(()=>{if(db.couponData.userCoupons.some(c=>c.status==='AVAILABLE'&&Date.now()>=Date.parse(c.validTo)))run('优惠券到期处理',()=>C.expire(db),()=>{if(COUPON_PAGES[current]){render();refreshRecipients();}});},30000);
  return {render};
})();
if(COUPON_PAGES[current])render();
