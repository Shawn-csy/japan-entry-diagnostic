import { calculate } from './calculator.mjs';
const calc = document.querySelector('#calculator');
const application = document.querySelector('#application');
const status = document.querySelector('#application-status');
const results = document.querySelector('#results');
const money = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:0});
const rate = n => Intl.NumberFormat('zh-TW',{maximumFractionDigits:1}).format(n) + '%';
const yen = n => (n < 0 ? '−' : '') + '¥' + money.format(Math.abs(n));
const twd = n => 'NT$' + money.format(n);
function add(parent, tag, content, cls) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.textContent = content;
  parent.append(node);
  return node;
}
function range(values, formatter) {
  const lo = formatter(Math.min(...values));
  const hi = formatter(Math.max(...values));
  return lo === hi ? lo : lo+'～'+hi;
}
function refresh() {
  const input = Object.fromEntries(new FormData(calc));
  results.replaceChildren();
  let v;
  try { v = calculate(input); } catch {
    add(results,'p','有項目缺漏或超出有效範圍，請核對數字。');
    return;
  }
  add(results,'h3','試算結果・非正式報價');
  add(results,'p',input.category+'｜'+money.format(v.qty)+' 件｜'+input.channel+'｜NT$'+v.fx+'／¥，'+(input.fxDate || '未填基準日')+'｜通路抽成 '+rate(v.fee));
  const cols = add(results,'div','','split');
  for (const [label, lane] of [['成品進口',v.finished],['日本分裝',v.bulk]]) {
    const card = add(cols,'article','','panel');
    add(card,'h3',label);
    const dl = add(card,'dl','');
    for (const [key,name] of Object.entries({product:'商品成本',freight:'國際運費',tariff:'假設關稅',extras:'日本倉儲／加工',allocated:'固定費攤提',total:'每件落地成本',gross:'每件毛利',margin:'毛利率'})) {
      const values = lane.detail.map(x=>x[key]);
      add(dl,'dt',name);
      add(dl,'dd',values[0]===null?'未提供日本售價':range(values,key==='margin'?rate:yen));
    }
    if (lane.assumed) add(card,'small','缺運費：示範區間 '+range(lane.freightTwd,twd)+'／件，請換為承運商估價。');
  }
  add(results,'p','分裝每件節省：未攤固定費 '+range(v.delta,yen)+'；按測試量攤提後 '+range(v.atQty,yen)+'（負數表示較貴）。');
  const [lower,upper] = v.breakEven;
  const count = n => money.format(n)+' 件';
  const threshold = v.fixed === 0 && v.delta.every(n => n === 0)
    ? '兩方案每件成本相同，任何正數件量都打平'
    : lower === null ? '這組成本下無法打平' : upper === null ? '有利估計 '+count(lower)+'，保守估計無法打平' : range(v.breakEven,count);
  add(results,'p','分裝成本打平：'+threshold+'。');
  add(results,'p',v.months < 6 ? '保存期偏短：先扣除運輸、通關與通路庫存天數。' : '確認通路要求的剩餘保存期限，試算未扣除在途與庫存時間。');
  add(results,'p',v.price===null?'未填日本售價：請先調查相同規格競品與通路價格，不預填市場價格帶。':'通路後單件收入 '+yen(v.revenue)+'。');
  add(results,'p','未計入消費稅、檢驗、翻譯、包裝改版、廣告、退貨、客服、倉儲最低費或專業顧問費。');
  const carry = add(results,'a','把這份試算帶入診斷申請 →');
  carry.href = '#apply';
  carry.addEventListener('click',()=>{
    application.elements.category.value = input.category;
    application.elements.twPrice.value = input.twPrice;
    application.elements.storage.value = v.months+' 個月（請補保存方式）';
    document.querySelector('#carry').textContent = '已帶入 '+input.category+'／'+v.qty+' 件。分裝打平：'+threshold+'。';
  });
}
calc.addEventListener('submit', e => { e.preventDefault(); refresh(); });
refresh();
const groups = [...application.querySelectorAll('[data-required-group]')];
for(const group of groups){
  group.addEventListener('change',()=>{
    const options = [...group.querySelectorAll('input')];
    if(group.contains(application.querySelector('[value=none]'))) {
      const none = options[0];
      if(document.activeElement===none && none.checked) options.slice(1).forEach(o=>o.checked=false);
      else if(options.slice(1).some(o=>o.checked)) none.checked=false;
    }
    if(options.some(o=>o.checked)) options[0].setCustomValidity('');
    status.textContent='';
  });
}
application.addEventListener('submit',e=>{
  e.preventDefault();
  for(const group of groups){
    const options=[...group.querySelectorAll('input')];
    if(!options.some(o=>o.checked)) {
      options[0].setCustomValidity('這一組請至少選一項。');
      options[0].reportValidity();
      status.textContent='必填資料還未完成。';
      return;
    }
  }
  application.reset();
  document.querySelector('#carry').textContent='尚未帶入成本試算。';
  status.textContent='預覽完成：資料未送出，也沒有保留。正式開放後才會顯示收件方式與回覆時間。';
});
