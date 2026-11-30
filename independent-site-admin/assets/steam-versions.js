/* 版本按平台关联；本期仅启用 Steam 适配器。接口样本与商城数据分离。 */
const PlatformVersions = (() => {
  const baseRefresh=Model.refresh,baseValidate=Model.validate,baseFromForm=Model.fromForm,basePrepare=Model.prepare;
  const adapters={
    steam:{name:'Steam',enabled:true,region:'CN',gameId:g=>String(g?.steamId||'').trim(),
      candidates:g=>{const appid=String(g?.steamId||'').trim(),items=[...(STEAM_VERSION_SAMPLES.find(x=>x.appid===appid)?.items||[])];if(appid==='750920')items.push({type:'package',id:'1484926',name:'Shadow of the Tomb Raider: Definitive Edition',appids:[750920],content:[{id:750920,name:'Shadow of the Tomb Raider: Definitive Edition',type:0}],mustPurchaseTogether:false,recurring:false});const prices={'package/367653':'¥89.40','bundle/32470':'¥164.50','package/847489':'¥268.00','package/1053452':'¥328.00','package/1484926':'¥196.00'};return items.map(item=>({...item,currentPrice:prices[item.type+'/'+item.id]||''}));},
      url:b=>`https://store.steampowered.com/${b.targetType==='package'?'sub':'bundle'}/${b.targetId}/`,
      error:(g,item)=>!/^[1-9]\d*$/.test(String(g?.steamId||'').trim())?'请先配置游戏的 Steam ID。':!item||!['package','bundle'].includes(item.type)?'请选择有效的 Steam 版本。':item.recurring?'订阅购买项不在本期范围。':!item.appids.includes(Number(g.steamId))?'该购买项未包含当前游戏本体。':'',
      toBinding:(g,item)=>({externalGameId:String(g.steamId).trim(),targetType:item.type,targetId:item.id,targetName:item.name,details:{appids:Model.copy(item.appids),content:Model.copy(item.content||[]),recurring:Boolean(item.recurring),mustPurchaseTogether:item.mustPurchaseTogether,currentPrice:item.currentPrice||'',historyLowPrice:item.historyLowPrice||''},source:'IStoreBrowseService/GetItems/v1'}),
      valid:b=>['package','bundle'].includes(b.targetType)&&/^[1-9]\d*$/.test(b.targetId)&&/^[1-9]\d*$/.test(b.externalGameId)&&Array.isArray(b.details?.appids)&&b.details.appids.includes(Number(b.externalGameId))},
    ps:{name:'PS',enabled:false},xbox:{name:'Xbox',enabled:false}
  };
  const aliases={steam:'steam',ps:'ps',playstation:'ps',xbox:'xbox'};
  SCHEMA.versions.columns=['版本名称','关联平台','平台版本','关联状态','平台当前售价','平台史低价','排序','状态'];
  SCHEMA.versions.actions=['编辑','启禁','删除'];
  SCHEMA.versions.desc='选择平台后，按游戏类别的平台 ID 加载购买项；列表展示平台当前售价与史低价，未关联或暂无价格时显示“—/待获取”。本期支持 Steam。';
  const key=item=>item.type+'/'+item.id;
  const game=(db,v)=>Model.get(db,'games',v.parentId);
  function code(db,p){
    if(!p)return '';
    return p.versionAdapter||aliases[String(p['平台名称']||'').toLowerCase()]||(db.versions||[]).flatMap(v=>v.platformBindings||[]).find(b=>b.platformId===p.uid)?.platformCode||'platform:'+p.uid;
  }
  const platform=(db,c)=>db.platforms.find(p=>code(db,p)===c);
  const bindings=v=>Array.isArray(v?.platformBindings)?v.platformBindings:[];
  const binding=(v,platformId)=>bindings(v).find(b=>b.platformId===platformId);
  function normalize(db){
    const demoIds={'战争雷霆':'236390','黑神话：悟空':'2358720','绝地求生':'578080','城市：天际线':'255710','古墓丽影：暗影':'750920'};
    for(const g of db.games||[]){
      if(String(g.steamId||'').startsWith('DEMO-STEAM-'))g.steamId=demoIds[g['游戏名称']]||'';
      if(g._phase1Demo&&!g.steamId){const cyberpunk=String(g.uid).endsWith('1');g['游戏名称']=cyberpunk?'赛博朋克 2077（Steam关联示例）':'黑神话：悟空（Steam关联示例）';g.steamId=cyberpunk?'1091500':'2358720';}
    }
    for(const v of db.versions||[]){
      const old=v.steamBinding;if(!old)continue;
      const p=platform(db,'steam');if(!p)continue;
      v.platformBindings||=[];
      if(!binding(v,p.uid))v.platformBindings.push({platformId:p.uid,platformCode:'steam',region:old.country||'CN',externalGameId:old.appid,targetType:old.type,targetId:old.id,targetName:old.name,details:{appids:old.appids,content:old.content,recurring:old.recurring,mustPurchaseTogether:old.mustPurchaseTogether},source:old.source,confirmedBy:old.confirmedBy,confirmedAt:old.confirmedAt,...(old.invalidatedAt?{invalidatedAt:old.invalidatedAt}:{})});
      delete v.steamBinding;
    }
    return db;
  }
  function status(db,v,b){
    if(!b)return '未关联';
    const a=adapters[b.platformCode];
    if(b.invalidatedAt||a?.gameId&&a.gameId(game(db,v))!==b.externalGameId)return '待重新关联';
    return '已关联';
  }
  function platformOptions(db){
    return db.platforms.filter(p=>!['全平台','通用'].includes(p['平台名称'])).map(p=>({id:p.uid,code:code(db,p),name:p['平台名称'],enabled:Boolean(adapters[code(db,p)]?.enabled)}));
  }
  function choices(db,v,platformId){
    const p=Model.get(db,'platforms',platformId),a=adapters[code(db,p)];
    if(!a?.enabled)return [];
    const g=game(db,v);return a.candidates(g).filter(x=>!a.error(g,x));
  }
  function bindingError(db,v,platformId,item){
    const p=Model.get(db,'platforms',platformId),a=adapters[code(db,p)];
    return !p?'请先选择平台。':!a?.enabled?'该平台版本关联暂未开放。':a.error(game(db,v),item);
  }
  function makeBinding(db,v,platformId,item){
    const message=bindingError(db,v,platformId,item);if(message)throw Error(message);
    const p=Model.get(db,'platforms',platformId),c=code(db,p),a=adapters[c];
    return {platformId,platformCode:c,region:a.region,...a.toBinding(game(db,v),item),confirmedBy:'演示运营',confirmedAt:new Date().toISOString()};
  }
  function replaceBinding(v,platformId,next){
    v.platformBindings=bindings(v).filter(b=>b.platformId!==platformId);
    if(next)v.platformBindings.push(next);
    return v;
  }
  function resolve(db,product){
    if(product['商品类型']==='组合商品')return {status:'不适用',text:'组合商品按组成商品分别核对平台版本。'};
    const pid=product.refs?.['生效平台'],p=Model.get(db,'platforms',pid);
    if(!p)return {status:'未选择平台',text:'请先选择商品生效平台。'};
    const v=Model.get(db,'versions',product.refs?.['版本']);
    if(!v||v.parentId!==product.refs?.['绑定游戏类别'])return {status:'未关联',text:'请先选择所属游戏及游戏版本。'};
    const b=binding(v,pid),a=adapters[code(db,p)];
    if(!a?.enabled)return {status:'暂未开放',text:`${p['平台名称']} 平台版本关联暂未开放。`};
    const state=status(db,v,b);
    if(state!=='已关联')return {status:state,text:state==='待重新关联'?'游戏的平台 ID 已变更，请重新关联。':`所选版本尚未关联 ${p['平台名称']} 版本。`};
    if(v['状态']!=='启用')return {status:'版本已停用',text:'版本已停用，关联保留供查阅。'};
    return {status:state,text:`${p['平台名称']} · ${b.targetName} · ${b.targetType} ${b.targetId}`,binding:b,url:a.url?.(b)};
  }
  Model.refresh=function(db){
    normalize(db);const result=baseRefresh(db);
    for(const v of db.versions||[]){
      const list=bindings(v);
      v['关联平台']=list.map(b=>Model.get(db,'platforms',b.platformId)?.['平台名称']||b.platformCode).join(' / ');
      v['平台版本']=list.map(b=>`${b.targetName}（${b.targetType} ${b.targetId}）`).join(' / ');
      v['关联状态']=list.length?list.map(b=>status(db,v,b)).filter((x,i,a)=>a.indexOf(x)===i).join(' / '):'未关联';
      v['平台当前售价']=list.map(b=>{const item=adapters[b.platformCode]?.candidates?.(game(db,v))?.find(x=>x.type===b.targetType&&x.id===b.targetId);return `${Model.get(db,'platforms',b.platformId)?.['平台名称']||b.platformCode} ${item?.currentPrice||'待获取'}`;}).join(' / ')||'—';
      v['平台史低价']=list.map(b=>`${Model.get(db,'platforms',b.platformId)?.['平台名称']||b.platformCode} ${b.details?.historyLowPrice||'待获取'}`).join(' / ')||'—';
      delete v['Steam版本'];delete v['Steam购买项'];delete v['Steam关联状态'];
    }
    return result;
  };
  Model.validate=function(db){
    const errors=baseValidate(db);
    for(const v of db.versions||[]){
      if(v.platformBindings!==undefined&&!Array.isArray(v.platformBindings)){errors.push('平台版本关联格式无效');continue;}
      const ids=new Set();
      for(const b of bindings(v)){
        if(!b||!b.platformId||!b.platformCode||!Model.get(db,'platforms',b.platformId)||code(db,Model.get(db,'platforms',b.platformId))!==b.platformCode||ids.has(b.platformId)||!b.targetType||!b.targetId||!b.targetName||!b.externalGameId||!b.region){errors.push('平台版本关联数据无效：'+v.uid);continue;}
        ids.add(b.platformId);
        if(adapters[b.platformCode]?.valid&&!adapters[b.platformCode].valid(b))errors.push('平台版本关联数据无效：'+v.uid);
      }
    }
    return errors;
  };
  Model.prepare=function(input){const db=normalize(basePrepare(input)),errors=Model.validate(db);if(errors.length)throw Error(errors.slice(0,5).join('；'));return Model.refresh(db);};
  Model.fromForm=function(db,k,draft){
    const old=Model.get(db,k,draft.uid);
    if(k==='games'&&old){
      for(const [platformCode,a] of Object.entries(adapters))if(a.gameId&&a.gameId(old)!==a.gameId(draft)){
        const time=new Date().toISOString();
        for(const v of db.versions.filter(v=>v.parentId===old.uid))for(const b of bindings(v))if(b.platformCode===platformCode)b.invalidatedAt=time;
        db.audit.unshift({time,action:'游戏平台ID变更',operator:'演示运营',gameId:old.uid,platformCode,before:a.gameId(old),after:a.gameId(draft)});
      }
    }
    if(k==='versions'){
      const before=bindings(old),after=bindings(draft);
      if(JSON.stringify(before)!==JSON.stringify(after))db.audit.unshift({time:new Date().toISOString(),action:'平台版本关联变更明细',operator:'演示运营',versionId:draft.uid,before:Model.copy(before),after:Model.copy(after)});
    }
    const saved=baseFromForm(db,k,draft);
    if(k==='products'){
      const before=old?.refs?.['角标标签']||'',after=saved.refs?.['角标标签']||'';
      if(before!==after){
        const version=Model.get(db,'versions',saved.refs?.['版本']||''),binding=version&&bindings(version).find(item=>!item.invalidatedAt),badgeId=after||before,badge=Model.get(db,'dictItems',badgeId);
        db.badgeChangeLogs||=[];
        db.badgeChangeLogs.unshift({uid:Model.uid('badge-log'),'变更时间':new Date().toISOString(),'商品ID':saved['商品ID']||saved.uid,'商品名称':saved['商品名称']||'','游戏版本':version?.['版本名称']||'—','角标':badge?.value||'—','变更动作':after?'新增':'移除','变更来源':'人工','变更原因':'后台手动维护','操作人/任务':draft['操作人']||'演示运营','变更前':before?(Model.get(db,'dictItems',before)?.value||'原角标'):'无角标','变更后':after?(badge?.value||'新角标'):'无角标','平台':binding?(Model.get(db,'platforms',binding.platformId)?.['平台名称']||binding.platformCode):'—','平台购买项类型':binding?.targetType||'—','平台购买项ID':binding?.targetId||'—',refs:{}});
      }
    }
    return saved;
  };
  return {adapters,key,game,code,platform,bindings,binding,status,platformOptions,choices,bindingError,makeBinding,replaceBinding,resolve,normalize};
})();
