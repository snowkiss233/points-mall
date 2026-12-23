/* 商品管理 -> 库存记录（基于 t_mall_source_out_storage_detail 出库记录表，按 business_type 扩展活动出库枚举） */
const INVENTORY_RECORD_KEYS={
 inventoryRecords:{name:'库存记录',path:'/product/inventoryRecords'}
};
Object.entries(INVENTORY_RECORD_KEYS).forEach(([key,cfg])=>{
 ROUTES[key]=cfg.path;
 SCHEMA[key]={
  name:cfg.name,
  desc:'查询商品库存出库流水（涵盖正常订单、采购业务及福袋/任务/抽奖等活动出库调用）。'
 };
});
(()=>{
 const grp=GROUPS.find(g=>g[0]==='商品管理');
 if(grp&&!grp[1].includes('inventoryRecords')){
  const idx=grp[1].indexOf('products');
  if(idx>=0)grp[1].splice(idx+1,0,'inventoryRecords');
  else grp[1].push('inventoryRecords');
 }
})();

const InventoryRecords=(()=>{
 const BUSINESS_TYPES=[
  {value:0,label:'正常业务（商城订单）',short:'正常业务',tone:'good'},
  {value:1,label:'采购业务',short:'采购业务',tone:'muted'},
  {value:2,label:'福袋活动',short:'福袋活动',tone:'info'},
  {value:3,label:'任务活动',short:'任务活动',tone:'warn'},
  {value:4,label:'抽奖活动',short:'抽奖活动',tone:'info'}
 ];
 const OUT_STORAGE_TYPES=[
  {value:0,label:'已出售'},
  {value:1,label:'导出'}
 ];
 const PRODUCT_TYPES=['独立商品','组合商品'];
 const FULFILLMENT_TYPES=['CDK','账号','接口充值'];
 const now=()=>new Date().toISOString().slice(0,19).replace('T',' ');

 function sampleRows(){
  return [
   {
    id:481,flow_id:'90261223000101',storage_id:1024,batch_id:101,goods_source_id:3001,goods_name:'黑神话：悟空 标准版',
    out_storage_time:'2026-12-23 10:08:12',business_type:0,out_storage_type:0,
    out_order_no:'202612231008120001',plat_order_id:'YP-ORD-20261223-0001',
    product_type:'独立商品',fulfillment_type:'CDK'
   },
   {
    id:482,flow_id:'90261223000102',storage_id:1088,batch_id:102,goods_source_id:3002,goods_name:'战争雷霆-T29礼包',
    out_storage_time:'2026-12-23 10:15:32',business_type:3,out_storage_type:0,
    out_order_no:'202612231015320003',plat_order_id:'TR-DEMO-001',
    product_type:'独立商品',fulfillment_type:'CDK'
   },
   {
    id:483,flow_id:'90261223000103',storage_id:1105,batch_id:103,goods_source_id:3004,goods_name:'黑神话：悟空 豪华版',
    out_storage_time:'2026-12-23 10:22:09',business_type:4,out_storage_type:0,
    out_order_no:'202612231022090004',plat_order_id:'LR-DEMO-001',
    product_type:'独立商品',fulfillment_type:'CDK'
   },
   {
    id:484,flow_id:'90261223000104',storage_id:1150,batch_id:105,goods_source_id:3010,goods_name:'雷神加速器 24 小时（可暂停时长）',
    out_storage_time:'2026-12-23 10:35:40',business_type:4,out_storage_type:0,
    out_order_no:'202612231035400008',plat_order_id:'LR-DEMO-002',
    product_type:'独立商品',fulfillment_type:'接口充值'
   },
   {
    id:485,flow_id:'90261223000105',storage_id:1202,batch_id:108,goods_source_id:3006,goods_name:'赛博朋克 2077 终极版（组合包）',
    out_storage_time:'2026-12-23 11:02:18',business_type:2,out_storage_type:0,
    out_order_no:'202612231102180012',plat_order_id:'FB-ORD-20261223-0012',
    product_type:'组合商品',fulfillment_type:'账号'
   },
   {
    id:486,flow_id:'90261223000106',storage_id:1260,batch_id:110,goods_source_id:3001,goods_name:'黑神话：悟空 标准版',
    out_storage_time:'2026-12-23 11:18:55',business_type:1,out_storage_type:1,
    out_order_no:'202612231118550099',plat_order_id:'PO-20261223-0099',
    product_type:'独立商品',fulfillment_type:'CDK'
   }
  ];
 }

 function ensureMenu(db){
  const parent=(db.permissions||[]).find(r=>r['菜单类型']==='一级菜单'&&r['权限名称']==='商品管理');
  if(!parent)return;
  let row=db.permissions.find(item=>item['路径']===INVENTORY_RECORD_KEYS.inventoryRecords.path);
  if(!row){
   row={uid:'perm-inventoryRecords','权限名称':'库存记录','菜单类型':'子菜单','父级菜单':'商品管理','组件':'inventoryRecords','路径':INVENTORY_RECORD_KEYS.inventoryRecords.path,'状态':'启用','创建时间':now(),refs:{'父级菜单':parent.uid}};
   db.permissions.push(row);
  }
  for(const role of (db.roles||[]).filter(r=>['管理员','平台运营'].includes(r['角色名称']))){
   db.rolePermissions[role.uid]=[...new Set([...(db.rolePermissions[role.uid]||[]),parent.uid,row.uid])];
  }
 }

 function seed(db){
  db.inventoryOutRecords||=[];
  if(!db.inventoryOutRecords.length)db.inventoryOutRecords.push(...sampleRows());
  ensureMenu(db);
 }

 return {BUSINESS_TYPES,OUT_STORAGE_TYPES,PRODUCT_TYPES,FULFILLMENT_TYPES,seed,upgrade:seed};
})();

