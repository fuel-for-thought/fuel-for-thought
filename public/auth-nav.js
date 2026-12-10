// Show the signed-in student’s profile link and sign-out control.
const link = document.querySelector('#auth-nav');

async function load() {
  if (!link.isConnected) return;
  try {
    const response = await fetch('/api/auth/me', { cache: 'no-store' });
    if (!response.ok) return;
    const { user } = await response.json();
    if (!user) return;

    const box = document.createElement('span');
    box.className = 'signin signed-in';
    const name = document.createElement('span');
    name.textContent = user.name;
    name.title = user.email;
    const profile = document.createElement('a');
    profile.className = 'avatar profile-nav-link';
    profile.href = '/my-profile';
    profile.setAttribute('aria-label', 'My profile');
    profile.title = 'My profile';
    profile.textContent = user.name.trim().split(/\s+/)
      .slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
    if (user.avatar) {
      const picture = document.createElement('img');
      picture.className = 'avatar-picture';
      picture.src = user.avatar;
      picture.alt = '';
      profile.replaceChildren(picture);
    }
    if (location.pathname.replace(/\/$/, '') === profile.pathname) {
      profile.setAttribute('aria-current', 'page');
    }

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Sign out';
    button.addEventListener('click', async () => {
      button.disabled = true;
      await fetch('/api/auth/signout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      location.assign('/');
    });
    box.append(name, profile, button);
    link.replaceWith(box);
  } catch {
    // Leave the Sign in link if the account service can't be reached.
  }
}

if (link) {
  load();
  document.addEventListener('auth:changed', load);
}
