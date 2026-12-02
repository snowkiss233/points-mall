/* 优惠券领域模型：本地原型数据，计价输入由交易侧提供；不连接真实支付。 */
const COUPON_PAGES = {
  coupons:{view:'templates',name:'优惠券模板',path:'/marketing/coupons',desc:'维护可复用的优惠规则与使用引导页面；同一模板可用于人工或接口发放。'},
  couponGrants:{view:'batches',name:'优惠券发放',path:'/marketing/couponGrants',desc:'配置发放人群、时间与券有效期，查看用户获券明细。'},
};
for(const [key,p] of Object.entries(COUPON_PAGES)){ROUTES[key]=p.path;SCHEMA[key]={name:p.name,desc:p.desc};}
const marketingGroup=GROUPS.find(g=>g[0]==='营销管理');
if(marketingGroup){marketingGroup[1].unshift(...Object.keys(COUPON_PAGES));for(let i=GROUPS.length-1;i>=0;i--)if(GROUPS[i]!==marketingGroup&&GROUPS[i][0]==='营销管理'){marketingGroup[1].push(...GROUPS[i][1]);GROUPS.splice(i,1);}marketingGroup[1]=[...new Set(marketingGroup[1])];}
else GROUPS.splice(GROUPS.findIndex(g=>g[0]==='商品管理')+1,0,['营销管理',Object.keys(COUPON_PAGES)]);
const Coupons = (() => {
  const copy = v => JSON.parse(JSON.stringify(v));
  const now = () => new Date().toISOString();
  const get = (db,key,id) => db.couponData[key].find(r=>r.id===id);
  const id = p => Model.uid('CP-'+p);
  const assert = (value,message) => {if(!value)throw Error(message);};
  const int = n => Number.isSafeInteger(n)&&n>=0;
  const ms = t => Date.parse(t);
  const at = (t,days) => new Date(ms(t)+days*86400000).toISOString();
  const money = n => (n/100).toFixed(2);
  const date = t => t?new Date(t).toLocaleString('sv-SE',{hour12:false}):'—';
  function minor(v) {assert(/^\d+(\.\d{1,2})?$/.test(String(v)),'金额须为非负数字，最多两位小数');const n=Math.round(Number(v)*100);assert(int(n),'金额超出有效范围');return n;}
  const labels={DRAFT:'结束',SCHEDULED:'待发放',ENABLED:'开启',OPEN:'开启',ENDED:'结束',PAUSED:'已下架',CLOSED:'结束',VOID:'已作废',AVAILABLE:'未使用',PENDING:'待生效',LOCKED:'订单锁定',USED:'已核销',EXPIRED:'已过期',REVOKED:'已回收',SUCCESS:'成功',PARTIAL_SUCCESS:'部分成功',FAILED:'失败',REDEEMED:'已核销',RELEASED:'已释放',RETURNED:'已返还',NONE:'未触发',EXPIRED_NOT_RETURNED:'已过期不返券',ISSUING:'发放中',ISSUED:'已发完'};
  function displayStatus(c,t=now()){return c.status==='AVAILABLE'?(ms(t)>=ms(c.validTo)?'EXPIRED':ms(t)<ms(c.validFrom)?'PENDING':'AVAILABLE'):c.status;}
  const methodLabels={MANUAL:'人工发放',SYSTEM:'接口发放'};
  const repeatPolicyLabels={ONCE:'仅领取一次',CYCLE:'可重复领取'};
  const triggerSceneLabels={HOME:'首页',PRODUCT_DETAIL:'商品详情页',GAME_LIST:'游戏列表',CREATE_ORDER:'订单创建成功',PAYMENT_SUCCESS:'支付成功',NEW_USER_REGISTERED:'账号创建成功',PLAN_START:'计划开启时（历史）',API_REQUEST:'接口请求时'};
  const clientTriggerScenes=['HOME','PRODUCT_DETAIL','GAME_LIST','CREATE_ORDER','PAYMENT_SUCCESS','NEW_USER_REGISTERED'];
  const sceneTriggered=b=>b.method==='MANUAL'&&b.triggerScenes?.some(scene=>clientTriggerScenes.includes(scene));
  const detailTriggered=b=>sceneTriggered(b)&&b.triggerScenes.includes('PRODUCT_DETAIL');
  function templateState(c){return c.status;}
  function templateStatus(c){return {ENABLED:'已上架',PAUSED:'已下架',VOID:'已作废'}[c.status]||c.status;}
  function batchState(c,t=now()){return c.status!=='DRAFT'&&c.issueTo&&ms(t)>=ms(c.issueTo)?'CLOSED':c.status;}
  function planState(c,t=now()){return batchState(c,t)==='ENABLED'?'OPEN':'ENDED';}
  function issueState(db,b){
    if(b.method==='SYSTEM'||sceneTriggered(b))return 'ISSUING';
    const tasks=db.couponData.grantTasks.filter(task=>task.batchId===b.id);
    const items=db.couponData.grantItems.filter(item=>tasks.some(task=>task.id===item.taskId));
    const expected=Array.isArray(b.recipientSnapshot)?b.recipientSnapshot.length:tasks.reduce((sum,task)=>sum+(task.targetCount||0),0);
    const succeeded=items.filter(item=>item.status==='SUCCESS').length;
    if(expected>0&&succeeded>=expected)return 'ISSUED';
    return 'ISSUING';
  }
  const validityText=b=>{if(b.validityType!=='AFTER_RECEIPT')return date(b.validFrom)+' 至 '+date(b.validTo);let s=b.validDurationSeconds??(b.validDays||0)*86400;const d=Math.floor(s/86400);s%=86400;const h=Math.floor(s/3600);s%=3600;const m=Math.floor(s/60);s%=60;return '领取后 '+[[d,'天'],[h,'小时'],[m,'分'],[s,'秒']].filter(([n])=>n).map(([n,u])=>n+u).join('')+'内有效';};
  const audienceText=b=>b.method==='SYSTEM'?'接口调用方指定':(b.audienceType==='CONDITIONS'?'指定人群 · '+[b.audienceConditions?.registeredFrom?'注册时间':'',({UNPAID:'未付费',PAID_ANY:'已付费 · 任意消费',PAID_SKU:'已付费 · 指定商品消费'})[b.audienceConditions?.payment]||''].filter(Boolean).join(' + '):b.audienceType==='UIDS'?`Excel 导入名单（${b.audienceUids?.length||0} 人）`:'全部用户');
  function audienceIssue(db,values){
    if(!Array.isArray(values)||!values.length)return '请上传 Excel 导入指定人群 UID';
    if(values.some(v=>typeof v!=='string'||!v.trim()||v!==v.trim()))return '导入 UID 格式错误';
    if(new Set(values).size!==values.length)return '导入 UID 不能重复';
    const known=new Set(db.users.map(u=>u['用户UID'])),missing=values.filter(v=>!known.has(v));
    return missing.length?'UID 不存在：'+missing.slice(0,5).join('、')+(missing.length>5?' 等 '+missing.length+' 个':''):'';
  }
  function matchesAudience(db,b,u){
    if(b.audienceType==='ALL')return true;
    if(b.audienceType==='UIDS')return b.audienceUids?.includes(u['用户UID']);
    const c=b.audienceConditions||{},registered=ms(u['注册时间']);
    if(c.registeredFrom&&(!Number.isFinite(registered)||registered<ms(c.registeredFrom)||registered>ms(c.registeredTo)))return false;
    if(c.uids?.length&&!c.uids.includes(u['用户UID']))return false;
    const paid=db.orders.filter(o=>o['支付状态']==='已支付'&&(o.userId?o.userId===u.uid:o['买家手机号']===u['手机号']));
    if(c.payment==='UNPAID'&&paid.length)return false;
    if(c.payment==='PAID_ANY'&&!paid.length)return false;
    if(c.payment==='PAID_SKU'&&!paid.some(o=>c.paidSkuIds.some(pid=>{const p=Model.get(db,'products',pid);return o.productId?o.productId===pid:o['商品名称']===p?.['商品名称'];})))return false;
    return true;
  }
  function audienceUsers(db,b){
    if(b.audienceType==='UIDS'){const error=audienceIssue(db,b.audienceUids);assert(!error,error);}
    return [...new Set(db.users.filter(u=>matchesAudience(db,b,u)).map(u=>u['用户UID']).filter(Boolean))];
  }
  function log(db,action,objectId,before,after,reason='',t=now(),extra={}) {db.couponData.events.unshift({id:id('LOG'),action,objectId,before,after,reason,time:t,operator:['优惠券过期','订单锁券','支付核销','关单释放','全额退款返券判定'].includes(action)?'交易系统（演示）':'演示运营',...extra});}
  function templateIssue(db,d) {
    if(!d.name?.trim())return '请输入模板名称';
    if(d.name.trim().length>40)return '模板名称最多 40 个字';
    if(d.currency!=='CNY')return '当前商品价格支持人民币券';
    if(d.ruleType==='DISCOUNT'&&(!Number.isInteger(d.discountTenths)||d.discountTenths<1||d.discountTenths>99))return '折扣须为 0.1–9.9 折，最多一位小数';
    if(d.ruleType&& !['FIXED_AMOUNT','DISCOUNT'].includes(d.ruleType))return '券类型无效';
    if(d.ruleType!=='DISCOUNT'&&(!int(d.face)||!d.face))return '券面额必须大于 0，最多两位小数';
    if(!int(d.threshold))return '使用门槛须为非负金额';
    if(!['ALL','SKU'].includes(d.scope))return '请选择适用范围';
    if(d.scope==='SKU'&&(!d.skuIds?.length||d.skuIds.some(x=>!Model.get(db,'products',x))))return '请至少选择一个有效商品';
    if(d.scope==='SKU'&&new Set(d.skuIds).size!==d.skuIds.length)return '适用商品不能重复';
    const destination=d.useDestination||'SEARCH';
    if(!['SEARCH','CUSTOM'].includes(destination))return '请选择使用引导页面';
    if(destination==='CUSTOM'&&!/^(?:\/(?!\/)|\.\/|#\/)[^\s]*$/.test(d.usePath||''))return '页面路径须为站内路径，以 /、./ 或 #/ 开头';
    if(destination==='CUSTOM'&&String(d.usePath).length>300)return '页面路径最多 300 个字符';
    return '';
  }
  function rule(db,templateId){const t=get(db,'templates',templateId);return {name:t.name,currency:t.currency,ruleType:t.ruleType||'FIXED_AMOUNT',discountTenths:t.discountTenths??null,face:t.face,threshold:t.threshold,scope:t.scope,bearer:'PLATFORM',useDestination:t.useDestination||'SEARCH',usePath:t.useDestination==='CUSTOM'?t.usePath:'',skuIds:db.couponData.scopes.filter(s=>s.templateId===t.id).map(s=>s.skuId)};}
  function saveTemplate(db,d,templateId='',t=now()) {
    const error=templateIssue(db,d);assert(!error,error);const old=templateId?get(db,'templates',templateId):null;
    assert(!templateId||old,'券模板不存在');assert(!old?.deletedAt,'模板已删除，不能编辑');
    assert(!old||!db.couponData.batches.some(b=>b.templateId===old.id&&batchState(b,t)==='ENABLED'),'存在发放中的计划，当前模板不可编辑');
    const beforeRule=old?copy(rule(db,old.id)):null,beforeRevision=old?.revision||0;
    const fields={name:d.name.trim(),currency:d.currency,ruleType:d.ruleType||'FIXED_AMOUNT',discountTenths:d.ruleType==='DISCOUNT'?d.discountTenths:null,face:d.ruleType==='DISCOUNT'?0:d.face,threshold:d.threshold,scope:d.scope,useDestination:d.useDestination||'SEARCH',usePath:d.useDestination==='CUSTOM'?d.usePath.trim():''};
    const row=old?Object.assign(old,fields,{updatedAt:t,revision:(old.revision||1)+1}):{id:id('TPL'),...fields,status:'ENABLED',bearer:'PLATFORM',revision:1,deletedAt:null,createdAt:t,updatedAt:t,publishedAt:t};
    if(!old)db.couponData.templates.unshift(row);
    db.couponData.scopes=db.couponData.scopes.filter(s=>s.templateId!==row.id);
    if(d.scope==='SKU')db.couponData.scopes.push(...d.skuIds.map(skuId=>({id:id('SCOPE'),templateId:row.id,skuId})));
    const afterRule=copy(rule(db,row.id)),changes=Object.fromEntries(['name','currency','ruleType','discountTenths','face','threshold','scope','skuIds','useDestination','usePath'].filter(k=>JSON.stringify(beforeRule?.[k]??null)!==JSON.stringify(afterRule[k])).map(k=>[k,{before:beforeRule?.[k]??null,after:afterRule[k]}]));
    log(db,old?'编辑券模板':'创建券模板',row.id,old?row.status:'',row.status,'编辑仅影响后续新建计划；已有计划按保存的规则执行',t,{beforeRule,afterRule,beforeRevision,afterRevision:row.revision,changes});return row;
  }
  function setTemplateStatus(db,templateId,status,t=now()) {
    const row=get(db,'templates',templateId);assert(row&&!row.deletedAt,'券模板不存在或已删除');
    assert(['ENABLED','PAUSED'].includes(status),'模板状态无效');if(row.status===status)return row;
    assert(({ENABLED:['PAUSED'],PAUSED:['ENABLED']})[row.status]?.includes(status),'当前状态不支持此操作');
    if(status==='ENABLED'){const error=templateIssue(db,{...row,skuIds:rule(db,row.id).skuIds});assert(!error,error);}
    const before=row.status;row.status=status;row.updatedAt=t;if(status==='ENABLED')row.publishedAt||=t;
    log(db,status==='ENABLED'?'上架模板':'下架模板',row.id,before,status,'仅控制新建计划；已有计划和已发券继续按保存的规则执行',t);return row;
  }
  function deleteTemplate(db,templateId,t=now()){
    const row=get(db,'templates',templateId);assert(row&&!row.deletedAt,'券模板不存在或已删除');
    const before=row.status;row.deletedAt=t;row.status='VOID';row.updatedAt=t;
    for(const b of db.couponData.batches.filter(x=>x.templateId===row.id&&x.status==='ENABLED'))setBatchStatus(db,b.id,'CLOSED',t,'关联模板作废，停止后续发放');
    for(const c of db.couponData.userCoupons.filter(x=>x.templateId===row.id&&['AVAILABLE','PENDING'].includes(displayStatus(x,t)))){
      const prior=c.status;c.status='REVOKED';c.version++;c.revokedAt=t;c.revokeReason='优惠券模板作废';
      log(db,'模板作废停用用户券',c.id,prior,'REVOKED','对应模板作废，用户券不可使用',t,{templateId:row.id,batchId:c.batchId});
    }
    log(db,'作废模板',row.id,before,'VOID','停止关联计划后续发放，并将未使用、待生效的已发券置为不可用；历史核销记录保留',t);return row;
  }
  function batchIssue(db,d,existing=false){
    const tpl=get(db,'templates',d.templateId);if(!tpl)return '请选择优惠券模板';
    if(!d.name?.trim()||d.name.trim().length>60)return '请填写 1–60 字计划名称';
    if(!methodLabels[d.method])return '请选择有效发放方式';
    if(sceneTriggered(d)){
      if(!repeatPolicyLabels[d.repeatPolicy||'CYCLE'])return '请选择有效领取规则';
      if(validityTypeForEvent(d)!=='AFTER_RECEIPT')return '场景触发发券须使用领取后有效时长';
      if(detailTriggered(d)){const scope=d.ruleSnapshot||rule(db,d.templateId);if(scope.scope!=='SKU'||scope.skuIds.length!==1)return '包含商品详情页时，须选择仅适用一个商品的优惠券模板';}
      if(d.userLimit!=null)return '场景触发发券由领取规则控制，不设置累计领取上限';
    }
    if(d.limit!==null&&(!int(d.limit)||d.limit<1))return '计划发放总量须为正整数，或留空表示不限';
    if(d.userLimit!=null&&(!int(d.userLimit)||d.userLimit<1))return '每人本计划发放上限须为正整数';
    if(d.limit!==null&&d.userLimit!=null&&d.userLimit>d.limit)return '每人上限不能超过计划总量';
    const validity=d.validityType||'FIXED';
    if(!['FIXED','AFTER_RECEIPT'].includes(validity))return '请选择券有效期类型';
    if(validity==='FIXED'){
      if([d.validFrom,d.validTo].some(v=>!Number.isFinite(ms(v))))return '请完整填写券有效期';
      if(ms(d.validFrom)>=ms(d.validTo))return '有效期结束时间须晚于开始时间';
      if(d.issueTo&&ms(d.issueTo)>ms(d.validTo))return '发放结束时间不能晚于券有效期结束时间';
    }else {const seconds=d.validDurationSeconds??(int(d.validDays)?d.validDays*86400:null);if(!int(seconds)||seconds<1||!Number.isFinite(new Date(ms('2026-01-01')+seconds*1000).getTime()))return '领取后有效时长须大于 0 秒';}
    if(!Number.isFinite(ms(d.issueFrom)))return '缺少发放开始时间';
    if(d.issueTo&&(!Number.isFinite(ms(d.issueTo))||ms(d.issueFrom)>=ms(d.issueTo)))return '发放结束时间须晚于开始时间';
    if(!existing&&(d.method==='SYSTEM'||sceneTriggered(d))&&!d.issueTo)return '请填写发放截止时间';
    if((d.timingType||'IMMEDIATE')!=='IMMEDIATE')return '本期仅支持立即发放';
    if(d.method==='MANUAL'&&!['ALL','UIDS','CONDITIONS'].includes(d.audienceType||'ALL'))return '请选择发放人群';
    if(d.method==='MANUAL'&&d.audienceType==='CONDITIONS'){
      const c=d.audienceConditions||{};
      if(!c.registeredFrom&&!c.uids?.length&&!c.payment)return '请至少配置一项指定人群条件';
      if(c.registeredFrom||c.registeredTo)if(!Number.isFinite(ms(c.registeredFrom))||!Number.isFinite(ms(c.registeredTo))||ms(c.registeredFrom)>ms(c.registeredTo))return '请填写有效的注册时间范围';
      if(c.uids?.length){const error=audienceIssue(db,c.uids);if(error)return error;}
      if(c.payment&&!['UNPAID','PAID_ANY','PAID_SKU'].includes(c.payment))return '付费条件无效';
      if(c.payment==='PAID_SKU'&&(!c.paidSkuIds?.length||c.paidSkuIds.some(pid=>!Model.get(db,'products',pid))))return '请选择消费商品';
    }
    if(d.method==='MANUAL'&&d.audienceType==='UIDS'){
      if(!Array.isArray(d.audienceUids)||!existing&&!d.audienceUids.length)return '请上传 Excel 导入指定人群 UID';
      if(!existing){const error=audienceIssue(db,d.audienceUids);if(error)return error;}
    }
    if(d.method==='MANUAL'&&(!existing||d.repeatPolicy!=null||sceneTriggered(d))&&(!Array.isArray(d.triggerScenes)||!d.triggerScenes.length||d.triggerScenes.some(scene=>!clientTriggerScenes.includes(scene))))return '请至少选择一个有效触发场景';
    if(!existing&&d.method==='SYSTEM'&&(!Array.isArray(d.triggerScenes)||d.triggerScenes.length!==1||d.triggerScenes[0]!=='API_REQUEST'))return '接口发放由接口请求触发';
    return '';
  }
  const validityTypeForEvent=d=>d.validityType||'FIXED';
  // Historical demo records retain their original fixed validity and issuance mode.
  // This token is private: new plans still pass all current scene validations.
  const legacySeedToken=Symbol('legacy-coupon-seed');
  function saveBatch(db,d,batchId='',t=now(),seedToken=null){
    const legacySeed=seedToken===legacySeedToken;
    if(legacySeed)d={...d,triggerScenes:['PLAN_START']};
    const old=batchId?get(db,'batches',batchId):null;assert(!batchId||old,'发放计划不存在');assert(!old||batchState(old,t)!=='CLOSED','已结束计划不可编辑');
    if(old){const editable=['triggerScenes','validityType','validFrom','validTo','validDays','validDurationSeconds','issueTo'];d={...old,...Object.fromEntries(editable.filter(k=>d[k]!==undefined).map(k=>[k,d[k]]))};}
    const same=old&&old.templateId===d.templateId,tpl=get(db,'templates',d.templateId);
    assert(tpl&&tpl.status!=='VOID'&&!tpl.deletedAt,'优惠券模板已作废，不能用于新建或编辑计划');
    if(!same)assert(tpl.status==='ENABLED','请选择已上架的模板');
    const snapshot=same?old.ruleSnapshot:{...rule(db,d.templateId),templateRevision:tpl.revision||1};
    d={validityType:'FIXED',timingType:'IMMEDIATE',audienceType:'ALL',triggerScenes:d.triggerScenes===undefined?[d.method==='SYSTEM'?'API_REQUEST':'PRODUCT_DETAIL']:d.triggerScenes,...d};
    if(detailTriggered(d)&&snapshot.scope==='SKU'&&snapshot.skuIds.length===1)assert(!db.couponData.batches.some(b=>b.id!==old?.id&&detailTriggered(b)&&b.ruleSnapshot?.skuIds?.[0]===snapshot.skuIds[0]&&batchState(b,t)==='ENABLED'&&(!b.issueTo||ms(b.issueTo)>ms(d.issueFrom))),'该商品已有发放中的商详触发计划，请先结束旧计划');
    if(d.validityType==='AFTER_RECEIPT'){d.validFrom=null;d.validTo=null;}else d.validDays=null;
    if(d.audienceType==='UIDS'){const issue=audienceIssue(db,d.audienceUids);assert(!issue,issue);}
    const error=batchIssue(db,{...d,ruleSnapshot:snapshot},!!old||legacySeed);assert(!error,error);
    const durationSeconds=d.validityType==='AFTER_RECEIPT'?(d.validDurationSeconds??d.validDays*86400):null;
    const fields={name:d.name.trim(),templateId:d.templateId,method:d.method,eventType:null,repeatPolicy:sceneTriggered(d)?d.repeatPolicy||'CYCLE':null,limit:d.limit===undefined?null:d.limit,userLimit:d.userLimit===undefined?null:d.userLimit,audienceConditions:copy(d.audienceConditions||{}),validFrom:d.validFrom,validTo:d.validTo,issueFrom:d.issueFrom,issueTo:d.issueTo,triggerScenes:[...new Set(d.triggerScenes||[])],ruleSnapshot:copy(snapshot),validityType:d.validityType,validDays:durationSeconds!==null&&durationSeconds%86400===0?durationSeconds/86400:null,validDurationSeconds:durationSeconds,timingType:d.timingType,audienceType:d.method==='SYSTEM'?'ALL':d.audienceType,audienceUids:d.method==='MANUAL'&&d.audienceType==='UIDS'?[...d.audienceUids]:[],audienceFileName:d.method==='MANUAL'&&['UIDS','CONDITIONS'].includes(d.audienceType)?(d.audienceFileName||''):''};
    const row=old?Object.assign(old,fields,{updatedAt:t}):{id:id('BATCH'),...fields,status:'DRAFT',issued:0,createdAt:t,updatedAt:t,publishedAt:null};
    if(legacySeed)row.legacyPlan=true;
    if(!old)db.couponData.batches.unshift(row);log(db,old?'编辑发放计划':'创建发放计划',row.id,old?'DRAFT':'',row.status,'券规则按创建计划时保存，后续模板变更不影响本计划',t);return row;
  }
  function setBatchStatus(db,batchId,status,t=now(),reason='人工结束'){
    const b=get(db,'batches',batchId);assert(b,'发放计划不存在');assert(({DRAFT:['ENABLED','CLOSED'],ENABLED:['CLOSED'],CLOSED:[]})[b.status]?.includes(status),'当前计划状态不支持此操作；结束后不可重新开启');
    if(status==='ENABLED'){
      assert(get(db,'templates',b.templateId)?.status!=='VOID','关联优惠券模板已作废，不能开启发放');
      assert(!b.issueTo||ms(t)<ms(b.issueTo),'本计划发放时间已结束，请新建计划');
      assert(b.validityType!=='FIXED'||ms(t)<ms(b.validTo),'券有效期已结束，请调整后开启');
      const error=batchIssue(db,b,true);assert(!error,error);assert(b.ruleSnapshot,'计划缺少券规则');
      if(b.method==='MANUAL'&&!sceneTriggered(b))b.recipientSnapshot=audienceUsers(db,b);b.issueFrom=t;b.publishedAt=t;
    }
    const before=b.status;b.status=status;b.updatedAt=t;if(status==='CLOSED'){b.endedAt=t;b.endReason=reason;}
    log(db,status==='ENABLED'?'开启计划':'结束计划',b.id,before,status,(status==='CLOSED'?reason+'；':'')+'结束后仅供查看；已发券继续按原有效期使用',t);return b;
  }
  function activatePlan(db,batchId,t=now()){
    const b=get(db,'batches',batchId);assert(b?.status==='DRAFT','计划只能开启一次');
    const targets=audienceUsers(db,b);
    if(b.method==='MANUAL'&&!sceneTriggered(b)){
      assert(targets.length,'所选人群暂无用户，不能创建人工发放计划');
      assert(targets.every(uid=>db.users.some(u=>u['用户UID']===uid)),'指定人群包含无效用户，请重新导入');
      assert(b.limit===null||targets.length<=b.limit-b.issued,`计划剩余额度不足：所选 ${targets.length} 人需 ${targets.length} 张，剩余 ${b.limit-b.issued} 张，请调整总量`);
    }
    setBatchStatus(db,batchId,'ENABLED',t);
    if(b.method==='MANUAL'&&!sceneTriggered(b)){
      for(let i=0;i<targets.length;i+=200)grant(db,b.id,targets.slice(i,i+200),'计划开启后立即发放','plan-start:'+b.id+':'+i,t);
      b.executedAt=t;setBatchStatus(db,b.id,'CLOSED',t,'人工发放已执行完成');
    }
    return b;
  }
  function grantable(db,batch,method,t){assert(batch,'发放计划不存在');assert(get(db,'templates',batch.templateId)?.status!=='VOID','关联优惠券模板已作废，不能继续发放');assert(batch.method===method,'本计划不允许此发放方式');assert(batch.status==='ENABLED','本计划未开启发放');assert(ms(t)>=ms(batch.issueFrom)&&(!batch.issueTo||ms(t)<ms(batch.issueTo)),'不在本计划允许发放时间内');assert(batch.validityType!=='FIXED'||ms(t)<ms(batch.validTo),'本计划券有效期已结束');}
  function executeItem(db,task,item,t) {
    if(item.status==='SUCCESS')return item;const batch=get(db,'batches',task.batchId);item.attempts++;
    try {
      grantable(db,batch,task.source==='SYSTEM'?'SYSTEM':'MANUAL',t);
      const user=db.users.find(u=>u['用户UID']===item.targetUid);assert(user,'用户 UID 不存在');item.userId=user.uid;
      assert(batch.method==='SYSTEM'||(batch.method==='MANUAL'&&batch.recipientSnapshot?batch.recipientSnapshot.includes(item.targetUid):matchesAudience(db,batch,user)),'用户不在本计划指定人群内');
      const prior=db.couponData.userCoupons.find(c=>c.grantItemId===item.id);if(prior){item.status='SUCCESS';item.couponId=prior.id;item.error='';return item;}
      assert(batch.limit===null||batch.issued<batch.limit,'本计划发放总量已达上限');
      assert(batch.userLimit==null||db.couponData.userCoupons.filter(c=>c.batchId===batch.id&&c.userId===user.uid).length<batch.userLimit,'该用户本计划累计发放数量已达上限');
      if(sceneTriggered(batch)){
        const received=db.couponData.userCoupons.filter(c=>c.batchId===batch.id&&c.userId===user.uid);
        if((batch.repeatPolicy||'CYCLE')==='ONCE')assert(!received.length,'本计划该用户已领取过');
        else assert(!received.some(c=>ms(c.issuedAt)<=ms(t)&&ms(t)<ms(c.validTo)),'本轮有效期内已领取');
      }
      const coupon={id:id('CARD'),templateId:batch.templateId,batchId:batch.id,userId:user.uid,grantItemId:item.id,status:'AVAILABLE',validFrom:batch.validityType==='AFTER_RECEIPT'?t:batch.validFrom,validTo:batch.validityType==='AFTER_RECEIPT'?new Date(ms(t)+(batch.validDurationSeconds??batch.validDays*86400)*1000).toISOString():batch.validTo,activeRedemptionId:null,version:0,issuedAt:t,revokedAt:null,revokeReason:''};
      db.couponData.userCoupons.unshift(coupon);batch.issued++;item.status='SUCCESS';item.couponId=coupon.id;item.error='';
      log(db,'发券成功',coupon.id,'','AVAILABLE',task.reason,t,{templateId:batch.templateId,batchId:batch.id,taskId:task.id,userId:user.uid,operator:task.operator});
    }catch(e){item.status='FAILED';item.error=e.message;log(db,'发券失败',item.id,'','FAILED',e.message,t,{batchId:task.batchId,taskId:task.id,operator:task.operator});}
    item.completedAt=t;return item;
  }
  function updateTask(db,task,t){const rows=db.couponData.grantItems.filter(i=>i.taskId===task.id);task.success=rows.filter(r=>r.status==='SUCCESS').length;task.failed=rows.length-task.success;task.status=task.failed?(task.success?'PARTIAL_SUCCESS':'FAILED'):'SUCCESS';task.finishedAt=t;}
  function fingerprint(batchId,targets,reason,source){return JSON.stringify([batchId,targets,reason.trim(),source.source,source.sourceSystem||'',source.sourceRecordId||'',source.activityId||'',source.activityName||'']);}
  function issue(db,batchId,uids,reason,requestKey,t,source){
    const targets=[...new Set(uids.map(x=>x.trim()).filter(Boolean))].sort();assert(targets.length&&targets.length<=200,'每次请输入 1–200 个用户 UID');assert(reason?.trim(),'请填写发放原因');assert(requestKey,'缺少发放请求标识');
    const mark=fingerprint(batchId,targets,reason,source),existing=db.couponData.grantTasks.find(x=>x.requestKey===requestKey);if(existing){assert(existing.fingerprint===mark,'同一请求标识不能提交不同发券参数');return ['SYSTEM','EVENT'].includes(source.source)&&existing.failed?retryGrant(db,existing.id,t):existing;}
    const b=get(db,'batches',batchId);grantable(db,b,source.source==='SYSTEM'?'SYSTEM':'MANUAL',t);
    const task={id:id('TASK'),batchId,templateId:b.templateId,requestKey,fingerprint:mark,reason:reason.trim(),...source,operator:source.source==='BACKOFFICE'?'演示运营':source.sourceSystem,targetCount:targets.length,createdAt:t,status:'RUNNING'};
    db.couponData.grantTasks.unshift(task);for(const uid of targets){const item={id:id('ITEM'),taskId:task.id,targetUid:uid,userId:null,status:'PENDING',attempts:0,couponId:null,error:''};db.couponData.grantItems.push(item);executeItem(db,task,item,t);}updateTask(db,task,t);return task;
  }
  function grant(db,batchId,uids,reason,requestKey,t=now()){assert(!requestKey?.startsWith('SYSTEM:'),'人工请求不能使用接口发放标识');assert(!sceneTriggered(get(db,'batches',batchId)),'场景触发计划仅在命中所选场景事件时发券');return issue(db,batchId,uids,reason,requestKey,t,{source:'BACKOFFICE'});}
  function grantFromSystem(db,d,t=now()){
    assert(d.sourceSystem?.trim()&&d.sourceRecordId?.trim(),'接口发放须提供来源系统及唯一奖励明细编号');assert(d.userUid?.trim(),'缺少独立站用户 UID');assert((d.businessName||d.activityName)?.trim(),'接口发放须提供业务名称');
    const source={source:'SYSTEM',sourceSystem:d.sourceSystem.trim(),sourceRecordId:d.sourceRecordId.trim(),activityId:d.activityId||'',activityName:(d.activityName||d.businessName).trim(),businessType:d.businessType||'ACTIVITY',businessName:(d.businessName||d.activityName).trim()};
    const prior=db.couponData.grantTasks.find(task=>task.source==='SYSTEM'&&task.sourceSystem===source.sourceSystem&&task.sourceRecordId===source.sourceRecordId);
    if(prior?.businessType)assert(prior.businessType===source.businessType&&prior.businessName===source.businessName,'同一请求标识不能提交不同发券参数');
    return issue(db,d.batchId,[d.userUid],d.businessName?source.businessName+'接口发放':'三方活动接口发放','SYSTEM:'+JSON.stringify([source.sourceSystem,source.sourceRecordId]),t,source);
  }
  function eventPlan(db,skuId,t=now()){
    return db.couponData.batches.find(b=>detailTriggered(b)&&b.ruleSnapshot?.scope==='SKU'&&b.ruleSnapshot.skuIds.includes(skuId)&&batchState(b,t)==='ENABLED'&&ms(t)>=ms(b.issueFrom)&&get(db,'templates',b.templateId)?.status!=='VOID');
  }
  function grantOnProductDetail(db,skuId,userUid,t=now()){
    const b=eventPlan(db,skuId,t);assert(b,'当前商品暂无可领取优惠券');
    const user=db.users.find(u=>u['用户UID']===userUid);assert(user,'请先登录');
    const previous=db.couponData.userCoupons.filter(c=>c.batchId===b.id&&c.userId===user.uid).sort((a,z)=>ms(z.issuedAt)-ms(a.issuedAt))[0];
    if(previous&&ms(t)<ms(previous.validTo))return {coupon:previous,issued:false,batch:b};
    if(previous&&(b.repeatPolicy||'CYCLE')==='ONCE')return {coupon:previous,issued:false,batch:b,onceComplete:true};
    assert(matchesAudience(db,b,user),'当前账号不在此优惠券的发放人群内');
    assert(b.limit===null||b.issued<b.limit,'本计划发放总量已达上限');
    const source={source:'EVENT',sourceSystem:'商城商详',sourceRecordId:JSON.stringify([b.id,skuId,userUid,previous?.id||'first']),businessType:'PRODUCT_DETAIL_VIEW',businessName:'进入商品详情页'};
    const task=issue(db,b.id,[userUid],'进入商品详情页自动发券','EVENT:'+source.sourceRecordId,t,source);
    const item=db.couponData.grantItems.find(i=>i.taskId===task.id);assert(item?.status==='SUCCESS',item?.error||'发券失败');
    return {coupon:get(db,'userCoupons',item.couponId),issued:true,batch:b};
  }
  function grantOnRegistration(db,userUid,sourceSystem='YOPLAY注册',t=now()){
    const user=db.users.find(u=>u.uid===userUid||u['用户UID']===userUid);assert(user,'新注册用户不存在');
    const accountUid=user['用户UID']||user.uid;
    const plans=db.couponData.batches.filter(b=>b.method==='MANUAL'&&b.triggerScenes?.includes('NEW_USER_REGISTERED')&&batchState(b,t)==='ENABLED'&&ms(t)>=ms(b.issueFrom)&&(!b.issueTo||ms(t)<ms(b.issueTo))&&get(db,'templates',b.templateId)?.status!=='VOID');
    return plans.map(b=>{
      const requestKey='EVENT:register:'+JSON.stringify([b.id,accountUid]);
      const oldTask=db.couponData.grantTasks.find(task=>task.requestKey===requestKey);
      if(oldTask){
        let item=db.couponData.grantItems.find(row=>row.taskId===oldTask.id&&row.status==='SUCCESS');
        if(item)return {batch:b,issued:false,duplicate:true,coupon:get(db,'userCoupons',item.couponId)};
        retryGrant(db,oldTask.id,t);
        item=db.couponData.grantItems.find(row=>row.taskId===oldTask.id&&row.status==='SUCCESS');
        return {batch:b,issued:Boolean(item),duplicate:true,coupon:item?get(db,'userCoupons',item.couponId):null,error:item?'':db.couponData.grantItems.find(row=>row.taskId===oldTask.id)?.error||'该注册发券请求已记录，请查看发放结果'};
      }
      if(!matchesAudience(db,b,user))return {batch:b,issued:false,skipped:true,error:'当前新用户不符合本计划发放人群'};
      if(b.limit!==null&&b.issued>=b.limit)return {batch:b,issued:false,skipped:true,error:'本计划发放总量已达上限'};
      try{
        const source={source:'EVENT',sourceSystem,sourceRecordId:JSON.stringify(['new-user-registration',b.id,accountUid]),businessType:'NEW_USER_REGISTERED',businessName:'新注册用户赠券'};
        const task=issue(db,b.id,[accountUid],'YOPLAY 新用户注册成功自动发券',requestKey,t,source);
        const item=db.couponData.grantItems.find(row=>row.taskId===task.id&&row.status==='SUCCESS');
        return {batch:b,issued:Boolean(item),coupon:item?get(db,'userCoupons',item.couponId):null,error:item?'':db.couponData.grantItems.find(row=>row.taskId===task.id)?.error||'发券失败'};
      }catch(e){return {batch:b,issued:false,error:e.message};}
    });
  }
  function retryGrant(db,taskId,t=now()){const task=get(db,'grantTasks',taskId);assert(task,'发放记录不存在');grantable(db,get(db,'batches',task.batchId),task.source==='SYSTEM'?'SYSTEM':'MANUAL',t);for(const item of db.couponData.grantItems.filter(i=>i.taskId===taskId&&i.status==='FAILED'))executeItem(db,task,item,t);updateTask(db,task,t);return task;}
  function expire(db,t=now()){let count=0;for(const c of db.couponData.userCoupons)if(c.status==='AVAILABLE'&&ms(t)>=ms(c.validTo)){c.status='EXPIRED';c.version++;log(db,'优惠券过期',c.id,'AVAILABLE','EXPIRED','超过有效期',t);count++;}return count;}
  function revoke(db,couponIds,reason,t=now()) {
    assert(reason?.trim(),'请填写回收原因');assert(couponIds.length,'请先选择用户券');
    return [...new Set(couponIds)].map(cid=>{const c=get(db,'userCoupons',cid);const status=c&&displayStatus(c,t);if(!c||!['AVAILABLE','PENDING'].includes(status))return {id:cid,success:false,reason:!c?'用户券不存在':labels[status]+'，不能回收'};
      c.status='REVOKED';c.version++;c.revokedAt=t;c.revokeReason=reason.trim();log(db,'回收优惠券',cid,'AVAILABLE','REVOKED',reason.trim(),t);return {id:cid,success:true,reason:'回收成功'};});
  }
  function quote(db,couponId,ctx,t=now()) {
    const c=get(db,'userCoupons',couponId);assert(c,'用户券不存在');assert(c.userId===ctx.userId,'优惠券不属于当前用户');
    const account=Model.get(db,'users',ctx.userId);assert(account,'用户不存在');
    assert(!db.blacklist.some(b=>b['手机号']===account['手机号']&&(b['权限限制']||[]).some(p=>['拉黑支付','拉黑下单','拉黑登录'].includes(p))),'当前用户存在交易权限限制');
    assert(displayStatus(c,t)==='AVAILABLE','该券'+labels[displayStatus(c,t)]+'，不可使用');
    const tpl=get(db,'batches',c.batchId).ruleSnapshot;assert(tpl.currency===ctx.currency,'订单与优惠券币种不一致');assert(['支付宝扫码','微信扫码'].includes(ctx.payment),'当前支付方式不支持人民币优惠券');
    assert(Array.isArray(ctx.lines)&&ctx.lines.length,'请选择商品');
    const ids=new Set();for(const line of ctx.lines){assert(!ids.has(line.skuId),'商品明细不能重复');ids.add(line.skuId);const p=Model.get(db,'products',line.skuId);assert(p,'商品不存在');assert(p['发售状态']==='已发售','未发售商品不可购买或用券');assert(p['状态']==='上架','商品未上架');assert(Number.isInteger(line.quantity)&&line.quantity>0&&(p['账号类型']==='接口充值'?Boolean(Model.resolveProductSupplier(db,p.uid,line.quantity)):p['库存']>=line.quantity),'商品供货不可用或购买数量无效');assert(!p['单次购买上限']||line.quantity<=p['单次购买上限'],'超过商品单次购买上限');assert(int(line.amountMinor)&&line.amountMinor>0,'商品报价无效');}
    const allowed=new Set(tpl.skuIds);
    const eligible=ctx.lines.filter(l=>tpl.scope==='ALL'||allowed.has(l.skuId));
    const base=eligible.reduce((n,l)=>n+l.amountMinor,0),total=ctx.lines.reduce((n,l)=>n+l.amountMinor,0);
    assert(base>0,'商品不在优惠券适用范围内');assert(base>=tpl.threshold,'适用商品折后金额未达到 '+money(tpl.threshold)+' 元门槛');
    const floor=ctx.minPayMinor??1;assert(int(floor)&&floor>=1,'最低实付金额无效');
    const discount=Math.min(tpl.ruleType==='DISCOUNT'?Math.floor((base*(100-tpl.discountTenths)+50)/100):tpl.face,base,Math.max(0,total-floor));assert(discount>0,'金额不足以抵扣优惠券');
    const allocations=eligible.map(l=>({skuId:l.skuId,discount:Math.floor(discount*l.amountMinor/base),remainder:discount*l.amountMinor%base})).sort((a,b)=>b.remainder-a.remainder||a.skuId.localeCompare(b.skuId));
    let remaining=discount-allocations.reduce((n,l)=>n+l.discount,0);for(const a of allocations)if(remaining>0){a.discount++;remaining--;}
    return {currency:tpl.currency,base,total,discount,payable:total-discount,allocations,templateId:c.templateId,batchId:c.batchId,ruleSnapshot:{name:tpl.name,ruleType:tpl.ruleType||'FIXED_AMOUNT',discountTenths:tpl.discountTenths??null,face:tpl.face,threshold:tpl.threshold,scope:tpl.scope,bearer:'PLATFORM'}};
  }
  // 此函数只构建原型验券输入，真实项目应使用订单服务返回的最终报价。
  function demoContext(db,userId,skuId,quantity=1,payment='支付宝扫码',t=now()) {
    const p=Model.get(db,'products',skuId);assert(p,'请选择商品');
    let unit=minor(p['人民币售价']),promoNames=[],supplierNames=[];
    const members=p['商品类型']==='组合商品'?(p['选择商品']||[]):[skuId];
    for(const member of members){const binding=Model.resolveProductSupplier(db,member,quantity);assert(binding,'商品未配置可用货源或库存不足');supplierNames.push(Model.get(db,'suppliers',binding.supplierId)?.['供货商']||'');
      const active=db.promotions.filter(r=>r.refs?.['关联货源']?.includes(binding.sourceId)&&Model.promotionStatus(r,new Date(t))==='执行中');
      assert(active.length<=1,'该货源存在重叠活动，需确认最终交易报价');
      if(active.length&&p['商品类型']==='组合商品')throw Error('组合商品包含活动货源，需以交易服务最终组合报价验券');
      if(active.length){unit=Math.round(unit*active[0]['折扣']);promoNames.push(active[0]['活动名称']);}}
    return {userId,currency:'CNY',payment,minPayMinor:1,lines:[{skuId,name:p['商品名称'],quantity,amountMinor:unit*quantity}],supplierNames:[...new Set(supplierNames)],promotion:promoNames.join('、')||'无供货商活动',unit};
  }
  function lock(db,couponId,orderId,ctx,deadline,t=now()) {
    const existing=db.couponData.redemptions.find(r=>r.orderId===orderId);if(existing){assert(existing.couponId===couponId,'该订单已使用其他优惠券');return existing;}
    const order=Model.get(db,'orders',orderId);assert(order&&order['支付状态']==='未支付'&&order['订单状态']==='待支付','仅待支付订单可锁券');assert(ms(deadline)>ms(t),'订单支付时限已过');
    const q=quote(db,couponId,ctx,t),c=get(db,'userCoupons',couponId),r={id:id('USE'),couponId,orderId,status:'LOCKED',...q,lines:copy(ctx.lines),supplierNames:ctx.supplierNames||[],promotion:ctx.promotion||'交易报价快照',lockedAt:t,deadline,redeemedAt:null,releasedAt:null,returnedAt:null,returnResult:'NONE'};
    c.status='LOCKED';c.activeRedemptionId=r.id;c.version++;db.couponData.redemptions.unshift(r);
    order.couponRedemptionId=r.id;order['订单金额（元）']=q.total/100;order['实付金额(元)']=0;order.couponDiscountMinor=q.discount;order.payableMinor=q.payable;
    log(db,'订单锁券',c.id,'AVAILABLE','LOCKED','',t,{redemptionId:r.id,orderId});return r;
  }
  function redeem(db,redemptionId,paidMinor,currency,t=now()) {
    const r=get(db,'redemptions',redemptionId);assert(r,'用券记录不存在');assert(paidMinor===r.payable&&currency===r.currency,'支付金额或币种与订单不一致');if(['REDEEMED','RETURNED'].includes(r.status))return r;
    const c=get(db,'userCoupons',r.couponId);assert(r.status==='LOCKED'&&c.activeRedemptionId===r.id&&c.status==='LOCKED','订单已释放或券状态冲突，请处理异常支付');assert(ms(t)<=ms(r.deadline),'已超过订单支付期限，请核对支付结果');
    r.status='REDEEMED';r.redeemedAt=t;c.status='USED';c.version++;
    const o=Model.get(db,'orders',r.orderId);o['支付状态']='已支付';o['订单状态']='支付成功';o['实付金额(元)']=paidMinor/100;
    log(db,'支付核销',c.id,'LOCKED','USED','',t,{redemptionId:r.id,orderId:r.orderId});return r;
  }
  function release(db,redemptionId,confirmedClosed,t=now()) {
    const r=get(db,'redemptions',redemptionId);assert(r,'用券记录不存在');if(r.status==='RELEASED')return r;assert(confirmedClosed===true,'须先确认未支付且支付单已关闭');
    const c=get(db,'userCoupons',r.couponId);assert(r.status==='LOCKED'&&c.activeRedemptionId===r.id,'当前订单不可释放券');
    r.status='RELEASED';r.releasedAt=t;r.releaseReason='确认未支付并关单';c.activeRedemptionId=null;c.status=ms(t)>=ms(c.validTo)?'EXPIRED':'AVAILABLE';c.version++;
    Model.get(db,'orders',r.orderId)['订单状态']='已取消';log(db,'关单释放',c.id,'LOCKED',c.status,r.releaseReason,t,{redemptionId:r.id,orderId:r.orderId});return r;
  }
  function returnAfterRefund(db,redemptionId,eventId,refundedMinor,t=now()) {
    const r=get(db,'redemptions',redemptionId);assert(r,'用券记录不存在');if(r.returnResult!=='NONE')return r;
    assert(eventId&&r.status==='REDEEMED','仅已核销订单退款成功后可判定返券');assert(refundedMinor===r.payable,'尚未全额退款，不返还优惠券');
    const c=get(db,'userCoupons',r.couponId);assert(c.status==='USED'&&c.activeRedemptionId===r.id,'原券关联已变更');
    r.refundEventId=eventId;r.returnedAt=t;Model.get(db,'orders',r.orderId)['订单状态']='已退款';
    if(ms(t)<ms(c.validTo)){r.status='RETURNED';r.returnResult='RETURNED';c.status='AVAILABLE';c.activeRedemptionId=null;c.version++;}else r.returnResult='EXPIRED_NOT_RETURNED';
    log(db,'全额退款返券判定',c.id,'USED',c.status,labels[r.returnResult],t,{redemptionId:r.id,orderId:r.orderId});return r;
  }
  function validate(db){
    const d=db.couponData,errors=[];if(!d)return ['优惠券数据缺失'];
    for(const key of ['templates','batches','scopes','grantTasks','grantItems','userCoupons','redemptions','events']){if(!Array.isArray(d[key]))return ['优惠券集合格式错误：'+key];if(new Set(d[key].map(r=>r.id)).size!==d[key].length||d[key].some(r=>!r.id))errors.push('优惠券记录 ID 缺失或重复：'+key);}
    for(const tpl of d.templates){const message=templateIssue(db,{...tpl,skuIds:rule(db,tpl.id).skuIds});if(message)errors.push(message);if(!['ENABLED','PAUSED'].includes(tpl.status)&&!(tpl.status==='VOID'&&tpl.deletedAt))errors.push('模板状态无效');}
    for(const b of d.batches){const message=batchIssue(db,b,true);if(message)errors.push(message);if(!['DRAFT','ENABLED','CLOSED'].includes(b.status))errors.push('计划状态无效');if(!b.ruleSnapshot)errors.push('计划缺少优惠规则快照');const cards=d.userCoupons.filter(c=>c.batchId===b.id);if(b.issued!==cards.length)errors.push('计划发行数量不一致');if(b.limit!==null&&b.issued>b.limit)errors.push('超出计划总量');const counts={};for(const c of cards)counts[c.userId]=(counts[c.userId]||0)+1;if(b.userLimit!=null&&Object.values(counts).some(n=>n>b.userLimit))errors.push('超出计划用户发券限额');if(sceneTriggered(b)&&b.repeatPolicy==='ONCE'&&Object.values(counts).some(n=>n>1))errors.push('只触发一次计划重复发券');}
    if(new Set(d.userCoupons.map(c=>c.grantItemId)).size!==d.userCoupons.length)errors.push('同一发放明细重复发行优惠券');
    if(new Set(d.redemptions.map(r=>r.orderId)).size!==d.redemptions.length)errors.push('同一订单使用多张优惠券');
    if(new Set(d.grantTasks.map(r=>r.requestKey)).size!==d.grantTasks.length)errors.push('发券请求标识重复');
    const rewards=d.grantTasks.filter(t=>t.source==='SYSTEM');if(new Set(rewards.map(t=>JSON.stringify([t.sourceSystem,t.sourceRecordId]))).size!==rewards.length)errors.push('同一奖励重复发券');
    if(new Set(d.grantItems.map(r=>r.taskId+'/'+r.targetUid)).size!==d.grantItems.length)errors.push('同次发放用户重复');
    for(const task of d.grantTasks){const b=get(db,'batches',task.batchId),items=d.grantItems.filter(i=>i.taskId===task.id);if(!b||b.templateId!==task.templateId||items.length!==task.targetCount||items.filter(i=>i.status==='SUCCESS').length!==task.success||items.filter(i=>i.status==='FAILED').length!==task.failed)errors.push('发放记录统计或关联异常');if(!['BACKOFFICE','SYSTEM','EVENT'].includes(task.source)||['SYSTEM','EVENT'].includes(task.source)&&(!task.sourceSystem||!task.sourceRecordId))errors.push('发放来源无效');}
    for(const item of d.grantItems)if(!get(db,'grantTasks',item.taskId)||(item.status==='SUCCESS'&&!d.userCoupons.some(c=>c.id===item.couponId&&c.grantItemId===item.id)))errors.push('发券明细关联异常');
    for(const scope of d.scopes)if(!get(db,'templates',scope.templateId)||!Model.get(db,'products',scope.skuId))errors.push('优惠券范围关联异常');
    for(const c of d.userCoupons){const b=get(db,'batches',c.batchId),item=get(db,'grantItems',c.grantItemId),task=item&&get(db,'grantTasks',item.taskId);if(!b||b.templateId!==c.templateId||task?.batchId!==c.batchId||!Model.get(db,'users',c.userId))errors.push('用户券关联失效');if(!['AVAILABLE','LOCKED','USED','EXPIRED','REVOKED'].includes(c.status))errors.push('用户券状态无效');if(['LOCKED','USED'].includes(c.status)){const r=get(db,'redemptions',c.activeRedemptionId);if(!r||r.couponId!==c.id||r.status!==(c.status==='LOCKED'?'LOCKED':'REDEEMED'))errors.push('用户券与订单状态不一致');}}
    for(const r of d.redemptions){if(!get(db,'userCoupons',r.couponId)||!Model.get(db,'orders',r.orderId))errors.push('用券记录关联失效');if(!int(r.discount)||r.discount>r.total||r.total-r.discount!==r.payable||r.allocations.reduce((n,l)=>n+l.discount,0)!==r.discount)errors.push('订单券金额不一致');}
    return errors;
  }
  function separateLegacy(db,t){
    const d=db.couponData;if(d.batches)return;d.batches=[];
    for(const tpl of d.templates){const b={id:'CP-BATCH-LEGACY-'+tpl.id,templateId:tpl.id,name:tpl.name+' · 原发放配置',method:'MANUAL',status:tpl.status,issued:tpl.issued,limit:tpl.limit,userLimit:tpl.userLimit,issueFrom:tpl.issueFrom,issueTo:tpl.issueTo,validFrom:tpl.validFrom,validTo:tpl.validTo,createdAt:tpl.createdAt,updatedAt:tpl.updatedAt,publishedAt:tpl.publishedAt,ruleSnapshot:tpl.status==='DRAFT'?null:rule(db,tpl.id)};d.batches.push(b);tpl.status=tpl.status==='DRAFT'?'DRAFT':'ENABLED';tpl.allowedMethods=['MANUAL'];for(const key of ['issued','limit','userLimit','issueFrom','issueTo','validFrom','validTo'])delete tpl[key];}
    for(const task of d.grantTasks){task.batchId='CP-BATCH-LEGACY-'+task.templateId;task.source=task.source||'BACKOFFICE';task.fingerprint=fingerprint(task.batchId,d.grantItems.filter(i=>i.taskId===task.id).map(i=>i.targetUid).sort(),task.reason,task);}
    for(const c of d.userCoupons)c.batchId='CP-BATCH-LEGACY-'+c.templateId;
    db.audit.unshift({time:date(t),operator:'原型升级',action:'券模板与发放计划解耦；历史额度、日期及用户券关系保留。'});
  }
  function normalizePlans(db,t){
    const d=db.couponData;if(d.planModelVersion===21)return;
    for(const tpl of d.templates){if(tpl.status==='DRAFT')tpl.status='PAUSED';tpl.revision||=1;tpl.deletedAt??=null;}
    for(const b of d.batches){b.ruleSnapshot||=rule(db,b.templateId);b.ruleSnapshot.templateRevision||=1;}
    for(const u of db.users){if(!u['用户昵称']&&['U-DEMO-01','U-DEMO-02'].includes(u['用户UID']))u['用户昵称']=u['用户UID']==='U-DEMO-01'?'远山（演示）':'星海（演示）';}
    for(const b of d.batches){
      b.validityType||='FIXED';b.validDays??=null;b.timingType||='IMMEDIATE';b.audienceType||='ALL';b.audiencePackageId??=null;b.audienceName||='全部用户';
      if(b.status==='PAUSED'){b.legacyStatus='PAUSED';b.status='CLOSED';b.endedAt=t;b.endReason='旧版暂停计划归档';}
      if(b.status==='ENABLED'&&ms(b.issueFrom)>ms(t)){b.legacyIssueFrom=b.issueFrom;b.status='DRAFT';b.endReason='旧版定时计划需手动开启';}
    }
    for(const tpl of d.templates)delete tpl.allowedMethods;
    for(const b of d.batches){
      delete b.ruleSnapshot.allowedMethods;
      if(b.audienceType==='PACKAGE'){
        b.audienceType='UIDS';b.audienceUids||=[...(d.audiencePacks?.find(p=>p.id===b.audiencePackageId)?.userUids||[])];
        b.audienceFileName||='历史指定人群';
      }
      delete b.audiencePackageId;delete b.audienceName;
      if(b.status==='DRAFT'||b.method==='MANUAL'&&(!b.executedAt||b.userLimit!==1))b.legacyPlan=true;
    }
    delete d.audiencePacks;
    d.planModelVersion=21;db.audit.unshift({time:date(t),operator:'原型升级',action:'补齐人群名单查看和模板变更审计；旧计划标注为历史计划，历史券、发放计划及交易记录保留。'});
  }
  function recipients(db,batchId){
    return db.couponData.userCoupons.filter(c=>!batchId||c.batchId===batchId).map(c=>{
      const item=get(db,'grantItems',c.grantItemId),task=get(db,'grantTasks',item.taskId),uses=db.couponData.redemptions.filter(r=>r.couponId===c.id),times=uses.filter(r=>r.redeemedAt).map(r=>r.redeemedAt).sort();
      return {coupon:c,uid:Model.get(db,'users',c.userId)?.['用户UID']||c.userId,nickname:Model.get(db,'users',c.userId)?.['用户昵称']||Model.get(db,'users',c.userId)?.['昵称']||'未设置昵称',receivedAt:c.issuedAt,redeemedAt:times.at(-1)||null,redemptionCount:times.length,channel:task.source==='EVENT'?'商品详情自动发放':task.source==='SYSTEM'?(task.businessType==='PASSPHRASE'?'口令领券':task.businessType&&task.businessType!=='ACTIVITY'?'接口发放':'活动奖励'):'后台发放',sourceSystem:task.sourceSystem||'管理后台',activityName:task.businessName||task.activityName||'',operator:task.operator,sourceRecordId:task.sourceRecordId||'',uses};
    });
  }
  function seedReusable(db,t){
    if(db.couponData.reusableDemo)return;db.couponData.reusableDemo=true;
    const tpl=saveTemplate(db,{name:'满200减10（复用示例）',currency:'CNY',face:1000,threshold:20000,scope:'ALL',skuIds:[],allowedMethods:['MANUAL','SYSTEM']},'',t);setTemplateStatus(db,tpl.id,'ENABLED',t);
    const base={templateId:tpl.id,limit:100,userLimit:2,issueFrom:at(t,-1),issueTo:at(t,7),validFrom:at(t,-1),validTo:at(t,14)};
    const manual=saveBatch(db,{...base,name:'日常运营计划（演示）',method:'MANUAL',userLimit:1},'',t,legacySeedToken);activatePlan(db,manual.id,t);
    const system=saveBatch(db,{...base,name:'活动奖品计划（演示）',method:'SYSTEM',validTo:at(t,30)},'',t);setBatchStatus(db,system.id,'ENABLED',t);
    const u=db.users.find(u=>u['用户UID']==='U-DEMO-02');if(u){grantFromSystem(db,{batchId:system.id,userUid:u['用户UID'],sourceSystem:'活动系统（演示）',sourceRecordId:'AWARD-DEMO-001',activityId:'ACTIVITY-DEMO-001',activityName:'转盘活动（演示）'},t);}
  }
  function upgrade(db,t=now()) {
    let parent=db.permissions.find(p=>p['菜单类型']==='一级菜单'&&(p['路径']==='/marketing'||p['权限名称']==='营销管理'));
    if(!parent){parent={uid:'perm-coupon-parent',refs:{'父级菜单':''},'权限名称':'营销管理','菜单类型':'一级菜单','组件':'Layout','路径':'/marketing','状态':'启用'};db.permissions.push(parent);}
    parent['路径']='/marketing';
    const original=db.permissions.find(p=>p['路径']===ROUTES.coupons),oldId=original?.uid;
    const menuIds=Object.entries(COUPON_PAGES).map(([key,p])=>{let menu=db.permissions.find(m=>m['路径']===p.path);if(!menu){menu={uid:key==='coupons'?'perm-coupon-child':'perm-'+key,refs:{'父级菜单':parent.uid},'权限名称':p.name,'菜单类型':'子菜单','组件':key,'路径':p.path,'状态':'启用'};db.permissions.push(menu);}else menu['权限名称']=p.name;return menu.uid;});
    for(const role of db.roles.filter(r=>['管理员','平台运营'].includes(r['角色名称'])||(oldId&&(db.rolePermissions[r.uid]||[]).includes(oldId))))db.rolePermissions[role.uid]=[...new Set([...(db.rolePermissions[role.uid]||[]),parent.uid,...menuIds])];
    for(const retired of db.permissions.filter(p=>['/marketing/couponUses','/marketing/couponWallet'].includes(p['路径']))){retired['状态']='禁用';const plans=db.permissions.find(p=>p['路径']===ROUTES.couponGrants);for(const roleId in db.rolePermissions)if(db.rolePermissions[roleId].includes(retired.uid)&&!db.rolePermissions[roleId].includes(plans.uid))db.rolePermissions[roleId].push(plans.uid);}
    if(db.couponData){separateLegacy(db,t);normalizePlans(db,t);seedReusable(db,t);return;}
    db.couponData={templates:[],batches:[],scopes:[],grantTasks:[],grantItems:[],userCoupons:[],redemptions:[],events:[]};
    const base={allowedMethods:['MANUAL'],method:'MANUAL',currency:'CNY',face:2000,threshold:6000,scope:'ALL',skuIds:[],limit:2000,userLimit:10,validFrom:at(t,-5),validTo:at(t,30),issueFrom:at(t,-7),issueTo:at(t,20)};
    const seedBatch=(d,time)=>{const tpl=saveTemplate(db,d,'',time);setTemplateStatus(db,tpl.id,'ENABLED',time);const b=saveBatch(db,{...d,templateId:tpl.id,name:d.name+' · 首期'},'',time,legacySeedToken);return b;};
    const common=seedBatch({...base,name:'全场满60减20'},at(t,-6));setBatchStatus(db,common.id,'ENABLED',at(t,-6));
    const gameProducts=db.products.filter(p=>p['商品名称'].includes('黑神话'));
    const special=seedBatch({...base,name:'游戏精选满200减30',face:3000,threshold:20000,scope:gameProducts.length?'SKU':'ALL',skuIds:gameProducts.map(p=>p.uid),limit:500,userLimit:1},at(t,-6));setBatchStatus(db,special.id,'ENABLED',at(t,-6));
    saveTemplate(db,{...base,name:'新用户10元券',face:1000,threshold:0,userLimit:1},'',t);
    const paused=seedBatch({...base,name:'周末满100减15',face:1500,threshold:10000},at(t,-6));setBatchStatus(db,paused.id,'ENABLED',at(t,-6));setBatchStatus(db,paused.id,'CLOSED',t);
    const expired=seedBatch({...base,name:'往期满60减10',face:1000,issueFrom:at(t,-15),issueTo:at(t,-2),validFrom:at(t,-15),validTo:at(t,-1)},at(t,-15));setBatchStatus(db,expired.id,'ENABLED',at(t,-14));
    const users=db.users.slice(0,2);if(users.length){grant(db,common.id,users.map(u=>u['用户UID']),'日常运营发放（演示）','seed-common',t);grant(db,special.id,[users[0]['用户UID'],'U-DEMO-NOT-EXIST'],'定向发放（演示）','seed-special',t);grant(db,expired.id,[users[0]['用户UID']],'历史活动发放（演示）','seed-expired',at(t,-3));}
    setBatchStatus(db,expired.id,'CLOSED',t);
    const user=users[1]||users[0],p=db.products.find(p=>p['状态']==='上架'&&p['发售状态']==='已发售'&&p['商品类型']==='独立商品'&&p['人民币售价']>=60&&p['库存']>0),baseOrder=db.orders[0];
    if(user&&p&&baseOrder)for(const [i,kind] of ['REDEEMED','LOCKED','RETURNED','EXPIRED_NOT_RETURNED','REVOKED'].entries()){
      const historical=kind==='EXPIRED_NOT_RETURNED',template=historical?expired:common,issueTime=at(t,historical?-3:-0.1);
      if(historical)template.status='ENABLED';const task=grant(db,template.id,[user['用户UID']],'优惠券流程样例（演示）','seed-'+kind,issueTime);if(historical)template.status='CLOSED';
      const item=db.couponData.grantItems.find(it=>it.taskId===task.id),c=get(db,'userCoupons',item.couponId);if(!c)continue;
      if(kind==='REVOKED'){revoke(db,[c.id],'活动误发回收（演示）',t);continue;}
      let ctx;try{ctx=demoContext(db,user.uid,p.uid,1,'支付宝扫码',issueTime);}catch{continue;}
      const oid='CP-ORDER-DEMO-'+(i+1),order={...copy(baseOrder),uid:oid,'订单编号':oid,'第三方商户订单号':'CP-MERCHANT-DEMO-'+(i+1),'第三方单号':'CP-THIRD-DEMO-'+(i+1),'商品名称':p['商品名称'],'买家手机号':user['手机号'],'订单状态':'待支付','支付状态':'未支付','支付方式':'支付宝扫码','下单时间':date(issueTime),'手续费(元)':0,'是否提取':'否',couponDemo:true};db.orders.unshift(order);
      const r=lock(db,c.id,oid,ctx,kind==='LOCKED'?at(t,1/48):at(issueTime,1/48),issueTime);
      if(kind!=='LOCKED')redeem(db,r.id,r.payable,'CNY',issueTime);
      if(['RETURNED','EXPIRED_NOT_RETURNED'].includes(kind)){
        returnAfterRefund(db,r.id,'CP-REFUND-DEMO-'+i,r.payable,t);
        const refund={...(db.refunds[0]?copy(db.refunds[0]):{refs:{}}),uid:'CP-REFUND-DEMO-'+i,'退款编号':'CP-REFUND-DEMO-'+i,'订单编号':oid,'第三方商户订单号':'CP-MERCHANT-DEMO-'+(i+1),'第三方单号':'CP-THIRD-DEMO-'+(i+1),'商品名称':p['商品名称'],'买家手机号':user['手机号'],'退款金额':r.payable/100,'退款类型':'全部退款','退款状态':'退款成功','退款原因':'优惠券退款流程演示','创建时间':date(t),'退款时间':date(t)};db.refunds.unshift(refund);
      }
    }
    for(const b of [common,special,paused,expired]){b.legacyPlan=true;if(b.status==='ENABLED')setBatchStatus(db,b.id,'CLOSED',t,'历史演示计划归档');}
    expire(db,t);normalizePlans(db,t);seedReusable(db,t);
    db.audit.unshift({time:date(t),operator:'原型升级',action:'新增营销管理 / 优惠券及独立演示记录；存量商品、订单记录保留。'});
  }
  return {labels,methodLabels,repeatPolicyLabels,triggerSceneLabels,get,now,at,money,date,minor,displayStatus,templateState,templateStatus,templateIssue,saveTemplate,setTemplateStatus,deleteTemplate,recipients,validityText,audienceText,audienceIssue,audienceUsers,matchesAudience,activatePlan,batchState,planState,issueState,batchIssue,saveBatch,setBatchStatus,grantFromSystem,eventPlan,grantOnProductDetail,grantOnRegistration,grant,retryGrant,expire,revoke,quote,demoContext,lock,redeem,release,returnAfterRefund,validate,upgrade};
})();
