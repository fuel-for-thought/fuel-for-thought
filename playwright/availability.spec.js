import { test, expect } from '@playwright/test';

const student = { id: 1, name: 'Test Student', email: 'student@hawaii.edu', isAdmin: true, is_admin: true, created_at: '2026-12-01T18:00:00Z' };
const meal = { id: 1, name: 'Poke bowl', price: 8, tags: [], reports: 0 };
const place = {
  id: 1, slug: 'food-truck-row', name: 'Food Truck Row', category: 'Food trucks',
  area: 'On campus', tags: [], walkMinutes: 3, distanceM: 200, meals: [meal],
};
const origin = { name: 'Campus Center', lat: 21.3, lng: -157.8 };
const post = {
  id: 1, title: 'Lunch on campus', body: 'A quick lunch near class.',
  author_name: student.name, own: true, created_at: '2026-12-01T18:00:00Z',
  helpful_count: 0, helpful_voted: false,
};
const parentComment = {
  id: 1, author_name: 'Another Student', body: 'Was there a line?',
  created_at: post.created_at, own: false, parent_comment_id: null,
};

async function mockApi(page, { signedIn = true, handlers = {} } = {}) {
  const defaults = {
    '/api/auth/me': { user: signedIn ? student : null },
    '/api/restaurants': url => url.searchParams.has('slug')
      ? { restaurant: place, origin }
      : { restaurants: [place], origin },
    '/api/posts': { posts: [post] },
    '/api/post': { post, signedIn, comments: [parentComment], similar: [] },
    '/api/popular-places': { places: [], posts: [] },
    '/api/goals': { goals: null, signedIn },
    '/api/profile': { posts: [], ownPosts: [], ownComments: [] },
    '/api/saved-food': { meals: [], places: [] },
    '/api/post-drafts': { drafts: [] },
    '/api/admin': { items: [student], hasNext: false },
  };
  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const handler = handlers[`${method} ${url.pathname}`]
      ?? (method === 'GET' ? defaults[url.pathname] : undefined);
    if (!handler) return route.fulfill({ status: 404, json: { error: 'No test fixture for this request.' } });
    const body = request.postDataJSON();
    const json = typeof handler === 'function' ? await handler(url, body, route) : handler;
    return route.fulfill({ json });
  });
}

const pages = [
  ['/', '#food-query', null],
  ['/find-food', '#food-query', null],
  ['/admin', '#admin-table', 'Test Student'],
  ['/community', 'main', post.title],
  ['/contact', '#contact-form', 'What are you telling us about?'],
  ['/place?slug=food-truck-row', '#place-name', place.name],
  ['/place-1', 'main h1', null],
  ['/place-2', 'main h1', null],
  ['/place-3', 'main h1', null],
  ['/place-4', 'main h1', null],
  ['/post?id=1', '#post-page-card h1', post.title],
  ['/photo-credits', 'main h1', 'Photo credits'],
  ['/my-goals', '#goals-form', 'Weekly food budget'],
  ['/my-profile', '#profile-account', 'Account details'],
  ['/project', 'main h1', 'Project home'],
];

for (const [path, selector, text] of pages) {
  test(`${path} displays its content`, async ({ page }) => {
    await mockApi(page);
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    const content = page.locator(selector);
    await expect(content).toBeVisible();
    if (text) await expect(content).toContainText(text);
  });
}

for (const [path, mode, heading] of [
  ['/sign-in', 'signin', 'Sign in'],
  ['/sign-up', 'signup', 'Create an account'],
]) {
  test(`${heading} submits valid account details`, async ({ page }) => {
    await mockApi(page, {
      signedIn: false,
      handlers: {
        [`POST /api/auth/${mode}`]: (_url, body) => {
          expect(body).toMatchObject({ email: student.email, password: 'A test password' });
          if (mode === 'signup') expect(body.name).toBe(student.name);
          return { user: student };
        },
      },
    });
    await page.goto(path);
    const dialog = page.locator('#auth-dialog');
    await expect(dialog.getByRole('heading', { name: heading })).toBeVisible();
    if (mode === 'signup') await dialog.locator('#auth-name').fill(student.name);
    await dialog.locator('#auth-email').fill(student.email);
    await dialog.locator('#auth-password').fill('A test password');
    if (mode === 'signup') await dialog.locator('#auth-confirm').fill('A test password');
    const submitted = page.waitForResponse(response => response.url().endsWith(`/api/auth/${mode}`) && response.request().method() === 'POST');
    await dialog.getByRole('button', { name: heading, exact: true }).click();
    expect((await submitted).ok()).toBe(true);
    await expect(dialog).toBeHidden();
  });
}

test('Find food submits a search and generates a matching meal', async ({ page }) => {
  await mockApi(page);
  await page.goto('/find-food');
  await expect(page.getByRole('heading', { name: place.name })).toBeVisible();
  await page.locator('#food-query').fill('poke');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/q=poke/);
  await expect(page.getByRole('heading', { name: place.name })).toBeVisible();
  await page.getByRole('button', { name: 'Generate a meal' }).click();
  await expect(page.locator('#meal-generator')).toContainText(meal.name);
});

