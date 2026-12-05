const { useState, useEffect, useCallback } = React; const h = htm.bind(React.createElement);
const api = async (path, method = 'GET', body) => {
  const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (localStorage.token || '') }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({})); if (r.status === 401 && path !== '/auth/login') { localStorage.clear(); location.reload(); }
  if (!r.ok) throw new Error(d.error || r.statusText); return d;
};
const ICONS={'My Events':'🎟️','Events':'🎟️','Browse Services':'🛍️','My Bookings':'📅','Bookings':'📅','Booking Requests':'📨','Quotations':'🧾','Payments':'💳','Payment Verification':'✅','Notifications':'🔔','My Services':'🎪','Users & Verification':'🛡️'}, EMO=['🎪','🎂','🍽️','🎶','💐'], hue = s => [...String(s || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 5;
const Stats = ({ items }) => h`<div class=stats>${items.map((x, i) => h`<div class="stat s${i % 4}" key=${x[0]}><b>${x[1]}</b><span>${x[0]}</span></div>`)}</div>`;
const money = n => 'LKR ' + Number(n || 0).toLocaleString(), badge = s => h`<span class="badge ${s}">${s}</span>`;
const Avatar = ({ user, small = false }) => h`<span class="avatar ${small ? 'small-avatar' : ''}">${user.avatarUrl ? h`<img src=${user.avatarUrl} alt="" />` : ((user.name || '?').trim()[0] || '?').toUpperCase()}</span>`;
function useLoad(path, init = []) { const [d, setD] = useState(init); const load = useCallback(() => api(path).then(setD).catch(e => console.log(e.message)), [path]); useEffect(() => { load(); }, [load]); return [d, load]; }
const act = (fn, reload) => async () => { try { await fn(); reload && reload(); } catch (e) { alert(e.message); } };
const Btn = (t, fn, cls = '') => h`<button class="sm ${cls}" onClick=${fn}>${t}</button>`;
function Form({ fields, onSubmit, onError, label = 'Submit' }) {
  const [v, setV] = useState({}); const set = (k, x) => setV({ ...v, [k]: x });
  return h`<form onSubmit=${async e => { e.preventDefault(); try { await onSubmit(v); setV({}); } catch (x) { onError ? onError(x) : alert(x.message); } }}>
    ${fields.map(f => h`<label key=${f.k}>${f.l}${f.options
      ? h`<select required=${f.req} value=${v[f.k] || ''} onChange=${e => set(f.k, e.target.value)}><option value="">--</option>${f.options.map(o => h`<option key=${o.v ?? o} value=${o.v ?? o}>${o.t ?? o}</option>`)}</select>`
      : h`<input required=${f.req} type=${f.t || 'text'} value=${v[f.k] || ''} onInput=${e => set(f.k, f.t === 'number' ? (e.target.value === '' ? '' : +e.target.value) : e.target.value)} />`}</label>`)}
    <button>${label}</button></form>`;
}
const Table = ({ cols, rows }) => h`<div class="table-wrap"><table><thead><tr>${cols.map(c => h`<th>${c[0]}</th>`)}</tr></thead><tbody>${rows.map(r => h`<tr key=${r.id}>${cols.map(c => h`<td>${c[1](r)}</td>`)}</tr>`)}${!rows.length && h`<tr><td colspan=${cols.length} class=muted>Nothing here yet</td></tr>`}</tbody></table></div>`;
const NEXT = { SUBMITTED: ['UNDER_REVIEW', 'ACCEPTED', 'REJECTED'], UNDER_REVIEW: ['ACCEPTED', 'REJECTED'], ACCEPTED: ['PLANNING'], PLANNING: ['CONFIRMED'], CONFIRMED: ['COMPLETED'] };
const EVENT_TYPES = ['Birthday', 'Wedding', 'Corporate', 'Anniversary', 'Other'];

function EventDetail({ id, user }) {
  const [e, load] = useLoad(`/events/${id}`, null); const pl = user.role !== 'customer'; if (!e) return null;
  return h`<div class=card><h3>${e.name} ${badge(e.status)} <span class=muted>Progress ${e.progress}%</span></h3>
    <${Table} cols=${[['Task', t => t.title], ['Deadline', t => t.deadline || '-'], ['Status', t => pl ? h`<select value=${t.status} onChange=${ev => act(() => api('/tasks/' + t.id, 'PATCH', { status: ev.target.value }), load)()}>${['PENDING', 'IN_PROGRESS', 'COMPLETED', 'DELAYED'].map(s => h`<option>${s}</option>`)}</select>` : badge(t.status)]]} rows=${e.tasks} />
    ${pl && e.status !== 'COMPLETED' && h`<${Form} label="Add task" fields=${[{ k: 'title', l: 'Task', req: 1 }, { k: 'deadline', l: 'Deadline', t: 'date' }]} onSubmit=${async v => { await api(`/events/${id}/tasks`, 'POST', v); load(); }} />`}
    <p class=muted>History: ${e.history.map(x => x.new_status).join(' → ')}</p></div>`;
}
function Events({ user }) {
  const [ev, load] = useLoad('/events'), [open, setOpen] = useState(null), cust = user.role === 'customer';
  const n = f => ev.filter(e => f.includes(e.status)).length;
  return h`<div><${Stats} items=${[['Total events', ev.length], ['Awaiting review', n(['SUBMITTED', 'UNDER_REVIEW'])], ['In planning', n(['ACCEPTED', 'PLANNING', 'CONFIRMED'])], ['Completed', n(['COMPLETED'])]]} />${cust && h`<div class=card><h3>Create event</h3><${Form} label="Submit request" onSubmit=${async v => { await api('/events', 'POST', v); load(); }} fields=${[{ k: 'name', l: 'Name', req: 1 }, { k: 'type', l: 'Type', options: EVENT_TYPES, req: 1 }, { k: 'event_date', l: 'Date', t: 'date', req: 1 }, { k: 'start_time', l: 'Start', t: 'time' }, { k: 'end_time', l: 'End', t: 'time' }, { k: 'location', l: 'Location', req: 1 }, { k: 'guests', l: 'Guests', t: 'number', req: 1 }, { k: 'budget', l: 'Budget (LKR)', t: 'number' }, { k: 'description', l: 'Description' }]} /></div>`}
    <${Table} rows=${ev} cols=${[['Event', r => r.name], ['Customer', r => r.customer_name], ['Date', r => r.event_date], ['Guests', r => r.guests], ['Budget', r => money(r.budget)], ['Status', r => badge(r.status)], ['Progress', r => { const p = r.tasks ? Math.round(100 * r.done / r.tasks) : 0; return h`<div class=bar><i><u style=${{ width: p + '%' }}></u></i><span class=muted>${p}%</span></div>`; }],
      ['', r => h`${Btn('Details', () => setOpen(r.id), 'gray')}${cust && !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(r.status) && Btn('Cancel', act(() => api(`/events/${r.id}/status`, 'PATCH', { status: 'CANCELLED' }), load), 'red')}${!cust && (NEXT[r.status] || []).map(s => Btn(s, act(() => api(`/events/${r.id}/status`, 'PATCH', { status: s }), load), s === 'REJECTED' ? 'red' : ''))}`]]} />
    ${open && h`<${EventDetail} key=${open} id=${open} user=${user} />`}</div>`;
}
function Browse() {
  const [cats] = useLoad('/categories'), [events] = useLoad('/events'), [q, setQ] = useState(''), [sv, load] = useLoad('/services' + q), [eid, setEid] = useState('');
  const open = events.filter(e => ['SUBMITTED', 'UNDER_REVIEW', 'ACCEPTED', 'PLANNING', 'CONFIRMED'].includes(e.status));
  return h`<div><div class=card><label>Book for event<select value=${eid} onChange=${e => setEid(e.target.value)}><option value="">-- choose event --</option>${open.map(e => h`<option value=${e.id}>${e.name} (${e.event_date})</option>`)}</select></label></div>
    <div class=card><${Form} label="Search" onSubmit=${async v => setQ('?' + new URLSearchParams(Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '' && x != null))))} fields=${[{ k: 'category', l: 'Category', options: cats.map(c => ({ v: c.id, t: c.name })) }, { k: 'location', l: 'Location' }, { k: 'minPrice', l: 'Min price', t: 'number' }, { k: 'maxPrice', l: 'Max price', t: 'number' }, { k: 'date', l: 'Available on', t: 'date' }, { k: 'guests', l: 'Guests', t: 'number' }]} /></div>
    <div class=grid>${sv.map(s => h`<div class="card svc" key=${s.id}><div class="band c${hue(s.category)}">${EMO[hue(s.category)]}</div><div class=in><b>${s.name}</b> ${badge(s.category)}<p class=muted>${s.provider_name} · ${s.location || '-'}${s.capacity ? ' · up to ' + s.capacity : ''}</p><p>${s.description || ''}</p><p><span class=price>${money(s.price)}</span> <span class=muted>${s.pricing_type}</span></p>
      ${Btn('Request booking', act(async () => { if (!eid) throw new Error('Choose an event first'); const r = await api('/bookings', 'POST', { eventId: +eid, serviceId: s.id }); alert(r.message + ' (' + r.ref + ')'); }))}</div></div>`)}${!sv.length && h`<p class=muted>No services found.</p>`}</div></div>`;
}
function Bookings({ user }) {
  const [b, load] = useLoad('/bookings'), p = user.role === 'provider';
  return h`<${Table} rows=${b} cols=${[['Ref', r => r.ref], ['Service', r => r.service_name], ['Customer', r => r.customer_name], ['Date', r => r.event_date + ' ' + r.start_time.slice(0, 5)], ['Price', r => money(r.agreed_price)], ['Status', r => badge(r.status)], ['Reason', r => r.reason || ''],
    ['', r => h`${p && r.status === 'PENDING' && h`${Btn('Approve', act(() => api(`/bookings/${r.id}/approve`, 'PATCH'), load))}${Btn('Reject', act(() => api(`/bookings/${r.id}/reject`, 'PATCH', { reason: prompt('Reason?') || '' }), load), 'red')}`}${!p && ['PENDING', 'APPROVED'].includes(r.status) && Btn('Cancel', act(() => api(`/bookings/${r.id}/cancel`, 'PATCH', {}), load), 'red')}`]]} />`;
}
function Quotations({ user }) {
  const [qs, load] = useLoad('/quotations'), [ev] = useLoad('/events'), pl = user.role !== 'customer', [pay, setPay] = useState(null);
  return h`<div>${pl && h`<div class=card><h3>New quotation (from approved bookings)</h3><${Form} label="Create draft" onSubmit=${async v => { await api('/quotations', 'POST', { eventId: +v.eventId, additional: v.additional || 0, discount: v.discount || 0, advancePct: v.advancePct || 30 }); load(); }} fields=${[{ k: 'eventId', l: 'Event', req: 1, options: ev.map(e => ({ v: e.id, t: e.name })) }, { k: 'additional', l: 'Additional charges', t: 'number' }, { k: 'discount', l: 'Discount', t: 'number' }, { k: 'advancePct', l: 'Advance %', t: 'number' }]} /></div>`}
    <${Table} rows=${qs} cols=${[['Ref', r => r.ref + ' v' + r.version], ['Event', r => r.event_name], ['Items', r => r.items.map(i => i.description).join(', ')], ['Total', r => money(r.total)], ['Advance', r => money(r.advance_amount)], ['Paid', r => money(r.paid)], ['Balance', r => money(r.balance)], ['Status', r => badge(r.status)],
      ['', r => h`${pl && r.status === 'DRAFT' && Btn('Send', act(() => api(`/quotations/${r.id}/send`, 'PATCH'), load))}${!pl && r.status === 'SENT' && h`${Btn('Accept', act(() => api(`/quotations/${r.id}/accept`, 'PATCH'), load))}${Btn('Reject', act(() => api(`/quotations/${r.id}/reject`, 'PATCH'), load), 'red')}`}${!pl && r.status === 'ACCEPTED' && r.balance > 0 && Btn('Pay', () => setPay(r))}`]]} />
    ${pay && h`<div class=card><h3>Payment for ${pay.ref} <span class=muted>(balance ${money(pay.balance)})</span></h3><${Form} label="Proceed to Pay" onSubmit=${async v => { if (v.method === 'CARD') { const r = await api('/payments/checkout-session', 'POST', { quotationId: pay.id, amount: v.amount }); location.assign(r.url); return; } await api('/payments', 'POST', { quotationId: pay.id, amount: v.amount, method: v.method, reference: v.reference }); setPay(null); load(); }} fields=${[{ k: 'amount', l: 'Amount', t: 'number', req: 1 }, { k: 'method', l: 'Payment method', req: 1, options: [{ v: 'BANK_TRANSFER', t: 'Bank transfer' }, { v: 'CASH', t: 'Cash' }, { v: 'OTHER', t: 'Other' }, { v: 'CARD', t: 'Credit/Debit Card (Visa / Mastercard)' }] }, { k: 'reference', l: 'Receipt / reference' }]} /><p class=muted>Card payments continue on Stripe's secure checkout page. Card details are never stored by Eventra.</p></div>`}</div>`;
}
function Payments({ user }) {
  const [p, load] = useLoad('/payments'), pl = user.role !== 'customer';
  return h`<${Table} rows=${p} cols=${[['Quotation', r => r.quotation_ref], ['Amount', r => money(r.amount)], ['Method', r => r.method === 'CARD' ? 'Credit/Debit Card' : r.method], ['Reference', r => r.reference || '-'], ['Status', r => badge(r.status)], ['Receipt', r => r.receipt_ref || '-'],
    ['', r => pl && r.status === 'SUBMITTED' && h`${Btn('Verify', act(() => api(`/payments/${r.id}/verify`, 'PATCH'), load))}${Btn('Reject', act(() => api(`/payments/${r.id}/reject`, 'PATCH', { reason: prompt('Reason?') || '' }), load), 'red')}`]]} />`;
}
function MyServices() {
  const [sv, load] = useLoad('/provider/services'), [cats] = useLoad('/categories');
  return h`<div><div class=card><h3>Add service <span class=muted>(only verified providers can publish)</span></h3><${Form} label="Add" onSubmit=${async v => { await api('/services', 'POST', { ...v, category_id: +v.category_id }); load(); }} fields=${[{ k: 'category_id', l: 'Category', req: 1, options: cats.map(c => ({ v: c.id, t: c.name })) }, { k: 'name', l: 'Name', req: 1 }, { k: 'description', l: 'Description' }, { k: 'price', l: 'Price (LKR)', t: 'number', req: 1 }, { k: 'pricing_type', l: 'Pricing', options: ['FIXED', 'PER_PERSON', 'PER_HOUR', 'CUSTOM'] }, { k: 'location', l: 'Location' }, { k: 'capacity', l: 'Capacity', t: 'number' }]} /></div>
    <${Table} rows=${sv} cols=${[['Service', r => r.name], ['Category', r => r.category], ['Price', r => money(r.price) + ' ' + r.pricing_type], ['Active', r => badge(r.active ? 'ACTIVE' : 'SUSPENDED')], ['Blocked dates', r => r.blocked.join(', ') || '-'],
      ['', r => h`${Btn('Block date', act(() => api(`/services/${r.id}/availability`, 'POST', { date: prompt('Date (YYYY-MM-DD)') }), load), 'gray')}${Btn(r.active ? 'Deactivate' : 'Activate', act(() => api('/services/' + r.id, 'PUT', { active: !r.active }), load), 'gray')}`]]} /></div>`;
}
function Users() {
  const [u, load] = useLoad('/users');
  return h`<${Table} rows=${u} cols=${[['Name', r => r.name], ['Email', r => r.email], ['Role', r => r.role], ['Status', r => badge(r.status)], ['Provider', r => r.company_name ? r.company_name + ' ' : ''], ['Verification', r => r.verification_status ? badge(r.verification_status) : '-'],
    ['', r => h`${r.role === 'provider' && r.verification_status !== 'VERIFIED' && Btn('Verify', act(() => api(`/admin/providers/${r.id}/verify`, 'PATCH', { status: 'VERIFIED' }), load))}${r.role === 'provider' && r.verification_status === 'PENDING' && Btn('Reject', act(() => api(`/admin/providers/${r.id}/verify`, 'PATCH', { status: 'REJECTED' }), load), 'red')}${r.role !== 'admin' && Btn(r.status === 'ACTIVE' ? 'Suspend' : 'Activate', act(() => api(`/users/${r.id}/status`, 'PATCH', { status: r.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }), load), 'gray')}`]]} />`;
}
function Account({ user, onUpdate }) {
  const [name, setName] = useState(user.name || ''), [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || ''), [saving, setSaving] = useState(false), [loading, setLoading] = useState(true), [message, setMessage] = useState(''), [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api('/auth/profile').then(profile => {
      if (!active) return;
      const current = { ...user, name: profile.name, avatarUrl: profile.avatarUrl };
      setName(profile.name); setAvatarUrl(profile.avatarUrl || '');
      localStorage.user = JSON.stringify(current);
      onUpdate(current);
    }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const selectAvatar = event => {
    const file = event.target.files[0];
    setError(''); setMessage('');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPEG, PNG, or WebP image.');
      event.target.value = '';
      return;
    }
    if (file.size > 1024 * 1024) {
      setError('The image must be 1 MB or smaller.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(reader.result);
    reader.onerror = () => setError('Could not read the selected image.');
    reader.readAsDataURL(file);
  };
  const save = async event => {
    event.preventDefault();
    setSaving(true); setError(''); setMessage('');
    try {
      const profile = await api('/auth/profile', 'PATCH', { name, avatarUrl: avatarUrl || null });
      const updated = { ...user, name: profile.name, avatarUrl: profile.avatarUrl };
      localStorage.token = profile.token;
      localStorage.user = JSON.stringify(updated);
      onUpdate(updated);
      setName(profile.name);
      setAvatarUrl(profile.avatarUrl || '');
      setMessage('Your account details have been updated.');
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };
  return h`<div class="card account-card"><h3>Account details</h3><p class="muted">Update the name and picture shown in your Eventra workspace.</p>
    <div class="account-photo"><${Avatar} user=${{ ...user, name, avatarUrl }} /><div><label>Profile picture<input type="file" accept="image/jpeg,image/png,image/webp" disabled=${loading || saving} onChange=${selectAvatar} /><small>JPEG, PNG, or WebP · up to 1 MB</small></label>${avatarUrl && h`<button type="button" class="sm gray" disabled=${loading || saving} onClick=${() => { setAvatarUrl(''); setMessage(''); }}>Remove picture</button>`}</div></div>
    <form onSubmit=${save}><label>Full name<input required maxLength="80" disabled=${loading || saving} value=${name} onInput=${e => setName(e.target.value)} /></label><button disabled=${loading || saving}>${loading ? 'Loading…' : saving ? 'Saving…' : 'Save changes'}</button></form>
    ${error && h`<p class="account-error" role="alert">${error}</p>`}${message && h`<p class="account-success" role="status">${message}</p>`}
  </div>`;
}
function Notifications() {
  const [n, load] = useLoad('/notifications'); useEffect(() => { const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]);
  return h`<div>${n.map(x => h`<div class=card key=${x.id} style=${{ opacity: x.is_read ? .6 : 1 }}><span class=${x.is_read ? '' : 'unread'}>${x.title}</span> <span class=muted>${new Date(x.created_at).toLocaleString()}</span><div>${x.message}</div>${!x.is_read && Btn('Mark read', act(() => api(`/notifications/${x.id}/read`, 'PATCH'), load), 'gray')}</div>`)}${!n.length && h`<p class=muted>No notifications.</p>`}</div>`;
}
const TABS = {
  customer: [['My Events', Events], ['Browse Services', Browse], ['My Bookings', Bookings], ['Quotations', Quotations], ['Payments', Payments], ['Notifications', Notifications]],
  planner: [['Events', Events], ['Bookings', Bookings], ['Quotations', Quotations], ['Payment Verification', Payments], ['Notifications', Notifications]],
  provider: [['My Services', MyServices], ['Booking Requests', Bookings], ['Notifications', Notifications]],
  admin: [['Users & Verification', Users], ['Events', Events], ['Bookings', Bookings], ['Payments', Payments], ['Notifications', Notifications]]
};
const NAV_ICONS = {
  customer: ['◷', '✧', '▤', '◇', '↗', '○'],
  planner: ['◷', '▤', '◇', '↗', '○'],
  provider: ['✧', '▤', '○'],
  admin: ['◎', '◷', '▤', '↗', '○']
};
const ROLE_LABELS = { customer: 'Your celebration, beautifully planned', planner: 'Plan every detail with confidence', provider: 'Grow your event business', admin: 'Your event operations at a glance' };
function Auth({ onLogin }) {
  const [reg, setReg] = useState(false), [notice, setNotice] = useState(null), [error, setError] = useState('');
  return h`<div class="auth-screen">
    <section class="auth-story">
      <a class="brand auth-brand" href="#"><img class="brand-logo" src="assets/eventra-logo.png" alt="Eventra logo" /></a>
      <div class="story-copy">
        <span class="eyebrow light">MAKE ROOM FOR THE MOMENT</span>
        <h1>Good times<br />start with a<br /><em>great plan.</em></h1>
        <p>One thoughtful place to bring every celebration together — from the first idea to the final toast.</p>
        <div class="story-points"><span><b>✦</b> Find your perfect team</span><span><b>✦</b> Keep every detail in sync</span></div>
      </div>
      <div class="story-foot"><span>MADE FOR MOMENTS THAT MATTER</span><span>01 — 04</span></div>
      <span class="auth-orbit orbit-one"></span><span class="auth-orbit orbit-two"></span>
    </section>
    <section class="auth-panel">
      <div class="auth-mobile-brand"><img class="brand-logo" src="assets/eventra-logo.png" alt="Eventra logo" /></div>
      <div class="auth-card">
        <span class="eyebrow">${reg ? 'LET’S GET YOU STARTED' : 'WELCOME BACK'}</span>
        <h2>${reg ? 'Create your account' : 'Sign in to Eventra'}</h2>
        <p class="auth-subtitle">${reg ? 'A better way to bring your event to life.' : 'Your next great moment is just around the corner.'}</p>
        ${notice && h`<div class="auth-notice" role="status" aria-live="polite"><span class="auth-notice-icon" aria-hidden="true">✓</span><div><h3>${notice.title}</h3><p>${notice.message}</p></div></div>`}
        ${error && h`<div class="auth-error" role="alert" aria-live="assertive">${error}</div>`}
        <${Form} label=${reg ? 'Create account' : 'Sign in'} onError=${e => { const messages = { 'Email already registered': 'This email is already registered. Sign in instead, or use a different email address.', 'Invalid email or password': 'We couldn’t sign you in. Check your email and password and try again.', 'Valid name and email required': 'Please enter your name and a valid email address.' }; setNotice(null); setError(messages[e.message] || e.message); }} onSubmit=${async v => { setError(''); if (reg) { await api('/auth/register', 'POST', v); setNotice(v.role === 'provider' ? { title: 'Thanks for registering as a provider!', message: 'We’ve received your registration. You can sign in now; an administrator will review your profile, and you’ll be able to publish services once it’s approved.' } : { title: 'Your account is ready', message: 'Registration is complete. Sign in with your email and password to continue.' }); setReg(false); } else {         const r = await api('/auth/login', 'POST', v); localStorage.token = r.token; localStorage.user = JSON.stringify(r.user); onLogin(r.user); } }}
          fields=${[...(reg ? [{ k: 'name', l: 'Full name', req: 1 }, { k: 'role', l: 'I am a', options: ['customer', 'provider'], req: 1 }, { k: 'companyName', l: 'Company (providers)' }] : []), { k: 'email', l: 'Email address', t: 'email', req: 1 }, { k: 'password', l: 'Password (min 8)', t: 'password', req: 1 }]} />
        <p class="auth-switch">${reg ? 'Already have an account?' : 'New to Eventra?'} <a href="#" onClick=${e => { e.preventDefault(); setNotice(null); setError(''); setReg(!reg); }}>${reg ? 'Sign in' : 'Create an account'}</a></p>
      </div>
      <p class="auth-legal">By continuing, you’re making space for something special.</p>
    </section>
  </div>`;
}
function PaymentResult({ onReturn }) {
  const [result, setResult] = useState({ status: 'PENDING', message: 'Checking your payment...' });
  const params = new URLSearchParams(location.search), paymentId = params.get('payment_id'), cancelled = params.get('payment_result') === 'cancelled';
  useEffect(() => {
    let active = true, timer;
    const check = async attempt => {
      try {
        const r = await api(`/payments/${paymentId}/${cancelled ? 'cancel' : 'status'}`, cancelled ? 'POST' : 'GET', cancelled ? {} : undefined);
        if (!active) return;
        const messages = { SUCCESS: 'Your card payment was successful.', FAILED: 'Your card payment failed. You can try again from your quotation.', CANCELLED: 'Your card payment was cancelled.' };
        setResult({ status: r.status, message: messages[r.status] || 'Your payment is being confirmed securely...' });
        if (r.status === 'PENDING' && !cancelled && attempt < 20) timer = setTimeout(() => check(attempt + 1), 1500);
        else if (r.status === 'PENDING') setResult({ status: r.status, message: 'Payment confirmation is taking longer than expected. You can check its status in Payments later.' });
      } catch (e) { if (active) setResult({ status: 'UNKNOWN', message: e.message }); }
    };
    if (paymentId) check(0); else setResult({ status: 'FAILED', message: 'Payment information is missing.' });
    return () => { active = false; clearTimeout(timer); };
  }, [paymentId, cancelled]);
  return h`<div class=authwrap><section class=hero><div class=brand><img class="brand-logo" src="assets/eventra-logo.png" alt="Eventra logo" /></div><h1>Secure checkout</h1><p>Your card details are handled by Stripe and are not stored by Eventra.</p></section><div class="card auth"><h2>Payment ${badge(result.status)}</h2><p>${result.message}</p><button onClick=${onReturn}>Return to Eventra</button></div></div>`;
  
}
function App() {
  const [user, setUser] = useState(() => localStorage.user ? JSON.parse(localStorage.user) : null), [tab, setTab] = useState(0), [accountOpen, setAccountOpen] = useState(false), [paymentReturn, setPaymentReturn] = useState(() => new URLSearchParams(location.search).has('payment_result'));
  if (!user) return h`<${Auth} onLogin=${setUser} />`;
  if (paymentReturn) return h`<${PaymentResult} onReturn=${() => { history.replaceState({}, '', location.pathname); setPaymentReturn(false); setTab(4); }} />`;
  const tabs = TABS[user.role], Page = accountOpen ? Account : tabs[tab][1];
  const firstName = (user.name || 'there').trim().split(/\s+/)[0];
  return h`<div class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#"><img class="brand-logo" src="assets/eventra-logo.png" alt="Eventra logo" /></a>
      <div class="nav-caption">WORKSPACE</div>
      <nav>${tabs.map((t, i) => h`<button class="nav-item ${!accountOpen && i === tab ? 'active' : ''}" onClick=${() => { setTab(i); setAccountOpen(false); }}><span class="nav-icon">${NAV_ICONS[user.role][i]}</span><span>${t[0]}</span>${!accountOpen && i === tab && h`<span class="nav-chevron">›</span>`}</button>`)}</nav>
      <div class="sidebar-spacer"></div>
      <div class="sidebar-note"><span class="note-spark">✦</span><b>A little inspiration</b><p>Great events aren't just planned. They're felt.</p></div>
      <div class="sidebar-profile"><${Avatar} user=${user} /><span class="profile-copy"><b>${user.name}</b><small>${user.role}</small></span><button class="logout-button" aria-label="Log out" title="Log out" onClick=${() => { localStorage.clear(); setUser(null); }}>↗</button></div>
    </aside>
    <section class="workspace">
      <header class="topbar"><div class="mobile-brand"><img class="brand-logo" src="assets/eventra-logo.png" alt="Eventra logo" /></div><div class="breadcrumb"><span>Workspace</span><span class="crumb-slash">/</span><b>${accountOpen ? 'Account settings' : tabs[tab][0]}</b></div><div class="topbar-right"><span class="online-indicator"></span><span class="role-chip">${user.role}</span><span class="topbar-divider"></span><button type="button" class="account-trigger" aria-label=${`Account settings for ${user.name}`} title="Account settings" onClick=${() => setAccountOpen(true)}><span class="topbar-name">${user.name}</span><${Avatar} user=${user} small=${true} /></button></div></header>
      <main class="content">
        <div class="page-heading"><div><span class="eyebrow">${accountOpen ? 'YOUR PROFILE' : ROLE_LABELS[user.role] || 'YOUR EVENT WORKSPACE'}</span><h1>${accountOpen ? 'Account settings' : tab === 0 && user.role === 'customer' ? `Good to see you, ${firstName}` : tabs[tab][0]}</h1><p>${accountOpen ? 'Manage the name and picture shown on your account.' : tab === 0 && user.role === 'customer' ? 'Let’s make your next gathering one to remember.' : 'All the details you need, right where you need them.'}</p></div><div class="date-chip"><span>◷</span>${new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</div></div>
        <${Page} key=${accountOpen ? 'account' : tab} user=${user} onUpdate=${setUser} />
        <footer class="workspace-footer"><span>EVENTRA <b>·</b> MADE FOR MOMENTS THAT MATTER</span><span>Thoughtfully planned, together.</span></footer>
      </main>
    </section>
  </div>`;
}
ReactDOM.createRoot(document.getElementById('root')).render(h`<${App} />`);
