/* V1.2.9 本地演示，不连接短信服务。 */
ROUTES.smsSend='/user/smsSend';
GROUPS.find(g=>g[0]==='用户管理')[1].push('smsSend');
SCHEMA.smsSend={name:'短信发送管理',filters:[],fields:[],actions:[]};
const SmsSend=(()=>{
 const samples=[{name:'周末游戏特惠通知（示例）',audience:'all',uids:[],message:'周末游戏特惠活动已开启，欢迎前往商城查看。',time:'2026/12/08 10:30:00',status:'演示已完成'},{name:'老用户专享活动（示例）',audience:'selected',uids:['DEMO1001','DEMO1002','DEMO1003'],fileName:'老用户名单.xlsx',message:'专享活动已开启，欢迎登录商城了解详情。',time:'2026/12/06 15:20:00',status:'演示已完成'},{name:'新游戏上架通知（示例）',audience:'all',uids:[],message:'新游戏现已上架，欢迎前往商城查看。',time:'2026/12/03 11:00:00',status:'演示已完成'}];
 let records=[], importedUids=[],importedFile='', importVersion=0;
 try{records=JSON.parse(localStorage.getItem('yoplay-v129-sms-demo')||'[]')}catch{}
 function render(){
  const rows=[...records,...samples];
  document.querySelector('#content').innerHTML=`<div class="page-head"><div><h1>短信发送管理</h1><p>管理短信发送任务。仅为交互演示，不发送真实短信。</p></div><div class="btn-row"><button class="btn primary" data-sms-create>＋ 新建任务</button></div></div><section class="panel"><div class="panel-title"><h3>发送任务记录</h3><span class="muted">共 ${rows.length} 条</span></div><div class="table-wrap"><table><thead><tr><th>任务名称</th><th>发送对象</th><th>短信内容</th><th>创建时间</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${esc(r.name)}</td><td>${esc(r.audience==='all'?'全部用户':'指定用户（'+r.uids.length+' 个 UID）')}</td><td>${esc(r.message)}</td><td>${esc(r.time)}</td><td>${esc(r.status||'演示已创建')}</td><td><button class="link-btn" data-sms-detail="${i}">详情</button></td></tr>`).join('')||'<tr><td colspan="6" class="muted">暂无发送任务，点击右上角「新建任务」创建。</td></tr>'}</tbody></table></div></section>`;
 }
 function create(){
  importedUids=[];importedFile='';importVersion++;
  modal('新建短信发送任务',`<form id="smsSendForm"><div class="form-grid"><label class="field span2"><span>任务名称 *</span><input name="name" required maxlength="60" placeholder="请输入任务名称"></label><label class="field span2"><span>发送对象 *</span><select name="audience"><option value="all">全部用户</option><option value="selected">指定用户</option></select></label><div class="field span2" id="smsUsers" hidden><span>导入用户 UID *</span><div class="coupon-upload"><a class="btn small" href="assets/templates/sms-audience-template.xlsx" download="短信指定用户导入模板.xlsx">下载 Excel 模板</a><input type="file" name="audienceFile" accept=".xlsx" aria-label="上传指定用户 Excel"></div><small>仅支持 .xlsx；UID 从第 2 行起逐行填写，建议设为文本格式。重复 UID 自动去重；最多 10,000 行、5 MB。</small><div id="smsImportResult" class="coupon-import-result" aria-live="polite">尚未导入 UID</div></div><label class="field span2"><span>短信内容 *</span><textarea name="message" required maxlength="500" rows="5" placeholder="请输入短信内容"></textarea><small>短信签名、模板审核及发送通道以实际接入规则为准。</small></label></div><p id="smsSendError" class="error-msg" role="alert" hidden></p></form>`,`<button class="btn" data-sms-cancel>取消</button><button class="btn primary" type="submit" form="smsSendForm">预览并确认</button>`);
 }
 document.addEventListener('change',async e=>{
  if(e.target.matches('#smsSendForm [name=audience]')){document.querySelector('#smsUsers').hidden=e.target.value!=='selected';return}
  if(!e.target.matches('#smsSendForm [name=audienceFile]'))return;
  const input=e.target,box=document.querySelector('#smsImportResult'),file=input.files[0],version=++importVersion;importedUids=[];importedFile='';
  if(!file){box.textContent='尚未导入 UID';return}
  box.textContent='正在读取文件…';
  try{if(!/\.xlsx$/i.test(file.name))throw Error('请上传 .xlsx 文件');if(file.size>CouponAudience.maxBytes)throw Error('Excel 文件不能超过 5 MB');const data=await file.arrayBuffer();if(version!==importVersion||!input.isConnected)return;const result=CouponAudience.parse(data);importedUids=result.uids;importedFile=file.name;box.textContent=`已导入 ${result.uids.length} 个 UID，去重 ${result.duplicates} 条（${file.name}）`;}
  catch(err){if(version!==importVersion||!input.isConnected)return;box.textContent='导入失败：'+err.message;input.value='';}
 });
 document.addEventListener('submit',e=>{
  if(e.target.id!=='smsSendForm')return;e.preventDefault();
  const f=new FormData(e.target),name=String(f.get('name')).trim(),message=String(f.get('message')).trim(),audience=f.get('audience'),uids=importedUids.slice();
  if(!name||!message||(audience==='selected'&&!uids.length)){const error=document.querySelector('#smsSendError');error.hidden=false;error.textContent='请填写任务名称、短信内容，并上传指定用户模板。';return}
  if(!confirm(`确认创建演示任务？\n发送对象：${audience==='all'?'全部用户':'指定用户 '+uids.length+' 个 UID'}\n短信内容：${message}\n仅演示，不会实际发送。`))return;
  records.unshift({name,message,audience,uids:audience==='all'?[]:uids,fileName:audience==='all'?'':importedFile,time:new Date().toLocaleString('zh-CN')});localStorage.setItem('yoplay-v129-sms-demo',JSON.stringify(records));e.target.closest('.overlay').remove();render();
 });
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-sms-create]')){create();return}
  const cancel=e.target.closest('[data-sms-cancel]');if(cancel){cancel.closest('.overlay').remove();return}
  const b=e.target.closest('[data-sms-detail]');if(!b)return;const r=[...records,...samples][Number(b.dataset.smsDetail)];alert(`任务：${r.name}\n发送对象：${r.audience==='all'?'全部用户':r.uids.join('、')}\n导入文件：${r.fileName||'—'}\n短信内容：${r.message}\n创建时间：${r.time}\n状态：${r.status||'演示已创建'}，未发送真实短信`);
 });
 return {render};
})();
