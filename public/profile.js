const status = document.querySelector('#profile-status');
const guest = document.querySelector('#profile-guest');
const account = document.querySelector('#profile-account');

async function loadProfile() {
  try {
    const response = await fetch('/api/auth/me', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load profile');

    const { user } = await response.json();
    if (!user) {
      status.textContent = 'Sign in to view your profile.';
      guest.hidden = false;
      return;
    }

    document.querySelector('#profile-name').textContent = user.name;
    document.querySelector('#profile-email').textContent = user.email;
    document.querySelector('#profile-initials').textContent = user.name.trim().split(/\s+/)
      .slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
    status.hidden = true;
    account.hidden = false;
  } catch {
    status.textContent = 'Your profile couldn’t load. Refresh the page to try again.';
  }
}

loadProfile();
