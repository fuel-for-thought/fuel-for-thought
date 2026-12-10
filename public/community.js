import { addReportButton } from './report-control.js';
import { addHelpfulVote, updateHelpfulVote } from './helpful-vote.js';
import { loadPopular } from './popular.js';
import { setupPostPhotos } from './post-photos.js';
import { openAuth } from './auth-form.js';
import { formatMiles } from './geo.js';
import { setupReviewDrafts } from './review-drafts.js';
import { fillPostCard, postUrl } from './review-card.js';
import { requestJson } from './json-request.js';
import { TRAVEL_MODES, placeName, travelEstimates } from './review-data.js';

const search = document.querySelector('#search');

if (search) {
  const filters = Array.from(document.querySelectorAll('.filters button'));
  const feed = document.querySelector('#posts');
  const feedStatus = document.querySelector('#feed-status');
  const newPost = document.querySelector('#new-post');
  const form = document.querySelector('#post-form');
  const status = document.querySelector('#post-status');
  const closeReview = form.querySelector('.review-close');
  const empty = document.querySelector('#empty');

  const placeInput = form.elements.place;
  const mealInput = form.elements.meal;
  const placeOptions = document.querySelector('#review-places');
  const mealOptions = document.querySelector('#review-meals');
  const menuInfo = document.querySelector('#review-menu-info');
  const tripInfo = document.querySelector('#review-trip-info');
  let places = [];
  let placesRequest;
  let matchingPlaces = [];
  let activePlaceIndex = -1;
  let editingPost = null;
  const url = new URL(location.href);

  function selectedPlace() {
    const name = placeName(placeInput.value).toLowerCase();
    return places.find(place => place.name.toLowerCase() === name);
  }

  function updateReviewOptions() {
    const place = selectedPlace();
    mealOptions.replaceChildren(...(place?.meals ?? []).map(meal => new Option('', meal.name)));

    const meal = place?.meals.find(item => item.name.toLowerCase() === mealInput.value.trim().toLowerCase());
    const nutrition = meal?.nutrition;
    menuInfo.textContent = nutrition
      ? `Menu ${nutrition.basis === 'official' ? 'nutrition' : 'estimate'} · ${nutrition.calories} cal · ${nutrition.protein} g protein. Enter your own figures for a different portion.`
      : '';

    const estimates = travelEstimates(place);
    tripInfo.textContent = place?.distanceM != null
      ? `${formatMiles(place.distanceM)} away · ${TRAVEL_MODES.map(({ key, label }) => `${label} ${estimates[key]} min`).join(' · ')}. Estimates based on distance. Enter your own distance or times if you know them.`
      : 'Choose a listed place for estimates or enter your own distance and times.';
  }

  function setActivePlace(index) {
    const old = placeOptions.children[activePlaceIndex];
    old?.setAttribute('aria-selected', 'false');
    activePlaceIndex = index;
    const option = placeOptions.children[index];
    if (option) {
      option.setAttribute('aria-selected', 'true');
      placeInput.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    } else {
      placeInput.removeAttribute('aria-activedescendant');
    }
  }

  function closePlaceOptions() {
    setActivePlace(-1);
    placeOptions.hidden = true;
    placeInput.setAttribute('aria-expanded', 'false');
  }

  function showPlaceOptions() {
    const name = placeName(placeInput.value).toLowerCase();
    matchingPlaces = places.filter(place => place.name.toLowerCase().includes(name));
    closePlaceOptions();
    if (!matchingPlaces.length) return;
    placeOptions.replaceChildren(...matchingPlaces.map((place, index) => {
      const option = document.createElement('li');
      option.id = `review-place-option-${index}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.dataset.index = index;
      option.textContent = place.name;
      return option;
    }));
    placeOptions.hidden = false;
    placeInput.setAttribute('aria-expanded', 'true');
  }

  function choosePlace(index) {
    const prefix = placeInput.value.trimStart().startsWith('@') ? '@' : '';
    placeInput.value = prefix + matchingPlaces[index].name;
    closePlaceOptions();
    updateReviewOptions();
  }

  placeInput.addEventListener('focus', showPlaceOptions);
  placeInput.addEventListener('click', () => {
    if (placeOptions.hidden) showPlaceOptions();
  });
  placeInput.addEventListener('blur', closePlaceOptions);
  placeInput.addEventListener('input', () => {
    showPlaceOptions();
    updateReviewOptions();
  });
  placeInput.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (placeOptions.hidden) showPlaceOptions();
      if (placeOptions.hidden) return;
      event.preventDefault();
      const last = matchingPlaces.length - 1;
      const next = event.key === 'ArrowDown' ? Math.min(activePlaceIndex + 1, last)
        : activePlaceIndex <= 0 ? last : activePlaceIndex - 1;
      setActivePlace(next);
    } else if (event.key === 'Enter' && activePlaceIndex >= 0) {
      event.preventDefault();
      choosePlace(activePlaceIndex);
    } else if (event.key === 'Escape' && !placeOptions.hidden) {
      event.preventDefault();
      closePlaceOptions();
    }
  });

  // Keep focus in the text field while a pointer chooses an option.
  placeOptions.addEventListener('mousedown', event => event.preventDefault());
  placeOptions.addEventListener('click', event => {
    const option = event.target.closest('[role="option"]');
    if (option) choosePlace(Number(option.dataset.index));
  });

  function loadPlaces() {
    placesRequest ??= fetch('/api/restaurants')
      .then(response => {
        if (!response.ok) throw new Error('Place suggestions unavailable.');
        return response.json();
      })
      .then(data => {
        places = data.restaurants;
        updateReviewOptions();
        if (document.activeElement === placeInput) showPlaceOptions();
      })
      .catch(() => {
        menuInfo.textContent = 'Place suggestions are unavailable right now. You can still type a place and meal.';
        placesRequest = undefined;
      });
    return placesRequest;
  }

  mealInput.addEventListener('input', updateReviewOptions);
  const photos = setupPostPhotos(form);
  const drafts = setupReviewDrafts(form, {
    photos,
    refreshFields: updateReviewOptions,
    signIn: requirePostAccount,
  });

  function reviewInput() {
    const fields = new FormData(form);
    const review = {
      place: fields.get('place'),
      placeSlug: selectedPlace()?.slug,
      meal: fields.get('meal'),
      body: fields.get('body'),
      tags: fields.getAll('tags'),
    };
    for (const name of ['rating', 'price', 'calories', 'protein', 'distanceMiles', ...TRAVEL_MODES.map(({ key }) => key)]) {
      const value = fields.get(name);
      if (value !== '') review[name] = Number(value);
    }
    return { review, draftId: drafts.id(), photos: photos.read() };
  }

  function updateFeed() {
    const posts = Array.from(feed.querySelectorAll('.post'));
    const query = search.value.trim().toLowerCase();
    const selected = filters.filter(button => button.getAttribute('aria-pressed') === 'true')
      .map(button => button.textContent);
    for (const post of posts) {
      const matchesText = post.textContent.toLowerCase().includes(query);
      const tags = post.dataset.tags.split('|');
      post.hidden = !matchesText || !selected.every(tag => tags.includes(tag));
    }
    empty.hidden = posts.some(post => !post.hidden);
  }

  function addSaveButton(card, post) {
    const button = document.createElement('button');
    const message = document.createElement('small');
    message.setAttribute('role', 'status');
    button.type = 'button';
    button.className = 'bookmark-button';

    function showSaved(saved) {
      button.textContent = saved ? 'Saved' : 'Save post';
      button.setAttribute('aria-pressed', String(saved));
    }

    showSaved(Boolean(post.saved));
    button.addEventListener('click', async () => {
      button.disabled = true;
      message.textContent = '';
      try {
        const response = await fetch('/api/saved-posts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postId: post.id, saved: button.getAttribute('aria-pressed') !== 'true' }),
        });
        if (response.status === 401) {
          const signIn = document.createElement('a');
          signIn.href = '/sign-in?next=%2Fcommunity';
          signIn.textContent = 'Sign in to save posts.';
          message.replaceChildren(signIn);
          return;
        }
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not update saved posts.');
        showSaved(result.saved);
        loadPopular(popular);
      } catch (error) {
        message.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
    card.append(button, message);
  }

  function showPost(post) {
    const existing = feed.querySelector(`[data-saved-post="${CSS.escape(String(post.id))}"]`);
    if (existing) {
      updateHelpfulVote(existing, post);
      return;
    }

    const card = document.createElement('article');
    card.className = 'post';
    card.dataset.savedPost = post.id;
    fillPostCard(card, post);
    const actions = document.createElement('div');
    actions.className = 'post-card-actions';
    addHelpfulVote(actions, post, loadPosts);
    addSaveButton(actions, post);
    card.append(actions);
    addReportButton(card, 'post', post.id);
    feed.prepend(card);
  }

  async function loadPosts() {
    try {
      const response = await fetch('/api/posts');
      if (!response.ok) throw new Error('Could not load Community posts.');
      const { posts } = await response.json();
      for (const post of posts.slice().reverse()) showPost(post);
      updateFeed();
    } catch {
      feedStatus.textContent = 'Saved posts are unavailable right now. Try refreshing.';
    }
  }

  const popular = document.querySelector('[data-popular]');

  function showComposer(visible) {
    form.hidden = !visible;
    newPost.setAttribute('aria-expanded', String(visible));
    if (visible) {
      placeInput.focus();
      loadPlaces();
    } else {
      closePlaceOptions();
      newPost.focus();
    }
  }

  function closeComposer() {
    if (editingPost) location.assign(postUrl(editingPost));
    else showComposer(false);
  }

  closeReview.addEventListener('click', closeComposer);
  form.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented) closeComposer();
  });

  function requirePostAccount() {
    openAuth({
      message: 'Sign in or create a UH account to share a food find.',
      afterSignIn: () => {
        status.textContent = '';
        showComposer(true);
        loadPosts();
      },
    });
  }

  newPost.addEventListener('click', async () => {
    if (!form.hidden) return closeComposer();

    newPost.disabled = true;
    try {
      const response = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!response.ok) throw new Error('Could not check your session.');
      const { user } = await response.json();
      newPost.disabled = false;
      if (user) showComposer(true);
      else {
        newPost.focus();
        requirePostAccount();
      }
    } catch {
      feedStatus.textContent = 'Could not check if you’re signed in. Please try again.';
    } finally {
      newPost.disabled = false;
    }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!photos.checkReady()) return;
    drafts.setPublishing(true);
    status.textContent = editingPost ? 'Saving changes…' : 'Publishing…';

    try {
      const input = reviewInput();
      if (editingPost) {
        await requestJson('/api/post?id=' + encodeURIComponent(editingPost), { action: 'edit', review: input.review, photos: input.photos });
        location.assign(postUrl(editingPost));
        return;
      }
      const data = await requestJson('/api/posts', input);
      showPost(data.post);
      feed.querySelector(`[data-saved-post="${CSS.escape(String(data.post.id))}"]`)?.classList.add('is-new');
      drafts.clearPublished();
      search.value = '';
      for (const filter of filters) filter.setAttribute('aria-pressed', 'false');
      updateFeed();
      status.textContent = '';
      if (!form.hidden) showComposer(false);
      feedStatus.textContent = 'Review published.';
      loadPopular(popular);
    } catch (error) {
      status.textContent = error.status === 401 ? 'Sign in to continue. Your changes are still here.' : error.message;
      if (error.status === 401 && !form.hidden) requirePostAccount();
    } finally {
      drafts.setPublishing(false);
    }
  });

  async function openSavedWork() {
    const draftId = url.searchParams.get('draft');
    const editId = url.searchParams.get('edit');
    if (!draftId && !editId) return;
    try {
      if (editId) {
        const { post, photos: attachments } = await requestJson('/api/post?id=' + encodeURIComponent(editId) + '&edit=1');
        if (!post.own) throw new Error('This review is unavailable for editing.');
        editingPost = post.id;
        const review = post.review;
        form.querySelector('h2').textContent = review ? 'Edit review' : 'Add review details';
        form.querySelector('[type="submit"]').textContent = 'Save changes';
        form.querySelector('#review-drafts').hidden = true;
        form.querySelector('#review-save-draft').hidden = true;
        const fields = { body: post.body, photos: attachments };
        if (review) {
          Object.assign(fields, {
            place: review.place,
            meal: review.meal,
            rating: String(review.rating),
            tags: review.tags,
          });
          if (review.priceCents != null) fields.price = String(review.priceCents / 100);
          for (const key of ['calories', 'protein']) {
            if (review[key]?.source === 'reported') fields[key] = String(review[key].value);
          }
          if (review.distanceReported) fields.distanceMiles = String(Math.round(review.distanceM / 160.9344) / 10);
          for (const { key } of TRAVEL_MODES) {
            if (review.times[key]?.source === 'reported') fields[key] = String(review.times[key].minutes);
          }
          // The saved place can have a different display name now.
          await loadPlaces();
          fields.place = places.find(place => place.slug === review.placeSlug)?.name ?? fields.place;
        }
        drafts.load({ fields });
      } else {
        const { draft } = await requestJson('/api/post-drafts?id=' + encodeURIComponent(draftId));
        drafts.load(draft);
        url.searchParams.delete('draft');
        history.replaceState(history.state, '', url);
      }
      showComposer(true);
    } catch (error) {
      feedStatus.textContent = error.message;
    }
  }

  loadPosts();
  loadPopular(popular);
  openSavedWork();
  search.addEventListener('input', updateFeed);
  for (const button of filters) {
    button.addEventListener('click', () => {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') === 'false'));
      updateFeed();
    });
  }
}
