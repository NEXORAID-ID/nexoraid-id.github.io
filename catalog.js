export const categories = {
  all: 'Semua', gaming: 'Gaming', accounts: 'Akun Game',
  software: 'Software', mobile: 'Mobile', seller: 'Mitra'
};

export const PAGE_SIZE = 9;
export const HOME_FEATURED_IDS=Object.freeze(['gta-nexo-spark','akun-game-premium','windows-license','custom-rom']);
// The original 22 heist SKUs predate parent_id. Keep their IDs and prices intact.
export function catalogParentId(service){return service.parent_id||(/^gta-heist-(login|mabar)-(1|5|10|20|30|40|50|80|100|120|150)$/.test(service.id)?'gta-heist':null);}
// Navigation-only taxonomy derived from existing canonical IDs; never changes price or order eligibility.
export const subcategories=Object.freeze({gaming:Object.freeze({'gta-bundles':'GTA V — Paket','gta-heists':'GTA V — Heist','gta-progress':'GTA V — Rank & unlock','gta-assets':'GTA V — Properti & kendaraan','gta-other':'GTA V — Layanan lain','game-rental':'Rental & lisensi game','game-topup':'Top up','game-other':'Game lainnya'}),software:Object.freeze({'pc-tools':'Optimasi & aplikasi PC','licenses':'Lisensi Windows & Office','coding':'Jasa coding','vpn':'VPN','digital-software':'Layanan digital lain'}),mobile:Object.freeze({'device':'Perangkat & sistem operasi','mobile-games':'Layanan game mobile','mobile-other':'Layanan mobile lainnya'}),accounts:Object.freeze({'game-accounts':'Akun game'}),seller:Object.freeze({'seller-join':'Pendaftaran mitra'})});
export function catalogSubcategory(s){const id=catalogParentId(s)||s.id;switch(s.category){case 'gaming':if(id==='gta-heist')return 'gta-heists';if(/^gta-(nexo|raid)/.test(id))return 'gta-bundles';if(/^gta-(rank|stats|unlock|cosmetic)$/.test(id))return 'gta-progress';if(/^gta-(property|business|luxury|vehicles)$/.test(id))return 'gta-assets';if(id.startsWith('gta-')||id==='rockstar-2fa-recovery')return 'gta-other';if(id.startsWith('cherax'))return 'game-rental';if(id.startsWith('top-up'))return 'game-topup';return 'game-other';case 'software':if(['optiwindows','hyperboostx'].includes(id))return 'pc-tools';if(/^(windows|office)/.test(id))return 'licenses';if(id==='joki-coding')return 'coding';if(id==='vpn'||/vpn|surfshark/.test(id))return 'vpn';return 'digital-software';case 'mobile':if(['imei','custom-rom','ios','digital-ios-cert'].includes(id))return 'device';if(id.startsWith('digital-'))return 'mobile-games';return 'mobile-other';case 'accounts':return 'game-accounts';case 'seller':return 'seller-join';default:return null;}}
// Browse families once, but preserve direct SKU search, saved items and deep links.
export function browseCatalog(services,{query='',savedOnly=false,priceType='all',maxPrice=null}={}){
 if(String(query).trim()||savedOnly||priceType!=='all'||maxPrice!==null)return services;
 const ids=new Set(services.map(s=>s.id));
 return services.filter(s=>!(s.parent_id&&ids.has(s.parent_id))&&!(ids.has('gta-heist')&&/^gta-heist-(login|mabar)-\d+$/.test(s.id)));
}
export function compactPages(current,total){
 if(!Number.isInteger(total)||total<2)return [];
 const page=Math.max(1,Math.min(total,Math.trunc(current)||1));
 return [...new Set([1,page-1,page,page+1,total].filter(n=>n>=1&&n<=total))].sort((a,b)=>a-b).flatMap((n,i,all)=>i&&n-all[i-1]>1?[null,n]:[n]);
}
const synonyms = { joki:'boost', lisensi:'license', lisence:'license', hp:'mobile', handphone:'mobile', ponsel:'mobile', reseller:'seller', 'windows':'windows', 'akun':'akun' };
export function searchTerms(query) { return String(query ?? '').normalize('NFKC').toLocaleLowerCase('id').trim().split(/\s+/).filter(Boolean); }
export function matchesSearch(text, terms) { const normalized = text.normalize('NFKC').toLocaleLowerCase('id'); return terms.every(t=>normalized.includes(t) || (Object.hasOwn(synonyms,t) && normalized.includes(synonyms[t]))); }
export function safeSelection(raw, services, limit = 50) { const ids = Array.isArray(raw) ? raw : []; return [...new Set(ids.filter(id=>typeof id==='string' && services.some(s=>s.id===id)))].slice(0,limit); }
// Stored IDs can survive a partial catalog; never infer orderability from a saved ID.
export function preservedSelection(raw,services,limit=50){
 const known=new Set(services.map(s=>s.id));
 return [...new Set((Array.isArray(raw)?raw:[]).filter(id=>typeof id==='string'&&(known.has(id)||id.length<=100&&/^(?:custom|gta-custom)-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))))].slice(0,limit);
}
export function savedBasket(raw, services) { if (!Array.isArray(raw)) return []; const out=[]; for (const row of raw) { if (!row || !services.some(s=>s.id===row.id&&s.orderable!==false) || out.some(s=>s.id===row.id)) continue; const quantity=Number(row.quantity); if (Number.isInteger(quantity) && quantity>=1 && quantity<=99) out.push({id:row.id,quantity}); } return out.slice(0,50); }
export function rentalStockBlocked(service){return ['sold_out','unconfigured'].includes(service?.availability);}
export function safeBasket(raw,services){return savedBasket(raw,services).filter(row=>!basketHasUnavailable([row],services));}
export function basketHasUnavailable(rows,services){return Array.isArray(rows)&&rows.some(row=>{const s=services.find(s=>s.id===row?.id);return !s||s.enabled===false||s.orderable===false||rentalStockBlocked(s);});}
// Canonical package prices for 10+ runs already include the full-ten supplement.
export function mabarWorkerBonus(id,quantity=1){
 const m=typeof id==='string'&&id.match(/^gta-heist-mabar-(1|5|10|20|30|40|50|80|100|120|150)$/);
 if(!m||!Number.isSafeInteger(quantity)||quantity<1||quantity>99)return 0;
 return Math.floor(Number(m[1])*quantity/10)*5000;
}
export function mabarQuantityExtra(id,quantity=1){
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>99)return 0;
 return mabarWorkerBonus(id,quantity)-mabarWorkerBonus(id,1)*quantity;
}
export function mabarLineTotal(service,quantity,unit){return unit===null?null:unit*quantity+(service?.mabar_bonus_enabled===true?mabarQuantityExtra(service.id,quantity):0);}
export function basketTotals(rows, services) { let total=0,needsQuote=0; for (const row of safeBasket(rows,services)) { const s=services.find(s=>s.id===row.id),price=effectiveCatalogUnit(s,row.quantity); if(price===null) needsQuote++; else total+=mabarLineTotal(s,row.quantity,price); } return {total,needsQuote}; }
export function basketText(rows, services, note='') { const items=safeBasket(rows,services); const sums=basketTotals(items,services); return ['Halo tim NEXORAID!', '', 'Saya ingin meminta konfirmasi layanan:', ...items.map(row=>{const s=services.find(s=>s.id===row.id);return '- '+s.name+' × '+row.quantity+' — '+s.price;}),'','Subtotal harga tetap (indikatif): Rp'+sums.total.toLocaleString('id-ID'), 'Layanan yang memerlukan penawaran: '+sums.needsQuote, 'Catatan: '+String(note).slice(0,500), '', 'Mohon konfirmasi ketersediaan, rincian, harga final dan estimasi sebelum pembayaran.'].join('\n'); }

