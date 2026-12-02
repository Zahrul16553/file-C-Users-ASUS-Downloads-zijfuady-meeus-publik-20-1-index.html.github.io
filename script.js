// ===== PENGATURAN: UBAH DI SINI =====
const SUDUT = { maghrib:-1, isya:-18, subuh:-20, terbit:-1, dhuha:4.5 };   // tinggi matahari (derajat)
const IHTIYAT = 2;          // menit
const KOREKSI_DZUHUR = 1;   // menit, di luar ihtiyat
const JEDA_IMSAK = 10;      // menit sebelum Subuh
const BAYANGAN_ASHAR = 1;   // 1 = Syafi'i, 2 = Hanafi
const AWAL_RAMADAN = [2027, 2, 8];   // [tahun, bulan, tanggal], perkiraan
const HARI_RAMADAN = 30;
const GPS_OTOMATIS = true;   // false = GPS hanya lewat tombol
// ====================================

// ----- 1. Fungsi trigonometri dalam derajat -----
const R_=Math.PI/180,sin=x=>Math.sin(x*R_),cos=x=>Math.cos(x*R_),tan=x=>Math.tan(x*R_),
asin=x=>Math.asin(x)/R_,acos=x=>Math.acos(x)/R_,atan=x=>Math.atan(x)/R_,mod=x=>((x%360)+360)%360;

// ----- 2. Posisi matahari (Meeus Bab 7, 25, 28) -----
function solar(Y,M,D){
  const UT=5;let y=Y,m=M;if(m<=2){y--;m+=12}
  const Dh=D+UT/24,A=Math.trunc(y/100),B=2-A+Math.trunc(A/4);
  const JD=Math.trunc(365.25*(y+4716))+Math.trunc(30.6001*(m+1))+Dh+B-1524.5;
  const T=(JD-2451545)/36525;
  const L0=mod(280.46646+36000.76983*T+0.0003032*T**2);
  const Ms=mod(357.52911+35999.05029*T-0.0001537*T**2);
  const e=0.016708634-0.000042037*T-0.0000001267*T**2;
  const C=(1.914602-0.004817*T-0.000014*T**2)*sin(Ms)+(0.019993-0.000101*T)*sin(2*Ms)+0.000289*sin(3*Ms);
  const O=L0+C,v=Ms+C,Rs=(1.000001018*(1-e**2))/(1+e*cos(v));
  const Om=mod(125.04-1934.136*T),Lam=mod(O-0.00569-0.00478*sin(Om));
  const e0=23+26/60+21.448/3600-46.815/3600*T-0.00059/3600*T**2+0.001813/3600*T**3;
  const Eps=e0+0.00256*cos(Om);
  const Alpha=mod(Math.atan2(cos(Eps)*sin(Lam),cos(Lam))/R_);
  const dec=asin(sin(e0)*sin(Lam));
  const Om1=mod(125.04452-1934.136261*T+0.0020708*T**2+T**3/4500000);
  const L=mod(280.4665+36000.7698*T),L1=mod(218.3165+481267.8813*T);
  const nut=(-17.20/3600)*sin(Om1)+(-1.32/3600)*sin(2*L)+(-0.23/3600)*sin(2*L1)+(0.21/3600)*sin(2*Om1);
  const tau=T/10;
  const L2=mod(280.4664567+360007.6982779*tau+0.03032028*tau**2+tau**3/49931-tau**4/15300-tau**5/2000000);
  const E1=L2-0.0057183-Alpha+nut*cos(Eps),E2=mod(E1+180)-180;
  return{Dh,A,B,JD,T,L0,Ms,e,C,O,v,Rs,Om,Lam,e0,Eps,Alpha,dec,Om1,L,L1,nut,tau,L2,E1,E2,eot:E2/15};
}
// ----- 3. Waktu shalat -----
function prayer(Y,M,D,lat,lon,tz){
  const s=solar(Y,M,D),mp=12-s.eot+(tz*15-lon)/15;
  const ha=h=>acos(-tan(lat)*tan(s.dec)+sin(h)/cos(lat)/cos(s.dec));
  const ZM=Math.abs(s.dec-lat),hA=atan(1/(tan(ZM)+BAYANGAN_ASHAR));
  const H={ashar:hA,...SUDUT},P={},t={};
  for(const k in H){P[k]=ha(H[k]);t[k]=P[k]/15}
  const i=IHTIYAT/60;
  const w={subuh:mp-t.subuh+i,terbit:mp-t.terbit-i,dhuha:mp-t.dhuha+i,dzuhur:mp+KOREKSI_DZUHUR/60+i,ashar:mp+t.ashar+i,maghrib:mp+t.maghrib+i,isya:mp+t.isya+i};
  w.imsak=w.subuh-JEDA_IMSAK/60;
  return{s,mp,ZM,H,P,t,w};
}

