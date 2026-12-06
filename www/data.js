// LK Ranch: everything the game knows about animals, buildings, goods and goals.
// Tune numbers here; game.js only reads them.

const ITEMS = {
  egg:        { name: 'Eggs',        icon: '🥚', price: 3 },
  milk:       { name: 'Milk',        icon: '🥛', price: 8 },
  bacon:      { name: 'Bacon',       icon: '🥓', price: 6 },
  wool:       { name: 'Wool',        icon: '🧶', price: 10 },
  butter:     { name: 'Butter',      icon: '🧈', price: 25 },
  cheese:     { name: 'Cheese',      icon: '🧀', price: 40 },
  icecream:   { name: 'Ice Cream',   icon: '🍦', price: 45 },
  hat:        { name: 'Hats',        icon: '🧢', price: 30 },
  gloves:     { name: 'Gloves',      icon: '🧤', price: 30 },
  pants:      { name: 'Pants',       icon: '👖', price: 60 },
  coat:       { name: 'Coats',       icon: '🧥', price: 95 },
  wheat:      { name: 'Wheat',       icon: '🌾', price: 6 },
  carrot:     { name: 'Carrots',     icon: '🥕', price: 8 },
  corn:       { name: 'Corn',        icon: '🌽', price: 10 },
  strawberry: { name: 'Strawberries',icon: '🍓', price: 14 },
  bread:      { name: 'Bread',       icon: '🍞', price: 20 },
  cookie:     { name: 'Cookies',     icon: '🍪', price: 55 },
  cake:       { name: 'Cake',        icon: '🎂', price: 90 },
  cupcake:    { name: 'Strawberry Cupcakes', icon: '🧁', price: 110 },
};
const ITEM_ORDER = Object.keys(ITEMS);

// period = seconds for ONE animal to make ONE thing (while a kitty works there)
const ANIMALS = {
  chicken: { name: 'Chicken', icon: '🐔', product: 'egg',   period: 8,  cost: 15,  grow: 1.18 },
  goat:    { name: 'Goat',    icon: '🐐', product: null,    period: 0,  cost: 30,  grow: 1.35 },
  cow:     { name: 'Cow',     icon: '🐄', product: 'milk',  period: 12, cost: 120, grow: 1.22 },
  pig:     { name: 'Pig',     icon: '🐖', product: 'bacon', period: 20, cost: 80,  grow: 1.3 },
  sheep:   { name: 'Sheep',   icon: '🐑', product: 'wool',  period: 15, cost: 200, grow: 1.22 },
  bunny:   { name: 'Bunny',   icon: '🐰', product: null,    period: 4,  cost: 100, grow: 1.22, coins: 3 },
  horse:   { name: 'Horse',   icon: '🐴', product: null,    period: 10, cost: 400, grow: 1.4 },
  dog:     { name: 'Guard Dog', icon: '🐕', product: null,  period: 0,  cost: 120, grow: 1.5 },
};

const KITTIES_PER_GOAT = 2;