export const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

// Source-controlled, approved raster image only. No remote URL or SVG from product data.
export function productImagePath(s){const value=s?.product_image,id=s?.id;if(typeof id!=='string'||!/^[a-z0-9-]{1,100}$/.test(id)||typeof value!=='string')return null;return ['png','jpg','webp'].some(ext=>value==='assets/product-'+id+'.'+ext)?value:null;}
export function catalogImageRevision(value){return typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value)?value:null;}
export function productImageHTML(s){const revision=catalogImageRevision(s?.image_revision),src=revision&&typeof s?.id==='string'&&/^[a-z0-9-]{1,100}$/.test(s.id)?MARKETPLACE_ORIGIN+'/api/catalog/images/'+s.id+'?rev='+revision:productImagePath(s);return src?'<img class="product-image" src="'+escapeHTML(src)+'" alt="'+escapeHTML(s.name)+'" width="640" height="360" loading="lazy" decoding="async">':'';}

export function priceValue(price) {
  const match = price.match(/Rp\s*([\d.]+)\s*(K|JT)?/i);
  if (!match) return null;
  return Number(match[1].replaceAll('.', '')) * (match[2]?.toUpperCase() === 'K' ? 1000 : match[2]?.toUpperCase() === 'JT' ? 1000000 : 1);
}