test('My goals submits a budget and confirms the save', async ({ page }) => {
  await mockApi(page, {
    handlers: {
      'GET /api/goals': { goals: null, signedIn: true },
      'POST /api/goals': (_url, body) => {
        expect(body.budget).toBe('100');
        return { goals: body };
      },
    },
  });
  await page.goto('/my-goals');
  await page.getByRole('spinbutton', { name: /How much can you spend/ }).fill('100');
  await page.getByRole('button', { name: /save.*goals/i }).click();
  await expect(page.locator('#goals-status')).toHaveText('Goals saved to your account.');
});

test('Contact us submits a valid message', async ({ page }) => {
  await mockApi(page, {
    handlers: {
      'POST /api/contact': (_url, body) => {
        expect(body).toMatchObject({ kind: 'other', message: 'Please add more campus dining information.' });
        return { sent: true };
      },
    },
  });
  await page.goto('/contact');
  await page.getByRole('radio', { name: 'Something else' }).check();
  await page.locator('#contact-form textarea[name="message"]').fill('Please add more campus dining information.');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('#contact-status')).toContainText('Your message is on its way');
});

test('Community saves a draft and publishes a meal review', async ({ page }) => {
  await mockApi(page, {
    handlers: {
      'POST /api/post-drafts': (_url, body) => {
        expect(body.fields.meal).toBe('Chicken bowl');
        return { draft: { id: 2, fields: body.fields, updated_at: post.created_at } };
      },
      'POST /api/posts': (_url, body) => {
        expect(body.review).toMatchObject({ place: 'Test Restaurant', meal: 'Chicken bowl', rating: 5 });
        return { post: { ...post, id: 2, title: 'Chicken bowl' } };
      },
    },
  });
  await page.goto('/community');
  await page.getByRole('button', { name: 'New post' }).click();
  const form = page.locator('#post-form');
  await form.getByRole('combobox', { name: 'Place' }).fill('Test Restaurant');
  await form.locator('[name="meal"]').fill('Chicken bowl');
  await form.getByRole('radio', { name: '5 stars' }).check();
  const saved = page.waitForResponse(response => response.url().endsWith('/api/post-drafts') && response.request().method() === 'POST');
  await form.getByRole('button', { name: 'Save draft' }).click();
  expect((await saved).ok()).toBe(true);
  await form.getByRole('button', { name: 'Publish review' }).click();
  await expect(page.getByRole('heading', { name: 'Chicken bowl' })).toBeVisible();
});

test('A post accepts both a comment and a threaded reply', async ({ page }) => {
  await mockApi(page, {
    handlers: {
      'POST /api/post': (_url, body) => {
        expect(body.action).toBe('comment');
        expect(body.body).toBe(body.parentCommentId ? 'The line moved quickly.' : 'Thanks for the suggestion.');
        return { comment: { ...parentComment, id: body.parentCommentId ? 3 : 2, body: body.body, parent_comment_id: body.parentCommentId ?? null } };
      },
    },
  });
  await page.goto('/post?id=1');
  await page.getByLabel('Add a comment').fill('Thanks for the suggestion.');
  await page.getByRole('button', { name: 'Post comment' }).click();
  await expect(page.locator('#comment-2')).toContainText('Thanks for the suggestion.');
  const thread = page.locator('#comment-1');
  await thread.getByRole('button', { name: 'Reply', exact: true }).click();
  await thread.getByLabel('Your reply').fill('The line moved quickly.');
  await thread.getByRole('button', { name: 'Post reply' }).click();
  await expect(thread.locator('.comment-replies-list')).toContainText('The line moved quickly.');
});

test('My profile submits a username and a password change', async ({ page }) => {
  let name = student.name;
  await mockApi(page, {
    handlers: {
      'GET /api/auth/me': () => ({ user: { ...student, name } }),
      'POST /api/profile': (_url, body) => {
        if (body.action === 'update') {
          expect(body.name).toBe('Test Reviewer');
          name = body.name;
        } else {
          expect(body).toEqual({ action: 'change-password', currentPassword: 'Old test password', newPassword: 'New test password' });
        }
        return { updated: true };
      },
    },
  });
  await page.goto('/my-profile');
  await page.getByLabel('Username', { exact: true }).fill('Test Reviewer');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('.signed-in')).toContainText('Test Reviewer');
  await page.getByRole('link', { name: 'Change password' }).click();
  await page.getByLabel('Current password', { exact: true }).fill('Old test password');
  await page.getByLabel('New password', { exact: true }).fill('New test password');
  await page.getByLabel('Confirm new password').fill('New test password');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.locator('#change-password-status')).toHaveText('Password updated.');
});

test('Admin submits a user search', async ({ page }) => {
  await mockApi(page, {
    handlers: {
      'GET /api/admin': url => ({
        items: url.searchParams.get('q') === 'Test' ? [student] : [{ ...student, name: 'Initial User' }],
        hasNext: false,
      }),
    },
  });
  await page.goto('/admin');
  await page.locator('#admin-search').fill('Test');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.locator('#admin-table')).toContainText(student.name);
});

