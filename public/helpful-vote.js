import { openAuth } from './auth-form.js';
import { icons } from './icons.js';
import { requestJson } from './json-request.js';

export function updateHelpfulVote(container, post) {
  const button = container.querySelector('.helpful-vote');
  if (button && !button.disabled) renderVote(button, post);
}

function renderVote(button, { helpful_count: count = 0, helpful_voted: voted = false }) {
  button.setAttribute('aria-pressed', String(voted));
  button.querySelector('span').textContent = `${count} ${count === 1 ? 'person' : 'people'} found this helpful`;
}

export function addHelpfulVote(container, post, onSignIn = () => {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'helpful-vote';
  button.innerHTML = icons.thumbsUp + '<span></span>';
  renderVote(button, post);

  const status = document.createElement('small');
  status.className = 'helpful-status';
  status.setAttribute('role', 'status');

  async function save(helpful, promptForSignIn = true) {
    button.disabled = true;
    status.textContent = '';
    try {
      const result = await requestJson('/api/post-helpful', { postId: post.id, helpful });
      renderVote(button, result);
    } catch (error) {
      if (error.status === 401 && promptForSignIn) {
        button.disabled = false;
        button.focus({ preventScroll: true });
        openAuth({
          message: 'Sign in to mark this post as helpful.',
          afterSignIn: async () => {
            await save(true, false);
            onSignIn();
          },
        });
      } else {
        status.textContent = error.message;
      }
    } finally {
      button.disabled = false;
    }
  }

  button.addEventListener('click', () => save(button.getAttribute('aria-pressed') !== 'true'));
  container.append(button, status);
}
