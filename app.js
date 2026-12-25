const SUPABASE_URL = 'https://qrrijjpindobskrztexq.supabase.co';
const SUPABASE_KEY = 'sb_publishable_M0dv8YjgxLXt1rlWYCvPoQ_fQNxC1O5';
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let state = {
  user: null,
  profile: null,
  tab: 'feed',
  authMode: 'login',
  posts: [],
  users: [],
  loading: true,
  error: ''
};

async function init() {
  const { data: { session } } = await sb.auth.getSession();
  if (session?.user) {
    state.user = session.user;
    await loadProfile();
    await loadPosts();
  }
  state.loading = false;
  render();
}

async function loadProfile() {
  const { data } = await sb.from('profiles').select('*').eq('id', state.user.id).single();
  state.profile = data;
}

async function loadPosts() {
  const { data, error } = await sb
    .from('posts')
    .select('*, profiles(username, full_name), likes(user_id), comments(id, content, profiles(username))')
    .order('created_at', { ascending: false });
  if (!error) state.posts = data || [];
}

async function handleAuth(e) {
  e.preventDefault();
  state.error = '';
  const email = e.target.email.value.trim();
  const password = e.target.password.value;

  if (state.authMode === 'login') {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) { state.error = error.message; return render(); }
    state.user = data.user;
    await loadProfile();
    await loadPosts();
    render();
  } else {
    const full_name = e.target.full_name.value.trim();
    const username = e.target.username.value.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) { state.error = error.message; return render(); }
    if (data.user) {
      await sb.from('profiles').insert({ id: data.user.id, full_name, username, bio: 'Hey there! I am using Mehar.' });
      state.user = data.user;
      await loadProfile();
      await loadPosts();
      render();
    }
  }
}

async function handleCreatePost(e) {
  e.preventDefault();
  const file = e.target.photo.files[0];
  const caption = e.target.caption.value.trim();
  if (!file) return alert('Please select a photo first.');

  const btn = e.target.querySelector('button');
  btn.disabled = true;
  btn.innerText = 'Uploading...';

  const fileName = `${state.user.id}-${Date.now()}.${file.name.split('.').pop()}`;
  const { error: upErr } = await sb.storage.from('posts').upload(fileName, file);
  if (upErr) { btn.disabled = false; btn.innerText = 'Share Post'; return alert(upErr.message); }

  const { data: urlData } = sb.storage.from('posts').getPublicUrl(fileName);
  const { error: dbErr } = await sb.from('posts').insert({
    user_id: state.user.id,
    caption,
    image_url: urlData.publicUrl
  });

  if (dbErr) { btn.disabled = false; btn.innerText = 'Share Post'; return alert(dbErr.message); }
  await loadPosts();
  state.tab = 'feed';
  render();
}

async function toggleLike(postId, isLiked) {
  if (isLiked) {
    await sb.from('likes').delete().eq('user_id', state.user.id).eq('post_id', postId);
  } else {
    await sb.from('likes').insert({ user_id: state.user.id, post_id: postId });
  }
  await loadPosts();
  render();
}

async function addComment(e, postId) {
  e.preventDefault();
  const input = e.target.comment;
  const content = input.value.trim();
  if (!content) return;
  await sb.from('comments').insert({ user_id: state.user.id, post_id: postId, content });
  input.value = '';
  await loadPosts();
  render();
}

async function searchUsers(q) {
  if (!q.trim()) { state.users = []; return render(); }
  const { data } = await sb.from('profiles').select('*').ilike('username', `%${q}%`).limit(20);
  state.users = data || [];
  render();
}

async function logout() {
  await sb.auth.signOut();
  state.user = null;
  state.profile = null;
  render();
}

