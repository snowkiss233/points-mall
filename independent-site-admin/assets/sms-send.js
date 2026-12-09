/* V1.2.9 本地演示，不连接短信服务。 */
ROUTES.smsSend='/user/smsSend';
GROUPS.find(g=>g[0]==='用户管理')[1].push('smsSend');
SCHEMA.smsSend={name:'短信发送管理',filters:[],fields:[],actions:[]};
const SmsSend=(()=>{
 const samples=[
  {name:'周末游戏特惠通知（示例）',audience:'all',uids:[],message:'周末游戏特惠活动已开启，欢迎前往商城查看。',time:'2026/12/08 10:30:00',sentAt:'2026/12/08 10:30:00',status:'发送成功',successCount:1000,targetCount:1000,sendMode:'即时发送'},
  {name:'老用户专享活动（示例）',audience:'selected',uids:['DEMO1001','DEMO1002','DEMO1003'],fileName:'老用户名单.xlsx',message:'专享活动已开启，欢迎登录商城了解详情。',time:'2026/12/06 15:20:00',sentAt:'2026/12/06 15:20:00',status:'部分失败',successCount:988,targetCount:1000,sendMode:'即时发送'},
  {name:'新游戏上架通知（示例）',audience:'all',uids:[],message:'新游戏现已上架，欢迎前往商城查看。',time:'2026/12/03 11:00:00',sentAt:'2026/12/03 11:00:00',status:'发送失败',successCount:0,targetCount:1000,sendMode:'即时发送'},
  {name:'节日活动预告（示例）',audience:'all',uids:[],message:'节日活动即将开启，欢迎关注。',time:'2026/12/08 09:00:00',status:'待发送',successCount:null,targetCount:null,sendMode:'定时发送',scheduledAt:'2027-01-01T10:00'},
  {name:'游戏活动通知（示例）',audience:'all',uids:[],message:'游戏活动已开启，欢迎查看。',time:'2026/12/08 12:30:00',sentAt:'2026/12/08 12:30:00',status:'发送中',successCount:358,targetCount:1000,sendMode:'即时发送'}
 ];
 const signed=text=>'【YOPLAY】'+String(text||'').replace(/^(?:\s*【YOPLAY】)+\s*/g,'');
 const statusOf=r=>canceledSamples.has(r.name)?'已取消':(r.status&&r.status!=='演示已完成'&&r.status!=='演示已创建'?r.status:'未执行（历史演示）');
 const progressOf=r=>Number.isInteger(r.successCount)&&Number.isInteger(r.targetCount)?`${r.successCount}/${r.targetCount}`:'—';
 const sendTime=r=>r.sendMode==='定时发送'?(r.scheduledAt?r.scheduledAt.replace('T',' ')+'（北京时间）':'—'):(r.sentAt?r.sentAt+'（北京时间）':'—');
 let records=[], importedUids=[],importedFile='', importVersion=0;
 let canceledSamples=new Set();
 try{records=JSON.parse(localStorage.getItem('yoplay-v129-sms-demo')||'[]')}catch{}
 try{canceledSamples=new Set(JSON.parse(localStorage.getItem('yoplay-v129-sms-cancelled-samples-demo')||'[]'))}catch{}
 function render(){
  const rows=[...records,...samples];
  document.querySelector('#content').innerHTML=`<div class="page-head"><div><h1>短信发送管理</h1><p>管理短信发送任务。仅为交互演示，不发送真实短信。</p></div><div class="btn-row"><button class="btn primary" data-sms-create>＋ 新建任务</button></div></div><section class="panel"><div class="panel-title"><h3>发送任务记录</h3><span class="muted">共 ${rows.length} 条</span></div><div class="table-wrap"><table><thead><tr><th>任务名称</th><th>发送对象</th><th>短信内容</th><th>发送方式</th><th>发送时间</th><th>创建时间</th><th>成功数/预计数</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${esc(r.name)}</td><td>${esc(r.audience==='all'?'全部用户':'指定用户（'+r.uids.length+' 个 UID）')}</td><td>${esc(signed(r.message))}</td><td>${esc(r.sendMode||'即时发送')}</td><td>${esc(sendTime(r))}</td><td>${esc(r.time)}</td><td>${esc(progressOf(r))}</td><td>${esc(statusOf(r))}</td><td><button class="link-btn" data-sms-detail="${i}">详情</button>${statusOf(r)==='待发送'?` <button class="link-btn danger" data-sms-cancel-task="${i}">取消发送</button>`:''}</td></tr>`).join('')||'<tr><td colspan="9" class="muted">暂无发送任务，点击右上角「新建任务」创建。</td></tr>'}</tbody></table></div><div class="panel-pad muted">成功数/预计数：分母为本任务锁定的发送人数；未开始发送或人数尚未锁定时显示“—”。状态说明：待发送、发送中、发送成功、部分失败、发送失败、已取消。示例状态和人数为虚构，原型任务不连接发送服务。</div></section>`;
 }
 function create(){
  importedUids=[];importedFile='';importVersion++;
  modal('新建短信发送任务',`<form id="smsSendForm"><div class="form-grid"><label class="field span2"><span>任务名称 *</span><input name="name" required maxlength="60" placeholder="请输入任务名称"></label><label class="field span2"><span>发送对象 *</span><select name="audience"><option value="all">全部用户</option><option value="selected">指定用户</option></select></label><div class="field span2" id="smsUsers" hidden><span>导入用户 UID *</span><div class="coupon-upload"><a class="btn small" href="assets/templates/sms-audience-template.xlsx" download="短信指定用户导入模板.xlsx">下载 Excel 模板</a><input type="file" name="audienceFile" accept=".xlsx" aria-label="上传指定用户 Excel"></div><small>仅支持 .xlsx；UID 从第 2 行起逐行填写，建议设为文本格式。重复 UID 自动去重；最多 10,000 行、5 MB。</small><div id="smsImportResult" class="coupon-import-result" aria-live="polite">尚未导入 UID</div></div><label class="field span2"><span>发送方式 *</span><select name="sendMode"><option value="immediate">即时发送</option><option value="scheduled">定时发送</option></select></label><label class="field span2" id="smsSchedule" hidden><span>发送时间（北京时间） *</span><input type="datetime-local" name="scheduledAt"></label><label class="field span2"><span>短信内容 *</span><textarea name="message" required maxlength="500" rows="5" placeholder="请输入短信内容"></textarea><small>签名【YOPLAY】将自动添加在短信内容开头；无需重复输入。短信模板审核与通道规则待确认。</small></label></div><p id="smsSendError" class="error-msg" role="alert" hidden></p></form>`,`<button class="btn" data-sms-cancel>取消</button><button class="btn primary" type="submit" form="smsSendForm">确认</button>`);
 }
 document.addEventListener('change',async e=>{
  if(e.target.matches('#smsSendForm [name=sendMode]')){const scheduled=e.target.value==='scheduled',field=document.querySelector('#smsSchedule');field.hidden=!scheduled;field.querySelector('input').required=scheduled;return}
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
  const f=new FormData(e.target),name=String(f.get('name')).trim(),message=String(f.get('message')).trim(),audience=f.get('audience'),uids=importedUids.slice(),sendMode=f.get('sendMode'),scheduledAt=String(f.get('scheduledAt')||'');
  if(!name||!message||signed(message)==='【YOPLAY】'||(audience==='selected'&&!uids.length)){const error=document.querySelector('#smsSendError');error.hidden=false;error.textContent='请填写任务名称、短信内容，并上传指定用户模板。';return}
  const error=document.querySelector('#smsSendError');if(sendMode==='scheduled'&&(!scheduledAt||!Number.isFinite(Date.parse(scheduledAt+':00+08:00'))||Date.parse(scheduledAt+':00+08:00')<=Date.now())){error.hidden=false;error.textContent='请选择晚于当前时间的发送时间（北京时间）。';return}
  records.unshift({name,message:signed(message),sendMode:sendMode==='scheduled'?'定时发送':'即时发送',scheduledAt:sendMode==='scheduled'?scheduledAt:'',status:'待发送',audience,uids:audience==='all'?[]:uids,fileName:audience==='all'?'':importedFile,time:new Date().toLocaleString('zh-CN')});localStorage.setItem('yoplay-v129-sms-demo',JSON.stringify(records));e.target.closest('.overlay').remove();render();
 });
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-sms-create]')){create();return}
  const cancelTask=e.target.closest('[data-sms-cancel-task]');if(cancelTask){const index=Number(cancelTask.dataset.smsCancelTask),r=[...records,...samples][index];if(!r||statusOf(r)!=='待发送')return;modal('确认取消发送',`<p>确定取消任务「${esc(r.name)}」？取消后任务状态将变为「已取消」，不会发送短信。</p>`,`<button class="btn" data-action="close">返回</button><button class="btn primary" data-sms-confirm-cancel="${index}">确认取消</button>`);return}
  const confirmCancel=e.target.closest('[data-sms-confirm-cancel]');if(confirmCancel){const index=Number(confirmCancel.dataset.smsConfirmCancel);if(index<records.length){records[index].status='已取消';localStorage.setItem('yoplay-v129-sms-demo',JSON.stringify(records));}else{const r=samples[index-records.length];if(r)canceledSamples.add(r.name);localStorage.setItem('yoplay-v129-sms-cancelled-samples-demo',JSON.stringify([...canceledSamples]));}confirmCancel.closest('.overlay').remove();render();return}
  const cancel=e.target.closest('[data-sms-cancel]');if(cancel){cancel.closest('.overlay').remove();return}
  const b=e.target.closest('[data-sms-detail]');if(!b)return;const r=[...records,...samples][Number(b.dataset.smsDetail)];if(!r)return;
  const input=(label,value,extra='')=>`<label class="field ${extra}"><span>${esc(label)}</span><input readonly value="${esc(value||'—')}"></label>`;
  const audience=r.audience==='all'?'全部用户':`指定用户（${(r.uids||[]).length} 个 UID）`;
  modal('短信发送任务详情',`<div class="form-grid">${input('任务名称',r.name,'span2')}${input('发送对象',audience)}${input('导入文件',r.audience==='all'?'—':(r.fileName||'未记录'))}${input('发送方式',r.sendMode||'即时发送')}${input('发送时间',sendTime(r))}${input('创建时间',r.time)}${input('成功数/预计数',progressOf(r))}${input('状态',statusOf(r))}${r.audience==='selected'?`<label class="field span2"><span>用户 UID</span><textarea readonly rows="3">${esc((r.uids||[]).join('、')||'—')}</textarea></label>`:''}<label class="field span2"><span>短信内容</span><textarea readonly rows="4">${esc(signed(r.message))}</textarea></label></div>`,`<button class="btn" data-action="close">关闭</button>`);

 });
 return {render};
})();