// ----- 4. Format jam dan sudut -----
const p2=n=>String(n).padStart(2,'0');
function hm(j,down){if(!isFinite(j))return'—';let m=down?Math.floor(j*60+1e-9):Math.ceil(j*60-1e-9);m=((m%1440)+1440)%1440;return p2(m/60|0)+':'+p2(m%60)}
function hms(j){if(!isFinite(j))return'—';const t=Math.round(Math.abs(j)*3600);return(j<0?'-':'')+p2(t/3600|0)+':'+p2((t/60|0)%60)+':'+p2(t%60)}
function dms(x){if(!isFinite(x))return'—';const t=Math.round(Math.abs(x)*360000);return(x<0?'-':'')+Math.floor(t/360000)+'° '+Math.floor(t/6000)%60+"' "+((t%6000)/100).toFixed(2)+'"'}
function mds(m){const a=Math.abs(m);return(m<0?'-':'+')+Math.floor(a)+'m '+(a%1*60).toFixed(2)+'s'}

const ORDER=[['imsak','Imsak'],['subuh','Subuh'],['terbit','Terbit'],['dhuha','Dhuha'],['dzuhur','Dzuhur'],['ashar','Ashar'],['maghrib','Maghrib'],['isya','Isya']];
// UBAH: daftar kota [nama, lintang, bujur, zona]. Baris pertama = lokasi awal.
const CITIES=[['Titik awal perhitungan (Ungaran dan sekitarnya)',-7.13505,110.40876388889,7],['Jakarta',-6.1754,106.8272,7],['Bandung',-6.9175,107.6191,7],['Semarang',-6.9932,110.4203,7],['Yogyakarta',-7.7956,110.3695,7],['Surabaya',-7.2575,112.7521,7],['Banda Aceh',5.5483,95.3238,7],['Medan',3.5952,98.6722,7],['Pontianak',-0.0263,109.3425,7],['Denpasar',-8.6705,115.2126,8],['Makassar',-5.1477,119.4327,8],['Jayapura',-2.5916,140.669,9]];
const $=id=>document.getElementById(id);
const store={get(){try{return JSON.parse(localStorage.getItem('zfm'))}catch(e){return null}},set(v){try{localStorage.setItem('zfm',JSON.stringify(v))}catch(e){}}};
let loc={name:CITIES[0][0],lat:CITIES[0][1],lon:CITIES[0][2],zone:'auto'};
const saved=store.get();if(saved&&isFinite(saved.lat)&&isFinite(saved.lon))loc=saved;

