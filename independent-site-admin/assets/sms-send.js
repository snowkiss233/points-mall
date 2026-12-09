/* V1.2.9 本地演示，不连接短信服务。 */
ROUTES.smsSend='/user/smsSend';
GROUPS.find(g=>g[0]==='用户管理')[1].push('smsSend');
SCHEMA.smsSend={name:'短信发送管理',filters:[],fields:[],actions:[]};
const SmsSend=(()=>{
 let records=[];
 try{records=JSON.parse(localStorage.getItem('yoplay-v129-sms-demo')||'[]')}catch{}
 function render(){
  document.querySelector('#content').innerHTML=`<div class="page-head"><div><h1>短信发送管理</h1><p>管理短信发送任务。仅为交互演示，不发送真实短信。</p></div><div class="btn-row"><button class="btn primary" data-sms-create>＋ 新建任务</button></div></div><section class="panel"><div class="panel-title"><h3>发送任务记录</h3><span class="muted">共 ${records.length} 条</span></div><div class="table-wrap"><table><thead><tr><th>任务名称</th><th>发送对象</th><th>短信内容</th><th>创建时间</th><th>状态</th><th>操作</th></tr></thead><tbody>${records.map((r,i)=>`<tr><td>${esc(r.name)}</td><td>${esc(r.audience==='all'?'全部用户':'指定用户（'+r.uids.length+' 个 UID）')}</td><td>${esc(r.message)}</td><td>${esc(r.time)}</td><td>演示已创建</td><td><button class="link-btn" data-sms-detail="${i}">详情</button></td></tr>`).join('')||'<tr><td colspan="6" class="muted">暂无发送任务，点击右上角「新建任务」创建。</td></tr>'}</tbody></table></div></section>`;
 }
 function create(){
  modal('新建短信发送任务',`<form id="smsSendForm"><div class="form-grid"><label class="field span2"><span>任务名称 *</span><input name="name" required maxlength="60" placeholder="请输入任务名称"></label><label class="field span2"><span>发送对象 *</span><select name="audience"><option value="all">全部用户</option><option value="selected">指定用户</option></select></label><label class="field span2" id="smsUsers" hidden><span>用户 UID *</span><textarea name="uids" rows="4" placeholder="输入用户 UID，支持换行或英文逗号分隔"></textarea><small>仅演示 UID 输入和去重；实际用户状态与手机号由服务端校验。</small></label><label class="field span2"><span>短信内容 *</span><textarea name="message" required maxlength="500" rows="5" placeholder="请输入短信内容"></textarea><small>短信签名、模板审核及发送通道以实际接入规则为准。</small></label></div><p id="smsSendError" class="error-msg" role="alert" hidden></p></form>`,`<button class="btn" data-sms-cancel>取消</button><button class="btn primary" type="submit" form="smsSendForm">预览并确认</button>`);
 }
 document.addEventListener('change',e=>{if(e.target.matches('#smsSendForm [name=audience]'))document.querySelector('#smsUsers').hidden=e.target.value!=='selected'});
 document.addEventListener('submit',e=>{
  if(e.target.id!=='smsSendForm')return;e.preventDefault();
  const f=new FormData(e.target),name=String(f.get('name')).trim(),message=String(f.get('message')).trim(),audience=f.get('audience'),uids=[...new Set(String(f.get('uids')).split(/[\s,，]+/).filter(Boolean))];
  if(!name||!message||(audience==='selected'&&!uids.length)){const error=document.querySelector('#smsSendError');error.hidden=false;error.textContent='请填写任务名称、短信内容及指定用户 UID。';return}
  if(!confirm(`确认创建演示任务？\n发送对象：${audience==='all'?'全部用户':'指定用户 '+uids.length+' 个 UID'}\n短信内容：${message}\n仅演示，不会实际发送。`))return;
  records.unshift({name,message,audience,uids:audience==='all'?[]:uids,time:new Date().toLocaleString('zh-CN')});localStorage.setItem('yoplay-v129-sms-demo',JSON.stringify(records));e.target.closest('.overlay').remove();render();
 });
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-sms-create]')){create();return}
  const cancel=e.target.closest('[data-sms-cancel]');if(cancel){cancel.closest('.overlay').remove();return}
  const b=e.target.closest('[data-sms-detail]');if(!b)return;const r=records[Number(b.dataset.smsDetail)];alert(`任务：${r.name}\n发送对象：${r.audience==='all'?'全部用户':r.uids.join('、')}\n短信内容：${r.message}\n创建时间：${r.time}\n状态：演示已创建，未发送真实短信`);
 });
 return {render};
})();