// kind: animal | stand | workshop | fields
// caps[i] = how many animals (or field plots) fit at level i+1
// up[i]   = cost to go from level i+1 to level i+2
const BUILDINGS = [
  { id: 'coop',     name: 'Chicken Coop',   icon: '🐔', kind: 'animal', animal: 'chicken', worker: true,
    caps: [3, 6, 10, 16, 24, 32], up: [100, 300, 900, 2500, 6000], build: 0,
    blurb: 'Chickens lay eggs. A kitty gathers them.' },
  { id: 'pasture',  name: 'Goat Pasture',   icon: '🐐', kind: 'animal', animal: 'goat', worker: false,
    caps: [2, 4, 6, 9, 12, 16], up: [120, 400, 1200, 3500, 8000], build: 0,
    blurb: 'Kitties drink goat milk! Each goat feeds 2 kitties.' },
  { id: 'stand',    name: 'Kitty Farm Stand', icon: '🧺', kind: 'stand', worker: true,
    caps: [0.5, 1, 2, 3.5, 6, 10], up: [150, 500, 1500, 4000, 10000], build: 0,
    blurb: 'A kitty sells your goods to visitors, all by itself.' },
  { id: 'doghouse', name: 'Dog House',      icon: '🐕', kind: 'animal', animal: 'dog', worker: false,
    caps: [1, 2, 3, 5, 8], up: [300, 900, 2500, 6000], build: 150,
    blurb: 'Guard dogs chase coyotes away. They love bacon!' },
  { id: 'pigpen',   name: 'Pig Pen',        icon: '🐖', kind: 'animal', animal: 'pig', worker: true,
    caps: [1, 2, 4, 6, 9], up: [300, 900, 2500, 6000], build: 250,
    blurb: 'A kitty asks the pig nicely, and the pig gives bacon. For the dogs!' },
  { id: 'cowbarn',  name: 'Cow Barn',       icon: '🐄', kind: 'animal', animal: 'cow', worker: true,
    caps: [1, 3, 5, 8, 12], up: [700, 2000, 5000, 12000], build: 600,
    blurb: 'Cows give milk. Bigger barn = butter, cheese and ice cream!' },
  { id: 'kitchen',  name: 'Kitty Creamery', icon: '🍦', kind: 'workshop', worker: true,
    needs: { b: 'cowbarn', lvl: 2 }, build: 400, caps: [1, 1.5, 2, 3], up: [800, 2500, 7000],
    blurb: 'Turns milk into yummy dairy treats.' },
  { id: 'hutch',    name: 'Bunny Hutch',    icon: '🐰', kind: 'animal', animal: 'bunny', worker: true,
    caps: [2, 4, 6, 10, 14], up: [500, 1500, 4000, 9000], build: 900,
    blurb: 'Visitors pay to pet and snuggle the fluffy bunnies!' },
  { id: 'meadow',   name: 'Sheep Meadow',   icon: '🐑', kind: 'animal', animal: 'sheep', worker: true,
    caps: [2, 4, 6, 9, 12], up: [1000, 3000, 7000, 15000], build: 1500,
    blurb: 'Sheep give soft wool.' },
  { id: 'knitting', name: 'Knitting Nook',  icon: '🧶', kind: 'workshop', worker: true,
    needs: { b: 'meadow', lvl: 1 }, build: 1000, caps: [1, 1.5, 2, 3], up: [1500, 4000, 9000],
    blurb: 'A kitty knits hats, gloves, pants and coats.' },
  { id: 'horsebarn',name: 'Horse Barn',     icon: '🐴', kind: 'animal', animal: 'horse', worker: false,
    caps: [1, 2, 4, 6, 9], up: [2500, 6000, 12000, 25000], build: 3000,
    blurb: 'Horses plow the fields so crops can grow.' },
  { id: 'fields',   name: 'Farm Fields',    icon: '🌾', kind: 'fields', worker: true,
    needs: { b: 'horsebarn', lvl: 1 }, build: 1500,
    caps: [2, 4, 6, 9, 12], up: [2000, 5000, 11000, 22000],
    blurb: 'Horses plow, a kitty plants and picks the crops.' },
  { id: 'bakery',   name: 'Kitty Bakery',   icon: '🧁', kind: 'workshop', worker: true,
    needs: { b: 'fields', lvl: 1 }, build: 4000, caps: [1, 1.5, 2, 3], up: [6000, 14000, 30000],
    blurb: 'Bakes bread, cookies, cakes and cupcakes.' },
];
const B = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));

// need = ingredients; time = seconds; unlock = building level needed (optional)
const RECIPES = {
  kitchen: [
    { out: 'butter',   need: { milk: 2 },           time: 10, unlock: { b: 'cowbarn', lvl: 2 } },
    { out: 'cheese',   need: { milk: 3 },           time: 15, unlock: { b: 'cowbarn', lvl: 3 } },
    { out: 'icecream', need: { milk: 2, egg: 1 },   time: 15, unlock: { b: 'cowbarn', lvl: 4 } },
  ],
  knitting: [
    { out: 'hat',    need: { wool: 2 }, time: 10 },
    { out: 'gloves', need: { wool: 2 }, time: 10 },
    { out: 'pants',  need: { wool: 4 }, time: 18 },
    { out: 'coat',   need: { wool: 6 }, time: 25 },
  ],
  bakery: [
    { out: 'bread',   need: { wheat: 2 },                                   time: 10 },
    { out: 'cookie',  need: { wheat: 1, butter: 1, egg: 1 },                time: 15 },
    { out: 'cake',    need: { wheat: 2, butter: 1, milk: 1, egg: 2 },       time: 25 },
    { out: 'cupcake', need: { wheat: 1, strawberry: 2, milk: 1, butter: 1 },time: 25 },
  ],
};

const CROPS = {
  wheat:      { grow: 20, unlock: 1 },
  carrot:     { grow: 25, unlock: 1 },
  corn:       { grow: 30, unlock: 2 },
  strawberry: { grow: 40, unlock: 3 },
};