const tzOf=()=>loc.zone==='auto'?(loc.lon<112.5?7:loc.lon<127.5?8:9):+loc.zone;
const zn=()=>({7:'WIB',8:'WITA',9:'WIT'})[tzOf()];
const parts=d=>[d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate()];
const iso=d=>d.toISOString().slice(0,10);
const nowLocal=()=>new Date(Date.now()+tzOf()*3600000);
const long=d=>d.toLocaleDateString('id-ID',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
let date=new Date(iso(nowLocal())+'T00:00:00Z');
const calc=d=>prayer(...parts(d),loc.lat,loc.lon,tzOf());

// ----- 5. Diagram matahari -----
function diagram(r){
  const alt=h=>asin(sin(loc.lat)*sin(r.s.dec)+cos(loc.lat)*cos(r.s.dec)*cos(15*(h-r.mp)));
  const X=h=>20+h/24*960,Y=a=>115-a*1.05;
  let d='';for(let i=0;i<=192;i++){const h=i/8;d+=(i?'L':'M')+X(h).toFixed(1)+' '+Y(alt(h)).toFixed(1)}
  let o=`<line x1="20" x2="980" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--skymute)" stroke-opacity=".5"/><text x="20" y="${Y(0)-6}">ufuk</text><path d="${d}" fill="none" stroke="var(--gold)" stroke-width="1.6"/>`;
  [['subuh','Subuh'],['terbit','Terbit'],['dzuhur','Dzuhur'],['ashar','Ashar'],['maghrib','Maghrib'],['isya','Isya']].forEach(([k,n])=>{
    const h=r.w[k];if(!isFinite(h))return;const x=X(h),y=Y(alt(h)),up=k==='dzuhur'||k==='ashar';
    const ty=up?y-12:(k==='terbit'||k==='maghrib'?y-12:y+20),dx=k==='terbit'?-24:k==='maghrib'?24:0;
    o+=`<circle cx="${x}" cy="${y}" r="4" fill="var(--skyink)"/><text x="${x+dx}" y="${Math.max(11,ty)}" text-anchor="middle">${n}</text>`});
  $('sun').innerHTML=o;
}
// ----- 6. Menampilkan data ke halaman -----
function monthDays(){
  if($('period').value==='ramadan')return Array.from({length:HARI_RAMADAN},(_,i)=>new Date(Date.UTC(AWAL_RAMADAN[0],AWAL_RAMADAN[1]-1,AWAL_RAMADAN[2]+i)));
  const[y,m]=parts(date),n=new Date(Date.UTC(y,m,0)).getUTCDate();
  return Array.from({length:n},(_,i)=>new Date(Date.UTC(y,m-1,i+1)));
}
function dl(el,rows){el.textContent='';rows.forEach(([k,v])=>{const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=v;el.append(a,b)})}

function render(){
  const r=calc(date),s=r.s,z=zn();
  $('date').value=iso(date);
  $('meta').textContent=`${loc.name} · ${dms(loc.lat)}, ${dms(loc.lon)} · ${z}`;
  diagram(r);
  $('hTitle').textContent=long(date);
  $('hNote').textContent=`Waktu dalam ${z}, sudah termasuk ihtiyat.`;
  const n=nowLocal(),isToday=iso(n)===iso(date),h=n.getUTCHours()+n.getUTCMinutes()/60;
  const nx=isToday?ORDER.find(([k])=>r.w[k]>h):null;
  $('times').innerHTML=ORDER.map(([k,l])=>`<li class="${nx&&nx[0]===k?'next':''}"><span>${l}${nx&&nx[0]===k?'<small>berikutnya</small>':''}</span><b>${hm(r.w[k],k==='terbit')}</b></li>`).join('');

  const ram=$('period').value==='ramadan';
  $('iTitle').textContent=ram?'Imsakiyah Ramadan 1448 H':'Imsakiyah '+date.toLocaleDateString('id-ID',{timeZone:'UTC',month:'long',year:'numeric'});
  $('iNote').textContent=`${loc.name}, ${z}.`+(ram?' Tanggal Ramadan di sini adalah perkiraan. Awal dan akhir Ramadan mengikuti penetapan resmi.':'');
  $('tbl').innerHTML=`<thead><tr><th>${ram?'Ramadan / Tanggal':'Tanggal'}</th>${ORDER.map(o=>`<th>${o[1]}</th>`).join('')}</tr></thead><tbody>`+monthDays().map((d,i)=>{const w=calc(d).w;return`<tr class="${iso(d)===iso(date)?'sel':''}"><td>${ram?(i+1)+' · ':''}${d.toLocaleDateString('id-ID',{timeZone:'UTC',weekday:'short',day:'2-digit',month:'short'})}</td>${ORDER.map(([k])=>`<td>${hm(w[k],k==='terbit')}</td>`).join('')}</tr>`}).join('')+'</tbody>';

  $('pNote').textContent=`Algoritma Jean Meeus, Astronomical Algorithms. Data matahari untuk ${long(date)} pukul 05:00 UT.`;
  const groups=[
   ['Julian Day (Bab 7)',[['D + UT/24',s.Dh.toFixed(6)],['A',s.A],['B',s.B],['JD pukul 05:00 UT',s.JD.toFixed(6)],['T (abad Julian)',s.T.toFixed(12)]]],
   ['Deklinasi matahari (Bab 25)',[['L0',dms(s.L0)],['Anomali rata-rata M',dms(s.Ms)],['Eksentrisitas e',s.e.toFixed(9)],['Persamaan pusat C',dms(s.C)],['Bujur geometris',dms(mod(s.O))],['Anomali sejati v',dms(mod(s.v))],['Jarak R (AU)',s.Rs.toFixed(9)],['Omega',dms(s.Om)],['Bujur tampak λ',dms(s.Lam)],['ε0',dms(s.e0)],['ε terkoreksi',dms(s.Eps)],['Asensio rekta α',dms(s.Alpha)],['Deklinasi tampak δ',dms(s.dec)]]],
   ['Equation of Time (Bab 28)',[['Omega 1',dms(s.Om1)],['L',dms(s.L)],["L'",dms(s.L1)],['Nutasi Δψ',dms(s.nut)],['τ',s.tau.toFixed(12)],['L2',dms(s.L2)],['EoT 1',dms(s.E1)],['EoT 2',dms(s.E2)],['EoT',mds(s.E2*4)]]],
   ['Dzuhur',[['Meridian Pass',hms(r.mp)],['Koreksi',`+${KOREKSI_DZUHUR}m, ihtiyat +${IHTIYAT}m`],['Waktu',hms(r.w.dzuhur)]]]];
  [['ashar','Ashar'],['maghrib','Maghrib'],['isya','Isya'],['subuh','Subuh'],['terbit','Terbit'],['dhuha','Dhuha']].forEach(([k,l])=>{
    const rows=k==='ashar'?[['ZM',dms(r.ZM)]]:[];
    rows.push(['Tinggi matahari h',dms(r.H[k])],['Sudut waktu',dms(r.P[k])],['t (jam)',hms(r.t[k])],['Ihtiyat',(k==='terbit'?'-':'+')+IHTIYAT+'m'],['Waktu',hms(r.w[k])]);groups.push([l,rows])});
  groups.push(['Imsak',[['Rumus',`Subuh − ${JEDA_IMSAK}m`],['Waktu',hms(r.w.imsak)]]]);
  $('calc').innerHTML='';groups.forEach(([t,rows])=>{const b=document.createElement('div');b.className='box';b.innerHTML=`<h3>${t}</h3><dl></dl>`;dl(b.lastChild,rows);$('calc').append(b)});

  dl($('coord'),[['Lokasi',loc.name],['Lintang',`${loc.lat} (${dms(loc.lat)})`],['Bujur',`${loc.lon} (${dms(loc.lon)})`],['Zona',`${z}, UTC+${tzOf()}`],['Bujur zona',tzOf()*15+'°']]);
}
function fill(){$('name').value=loc.name;$('lat').value=loc.lat;$('lon').value=loc.lon;$('zone').value=loc.zone;$('city').value=CITIES.findIndex(c=>c[0]===loc.name)}
$('city').innerHTML='<option value="-1">Isi sendiri</option>'+CITIES.map((c,i)=>`<option value="${i}">${c[0]}</option>`).join('');
$('city').onchange=e=>{const c=CITIES[e.target.value];if(!c)return;loc={name:c[0],lat:c[1],lon:c[2],zone:String(c[3])};fill();$('err').textContent='';chooseManual();render()};
// ----- 7. Tombol dan isian -----
['name','lat','lon','zone'].forEach(id=>$(id).onchange=()=>{
  const a=parseFloat($('lat').value),o=parseFloat($('lon').value);
  if(!(Math.abs(a)<=60&&o>=95&&o<=141.1)){$('err').textContent='Isi lintang antara -60 dan 60, bujur antara 95 dan 141 (wilayah zona WIB, WITA, WIT).';return}
  $('err').textContent='';loc={name:$('name').value.trim().replace(/[<>&]/g,'')||'Lokasi saya',lat:a,lon:o,zone:$('zone').value};$('city').value=-1;chooseManual();render()});
$('date').onchange=e=>{const d=new Date(e.target.value+'T00:00:00Z');if(!isNaN(d)&&d.getUTCFullYear()>=1900&&d.getUTCFullYear()<=2100){date=d;render()}};
const shift=n=>{date=new Date(+date+n*86400000);render()};
$('prev').onclick=()=>shift(-1);$('next').onclick=()=>shift(1);
$('today').onclick=()=>{date=new Date(iso(nowLocal())+'T00:00:00Z');render()};
$('period').onchange=render;
$('copy').onclick=()=>{const t=$('iTitle').textContent+'\n'+$('iNote').textContent+'\n'+[...$('tbl').rows].map(r=>[...r.cells].map(c=>c.textContent).join('\t')).join('\n');
  const fail=()=>{const g=getSelection();g.selectAllChildren($('tbl'));$('copied').textContent='Tabel sudah dipilih, salin manual.'};
  try{navigator.clipboard.writeText(t).then(()=>$('copied').textContent='Tabel disalin',fail)}catch(e){fail()}};
function tab(t){document.querySelectorAll('nav button').forEach(b=>{const on=b.dataset.t===t;b.setAttribute('aria-selected',on);$(b.dataset.t).hidden=!on})}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.t));
// ----- 8. Hitung mundur -----
function tick(){
  const n=nowLocal(),today=new Date(iso(n)+'T00:00:00Z');
  const h=n.getUTCHours()+n.getUTCMinutes()/60+n.getUTCSeconds()/3600;
  // Memakai waktu yang sudah dibulatkan, sama dengan yang tampil di jadwal
  const at=(w,k)=>k==='terbit'?Math.floor(w[k]*60+1e-9)/60:Math.ceil(w[k]*60-1e-9)/60;
  let w=calc(today).w,item=ORDER.find(([k])=>at(w,k)>h),add=0;
  if(!item){w=calc(new Date(+today+86400000)).w;item=ORDER[0];add=24}
  const sisa=at(w,item[0])+add-h;
  $('nextName').textContent=`Menuju ${item[1]} · ${hm(w[item[0]],item[0]==='terbit')} ${zn()}`;
  $('countdown').textContent=hms(sisa);
}

