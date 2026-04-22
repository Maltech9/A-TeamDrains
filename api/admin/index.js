import {
    isAuthenticated,
    verifyPassword,
    createSessionCookie
} from '../../lib/admin-auth.js';

function parseBody(req) {
    if (!req.body) return {};
    if (typeof req.body === 'string') {
        const ct = req.headers?.['content-type'] || '';
        if (ct.includes('application/json')) {
            try { return JSON.parse(req.body); } catch { return {}; }
        }
        return Object.fromEntries(new URLSearchParams(req.body));
    }
    return req.body;
}

function commonHeaders(res) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
}

function renderLogin(errorMsg = '') {
    const safeErr = errorMsg
        ? `<p class="err">${errorMsg.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]))}</p>`
        : '';
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="robots" content="noindex,nofollow,noarchive" />
<title>Dispatch Console</title>
<style>
  :root { color-scheme: dark; }
  body { margin:0; min-height:100vh; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    background: radial-gradient(1200px 600px at 20% -10%, #0a2247 0%, transparent 60%),
                radial-gradient(900px 500px at 120% 10%, rgba(251,191,36,.12) 0%, transparent 55%),
                linear-gradient(135deg,#02142b,#010812 60%);
    color:#f6f7fb; display:flex; align-items:center; justify-content:center; padding:2rem; }
  .card { width:min(420px,100%); background:rgba(5,20,40,.85); border:1px solid rgba(255,255,255,.12);
    border-radius:1.25rem; padding:2rem; box-shadow: 0 25px 60px rgba(2,17,41,.55); }
  h1 { margin:0 0 .5rem; font-size:1.4rem; }
  p { color:#8ea2c6; margin:0 0 1.25rem; }
  label { display:block; font-size:.85rem; color:#8ea2c6; margin-bottom:.4rem; }
  input { width:100%; box-sizing:border-box; padding:.75rem 1rem; border-radius:.75rem;
    border:1px solid rgba(255,255,255,.12); background:rgba(2,12,30,.8); color:#f6f7fb;
    font-size:1rem; outline:none; }
  input:focus { border-color:#fbbf24; }
  button { margin-top:1rem; width:100%; padding:.85rem 1rem; border-radius:.75rem; border:0;
    background:#fbbf24; color:#02142b; font-weight:600; font-size:1rem; cursor:pointer; }
  .err { margin-top:1rem; color:#ffb4b4; font-size:.9rem; }
  .sub { margin-top:1.25rem; color:#5d6c8b; font-size:.75rem; }
</style>
</head>
<body>
  <form class="card" method="POST" autocomplete="off">
    <h1>Dispatch Console</h1>
    <p>Restricted access. Enter passphrase to continue.</p>
    <label for="p">Passphrase</label>
    <input id="p" name="password" type="password" autofocus required />
    <button type="submit">Unlock</button>
    ${safeErr}
    <div class="sub">Session expires after 8 hours.</div>
  </form>
</body>
</html>`;
}

function renderDashboard() {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="robots" content="noindex,nofollow,noarchive" />
<title>Dispatch Console</title>
<style>
  :root { color-scheme: dark; --gold:#fbbf24; --slate:#8ea2c6; --line:rgba(255,255,255,.12); }
  * { box-sizing:border-box; }
  body { margin:0; min-height:100vh; font-family: system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
    background: radial-gradient(1400px 700px at 10% -10%, #0a2247 0%, transparent 60%),
                linear-gradient(135deg,#02142b,#010812 60%);
    color:#f6f7fb; }
  header { display:flex; gap:1rem; align-items:center; justify-content:space-between;
    padding:1rem 1.5rem; border-bottom:1px solid var(--line); position:sticky; top:0; z-index:5;
    background:rgba(2,12,30,.85); backdrop-filter:blur(12px); }
  header h1 { font-size:1.1rem; margin:0; letter-spacing:.08em; }
  header .tools { display:flex; gap:.5rem; align-items:center; flex-wrap:wrap; }
  select, input[type=search], button { padding:.5rem .8rem; border-radius:.6rem;
    border:1px solid var(--line); background:rgba(2,12,30,.8); color:#f6f7fb; font-size:.9rem; }
  button { cursor:pointer; }
  button.primary { background:var(--gold); color:#02142b; border-color:transparent; font-weight:600; }
  button.ghost { background:transparent; }
  main { padding:1.25rem 1.5rem 3rem; max-width:1400px; margin:0 auto; }
  .tabs { display:flex; gap:.25rem; border-bottom:1px solid var(--line); margin-bottom:1rem; }
  .tab { padding:.7rem 1.1rem; cursor:pointer; color:var(--slate); border-bottom:2px solid transparent; }
  .tab.active { color:#f6f7fb; border-bottom-color:var(--gold); }
  .meta { color:var(--slate); font-size:.85rem; margin-bottom:1rem; }
  .table-wrap { border:1px solid var(--line); border-radius:.75rem; overflow:hidden; background:rgba(5,20,40,.65); }
  table { width:100%; border-collapse:collapse; font-size:.88rem; }
  th, td { text-align:left; padding:.6rem .75rem; border-bottom:1px solid var(--line); vertical-align:top; }
  th { background:rgba(2,12,30,.85); color:var(--slate); font-weight:500; font-size:.78rem;
    text-transform:uppercase; letter-spacing:.06em; position:sticky; top:0; }
  tr:last-child td { border-bottom:0; }
  tr:hover td { background:rgba(251,191,36,.04); }
  .pill { display:inline-block; padding:.1rem .55rem; border-radius:999px; font-size:.72rem;
    border:1px solid var(--line); color:var(--slate); }
  .pill.ok { color:#8dd6a3; border-color:rgba(141,214,163,.25); }
  .pill.warn { color:#ffcf75; border-color:rgba(255,207,117,.25); }
  .pill.bad { color:#ff9a9a; border-color:rgba(255,154,154,.25); }
  .pill.gold { color:var(--gold); border-color:rgba(251,191,36,.35); }
  .muted { color:var(--slate); }
  .mono { font-family: ui-monospace, Menlo, Consolas, monospace; font-size:.78rem; color:var(--slate); }
  .empty { padding:2rem; text-align:center; color:var(--slate); }
  .body-cell { max-width:420px; white-space:pre-wrap; }
  .loading { padding:2rem; text-align:center; color:var(--slate); }
  .err-banner { padding:1rem; border:1px solid rgba(255,154,154,.3); background:rgba(80,10,10,.3);
    color:#ffd4d4; border-radius:.75rem; margin-bottom:1rem; }
  details summary { cursor:pointer; color:var(--slate); font-size:.82rem; }
  @media (max-width:700px) { .body-cell { max-width:240px; } header { padding:.75rem 1rem; } main { padding:1rem; } }
</style>
</head>
<body>
<header>
  <h1>DISPATCH CONSOLE</h1>
  <div class="tools">
    <select id="range">
      <option value="7">Last 7 days</option>
      <option value="30" selected>Last 30 days</option>
      <option value="60">Last 60 days</option>
      <option value="90">Last 90 days</option>
      <option value="120">Last 120 days</option>
    </select>
    <input id="search" type="search" placeholder="Search name / phone / text" />
    <button class="primary" id="refresh">Refresh</button>
    <button class="ghost" onclick="location.href='/api/admin/logout'">Logout</button>
  </div>
</header>
<main>
  <div class="tabs">
    <div class="tab active" data-tab="leads">Website Leads</div>
    <div class="tab" data-tab="messages">All Messages</div>
    <div class="tab" data-tab="calls">Calls</div>
  </div>
  <div class="meta" id="meta">Loading…</div>
  <div id="err"></div>
  <div id="view"><div class="loading">Loading dispatch data…</div></div>
</main>
<script>
(() => {
  const view = document.getElementById('view');
  const meta = document.getElementById('meta');
  const err = document.getElementById('err');
  const tabs = document.querySelectorAll('.tab');
  const search = document.getElementById('search');
  const range = document.getElementById('range');
  const refreshBtn = document.getElementById('refresh');
  let data = null;
  let active = 'leads';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function fmt(d) {
    if (!d) return '';
    const dt = new Date(d);
    if (Number.isNaN(+dt)) return '';
    return dt.toLocaleString();
  }
  function statusPill(status, ok=['delivered','sent','completed','received','answered']) {
    if (!status) return '<span class="pill muted">—</span>';
    const s = String(status).toLowerCase();
    const cls = ok.includes(s) ? 'ok' : (['failed','undelivered','busy','no-answer','canceled'].includes(s) ? 'bad' : 'warn');
    return '<span class="pill '+cls+'">'+esc(status)+'</span>';
  }
  function matchFilter(obj, q) {
    if (!q) return true;
    const hay = JSON.stringify(obj).toLowerCase();
    return hay.includes(q.toLowerCase());
  }
  function render() {
    if (!data) return;
    const q = search.value.trim();
    if (active === 'leads') {
      const rows = data.websiteLeads.filter(l => matchFilter(l, q));
      if (!rows.length) { view.innerHTML = '<div class="empty">No website leads in this range.</div>'; return; }
      view.innerHTML = '<div class="table-wrap"><table><thead><tr>' +
        '<th>Date</th><th>Name</th><th>Phone</th><th>Message</th>' +
        '</tr></thead><tbody>' +
        rows.map(l => '<tr>' +
          '<td class="mono">'+esc(fmt(l.date))+'</td>' +
          '<td>'+esc(l.name || '')+'</td>' +
          '<td>'+(l.phone ? '<a href="tel:'+esc(l.phone)+'">'+esc(l.phone)+'</a>' : '')+'</td>' +
          '<td class="body-cell">'+esc(l.message || '')+'</td>' +
        '</tr>').join('') +
        '</tbody></table></div>';
    } else if (active === 'messages') {
      const rows = data.messages.filter(m => matchFilter(m, q));
      if (!rows.length) { view.innerHTML = '<div class="empty">No messages.</div>'; return; }
      view.innerHTML = '<div class="table-wrap"><table><thead><tr>' +
        '<th>Date</th><th>Direction</th><th>From</th><th>To</th><th>Body</th><th>Status</th>' +
        '</tr></thead><tbody>' +
        rows.map(m => '<tr>' +
          '<td class="mono">'+esc(fmt(m.dateSent))+'</td>' +
          '<td><span class="pill '+ (m.direction && m.direction.startsWith('outbound') ? 'gold' : '') +'">'+esc(m.direction || '')+'</span></td>' +
          '<td class="mono">'+esc(m.from || '')+'</td>' +
          '<td class="mono">'+esc(m.to || '')+'</td>' +
          '<td class="body-cell">'+esc(m.body || '')+'</td>' +
          '<td>'+statusPill(m.status)+'</td>' +
        '</tr>').join('') +
        '</tbody></table></div>';
    } else {
      const rows = data.calls.filter(c => matchFilter(c, q));
      if (!rows.length) { view.innerHTML = '<div class="empty">No calls.</div>'; return; }
      view.innerHTML = '<div class="table-wrap"><table><thead><tr>' +
        '<th>Start</th><th>Direction</th><th>From</th><th>To</th><th>Duration</th><th>Status</th><th>Parent</th>' +
        '</tr></thead><tbody>' +
        rows.map(c => '<tr>' +
          '<td class="mono">'+esc(fmt(c.startTime))+'</td>' +
          '<td><span class="pill">'+esc(c.direction || '')+'</span></td>' +
          '<td class="mono">'+esc(c.from || '')+'</td>' +
          '<td class="mono">'+esc(c.to || '')+'</td>' +
          '<td class="mono">'+(c.duration ? esc(c.duration)+'s' : '—')+'</td>' +
          '<td>'+statusPill(c.status)+'</td>' +
          '<td class="mono">'+(c.parentCallSid ? esc(c.parentCallSid.slice(0,8))+'…' : '')+'</td>' +
        '</tr>').join('') +
        '</tbody></table></div>';
    }
  }
  async function load() {
    view.innerHTML = '<div class="loading">Loading…</div>';
    err.innerHTML = '';
    try {
      const res = await fetch('/api/admin/leads?days=' + encodeURIComponent(range.value), { credentials:'same-origin' });
      if (res.status === 401) { location.reload(); return; }
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || ('HTTP '+res.status));
      data = j;
      meta.textContent =
        'Last ' + j.days + ' days · ' +
        j.websiteLeads.length + ' website leads · ' +
        j.messages.length + ' messages · ' +
        j.calls.length + ' calls · updated ' + fmt(j.generatedAt);
      render();
    } catch (e) {
      err.innerHTML = '<div class="err-banner">Failed to load: ' + esc(e.message) + '</div>';
      view.innerHTML = '';
    }
  }
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    active = t.dataset.tab;
    render();
  }));
  search.addEventListener('input', () => render());
  range.addEventListener('change', load);
  refreshBtn.addEventListener('click', load);
  load();
})();
</script>
</body>
</html>`;
}

export default async function handler(req, res) {
    commonHeaders(res);

    if (req.method === 'POST') {
        const { password } = parseBody(req);
        if (!verifyPassword(password)) {
            res.status(401).setHeader('Content-Type', 'text/html; charset=utf-8');
            return res.send(renderLogin('Incorrect passphrase.'));
        }
        try {
            res.setHeader('Set-Cookie', createSessionCookie());
        } catch (e) {
            res.status(500).setHeader('Content-Type', 'text/html; charset=utf-8');
            return res.send(renderLogin(e.message));
        }
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(renderDashboard());
    }

    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET, POST');
        return res.status(405).send('Method not allowed');
    }

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (!isAuthenticated(req)) {
        return res.status(200).send(renderLogin());
    }
    return res.status(200).send(renderDashboard());
}
