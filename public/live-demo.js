
(() => {
const key = 'subflow-live-demo-v2', sessionKey = key + '-session';
let db;
try { db = JSON.parse(localStorage.getItem(key)) || structuredClone(DEMO_SEED); } catch { db = structuredClone(DEMO_SEED); }
const save = () => localStorage.setItem(key, JSON.stringify(db));
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (date, n) => { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nextCycle = (date, cycle) => { const d = new Date(date + 'T00:00:00Z'); const day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + (cycle === 'yearly' ? 12 : 1)); const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, last)); return d.toISOString().slice(0, 10); };
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const id = () => crypto.randomUUID();
const money = n => Math.round(n * 100) / 100;
function event(type, sub) { db.events.unshift({ id: id(), type, subscriptionId: sub.id, date: today() }); }
function invoice(s, p, subtotal, taxRate, description, failed = false) { let tax = money(subtotal * taxRate / 100); let inv = { id: id(), number: 'INV-' + String(db.invoices.length + 1).padStart(4, '0'), customerId: s.customerId, subscriptionId: s.id, planName: p.name, date: today(), subtotal: money(subtotal), tax, total: money(subtotal + tax), status: failed ? 'failed' : 'paid', description }; db.invoices.push(inv); return inv; }
function requireValue(v, msg) { if (!v) throw Error(msg); }
function number(v, min, max) { let n = Number(v); requireValue(v !== '' && v !== null && v !== undefined && Number.isFinite(n) && n >= min && n <= max, 'Invalid numeric value'); return n; }
function planFor(x) { let p = db.plans.find(p => p.id === x); requireValue(p, 'Plan not found'); return p; }
function subFor(x) { let s = db.subscriptions.find(s => s.id === x); requireValue(s, 'Subscription not found'); return s; }
function processDue() { let count = 0; for (let s of db.subscriptions) { if (!['active', 'trial'].includes(s.status) || s.end > today()) continue; let p = planFor(s.planId); let loops = 0; while (s.end <= today() && loops++ < 24) { let start = s.end; let inv = invoice(s, p, p.price, s.taxRate || 0, 'Scheduled renewal'); inv.date = start; s.status = 'active'; s.cycleStart = start; s.end = nextCycle(start, p.cycle); event('Renewed', s); count++; } } return count; }
function action(a, b) {
    if (a === 'plan') { let name = String(b.name || '').trim(); requireValue(name && name.length <= 60, 'Enter a plan name'); let p = { id: id(), name, price: number(b.price, 0, 1000000), cycle: b.cycle === 'yearly' ? 'yearly' : 'monthly', trial: number(b.trial || 0, 0, 90), features: String(b.features || '').split(',').map(x => x.trim()).filter(Boolean) }; db.plans.push(p); return 'Plan created'; }
    if (a === 'coupon') { let code = String(b.code || '').trim().toUpperCase(); requireValue(/^[A-Z0-9_-]{2,30}$/.test(code), 'Use 2–30 letters, numbers, _ or -'); requireValue(!db.coupons.some(c => c.code === code), 'Coupon already exists'); db.coupons.push({ code, percent: number(b.percent, 1, 100) }); return 'Coupon created'; }
    if (a === 'customer') { let name = String(b.name || '').trim(), email = String(b.email || '').trim(); requireValue(name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter valid name and email'); requireValue(!db.customers.some(c => c.email.toLowerCase() === email.toLowerCase()), 'Email already exists'); db.customers.push({ id: id(), name, email }); return 'Customer added'; }
    if (a === 'subscribe') { let c = db.customers.find(c => c.id === b.customerId); requireValue(c, 'Select a customer'); let p = planFor(b.planId); requireValue(!db.subscriptions.some(s => s.customerId === c.id && ['active', 'trial', 'past_due'].includes(s.status)), 'Customer already has a current subscription'); let coupon = String(b.coupon || '').trim().toUpperCase(); let discount = 0; if (coupon) { let cp = db.coupons.find(x => x.code === coupon); requireValue(cp, 'Invalid coupon'); discount = cp.percent; } let taxRate = number(b.taxRate || 0, 0, 100); let trial = !!b.trial && p.trial > 0 && !db.subscriptions.some(s => s.customerId === c.id && s.trialUsed); let s = { id: id(), customerId: c.id, planId: p.id, status: trial ? 'trial' : 'active', start: today(), cycleStart: today(), end: trial ? addDays(today(), p.trial) : nextCycle(today(), p.cycle), trialUsed: trial, taxRate, retries: 0 }; db.subscriptions.push(s); if (!trial) invoice(s, p, money(p.price * (1 - discount / 100)), taxRate, 'New subscription' + (coupon ? ' (' + coupon + ')' : '')); event(trial ? 'Trial started' : 'Subscribed', s); return trial ? 'Trial started' : 'Subscription created (demo payment)'; }
    if (a === 'cancel') { let s = subFor(b.id); requireValue(['active', 'trial', 'past_due'].includes(s.status), 'Subscription already cancelled'); s.status = 'cancelled'; s.reason = String(b.reason || 'Not specified'); event('Cancelled', s); return 'Subscription cancelled'; }
    if (a === 'change') { let s = subFor(b.id); requireValue(['active', 'trial'].includes(s.status), 'Cannot change this subscription'); let p = planFor(b.planId), old = planFor(s.planId); requireValue(p.id !== old.id, 'Select a different plan'); requireValue(p.cycle === old.cycle, 'Choose a plan with the same billing cycle'); if (s.status === 'active') { let totalDays = Math.max(1, days(s.cycleStart, s.end)); let remaining = Math.max(0, days(today(), s.end)); let diff = money((p.price - old.price) * remaining / totalDays); if (diff > 0) invoice(s, p, diff, s.taxRate || 0, 'Prorated upgrade'); else if (diff < 0) invoice(s, p, diff, 0, 'Prorated credit (demo credit note)'); } s.planId = p.id; event('Plan changed', s); return 'Plan changed; any prorated charge or credit is recorded'; }
    if (a === 'renew') { let s = subFor(b.id); requireValue(['active', 'trial'].includes(s.status), 'Cannot renew this subscription'); let p = planFor(s.planId); let inv = invoice(s, p, p.price, s.taxRate || 0, 'Manual demo renewal', !!b.fail); if (b.fail) { s.status = 'past_due'; s.retries = 0; s.failedInvoice = inv.id; s.retryDate = addDays(today(), 1); event('Payment failed', s); return 'Demo payment failed; retry scheduled for tomorrow'; } s.status = 'active'; s.cycleStart = today(); s.end = nextCycle(today(), p.cycle); event('Renewed', s); return 'Demo renewal paid'; }
    if (a === 'retry') { let s = subFor(b.id); requireValue(s.status === 'past_due', 'No failed payment'); let inv = db.invoices.find(i => i.id === s.failedInvoice); requireValue(inv, 'Invoice not found'); s.retries++; if (b.fail) { if (s.retries >= 3) { s.status = 'cancelled'; s.reason = 'Payment retries exhausted'; event('Cancelled', s); } else { s.retryDate = addDays(today(), 1); event('Retry failed', s); } return 'Retry failed'; } inv.status = 'paid'; s.status = 'active'; s.cycleStart = today(); s.end = nextCycle(today(), planFor(s.planId).cycle); event('Payment recovered', s); return 'Payment recovered'; }
    if (a === 'process') { let n = processDue(); for (let s of db.subscriptions) { if (s.status === 'past_due' && s.retryDate <= today()) { s.retries++; if (s.retries >= 3) { s.status = 'cancelled'; s.reason = 'Payment retries exhausted'; event('Cancelled', s); } else { s.retryDate = addDays(today(), 1); event('Automatic retry failed (demo)', s); } n++; } } return n + ' due events processed'; }
    throw Error('Unknown action');
}

const clean = a => a ? {name:a.name,email:a.email,role:a.role,customerId:a.customerId} : null;
if (!db.accounts) db.accounts = [{name:'Workspace Admin',email:'admin@subflow.local',password:'Admin123!',role:'admin',customerId:null}];
const current = () => db.accounts.find(a => a.email === localStorage.getItem(sessionKey));
const response = (obj, status=200) => new Response(JSON.stringify(obj), {status,headers:{'Content-Type':'application/json'}});
window.subflowRequest = async (url, options={}) => {
 try {
  const b = options.body ? JSON.parse(options.body) : {};
  let a = current();
  if (url === '/api/session') return response({user:clean(a)});
  if (url === '/api/logout') { localStorage.removeItem(sessionKey); return response({ok:true}); }
  if (url === '/api/login' || url === '/api/signup') {
   const email=String(b.email||'').trim().toLowerCase(), password=String(b.password||'');
   requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email');
   a=db.accounts.find(x=>x.email===email);
   if (url === '/api/signup') {
    requireValue(!a && !db.customers.some(c=>c.email.toLowerCase()===email),'Email already registered');
    requireValue(String(b.name||'').trim() && password.length>=8,'Enter name and password (8+ characters)');
    const c={id:id(),name:String(b.name).trim(),email}; db.customers.push(c);
    a={name:c.name,email,password,role:'customer',customerId:c.id}; db.accounts.push(a);
   } else {
    requireValue(a && a.password===password,'Incorrect email or password. Create an account first.');
   }
   save(); localStorage.setItem(sessionKey,a.email); return response({user:clean(a)});
  }
  requireValue(a,'Please sign in');
  if (url === '/api/data') {
   const {plans,customers,subscriptions,invoices,coupons,events}=db;
   if(a.role==='admin') return response({plans,customers,subscriptions,invoices,coupons,events});
   const subs=subscriptions.filter(s=>s.customerId===a.customerId);
   return response({plans,customers:customers.filter(c=>c.id===a.customerId),subscriptions:subs,invoices:invoices.filter(i=>i.customerId===a.customerId),coupons:[],events:events.filter(e=>subs.some(s=>s.id===e.subscriptionId))});
  }
  if (url === '/api/action') {
   if(a.role==='customer') {
    if(b.action==='subscribe') requireValue(b.customerId===a.customerId,'Not your account');
    else if(['cancel','change'].includes(b.action)) requireValue(subFor(b.id).customerId===a.customerId,'Not your subscription');
    else throw Error('Admin access required');
   }
   const message=action(b.action,b); save(); return response({message});
  }
  throw Error('Unknown request');
 } catch(e) {return response({error:e.message},400);}
};
})();
