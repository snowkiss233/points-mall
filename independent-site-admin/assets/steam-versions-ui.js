/* 新增、编辑版本：选择平台后，按游戏类别的平台 ID 加载版本候选。 */
(() => {
  const baseRender=render,baseOpen=openForm,baseDependencies=updateDependencies,baseRead=readForm,baseValidation=validation;
  const S=PlatformVersions,KEEP='__keep_platform_binding__';
  function productSummary(fid){
    const state=forms.get(fid),form=$('#'+fid);if(!state||state.key!=='products'||!form)return;
    let box=form.querySelector('[data-platform-product-summary]');
    if(!box){box=document.createElement('div');box.className='steam-summary steam-form-summary';box.dataset.platformProductSummary='';form.append(box);}
    const draft=readForm(fid),product={...draft,refs:{...draft.refs,'版本':draft['版本'],'绑定游戏类别':draft['绑定游戏类别'],'生效平台':draft['生效平台']}},info=S.resolve(db,product);
    box.innerHTML=`<strong>平台版本关联 <span class="badge ${info.status==='已关联'?'good':''}">${esc(info.status)}</span></strong><span>${esc(info.text)}</span>${info.url?` <a href="${esc(info.url)}" target="_blank" rel="noopener">查看平台购买页 ↗</a>`:''}`;
  }
  function drawChoices(fid,preserve=false){
    const state=forms.get(fid),form=$('#'+fid),pid=form.querySelector('[data-version-platform]').value;
    const version=state.draft,p=Model.get(db,'platforms',pid),c=S.code(db,p),a=S.adapters[c],old=S.binding(version,pid),select=form.querySelector('[data-platform-version]');
    state.platformChoices=S.choices(db,version,pid);state.platformStale=Boolean(old&&S.status(db,version,old)!=='已关联');
    const found=old&&!state.platformStale&&state.platformChoices.some(x=>S.key(x)===old.targetType+'/'+old.targetId);
    const keep=Boolean(preserve&&old&&!found);
    select.innerHTML=`<option value="">${pid?'不关联':'请先选择平台'}</option>${keep?`<option value="${KEEP}">${esc(old.targetName)}${state.platformStale?'（待重新关联）':'（保留当前关联）'}</option>`:''}${state.platformChoices.map(item=>`<option value="${esc(S.key(item))}">${esc(item.name)} · ${esc(item.type)} ${esc(item.id)}</option>`).join('')}`;
    select.value=preserve&&old?(found?old.targetType+'/'+old.targetId:KEEP):'';
    const validGameId=Boolean(a?.gameId(S.game(db,version))&&/^[1-9]\d*$/.test(a.gameId(S.game(db,version))));
    select.disabled=!pid||!a?.enabled||(!state.platformChoices.length&&!keep);
    select.dataset.emptyHint=!pid?'请先选择平台':!a?.enabled?'该平台暂未开放':!validGameId?'游戏类别未绑定有效的 Steam App ID':!state.platformChoices.length?'暂无该游戏的购买项数据':'';
    form.querySelector('[data-platform-help]').textContent=!pid?'选择平台后，系统会根据所属游戏的 Steam App ID 加载购买项。':!a?.enabled?'该平台暂未开放。':!validGameId?'所属游戏未配置有效的 Steam App ID，暂不能加载版本。':!state.platformChoices.length?'暂无可选购买项；可先保存版本，稍后再关联。':'请选择与商城版本权益一致的购买项；选择后与版本一起保存。';
    window.SelectControls?.refresh?.(select);choiceDetails(fid);
  }
  function choiceDetails(fid){
    const state=forms.get(fid),form=$('#'+fid),pid=form.querySelector('[data-version-platform]').value,value=form.querySelector('[data-platform-version]').value;
    const item=state.platformChoices.find(x=>S.key(x)===value),old=S.binding(state.draft,pid),target=item?{targetType:item.type,targetId:item.id,details:item}:value===KEEP?old:null;
    const box=form.querySelector('[data-platform-details]');box.hidden=!target;if(!target)return;
    const a=S.adapters[S.code(db,Model.get(db,'platforms',pid))],names=target.details?.content?.map(x=>x.name).filter(Boolean)||[];
    box.innerHTML=`<strong>${esc(target.targetName||target.targetType+' '+target.targetId)}</strong> · ${esc(target.targetType)} ${esc(target.targetId)}${a?.url?` · <a href="${esc(a.url(target))}" target="_blank" rel="noopener">查看 Steam 购买页 ↗</a>`:''}${names.length?`<br>包含：${esc(names.slice(0,4).join('、'))}${names.length>4?` 等 ${names.length} 项`:''}`:''}${value===KEEP&&state.platformStale?'<br><span class="steam-reason">游戏类别的 Steam App ID 已变更，请重新选择购买项。</span>':''}`;
  }
  function versionFields(fid,state){
    const form=$('#'+fid);if(!form||!S.game(db,state.draft))return;
    const old=S.bindings(state.draft).find(b=>S.adapters[b.platformCode]?.enabled),options=S.platformOptions(db);
    state.initialPlatformId=old?.platformId||'';state.platformChoices=[];
    const div=document.createElement('div');div.className='form-grid span2';
    div.innerHTML=`<div class="field" data-field="关联平台"><span>关联平台（选填）</span><select name="关联平台" aria-label="关联平台" data-version-platform><option value="">请选择平台</option>${options.map(p=>`<option value="${esc(p.id)}" ${p.enabled?'':'disabled'}>${esc(p.name)}${p.enabled?'':'（暂未开放）'}</option>`).join('')}</select><div class="field-help">本期仅支持 Steam，其他平台后续开放。</div></div><div class="field" data-field="关联平台版本"><span>关联平台版本（选填）</span><select name="关联平台版本" aria-label="关联平台版本" data-platform-version></select><div class="field-help" data-platform-help></div></div><div class="steam-inline-detail span2" data-platform-details hidden></div>`;
    form.querySelector('.form-grid').append(div);const platformSelect=div.querySelector('[data-version-platform]');platformSelect.value=state.initialPlatformId;
    platformSelect.addEventListener('change',()=>drawChoices(fid));div.querySelector('[data-platform-version]').addEventListener('change',()=>choiceDetails(fid));drawChoices(fid,true);
  }
  updateDependencies=function(fid,changed=''){baseDependencies(fid,changed);productSummary(fid);};
  openForm=function(k,id,defaults){const count=forms.size;baseOpen(k,id,defaults);if(forms.size===count)return;const [fid,state]=[...forms.entries()].at(-1);if(k==='products')productSummary(fid);if(k==='versions')versionFields(fid,state);};
  readForm=function(fid){
    const draft=baseRead(fid),state=forms.get(fid),form=$('#'+fid),platformSelect=form?.querySelector('[data-version-platform]');if(state?.key!=='versions'||!platformSelect)return draft;
    draft.platformBindings=clone(S.bindings(state.draft));
    const pid=platformSelect.value,value=form.querySelector('[data-platform-version]').value;
    if(!pid){if(state.initialPlatformId)S.replaceBinding(draft,state.initialPlatformId,null);return draft;}
    if(value===KEEP)return draft;
    const item=state.platformChoices.find(x=>S.key(x)===value),old=S.binding(state.draft,pid);
    if(!value){S.replaceBinding(draft,pid,null);return draft;}
    if(item&&!S.bindingError(db,draft,pid,item)){
      const unchanged=old&&!state.platformStale&&old.targetType+'/'+old.targetId===value;
      S.replaceBinding(draft,pid,unchanged?clone(old):S.makeBinding(db,draft,pid,item));
    }
    return draft;
  };
  validation=function(k,draft,state){
    const issue=baseValidation(k,draft,state);if(issue||k!=='versions')return issue;
    const fid=[...forms.entries()].find(([,v])=>v===state)?.[0],form=$('#'+fid),pid=form.querySelector('[data-version-platform]')?.value,value=form.querySelector('[data-platform-version]')?.value;
    if(!pid)return value?{field:'关联平台',message:'请先选择平台。'}:null;
    if(!S.adapters[S.code(db,Model.get(db,'platforms',pid))]?.enabled)return {field:'关联平台',message:'该平台版本关联暂未开放。'};
    if(!value||value===KEEP)return null;
    const message=S.bindingError(db,draft,pid,state.platformChoices.find(x=>S.key(x)===value));return message?{field:'关联平台版本',message}:null;
  };
  function sample(){
    let g=db.games.find(x=>x.steamId==='1091500');
    if(!g&&!commit('载入平台版本关联示例',()=>{
      const template=clone(db.games[0]),steam=S.platform(db,'steam');template.uid=Model.uid('steam-demo');template.ID=template.uid;template['游戏名称']='赛博朋克 2077（关联示例）';template.steamId='1091500';template.refs={...template.refs,'绑定平台':steam?[steam.uid]:[]};template['状态']='启用';db.games.push(template);g=template;
      for(const [name,sort] of [['标准版',1],['终极版',2]])db.versions.push(Model.fromForm(db,'versions',{uid:Model.uid('steam-version'),parentId:g.uid,'版本名称':name,'排序':sort,'状态':'启用',platformBindings:[]}));
    }))return;navigate('versions',{parent:g.uid});
  }
  render=function(){baseRender();if(current==='games'){const toolbar=$('#content .page-head .btn-row');if(toolbar&&!toolbar.querySelector('[data-platform-example]'))toolbar.insertAdjacentHTML('beforeend','<button class="btn" data-platform-example>平台版本关联示例</button>');}};
  document.addEventListener('click',e=>{if(e.target.closest('[data-platform-example]'))sample();});Model.refresh(db);render();
})();
