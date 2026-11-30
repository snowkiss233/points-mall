/* 新增、编辑版本：平台 → 平台版本；本期仅开放 Steam。 */
(() => {
  const baseRender=render,baseOpen=openForm,baseDependencies=updateDependencies,baseRead=readForm,baseValidation=validation;
  const S=PlatformVersions;
  function productSummary(fid){
    const state=forms.get(fid),form=$('#'+fid);if(!state||state.key!=='products'||!form)return;
    let box=form.querySelector('[data-platform-product-summary]');
    if(!box){box=document.createElement('div');box.className='steam-summary steam-form-summary';box.dataset.platformProductSummary='';form.append(box);}
    const draft=readForm(fid),product={...draft,refs:{...draft.refs,'版本':draft['版本'],'绑定游戏类别':draft['绑定游戏类别'],'生效平台':draft['生效平台']}},info=S.resolve(db,product);
    box.innerHTML=`<strong>平台版本关联 <span class="badge ${info.status==='已关联'?'good':''}">${esc(info.status)}</span></strong><span>${esc(info.text)}</span>${info.url?` <a href="${esc(info.url)}" target="_blank" rel="noopener">查看平台购买页 ↗</a>`:''}`;
  }
  function drawChoices(fid,preserve='reset'){
    const state=forms.get(fid),form=$('#'+fid),pid=form.querySelector('[data-version-platform]').value;
    const version=state.draft,p=Model.get(db,'platforms',pid),c=S.code(db,p),a=S.adapters[c],old=S.binding(version,pid),type=form.querySelector('[data-platform-version-type]'),input=form.querySelector('[data-platform-version]');
    state.platformChoices=S.choices(db,version,pid);state.platformStale=Boolean(old&&S.status(db,version,old)!=='已关联');
    if(preserve===true&&old){type.value=old.targetType;input.value=old.targetId;state.platformQueryKey=old.targetType+'/'+old.targetId;}else if(preserve==='reset'){type.value='package';input.value='';state.platformQueryKey='';}
    const queryKey=type.value+'/'+input.value.trim();
    state.platformItem=state.platformQueryKey===queryKey?state.platformChoices.find(x=>x.type===type.value&&x.id===input.value.trim())||null:null;
    const oldKept=Boolean(old&&!state.platformStale&&old.targetType===type.value&&old.targetId===input.value.trim());
    type.disabled=input.disabled=form.querySelector('[data-platform-version-query]').disabled=!pid||!a?.enabled;
    form.querySelector('[data-platform-help]').textContent=!pid?'先选择平台，再输入该平台版本标识。':!a?.enabled?'该平台暂未开放。':!/^[1-9]\d*$/.test(a.gameId(S.game(db,version)))?'所属游戏未配置有效的 Steam ID，可先保存版本，配置后再编辑关联。':!input.value.trim()?'选择 Package/Bundle 类型并输入 ID，点击查询核验。':state.platformItem?'已匹配版本信息，请核对包含内容后保存。':oldKept?'保留当前关联；修改 ID 后需重新查询确认。':'点击查询核验输入的 Steam 版本 ID。';
    choiceDetails(fid);
  }
  function choiceDetails(fid){
    const state=forms.get(fid),form=$('#'+fid),pid=form.querySelector('[data-version-platform]').value,type=form.querySelector('[data-platform-version-type]').value,id=form.querySelector('[data-platform-version]').value.trim(),old=S.binding(state.draft,pid),item=state.platformItem;
    const unchanged=old&&!state.platformStale&&old.targetType===type&&old.targetId===id,target=item?{targetType:item.type,targetId:item.id,details:item}:unchanged?old:null;
    const box=form.querySelector('[data-platform-details]');box.hidden=!target&&(!id||state.platformQueryKey!==type+'/'+id);if(box.hidden)return;
    if(!target){box.innerHTML=`<span class="steam-reason">未匹配到该平台版本。输入的 ID 需属于当前游戏，且类型正确。</span>`;return;}
    const a=S.adapters[S.code(db,Model.get(db,'platforms',pid))],names=target.details?.content?.map(x=>x.name).filter(Boolean)||[];
    box.innerHTML=`${esc(target.targetName||target.targetType+' '+target.targetId)}${a?.url?` · <a href="${esc(a.url(target))}" target="_blank" rel="noopener">查看平台购买页 ↗</a>`:''}${names.length?`<br>包含：${esc(names.slice(0,4).join('、'))}${names.length>4?` 等 ${names.length} 项`:''}`:''}${state.platformStale?'<br><span class="steam-reason">游戏平台 ID 已变更，请重新查询并关联。</span>':''}`;
  }
  function versionFields(fid,state){
    const form=$('#'+fid);if(!form||!S.game(db,state.draft))return;
    const old=S.bindings(state.draft).find(b=>S.adapters[b.platformCode]?.enabled),options=S.platformOptions(db);
    state.initialPlatformId=old?.platformId||'';state.platformChoices=[];state.platformItem=null;
    const div=document.createElement('div');div.className='form-grid span2';
    div.innerHTML=`<div class="field" data-field="关联平台"><span>关联平台（选填）</span><select name="关联平台" aria-label="关联平台" data-version-platform><option value="">请选择平台</option>${options.map(p=>`<option value="${esc(p.id)}" ${p.enabled?'':'disabled'}>${esc(p.name)}${p.enabled?'':'（暂未开放）'}</option>`).join('')}</select><div class="field-help">本期仅支持 Steam，其他平台后续开放。</div></div><div class="field" data-field="关联平台版本"><span>关联平台版本（选填）</span><div class="platform-version-input"><select name="平台版本类型" aria-label="平台版本类型" data-platform-version-type><option value="package">Package</option><option value="bundle">Bundle</option></select><input name="关联平台版本" aria-label="关联平台版本" data-platform-version inputmode="numeric" maxlength="12" placeholder="输入 Steam Package/Bundle ID"><button type="button" class="btn" data-platform-version-query>查询</button></div><div class="field-help" data-platform-help></div></div><div class="steam-inline-detail span2" data-platform-details hidden></div>`;
    form.querySelector('.form-grid').append(div);const select=div.querySelector('[data-version-platform]');select.value=state.initialPlatformId;
    select.addEventListener('change',()=>drawChoices(fid));div.querySelector('[data-platform-version-type]').addEventListener('change',()=>drawChoices(fid,'keep'));div.querySelector('[data-platform-version]').addEventListener('input',()=>drawChoices(fid,'keep'));div.querySelector('[data-platform-version-query]').addEventListener('click',()=>{const type=div.querySelector('[data-platform-version-type]').value,id=div.querySelector('[data-platform-version]').value.trim();state.platformQueryKey=type+'/'+id;drawChoices(fid,'keep');});drawChoices(fid,true);
  }
  updateDependencies=function(fid,changed=''){baseDependencies(fid,changed);productSummary(fid);};
  openForm=function(k,id,defaults){const count=forms.size;baseOpen(k,id,defaults);if(forms.size===count)return;const [fid,state]=[...forms.entries()].at(-1);if(k==='products')productSummary(fid);if(k==='versions')versionFields(fid,state);};
  readForm=function(fid){
    const draft=baseRead(fid),state=forms.get(fid),form=$('#'+fid),platformSelect=form?.querySelector('[data-version-platform]');if(state?.key!=='versions'||!platformSelect)return draft;
    draft.platformBindings=clone(S.bindings(state.draft));
    const pid=platformSelect.value,type=form.querySelector('[data-platform-version-type]').value,value=form.querySelector('[data-platform-version]').value.trim();
    if(!pid){if(state.initialPlatformId)S.replaceBinding(draft,state.initialPlatformId,null);return draft;}
    const item=state.platformItem,old=S.binding(state.draft,pid);
    if(!value){S.replaceBinding(draft,pid,null);return draft;}
    if(old&&!state.platformStale&&old.targetType===type&&old.targetId===value)return draft;
    if(item&&!S.bindingError(db,draft,pid,item)){
      S.replaceBinding(draft,pid,S.makeBinding(db,draft,pid,item));
    }
    return draft;
  };
  validation=function(k,draft,state){
    const issue=baseValidation(k,draft,state);if(issue||k!=='versions')return issue;
    const fid=[...forms.entries()].find(([,v])=>v===state)?.[0],form=$('#'+fid),pid=form.querySelector('[data-version-platform]')?.value,value=form.querySelector('[data-platform-version]')?.value.trim(),type=form.querySelector('[data-platform-version-type]')?.value,old=S.binding(state.draft,pid);
    if(!pid)return value?{field:'关联平台',message:'请先选择平台。'}:null;
    if(!S.adapters[S.code(db,Model.get(db,'platforms',pid))]?.enabled)return {field:'关联平台',message:'该平台版本关联暂未开放。'};
    if(!value)return null;
    if(!/^[1-9]\d*$/.test(value))return {field:'关联平台版本',message:'请输入有效的平台版本 ID。'};
    if(old&&!state.platformStale&&old.targetType===type&&old.targetId===value)return null;
    if(!state.platformItem)return {field:'关联平台版本',message:'未查询到该平台版本，无法关联；请核对类型和 ID。'};
    const message=S.bindingError(db,draft,pid,state.platformItem);return message?{field:'关联平台版本',message}:null;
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
