const SUPABASE_URL = 'https://cpokymssuustyzemnndy.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_F_uKs6kh5gtBVtTD67qDUw_KW_yf-jd';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const authSection = document.getElementById('auth-section');
const appSection = document.getElementById('app-section');
const userBar = document.getElementById('user-bar');
const userEmailEl = document.getElementById('user-email');
const clubsListEl = document.getElementById('clubs-list');

// Hjælper til at lave en pæn URL-slug (f.eks. "DP klubben" -> "dp-klubben-482")
function makeSlug(name) {
  const base = name.toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const rand = Math.floor(100 + Math.random() * 900);
  return `${base || 'klub'}-${rand}`;
}

// 1. Håndtér Magic Link login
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
    .select('id, name, slug, invite_code, plan')
    .order('created_at', { ascending: false });

  if (error) {
    clubsListEl.innerHTML = `<p class="muted">Kunne ikke hente klubber: ${error.message}</p>`;
    return;
  }

  if (!data || data.length === 0) {
    clubsListEl.innerHTML = `<p class="muted">Du er ikke medlem af nogen vinklub endnu. Opret din første herunder.</p>`;
    return;
  }

  clubsListEl.innerHTML = data.map(c => `
    <div class="club-item">
      <div>
        <strong>${c.name}</strong><br/>
        <span class="muted">Invitationskode: ${c.invite_code} · Plan: ${c.plan}</span>
      </div>
      <button class="secondary" onclick="alert('Åbner ${c.name} (næste trin!)')">Åbn klub</button>
    </div>
  `).join('');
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

// 5. Lyt efter login-status
async function updateUI(session) {
  if (session?.user) {
    authSection.classList.add('hidden');
    appSection.classList.remove('hidden');
    userBar.classList.remove('hidden');
    userEmailEl.textContent = session.user.email;
    loadClubs();
  } else {
    authSection.classList.remove('hidden');
    appSection.classList.add('hidden');
    userBar.classList.add('hidden');
  }
}

sb.auth.getSession().then(({ data: { session } }) => updateUI(session));
sb.auth.onAuthStateChange((_event, session) => updateUI(session));
