/* 新增、编辑版本时一并保存 Steam 关联；只读取随包接口样本。 */
(() => {
  const baseRender=render,baseOpen=openForm,baseDependencies=updateDependencies,baseRead=readForm,baseValidation=validation;
  const S=SteamVersions,KEEP='__keep_steam_binding__';
  const storeUrl=item=>`https://store.steampowered.com/${item.type==='package'?'sub':'bundle'}/${item.id}/`;
  function productSummary(fid){
    const state=forms.get(fid),form=$('#'+fid);if(!state||state.key!=='products'||!form)return;
    let box=form.querySelector('[data-steam-product-summary]');
    if(!box){box=document.createElement('div');box.className='steam-summary steam-form-summary';box.dataset.steamProductSummary='';form.append(box);}
    const draft=readForm(fid),product={...draft,refs:{...draft.refs,'版本':draft['版本'],'绑定游戏类别':draft['绑定游戏类别'],'生效平台':draft['生效平台']}},info=S.resolve(db,product);
    box.innerHTML=`<strong>Steam 版本关联 <span class="badge ${info.status==='已关联'?'good':''}">${esc(info.status)}</span></strong><span>${esc(info.text)}</span>${info.binding?` <a href="${storeUrl(info.binding)}" target="_blank" rel="noopener">查看 Steam 购买项 ↗</a>`:''}`;
  }
  function choiceDetails(fid){
    const state=forms.get(fid),form=$('#'+fid),select=form?.querySelector('[data-steam-choice]');if(!select)return;
    const item=state.steamChoices.find(x=>S.key(x)===select.value),old=state.draft.steamBinding;
    const target=item||(select.value===KEEP?old:null),detail=form.querySelector('[data-steam-details]');
    detail.hidden=!target;
    if(target){
      const names=target.content?.map(x=>x.name).filter(Boolean)||[];
      detail.innerHTML=`${esc(target.type==='package'?'Package':'Bundle')} ${esc(target.id)} · <a href="${storeUrl(target)}" target="_blank" rel="noopener">查看 Steam 购买页 ↗</a>${names.length?`<br>包含：${esc(names.slice(0,4).join('、'))}${names.length>4?` 等 ${names.length} 项`:''}`:''}${select.value===KEEP&&state.steamStale?'<br><span class="steam-reason">游戏 App ID 已变更，请重新选择关联。</span>':''}`;
    }
  }
  function versionField(fid,state){
    const form=$('#'+fid),g=S.game(db,state.draft);if(!form||!g)return;
    const appid=String(g.steamId||'').trim(),binding=state.draft.steamBinding;
    state.steamChoices=S.candidates(appid).filter(x=>!x.recurring&&x.appids.includes(Number(appid)));
    state.steamStale=Boolean(binding&&S.status(db,state.draft)!=='已关联');
    const found=binding&&!state.steamStale&&state.steamChoices.some(x=>S.key(x)===S.key(binding));
    const keep=Boolean(binding&&!found),selected=binding?(found?S.key(binding):KEEP):'';
    const div=document.createElement('div');div.className='field span2';div.dataset.field='关联Steam版本';
    div.innerHTML=`<span>关联 Steam 版本（选填）</span><select name="关联Steam版本" aria-label="关联 Steam 版本" data-steam-choice ${!state.steamChoices.length&&!binding?'disabled':''}><option value="">不关联</option>${keep?`<option value="${KEEP}">${esc(binding.name)}${state.steamStale?'（待重新关联）':'（保留当前关联）'}</option>`:''}${state.steamChoices.map(item=>`<option value="${esc(S.key(item))}">${esc(item.name)} · ${item.type==='package'?'Package':'Bundle'} ${esc(item.id)}</option>`).join('')}</select><div class="field-help">${!/^[1-9]\d*$/.test(appid)?'所属游戏未配置有效的 Steam App ID，可先保存版本，配置后再编辑关联。':!state.steamChoices.length?'当前原型暂无该游戏的购买项样本，可先保存版本。':'选择与商城版本内容一致的 Steam 版本，随表单一起保存；留空则不关联。'}</div><div class="steam-inline-detail" data-steam-details hidden></div>`;
    form.querySelector('.form-grid').append(div);
    const select=div.querySelector('select');select.value=selected;
    select.addEventListener('change',()=>choiceDetails(fid));choiceDetails(fid);
  }
  updateDependencies=function(fid,changed=''){baseDependencies(fid,changed);productSummary(fid);};
  openForm=function(key,id,defaults){
    const count=forms.size;baseOpen(key,id,defaults);if(forms.size===count)return;
    const [fid,state]=[...forms.entries()].at(-1);
    if(key==='products')productSummary(fid);
    if(key==='versions')versionField(fid,state);
  };
  readForm=function(fid){
    const draft=baseRead(fid),state=forms.get(fid),select=$('#'+fid)?.querySelector('[data-steam-choice]');
    if(state?.key!=='versions'||!select)return draft;
    const selected=select.value,item=state.steamChoices.find(x=>S.key(x)===selected),old=state.draft.steamBinding;
    if(selected===KEEP)return draft;
    if(!selected){delete draft.steamBinding;return draft;}
    if(item){
      const g=S.game(db,state.draft),unchanged=old&&!state.steamStale&&S.key(old)===selected;
      draft.steamBinding=unchanged?clone(old):{...clone(item),appid:String(g.steamId).trim(),country:'CN',source:S.source,confirmedBy:'演示运营',confirmedAt:dateNow()};
    }
    return draft;
  };
  validation=function(key,draft,state){
    const issue=baseValidation(key,draft,state);if(issue||key!=='versions')return issue;
    const fid=[...forms.entries()].find(([,v])=>v===state)?.[0],selected=$('#'+fid)?.querySelector('[data-steam-choice]')?.value;
    if(!selected||selected===KEEP)return null;
    const item=state.steamChoices.find(x=>S.key(x)===selected),message=S.bindingError(db,draft,item);
    return message?{field:'关联Steam版本',message}:null;
  };
  function sample(){
    let g=db.games.find(x=>x.steamId==='1091500');
    if(!g&&!commit('载入 Steam 版本关联示例',()=>{
      const template=clone(db.games[0]),steam=db.platforms.find(p=>/^steam$/i.test(p['平台名称']));
      template.uid=Model.uid('steam-demo');template.ID=template.uid;template['游戏名称']='赛博朋克 2077（关联示例）';template.steamId='1091500';template.refs={...template.refs,'绑定平台':steam?[steam.uid]:[]};template['状态']='启用';db.games.push(template);g=template;
      for(const [name,sort] of [['标准版',1],['终极版',2]])db.versions.push(Model.fromForm(db,'versions',{uid:Model.uid('steam-version'),parentId:g.uid,'版本名称':name,'排序':sort,'状态':'启用'}));
    }))return;
    navigate('versions',{parent:g.uid});
  }
  render=function(){baseRender();
    if(current==='games'){
      const toolbar=$('#content .page-head .btn-row');
      if(toolbar&&!toolbar.querySelector('[data-steam-action="sample"]'))toolbar.insertAdjacentHTML('beforeend','<button class="btn" data-steam-action="sample">Steam 关联示例</button>');
    }
  };
  document.addEventListener('click',e=>{if(e.target.closest('[data-steam-action="sample"]'))sample();});
  Model.refresh(db);render();
})();