test('A place accepts a valid price report', async ({ page }) => {
  await mockApi(page, {
    handlers: {
      'POST /api/meal-prices': (_url, body) => {
        expect(body).toMatchObject({ mealId: meal.id, price: 9 });
        return { mealId: meal.id, price: 9, reportedAt: post.created_at, reports: 1 };
      },
    },
  });
  await page.goto('/place?slug=food-truck-row');
  await page.getByRole('button', { name: 'Report price' }).click();
  await page.getByRole('spinbutton', { name: /Price you paid/ }).fill('9');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('#menu-rows')).toContainText('$9');
});
test('Canceling a price report restores Save Meal and keeps it functional', async ({ page }) => {
  await mockApi(page, {
    handlers: {
      'POST /api/saved-food': (_url, body) => {
        expect(body).toEqual({
          kind: 'meal',
          id: meal.id,
          saved: true,
        });
        return { saved: true };
      },
    },
  });

  await page.goto('/place?slug=food-truck-row');

  // Confirm both buttons initially appear.
  const row = page.locator(`#meal-${meal.id}`);

  const reportButton = row.getByRole('button', {
    name: 'Report price',
  });

  const saveButton = row.getByRole('button', {
    name: 'Save meal',
  });

  await expect(reportButton).toBeVisible();
  await expect(saveButton).toBeVisible();

  // Open the price reporting form.
  await reportButton.click();

  await expect(
    row.getByRole('spinbutton', { name: /Price you paid/ })
  ).toBeVisible();

  // Cancel the price report.
  await row.getByRole('button', { name: 'Cancel' }).click();

  // Verify BOTH buttons return.
  await expect(
    row.getByRole('button', { name: 'Report price' })
  ).toBeVisible();

  await expect(saveButton).toBeVisible();

  // Verify Save Meal still works after cancellation.
  await saveButton.click();

  await expect(
    row.getByRole('button', { name: 'Saved meal' })
  ).toBeVisible();

  await expect(
    row.getByRole('button', { name: 'Saved meal' })
  ).toHaveAttribute('aria-pressed', 'true');
});


test('A post accepts a valid content report', async ({ page }) => {
  await mockApi(page, {
    handlers: {
      'POST /api/report': (_url, body) => {
        expect(body).toMatchObject({ kind: 'post', id: post.id, reason: 'spam' });
        return { alreadyReported: false };
      },
    },
  });
  await page.goto('/post?id=1');
  await page.getByRole('button', { name: 'Report post', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Report post' });
  await dialog.getByLabel('Reason').selectOption('spam');
  await dialog.getByRole('button', { name: 'Send report' }).click();
  await expect(page.locator('#post-page-card')).toContainText('Report sent.');
});

test('An author can edit a legacy post', async ({ page }) => {
  let current = post;
  await mockApi(page, {
    handlers: {
      'GET /api/post': url => url.searchParams.has('edit')
        ? { post: current, photos: [] }
        : { post: current, signedIn: true, comments: [], similar: [] },
      'POST /api/post': (_url, body) => {
        expect(body).toMatchObject({ action: 'edit', title: 'Updated lunch tip' });
        current = { ...post, title: body.title, body: body.body };
        return { id: post.id };
      },
    },
  });
  await page.goto('/post?id=1');
  await page.getByRole('button', { name: 'Edit post' }).click();
  const editor = page.locator('#legacy-edit');
  await editor.locator('[name="title"]').fill('Updated lunch tip');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('#post-page-card h1')).toHaveText('Updated lunch tip');
});

test('Account deletion submits the confirmed password', async ({ page }) => {
  await mockApi(page, {
    handlers: {
      'POST /api/profile': (_url, body) => {
        expect(body).toEqual({ action: 'delete', password: 'A test password' });
        return { deleted: true };
      },
    },
  });
  await page.goto('/my-profile');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete your account?' });
  await dialog.locator('#profile-password').fill('A test password');
  const submitted = page.waitForResponse(response => response.url().endsWith('/api/profile') && response.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'Delete account', exact: true }).click();
  expect((await submitted).ok()).toBe(true);
  await expect(page).toHaveURL(/\/$/);
});

test('Admin submits a menu correction from the Messages tab', async ({ page }) => {
  await mockApi(page, {
    handlers: {
      'GET /api/admin': {
        items: [{
          id: 1, kind: 'price', status: 'open', created_at: post.created_at,
          place: place.name, place_slug: place.slug, item_name: meal.name, message: 'Price corrected.',
          price_cents: 900, listed_cents: 800,
        }],
        places: [place], open: 1, hasNext: false,
      },
      'POST /api/admin': (_url, body) => {
        expect(body).toEqual({ action: 'apply', id: 1, placeSlug: place.slug, itemName: meal.name, price: '9.00' });
        return { outcome: 'Updated Poke bowl at Food Truck Row to $9.00' };
      },
    },
  });
  await page.goto('/admin?view=messages');
  await page.getByRole('button', { name: 'Update price' }).click();
  await expect(page.locator('.admin-outcome')).toContainText('$9.00');
});