export function fixedPriceValue(price) {
  const match = price.trim().match(/^(?:Daftar\s+)?Rp\s*(\d{1,3}(?:\.\d{3})+|\d+)$/i);
  return match ? Number(match[1].replaceAll('.', '')) : null;
}

export function effectiveCatalogUnit(service,quantity=1,at=Math.floor(Date.now()/1000)){
 if(!service||service.orderable===false)return null;
 const n=service.base_unit_amount,p=service.policy?.promo;
 if(!Number.isSafeInteger(n))return fixedPriceValue(service.price);
 const pct=p&&(p.legacy||p.start<=at&&at<p.end&&quantity>=p.min_quantity)?p.percent:0;
 return Math.max(1,Math.floor(n*(100-pct)/100));
}
export function pricingInfo(price) {
 const value=String(price).trim();const fixed=fixedPriceValue(value);
 if(fixed!==null)return {type:'fixed',min:fixed,max:fixed};
 const values=[...value.matchAll(/Rp\s*([\d.]+)\s*(K|JT)?/gi)].map(m=>Number(m[1].replaceAll('.',''))*(m[2]?.toUpperCase()==='K'?1000:m[2]?.toUpperCase()==='JT'?1000000:1)).filter(Number.isFinite);
 if(values.length>=2)return {type:'range',min:Math.min(...values),max:Math.max(...values)};
 if(values.length===1)return {type:'starting',min:values[0],max:null};
 return {type:'quote',min:null,max:null};
}
// Heist SKUs predate the parent_id convention. Match only canonical active IDs;
 // never infer an orderable SKU from a price or a marketing label.
export function orderPackageOptions(service,services){
 const heist=service.id==='gta-heist';
 const children=services.filter(s=>s.parent_id===service.id||heist&&/^gta-heist-(login|mabar)-(1|5|10|20|30|40|50|80|100|120|150)$/.test(s.id));
 if(heist||children.length)return children.flatMap(s=>{
  const amount=fixedPriceValue(s.price);if(s.orderable===false||s.enabled===false||rentalStockBlocked(s)||amount===null)return [];
  return [{id:s.id,serviceId:s.id,label:heist?s.name.replace(/^GTA Online — /,''):s.details[0]?.[0]==='Harga portal saat ini'?s.name:s.details[0]?.[0]||s.name,amount}];
 });
 return packageOptions(service);
}
export function packageOptions(service){
 if(pricingInfo(service.price).type!=='starting')return [];
 return service.details.flatMap(([label,value],index)=>{const match=value.match(/^Rp\s*(\d{1,3}(?:\.\d{3})+|\d+)(?=\s|$)/i);return match?[{id:String(index),label,amount:Number(match[1].replaceAll('.',''))}]:[];});
}
export function comparisonTotals(services) {
  const prices = services.map(service => fixedPriceValue(service.price));
  return {
    knownTotal: prices.reduce((total, price) => total + (price ?? 0), 0),
    needsQuote: prices.filter(price => price === null).length
  };
}