function render() {
  const app = document.getElementById('app');
  if (state.loading) {
    app.innerHTML = `<div class="flex items-center justify-center h-screen text-rose-500 font-bold text-2xl">Mehar...</div>`;
    return;
  }

  if (!state.user) {
    app.innerHTML = `
      <div class="max-w-md mx-auto px-6 pt-16">
        <div class="text-center mb-8">
          <div class="w-16 h-16 bg-gradient-to-tr from-rose-500 to-orange-400 rounded-2xl mx-auto flex items-center justify-center text-3xl shadow-lg mb-4">♥</div>
          <h1 class="text-3xl font-extrabold tracking-tight">Mehar</h1>
          <p class="text-zinc-400 text-sm mt-1">Connect with your world</p>
        </div>
        <form onsubmit="handleAuth(event)" class="space-y-4">
          ${state.authMode === 'signup' ? `
            <input name="full_name" required placeholder="Full Name" class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-rose-500" />
            <input name="username" required placeholder="Username (e.g. zayan_01)" class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-rose-500" />
          ` : ''}
          <input name="email" type="email" required placeholder="Email address" class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-rose-500" />
          <input name="password" type="password" minlength="6" required placeholder="Password (6+ characters)" class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-rose-500" />
          ${state.error ? `<div class="bg-red-950/60 border border-red-800 text-red-300 text-sm p-3 rounded-xl">${state.error}</div>` : ''}
          <button type="submit" class="w-full bg-rose-500 hover:bg-rose-600 font-semibold py-3 rounded-xl transition">${state.authMode === 'login' ? 'Log In' : 'Create Account'}</button>
        </form>
        <p class="text-center text-sm text-zinc-400 mt-6">
          ${state.authMode === 'login'
            ? `Don't have an account? <button onclick="state.authMode='signup';state.error='';render()" class="text-rose-400 font-semibold">Sign Up</button>`
            : `Already have an account? <button onclick="state.authMode='login';state.error='';render()" class="text-rose-400 font-semibold">Log In</button>`}
        </p>
      </div>`;
    return;
  }

  let content = '';
  if (state.tab === 'feed') {
    content = state.posts.length === 0
      ? `<div class="text-center py-20 text-zinc-500"><p class="text-lg">No posts yet</p><p class="text-sm mt-1">Tap + below to share the first photo on Mehar!</p></div>`
      : state.posts.map(p => {
          const isLiked = p.likes?.some(l => l.user_id === state.user.id);
          return `
            <div class="bg-zinc-900/70 border border-zinc-800/80 rounded-2xl mb-5 overflow-hidden">
              <div class="flex items-center gap-3 p-3.5">
                <div class="w-9 h-9 rounded-full bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center font-bold text-sm uppercase">
                  ${(p.profiles?.username || 'M')[0]}
                </div>
                <div>
                  <div class="font-semibold text-sm">${p.profiles?.full_name || 'Mehar User'}</div>
                  <div class="text-xs text-zinc-400">@${p.profiles?.username || 'user'}</div>
                </div>
              </div>
              <img src="${p.image_url}" class="w-full max-h-[460px] object-cover bg-zinc-950" />
              <div class="p-4">
                <div class="flex items-center gap-4 mb-2">
                  <button onclick="toggleLike('${p.id}', ${isLiked})" class="flex items-center gap-1.5 text-sm font-semibold ${isLiked ? 'text-rose-500' : 'text-zinc-300'}">
                    <span class="text-xl">${isLiked ? '❤️' : '🤍'}</span> ${p.likes?.length || 0}
                  </button>
                  <span class="text-sm text-zinc-400">💬 ${p.comments?.length || 0}</span>
                </div>
                ${p.caption ? `<p class="text-sm text-zinc-200 mb-3"><span class="font-semibold mr-1.5">@${p.profiles?.username || 'user'}</span>${p.caption}</p>` : ''}
                <div class="space-y-1 mb-3">
                  ${(p.comments || []).map(c => `<div class="text-xs text-zinc-300"><span class="font-semibold text-zinc-100">@${c.profiles?.username || 'user'}:</span> ${c.content}</div>`).join('')}
                </div>
                <form onsubmit="addComment(event, '${p.id}')" class="flex gap-2">
                  <input name="comment" placeholder="Add a comment..." class="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none" />
                  <button class="text-rose-400 text-xs font-semibold px-2">Post</button>
                </form>
              </div>
            </div>`;
        }).join('');
  } else if (state.tab === 'search') {
    content = `
      <div class="pt-2">
        <input oninput="searchUsers(this.value)" placeholder="Search people by username..." class="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white mb-4 focus:outline-none focus:border-rose-500" />
        <div class="space-y-3">
          ${state.users.map(u => `
            <div class="flex items-center gap-3 bg-zinc-900/60 p-3 rounded-xl border border-zinc-800">
              <div class="w-10 h-10 rounded-full bg-rose-500 flex items-center justify-center font-bold uppercase">${(u.username || 'U')[0]}</div>
              <div>
                <div class="font-semibold text-sm">${u.full_name || 'User'}</div>
                <div class="text-xs text-zinc-400">@${u.username}</div>
              </div>
            </div>`).join('')}
        </div>
      </div>`;
  } else if (state.tab === 'create') {
    content = `
      <form onsubmit="handleCreatePost(event)" class="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4 mt-2">
        <h2 class="text-lg font-bold">New Post</h2>