const KITTY_COLORS = [
  { name: 'Orange', fur: '#f4a259', ear: '#e08a3c' },
  { name: 'Gray',   fur: '#a7adb5', ear: '#8c929a' },
  { name: 'Black',  fur: '#3d3a3a', ear: '#2b2828' },
  { name: 'White',  fur: '#fffaf2', ear: '#efe4d4' },
  { name: 'Cream',  fur: '#ecd2a8', ear: '#dcbb8a' },
  { name: 'Brown',  fur: '#9a6a48', ear: '#7f553a' },
  { name: 'Calico', fur: '#fffaf2', ear: '#f4a259', patch: '#3d3a3a' },
  { name: 'Tabby',  fur: '#d9a066', ear: '#b97f48', stripes: '#a8693a' },
];
const KITTY_NAMES = ['Mittens', 'Biscuit', 'Pumpkin', 'Marshmallow', 'Pepper', 'Cocoa', 'Sprinkles',
  'Muffin', 'Peaches', 'Waffles', 'Snickerdoodle', 'Nugget', 'Pickles', 'Daisy', 'Clover', 'Buttons',
  'Oreo', 'Honey', 'Ginger', 'Noodle', 'Taffy', 'Mochi', 'Pudding', 'Bean', 'Cupcake', 'Fudge',
  'Luna', 'Toffee', 'Pebbles', 'Whiskers', 'Socks', 'Maple', 'Sugar', 'Tater Tot', 'Jellybean'];

// Goals walk Lucy through the ranch story, one step at a time.
const GOALS = [
  { text: 'Collect 5 eggs',                 done: s => (s.stats.made.egg || 0) >= 5, reward: 10 },
  { text: 'Sell eggs at the market',        done: s => s.stats.sold >= 1, reward: 10 },
  { text: 'Buy another chicken',            done: s => s.b.coop.n >= 2, reward: 15 },
  { text: 'Adopt a kitty for the farm stand', done: s => !!s.b.stand.worker, reward: 20 },
  { text: 'Make the chicken coop bigger',   done: s => s.b.coop.lvl >= 2, reward: 30 },
  { text: 'Get another goat',               done: s => s.b.pasture.n >= 2, reward: 30 },
  { text: 'Build a Dog House',              done: s => !!s.b.doghouse, reward: 50 },
  { text: 'Build a Pig Pen',                done: s => !!s.b.pigpen, reward: 50 },
  { text: 'Build the Cow Barn',             done: s => !!s.b.cowbarn, reward: 100 },
  { text: 'Make the Cow Barn bigger',       done: s => s.b.cowbarn && s.b.cowbarn.lvl >= 2, reward: 150 },
  { text: 'Build the Kitty Creamery',       done: s => !!s.b.kitchen, reward: 150 },
  { text: 'Make some butter',               done: s => (s.stats.made.butter || 0) >= 1, reward: 100 },
  { text: 'Build the Bunny Hutch',          done: s => !!s.b.hutch, reward: 200 },
  { text: 'Build the Sheep Meadow',         done: s => !!s.b.meadow, reward: 300 },
  { text: 'Build the Knitting Nook',        done: s => !!s.b.knitting, reward: 300 },
  { text: 'Knit a coat',                    done: s => (s.stats.made.coat || 0) >= 1, reward: 300 },
  { text: 'Build the Horse Barn',           done: s => !!s.b.horsebarn, reward: 500 },
  { text: 'Build the Farm Fields',          done: s => !!s.b.fields, reward: 500 },
  { text: 'Pick some wheat',                done: s => (s.stats.made.wheat || 0) >= 1, reward: 300 },
  { text: 'Build the Kitty Bakery',         done: s => !!s.b.bakery, reward: 800 },
  { text: 'Bake a cake!',                   done: s => (s.stats.made.cake || 0) >= 1, reward: 1000 },
  { text: 'Have 10 kitties on the ranch',   done: s => s.kitties.length >= 10, reward: 1500 },
  { text: 'Bake a strawberry cupcake',      done: s => (s.stats.made.cupcake || 0) >= 1, reward: 2000 },
  { text: 'Earn 100,000 coins',             done: s => s.stats.earned >= 100000, reward: 5000 },
];

// Coyote defense board, in 0..100 units (drawn scaled to the screen)
const DEF_PATH = [[50, -6], [50, 14], [18, 24], [18, 44], [82, 54], [82, 72], [50, 82], [50, 92]];
const DEF_SPOTS = [[33, 10], [6, 34], [34, 36], [58, 43], [94, 62], [66, 66], [30, 80], [72, 88]];
