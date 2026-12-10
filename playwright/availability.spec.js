
import { test, expect } from '@playwright/test';

// All pages in Fuel for Thought
const pages = [
  '/',
  '/admin',
  '/community',
  '/find-food',
  '/place',
  '/place-1',
  '/place-2',
  '/place-3',
  '/place-4',
  '/post',
  '/photo-credits',
  '/my-goals',
  '/my-profile',
  '/project',
];

// Test that every application page loads
test.describe('Page availability', () => {
  for (const path of pages) {
    test(`Page ${path} loads successfully`, async ({ page }) => {
      const response = await page.goto(path);

      expect(response.status()).toBe(200);
      await expect(page).toHaveTitle(/Fuel for Thought/i);
    });
  }
});

// Test the sign-in and sign-up pages
test('Sign-in page opens the sign-in form', async ({ page }) => {
  await page.goto('/sign-in');

  await expect(page.locator('#auth-dialog')).toBeVisible();
  await expect(page.locator('#auth-title')).toHaveText('Sign in');
});

test('Sign-up page opens the sign-up form', async ({ page }) => {
  await page.goto('/sign-up');

  await expect(page.locator('#auth-dialog')).toBeVisible();
  await expect(page.locator('#auth-title')).toHaveText('Create an account');
});

// Test the food search form
test('Food search accepts a valid search', async ({ page }) => {
  await page.goto('/');

  const search = page.locator('#food-query');

  await expect(search).toBeVisible();
  await search.fill('poke');

  await expect(search).toHaveValue('poke');
});

// Test the My Goals form
test('My Goals accepts valid inputs', async ({ page }) => {
  await page.goto('/my-goals');

  const budget = page.getByRole('spinbutton', {
    name: 'How much can you spend on food each week?',
  });
  await budget.fill('100');

  const calories = page.getByRole('spinbutton', {
    name: 'Daily calorie target (optional)',
  });
  await calories.fill('2000');

  // Select nutrition goal
  await page.getByText('High protein', { exact: true }).click();

  // Select dietary preference
  await page.getByText('Vegetarian', { exact: true }).click();

  // Select transportation
  await page.getByText('Walk', { exact: true }).click();

  // Enter travel time
  const trip = page.getByRole('spinbutton', {
    name: /Longest trip/,
  });
  await trip.fill('30');

  // Verify budget
  await expect(page.getByText('$100.00 a week')).toBeVisible();

  // Print the current plan so we can inspect it
  console.log('PLAN TEXT:', await page.locator('main').innerText());

  // Verify travel time
  await expect(page.getByText('Up to 30 minutes by walk.')).toBeVisible();
});

// Test the Community review form
test('Community review form accepts valid inputs', async ({ page }) => {
  await page.route('**/api/auth/me', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user: {
          id: 1,
          name: 'Test Student',
          email: 'student@hawaii.edu',
        },
      }),
    });
  });

  await page.route('**/api/restaurants', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        restaurants: [],
      }),
    });
  });

  await page.goto('/community');

  await page.locator('#new-post').click();

  const form = page.locator('#post-form');

  await expect(form).toBeVisible();

  await form.locator('[name="place"]').fill('Test Restaurant');
  await form.locator('[name="meal"]').fill('Chicken bowl');
  await form.locator('[name="rating"][value="5"]').check();

  expect(await form.evaluate(form => form.checkValidity())).toBe(true);
});

// Test the sign-in form
test('Sign-in form accepts valid inputs', async ({ page }) => {
  await page.goto('/community');

  await page.locator('#auth-nav').click();

  const form = page.locator('#auth-form');

  await expect(form).toBeVisible();

  await form.locator('[name="email"]').fill('student@hawaii.edu');
  await form.locator('[name="password"]').fill('Password123');

  await expect(form.locator('[name="email"]'))
    .toHaveValue('student@hawaii.edu');

  await expect(form.locator('[name="password"]'))
    .toHaveValue('Password123');
});

// Test the sign-up form
test('Sign-up form accepts valid inputs', async ({ page }) => {
  await page.goto('/community');

  await page.locator('#auth-nav').click();

  await page.locator('.auth-switch button').click();

  const form = page.locator('#auth-form');

  await expect(page.locator('#auth-title'))
    .toHaveText('Create an account');

  await form.locator('#auth-name').fill('Test Student');
  await form.locator('[name="email"]').fill('student@hawaii.edu');
  await form.locator('[name="password"]').fill('Password123');
  await form.locator('[name="confirm"]').fill('Password123');

  await expect(form.locator('#auth-name'))
    .toHaveValue('Test Student');

  await expect(form.locator('[name="confirm"]'))
    .toHaveValue('Password123');
});
