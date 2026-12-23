/* 专题页与福袋活动数据模型。页面模板只定义展示结构；活动、中奖记录、匹配记录与交换流水独立存储。 */
const ACTIVITY_PAGE_KEYS={
 activityPages:{name:'专题页管理',path:'/marketing/activityPages'},
 fortuneActivities:{name:'福袋活动',path:'/marketing/fortuneActivities'},
 fortuneRecords:{name:'福袋记录',path:'/marketing/fortuneRecords'}
};
for(const [key,page] of Object.entries(ACTIVITY_PAGE_KEYS)){ROUTES[key]=page.path;SCHEMA[key]={name:page.name,desc:key==='activityPages'?'选择页面模板并关联活动，管理专题页内容、预览和发布。':key==='fortuneActivities'?'独立配置福袋奖品、抽取规则及活动内交换规则。':'按活动查询用户中奖奖品、单边匹配挂单及双边交换成交记录。'};}
const activityGroup=GROUPS.find(group=>group[0]==='营销管理');
if(activityGroup){activityGroup[1]=activityGroup[1].filter(key=>!['activityTemplates','exchangeRecords',...Object.keys(ACTIVITY_PAGE_KEYS)].includes(key));activityGroup[1].unshift(...Object.keys(ACTIVITY_PAGE_KEYS));activityGroup[1]=[...new Set(activityGroup[1])];}
else GROUPS.splice(GROUPS.findIndex(group=>group[0]==='商品管理')+1,0,['营销管理',Object.keys(ACTIVITY_PAGE_KEYS)]);
const ActivityPages=(()=>{
 const copy=value=>JSON.parse(JSON.stringify(value));
 const now=()=>new Date().toLocaleString('sv-SE');
 const DEFAULT_RULES_TEXT='每个福袋包含 1 个随机游戏 CDKey，具体激活平台以奖品商品说明为准。购买后可直接提取，或在自中奖起规定的交换有效期内提交期望交换的目标游戏参与匹配；双向意向匹配成功后系统自动发放激活码，不可撤销、不可再次交换。超过交换有效期仍未匹配时，系统自动发放原奖品。虚拟商品除质量问题外不支持退款。';
 const LEGACY_RULES_TEXTS=[
  '每个福袋包含 1 个随机游戏 CDKey。购买后可直接领取，或在活动结束前与其他用户交换；交换双方确认后自动发放且不可撤销。交换超时或活动结束仍未匹配时，自动发放原奖品。虚拟商品除质量问题外不支持退款。',
  '每个福袋包含 1 个随机游戏 CDKey，仅限中国大陆地区激活使用。购买后可直接领取，或在交换截止前提交期望交换的目标游戏参与匹配；双向意向匹配成功后系统自动发放激活码，不可撤销、不可再次交换。截止时间仍未匹配时，自动发放原奖品。虚拟商品除质量问题外不支持退款。',
  '每个福袋包含 1 个随机游戏 CDKey，具体激活平台与地区以奖品商品说明为准。购买后可直接领取，或在交换截止前提交期望交换的目标游戏参与匹配；双向意向匹配成功后系统自动发放激活码，不可撤销、不可再次交换。截止时间仍未匹配时，系统自动发放原奖品。虚拟商品除质量问题外不支持退款。',
  '每个福袋包含 1 个随机游戏 CDKey，具体激活平台与地区以奖品商品说明为准。购买后可直接领取，或在自中奖起规定的交换有效期内提交期望交换的目标游戏参与匹配；双向意向匹配成功后系统自动发放激活码，不可撤销、不可再次交换。超过交换有效期仍未匹配时，系统自动发放原奖品。虚拟商品除质量问题外不支持退款。'
 ];
 const DEFAULT_EXCHANGE_NOTICE='1、购买福袋后若暂不提取激活码，可在自中奖起规定有效期内发起交换匹配（选择持有奖品及期望交换的目标奖品）；一旦提取激活码则锁定不可再交换。\n2、每位用户最多可成功交换活动规定次数；匹配中临时占用 1 次额度，主动取消匹配或超时未匹配自动退还次数。\n3、系统按双向意向精确撮合：当另一位用户同时挂出相反意向时自动交换成功并直接发放激活码，不可撤销、不可再次交换。\n4、若超过交换有效期仍未匹配成功，系统将自动发放原奖品，届时无法再进行交换。';
 const LEGACY_EXCHANGE_NOTICES=[
  '1、购买福袋后若暂不领取激活码，可发起交换匹配（选择持有奖品及期望交换的目标奖品）；一旦领取激活码则锁定不可再交换。\n2、每位用户最多可成功交换活动规定次数；匹配中临时占用 1 次额度，主动取消匹配或超时未匹配自动退还次数。\n3、系统按双向意向精确撮合：当另一位用户同时挂出相反意向时自动交换成功并直接发放激活码，不可撤销、不可再次交换。\n4、若到达交换截止时间仍未匹配成功，系统按活动策略自动发放原奖品或交由运营处理。',
  '1、购买福袋后若暂不领取激活码，可发起交换匹配（选择持有奖品及期望交换的目标奖品）；一旦领取激活码则锁定不可再交换。\n2、每位用户最多可成功交换活动规定次数；匹配中临时占用 1 次额度，主动取消匹配或超时未匹配自动退还次数。\n3、系统按双向意向精确撮合：当另一位用户同时挂出相反意向时自动交换成功并直接发放激活码，不可撤销、不可再次交换。\n4、若到达交换截止时间仍未匹配成功，系统将自动发放原奖品，届时无法再进行交换。',
  '1、购买福袋后若暂不领取激活码，可在自中奖起规定有效期内发起交换匹配（选择持有奖品及期望交换的目标奖品）；一旦领取激活码则锁定不可再交换。\n2、每位用户最多可成功交换活动规定次数；匹配中临时占用 1 次额度，主动取消匹配或超时未匹配自动退还次数。\n3、系统按双向意向精确撮合：当另一位用户同时挂出相反意向时自动交换成功并直接发放激活码，不可撤销、不可再次交换。\n4、若超过交换有效期仍未匹配成功，系统将自动发放原奖品，届时无法再进行交换。'
 ];
 const samplePrizes=()=>[{id:'prize-1',order:1,productId:'1',probability:5,displayProbability:5},{id:'prize-2',order:2,productId:'3',probability:10,displayProbability:10},{id:'prize-3',order:3,productId:'4',probability:15,displayProbability:15},{id:'prize-4',order:4,productId:'5',probability:30,displayProbability:30},{id:'prize-5',order:5,productId:'6',probability:40,displayProbability:40}];
 const makeHeroSvg=(title,c1,c2,c3)=>`data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="52%" stop-color="${c2}"/><stop offset="100%" stop-color="${c3}"/></linearGradient><radialGradient id="r" cx="76%" cy="32%" r="48%"><stop offset="0%" stop-color="#f79009" stop-opacity="0.48"/><stop offset="100%" stop-color="#f79009" stop-opacity="0"/></radialGradient></defs><rect width="1200" height="400" fill="url(#g)"/><rect width="1200" height="400" fill="url(#r)"/><polygon points="760,400 940,70 1120,210 1200,120 1200,400" fill="#ffffff" fill-opacity="0.06"/><polygon points="620,400 790,150 960,400" fill="#000000" fill-opacity="0.22"/><text x="1140" y="340" text-anchor="end" fill="#ffffff" fill-opacity="0.14" font-size="76" font-weight="900" font-family="Microsoft YaHei,sans-serif">${title}</text></svg>`)}`;
 const DEFAULT_FORTUNE_COVER_NAME='fortune-bag-cover-16x9.svg';
 const DEFAULT_FORTUNE_COVER=`data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#221912"/><stop offset="55%" stop-color="#4d2614"/><stop offset="100%" stop-color="#17161c"/></linearGradient><radialGradient id="glow" cx="75%" cy="30%" r="52%"><stop offset="0%" stop-color="#fdb022" stop-opacity="0.45"/><stop offset="100%" stop-color="#fdb022" stop-opacity="0"/></radialGradient></defs><rect width="640" height="360" fill="url(#bg)"/><rect width="640" height="360" fill="url(#glow)"/><rect x="24" y="24" width="592" height="312" rx="12" fill="none" stroke="#fdb022" stroke-opacity="0.28" stroke-width="2"/><text x="48" y="150" fill="#fef0c7" font-size="42" font-weight="700" font-family="Microsoft YaHei,sans-serif">锦鲤焕游福袋</text><text x="48" y="198" fill="#fedf89" fill-opacity="0.88" font-size="20" font-family="Microsoft YaHei,sans-serif">福袋商品封面图 · 16:9 横图（订单列表）</text><text x="48" y="302" fill="#ffffff" fill-opacity="0.48" font-size="16" font-family="Microsoft YaHei,sans-serif">YOPLAY LUCKY BAG</text></svg>')}`;
 const DEFAULT_FORTUNE_PORTRAIT_COVER_NAME='fortune-bag-cover-3x4.svg';
 const DEFAULT_FORTUNE_PORTRAIT_COVER=`data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#221912"/><stop offset="55%" stop-color="#4d2614"/><stop offset="100%" stop-color="#17161c"/></linearGradient><radialGradient id="glow" cx="50%" cy="28%" r="55%"><stop offset="0%" stop-color="#fdb022" stop-opacity="0.45"/><stop offset="100%" stop-color="#fdb022" stop-opacity="0"/></radialGradient></defs><rect width="360" height="480" fill="url(#bg)"/><rect width="360" height="480" fill="url(#glow)"/><rect x="20" y="20" width="320" height="440" rx="12" fill="none" stroke="#fdb022" stroke-opacity="0.28" stroke-width="2"/><text x="180" y="210" text-anchor="middle" fill="#fef0c7" font-size="34" font-weight="700" font-family="Microsoft YaHei,sans-serif">锦鲤焕游福袋</text><text x="180" y="254" text-anchor="middle" fill="#fedf89" fill-opacity="0.88" font-size="17" font-family="Microsoft YaHei,sans-serif">3:4 竖图（收银台）</text><text x="180" y="424" text-anchor="middle" fill="#ffffff" fill-opacity="0.48" font-size="14" font-family="Microsoft YaHei,sans-serif">YOPLAY LUCKY BAG</text></svg>')}`;
 const defaultBannerSlides=()=>[
  {id:'slide-demo-1',order:1,productId:'3',title:'黑神话：悟空',subtitle:'国产动作史诗 · 限时特惠',image:makeHeroSvg('BLACK MYTH','#1c1410','#4b2514','#14161e'),imageName:'wukong-hero-banner.svg',cardAction:'quick-buy'},
  {id:'slide-demo-2',order:2,productId:'1',title:'战争雷霆-T29礼包',subtitle:'重装载具礼包 · 立即开战',image:makeHeroSvg('WAR THUNDER','#101a24','#274354','#13161b'),imageName:'warthunder-hero-banner.svg',cardAction:'quick-buy'},
  {id:'slide-demo-3',order:3,productId:'6',title:'城市：天际线',subtitle:'限时史低 · 建造你的梦想都市',image:makeHeroSvg('CITIES SKYLINES','#151d2e','#2f3f63','#13151d'),imageName:'skylines-hero-banner.svg',cardAction:'detail'}
 ];
 const defaultV130ShowcasePage=()=>({
  id:'act-demo-v130-showcase',
  name:'YOPLAY 冬季特惠精选（V1.3.0 演示）',
  slug:'winter-sale-v130',
  templateId:'tpl-hero-grid',
  status:'启用',
  bannerMode:'multiGame',
  heroImage:'',
  heroImageName:'',
  bannerSlides:defaultBannerSlides(),
  backgroundColor:'#1C1C1C',
  sections:[
   {id:'v130-sec-rank-1',type:'ranking',order:1,rankingLayout:'single',cardAction:'quick-buy',boards:[{id:'rank-board-1',title:'本周热销 TOP 榜',productIds:['3','4','1','6','5']}]},
   {id:'v130-sec-rank-3',type:'ranking',order:2,rankingLayout:'triple',cardAction:'detail',boards:[
    {id:'rank-board-t1',title:'人气热销榜',productIds:['3','1','5','8']},
    {id:'rank-board-t2',title:'高分必玩榜',productIds:['4','6','2','9']},
    {id:'rank-board-t3',title:'超值特惠榜',productIds:['11','9','5','8']}
   ]},
   {id:'v130-sec-grid',type:'products',order:3,title:'更多特惠好物',layout:'grid',cardAction:'detail',productIds:['1','2','3','6']}
  ],
  createdAt:'2026-12-21 10:00:00',
  updatedAt:'2026-12-21 10:00:00',
  publishedAt:'2026-12-21 10:00:00',
  refs:{}
 });
 const defaultTemplates=()=>[
  {id:'tpl-hero-grid',name:'商品专题模板',description:'支持顶部静态主视觉或可切换多游戏大图 Banner，下方可自由组合商品分区、单商品卡片与商品排行榜（一行 1 个 / 一行 2 个 / 一行 3 个）。',layout:'hero-grid',sections:[{id:'sec-hot',title:'热门精选',layout:'grid',productIds:['1','3','4','5']},{id:'sec-more',title:'更多好物',layout:'grid',productIds:['6','8','11']}],status:'启用',builtIn:true,updatedAt:'2026-12-22 10:00:00'},
  {id:'tpl-fortune-bag',name:'福袋活动模板',description:'用于承接福袋抽选与奖品交换活动，展示关联活动的奖品概率、购买入口、交换入口和活动规则；顶部主视觉 Banner 可选填。',layout:'fortune-bag',sections:[],status:'启用',builtIn:true,updatedAt:'2026-12-22 10:00:00'},
  {id:'tpl-task-lottery',name:'任务抽奖模板',description:'关联独立的「任务活动」与「抽奖活动」（抽奖活动选填）：上方固定网格自动展示任务参与商品，下方按需展示九宫格抽奖与规则；顶部主视觉 Banner 可选填。',layout:'task-lottery',sections:[],status:'启用',builtIn:true,updatedAt:'2026-12-22 11:30:00'}
 ];
 const defaultTaskLotteryPage=()=>({
  id:'act-demo-task-lottery',
  name:'冬日购游赢大奖（任务抽奖演示）',
  slug:'winter-task-lottery',
  templateId:'tpl-task-lottery',
  status:'启用',
  bannerMode:'static',
  heroImage:'',
  heroImageName:'',
  backgroundColor:'#1C1C1C',
  taskActivityId:'task-activity-demo-1',
  lotteryActivityId:'lottery-activity-demo-1',
  taskCardAction:'quick-buy',
  rulesText:'1. 购买专题页「任务活动商品」区内任意指定商品，单笔订单支付成功后系统自动发放对应任务奖励。\n2. 每次抽奖消耗 1 次抽奖机会；抽中商城商品自动生成履约订单，抽中加速器时长自动到账，抽中优惠券自动发放至「我的优惠券」。\n3. 限量奖品抽完后不再中出，其概率自动归入不限量兜底项；任务停用后不再发放新奖励，不影响已获次数继续抽奖。\n4. 虚拟数字商品除质量问题外不支持退款，业务口径不支持已参与抽奖订单退款。',
  sections:[],
  createdAt:'2026-12-22 11:30:00',
  updatedAt:'2026-12-22 11:30:00',
  publishedAt:'2026-12-22 11:30:00',
  refs:{}
 });
 function makeActivity(id='fortune-activity-demo-1',overrides={}){
  const exchange={enabled:true,maxExchanges:2,validDays:7,unmatchedPolicy:'AUTO_GRANT_ORIGINAL',confirmation:'AUTO_MATCH',noticeText:DEFAULT_EXCHANGE_NOTICE,...(overrides.exchange||{})};
  if(!exchange.confirmation||exchange.confirmation==='BOTH')exchange.confirmation='AUTO_MATCH';
  exchange.validDays=Number.isInteger(Number(exchange.validDays))&&Number(exchange.validDays)>=1?Number(exchange.validDays):7;
  delete exchange.deadlineMode;delete exchange.deadline;
  exchange.unmatchedPolicy='AUTO_GRANT_ORIGINAL';
  if(!exchange.noticeText||LEGACY_EXCHANGE_NOTICES.includes(exchange.noticeText))exchange.noticeText=DEFAULT_EXCHANGE_NOTICE;
  const purchaseLimitType=overrides.purchaseLimitType==='UNLIMITED'?'UNLIMITED':'LIMITED';
  const purchaseLimit=purchaseLimitType==='UNLIMITED'?null:Number(overrides.purchaseLimit||3);
  const countdownCycleDays=Number.isInteger(Number(overrides.countdownCycleDays))&&Number(overrides.countdownCycleDays)>=1?Number(overrides.countdownCycleDays):7;
  const row={id,name:'锦鲤焕游福袋（演示）',coverPortraitImage:DEFAULT_FORTUNE_PORTRAIT_COVER,coverPortraitImageName:DEFAULT_FORTUNE_PORTRAIT_COVER_NAME,coverImage:DEFAULT_FORTUNE_COVER,coverImageName:DEFAULT_FORTUNE_COVER_NAME,status:'启用',drawPrice:45,countdownCycleDays,purchaseLimitType,purchaseLimit,nonRepeatWithinLimit:overrides.nonRepeatWithinLimit!==undefined?Boolean(overrides.nonRepeatWithinLimit):true,prizes:samplePrizes(),rulesText:DEFAULT_RULES_TEXT,createdAt:now(),updatedAt:now(),refs:{},...overrides,countdownCycleDays,purchaseLimitType,purchaseLimit,exchange,rulesText:overrides.rulesText||DEFAULT_RULES_TEXT,id};
  row.coverPortraitImage=overrides.coverPortraitImage!==undefined?overrides.coverPortraitImage:(row.coverPortraitImage||DEFAULT_FORTUNE_PORTRAIT_COVER);
  row.coverPortraitImageName=overrides.coverPortraitImageName!==undefined?overrides.coverPortraitImageName:(row.coverPortraitImageName||(row.coverPortraitImage?DEFAULT_FORTUNE_PORTRAIT_COVER_NAME:''));
  row.coverImage=overrides.coverImage!==undefined?overrides.coverImage:(row.coverImage||DEFAULT_FORTUNE_COVER);
  row.coverImageName=overrides.coverImageName!==undefined?overrides.coverImageName:(row.coverImageName||(row.coverImage?DEFAULT_FORTUNE_COVER_NAME:''));
  delete row.startAt;delete row.endAt;delete row.activationRegion;
  return row;
 }
 function ensureMenu(db,parent,key,page){let row=db.permissions.find(item=>item['路径']===page.path);if(!row){row={uid:'perm-'+key,'权限名称':page.name,'菜单类型':'子菜单','父级菜单':'营销管理','组件':key,'路径':page.path,'状态':'启用','创建时间':now(),refs:{'父级菜单':parent.uid}};db.permissions.push(row);}else{row['权限名称']=page.name;row['组件']=key;row['状态']='启用';row.refs||={};row.refs['父级菜单']=parent.uid;}return row.uid;}
 function seed(db){
  db.activityTemplates||=defaultTemplates();
  db.activityTemplates=db.activityTemplates.filter(row=>row.id!=='tpl-anchor');
  for(const template of defaultTemplates()){const existing=db.activityTemplates.find(row=>row.id===template.id);if(!existing)db.activityTemplates.push(copy(template));else{existing.name=template.name;existing.description=template.description;existing.layout=template.layout;}}
  db.activityPages||=[{id:'act-demo-1111',name:'好游戏不落单 · 双十一精选',slug:'double-eleven-demo',templateId:'tpl-hero-grid',status:'启用',bannerMode:'static',heroImage:'',sections:[{id:'demo-sec-1',title:'热门榜单',layout:'grid',productIds:['1','3','5','6']},{id:'demo-sec-2',title:'限时特惠',layout:'grid',productIds:['2','4','8','10']}],createdAt:'2026-11-01 10:00:00',updatedAt:'2026-11-10 16:30:00',publishedAt:'2026-11-10 16:30:00'}];
  for(const page of db.activityPages){if(page.templateId==='tpl-anchor')page.templateId='tpl-hero-grid';}
  if(!db.activityPages.some(page=>page.id==='act-demo-v130-showcase'))db.activityPages.unshift(defaultV130ShowcasePage());
  if(!db.activityPages.some(page=>page.id==='act-demo-task-lottery'))db.activityPages.splice(1,0,defaultTaskLotteryPage());
  db.fortuneActivities||=[];db.exchangeRecords||=[];db.fortunePrizeRecords||=[];db.fortuneMatchRecords||=[];
  const oldTpl=db.activityTemplates.find(row=>row.id==='tpl-fortune-bag');
  const legacyPages=db.activityPages.filter(row=>row.templateId==='tpl-fortune-bag'&&!row.fortuneActivityId),hasPageConfig=page=>['drawPrice','purchaseLimit','activityEndAt','rulesText','exchangeLimit','sections'].some(key=>page[key]!==undefined);
  if(!db.fortuneActivities.length&&!legacyPages.some(hasPageConfig)){const source=oldTpl||{},oldPage=legacyPages[0]||{},prizes=source.sections?.filter(x=>x.type==='fortunePrize').map(x=>({id:x.id,productId:x.productIds?.[0]||'',probability:Number(x.probability||0)}))||samplePrizes();db.fortuneActivities.push(makeActivity('fortune-activity-demo-1',{name:'锦鲤焕游福袋（演示）',drawPrice:Number(oldPage.drawPrice??source.drawPrice??45),purchaseLimit:Number(oldPage.purchaseLimit??source.purchaseLimit??3),endAt:oldPage.activityEndAt||source.activityEndAt||'2026-12-22T23:59',prizes:prizes.length?prizes:samplePrizes(),rulesText:oldPage.rulesText||source.rulesText||undefined}));}
  for(const page of db.activityPages){if(page.templateId==='tpl-fortune-bag'&&!page.fortuneActivityId){const oldFields=['drawPrice','purchaseLimit','activityEndAt','rulesText','exchangeLimit','sections'];if(oldFields.some(key=>page[key]!==undefined)){const pagePrizes=page.sections?.filter(x=>x.type==='fortunePrize').map(x=>({id:x.id,productId:x.productIds?.[0]||'',probability:Number(x.probability||0)})).filter(x=>x.productId)||[],row=makeActivity('fortune-activity-migrated-'+page.id,{name:(page.name||'福袋专题')+' · 福袋活动',drawPrice:Number(page.drawPrice||45),purchaseLimit:Number(page.purchaseLimit||3),endAt:page.activityEndAt||'2026-12-22T23:59',prizes:pagePrizes.length?pagePrizes:samplePrizes(),rulesText:page.rulesText||undefined,exchange:{enabled:true,maxExchanges:Number(page.exchangeLimit??2),deadlineMode:'ACTIVITY_END',deadline:'',unmatchedPolicy:'AUTO_GRANT_ORIGINAL',confirmation:'AUTO_MATCH',noticeText:DEFAULT_EXCHANGE_NOTICE}});db.fortuneActivities.push(row);page.fortuneActivityId=row.id;}else page.fortuneActivityId=db.fortuneActivities[0].id;for(const key of oldFields)delete page[key];}page.refs||={};if(['草稿','已发布','已下线'].includes(page.status))page.status=page.status==='已发布'?'启用':'停用';if(page.templateId==='tpl-fortune-bag'||page.templateId==='tpl-task-lottery'){page.bannerMode='static';page.bannerSlides||=[];if(page.templateId==='tpl-task-lottery')page.taskCardAction=page.taskCardAction==='detail'?'detail':'quick-buy';}else{page.bannerMode=page.bannerMode==='multiGame'?'multiGame':'static';page.bannerSlides=Array.isArray(page.bannerSlides)?page.bannerSlides.map((slide,idx)=>({id:slide.id||'slide-'+(idx+1),order:Number.isInteger(Number(slide.order))&&Number(slide.order)>=1?Number(slide.order):idx+1,productId:slide.productId||'',title:slide.title||'',subtitle:slide.subtitle||'',image:slide.image||'',imageName:slide.imageName||'',cardAction:slide.cardAction==='detail'?'detail':'quick-buy'})):[];if(Array.isArray(page.sections))page.sections=page.sections.map((section,idx)=>{if(section.type==='ranking'){const rankingLayout=['single','double','triple'].includes(section.rankingLayout)?section.rankingLayout:'single',need=rankingLayout==='triple'?3:(rankingLayout==='double'?2:1),rawBoards=Array.isArray(section.boards)?section.boards:[];const boards=Array.from({length:need},(_,bi)=>({id:rawBoards[bi]?.id||`board-${idx+1}-${bi+1}`,title:rawBoards[bi]?.title||`排行榜 ${bi+1}`,productIds:Array.isArray(rawBoards[bi]?.productIds)?rawBoards[bi].productIds.slice(0,10):[]}));return {...section,type:'ranking',order:Number(section.order||idx+1),rankingLayout,cardAction:section.cardAction==='quick-buy'?'quick-buy':'detail',boards};}return section;});}delete page.startAt;delete page.endAt;delete page.heroTitle;delete page.heroSubtitle;delete page.buttonText;delete page.buttonStyle;delete page.buttonImage;delete page.buttonImageName;delete page.floatingImage;delete page.floatingImageName;delete page.floatingText;delete page.background;}
  for(const act of db.fortuneActivities){
   if(!act.coverPortraitImage){act.coverPortraitImage=DEFAULT_FORTUNE_PORTRAIT_COVER;act.coverPortraitImageName=DEFAULT_FORTUNE_PORTRAIT_COVER_NAME;}
   act.coverPortraitImageName||=act.coverPortraitImage?DEFAULT_FORTUNE_PORTRAIT_COVER_NAME:'';
   if(!act.coverImage){act.coverImage=DEFAULT_FORTUNE_COVER;act.coverImageName=DEFAULT_FORTUNE_COVER_NAME;}
   act.coverImageName||=act.coverImage?DEFAULT_FORTUNE_COVER_NAME:'';
   act.exchange={enabled:true,maxExchanges:2,validDays:7,unmatchedPolicy:'AUTO_GRANT_ORIGINAL',confirmation:'AUTO_MATCH',noticeText:DEFAULT_EXCHANGE_NOTICE,...(act.exchange||{})};
   if(!act.exchange.confirmation||act.exchange.confirmation==='BOTH')act.exchange.confirmation='AUTO_MATCH';
   act.exchange.validDays=Number.isInteger(Number(act.exchange.validDays))&&Number(act.exchange.validDays)>=1?Number(act.exchange.validDays):7;
   delete act.exchange.deadlineMode;delete act.exchange.deadline;
   act.exchange.unmatchedPolicy='AUTO_GRANT_ORIGINAL';
   if(!act.exchange.noticeText||LEGACY_EXCHANGE_NOTICES.includes(act.exchange.noticeText))act.exchange.noticeText=DEFAULT_EXCHANGE_NOTICE;
   if(LEGACY_RULES_TEXTS.includes(act.rulesText))act.rulesText=DEFAULT_RULES_TEXT;
   if(!Number.isInteger(Number(act.countdownCycleDays))||Number(act.countdownCycleDays)<1){
    const diffDays=act.startAt&&act.endAt?Math.max(1,Math.round((new Date(act.endAt)-new Date(act.startAt))/86400000)):7;
    act.countdownCycleDays=Number.isFinite(diffDays)&&diffDays>=1?diffDays:7;
   }
   act.purchaseLimitType=act.purchaseLimitType==='UNLIMITED'?'UNLIMITED':'LIMITED';
   act.purchaseLimit=act.purchaseLimitType==='UNLIMITED'?null:(Number.isInteger(Number(act.purchaseLimit))&&Number(act.purchaseLimit)>=1?Number(act.purchaseLimit):3);
   delete act.startAt;delete act.endAt;delete act.activationRegion;
   act.prizes=(act.prizes||[]).map((p,i)=>({...p,order:Number.isInteger(Number(p.order))&&Number(p.order)>=1?Number(p.order):i+1,displayProbability:p.displayProbability!==undefined&&p.displayProbability!==''?Number(p.displayProbability):Number(p.probability||0)}));
  }
  if(oldTpl){oldTpl.name='福袋活动模板';oldTpl.description='用于承接福袋抽选与奖品交换活动，展示关联活动的奖品概率、购买入口、交换入口和活动规则；顶部主视觉 Banner 可选填。';oldTpl.layout='fortune-bag';oldTpl.sections=[];for(const key of ['drawPrice','purchaseLimit','exchangeLimit','activityEndAt','rulesText'])delete oldTpl[key];}
  const a=db.fortuneActivities[0],products=db.products||[],p=id=>products.find(x=>x.uid===id)?.['商品名称']||'演示奖品';
  if(a){
   const phoneByUid={U100028:'13800010028',U100041:'13800010041',U100033:'13800010033',U100052:'13800010052',U100019:'13800010019',U100026:'13800010026',U100044:'13800010044'};
   if(!db.fortunePrizeRecords.length){db.fortunePrizeRecords.push(
    {id:'FP-DEMO-001',activityId:a.id,activityName:a.name,userUid:'U100028',userPhone:'13800010028',userName:'星河玩家',purchaseOrderId:'FO-20261211-0001',prizeId:'1',prizeName:p('1'),drawAt:'2026-12-11 10:05:00',status:'已交换',matchRecordId:'FM-DEMO-001',exchangeRecordId:'EX-DEMO-001'},
    {id:'FP-DEMO-002',activityId:a.id,activityName:a.name,userUid:'U100041',userPhone:'13800010041',userName:'月下旅人',purchaseOrderId:'FO-20261211-0002',prizeId:'3',prizeName:p('3'),drawAt:'2026-12-11 10:08:00',status:'已交换',matchRecordId:'FM-DEMO-002',exchangeRecordId:'EX-DEMO-001'},
    {id:'FP-DEMO-003',activityId:a.id,activityName:a.name,userUid:'U100033',userPhone:'13800010033',userName:'机库管理员',purchaseOrderId:'FO-20261211-0003',prizeId:'4',prizeName:p('4'),drawAt:'2026-12-11 10:35:00',status:'匹配中',matchRecordId:'FM-DEMO-004',exchangeRecordId:''},
    {id:'FP-DEMO-004',activityId:a.id,activityName:a.name,userUid:'U100052',userPhone:'13800010052',userName:'白夜',purchaseOrderId:'FO-20261211-0004',prizeId:'5',prizeName:p('5'),drawAt:'2026-12-11 10:59:00',status:'匹配中',matchRecordId:'FM-DEMO-005',exchangeRecordId:''},
    {id:'FP-DEMO-005',activityId:a.id,activityName:a.name,userUid:'U100019',userPhone:'13800010019',userName:'秋日信笺',purchaseOrderId:'FO-20261210-0016',prizeId:'6',prizeName:p('6'),drawAt:'2026-12-10 18:35:00',status:'已发放（超时原奖）',matchRecordId:'FM-DEMO-006',exchangeRecordId:''},
    {id:'FP-DEMO-006',activityId:a.id,activityName:a.name,userUid:'U100026',userPhone:'13800010026',userName:'橘子汽水',purchaseOrderId:'FO-20261211-0005',prizeId:'5',prizeName:p('5'),drawAt:'2026-12-11 11:16:00',status:'待提取（可交换）',matchRecordId:'',exchangeRecordId:''},
    {id:'FP-DEMO-007',activityId:a.id,activityName:a.name,userUid:'U100044',userPhone:'13800010044',userName:'海盐芝士',purchaseOrderId:'FO-20261211-0006',prizeId:'3',prizeName:p('3'),drawAt:'2026-12-11 11:21:00',status:'已提取（不可交换）',matchRecordId:'',exchangeRecordId:''}
   );}
   for(const pr of db.fortunePrizeRecords){
    pr.userPhone||=phoneByUid[pr.userUid]||'';
    if(pr.status==='交换待确认')pr.status='匹配中';
    if(pr.status==='待领取（可交换）')pr.status='待提取（可交换）';
    if(pr.status==='已领取（不可交换）')pr.status='已提取（不可交换）';
    if(pr.id==='FP-DEMO-001'){pr.matchRecordId||='FM-DEMO-001';pr.exchangeRecordId='EX-DEMO-001';}
    if(pr.id==='FP-DEMO-002'){pr.matchRecordId||='FM-DEMO-002';pr.exchangeRecordId='EX-DEMO-001';}
    if(pr.id==='FP-DEMO-003'){pr.status='匹配中';pr.matchRecordId='FM-DEMO-004';pr.exchangeRecordId='';}
    if(pr.id==='FP-DEMO-004'){pr.status='匹配中';pr.matchRecordId='FM-DEMO-005';pr.exchangeRecordId='';}
    if(pr.id==='FP-DEMO-005'){pr.matchRecordId='FM-DEMO-006';pr.exchangeRecordId='';}
    pr.matchRecordId||='';
   }
   const orderByPrizeId={'FP-DEMO-001':'FO-20261211-0001','FP-DEMO-002':'FO-20261211-0002','FP-DEMO-003':'FO-20261211-0003','FP-DEMO-004':'FO-20261211-0004','FP-DEMO-005':'FO-20261210-0016','FP-DEMO-006':'FO-20261211-0005','FP-DEMO-007':'FO-20261211-0006'};
   if(!db.fortuneMatchRecords.length){db.fortuneMatchRecords.push(
    {id:'FM-DEMO-001',activityId:a.id,activityName:a.name,userUid:'U100028',userPhone:'13800010028',userName:'星河玩家',orderId:'FO-20261211-0001',prizeRecordId:'FP-DEMO-001',heldPrizeId:'1',heldPrizeName:p('1'),desiredPrizeId:'3',desiredPrizeName:p('3'),status:'已匹配',createdAt:'2026-12-11 10:12:00',endedAt:'2026-12-11 10:26:00',exchangeRecordId:'EX-DEMO-001'},
    {id:'FM-DEMO-002',activityId:a.id,activityName:a.name,userUid:'U100041',userPhone:'13800010041',userName:'月下旅人',orderId:'FO-20261211-0002',prizeRecordId:'FP-DEMO-002',heldPrizeId:'3',heldPrizeName:p('3'),desiredPrizeId:'1',desiredPrizeName:p('1'),status:'已匹配',createdAt:'2026-12-11 10:26:00',endedAt:'2026-12-11 10:26:00',exchangeRecordId:'EX-DEMO-001'},
    {id:'FM-DEMO-003',activityId:a.id,activityName:a.name,userUid:'U100033',userPhone:'13800010033',userName:'机库管理员',orderId:'FO-20261211-0003',prizeRecordId:'FP-DEMO-003',heldPrizeId:'4',heldPrizeName:p('4'),desiredPrizeId:'1',desiredPrizeName:p('1'),status:'已取消',createdAt:'2026-12-11 10:40:00',endedAt:'2026-12-11 10:52:00',exchangeRecordId:''},
    {id:'FM-DEMO-004',activityId:a.id,activityName:a.name,userUid:'U100033',userPhone:'13800010033',userName:'机库管理员',orderId:'FO-20261211-0003',prizeRecordId:'FP-DEMO-003',heldPrizeId:'4',heldPrizeName:p('4'),desiredPrizeId:'5',desiredPrizeName:p('5'),status:'匹配中',createdAt:'2026-12-11 11:03:00',endedAt:'',exchangeRecordId:''},
    {id:'FM-DEMO-005',activityId:a.id,activityName:a.name,userUid:'U100052',userPhone:'13800010052',userName:'白夜',orderId:'FO-20261211-0004',prizeRecordId:'FP-DEMO-004',heldPrizeId:'5',heldPrizeName:p('5'),desiredPrizeId:'3',desiredPrizeName:p('3'),status:'匹配中',createdAt:'2026-12-11 11:10:00',endedAt:'',exchangeRecordId:''},
    {id:'FM-DEMO-006',activityId:a.id,activityName:a.name,userUid:'U100019',userPhone:'13800010019',userName:'秋日信笺',orderId:'FO-20261210-0016',prizeRecordId:'FP-DEMO-005',heldPrizeId:'6',heldPrizeName:p('6'),desiredPrizeId:'1',desiredPrizeName:p('1'),status:'已超时',createdAt:'2026-12-10 18:40:00',endedAt:'2026-12-10 20:40:00',exchangeRecordId:''}
   );}
   for(const mr of db.fortuneMatchRecords){mr.userPhone||=phoneByUid[mr.userUid]||'';mr.orderId||=orderByPrizeId[mr.prizeRecordId]||db.fortunePrizeRecords.find(x=>x.id===mr.prizeRecordId)?.purchaseOrderId||'';}
   db.exchangeRecords=db.exchangeRecords.filter(ex=>!['EX-DEMO-002','EX-DEMO-003'].includes(ex.id));
   if(!db.exchangeRecords.length){db.exchangeRecords.push(
    {id:'EX-DEMO-001',activityId:a.id,activityName:a.name,requesterUid:'U100028',requesterPhone:'13800010028',requesterName:'星河玩家',requesterPrizeId:'1',requesterPrizeName:p('1'),requesterOrderId:'FO-20261211-0001',requesterPrizeRecordId:'FP-DEMO-001',requesterMatchId:'FM-DEMO-001',targetUid:'U100041',targetPhone:'13800010041',targetName:'月下旅人',targetPrizeId:'3',targetPrizeName:p('3'),targetOrderId:'FO-20261211-0002',targetPrizeRecordId:'FP-DEMO-002',targetMatchId:'FM-DEMO-002',status:'交换成功',createdAt:'2026-12-11 10:26:00',matchedAt:'2026-12-11 10:26:00'}
   );}
   for(const exchange of db.exchangeRecords){
    exchange.requesterPhone||=phoneByUid[exchange.requesterUid]||'';
    exchange.targetPhone||=phoneByUid[exchange.targetUid]||'';
    if(exchange.id==='EX-DEMO-001'){
     exchange.requesterPrizeRecordId||='FP-DEMO-001';exchange.targetPrizeRecordId||='FP-DEMO-002';
     exchange.requesterOrderId||='FO-20261211-0001';exchange.targetOrderId||='FO-20261211-0002';
     exchange.requesterMatchId||='FM-DEMO-001';exchange.targetMatchId||='FM-DEMO-002';
     exchange.matchedAt||=exchange.confirmedAt||'2026-12-11 10:26:00';
    }
    exchange.requesterOrderId||=orderByPrizeId[exchange.requesterPrizeRecordId]||db.fortunePrizeRecords.find(x=>x.id===exchange.requesterPrizeRecordId)?.purchaseOrderId||'';
    exchange.targetOrderId||=orderByPrizeId[exchange.targetPrizeRecordId]||db.fortunePrizeRecords.find(x=>x.id===exchange.targetPrizeRecordId)?.purchaseOrderId||'';
    exchange.matchedAt||=exchange.confirmedAt||exchange.createdAt||'';
   }
   db.orders||=[];
   const fortuneOrders=[
    {uid:'order-fortune-001','订单编号':'FO-20261211-0001','第三方商户订单号':'MERCHANT-FO-001','订单支付渠道':'微信扫码','第三方单号':'THIRD-FO-001','买家手机号':'13800010028','订单类型':'福袋订单','所属卖家':'商店自营','供应商':'商店自营','商品名称':p('3'),'游戏名称':'黑神话：悟空','支付方式':'微信扫码','订单金额（元）':45,'手续费(元)':0.27,'商品进价(元)':180,'实付金额(元)':45,'订单来源':'独立站','渠道名称':'独立站','当日注册付费':'否','ip':'192.0.2.28','地域':'广东','订单状态':'履约完成','支付状态':'已支付','是否提取':'是','下单时间':'2026-12-11 10:05:00',fortuneMeta:{activityId:a.id,activityName:a.name,prizeRecordId:'FP-DEMO-001',originalPrizeName:p('1'),finalPrizeName:p('3'),exchangeRecordId:'EX-DEMO-001'}},
    {uid:'order-fortune-003','订单编号':'FO-20261211-0003','第三方商户订单号':'MERCHANT-FO-003','订单支付渠道':'支付宝扫码','第三方单号':'THIRD-FO-003','买家手机号':'13800010033','订单类型':'福袋订单','所属卖家':'商店自营','供应商':'商店自营','商品名称':p('4'),'游戏名称':'黑神话：悟空','支付方式':'支付宝扫码','订单金额（元）':45,'手续费(元)':0.27,'商品进价(元)':210,'实付金额(元)':45,'订单来源':'独立站','渠道名称':'独立站','当日注册付费':'是','ip':'192.0.2.33','地域':'上海','订单状态':'履约完成','支付状态':'已支付','是否提取':'否','下单时间':'2026-12-11 10:35:00',fortuneMeta:{activityId:a.id,activityName:a.name,prizeRecordId:'FP-DEMO-003',originalPrizeName:p('4'),finalPrizeName:p('4'),exchangeRecordId:''}},
    {uid:'order-fortune-005','订单编号':'FO-20261211-0005','第三方商户订单号':'MERCHANT-FO-005','订单支付渠道':'微信扫码','第三方单号':'THIRD-FO-005','买家手机号':'13800010026','订单类型':'福袋订单','所属卖家':'商店自营','供应商':'商店自营','商品名称':p('5'),'游戏名称':'绝地求生','支付方式':'微信扫码','订单金额（元）':45,'手续费(元)':0.27,'商品进价(元)':26,'实付金额(元)':45,'订单来源':'独立站','渠道名称':'独立站','当日注册付费':'否','ip':'192.0.2.26','地域':'浙江','订单状态':'履约完成','支付状态':'已支付','是否提取':'否','下单时间':'2026-12-11 11:16:00',fortuneMeta:{activityId:a.id,activityName:a.name,prizeRecordId:'FP-DEMO-006',originalPrizeName:p('5'),finalPrizeName:p('5'),exchangeRecordId:''}}
   ];
   for(const fo of fortuneOrders.reverse()){if(!db.orders.some(o=>o['订单编号']===fo['订单编号']))db.orders.unshift(fo);}
  }
  for(const row of [...db.activityTemplates,...db.fortuneActivities,...db.exchangeRecords,...db.fortunePrizeRecords,...db.fortuneMatchRecords,...db.activityPages])row.refs||={};
 }
 function ensureMenus(db){let parent=db.permissions.find(row=>row['菜单类型']==='一级菜单'&&row['权限名称']==='营销管理');if(!parent){parent={uid:'perm-marketing-activity-parent','权限名称':'营销管理','菜单类型':'一级菜单','组件':'Layout','路径':'/marketing','状态':'启用','创建时间':now(),refs:{}};db.permissions.push(parent);}parent['路径']='/marketing';const obsolete=db.permissions.filter(item=>['/marketing/activityTemplates','/marketing/exchangeRecords'].includes(item['路径']));if(obsolete.length){const ids=new Set(obsolete.map(item=>item.uid));db.permissions=db.permissions.filter(item=>!ids.has(item.uid));for(const role of db.roles)db.rolePermissions[role.uid]=(db.rolePermissions[role.uid]||[]).filter(uid=>!ids.has(uid));}const menuIds=Object.entries(ACTIVITY_PAGE_KEYS).map(([key,page])=>ensureMenu(db,parent,key,page));for(const role of db.roles.filter(row=>['管理员','平台运营'].includes(row['角色名称']))){db.rolePermissions[role.uid]=[...new Set([...(db.rolePermissions[role.uid]||[]),parent.uid,...menuIds])];}}
 function upgrade(db){seed(db);ensureMenus(db);}
 const productName=(db,id)=>db.products.find(row=>row.uid===id)?.['商品名称']||'商品已删除';
 return {seed,upgrade,ensureMenus,productName,defaultTemplates,defaultBannerSlides,makeActivity,samplePrizes,now,copy,DEFAULT_EXCHANGE_NOTICE,DEFAULT_FORTUNE_COVER,DEFAULT_FORTUNE_COVER_NAME,DEFAULT_FORTUNE_PORTRAIT_COVER,DEFAULT_FORTUNE_PORTRAIT_COVER_NAME};
})();
const _makeSeedWithActivityPages=makeSeed;
makeSeed=function(){const db=_makeSeedWithActivityPages();ActivityPages.seed(db);ActivityPages.ensureMenus(db);return db;};
