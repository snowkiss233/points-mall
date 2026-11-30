/* V1.2.7：版本映射规则；接口样本与本地演示数据分离。 */
const SteamVersions = (() => {
  const source = 'IStoreBrowseService/GetItems/v1';
  const baseRefresh = Model.refresh, baseValidate = Model.validate, baseFromForm = Model.fromForm;
  SCHEMA.versions.columns = ['版本名称','Steam版本','Steam购买项','Steam关联状态','排序','状态'];
  SCHEMA.versions.actions = ['编辑','启禁','删除'];
  SCHEMA.versions.desc = '维护游戏版本，并为标准版、豪华版等关联对应的 Steam 购买项。';
  const catalog = () => STEAM_VERSION_SAMPLES;
  const key = item => item.type + '/' + item.id;
  const game = (db, version) => Model.get(db,'games',version.parentId);
  const candidates = appid => catalog().find(x=>x.appid===String(appid).trim())?.items || [];
  function status(db, version) {
    const binding = version.steamBinding;
    if (!binding) return '未关联';
    if (binding.invalidatedAt || String(game(db,version)?.steamId||'').trim() !== binding.appid) return '待重新关联';
    return '已关联';
  }
  function parse(value) {
    const input = String(value||'').trim();
    const match = input.match(/^(?:https:\/\/store\.steampowered\.com\/)?(sub|bundle)\/([1-9]\d*)(?:[/?#].*)?$/i);
    return match ? {type:match[1].toLowerCase()==='sub'?'package':'bundle',id:match[2]} : null;
  }
  function bindingError(db, version, item) {
    const appid = String(game(db,version)?.steamId||'').trim();
    if (!/^[1-9]\d*$/.test(appid)) return '请先在游戏类别中配置有效的 Steam App ID。';
    if (!item || !['package','bundle'].includes(item.type) || !/^[1-9]\d*$/.test(item.id)) return '请选择已检索到的 Steam 购买项。';
    if (item.recurring) return '订阅购买项不适用于本期游戏本体版本关联。';
    if (!item.appids.includes(Number(appid))) return '该购买项未包含当前游戏本体，不能关联为本体版本。';
    return '';
  }
  function resolve(db, product) {
    if (product['商品类型']==='组合商品') return {status:'不适用',text:'组合商品需按组成商品分别核对。'};
    const platform = Model.get(db,'platforms',product.refs?.['生效平台']);
    if (!platform || !/^steam$/i.test(platform['平台名称']||'')) return {status:'不适用',text:'仅 Steam 平台商品引用此关联。'};
    const version = Model.get(db,'versions',product.refs?.['版本']);
    if (!version || version.parentId!==product.refs?.['绑定游戏类别']) return {status:'未关联',text:'请先选择所属游戏及游戏版本。'};
    const state = status(db,version);
    if (state!=='已关联') return {status:state,text:state==='待重新关联'?'游戏 Steam App ID 已变更，请重新核对版本关联。':'所选游戏版本尚未关联 Steam 购买项。'};
    if (version['状态']!=='启用') return {status:'版本已停用',text:'版本已停用，关联保留供查阅。'};
    const b=version.steamBinding;
    return {status:state,text:`${b.name} · ${b.type==='package'?'Package':'Bundle'} ${b.id} · 国区参考`,binding:b};
  }
  Model.refresh = function(db) {
    const result=baseRefresh(db);
    for (const version of db.versions||[]) {
      const b=version.steamBinding;
      version['Steam版本']=b?.name||'';
      version['Steam购买项']=b?`${b.type==='package'?'Package':'Bundle'} / ${b.id}`:'';
      version['Steam关联状态']=status(db,version);
    }
    return result;
  };
  Model.validate = function(db) {
    const errors=baseValidate(db);
    for (const v of db.versions||[]) {
      const b=v.steamBinding;
      if (b && (!['package','bundle'].includes(b.type) || !/^[1-9]\d*$/.test(b.id) || !/^[1-9]\d*$/.test(b.appid) || !b.name || b.country!=='CN' || !Array.isArray(b.appids) || !b.appids.includes(Number(b.appid)))) errors.push('Steam 版本关联数据无效：'+v.uid);
    }
    return errors;
  };
  Model.fromForm = function(db,key,draft) {
    const old=key==='games'&&Model.get(db,'games',draft.uid),next=String(draft.steamId||'').trim();
    if(old&&String(old.steamId||'').trim()!==next){
      const time=new Date().toISOString();
      for(const version of db.versions.filter(v=>v.parentId===old.uid&&v.steamBinding))version.steamBinding.invalidatedAt=time;
      db.audit.unshift({time,action:'游戏Steam App ID变更',operator:'演示运营',gameId:old.uid,before:String(old.steamId||''),after:next});
    }
    if(key==='versions'){
      const before=Model.get(db,key,draft.uid)?.steamBinding||null,after=draft.steamBinding||null;
      if(JSON.stringify(before)!==JSON.stringify(after))db.audit.unshift({time:new Date().toISOString(),action:'Steam版本关联变更明细',operator:'演示运营',versionId:draft.uid,before:before?Model.copy(before):null,after:after?Model.copy(after):null});
    }
    return baseFromForm(db,key,draft);
  };
  return {source,catalog,key,game,candidates,status,parse,bindingError,resolve};
})();