export function queryCatalog(services, {category = 'all', subcategory = 'all', query = '', sort = 'recommended', page = 1, maxPrice = null, priceType = 'all', savedIds = null} = {}) {
  const terms = searchTerms(query);
  const rows = services.filter(service => {
    if (category !== 'all' && service.category !== category) return false;
    if (subcategory !== 'all' && catalogSubcategory(service) !== subcategory) return false;
    const text = [service.id, service.name, service.desc, categories[service.category], ...service.details.flat()].join(' ').toLocaleLowerCase('id');
    const price=priceValue(service.price); const fixed=fixedPriceValue(service.price);
    if (maxPrice !== null && Number.isFinite(maxPrice) && (price===null || price>maxPrice)) return false;
    if (priceType==='fixed' && fixed===null || priceType==='variable' && fixed!==null) return false;
    if (Array.isArray(savedIds) && !savedIds.includes(service.id)) return false;
    return matchesSearch(text,terms);
  });
  if (sort === 'name') rows.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  if (sort === 'price-asc' || sort === 'price-desc') rows.sort((a, b) => {
    const x = priceValue(a.price), y = priceValue(b.price);
    if (x === null) return y === null ? 0 : 1;
    if (y === null) return -1;
    return sort === 'price-asc' ? x - y : y - x;
  });
  // Exact SKU searches always surface the requested service on the first page.
  const exactSku=String(query??'').normalize('NFKC').toLocaleLowerCase('id').trim();
  const exactIndex=rows.findIndex(s=>s.id.toLocaleLowerCase('id')===exactSku);
  if(exactIndex>0)rows.unshift(...rows.splice(exactIndex,1));
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(totalPages, Math.max(1, Number.parseInt(page, 10) || 1));
  return { rows: rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE), total: rows.length, totalPages, currentPage };
}

// Neutralize spreadsheet formulas and quote fields consistently in all exports.
export function csvCell(value) {
  const text = String(value);
  const safe = /^[\s\p{Cf}]*[=+@-]|^[\t\r\n]/u.test(text) ? "'"+text : text;
  return '"'+safe.replaceAll('"','""')+'"';
}
export function priceCSV(services) {
  return '\uFEFF'+[['Layanan','Kategori','Harga katalog'],...services.map(s=>[s.name,s.category,s.price])].map(row=>row.map(csvCell).join(',')).join('\r\n');
}

export function orderText(service, url) {
  return `Halo admin NEXORAID!\n\nSaya ingin order:\nLayanan: ${service.name}\nHarga katalog: ${service.price}\nDetail: ${url}\n\nGame / platform / perangkat: \nPaket / spesifikasi / request: \n\nMohon konfirmasi stok, harga final, dan estimasi proses. Terima kasih!`;
}

// Only owner-scheduled, live, currently eligible promotions may be advertised publicly.
export function activePromotions(services,live,at=Math.floor(Date.now()/1000)){
 if(live!==true)return [];
 return services.filter(s=>{const p=s.policy?.promo;return s.orderable!==false&&s.enabled!==false&&!['sold_out','unconfigured'].includes(s.availability)&&Number.isSafeInteger(s.base_unit_amount)&&s.base_unit_amount>0&&p?.legacy===false&&Number.isSafeInteger(p.start)&&Number.isSafeInteger(p.end)&&p.start<=at&&at<p.end&&Number.isInteger(p.percent)&&p.percent>=1&&p.percent<=90&&Number.isInteger(p.min_quantity)&&p.min_quantity>=1&&p.min_quantity<=99&&typeof p.terms==='string'&&p.terms.trim().length>=4;});
}

// Private member state is queried only on the authenticated Worker origin.
export const MARKETPLACE_ORIGIN='https://nexoraid-v4.nexoraid.workers.dev';
export function marketplaceAccountOrigin(origin){return origin===MARKETPLACE_ORIGIN;}
export function marketplaceAccountState(payload){const u=payload?.user;if(!u||typeof u.display_name!=='string'||!u.display_name.trim()||!['customer','owner','worker','management','seller'].includes(u.role))return null;return {display_name:u.display_name.slice(0,100),role:u.role};}

// Enrollment price must come from the active catalog, not a stale marketing page.
export function sellerEnrollmentDisplay(services,live){
 const product=live?services.find(s=>s.id==='seller'&&s.orderable!==false&&s.enabled!==false&&!rentalStockBlocked(s)):null;
 const price=product?fixedPriceValue(product.price):null;
 return {price:product?.price||'Konfirmasi harga terbaru',example:Number.isSafeInteger(price)&&price>0&&Number.isSafeInteger(price*20)?'Untuk menyamai biaya pendaftaran Rp'+price.toLocaleString('id-ID')+' dari komisi 5% saja diperlukan penjualan memenuhi syarat Rp'+(price*20).toLocaleString('id-ID')+', sebelum biaya, refund, dan penyesuaian.':'Biaya pendaftaran dan ilustrasi balik modal mengikuti harga aktif yang dikonfirmasi.'};
}
