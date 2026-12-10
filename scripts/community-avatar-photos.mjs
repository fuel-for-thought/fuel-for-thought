// Real photographs from Wikimedia Commons. Each file page lists its photographer and license.
export const avatarFiles = [
  'Alaskan Malamute R Bartz.jpg',
  '2013 Rainbow over Washfold.jpg',
  'Monkey D. Luffy cosplayer (23570810656).jpg',
  'Dalmatian fetching a stick.jpg',
  'Nami Cosplay de One Piece.jpg',
  'Cat November 2010-1a.jpg',
  'Zoro Cosplayer at FanimeCon 2009.jpg',
  '2015 Swaledale from Kisdon Hill.jpg',
  'June odd-eyed-cat cropped.jpg',
  'Toy Poodle wearing clothes in Tokyo.jpg',
  '2019 - Parc national des Pyrenees - Vallée de Gavarnie.jpg',
  'Six weeks old cat (aka).jpg',
  'Two French bulldogs swimming in life jackets.jpg',
  '2015 Ribblehead Viaduct 1.jpg',
  'Tabby cat with blue eyes-3336579.jpg',
  'Four dogs running at golden hour in the countryside of Don Det Laos.jpg',
  '1 pano cuiping yangshuo 2016.jpg',
  'Příchovice - old window and cat.jpg',
  'Dülmen, Hausdülmen, Golden Retriever -- 2022 -- 5945.jpg',
  '2018 - Château fort de Lourdes.jpg',
];

export const replacedAvatarFiles = new Map([
  ['Monkey D. Luffy cosplayer (23570810656).jpg', 'Calico cat, - Assisi, Italy.jpg'],
  ['Nami Cosplay de One Piece.jpg', '2013 Cogden Bridge.jpg'],
  ['Zoro Cosplayer at FanimeCon 2009.jpg', 'Fawn and white Welsh Corgi puppy standing on rear legs and sticking out the tongue.jpg'],
]);

export const avatarFileKey = file => encodeURIComponent(file.replaceAll(' ', '_'));
export const avatarPhotoUrl = file => `https://commons.wikimedia.org/wiki/Special:FilePath/${avatarFileKey(file)}?width=120`;
