const SUPABASE_URL = 'https://cpokymssuustyzemnndy.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_F_uKs6kh5gtBVtTD67qDUw_KW_yf-jd';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const authSection = document.getElementById('auth-section');
const appSection = document.getElementById('app-section');
const clubView = document.getElementById('club-view');
const userBar = document.getElementById('user-bar');
const userEmailEl = document.getElementById('user-email');
const clubsListEl = document.getElementById('clubs-list');

let currentClubs = [];
let activeClub = null;

function makeSlug(name) {
  const base = name.toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const rand = Math.floor(100 + Math.random() * 900);
  return `${base || 'klub'}-${rand}`;
}

// 1. Magic Link login
document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const msgEl = document.getElementById('auth-msg');

  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin }
  });

  msgEl.classList.remove('hidden');
  msgEl.textContent = error
    ? `Fejl: ${error.message}`
    : 'Tjek din indbakke! Vi har sendt et login-link til dig.';
});

// 2. Log ud
document.getElementById('logout-btn').addEventListener('click', async () => {
  await sb.auth.signOut();
});

// 3. Hent brugerens klubber
async function loadClubs() {
  const { data, error } = await sb
    .from('clubs')
    .select('id, name, slug, invite_code, plan, default_rating_scale')
    .order('created_at', { ascending: false });

  if (error) {
    clubsListEl.innerHTML = `<p class="muted">Kunne ikke hente klubber: ${error.message}</p>`;
    return;
  }

  currentClubs = data || [];
  if (currentClubs.length === 0) {
    clubsListEl.innerHTML = `<p class="muted">Du er ikke medlem af nogen vinklub endnu. Opret din første herunder.</p>`;
    return;
  }

  clubsListEl.innerHTML = currentClubs.map(c => `
    <div class="list-item">
      <div>
        <strong>${c.name}</strong><br/>
        <span class="muted">Invitationskode: ${c.invite_code} · Skala: 1–${c.default_rating_scale}</span>
      </div>
      <button class="secondary open-club-btn" data-id="${c.id}">Åbn klub</button>
    </div>
  `).join('');

  document.querySelectorAll('.open-club-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const club = currentClubs.find(c => c.id === btn.dataset.id);
      if (club) openClub(club);
    });
  });
}

// 4. Opret ny vinklub
document.getElementById('create-club-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msgEl = document.getElementById('club-msg');
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;

  const name = document.getElementById('club-name').value.trim();
  const scale = parseInt(document.getElementById('club-scale').value, 10);

  const { error } = await sb.from('clubs').insert({
    name,
    slug: makeSlug(name),
    owner_id: user.id,
    default_rating_scale: scale
  });

  msgEl.classList.remove('hidden');
  if (error) {
    msgEl.textContent = `Fejl: ${error.message}`;
  } else {
    msgEl.textContent = `Klubben "${name}" er oprettet!`;
    document.getElementById('club-name').value = '';
    loadClubs();
  }
});

// 5. Åbn en klub
function openClub(club) {
  activeClub = club;
  appSection.classList.add('hidden');
  clubView.classList.remove('hidden');

  document.getElementById('active-club-name').textContent = club.name;
  document.getElementById('active-club-meta').textContent =
    `Invitationskode: ${club.invite_code} · Standard skala: 1–${club.default_rating_scale} · Plan: ${club.plan}`;
  document.getElementById('tasting-date').value = new Date().toISOString().split('T')[0];

  loadTastings();
  loadMembers();
}

document.getElementById('back-to-clubs-btn').addEventListener('click', () => {
  activeClub = null;
  clubView.classList.add('hidden');
  appSection.classList.remove('hidden');
  loadClubs();
});

// Faner inde i klubben
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('tab-tastings').classList.toggle('hidden', tab !== 'tastings');
    document.getElementById('tab-members').classList.toggle('hidden', tab !== 'members');
  });
});

