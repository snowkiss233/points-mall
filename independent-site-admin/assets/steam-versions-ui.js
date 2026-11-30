/* 静态交互原型：只读取随包接口样本，保存到浏览器；不向 Steam 发请求。 */
(() => {
  const baseRender=render, baseOpen=openForm, baseRowAction=rowAction, baseDependencies=updateDependencies;
  const S=SteamVersions;
  let session=null;
  const storeUrl=item=>`https://store.steampowered.com/${item.type==='package'?'sub':'bundle'}/${item.id}/`;
  function summary(product) {
    const info=S.resolve(db,product);
    return `<strong>Steam 版本关联 <span class="badge ${info.status==='已关联'?'good':''}">${esc(info.status)}</span></strong><span>${esc(info.text)}</span>${info.binding?` <a href="${storeUrl(info.binding)}" target="_blank" rel="noopener">查看 Steam 购买项 ↗</a>`:''}`;
  }
  function productSummary(fid) {
    const state=forms.get(fid),form=$('#'+fid);
    if (!state || state.key!=='products' || !form) return;
    let box=form.querySelector('[data-steam-product-summary]');
    if (!box) {box=document.createElement('div');box.className='steam-summary steam-form-summary';box.dataset.steamProductSummary='';form.append(box);}
    const draft=readForm(fid),product={...draft,refs:{...draft.refs,'版本':draft['版本'],'绑定游戏类别':draft['绑定游戏类别'],'生效平台':draft['生效平台']}};
    box.innerHTML=summary(product)+'<p class="field-help">关联跟随游戏版本维护；切换游戏、版本或平台后即时更新。</p>';
  }
  updateDependencies=function(fid,changed=''){baseDependencies(fid,changed);productSummary(fid);};
  openForm=function(key,id,defaults){baseOpen(key,id,defaults);const entry=[...forms.entries()].at(-1);if(!entry||entry[1].key!==key)return;const [fid,state]=entry;
    if(key==='products')productSummary(fid);
    if(key==='versions'){
      const version=state.rowId?Model.get(db,'versions',state.rowId):null;
      const div=document.createElement('div');div.className='steam-summary steam-form-summary';
      div.innerHTML=`<strong>Steam 版本关联</strong>${version?`${esc(version['Steam版本']||'尚未关联')} · ${esc(S.status(db,version))}<p class="field-help">在版本列表点击“关联Steam版本”选择对应购买项。</p>`:'保存版本后，可在列表关联对应 Steam 购买项。'}`;
      $('#'+fid)?.append(div);
    }
  };
  rowAction=function(key,id,op){if(key==='versions'&&op==='关联Steam版本')return openBinding(id);return baseRowAction(key,id,op);};
  render=function(){baseRender();
    if(current==='games'){
      const toolbar=$('#content .page-head .btn-row');
      if(toolbar&&!toolbar.querySelector('[data-steam-action="sample"]'))toolbar.insertAdjacentHTML('beforeend','<button class="btn" data-steam-action="sample">Steam 关联示例</button>');
    }
    if(current==='versions'&&S.game(db,{parentId})){
      const g=Model.get(db,'games',parentId),root=$('#content'),panel=document.createElement('div');panel.className='steam-context';
      panel.innerHTML=`<div><strong>${esc(g['游戏名称'])} · Steam 版本关联</strong><p>Steam App ID：${esc(g.steamId||'未配置')}　｜　关联范围：Steam 平台 / 中国地区</p><p>标准版、豪华版分别选择对应购买项；同版本商品共用关联。</p></div><button class="btn" data-steam-action="edit-game" data-id="${esc(g.uid)}">编辑游戏资料</button>`;
      root.prepend(panel);
    }
  };
  function error(message) {const el=session&&$('#'+session.modal+' [data-steam-error]');if(el)el.textContent=message;}
  function draw() {
    if(!session)return;
    const root=$('#'+session.modal);if(!root)return;
    const appid=String(session.game.steamId||'').trim(),list=S.candidates(appid),search=root.querySelector('[data-steam-search]').value.trim().toLowerCase();
    const matches=list.filter(x=>`${x.name} ${x.id} ${x.type}`.toLowerCase().includes(search));
    const manual=session.manual&&!matches.some(x=>S.key(x)===S.key(session.manual))?[session.manual]:[];
    root.querySelector('[data-steam-items]').innerHTML=[...manual,...matches].map(item=>{
      const valid=item.appids.includes(Number(appid))&&!item.recurring;
      const names=item.content?.map(x=>x.name).filter(Boolean)||[];
      const content=names.length?names.slice(0,5).join('、')+(names.length>5?` 等 ${names.length} 项`:''):'包含 App：'+item.appids.join('、');
      return `<label class="steam-item ${valid?'':'steam-item-disabled'}"><input type="radio" name="steam-purchase-item" value="${S.key(item)}" ${session.selected===S.key(item)?'checked':''} ${valid?'':'disabled'}><span class="steam-item-main"><span class="steam-item-title"><strong>${esc(item.name)}</strong><span class="badge blue">${item.type==='package'?'Package':'Bundle'} ${esc(item.id)}</span></span><p>${esc(content)}</p>${valid?'':`<p class="steam-reason">${item.recurring?'订阅购买项不在本期关联范围。':'未包含当前游戏本体，不能关联为本体版本。'}</p>`}${item.type==='bundle'?'<p>Bundle 价格需区分整套购买与补齐差价；本次只建立版本关联。</p>':''}<a href="${storeUrl(item)}" target="_blank" rel="noopener">核对 Steam 购买页 ↗</a></span></label>`;
    }).join('')||`<div class="empty">${list.length?'没有匹配的购买项，请调整搜索条件。':'暂无候选。请核对游戏 App ID，或输入购买项 ID / 链接检索。'}</div>`;
    root.querySelector('[data-steam-count]').textContent=`接口样本候选 ${list.length} 项`;
  }
  function openBinding(versionId) {
    const version=Model.get(db,'versions',versionId),g=version&&S.game(db,version);if(!g)return;
    const binding=version.steamBinding,state=S.status(db,version),appid=String(g.steamId||'').trim();
    const id=modal('关联 Steam 版本',`<div class="steam-context"><div><strong>${esc(g['游戏名称'])} / ${esc(version['版本名称'])}</strong><p>Steam App ID：${esc(appid||'未配置')}　｜　参考地区：中国（CN）</p></div>${badge(state)}</div>${binding?`<div class="steam-current">当前关联：${esc(binding.name)} · ${binding.type==='package'?'Package':'Bundle'} ${esc(binding.id)}${state==='待重新关联'?'<br>游戏 App ID 已变更，旧关联暂不可用于商品比价。':''}</div>`:''}<div class="steam-toolbar"><input aria-label="搜索 Steam 购买项" placeholder="搜索版本名称、Package / Bundle ID" data-steam-search><button class="btn" data-steam-action="refresh">刷新候选</button></div><p class="steam-sample-note"><span data-steam-count></span> · 原型使用 2026-11-30 接口样本，刷新只重载本地样本。</p><div class="steam-choice-list" data-steam-items></div><details style="margin-top:14px"><summary>通过购买项 ID / 链接检索</summary><div class="steam-toolbar"><select aria-label="购买项类型" data-steam-type><option value="package">Package</option><option value="bundle">Bundle</option></select><input aria-label="Steam 购买项 ID 或链接" data-steam-id placeholder="例如 367653 或 https://store.steampowered.com/sub/367653/"><button class="btn" data-steam-action="lookup">检索</button></div><p class="field-help">原型仅能检索随包样本中的购买项；正式服务端按类型和 ID 查询并校验包含内容。</p></details><label class="steam-confirm"><input type="checkbox" data-steam-confirm>我已核对商城版本与所选 Steam 购买项的本体、DLC / 道具等权益，以及中国地区适用性。Steam 未完整列出的权益已对照购买页核实。</label><div class="steam-error" role="alert" data-steam-error></div>`,`<div class="steam-footer">${binding?'<button class="btn danger" data-steam-action="unlink">解除关联</button>':''}<span class="spacer"></span><button class="btn" data-action="close">取消</button><button class="btn primary" data-steam-action="save">保存关联</button></div>`,true);
    session={modal:id,version,game:g,selected:binding&&state==='已关联'?S.key(binding):'',manual:null};
    const root=$('#'+id);root.querySelector('[data-steam-search]').oninput=draw;
    root.addEventListener('change',e=>{if(e.target.name==='steam-purchase-item'){session.selected=e.target.value;root.querySelector('[data-steam-confirm]').checked=false;error('');}});
    draw();
  }
  function saveBinding() {
    const root=session&&$('#'+session.modal);if(!root)return;
    session.version=Model.get(db,'versions',session.version.uid);
    session.game=session.version&&S.game(db,session.version);
    if(!session.game)return error('游戏或版本已不存在，请关闭后重新进入。');
    const item=[...S.candidates(session.game.steamId),...(session.manual?[session.manual]:[])].find(x=>S.key(x)===session.selected);
    const issue=S.bindingError(db,session.version,item,root.querySelector('[data-steam-confirm]').checked);if(issue)return error(issue);
    const before=clone(session.version.steamBinding||null),binding={...clone(item),appid:String(session.game.steamId).trim(),country:'CN',source:S.source,confirmedBy:'演示运营',confirmedAt:dateNow()};
    const ok=commit('关联 Steam 版本',()=>{
      session.version.steamBinding=binding;
      db.audit.unshift({time:dateNow(),action:'Steam版本关联变更明细',operator:'演示运营',versionId:session.version.uid,before,after:clone(binding)});
    });
    if(ok){closeModal(session.modal);session=null;render();toast('Steam 版本关联已保存，同版本 Steam 商品共用此关联');}
    else error(lastCommitError||'保存失败，请重试');
  }
  function lookup() {
    const root=session&&$('#'+session.modal);if(!root)return;
    const value=root.querySelector('[data-steam-id]').value.trim(),parsed=S.parse(value),type=root.querySelector('[data-steam-type]').value;
    if(!parsed&&!/^[1-9]\d*$/.test(value))return error('请输入正整数 ID，或 Steam sub / bundle 购买项链接。');
    const target=parsed||{type,id:value},item=S.catalog().flatMap(g=>g.items).find(x=>S.key(x)===S.key(target));
    if(!item)return error('本地接口样本未包含该购买项；正式接入后由服务端查询，不能直接保存未验证 ID。');
    const issue=S.bindingError(db,session.version,item,true);if(issue)return error(issue);
    session.manual=item;session.selected=S.key(item);root.querySelector('[data-steam-confirm]').checked=false;error('');draw();
  }
  function unlink() {
    if(!session)return;
    const versionId=session.version.uid,modalId=session.modal;
    confirmAction('解除 Steam 版本关联','解除后，同版本商品将不再引用此购买项；已有价格记录仍按原购买项保留。',()=>{
      const version=Model.get(db,'versions',versionId),before=clone(version.steamBinding);
      if(commit('解除 Steam 版本关联',()=>{delete version.steamBinding;db.audit.unshift({time:dateNow(),action:'Steam版本关联变更明细',operator:'演示运营',versionId,before,after:null});})){closeModal(modalId);session=null;render();toast('已解除 Steam 版本关联');}
    });
  }
  function sample() {
    let g=db.games.find(x=>x.steamId==='1091500');
    if(!g){
      if(!commit('载入 Steam 版本关联示例',()=>{
        const template=clone(db.games[0]),steam=db.platforms.find(p=>/^steam$/i.test(p['平台名称']));
        template.uid=Model.uid('steam-demo');template.ID=template.uid;template['游戏名称']='赛博朋克 2077（关联示例）';template.steamId='1091500';template.refs={...template.refs,'绑定平台':steam?[steam.uid]:[]};template['状态']='启用';db.games.push(template);g=template;
        for(const [name,sort] of [['标准版',1],['终极版',2]])db.versions.push(Model.fromForm(db,'versions',{uid:Model.uid('steam-version'),parentId:g.uid,'版本名称':name,'排序':sort,'状态':'启用'}));
      }))return;
    }
    navigate('versions',{parent:g.uid});
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-steam-action]');if(!button)return;
    const action=button.dataset.steamAction;
    if(action==='sample')sample();
    if(action==='edit-game')openForm('games',button.dataset.id);
    if(action==='save')saveBinding();
    if(action==='lookup')lookup();
    if(action==='unlink')unlink();
    if(action==='refresh'){if(session){session.game=Model.get(db,'games',session.version.parentId);draw();error('');toast('已重载本地接口样本');}}
  });
  Model.refresh(db);
  render();
})();
