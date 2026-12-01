export const authors = ['Kai M.', 'Leilani S.', 'Nalu K.', 'Miko T.', 'Noel A.'];
export const posts = [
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
];

export const replies = [
  [0, 2, 'I’d go with a tofu rice bowl when you only have 25 minutes. Check the menu before leaving class so you can order quickly, and leave time for the walk back.'],
  [0, 3, 'I bring fruit or a snack from home and put the rest of my budget toward one filling lunch. If the line is long, I’ll save the trip for a day with a bigger break.'],
  [1, 0, 'Keeping the sauce separate helps! I put the cucumber and cabbage in their own little container so they stay crisp.'],
  [1, 4, 'I do the same with rice bowls. If you’re saving half for later, put it in the fridge when you can or bring an insulated lunch bag with an ice pack.'],
];

const photos = [
  'teriyaki-lunch-plate.jpg', 'shoyu-tofu-bowl.jpg', 'demo-parfait.jpg',
  'demo-fruit.jpg', 'demo-salad.jpg', 'demo-noodles.jpg', 'ahi-poke-bowl.jpg',
  'hawaii-hall.jpg', 'demo-curry.jpg', 'demo-sandwich.jpg',
];

export const sampleEmail = index => `community-demo-${index + 1}@example.invalid`;

export const communitySamples = posts.map(([title, body], index) => ({
  id: 'sample-' + (index + 1),
  title,
  body,
  author_name: authors[index % authors.length],
  photo: '/images/' + photos[index],
  replies: replies.filter(([postIndex]) => postIndex === index)
    .map(([, authorIndex, body]) => ({ author_name: authors[authorIndex], body })),
}));

export function samplePostIndex(email, title) {
  return posts.findIndex(([sampleTitle], index) =>
    title === sampleTitle && email === sampleEmail(index % authors.length));
}

export const communityDefaultPhoto = '/images/hawaii-hall.jpg';