// 6. Hent & opret smagninger
async function loadTastings() {
  if (!activeClub) return;
  const listEl = document.getElementById('tastings-list');
  const { data, error } = await sb
    .from('tastings')
    .select('id, title, tasting_date, mode, status, menu, join_code')
    .eq('club_id', activeClub.id)
    .order('tasting_date', { ascending: false });

  if (error) {
    listEl.innerHTML = `<p class="muted">Fejl: ${error.message}</p>`;
    return;
  }

  if (!data || data.length === 0) {
    listEl.innerHTML = `<p class="muted">Ingen smagninger endnu. Opret jeres første herover.</p>`;
    return;
  }

  listEl.innerHTML = data.map(t => `
    <div class="list-item">
      <div>
        <strong>${t.title}</strong> <span class="badge">${t.mode === 'blind' ? 'Blindsmagning' : 'Åben'}</span><br/>
        <span class="muted">${t.tasting_date}${t.menu ? ' · Menu: ' + t.menu : ''} · Kode: ${t.join_code}</span>
      </div>
      <span class="badge">${t.status}</span>
    </div>
  `).join('');
}

document.getElementById('create-tasting-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!activeClub) return;
  const msgEl = document.getElementById('tasting-msg');

  const title = document.getElementById('tasting-title').value.trim();
  const tasting_date = document.getElementById('tasting-date').value;
  const mode = document.getElementById('tasting-mode').value;
  const menu = document.getElementById('tasting-menu').value.trim() || null;

  const { error } = await sb.from('tastings').insert({
    club_id: activeClub.id,
    title,
    tasting_date,
    mode,
    menu,
    rating_scale: activeClub.default_rating_scale
  });

  msgEl.classList.remove('hidden');
  if (error) {
    msgEl.textContent = `Fejl: ${error.message}`;
  } else {
    msgEl.textContent = `Smagningen "${title}" er oprettet!`;
    document.getElementById('tasting-title').value = '';
    document.getElementById('tasting-menu').value = '';
    loadTastings();
  }
});

// 7. Hent & tilføj medlemmer/profiler
async function loadMembers() {
  if (!activeClub) return;
  const listEl = document.getElementById('members-list');
  const { data, error } = await sb
    .from('club_members')
    .select('id, display_name, role, user_id')
    .eq('club_id', activeClub.id)
    .order('joined_at', { ascending: true });

  if (error) {
    listEl.innerHTML = `<p class="muted">Fejl: ${error.message}</p>`;
    return;
  }

  listEl.innerHTML = (data || []).map(m => `
    <div class="list-item">
      <div>
        <strong>${m.display_name}</strong><br/>
        <span class="muted">${m.user_id ? 'Aktiv bruger' : 'Profil (ikke tilknyttet login endnu)'}</span>
      </div>
      <span class="badge">${m.role}</span>
    </div>
  `).join('');
}

document.getElementById('add-member-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!activeClub) return;
  const msgEl = document.getElementById('member-msg');
  const display_name = document.getElementById('member-name').value.trim();

  const { error } = await sb.from('club_members').insert({
    club_id: activeClub.id,
    display_name,
    role: 'member'
  });

  msgEl.classList.remove('hidden');
  if (error) {
    msgEl.textContent = `Fejl: ${error.message}`;
  } else {
    msgEl.textContent = `Profilen "${display_name}" er tilføjet!`;
    document.getElementById('member-name').value = '';
    loadMembers();
  }
});

// 8. Lyt efter login-status
async function updateUI(session) {
  if (session?.user) {
    authSection.classList.add('hidden');
    clubView.classList.add('hidden');
    appSection.classList.remove('hidden');
    userBar.classList.remove('hidden');
    userEmailEl.textContent = session.user.email;
    loadClubs();
  } else {
    authSection.classList.remove('hidden');
    appSection.classList.add('hidden');
    clubView.classList.add('hidden');
    userBar.classList.add('hidden');
  }
}

sb.auth.getSession().then(({ data: { session } }) => updateUI(session));
sb.auth.onAuthStateChange((_event, session) => updateUI(session));
sb.auth.getSession().then(({ data: { session } }) => updateUI(session));
sb.auth.onAuthStateChange((_event, session) => updateUI(session));