// ----- 9. Deteksi lokasi otomatis (GPS) -----
// Hanya berjalan di alamat https atau localhost, dan setelah pengguna mengizinkan.
let request=0;
function chooseManual(){request++;loc.manual=true;store.set(loc);$('gpsStatus').textContent='Memakai lokasi pilihan Anda.';tick()}
function detect(){
  const status=t=>$('gpsStatus').textContent=t;
  const gagal='GPS tidak tersedia. Pilih kota di menu Data Koordinat.';
  if(!navigator.geolocation){status(gagal);return}
  const id=++request;
  status('Mencari lokasi...');
  navigator.geolocation.getCurrentPosition(pos=>{
    if(id!==request)return;   // pengguna sudah memilih lokasi lain
    const lat=+pos.coords.latitude.toFixed(6),lon=+pos.coords.longitude.toFixed(6);
    if(!(lat>=-11.5&&lat<=6.5&&lon>=95&&lon<=141.1)){status('Lokasi di luar Indonesia. Jadwal tidak diubah.');return}
    // Pakai zona perangkat jika WIB/WITA/WIT, selain itu tebak dari bujur
    const dev=-new Date().getTimezoneOffset()/60;
    loc={name:'Lokasi GPS Anda',lat,lon,zone:[7,8,9].includes(dev)?String(dev):'auto'};
    store.set(loc);fill();render();tick();
    status(`Lokasi terdeteksi, akurasi sekitar ${Math.round(pos.coords.accuracy)} m.`);
  },err=>{if(id===request)status(err.code===1?'Izin lokasi ditolak atau diblokir. Pilih kota di menu Data Koordinat.':gagal)},
  {enableHighAccuracy:true,timeout:15000,maximumAge:300000});
}
$('gps').onclick=detect;

tab('harian');fill();render();tick();
setInterval(tick,1000);setInterval(render,60000);
if(GPS_OTOMATIS&&!loc.manual)detect();
