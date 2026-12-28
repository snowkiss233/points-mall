/* 原型数据规则。仅处理本地演示数据，不连接真实业务接口。 */
const Model = (() => {
  const VERSION = 68;
  const ALL_CHANNELS = '__all_channels__';
  const copy = value => JSON.parse(JSON.stringify(value));
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const fields = key => key === 'products' ? PRODUCT_FIELDS : SCHEMA[key]?.fields || [];
  const name = (key, row) => row?.[NAME_KEYS[key] || SCHEMA[key]?.columns?.[0]] || row?.uid || '';
  const get = (db, key, id) => (db[key] || []).find(row => row.uid === id);
  const benefitSpec = (db, productId) => (db.productBenefitSpecs || []).find(row => row.productId === productId) || null;
  function saveBenefitSpec(db, productId, benefitType, spec) {
    db.productBenefitSpecs ||= [];
    const old=benefitSpec(db,productId),time=new Date().toISOString();
    const row={uid:old?.uid||uid('benefit-spec'),productId,benefitType,specVersion:1,spec:copy(spec),createdAt:old?.createdAt||time,updatedAt:time};
    if(old)Object.assign(old,row);else db.productBenefitSpecs.push(row);
    return row;
  }
  let sequence = 0;
  const uid = (prefix = 'local') => `${prefix}-${Date.now().toString(36)}-${(++sequence).toString(36)}`;

  function promotionTargetIds(key, row) {
    if (row['适用对象'] === '全局默认') return [];
    const label = key === 'gifts' ? '关联购买商品' : '主商品';
    const ids = row.refs?.[label];
    return Array.isArray(ids) ? ids : [];
  }

  function bundleScopeConflict(db, row) {
    if (row['状态'] !== '启用') return '';
    const isGlobal = row['适用对象'] === '全局默认';
    const addons = new Set(row.refs?.['加购商品'] || []);
    for (const other of db.bundles) {
      const otherIsGlobal = other['适用对象'] === '全局默认';
      if (other.uid === row.uid || other['状态'] !== '启用' || otherIsGlobal === isGlobal) continue;
      const specific = isGlobal ? other : row;
      const mainId = promotionTargetIds('bundles',specific)[0];
      const addonId = (other.refs?.['加购商品'] || []).find(id => addons.has(id));
      if (!mainId || !addonId) continue;
      const mainName = name('products',get(db,'products',mainId));
      const addonName = name('products',get(db,'products',addonId));
      return `主商品「${mainName}」与加购商品「${addonName}」在全局默认和指定商品规则中重复，请移除重复加购商品或禁用其中一条规则`;
    }
    return '';
  }

  function relations(key, row = {}) {
    const result = {};
    for (const f of fields(key)) if (typeof f.options === 'string') result[f.label] = {target:f.options, multi:f.type === 'multi' || f.type === 'productMulti'};
    if (key === 'articles') result['指定游戏/平台'] = {target:row['指定范围'] === '游戏' ? 'games' : 'platforms', multi:false};
    if (key === 'supplierCommission') result['供货商'] = {target:'suppliers', multi:false};
    return result;
  }

  function choices(db, target, key = '', field = '', draft = {}) {
    let list = [...(db[target] || [])];
    if (target === 'versions' && key === 'products') list = list.filter(r => r.parentId === draft['绑定游戏类别']);
    if (target === 'subcategories' && key === 'products') list = list.filter(r => r.parentId === draft['商品分类']);
    if (target === 'activationRegions' && key === 'products' && field === '激活地区') list = list.filter(r => r.refs?.['生效平台'] === draft['生效平台'] && (r['状态'] === '启用' || draft['激活地区'] === r.uid));
    if (target === 'sources' && key === 'promotions') list = list.filter(r => r.parentId === draft['供应商']);
    if (target === 'permissions') {
      list = list.filter(r => r.uid !== draft.uid && r['菜单类型'] !== '按钮/权限');
      if (draft['菜单类型'] === '子菜单') list = list.filter(r => r['菜单类型'] === '一级菜单');
    }
    return typeof PhaseOne === 'undefined' ? list : PhaseOne.choices(db,target,key,field,draft,list);
  }

  function formDraft(db, key, row) {
    const result = copy(row);
    for (const [label, relation] of Object.entries(relations(key, row))) result[label] = copy(row.refs?.[label] ?? (relation.multi ? [] : ''));
    if (key === 'promotions') result['控制状态'] = row['控制状态'] || '禁用';
    return result;
  }

  function fromForm(db, key, draft) {
    const row = copy(draft);
    row.refs = {...row.refs};
    for (const [label, relation] of Object.entries(relations(key, row))) row.refs[label] = relation.multi ? (draft[label] || []) : (draft[label] || '');
    if (key === 'products') {
      delete row['充值档位标识'];delete row['充值时长（小时）'];delete row['时长类型'];
      if (row['商品类型'] === '组合商品') {
        for (const label of ['商品分类','商品子分类']) row.refs[label] = '';
        row['账号类型'] = row['货源卡密类型'] = row['权益类型'] = '';
      } else row['选择商品'] = [];
      if(row['账号类型']!=='接口充值')row['权益类型']='';
    }
    if (['gifts','bundles'].includes(key) && row['适用对象'] === '全局默认') {
      const relation = key === 'gifts' ? '关联购买商品' : '主商品';
      row.refs[relation] = [];
      row[relation] = [];
    }
    if (key === 'articles' && row['指定范围'] === '不绑定') row.refs['指定游戏/平台'] = '';
    if (key === 'permissions' && row['菜单类型'] === '一级菜单') row.refs['父级菜单'] = '';
    if (key === 'payInfo' && !row['支付通道ID']) row['支付通道ID'] = uid('PAY-DEMO');
    if (key === 'promotions') row['状态'] = promotionStatus(row);
    if (key === 'supplierPay') row['客户端类型'] = row['支付渠道类型'] === 'PC客户端' ? 'PC端' : 'Web端';
    if (key === 'games' && typeof PhaseOne !== 'undefined') {
      row['游戏标签'] = (row.refs['游戏类型'] || []).map(id => get(db,'tags',id)?.['标签'] || '').join(',');
    }
    return row;
  }

  function promotionStatus(row, now = new Date()) {
    const control = row['控制状态'];
    if (control === '禁用') return '已禁用';
    const [start, end] = row['活动时间'] || [];
    if (end && new Date(end) < now) return '已过期';
    if (control === '暂停') return '已暂停';
    if (start && new Date(start) > now) return '待执行';
    return '执行中';
  }

  function statusAction(key, row) {
    if (key === 'promotions') {
      if (['已过期','已完成'].includes(promotionStatus(row))) return null;
      const next = row['控制状态'] === '启用' ? '禁用' : '启用';
      return {field:'控制状态', next, label:next};
    }
    const pair = key === 'tags' ? ['开启','关闭'] : ['products','sources','batches'].includes(key) ? ['上架','下架'] : ['启用','禁用'];
    const field = SCHEMA[key]?.statusKey || '状态';
    const next = row[field] === pair[0] ? pair[1] : pair[0];
    return {field, next, label:next};
  }

  function stockRows(db, dimension, id) {
    if (!id) return [];
    return db.stock.filter(row => dimension === 'source' ? row.sourceId === id : row.parentId === id);
  }

  function productSupplierBindings(db, productId) {
    return db.productSuppliers.filter(b => b.productId === productId).sort((a,b) => Number(a['排序'] || 0) - Number(b['排序'] || 0) || String(a.uid).localeCompare(String(b.uid)));
  }

  function resolveProductSupplier(db, productId, quantity = 1) {
    const product = get(db,'products',productId), bindings = productSupplierBindings(db,productId);
    if (!product) return null;
    const available = bindings.filter(b => {
      const source = get(db,'sources',b.sourceId);
      const supplier=get(db,'suppliers',b.supplierId);
      if(product['账号类型']==='接口充值')return b['状态']==='启用'&&supplier?.['合作方式']==='接口'&&source?.['状态']==='上架'&&source['商品类型']==='接口充值';
      return b['状态'] === '启用' && source?.['状态'] === '上架' && Number(source['商品库存'] || 0) >= quantity;
    });
    if (product['货源切换模式'] === '自动切换') return available[0] || null;
    return available.find(b => b.sourceId === product['手动当前货源ID']) || null;
  }

  function sourceBatchSummary(db, sourceId) {
    const all = (db.batches || []).filter(b => b.parentId === sourceId);
    if (!all.length) return { costPrice: '—', allowBelowCost: '—' };
    const activeWithStock = all.filter(b => b['状态'] === '上架' && Number(b['商品库存'] || 0) > 0);
    const active = activeWithStock.length ? activeWithStock : all.filter(b => b['状态'] === '上架');
    const target = active.length ? active : all;
    const prices = [...new Set(target.map(b => b['不含税进价(元)']).filter(v => v !== '' && v != null && Number.isFinite(Number(v))).map(Number))].sort((a, b) => a - b);
    const costPrice = !prices.length ? '—' : prices.length === 1 ? `¥ ${prices[0].toFixed(2)}` : `¥ ${prices[0].toFixed(2)} ~ ${prices[prices.length - 1].toFixed(2)}`;
    const flags = [...new Set(target.map(b => b['是否破价']).filter(v => v === '是' || v === '否'))];
    const allowBelowCost = !flags.length ? '—' : flags.join(' / ');
    return { costPrice, allowBelowCost };
  }

  function refresh(db) {
    for (const user of db.users || []) { user['账号状态'] ||= '正常'; user['注销申请时间'] ||= '—'; user['注销完成时间'] ||= '—'; }
    for (const [key, schema] of Object.entries(SCHEMA)) {
      if (!schema.columns) continue;
      for (const row of db[key] || []) for (const [label, relation] of Object.entries(relations(key, row))) {
        const value = row.refs?.[label];
        row[label] = relation.multi ? (value || []).map(id => key === 'recommend' && label === '生效渠道' && id === ALL_CHANNELS ? '全部渠道（含未来新增渠道）' : name(relation.target, get(db, relation.target, id))) : name(relation.target, get(db, relation.target, value));
      }
    }
    for (const batch of db.batches) {
      batch['商品库存'] = stockRows(db, 'batch', batch.uid).filter(r => r['状态'] === '未使用').length;
      const source = get(db, 'sources', batch.parentId);
      const supplier = get(db, 'suppliers', source?.parentId);
      const product = source ? db.products.find(p => p['商品ID'] === source['商品ID']) : null;
      const gameName = product ? (get(db, 'games', product.refs?.['绑定游戏类别'])?.['游戏名称'] || product['绑定游戏类别'] || product['商品名称']) : '';
      batch['游戏名称'] = gameName || source?.['商品名称'] || '—';
      batch['供货商名称'] = supplier?.['供货商'] || '—';
      if (!['是', '否', ''].includes(batch['是否破价'])) batch['是否破价'] = '';
    }
    for (const source of db.sources) {
      if (get(db, 'suppliers', source.parentId)?.['合作方式'] === '导入') source['商品库存'] = db.batches.filter(b => b.parentId === source.uid && b['状态'] === '上架').reduce((n,b) => n + b['商品库存'], 0);
    }
    for (const product of db.products) {
      product['游戏类别ID'] = get(db, 'games', product.refs?.['绑定游戏类别'])?.ID || '';
      const bindings = db.productSuppliers.filter(b => b.productId === product.uid);
      product['供货商信息'] = [...new Set(bindings.map(b => name('suppliers', get(db, 'suppliers', b.supplierId))))].filter(Boolean).join('、') || '—';
      if (product['商品类型'] === '独立商品') {
        const ids = [...new Set(bindings.filter(b => b['状态'] === '启用').map(b => b.sourceId))];
        product['库存'] = product['账号类型']==='接口充值'?null:ids.reduce((n,id) => { const source = get(db, 'sources', id); return n + (source?.['状态'] === '上架' ? Number(source['商品库存'] || 0) : 0); }, 0);
      }
    }
    for (const product of db.products.filter(p => p['商品类型'] === '组合商品')) {
      const selected = (product['选择商品'] || []).map(id => get(db, 'products', id));
      product['库存'] = selected.length ? Math.min(...selected.map(p => p?.['状态'] === '上架' ? Number(p['库存'] || 0) : 0)) : 0;
    }
    for (const row of db.recommend) row['渠道Code'] = (row.refs?.['生效渠道'] || []).includes(ALL_CHANNELS) ? '全部渠道' : (row.refs?.['生效渠道'] || []).map(id => get(db, 'channels', id)?.['渠道代码'] || '').join(',');
    for (const key of ['shopPay','supplierPay']) for (const row of db[key]) {
      const pay = get(db, 'payInfo', row.refs?.['支付通道名称']);
      if (pay) for (const label of ['支付通道ID','支付通道简称','商户号']) row[label] = pay[label];
    }
    for (const row of db.promotions) row['状态'] = promotionStatus(row);
    for (const row of db.apiSources) {
      const source = get(db, 'sources', row.uid);
      if (source) Object.assign(row, {'商品名称':source['商品名称'],'商品库存':source['商品库存'],'商品状态':source['状态']});
    }
    if (typeof PhaseOne !== 'undefined' && typeof PhaseOne.refresh === 'function') PhaseOne.refresh(db);
    return db;
  }

  function references(db, target, id) {
    const result = [];
    const add = value => { if (!result.includes(value)) result.push(value); };
    for (const [key, schema] of Object.entries(SCHEMA)) for (const row of db[key] || []) {
      if (key === target && row.uid === id) continue;
      if (schema.parent === target && row.parentId === id) add(`${schema.name}：${name(key,row)}`);
      for (const [label, relation] of Object.entries(relations(key, row))) if (relation.target === target && [row.refs?.[label]].flat().includes(id)) add(`${schema.name}：${name(key,row)}`);
      if (target === 'products' && (row['选择商品'] || []).includes(id)) add(`${schema.name}：${name(key,row)}`);
      if (target === 'platforms' && key === 'games' && (row['生效平台'] || []).some(p => p.platform === id)) add(`游戏平台映射：${name(key,row)}`);
    }
    for (const binding of db.productSuppliers) {
      const field = {products:'productId',suppliers:'supplierId',sources:'sourceId'}[target];
      if (field && binding[field] === id) add(`商品供货关联：${name('products',get(db,'products',binding.productId))}`);
    }
    for (const key of ['giftBlacklist','bundleBlacklist']) for (const row of db[key] || []) if (target === 'products' && row.productId === id) add(`${key==='giftBlacklist'?'购买赠送':'加购'}商品黑名单`);
    if (target === 'permissions') for (const [role, ids] of Object.entries(db.rolePermissions)) if (ids.includes(id)) add(`角色授权：${name('roles',get(db,'roles',role))}`);
    return result;
  }

  function matches(db, key, row, label, value, filter) {
    if (!value || Array.isArray(value) && !value.some(Boolean)) return true;
    if (filter?.type === 'multi') {
      const selected = Array.isArray(value) ? value : [value];
      const names = selected.map(id => typeof filter.options === 'string' ? name(filter.options,get(db,filter.options,id)) : id);
      return names.includes(String(row[label] || ''));
    }
    if (key === 'products' && label === '供货商') return db.productSuppliers.some(b => b.productId === row.uid && b.supplierId === value);
    if (typeof filter?.options === 'string') return [row.refs?.[label]].flat().includes(value);
    let actual = row[label];
    if (key === 'users') {
      if (label === '用户id') actual = row['平台统一用户id'];
      if (label === '注册渠道') actual = row['注册渠道名称'];
      if (label === '实名认证') actual = row['实名认证'] === '已认证' ? '是' : row['实名认证'] === '未认证' ? '否' : row['实名认证'];
    }
    if (Array.isArray(value)) {
      const [start,end] = Array.isArray(actual) ? actual : [actual,actual];
      return (!value[0] || String(end || '').slice(0,10) >= value[0].slice(0,10)) && (!value[1] || String(start || '').slice(0,10) <= value[1].slice(0,10));
    }
    return filter?.type === 'select' ? String(actual ?? '') === value : String(actual ?? '').toLowerCase().includes(String(value).toLowerCase());
  }

  function envelope(db) {
    const errors = [];
    if (!object(db) || ![1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,VERSION].includes(db.version)) return ['不支持的备份版本'];
    if (db.version < 12 && db.searchHints !== undefined && !Array.isArray(db.searchHints)) errors.push('旧搜索底纹数据必须是数组');
    const collections = [...Object.keys(SCHEMA).filter(k => SCHEMA[k].columns && (k !== 'searchPlaceholder' || db.version >= 23) && (!['gifts','bundles'].includes(k) || db.version >= 25) && (k !== 'activationRegions' || db.version >= 40)), 'productSuppliers'];
    for (const key of collections) {
      if (!Array.isArray(db[key])) { errors.push(`${key} 必须是数组`); continue; }
      const ids = new Set();
      for (const row of db[key]) {
        if (!object(row) || !text(row.uid) || !/^[A-Za-z0-9_-]{1,100}$/.test(row.uid)) { errors.push(`${key} 的记录缺少有效 uid`); continue; }
        if (ids.has(row.uid)) errors.push(`${key} 的 uid 重复：${row.uid}`);
        ids.add(row.uid);
      }
    }
    if(db.version>=42){
      if(!Array.isArray(db.productBenefitSpecs))errors.push('productBenefitSpecs 必须是数组');
      else if(new Set(db.productBenefitSpecs.map(row=>row.uid)).size!==db.productBenefitSpecs.length)errors.push('商品权益规格 ID 重复');
    }
    for (const key of ['audit','queryLogs','exportJobs','statJobs','trash','outflows']) if (!Array.isArray(db[key]) || db[key].some(r => !object(r))) errors.push(`${key} 格式错误`);
    if (db.version >= 26) for (const key of ['giftBlacklist','bundleBlacklist']) if (!Array.isArray(db[key]) || db[key].some(r => !object(r) || !text(r.uid) || !text(r.productId) || !['启用','禁用'].includes(r.status))) errors.push(`${key} 格式错误`);
    if (!object(db.rolePermissions) || Object.values(db.rolePermissions).some(ids => !Array.isArray(ids) || ids.some(id => !text(id)))) errors.push('角色授权格式错误');
    if (!object(db.authGlobal) || typeof db.authGlobal.enabled !== 'boolean' || !['全部','部分'].includes(db.authGlobal.scope) || !Array.isArray(db.authGlobal.modules) || db.authGlobal.modules.some(m => m !== '生成订单实名')) errors.push('全局实名认证配置格式错误');
    return errors;
  }

  function validate(db) {
    const errors = envelope(db);
    if (errors.length) return errors;
    const primary = {products:'商品名称',badgeChangeLogs:'商品名称',activationRegions:'激活地区',games:'游戏名称',tags:'标签',platforms:'平台名称',channels:'渠道名称',users:'用户UID',blacklist:'手机号',orders:'订单编号',refunds:'退款编号',suppliers:'供货商',sources:'商品名称',apiSources:'商品名称',batches:'ID',stock:'CDKEY',categories:'分类名称',subcategories:'分类名称',versions:'版本名称',promotions:'活动名称',payInfo:'支付通道名称',articles:'文章标题',recommend:'栏目名称',searchPlaceholder:'底纹文案',admins:'账号',roles:'角色名称',permissions:'权限名称',dict:'字典名称',dictItems:'value'};
    const fail = (key,row,message) => errors.push(`${SCHEMA[key]?.name || key} ${row.uid}：${message}`);
    for (const [key, schema] of Object.entries(SCHEMA)) for (const row of db[key] || []) {
      if (primary[key] && !text(row[primary[key]])) fail(key,row,`缺少有效的${primary[key]}`);
      if (schema.parent && (!text(row.parentId) || !get(db,schema.parent,row.parentId))) fail(key,row,'父级不存在');
      if (!object(row.refs)) fail(key,row,'关联信息格式错误');
      const rels = relations(key,row);
      for (const [label, relation] of Object.entries(rels)) {
        const value = row.refs?.[label];
        if (relation.multi ? !Array.isArray(value) : typeof value !== 'string') { fail(key,row,`${label}关联格式错误`); continue; }
        const ids = relation.multi ? value : value ? [value] : [];
        const allChannels = key === 'recommend' && label === '生效渠道' && ids.includes(ALL_CHANNELS);
        if (allChannels && ids.length !== 1) fail(key,row,`${label}选择全部时不能同时选择单独渠道`);
        if (new Set(ids).size !== ids.length || ids.some(id => !text(id) || (id === ALL_CHANNELS ? !allChannels : !get(db,relation.target,id)))) fail(key,row,`${label}存在失效或重复关联`);
      }
      if (key === 'bundles') {
        const prices = row['加购商品加购价'] || {}, selected = row.refs?.['加购商品'] || [];
        if (Array.isArray(selected) && promotionTargetIds(key,row).some(id => selected.includes(id))) fail(key,row,'加购商品不能与任一主商品相同');
        if (!object(prices) || Object.entries(prices).some(([id,value]) => !selected.includes(id) || typeof value !== 'number' || !Number.isFinite(value) || value < 0)) fail(key,row,'加购价格式错误');
      }
      for (const f of fields(key)) {
        const productInactive = row['商品类型']==='组合商品' ? ['账号类型','权益类型','货源卡密类型','商品分类','商品子分类'].includes(f.label) : ['选择商品','生效时间'].includes(f.label)||(row['账号类型']==='接口充值'?['绑定游戏类别','版本','生效平台','激活地区'].includes(f.label):f.label==='权益类型')||(row['账号类型']!=='账号'&&f.label==='货源卡密类型');
        const inactive = (key === 'products' && productInactive) || (['gifts','bundles'].includes(key) && row['适用对象'] === '全局默认' && ['关联购买商品','主商品'].includes(f.label)) || (key === 'auth' && f.label === '选择模块' && row['生效范围'] === '全部') || (key === 'dictItems' && ((f.label === 'key' && row['key类型'] === '图片') || (f.label === 'key图片' && row['key类型'] !== '图片')));
        if (inactive) continue;
        const value = rels[f.label] ? row.refs?.[f.label] : row[f.label];
        if (f.required && (value == null || value === '' || Array.isArray(value) && !value.length)) fail(key,row,`缺少${f.label}`);
        if (value == null || value === '') continue;
        if (f.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value) || value < 0)) fail(key,row,`${f.label}必须是非负数字`);
        if (['text','textarea','richtext','readonly','image','video','date','datetime-local'].includes(f.type) && typeof value !== 'string') fail(key,row,`${f.label}必须是文本`);
        if (f.type === 'range' && (!Array.isArray(value) || value.length !== 2 || value.some(v => typeof v !== 'string') || value.every(Boolean) && (value.some(v => !Number.isFinite(Date.parse(v))) || value[0] > value[1]))) fail(key,row,`${f.label}时间范围错误`);
        if (f.type === 'multi' && !Array.isArray(value)) fail(key,row,`${f.label}必须是数组`);
        if (Array.isArray(f.options) && f.options.length && (f.type === 'select' || f.type === 'multi') && [value].flat().some(v => !f.options.includes(v))) fail(key,row,`${f.label}的选项无效`);
      }
      if (row['商品排序'] && (!object(row['商品排序']) || Object.values(row['商品排序']).some(v => typeof v !== 'number' || v < 0 || !Number.isFinite(v)))) fail(key,row,'商品排序格式错误');
      if (['products','recommend'].includes(key)) {
        if (!Array.isArray(row['选择商品']) || row['选择商品'].some(id => id === row.uid && key === 'products' || get(db,'products',id)?.['商品类型'] !== '独立商品')) fail(key,row,'组成/推荐商品关联无效');
      }
      if (key === 'products') {
        if(row['账号类型']==='接口充值'&&row['商品类型']==='独立商品'&&(!text(row['权益类型'])||!benefitSpec(db,row.uid)))fail(key,row,'接口充值商品须配置权益类型及独立权益规格');
        if(row['账号类型']==='账号'&&!['卡号、卡密','卡号、卡密、邮箱、地址'].includes(row['货源卡密类型']))fail(key,row,'账号履约须配置有效的展示字段');
        if(row['账号类型']!=='账号'&&text(row['货源卡密类型']))fail(key,row,'仅账号履约可配置履约展示字段');
        if('充值档位标识' in row||'充值时长（小时）' in row)fail(key,row,'商品主表不能保存接口档位或权益规格字段');
        if (row.refs?.['版本'] && get(db,'versions',row.refs['版本'])?.parentId !== row.refs['绑定游戏类别']) fail(key,row,'版本不属于所选游戏');
        if (row.refs?.['商品子分类'] && get(db,'subcategories',row.refs['商品子分类'])?.parentId !== row.refs['商品分类']) fail(key,row,'子分类不属于所选分类');
        if (row.refs?.['激活地区'] && get(db,'activationRegions',row.refs['激活地区'])?.refs?.['生效平台'] !== row.refs?.['生效平台']) fail(key,row,'激活地区不属于所选生效平台');
        const prices = row['币种价格'];
        if (!Array.isArray(prices) || prices.some(p => !object(p) || !['N币','雷神币'].includes(p.currency) || [p.price,p.original].some(n => typeof n !== 'number' || n < 0 || !Number.isFinite(n))) || new Set(prices.map(p=>p.currency)).size !== prices.length) fail(key,row,'币种价格格式错误');
      }
      if (key === 'games' && (!Array.isArray(row['生效平台']) || row['生效平台'].some(p => !object(p) || !get(db,'platforms',p.platform) || typeof p.gameId !== 'string'))) fail(key,row,'平台映射无效');
      if (key === 'stock') {
        if (row.sourceId !== get(db,'batches',row.parentId)?.parentId) fail(key,row,'卡密与批次的货源不一致');
        if (!['未使用','已使用','已禁用'].includes(row['状态'])) fail(key,row,'库存状态无效');
      }
      if (key === 'sources' && get(db,'suppliers',row.parentId)?.['合作方式'] === '接口' && (typeof row['商品库存'] !== 'number' || !Number.isSafeInteger(row['商品库存']) || row['商品库存'] < 0)) fail(key,row,'接口库存必须是非负整数');
      if (key === 'sources' && row['商品类型']==='接口充值' && get(db,'suppliers',row.parentId)?.['合作方式']!=='接口') fail(key,row,'接口充值货源必须归属接口供货商');
      if (key === 'batches' && get(db,'suppliers',get(db,'sources',row.parentId)?.parentId)?.['合作方式'] !== '导入') fail(key,row,'接口货源不能创建本地批次');
      if (key === 'promotions' && !(row['折扣'] > 0 && row['折扣'] <= 1)) fail(key,row,'折扣须大于 0 且不超过 1');
      if (key === 'promotions' && (row.refs?.['关联货源'] || []).some(id => get(db,'sources',id)?.parentId !== row.refs['供应商'])) fail(key,row,'货源不属于所选供应商');
      if (key === 'permissions' && row.refs?.['父级菜单']) {
        const parent = get(db,'permissions',row.refs['父级菜单']);
        if (parent?.uid === row.uid || row['菜单类型'] === '一级菜单' || parent?.['菜单类型'] === '按钮/权限' || row['菜单类型'] === '子菜单' && parent?.['菜单类型'] !== '一级菜单') fail(key,row,'父级菜单层级无效');
      }
      if (key === 'activationRegions' && !get(db,'platforms',row.refs?.['生效平台'])) fail(key,row,'生效平台不存在');
    }
    for (const [key,label] of Object.entries({products:'商品ID',payInfo:'支付通道ID',games:'ID',roles:'角色ID',channels:'渠道代码',dict:'字典编号'})) {
      const values = db[key].map(row=>row[label]);
      if (values.some(v=>!text(v)) || new Set(values).size !== values.length) errors.push(`${SCHEMA[key].name} 的${label}缺失或重复`);
    }
    const activationRegionKeys = new Set();
    for (const row of db.activationRegions) {
      const key = `${row.refs?.['生效平台'] || ''}/${String(row['激活地区'] || '').trim().toLocaleLowerCase()}`;
      if (activationRegionKeys.has(key)) errors.push('同一生效平台下的激活地区不能重复');
      activationRegionKeys.add(key);
    }
    const seenBenefitProducts=new Set();
    for(const row of db.productBenefitSpecs){
      const product=get(db,'products',row.productId);
      if(!text(row.uid)||!product||product['账号类型']!=='接口充值')errors.push('商品权益规格关联无效');
      if(seenBenefitProducts.has(row.productId))errors.push('同一商品只能有一条权益规格');
      seenBenefitProducts.add(row.productId);
      if(row.benefitType!==product?.['权益类型']||!BENEFIT_SPEC_SCHEMAS[row.benefitType]||row.specVersion!==1||!object(row.spec))errors.push('商品权益规格类型或版本无效');
      if(row.benefitType==='加速器时长'&&(!(['可暂停时长','不可暂停时长'].includes(row.spec?.durationType)||row.spec?.durationType==='待确认'&&product?.['状态']==='下架')||!Number.isSafeInteger(row.spec?.durationHours)||row.spec.durationHours<=0))errors.push('加速器权益规格须配置时长类型和正整数小时数');
    }
    const bindings = new Set();
    if (new Set(db.stock.map(row=>row.CDKEY)).size !== db.stock.length) errors.push('库存卡密重复');
    for (const row of db.productSuppliers) {
      if (!get(db,'products',row.productId) || !get(db,'suppliers',row.supplierId) || get(db,'sources',row.sourceId)?.parentId !== row.supplierId) errors.push('商品供货商关联失效');
      const product=get(db,'products',row.productId),source=get(db,'sources',row.sourceId);
      if(product?.['账号类型']==='接口充值'&&(get(db,'suppliers',row.supplierId)?.['合作方式']!=='接口'||source?.['商品类型']!=='接口充值'))errors.push('接口充值商品的供货商或货源类型不匹配');
      const pair = `${row.productId}/${row.supplierId}`;
      if (bindings.has(pair)) errors.push('同一商品不能重复关联供货商');
      bindings.add(pair);
      if (!['启用','禁用'].includes(row['状态']) || !Number.isSafeInteger(row['排序']) || row['排序'] < 1) errors.push('商品供货商状态或排序错误');
    }
    for (const product of db.products) {
      if (!['手动切换','自动切换'].includes(product['货源切换模式'])) errors.push(`商品 ${product.uid}：货源切换模式无效`);
      const bindings = productSupplierBindings(db,product.uid), orders = bindings.map(b=>b['排序']);
      if (new Set(orders).size !== orders.length) errors.push(`商品 ${product.uid}：供货顺序不能重复`);
      if (product['手动当前货源ID'] && !bindings.some(b=>b.sourceId===product['手动当前货源ID'])) errors.push(`商品 ${product.uid}：当前货源未关联`);
    }
    for (const [key,label] of [['giftBlacklist','购买赠送黑名单'],['bundleBlacklist','加购商品黑名单']]) {
      const seen = new Set();
      for (const row of db[key]) {
        if (!get(db,'products',row.productId)) errors.push(`${label}包含不存在的商品`);
        if (!['启用','禁用'].includes(row.status)) errors.push(`${label}状态无效`);
        if (seen.has(row.productId)) errors.push(`${label}商品重复`);
        seen.add(row.productId);
      }
    }
    const giftBlocked = new Set((db.giftBlacklist || []).filter(r=>r.status==='启用').map(r=>r.productId));
    const bundleBlocked = new Set((db.bundleBlacklist || []).filter(r=>r.status==='启用').map(r=>r.productId));
    for (const key of ['gifts','bundles']) {
      const enabled=(db[key]||[]).filter(row=>row['状态']==='启用'),globals=enabled.filter(row=>row['适用对象']==='全局默认');
      if (globals.length>1) errors.push(`${SCHEMA[key].name}只能有一条启用的全局默认规则`);
      const seenTargets=new Set();
      for (const row of db[key]||[]) {
        if (!['全局默认','指定商品'].includes(row['适用对象'])) errors.push(`${SCHEMA[key].name} ${row.uid}：适用对象无效`);
        if (row['状态']!=='启用') continue;
        for (const id of promotionTargetIds(key,row)) { if (seenTargets.has(id)) errors.push(`${SCHEMA[key].name}：指定商品重复配置`); seenTargets.add(id); }
      }
    }
    for (const row of db.gifts || []) if (row['适用对象']!=='全局默认' && (row.refs?.['关联购买商品'] || []).some(id=>giftBlocked.has(id))) errors.push(`购买赠送 ${row.uid}：关联商品已在启用的商品黑名单中`);
    for (const row of db.bundles || []) if (promotionTargetIds('bundles',row).some(id=>bundleBlocked.has(id)) || (row.refs?.['加购商品']||[]).some(id=>bundleBlocked.has(id))) errors.push(`加购商品管理 ${row.uid}：适用商品或加购商品已在启用的商品黑名单中`);
    for (const [role, ids] of Object.entries(db.rolePermissions)) if (!get(db,'roles',role) || ids.some(id=>!get(db,'permissions',id))) errors.push('角色授权引用不存在');
    for (const item of db.trash) if (!SCHEMA[item.key]?.columns || !object(item.row) || !text(item.row.uid)) errors.push('回收站记录格式错误');
    if (typeof PhaseOne !== 'undefined') errors.push(...PhaseOne.validate(db));
    for (const row of db.searchPlaceholder || []) {
      if (!text(row['底纹文案'])) errors.push('搜索底纹文案不能为空');
      if (!['商品详情页','链接'].includes(row['跳转类型'])) errors.push('搜索底纹跳转类型无效');
      if (row['状态']==='启用' && row['跳转类型']==='商品详情页' && !get(db,'products',row.refs?.['跳转商品'])) errors.push('启用的商品详情页跳转必须选择有效商品');
      if (row['状态']==='启用' && row['跳转类型']==='链接' && !/^https?:\/\//i.test(String(row['外链地址']||''))) errors.push('启用的链接地址须以 http:// 或 https:// 开头');
      if (!Number.isSafeInteger(row['排序']) || row['排序']<0) errors.push('搜索底纹排序必须为非负整数');
    }
    if (typeof AuthorizedLogin !== 'undefined') errors.push(...AuthorizedLogin.validate(db));
    if (typeof Coupons !== 'undefined') errors.push(...Coupons.validate(db));
    if (typeof V123 !== 'undefined') errors.push(...V123.validate(db));
    return [...new Set(errors)];
  }

  function migrate(input) {
    const db = copy(input);
    if (db.version < 45 && !Array.isArray(db.badgeChangeLogs)) db.badgeChangeLogs = [];
    const issues = envelope(db);
    if (issues.length) throw new Error(issues.slice(0,5).join('；'));
    if (db.version === VERSION) return db;
    db.searchHints ||= [];
    // 本次只补充演示底纹；后续刷新不复活已删除的数据，也不覆盖运营配置。
    if (db.version < 10) db.searchHints.push(...makeSearchHintSeed().filter(sample=>!db.searchHints.some(row=>row.uid===sample.uid||row['底纹文案']===sample['底纹文案'])));
    if (db.version < 8 && typeof PhaseOne !== 'undefined') PhaseOne.upgrade(db);
    if (db.version < 4 && typeof AuthorizedLogin !== 'undefined') AuthorizedLogin.upgrade(db);
    if (db.version === 1) for (const [key, schema] of Object.entries(SCHEMA)) for (const row of db[key] || []) {
      row.refs = {};
      const draft = {...row,_migrating:true};
      for (const [label, relation] of Object.entries(relations(key,row))) {
        const old = row[label];
        const legacyBundleMain = key === 'bundles' && label === '主商品' && typeof old === 'string';
        const values = relation.multi && !legacyBundleMain ? old || [] : old ? [old] : [];
        if (!Array.isArray(values)) throw new Error(`${schema.name}的${label}格式错误`);
        const ids = values.flatMap(value => {
          const matches = choices(db,relation.target,key,label,draft).filter(r=>name(relation.target,r) === value);
          // v1 演示种子将游戏本体错误关联到道具子分类。仅修复这一已知的可选关系。
          if (!matches.length && key === 'products' && label === '商品子分类' && value === '载具礼包' && draft['商品分类'] === '2') {
            db.audit.unshift({time:new Date().toISOString(),action:`数据迁移：清除 ${row['商品名称']} 不属于所选分类的子分类“载具礼包”`,operator:'原型迁移'});
            return [];
          }
          if (matches.length !== 1) throw new Error(`${schema.name}的${label}“${value}”无法唯一匹配，请修复旧备份`);
          return [matches[0].uid];
        });
        row.refs[label] = relation.multi ? ids : ids[0] || '';
        draft[label] = row.refs[label];
      }
      if (key === 'games') row['生效平台'] = (row['生效平台'] || []).map(p => {
        const matches = db.platforms.filter(r=>r['平台名称'] === p.platform);
        if (matches.length !== 1) throw new Error('游戏的生效平台无法匹配');
        return {...p, platform:matches[0].uid};
      });
      if (key === 'promotions') row['控制状态'] = ['禁用','已禁用'].includes(row['状态']) ? '禁用' : ['已暂停','暂停'].includes(row['状态']) ? '暂停' : '启用';
      if (key === 'sources') row['状态'] = ['上架','启用'].includes(row['状态']) ? '上架' : '下架';
      if (key === 'payInfo' && !row['支付通道ID']) row['支付通道ID'] = uid('PAY-DEMO');
    }
    if (db.version < 11 && typeof PhaseOne !== 'undefined') PhaseOne.upgradeProductFields(db);
    if (db.version < 12 && typeof PhaseOne !== 'undefined') PhaseOne.upgradeSearchHints(db);
    if (db.version >= 12) delete db.searchHints;
    for (const product of [...db.products,...db.trash.filter(item=>item.key==='products').map(item=>item.row)]) {
      if (product['发售时间'] == null || product['发售时间'] === '时间待定') product['发售时间'] = '';
    }
    if (typeof Coupons !== 'undefined') Coupons.upgrade(db);
    if (db.version < 22) {
      let adColumn = db.columns.find(row => row['栏目名称'] === '广告');
      if (!adColumn) {
        adColumn = {uid:uid('column-ad'), '栏目名称':'广告', refs:{}};
        db.columns.push(adColumn);
        db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'新增“广告”栏目类型；原推荐配置保留'});
      }
      adColumn['栏目标识'] ||= 'section-advertising';
      adColumn['栏目状态'] ||= adColumn['状态'] || '启用';
      adColumn['排序'] ||= Math.max(0,...db.columns.filter(row=>row!==adColumn).map(row=>Number(row['排序'])||0))+1;
      adColumn['说明'] ||= '广告配置类型；广告位置在推荐配置中选择。';
      adColumn.refs ||= {};
    }
    if (db.version < 23) {
      db.searchPlaceholder ||= [];
      const dict = db.dict.find(row=>row['字典编号']==='client_search_placeholders');
      const oldRows = db.dictItems.filter(row=>row.parentId===dict?.uid);
      for (const [index,row] of oldRows.entries()) db.searchPlaceholder.push({uid:row.uid,ID:'SEARCH-HINT-'+(index+1),底纹文案:row.value,跳转类型:'商品详情',跳转商品:'',外链地址:'',排序:Number(row['排序值'])||index+1,状态:'禁用',refs:{'跳转商品':''},'创建时间':row['创建时间']||new Date().toISOString(),'更新时间':row['更新时间']||new Date().toISOString()});
      db.dictItems=db.dictItems.filter(row=>row.parentId!==dict?.uid);
      if (dict) db.dict=db.dict.filter(row=>row.uid!==dict.uid);
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'将搜索底纹从数据字典迁移到独立配置菜单；保留文案和排序，旧配置置为禁用以等待补充跳转目标'});
    }
    if (db.version < 24) {
      for (const row of db.searchPlaceholder || []) {
        if (row['跳转类型']==='商品详情') row['跳转类型']='商品详情页';
        if (row['跳转类型']==='外链') row['跳转类型']='链接';
      }
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'调整搜索底纹跳转类型名称：商品详情页、链接'});
    }
    if (db.version < 25) {
      db.gifts ||= [];
      db.bundles ||= [];
      let parent = db.permissions.find(row=>row['权限名称']==='营销管理'&&row['菜单类型']==='一级菜单');
      if (!parent) {
        parent = {uid:uid('permission'), '权限名称':'营销管理','菜单类型':'一级菜单','组件':'Layout','路径':'/marketing/purchaseGifts','状态':'启用','创建时间':new Date().toISOString(),refs:{}};
        db.permissions.push(parent);
      }
      for (const key of ['gifts','bundles']) if (!db.permissions.some(row=>row['权限名称']===SCHEMA[key].name&&row['菜单类型']==='子菜单')) db.permissions.push({uid:uid('permission'),'权限名称':SCHEMA[key].name,'菜单类型':'子菜单','父级菜单':'营销管理','组件':key,'路径':ROUTES[key],'状态':'启用','创建时间':new Date().toISOString(),refs:{'父级菜单':parent.uid}});
      const admin=db.roles.find(row=>row['角色名称']==='管理员'), adminIds=admin&&(db.rolePermissions||{})[admin.uid]; if (adminIds) for (const row of db.permissions.filter(item=>item['权限名称']==='购买赠送'||item['权限名称']==='捆绑销售商品')) if (!adminIds.includes(row.uid)) adminIds.push(row.uid);
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'新增购买赠送与捆绑销售商品菜单；旧配置数据保留'});
    }
    if (db.version < 26) {
      db.giftBlacklist ||= [];
      db.bundleBlacklist ||= [];
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'新增购买赠送与捆绑销售商品的商品维度黑名单；旧配置数据保留'});
    }
    if (db.version < 27) {
      const sample=makeSeed();
      let adjustedBlacklist=false;
      for (const [key,records,labels] of [['giftBlacklist',db.gifts||[],['关联购买商品']],['bundleBlacklist',db.bundles||[],['主商品','可选商品']]]) {
        const configured=new Set(records.flatMap(row=>labels.flatMap(label=>{const value=row.refs?.[label];return Array.isArray(value)?value:value?[value]:[]})));
        for (const row of db[key]||[]) if (row.status==='启用'&&configured.has(row.productId)) {row.status='禁用';row.updatedAt=new Date().toISOString();adjustedBlacklist=true;}
      }
      for (const key of ['gifts','bundles']) {
        db[key] ||= [];
        const known=new Set(db[key].map(row=>row.uid));
        const blocked=new Set((db[ key==='gifts'?'giftBlacklist':'bundleBlacklist']||[]).filter(item=>item.status==='启用').map(item=>item.productId));
        for (const row of sample[key]) {
          if (known.has(row.uid)) continue;
          const linked=key==='gifts'?row.refs?.['关联购买商品']||[]:[row.refs?.['主商品'],...(row.refs?.['可选商品']||[])].flat();
          if (linked.some(id=>blocked.has(id))) continue;
          db[key].push(copy(row));
        }
      }
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'补充购买赠送与捆绑销售商品演示存量数据；既有配置保留'});
      if (adjustedBlacklist) db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'历史黑名单与商品配置存在冲突，已将冲突黑名单置为禁用并保留记录'});
    }
    if (db.version < 29) {
      for (const product of db.products) {
        product['货源切换模式'] = '手动切换';
        const bindings = db.productSuppliers.filter(b=>b.productId===product.uid).sort((a,b)=>Number(a['排序']||0)-Number(b['排序']||0)||String(a.uid).localeCompare(String(b.uid)));
        bindings.forEach((binding,index)=>binding['排序']=index+1);
        product['手动当前货源ID'] = bindings.find(b=>b['状态']==='启用')?.sourceId || '';
      }
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'新增商品级货源切换模式与供货顺序；既有商品默认手动切换并保留原关联'});
    }
    if (db.version < 33 && typeof V123 !== 'undefined') V123.upgrade(db);
    if (db.version < 37 && typeof ActivityPages !== 'undefined') ActivityPages.upgrade(db);
    if (db.version < 38) {
      for (const row of db.gifts || []) row['适用对象'] ||= '指定商品';
      for (const row of db.bundles || []) row['适用对象'] ||= '指定商品';
      for (const row of db.permissions || []) if (row['权限名称']==='捆绑销售商品') row['权限名称']='加购商品管理';
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'将捆绑销售商品菜单更名为加购商品管理，并增加全局默认/指定商品适用对象；历史配置保留'});
    }
    if (db.version < 39) {
      const migrateAddonRow = row => {
        row.refs ||= {};
        const selected=row.refs['可选商品']||row.refs['加购商品']||row['可选商品']||row['加购商品']||[];
        row['加购商品']=selected; row.refs['加购商品']=selected;
        row['加购商品加购价'] ||= row['可选商品捆绑价'] || {};
        delete row['可选商品']; delete row['可选商品捆绑价']; delete row.refs['可选商品'];
      };
      for (const row of db.bundles || []) migrateAddonRow(row);
      for (const item of db.trash || []) if (item.key === 'bundles' && object(item.row)) migrateAddonRow(item.row);
      for (const row of db.gifts || []) row['赠品素材'] ||= '';
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'将加购规则字段更名为加购商品，并新增赠品素材配置；既有商品及价格配置保留'});
    }
    if (db.version < 40) {
      db.activationRegions ||= (typeof makeActivationRegionSeed === 'function' ? makeActivationRegionSeed(db.platforms) : []);
      for (const product of [...(db.products || []),...(db.trash || []).filter(item=>item.key==='products').map(item=>item.row)]) {
        product.refs ||= {};
        product['激活地区'] ||= '';
        product.refs['激活地区'] ||= '';
      }
      const parent = db.permissions.find(row=>row['权限名称']==='商品管理'&&row['菜单类型']==='一级菜单');
      if (parent && !db.permissions.some(row=>row['权限名称']===SCHEMA.activationRegions.name&&row['菜单类型']==='子菜单')) db.permissions.push({uid:'perm-activationRegions','权限名称':SCHEMA.activationRegions.name,'菜单类型':'子菜单','父级菜单':'商品管理','组件':'activationRegions','路径':ROUTES.activationRegions,'状态':'启用','创建时间':new Date().toISOString(),refs:{'父级菜单':parent.uid}});
      for (const role of db.roles.filter(row=>['管理员','平台运营'].includes(row['角色名称']))) {
        const ids = db.rolePermissions[role.uid] ||= [];
        const menu = db.permissions.find(row=>row['组件']==='activationRegions');
        if (menu && !ids.includes(menu.uid)) ids.push(menu.uid);
      }
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'新增激活地区管理菜单及商品激活地区字段；地区按生效平台关联，原商品保持未选择'});
    }
    if (db.version < 41) {
      const supplierId='demo-leishen-supplier',sourceId='demo-leishen-24h-source',productId='demo-leishen-24h',tier='DEMO-LEISHEN-24H';
      if(!get(db,'suppliers',supplierId))db.suppliers.push({uid:supplierId,refs:{},ID:'SUP-LEISHEN-DEMO','供货商':'雷神加速器（演示）','合作方式':'接口','选择服务商':'','票务类型':'不带票','合同期':'2027-12-31'});
      if(!get(db,'sources',sourceId))db.sources.push({uid:sourceId,refs:{},parentId:supplierId,'商品ID':tier,'商品名称':'雷神加速器 24 小时接口档位（演示）','商品库存':0,'商品类型':'接口充值','商品折扣':'—','折扣时间':'—','状态':'上架'});
      if(!get(db,'products',productId)){
        const sample=db.products.find(p=>p['商品类型']==='独立商品');
        if(sample){const product=copy(sample);Object.assign(product,{uid:productId,'商品ID':'DEMO-ACC-24H','商品名称':'雷神加速器 24 小时（演示）','商品子标题':'支付后充值到确认的雷神账号','商品类型':'独立商品','账号类型':'接口充值','货源卡密类型':'接口充值','充值档位标识':tier,'充值时长（小时）':24,'绑定游戏类别':'','版本':'','生效平台':'','激活地区':'','人民币售价':19.9,'人民币原价':29.9,'库存':null,'状态':'上架','发售状态':'已发售','商品规格':'可暂停加速时长 24 小时','规格介绍':'支付后由接口充值到确认的雷神账号。','商品详情':'演示商品：请在购买前确认雷神账号手机号。','选择商品':[],'货源切换模式':'手动切换','手动当前货源ID':sourceId});product.refs={...product.refs,'绑定游戏类别':'','版本':'','生效平台':'','激活地区':''};db.products.push(product);}
      }
      if(get(db,'products',productId)&&!db.productSuppliers.some(b=>b.productId===productId))db.productSuppliers.push({uid:'bind-'+sourceId,productId,supplierId,sourceId,'排序':1,'状态':'启用'});
      if(db.couponData&&!db.couponData.batches.some(b=>b.triggerScenes?.includes('PRODUCT_DETAIL')&&b.repeatPolicy)){
        const target=db.products.find(p=>p.uid==='1'&&p['状态']==='上架')||db.products.find(p=>p['状态']==='上架'&&p['商品类型']==='独立商品'&&p['账号类型']!=='接口充值');
        if(target){const t=new Date().toISOString(),tpl=Coupons.saveTemplate(db,{name:'商详自动领取 10 元券（演示）',currency:'CNY',ruleType:'FIXED_AMOUNT',face:1000,threshold:0,scope:'SKU',skuIds:[target.uid]},'',t);const plan=Coupons.saveBatch(db,{name:target['商品名称']+' · 进入商详自动发券（演示）',templateId:tpl.id,method:'MANUAL',repeatPolicy:'CYCLE',limit:null,userLimit:null,audienceType:'ALL',validityType:'AFTER_RECEIPT',validDurationSeconds:7*86400,issueFrom:t,issueTo:new Date(Date.now()+365*86400000).toISOString(),triggerScenes:['PRODUCT_DETAIL']},'',t);Coupons.activatePlan(db,plan.id,t);}
      }
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'新增事件触发优惠券及雷神接口充值商品演示数据；未修改历史商品或订单'});
    }
    if(db.version<42){
      db.productBenefitSpecs ||= [];
      for(const product of db.products){
        if(product['账号类型']==='接口充值'){
          product['权益类型']='加速器时长';
          const desc=String(product['商品规格']||'')+' '+String(product['规格介绍']||'');
          const durationType=desc.includes('不可暂停')?'不可暂停时长':desc.includes('可暂停')?'可暂停时长':'待确认';
          const durationHours=Number(product['充值时长（小时）']);
          if(!benefitSpec(db,product.uid))saveBenefitSpec(db,product.uid,'加速器时长',{durationType,durationHours});
          if(durationType==='待确认')product['状态']='下架';
        }else product['权益类型']='';
        delete product['充值档位标识'];delete product['充值时长（小时）'];
      }
      const demoSource=get(db,'sources','demo-leishen-24h-source');
      if(demoSource){demoSource['商品ID']='DEMO-LEISHEN-API';demoSource['商品名称']='雷神加速器接口充值货源（演示）';}
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'商品主表新增权益类型，历史加速器时长迁移至独立商品权益规格表；未能识别时长类型的商品已下架待核对'});
    }
    if(db.version<43&&db.couponData){
      for(const plan of db.couponData.batches){
        if(plan.method==='EVENT'){plan.method='MANUAL';plan.triggerScenes=['PRODUCT_DETAIL'];plan.eventType=null;plan.repeatPolicy ||= 'CYCLE';}
        else if(plan.method==='MANUAL'&&!(plan.repeatPolicy&&plan.triggerScenes?.includes('PRODUCT_DETAIL')))plan.triggerScenes=['PLAN_START'];
        else if(plan.method==='SYSTEM')plan.triggerScenes=['API_REQUEST'];
      }
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'优惠券发放方式收敛为人工/接口；历史商详事件计划归入人工发放的触发场景，保留发券与审计记录'});
    }
    if(db.version<44){
      const accountFields=['卡号、卡密','卡号、卡密、邮箱、地址'];
      const products=[...(db.products||[]),...(db.trash||[]).filter(item=>item.key==='products').map(item=>item.row)];
      for(const product of products)product['货源卡密类型']=product['账号类型']==='账号'?(accountFields.includes(product['货源卡密类型'])?product['货源卡密类型']:'卡号、卡密'):'';
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'商品账号类型更名为履约方式；货源卡密类型更名为履约展示字段，并按账号履约迁移展示字段'});
    }
    if(db.version<45){
      db.badgeChangeLogs ||= [];
      if(!db.badgeChangeLogs.length){
        const samples=[
          {uid:'badge-log-demo-1','变更时间':'2026-11-30 15:20:00','商品ID':'DEMO1003','商品名称':'黑神话：悟空 标准版','游戏版本':'标准版','角标':'史低','变更动作':'新增','变更来源':'系统自动','变更原因':'Steam 中国区当前售价达到监控以来最低价','操作人/任务':'史低角标巡检任务','变更前':'无角标','变更后':'史低','平台':'Steam','平台购买项类型':'Package','平台购买项ID':'演示 Package ID',refs:{}},
          {uid:'badge-log-demo-2','变更时间':'2026-11-30 14:10:00','商品ID':'DEMO1004','商品名称':'黑神话：悟空 豪华版','游戏版本':'豪华版','角标':'史低','变更动作':'移除','变更来源':'系统自动','变更原因':'Steam 当前售价已高于监控记录最低价','操作人/任务':'史低角标巡检任务','变更前':'史低','变更后':'无角标','平台':'Steam','平台购买项类型':'Bundle','平台购买项ID':'演示 Bundle ID',refs:{}},
          {uid:'badge-log-demo-3','变更时间':'2026-11-29 18:05:00','商品ID':'DEMO1005','商品名称':'绝地求生 G-COIN','游戏版本':'标准版','角标':'推荐','变更动作':'新增','变更来源':'人工','变更原因':'后台手动维护','操作人/任务':'演示运营','变更前':'无角标','变更后':'推荐','平台':'—','平台购买项类型':'—','平台购买项ID':'—',refs:{}},
          {uid:'badge-log-demo-4','变更时间':'2026-11-28 11:32:00','商品ID':'DEMO1006','商品名称':'城市：天际线','游戏版本':'标准版','角标':'特惠','变更动作':'移除','变更来源':'人工','变更原因':'后台手动维护','操作人/任务':'演示运营','变更前':'特惠','变更后':'无角标','平台':'—','平台购买项类型':'—','平台购买项ID':'—',refs:{}}
        ];
        db.badgeChangeLogs.push(...samples);
      }
      const parent=db.permissions?.find(row=>row['权限名称']==='商品管理'&&row['菜单类型']==='一级菜单');
      let permission=db.permissions?.find(row=>row['权限名称']==='商品角标变更日志'&&row['菜单类型']==='子菜单');
      if(parent&&!permission){permission={uid:'perm-badgeChangeLogs','权限名称':SCHEMA.badgeChangeLogs.name,'菜单类型':'子菜单','父级菜单':'商品管理','组件':'badgeChangeLogs','路径':ROUTES.badgeChangeLogs,'状态':'启用','创建时间':new Date().toISOString(),refs:{'父级菜单':parent.uid}};db.permissions.push(permission);}
      const admin=db.roles?.find(row=>row['角色名称']==='管理员');
      if(admin&&permission){db.rolePermissions[admin.uid]||=[];if(!db.rolePermissions[admin.uid].includes(permission.uid))db.rolePermissions[admin.uid].push(permission.uid);}
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'商品管理新增只读商品角标变更日志菜单；记录人工及系统变更来源、前后状态和平台购买项信息'});
    }
    if (db.version < 46) {
      const retiredBundles = (db.trash || []).filter(item => item.key === 'bundles').map(item => item.row);
      for (const row of [...(db.bundles || []), ...retiredBundles]) {
        row.refs ||= {};
        const old = row.refs['主商品'];
        row.refs['主商品'] = row['适用对象'] === '全局默认' ? [] : Array.isArray(old) ? old : old ? [old] : [];
      }
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'加购规则支持多个主商品，保留原有主商品、加购商品及价格'});
    }
    if (db.version < 47) {
      for (const row of db.products || []) if (!['不过滤','过滤'].includes(row['搜索过滤'])) row['搜索过滤'] = '不过滤';
      for (const item of db.trash || []) if (item.key === 'products' && object(item.row) && !['不过滤','过滤'].includes(item.row['搜索过滤'])) item.row['搜索过滤'] = '不过滤';
    }
    if (db.version < 48 && typeof ActivityPages !== 'undefined') { ActivityPages.seed(db); db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'新增福袋抽选专题页模板；保留现有专题页和模板配置'}); }
    if (db.version < 50 && typeof ActivityPages !== 'undefined') { ActivityPages.upgrade(db); db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'拆分专题页与福袋活动配置；新增福袋活动及奖品交换记录菜单，保留专题页并关联福袋活动'}); }
    if (db.version < 51 && typeof ActivityPages !== 'undefined') { ActivityPages.upgrade(db); db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'新增用户中奖奖品记录并关联交换记录；合并为福袋记录菜单，保留旧交换流水'}); }
    if (db.version < 52 && typeof ActivityPages !== 'undefined') { ActivityPages.upgrade(db); db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'对齐双向意向自动撮合逻辑：福袋活动新增交换须知文案，福袋记录拆分为中奖记录、匹配记录、交换记录三页签并迁移演示流水'}); }
    if (db.version < 53 && typeof ActivityPages !== 'undefined') { ActivityPages.upgrade(db); db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'福袋活动配置调整：移除奖品激活地区，活动起止时间改为营销倒计时轮询天数，限购区分无限/有限，未完成交换收敛为自动发放原奖品'}); }
    if (db.version < 54 && typeof ActivityPages !== 'undefined') { ActivityPages.upgrade(db); db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'福袋交换截止调整为自中奖起相对有效天数（默认 7 天）；明确停用活动仅停售新购，存量中奖用户继续支持提取与交换匹配'}); }
    if (db.version < 58) {
      (db.batches || []).forEach((batch, i) => {
        if (!['是', '否', ''].includes(batch['是否破价'])) batch['是否破价'] = i === 0 ? '否' : i === 1 ? '是' : '';
      });
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'批次管理列表新增游戏名称、供货商名称与是否破价字段，新增批次支持非必填是否破价配置；商品供货商管理弹窗新增批次管理入口、成本价及是否破价展示'});
    }
    if (db.version < 59 && typeof ActivityPages !== 'undefined') {
      ActivityPages.upgrade(db);
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'精简福袋记录三页签：移除查看弹窗、处理结果与冗余发放结果列，匹配记录列表保留结束时间，用户信息统一展示 UID 与手机号'});
    }
    if (db.version < 60 && typeof ActivityPages !== 'undefined') {
      ActivityPages.upgrade(db);
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'福袋购买记录直接使用现有订单服务的订单ID作为主键，匹配记录与交换记录统一关联订单ID'});
    }
    if (db.version < 61 && typeof ActivityPages !== 'undefined') {
      ActivityPages.upgrade(db);
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'V1.3.0 专题页模板拓展：支持多游戏切换大图 Banner（替换静态 Banner）及商品排行榜区域（一行 1 个 / 一行 3 个，每榜最多 10 件商品）'});
    }
    if (db.version < 62 && typeof ActivityPages !== 'undefined') {
      ActivityPages.upgrade(db);
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'精简专题页模板为「商品专题模板」与「福袋活动模板」，移除冗余锚点模板并迁移历史关联；福袋活动模板主视觉 Banner 图片调整为非必填'});
    }
    if (db.version < 63) {
      if (typeof TaskLottery !== 'undefined') TaskLottery.upgrade(db);
      if (typeof ActivityPages !== 'undefined') ActivityPages.upgrade(db);
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'新增独立「任务活动 / 任务记录」与「抽奖活动 / 抽奖记录」菜单，并在专题页管理新增第 3 个模板「任务抽奖模板」'});
    }
    if (db.version < 64) {
      if (typeof InventoryRecords !== 'undefined') InventoryRecords.upgrade(db);
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'商品管理新增「库存记录」菜单（基于 t_mall_source_out_storage_detail 扩展 business_type 活动出库枚举）'});
    }
    if (db.version < 65) {
      if (get(db, 'sources', '3') && !db.batches.some(b => b.uid === 'batch-3-2')) {
        db.batches.push(
          {uid:'batch-3-2',parentId:'3','ID':'BATCH102-B','不含税进价(元)':192,'是否破价':'否','商品库存':25,'状态':'上架',refs:{}},
          {uid:'batch-3-3',parentId:'3','ID':'BATCH102-C','不含税进价(元)':179.5,'是否破价':'','商品库存':0,'状态':'下架',refs:{}}
        );
        for (let i = 0; i < 25; i++) db.stock.push({uid:'batch-3-2-'+i,parentId:'batch-3-2',sourceId:'3','CDKEY':'DEMO-NOT-VALID-B2-'+String(i+1).padStart(4,'0'),'状态':'未使用',refs:{}});
      }
      db.audit.unshift({time:new Date().toISOString(),operator:'原型升级',action:'商品供货商管理弹窗改用可展开/收起的批次明细推拉组件，支持逐条展示各批次成本价与是否破价'});
    }
    if (db.version < 66) {
      if (typeof TaskLottery !== 'undefined') TaskLottery.upgrade(db);
    }
    if (db.version < 67) {
      if (typeof TaskLottery !== 'undefined') TaskLottery.upgrade(db);
    }
    if (db.version < 68) {
      if (typeof TaskLottery !== 'undefined') TaskLottery.upgrade(db);
    }
    db.version = VERSION;
    for (const item of db.trash) if (item.key === 'dict') item.row.refs = {};
    return db;
  }

  function prepare(input) {
    const db = migrate(input), errors = validate(db);
    if (errors.length) throw new Error(errors.slice(0,5).join('；'));
    return refresh(db);
  }

  function addStock(db, batchId, input) {
    const batch = get(db,'batches',batchId);
    if (!batch) throw new Error('批次不存在');
    const source = get(db,'sources',batch.parentId);
    if (get(db,'suppliers',source?.parentId)?.['合作方式'] !== '导入') throw new Error('接口供货不支持本地入库');
    const codes = input.split(/\r?\n/).map(s=>s.trim().replace(/^"|"$/g,'')).filter(s=>s && s !== 'CDKEY');
    if (!codes.length) throw new Error('请填写卡密');
    const existing = new Set(db.stock.map(s=>s.CDKEY));
    const fresh = [...new Set(codes)].filter(code=>!existing.has(code));
    db.stock.push(...fresh.map(code=>({uid:uid('stock'),parentId:batch.uid,sourceId:source.uid,CDKEY:code,'状态':'未使用',refs:{}})));
    refresh(db);
    return {added:fresh.length, skipped:codes.length-fresh.length};
  }

  function routeInfo(hash) {
    const [path,search=''] = hash.replace(/^#/,'').split('?');
    const key = Object.keys(ROUTES).find(k=>ROUTES[k] === path) || 'products';
    const q = new URLSearchParams(search), parent = q.get('parent') || '', source = key === 'stock' && q.get('source') === '1';
    return {key,parent,source,identity:`${key}:${parent}:${source?'source':'parent'}`};
  }
  function routeHref(key,parent='',source=false) {
    const q = new URLSearchParams();
    if (parent) q.set('parent',parent);
    if (source) q.set('source','1');
    return '#'+ROUTES[key]+(q.size?'?'+q.toString():'');
  }
  function parentContext(db, route) {
    const parentKey = route.key === 'stock' && route.source ? 'sources' : SCHEMA[route.key]?.parent;
    const parent = parentKey && get(db,parentKey,route.parent);
    return {parentKey,parent,valid:!parentKey || Boolean(parent)};
  }
  return {VERSION,ALL_CHANNELS,copy,uid,name,get,benefitSpec,saveBenefitSpec,fields,relations,promotionTargetIds,bundleScopeConflict,choices,formDraft,fromForm,promotionStatus,statusAction,stockRows,sourceBatchSummary,productSupplierBindings,resolveProductSupplier,refresh,references,matches,validate,prepare,addStock,routeInfo,routeHref,parentContext};
})();