const InventoryRecordsUI=(()=>{
 const h=s=>esc(s);
 let q='',bizF='',outTypeF='',prodTypeF='',fulfillF='',dateStart='',dateEnd='';
 const rowsData=()=>db.inventoryOutRecords||[];
 const bizInfo=v=>InventoryRecords.BUSINESS_TYPES.find(x=>x.value===Number(v))||{label:String(v),short:String(v),tone:'muted'};
 const outTypeLabel=v=>InventoryRecords.OUT_STORAGE_TYPES.find(x=>x.value===Number(v))?.label||String(v);
 const resolveProductType=r=>r.product_type||(Number(r.id)===485?'组合商品':'独立商品');
 const resolveFulfillmentType=r=>{
  if(r.fulfillment_type)return r.fulfillment_type;
  if(Number(r.id)===484)return '接口充值';
  if(Number(r.card_password_type)===2)return '账号';
  return 'CDK';
 };

 function render(){
  const list=rowsData().filter(r=>{
   if(bizF!==''&&Number(r.business_type)!==Number(bizF))return false;
   if(outTypeF!==''&&Number(r.out_storage_type)!==Number(outTypeF))return false;
   if(prodTypeF!==''&&resolveProductType(r)!==prodTypeF)return false;
   if(fulfillF!==''&&resolveFulfillmentType(r)!==fulfillF)return false;
   if(dateStart&&String(r.out_storage_time).slice(0,10)<dateStart)return false;
   if(dateEnd&&String(r.out_storage_time).slice(0,10)>dateEnd)return false;
   if(q){
    const hay=`${r.id} ${r.flow_id} ${r.out_order_no} ${r.plat_order_id} ${r.goods_source_id} ${r.batch_id} ${r.goods_name}`.toLowerCase();
    if(!hay.includes(q.toLowerCase()))return false;
   }
   return true;
  });

  $('#content').innerHTML=`
   <div class="page-head">
    <div><h1>库存记录</h1><p>查询各业务调用库存服务的商品出库明细。</p></div>
   </div>
   <section class="panel activity-filter">
    <label class="field"><span>业务类型</span><select data-inv-f="biz"><option value="">全部业务类型</option>${InventoryRecords.BUSINESS_TYPES.map(b=>`<option value="${b.value}" ${bizF===String(b.value)?'selected':''}>${b.value} - ${h(b.label)}</option>`).join('')}</select></label>
    <label class="field"><span>出库类型</span><select data-inv-f="outType"><option value="">全部</option>${InventoryRecords.OUT_STORAGE_TYPES.map(o=>`<option value="${o.value}" ${outTypeF===String(o.value)?'selected':''}>${o.value} - ${h(o.label)}</option>`).join('')}</select></label>
    <label class="field"><span>商品类型</span><select data-inv-f="prodType"><option value="">全部</option>${InventoryRecords.PRODUCT_TYPES.map(p=>`<option value="${h(p)}" ${prodTypeF===p?'selected':''}>${h(p)}</option>`).join('')}</select></label>
    <label class="field"><span>履约方式</span><select data-inv-f="fulfill"><option value="">全部</option>${InventoryRecords.FULFILLMENT_TYPES.map(f=>`<option value="${h(f)}" ${fulfillF===f?'selected':''}>${h(f)}</option>`).join('')}</select></label>
    <label class="field"><span>单号 / 流水 / 货源</span><input data-inv-q value="${h(q)}" placeholder="出库订单号 / 平台单号 / 流水ID / 商品"></label>
    <label class="field"><span>出库日期起</span><input type="date" data-inv-f="dateStart" value="${h(dateStart)}"></label>
    <label class="field"><span>出库日期止</span><input type="date" data-inv-f="dateEnd" value="${h(dateEnd)}"></label>
    <button class="btn" data-inv="reset">重置</button>
   </section>
   <section class="panel">
    <div class="panel-title"><h3>商品出库记录</h3><span class="muted">共 ${list.length} 条</span></div>
    <div class="table-wrap">
     <table>
      <thead>
       <tr>
        <th>出库 ID / 流水 ID</th>
        <th>业务类型</th>
        <th>出库类型</th>
        <th>出库订单号 / 平台单号</th>
        <th>货源 / 批次</th>
        <th>商品类型</th>
        <th>履约方式</th>
        <th>出库时间</th>
       </tr>
      </thead>
      <tbody>
       ${list.map(r=>{
        const biz=bizInfo(r.business_type);
        return `<tr>
         <td><strong>#${h(r.id)}</strong><small class="muted" style="display:block">${h(r.flow_id)}</small></td>
         <td><span class="badge ${biz.tone}">${h(biz.short)}</span></td>
         <td>${h(outTypeLabel(r.out_storage_type))}</td>
         <td><strong>${h(r.out_order_no||'—')}</strong><small class="muted" style="display:block">${h(r.plat_order_id||'—')}</small></td>
         <td><strong>${h(r.goods_name||'货源 '+r.goods_source_id)}</strong><small class="muted" style="display:block">货源 ${h(r.goods_source_id)} · 批次 ${h(r.batch_id)}</small></td>
         <td>${h(resolveProductType(r))}</td>
         <td>${h(resolveFulfillmentType(r))}</td>
         <td>${h(r.out_storage_time)}</td>
        </tr>`;
       }).join('')||'<tr><td colspan="8" class="empty">暂无符合条件的库存出库记录</td></tr>'}
      </tbody>
     </table>
    </div>
   </section>`;
 }

 document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-inv]');if(!btn)return;
  e.preventDefault();
  if(btn.dataset.inv==='reset'){q='';bizF='';outTypeF='';prodTypeF='';fulfillF='';dateStart='';dateEnd='';return render();}
 });
 document.addEventListener('input',e=>{
  if(e.target.matches('[data-inv-q]')){q=e.target.value;const pos=e.target.selectionStart;render();const el=$('[data-inv-q]');el?.focus();el?.setSelectionRange(pos,pos);}
 });
 document.addEventListener('change',e=>{
  const f=e.target.dataset?.invF;if(!f)return;
  if(f==='biz')bizF=e.target.value;
  else if(f==='outType')outTypeF=e.target.value;
  else if(f==='prodType')prodTypeF=e.target.value;
  else if(f==='fulfill')fulfillF=e.target.value;
  else if(f==='dateStart')dateStart=e.target.value;
  else if(f==='dateEnd')dateEnd=e.target.value;
  render();
 });

 return {render};
})();
