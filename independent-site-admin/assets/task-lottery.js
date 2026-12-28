/* 任务活动、任务记录、抽奖活动与抽奖记录数据模型（V1.3.0 轻量解耦版）。 */
const TASK_LOTTERY_KEYS={
 taskActivities:{name:'任务活动',path:'/marketing/taskActivities'},
 taskRecords:{name:'任务记录',path:'/marketing/taskRecords'},
 lotteryActivities:{name:'抽奖活动',path:'/marketing/lotteryActivities'},
 lotteryRecords:{name:'抽奖记录',path:'/marketing/lotteryRecords'}
};
for(const [key,page] of Object.entries(TASK_LOTTERY_KEYS)){
 ROUTES[key]=page.path;
 SCHEMA[key]={
  name:page.name,
  desc:key==='taskActivities'?'管理购物任务指标与奖励配置。'
   :key==='taskRecords'?'查询用户任务完成与奖励发放明细。'
   :key==='lotteryActivities'?'管理抽奖轮盘奖品池、概率与库存。'
   :'查询用户抽奖中奖与履约明细。'
 };
}
{
 const grp=GROUPS.find(g=>g[0]==='营销管理');
 if(grp){
  const keys=Object.keys(TASK_LOTTERY_KEYS);
  grp[1]=grp[1].filter(k=>!keys.includes(k));
  const insertAfter=grp[1].indexOf('fortuneRecords');
  if(insertAfter>=0)grp[1].splice(insertAfter+1,0,...keys);
  else grp[1].push(...keys);
 }
}
const TaskLottery=(()=>{
 const copy=v=>JSON.parse(JSON.stringify(v));
 const now=()=>new Date().toLocaleString('sv-SE');
 const METRIC_TYPES=[
  {value:'BUY_SPECIFIED_PRODUCTS',label:'购买任一指定商品',enabled:true}
 ];
 const REWARD_TYPES=[
  {value:'LOTTERY_CHANCE',label:'抽奖机会',enabled:true},
  {value:'ACCELERATOR_DURATION',label:'加速器时长',enabled:true},
  {value:'PRODUCT',label:'商城在售商品',enabled:true},
  {value:'COUPON_PLAN',label:'可用优惠券',enabled:true}
 ];
 const PRIZE_TYPES=[
  {value:'PRODUCT',label:'商城在售商品'},
  {value:'ACCELERATOR_DURATION',label:'加速器时长'},
  {value:'COUPON_PLAN',label:'可用优惠券'},
  {value:'THANKS',label:'谢谢参与'}
 ];
 const DURATION_TYPES=['可暂停时长','不可暂停时长'];
 const DEFAULT_LOTTERY_RULES='1、购买专题页展示的任意指定活动商品，单笔订单支付成功后系统自动发放对应任务奖励，单用户参与次数以任务上限为准。\n2、每次抽奖消耗 1 次抽奖机会；抽中商城商品将自动生成履约订单（可在个人中心查看并提取卡密），抽中加速器时长自动充值至账户，抽中优惠券自动发放至「我的优惠券」。\n3、限量奖品抽完后不再中出，其概率自动归入不限量兜底项；任务活动停用后不再发放新奖励，但抽奖活动仍启用时已获次数的用户可继续抽完剩余次数。\n4、虚拟数字商品除质量问题外不支持退款，业务口径不支持已参与抽奖订单退款。';

 function defaultDemoPrizes(demoKey='lottery-activity-demo-1',firstApiBatch=null){
  const cpnId=firstApiBatch?.id||'',cpnName=firstApiBatch?.name||'活动奖品计划（演示）';
  if(demoKey==='lottery-activity-demo-2'){
   return [
    {id:'lp2-1',order:1,prizeType:'PRODUCT',productId:'3',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'黑神话：悟空 标准版',shortLabel:'悟空标准版',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:10,stockUsed:2,probability:2,displayProbability:5},
    {id:'lp2-2',order:2,prizeType:'PRODUCT',productId:'1',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'战争雷霆-T29礼包',shortLabel:'T29 礼包',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:15,stockUsed:1,probability:4,displayProbability:7},
    {id:'lp2-3',order:3,prizeType:'ACCELERATOR_DURATION',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:72,label:'雷神加速器 72 小时（可暂停时长）',shortLabel:'雷神 72 小时',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:15,stockUsed:1,probability:6,displayProbability:10},
    {id:'lp2-4',order:4,prizeType:'ACCELERATOR_DURATION',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:48,label:'雷神加速器 48 小时（可暂停时长）',shortLabel:'雷神 48 小时',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:20,stockUsed:3,probability:8,displayProbability:12},
    {id:'lp2-5',order:5,prizeType:'ACCELERATOR_DURATION',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:24,label:'雷神加速器 24 小时（可暂停时长）',shortLabel:'雷神 24 小时',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:40,stockUsed:6,probability:12,displayProbability:15},
    {id:'lp2-6',order:6,prizeType:'ACCELERATOR_DURATION',productId:'',couponBatchId:'',durationType:'不可暂停时长',durationHours:12,label:'雷神加速器 12 小时（不可暂停时长）',shortLabel:'雷神 12 小时',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:60,stockUsed:9,probability:15,displayProbability:16},
    {id:'lp2-7',order:7,prizeType:'COUPON_PLAN',productId:'',couponBatchId:cpnId,durationType:'可暂停时长',durationHours:null,label:cpnName,shortLabel:'满减优惠券',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:100,stockUsed:12,probability:20,displayProbability:15},
    {id:'lp2-8',order:8,prizeType:'THANKS',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'谢谢参与',shortLabel:'',image:'',imageName:'',stockLimitType:'UNLIMITED',stockLimit:null,stockUsed:18,probability:33,displayProbability:20}
   ];
  }
  if(demoKey==='lottery-activity-demo-3'){
   return [
    {id:'lp3-1',order:1,prizeType:'PRODUCT',productId:'4',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'黑神话：悟空 豪华版',shortLabel:'悟空豪华版',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:5,stockUsed:0,probability:2,displayProbability:5},
    {id:'lp3-2',order:2,prizeType:'PRODUCT',productId:'1',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'战争雷霆-T29礼包',shortLabel:'T29 礼包',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:8,stockUsed:0,probability:4,displayProbability:8},
    {id:'lp3-3',order:3,prizeType:'PRODUCT',productId:'6',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'城市：天际线',shortLabel:'天际线',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:15,stockUsed:1,probability:6,displayProbability:10},
    {id:'lp3-4',order:4,prizeType:'ACCELERATOR_DURATION',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:72,label:'雷神加速器 72 小时（可暂停时长）',shortLabel:'雷神 72 小时',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:30,stockUsed:2,probability:10,displayProbability:12},
    {id:'lp3-5',order:5,prizeType:'ACCELERATOR_DURATION',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:24,label:'雷神加速器 24 小时（可暂停时长）',shortLabel:'雷神 24 小时',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:50,stockUsed:5,probability:13,displayProbability:15},
    {id:'lp3-6',order:6,prizeType:'ACCELERATOR_DURATION',productId:'',couponBatchId:'',durationType:'不可暂停时长',durationHours:6,label:'雷神加速器 6 小时（不可暂停时长）',shortLabel:'雷神 6 小时',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:100,stockUsed:8,probability:15,displayProbability:15},
    {id:'lp3-7',order:7,prizeType:'COUPON_PLAN',productId:'',couponBatchId:cpnId,durationType:'可暂停时长',durationHours:null,label:cpnName,shortLabel:'专属优惠券',image:'',imageName:'',stockLimitType:'UNLIMITED',stockLimit:null,stockUsed:11,probability:20,displayProbability:15},
    {id:'lp3-8',order:8,prizeType:'THANKS',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'谢谢参与',shortLabel:'',image:'',imageName:'',stockLimitType:'UNLIMITED',stockLimit:null,stockUsed:20,probability:30,displayProbability:20}
   ];
  }
  return [
   {id:'lp-1',order:1,prizeType:'PRODUCT',productId:'4',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'黑神话：悟空 豪华版',shortLabel:'悟空豪华版',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:5,stockUsed:1,probability:1,displayProbability:3},
   {id:'lp-2',order:2,prizeType:'PRODUCT',productId:'3',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'黑神话：悟空 标准版',shortLabel:'悟空标准版',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:10,stockUsed:2,probability:2,displayProbability:5},
   {id:'lp-3',order:3,prizeType:'PRODUCT',productId:'6',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'城市：天际线',shortLabel:'天际线',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:20,stockUsed:3,probability:5,displayProbability:8},
   {id:'lp-4',order:4,prizeType:'ACCELERATOR_DURATION',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:48,label:'雷神加速器 48 小时（可暂停时长）',shortLabel:'雷神 48 小时',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:25,stockUsed:3,probability:7,displayProbability:10},
   {id:'lp-5',order:5,prizeType:'ACCELERATOR_DURATION',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:24,label:'雷神加速器 24 小时（可暂停时长）',shortLabel:'雷神 24 小时',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:50,stockUsed:6,probability:12,displayProbability:14},
   {id:'lp-6',order:6,prizeType:'ACCELERATOR_DURATION',productId:'',couponBatchId:'',durationType:'不可暂停时长',durationHours:6,label:'雷神加速器 6 小时（不可暂停时长）',shortLabel:'雷神 6 小时',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:100,stockUsed:14,probability:18,displayProbability:18},
   {id:'lp-7',order:7,prizeType:'COUPON_PLAN',productId:'',couponBatchId:cpnId,durationType:'可暂停时长',durationHours:null,label:cpnName,shortLabel:'满200减10券',image:'',imageName:'',stockLimitType:'LIMITED',stockLimit:200,stockUsed:18,probability:20,displayProbability:17},
   {id:'lp-8',order:8,prizeType:'THANKS',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'谢谢参与',shortLabel:'',image:'',imageName:'',stockLimitType:'UNLIMITED',stockLimit:null,stockUsed:42,probability:35,displayProbability:25}
  ];
 }

 function makeLottery(id='lottery-activity-demo-1',overrides={}){
  const base={
   id,
   name:'冬日幸运大轮盘（演示）',
   status:'启用',
   rulesText:DEFAULT_LOTTERY_RULES,
   prizes:defaultDemoPrizes('lottery-activity-demo-1'),
   createdAt:now(),
   updatedAt:now(),
   refs:{},
   ...overrides,
   id
  };
  return base;
 }

 function makeSubTask(id='st-'+Math.random().toString(36).slice(2,7),overrides={}){
  const limitType=overrides.limitType==='UNLIMITED'?'UNLIMITED':'LIMITED';
  const maxCompletions=limitType==='UNLIMITED'?null:(Number.isInteger(Number(overrides.maxCompletions))&&Number(overrides.maxCompletions)>=1?Number(overrides.maxCompletions):3);
  return {
   id,
   order:Number(overrides.order||1),
   name:overrides.name||'购买指定大作赢抽奖',
   metricType:overrides.metricType||'BUY_SPECIFIED_PRODUCTS',
   metricConfig:{productIds:['3','4','1','6'],minOrderAmount:null,...(overrides.metricConfig||{})},
   limitType,
   maxCompletions,
   rewardType:overrides.rewardType||'LOTTERY_CHANCE',
   rewardConfig:{lotteryActivityId:'lottery-activity-demo-1',grantCount:1,productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:24,rewardImage:'',rewardImageName:'',...(overrides.rewardConfig||{})},
   bannerBgImage:overrides.bannerBgImage||'',
   bannerBgImageName:overrides.bannerBgImageName||''
  };
 }

 function makeTask(id='task-activity-demo-1',overrides={}){
  const items=Array.isArray(overrides.items)&&overrides.items.length
   ?overrides.items.map((st,idx)=>makeSubTask(st.id||`${id}-st-${idx+1}`,{...st,order:st.order||idx+1}))
   :[makeSubTask(`${id}-st-1`,{order:1,name:overrides.subTaskName||overrides.name||'购买指定大作赢抽奖',metricType:overrides.metricType,metricConfig:overrides.metricConfig,limitType:overrides.limitType,maxCompletions:overrides.maxCompletions,rewardType:overrides.rewardType,rewardConfig:overrides.rewardConfig})];
  return {
   id,
   name:overrides.name||'冬日购游任务活动（演示）',
   status:overrides.status||'启用',
   items,
   grantMode:'AUTO',
   createdAt:overrides.createdAt||now(),
   updatedAt:overrides.updatedAt||now(),
   refs:overrides.refs||{}
  };
 }

 function ensureMenu(db,parent,key,page){
  let row=db.permissions.find(item=>item['路径']===page.path);
  if(!row){
   row={uid:'perm-'+key,'权限名称':page.name,'菜单类型':'子菜单','父级菜单':'营销管理','组件':key,'路径':page.path,'状态':'启用','创建时间':now(),refs:{'父级菜单':parent.uid}};
   db.permissions.push(row);
  }else{
   row['权限名称']=page.name;row['组件']=key;row['状态']='启用';row.refs||={};row.refs['父级菜单']=parent.uid;
  }
  return row.uid;
 }

 function ensureMenus(db){
  let parent=db.permissions.find(row=>row['菜单类型']==='一级菜单'&&row['权限名称']==='营销管理');
  if(!parent){
   parent={uid:'perm-marketing-activity-parent','权限名称':'营销管理','菜单类型':'一级菜单','组件':'Layout','路径':'/marketing','状态':'启用','创建时间':now(),refs:{}};
   db.permissions.push(parent);
  }
  const ids=Object.entries(TASK_LOTTERY_KEYS).map(([k,p])=>ensureMenu(db,parent,k,p));
  for(const role of (db.roles||[]).filter(r=>['管理员','平台运营'].includes(r['角色名称']))){
   db.rolePermissions[role.uid]=[...new Set([...(db.rolePermissions[role.uid]||[]),parent.uid,...ids])];
  }
 }

 function seed(db){
  db.lotteryActivities||=[];
  db.taskActivities||=[];
  db.taskRecords||=[];
  db.lotteryRecords||=[];
  db.lotteryChanceLogs||=[];
  const apiCouponBatches=(db.couponData?.batches||[]).filter(b=>b.method==='SYSTEM'&&(typeof Coupons!=='undefined'?Coupons.batchState(b)==='ENABLED':b.status==='ENABLED'));
  const firstApiBatch=apiCouponBatches[0]||(db.couponData?.batches||[]).find(b=>b.method==='SYSTEM');
  if(!db.lotteryActivities.some(x=>x.id==='lottery-activity-demo-1')){
   db.lotteryActivities.push(makeLottery('lottery-activity-demo-1',{prizes:defaultDemoPrizes('lottery-activity-demo-1',firstApiBatch)}));
  }
  if(!db.lotteryActivities.some(x=>x.id==='lottery-activity-demo-2')){
   db.lotteryActivities.push(makeLottery('lottery-activity-demo-2',{
    name:'元旦狂欢九宫格抽奖（演示）',
    prizes:defaultDemoPrizes('lottery-activity-demo-2',firstApiBatch)
   }));
  }
  if(!db.lotteryActivities.some(x=>x.id==='lottery-activity-demo-3')){
   db.lotteryActivities.push(makeLottery('lottery-activity-demo-3',{
    name:'会员回馈好礼抽不停（演示）',
    prizes:defaultDemoPrizes('lottery-activity-demo-3',firstApiBatch)
   }));
  }
  for(const l of db.lotteryActivities){
   if(['lottery-activity-demo-1','lottery-activity-demo-2','lottery-activity-demo-3'].includes(l.id)&&(l.prizes||[]).length!==8){
    l.prizes=defaultDemoPrizes(l.id,firstApiBatch);
   }else if((l.prizes||[]).length<8){
    l.prizes=l.prizes||[];
    while(l.prizes.length<8){
     const idx=l.prizes.length;
     l.prizes.push({id:`${l.id}-pad-${idx+1}`,order:idx+1,prizeType:'THANKS',productId:'',couponBatchId:'',durationType:'可暂停时长',durationHours:null,label:'谢谢参与',shortLabel:'',image:'',imageName:'',stockLimitType:'UNLIMITED',stockLimit:null,stockUsed:0,probability:0,displayProbability:0});
    }
   }
   for(const p of (l.prizes||[])){
    if(p.prizeType==='COUPON'){p.prizeType='COUPON_PLAN';p.couponBatchId||=firstApiBatch?.id||'';if(firstApiBatch&&!p.label)p.label=firstApiBatch.name;}
    p.image??='';p.imageName??='';p.shortLabel??='';p.durationType||='可暂停时长';
   }
  }
  if(!db.taskActivities.some(x=>x.id==='task-activity-demo-1')){
   db.taskActivities.push(makeTask('task-activity-demo-1',{
    name:'冬日购游任务活动（演示）',
    items:[
     makeSubTask('st-demo-1',{order:1,name:'购买指定大作赢抽奖',metricConfig:{productIds:['3','4','1','6']},limitType:'LIMITED',maxCompletions:3,rewardType:'LOTTERY_CHANCE',rewardConfig:{lotteryActivityId:db.lotteryActivities[0].id,grantCount:1}}),
     makeSubTask('st-demo-2',{order:2,name:'购游加赠雷神加速时长',metricConfig:{productIds:['5','6','1']},limitType:'LIMITED',maxCompletions:2,rewardType:'ACCELERATOR_DURATION',rewardConfig:{durationType:'可暂停时长',durationHours:24}})
    ]
   }));
  }
  if(!db.taskActivities.some(x=>x.id==='task-activity-demo-2')){
   db.taskActivities.push(makeTask('task-activity-demo-2',{
    name:'新游首购送雷神时长（演示）',
    items:[
     makeSubTask('st-demo-3',{order:1,name:'首购指定新游送 24h 加速',metricConfig:{productIds:['3','4','5']},limitType:'LIMITED',maxCompletions:2,rewardType:'ACCELERATOR_DURATION',rewardConfig:{durationType:'可暂停时长',durationHours:24}})
    ]
   }));
  }
  if(!db.taskActivities.some(x=>x.id==='task-activity-demo-3')){
   db.taskActivities.push(makeTask('task-activity-demo-3',{
    name:'热销大作购游送满减券（演示）',
    items:[
     makeSubTask('st-demo-4',{order:1,name:'购买热销大作送满减券',metricConfig:{productIds:['1','6']},limitType:'UNLIMITED',maxCompletions:null,rewardType:'COUPON_PLAN',rewardConfig:{couponBatchId:firstApiBatch?.id||''}})
    ]
   }));
  }
  for(const t of db.taskActivities){
   if(!Array.isArray(t.items)||!t.items.length){
    t.items=[makeSubTask(`${t.id}-st-1`,{order:1,name:t.name||'购买指定商品任务',metricType:t.metricType||'BUY_SPECIFIED_PRODUCTS',metricConfig:t.metricConfig||{productIds:['3','4']},limitType:t.limitType||'LIMITED',maxCompletions:t.maxCompletions??3,rewardType:t.rewardType||'LOTTERY_CHANCE',rewardConfig:t.rewardConfig||{}})];
   }
   if(t.id==='task-activity-demo-1'&&t.items.length===1){
    t.items[0].name='购买指定大作赢抽奖';
    t.items.push(makeSubTask('st-demo-2',{order:2,name:'购游加赠雷神加速时长',metricConfig:{productIds:['5','6','1']},limitType:'LIMITED',maxCompletions:2,rewardType:'ACCELERATOR_DURATION',rewardConfig:{durationType:'可暂停时长',durationHours:24}}));
   }
   for(const st of t.items){
    st.rewardConfig||={};
    st.rewardConfig.rewardImage??='';st.rewardConfig.rewardImageName??='';
    st.rewardConfig.durationType||='可暂停时长';
   }
  }
  const t=db.taskActivities[0],l=db.lotteryActivities[0];
  if(t&&l&&!db.taskRecords.length){
   db.taskRecords.push(
    {id:'TR-DEMO-001',taskId:t.id,taskName:t.name,subTaskId:t.items[0]?.id||'st-demo-1',subTaskName:t.items[0]?.name||'购买指定大作赢抽奖',userUid:'U100028',userPhone:'13800010028',orderId:'ORDER-DEMO-001',productId:'3',productName:'黑神话：悟空 标准版',metricType:'BUY_SPECIFIED_PRODUCTS',rewardSummary:`${l.name} +1 次`,status:'已发放',completedAt:'2026-12-22 10:08:12'},
    {id:'TR-DEMO-002',taskId:t.id,taskName:t.name,subTaskId:t.items[0]?.id||'st-demo-1',subTaskName:t.items[0]?.name||'购买指定大作赢抽奖',userUid:'U100041',userPhone:'13800010041',orderId:'ORDER-DEMO-002',productId:'1',productName:'战争雷霆-T29礼包',metricType:'BUY_SPECIFIED_PRODUCTS',rewardSummary:`${l.name} +1 次`,status:'已发放',completedAt:'2026-12-22 10:15:30'},
    {id:'TR-DEMO-003',taskId:t.id,taskName:t.name,subTaskId:t.items[1]?.id||'st-demo-2',subTaskName:t.items[1]?.name||'购游加赠雷神加速时长',userUid:'U100033',userPhone:'13800010033',orderId:'ORDER-DEMO-003',productId:'6',productName:'城市：天际线',metricType:'BUY_SPECIFIED_PRODUCTS',rewardSummary:'雷神加速器 24 小时（可暂停时长）',status:'已发放',completedAt:'2026-12-22 10:22:05'}
   );
  }
  for(const rec of db.taskRecords)if(!rec.subTaskName)rec.subTaskName=t?.items?.[0]?.name||'购买指定大作赢抽奖';
  if(l&&!db.lotteryRecords.length){
   db.lotteryRecords.push(
    {id:'LR-DEMO-001',lotteryId:l.id,lotteryName:l.name,userUid:'U100028',userPhone:'13800010028',prizeType:'PRODUCT',prizeLabel:'黑神话：悟空 豪华版',fulfillStatus:'已发放',fulfillRef:'LO-20261222-0001',drawnAt:'2026-12-22 10:09:05'},
    {id:'LR-DEMO-002',lotteryId:l.id,lotteryName:l.name,userUid:'U100041',userPhone:'13800010041',prizeType:'ACCELERATOR_DURATION',prizeLabel:'雷神加速器 24 小时（可暂停时长）',fulfillStatus:'已发放',fulfillRef:'AC-20261222-0003',drawnAt:'2026-12-22 10:16:40'},
    {id:'LR-DEMO-003',lotteryId:l.id,lotteryName:l.name,userUid:'U100033',userPhone:'13800010033',prizeType:'COUPON_PLAN',prizeLabel:firstApiBatch?.name||'活动奖品计划（演示）',fulfillStatus:'已发放',fulfillRef:'CP-20261222-0008',drawnAt:'2026-12-22 10:23:18'},
    {id:'LR-DEMO-004',lotteryId:l.id,lotteryName:l.name,userUid:'U100052',userPhone:'13800010052',prizeType:'THANKS',prizeLabel:'谢谢参与',fulfillStatus:'无需履约',fulfillRef:'—',drawnAt:'2026-12-22 10:28:11'}
   );
  }
  if(l&&!db.lotteryChanceLogs.length){
   db.lotteryChanceLogs.push(
    {id:'CL-DEMO-001',lotteryId:l.id,lotteryName:l.name,userUid:'U100028',userPhone:'13800010028',changeType:'任务发放',delta:'+1',sourceRef:'ORDER-DEMO-001 / TR-DEMO-001',createdAt:'2026-12-22 10:08:12'},
    {id:'CL-DEMO-002',lotteryId:l.id,lotteryName:l.name,userUid:'U100028',userPhone:'13800010028',changeType:'抽奖消耗',delta:'-1',sourceRef:'LR-DEMO-001',createdAt:'2026-12-22 10:09:05'},
    {id:'CL-DEMO-003',lotteryId:l.id,lotteryName:l.name,userUid:'U100041',userPhone:'13800010041',changeType:'任务发放',delta:'+1',sourceRef:'ORDER-DEMO-002 / TR-DEMO-002',createdAt:'2026-12-22 10:15:30'},
    {id:'CL-DEMO-004',lotteryId:l.id,lotteryName:l.name,userUid:'U100041',userPhone:'13800010041',changeType:'抽奖消耗',delta:'-1',sourceRef:'LR-DEMO-002',createdAt:'2026-12-22 10:16:40'}
   );
  }
  for(const row of [...db.lotteryActivities,...db.taskActivities,...db.taskRecords,...db.lotteryRecords,...db.lotteryChanceLogs])row.refs||={};
 }

 function upgrade(db){seed(db);ensureMenus(db);}
 return {METRIC_TYPES,REWARD_TYPES,PRIZE_TYPES,DURATION_TYPES,DEFAULT_LOTTERY_RULES,makeSubTask,makeTask,makeLottery,seed,upgrade,ensureMenus,copy,now};
})();
const _makeSeedWithTaskLottery=makeSeed;
makeSeed=function(){const db=_makeSeedWithTaskLottery();TaskLottery.seed(db);TaskLottery.ensureMenus(db);return db;};
