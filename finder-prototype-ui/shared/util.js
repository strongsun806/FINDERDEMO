// shared/util.js
// 공용 유틸 & 모의데이터 & 간단한 저장소

export const sleep = (ms)=> new Promise(res=>setTimeout(res, ms));
export const now = ()=> new Date();
export const fmt = (d = now())=>{
  const z = (n)=> String(n).padStart(2,'0');
  return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;
};
export const uid = (p='id')=> `${p}_${Math.random().toString(36).slice(2,9)}`;
export const rnd = (min, max)=> Math.random()*(max-min)+min;
export const pick = (arr)=> arr[Math.floor(Math.random()*arr.length)];

export const store = {
  get(key, def){ try{ return JSON.parse(localStorage.getItem(key)) ?? def; }catch(e){ return def; } },
  set(key, val){ localStorage.setItem(key, JSON.stringify(val)); },
  push(key, val){
    const arr = store.get(key, []);
    arr.push(val); store.set(key, arr);
    return arr;
  }
};

// 간단 이벤트 버스
export class Emitter {
  constructor(){ this.map = new Map(); }
  on(evt, fn){ const arr = this.map.get(evt) ?? []; arr.push(fn); this.map.set(evt, arr); return ()=>this.off(evt, fn); }
  off(evt, fn){ const arr = this.map.get(evt) ?? []; this.map.set(evt, arr.filter(f=>f!==fn)); }
  emit(evt, data){ (this.map.get(evt) ?? []).forEach(fn=>fn(data)); }
}

// 해시 (SHA-256)
export async function sha256(str){
  const enc = new TextEncoder().encode(str);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}

// 모의 데이터 생성기
const LINES = ['KLine','BlueSea','HanPacific','NeoOcean'];
const TERMS = ['BCT','HPT','GCT','KKT'];
const FWDS  = ['FWD-A','FWD-B','FWD-C','FWD-D'];

export function mockContainerNo(){
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const prefix = Array.from({length:4},()=>pick(alpha)).join('');
  const num = Math.floor(rnd(1000000, 9999999));
  return `${prefix}${num}`;
}

export function generateTrucks(n=12){
  return Array.from({length:n}, (_,i)=>({
    id: uid('truck'),
    plate: `부산${Math.floor(rnd(1000,9999))}`,
    etaMin: Math.floor(rnd(5,120)),
    weight: Math.floor(rnd(8,35))*100, // 톤수 대략
    fwd: pick(FWDS),
    container: mockContainerNo()
  })).sort((a,b)=>a.etaMin-b.etaMin);
}

export function generateYTs(n=6){
  return Array.from({length:n}, ()=>({
    id: uid('yt'),
    name: `YT-${Math.floor(rnd(100,999))}`,
    load: 0
  }));
}

export function generateShips(n=3){
  return Array.from({length:n}, ()=>({
    id: uid('ship'),
    name: `VSL-${Math.floor(rnd(100,999))}`,
    x: rnd(40, 460),
    y: rnd(40, 260),
    vx: rnd(-0.4, 0.4),
    vy: rnd(-0.2, 0.2)
  }));
}

export function generateWorkers(n=10){
  return Array.from({length:n}, ()=>({
    id: uid('wk'),
    role: pick(['크레인','체커','안전','신호']),
    status: pick(['대기','작업중','점검']),
  }));
}

// Port Scrap용 요율 모의 계산
export function calcRate({line, terminal, fwd, cn}){
  // 아주 단순한 표준화 룰: 기본료 + 터미널료 + 선사료 + 야간/혼잡 가산
  const base = 35000;
  const termFee = {BCT:9000, HPT:12000, GCT:11000, KKT:8000}[terminal] ?? 10000;
  const lineFee = {KLine:7000, BlueSea:6000, HanPacific:6500, NeoOcean:7500}[line] ?? 6000;
  const fwdDisc = { 'FWD-A':-2000, 'FWD-B':-1000, 'FWD-C':0, 'FWD-D':500 }[fwd] ?? 0;
  const nightSurcharge = (new Date().getHours() >= 20 || new Date().getHours() < 6) ? 4000 : 0;
  const congestion = Math.floor(rnd(0, 2)) ? 3000 : 0;
  const total = base + termFee + lineFee + fwdDisc + nightSurcharge + congestion;
  return { items: [
    {name:'기본료', amount: base},
    {name:'터미널료', amount: termFee},
    {name:'선사료', amount: lineFee},
    {name:'포워더 할인/가산', amount: fwdDisc},
    {name:'야간/주말 가산', amount: nightSurcharge},
    {name:'혼잡 가산', amount: congestion}
  ], total, cn };
}

// 결제 처리 모의
export async function processPayment({cn, amount, method}){
  await sleep(600);
  const tx = {
    id: uid('tx'),
    type: 'PAYMENT',
    cn, amount, method,
    ts: fmt(),
  };
  store.push('ledger', tx);
  store.set(`paid:${cn}`, true);
  return tx;
}

// 해제 승인 모의
export async function autoRelease({cn}){
  await sleep(500);
  const ok = store.get(`paid:${cn}`, false);
  const tx = {
    id: uid('tx'),
    type: ok ? 'RELEASE_OK' : 'RELEASE_FAIL',
    cn,
    ts: fmt(),
    reason: ok ? '결제 확인' : '결제 미확인'
  };
  store.push('ledger', tx);
  return tx;
}