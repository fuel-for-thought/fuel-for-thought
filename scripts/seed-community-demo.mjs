import { db, ensureSchema } from '../api/_lib/db.js';

const authors = ['Kai M.', 'Leilani S.', 'Nalu K.', 'Miko T.', 'Noel A.'];
const posts = [
  ['Lunch under $10 between classes?', 'I have about 25 minutes between lectures on Tuesdays. What’s your go-to lunch when you need to get back to campus fast?'],
  ['The tofu bowl held up well as leftovers', 'I packed half for later and kept the sauce separate. The rice and veggies were still good after my afternoon lab.'],
  ['Where do you find breakfast before 8?', 'I usually get to campus at 7:30. I’m looking for something more filling than a pastry that I can eat on the way to class.'],
  ['Share your best grocery split', 'My roommate and I split rice, eggs, and vegetables for the week. What other basics are worth buying together?'],
  ['Vegetarian lunch ideas near campus', 'I’m trying to find a few easy options with tofu or beans for days when I forget to pack lunch. What has worked for you?'],
  ['Packing a lunch without a microwave', 'Cold soba with edamame has been my favorite this week. What else travels well in a lunch bag?'],
  ['Poke bowl add-ons worth trying', 'I like cucumber and extra greens for crunch. If you have a favorite combination, I’d love to try it next time.'],
  ['Where can a group of four sit for lunch?', 'Our study group wants somewhere we can hear each other talk. Outdoor seating would be a plus.'],
  ['One grocery run, three lunches', 'I made rice bowls, fried rice, and a simple soup from the same batch of vegetables. The trick was switching up the sauce each day.'],
  ['Rainy-day lunch options?', 'On days when it pours, what’s a good place to grab a meal with a short walk outdoors?'],
  ['Snack ideas for a long lab', 'Trail mix and an orange got me through this week. I’m looking for something affordable that won’t make a mess in my bag.'],
  ['What do you order when you want more protein?', 'I’m looking for meals that keep me full through afternoon class. Tofu, fish, and chicken are all good with me.'],
  ['Eating well without a car', 'I can use TheBus for a bigger grocery trip, but I’d prefer to do small trips on foot. What do you usually buy near campus?'],
  ['Quick tip for taking leftovers to class', 'A small leakproof container saved my backpack this semester. I keep salad dressing and sauce separate until lunchtime.'],
  ['Any good hot lunches for cooler days?', 'I’ve been craving soup or curry lately. Where would you go if you have about half an hour for lunch?'],
  ['What’s in your emergency snack stash?', 'I keep crackers in my bag for days I miss lunch. What else is easy to carry and doesn’t need a fridge?'],
  ['Splitting a lunch plate with a friend', 'We usually bring fruit from home and split a plate when we’re both short on time. What orders are easy to share?'],
  ['First week on campus food suggestions', 'A friend is starting next semester. Which meal or lunch spot would you introduce them to first?'],
  ['Best time to beat the lunch rush?', 'I can eat a little early or late this semester. When do you usually have the shortest wait near campus?'],
  ['A filling lunch for a tight budget', 'My current favorite is a rice bowl with beans, cucumber, and a fried egg. What’s your favorite cheap meal to make at home?'],
];

const replies = [
  [0, 2, 'I’d go with a tofu rice bowl when you only have 25 minutes. Check the menu before leaving class so you can order quickly, and leave time for the walk back.'],
  [0, 3, 'I bring fruit or a snack from home and put the rest of my budget toward one filling lunch. If the line is long, I’ll save the trip for a day with a bigger break.'],
  [1, 0, 'Keeping the sauce separate helps! I put the cucumber and cabbage in their own little container so they stay crisp.'],
  [1, 4, 'I do the same with rice bowls. If you’re saving half for later, put it in the fridge when you can or bring an insulated lunch bag with an ice pack.'],
];

try {
  await ensureSchema();
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(11771120)');
    const authorIds = [];
    for (const [index, author] of authors.entries()) {
      const { rows } = await client.query(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, 'demo-login-disabled')
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [author, `community-demo-${index + 1}@example.invalid`],
      );
      authorIds.push(rows[0].id);
    }
    let inserted = 0;
    for (const [index, [title, body]] of posts.entries()) {
      const { rowCount } = await client.query(
        `INSERT INTO posts (author_id, title, body, created_at)
         SELECT $1, $2, $3, now() - $4::int * interval '6 hours'
         WHERE NOT EXISTS (SELECT 1 FROM posts WHERE author_id = $1 AND title = $2)`,
        [authorIds[index % authorIds.length], title, body, index],
      );
      inserted += rowCount;
    }
    let insertedReplies = 0;
    for (const [postIndex, authorIndex, body] of replies) {
      const { rowCount } = await client.query(
        `INSERT INTO post_replies (post_id, author_id, body)
         SELECT posts.id, $1, $2
         FROM posts
         WHERE posts.author_id = $3 AND posts.title = $4
           AND NOT EXISTS (
             SELECT 1 FROM post_replies
             WHERE post_id = posts.id AND author_id = $1 AND body = $2
           )`,
        [authorIds[authorIndex], body, authorIds[postIndex % authorIds.length], posts[postIndex][0]],
      );
      insertedReplies += rowCount;
    }
    await client.query('COMMIT');
    console.log(`Added ${inserted} demo posts. Added ${insertedReplies} demo replies.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} finally {
  await db().end();
}
