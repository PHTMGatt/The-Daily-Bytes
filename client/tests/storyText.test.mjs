import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

import { cleanSummary, matchStoryTag } from '../src/utils/storyText.js';

test('cleanSummary strips trailing "Read more" style noise', () => {
  assert.equal(cleanSummary('Rockstar confirmed the date. Read more'), 'Rockstar confirmed the date.');
  assert.equal(cleanSummary('Rockstar confirmed the date. Read More...'), 'Rockstar confirmed the date.');
  assert.equal(cleanSummary('Patch notes are out. [+1432 chars]'), 'Patch notes are out.');
  assert.equal(cleanSummary('Patch notes are out. […]'), 'Patch notes are out.');
});

test('cleanSummary strips several pieces of noise in a row', () => {
  assert.equal(cleanSummary('Out now. Read more... Continue reading [...] [+12 chars]…'), 'Out now.');
  assert.equal(cleanSummary('Read more...read more...'), '');
});

test('cleanSummary stays fast on a hostile feed', () => {
  for (const piece of ['...read more', '...continue reading', '......', '[...]', '[+1 chars]', '… ']) {
    // Processor time, not the clock: a busy computer must not fail this.
    const started = process.cpuUsage();
    cleanSummary(`Read more${piece.repeat(2000)}x`);
    cleanSummary(`Read more${piece.repeat(2000)}`);
    const { user, system } = process.cpuUsage(started);
    assert.ok((user + system) / 1000 < 1000, piece);
  }
});

test('cleanSummary trims a mid-sentence cut back to the last full sentence', () => {
  const text = 'Workers at the studio voted to form a union this week. The deal covers pay, hours,';
  assert.equal(cleanSummary(text), 'Workers at the studio voted to form a union this week.');
});

test('cleanSummary never ends on a dangling comma', () => {
  assert.equal(cleanSummary('The union deal covers pay, hours,'), 'The union deal covers pay, hours…');
  assert.ok(!cleanSummary('One, two, three,').endsWith(','));
});

test('cleanSummary handles empty and whitespace input', () => {
  assert.equal(cleanSummary(''), '');
  assert.equal(cleanSummary(null), '');
  assert.equal(cleanSummary('   Read more  '), '');
  assert.equal(cleanSummary('  Big \n news.  '), 'Big news.');
});

const chips = [
  ['Witcher 3', 'The Witcher 3'],
  ['AC Shadows', 'Assassins Creed Shadows'],
  ['Elden Ring', 'Elden Ring'],
  ['Far Cry', 'Far Cry'],
  ['GTA 6', 'GTA 6'],
  ['ARK', 'ARK Survival'],
  ['DOOM', 'DOOM'],
  ['Xbox', 'Xbox'],
  ['Steam', 'Steam'],
  ['NVIDIA', 'NVIDIA GPU'],
  ['PlayStation', 'PlayStation'],
];

test('matchStoryTag names the matched game from the headline', () => {
  assert.equal(matchStoryTag({ title: 'GTA 6 trailer 3 lands next week' }, chips, 'Gaming'), 'GTA 6');
  assert.equal(matchStoryTag({ title: "Assassin's Creed Shadows gets a new patch" }, chips, 'Gaming'), 'AC Shadows');
  assert.equal(matchStoryTag({ title: 'Witcher 3 mod adds ray tracing' }, chips, 'Gaming'), 'Witcher 3');
});

test('matchStoryTag prefers the headline over the summary', () => {
  const article = { title: 'New Xbox showcase date', description: 'Expect GTA 6 and DOOM news.' };
  assert.equal(matchStoryTag(article, chips, 'Gaming'), 'Xbox');
});

test('matchStoryTag picks the game named earliest, chip order only breaks ties', () => {
  const title = 'GTA 6 trailer watched more than Elden Ring, Diablo 4, Valorant, and Lost Ark combined';
  assert.equal(matchStoryTag({ title }, chips, 'Gaming'), 'GTA 6');
  assert.equal(matchStoryTag({ title: 'Showcase recap', description: 'DOOM and GTA 6 both appeared.' }, chips, 'Gaming'), 'DOOM');
});

test('matchStoryTag ignores everyday words that share a game name', () => {
  assert.equal(matchStoryTag({ title: 'Lost Ark returns with a new class' }, chips, 'Gaming'), 'Gaming');
  assert.equal(matchStoryTag({ title: 'Analysts see doom and gloom for retail' }, chips, 'Gaming'), 'Gaming');
  assert.equal(matchStoryTag({ title: 'Indie hit picks up steam on Switch' }, chips, 'Gaming'), 'Gaming');
  assert.equal(matchStoryTag({ title: 'The sequel is a far cry from the original' }, chips, 'Gaming'), 'Gaming');
  assert.equal(matchStoryTag({ title: 'ARK 2 delayed again' }, chips, 'Gaming'), 'ARK');
  assert.equal(matchStoryTag({ title: 'Far Cry 7 leak shows map' }, chips, 'Gaming'), 'Far Cry');
  assert.equal(matchStoryTag({ title: 'Steam Next Fest dates set' }, chips, 'Gaming'), 'Steam');
});

test('matchStoryTag matches whole words only and falls back to the topic', () => {
  assert.equal(matchStoryTag({ title: 'Doomscrolling is bad for you' }, chips, 'Gaming'), 'Gaming');
  assert.equal(matchStoryTag({ title: 'Nothing here' }, chips, ''), 'News');
  assert.equal(matchStoryTag({}, [], 'Industry'), 'Industry');
});

test('brands match any case; DOOM and ARK also match their title-case headline form', () => {
  assert.equal(matchStoryTag({ title: 'Nvidia confirms RTX 50 Super refresh' }, chips, 'Gaming'), 'NVIDIA');
  assert.equal(matchStoryTag({ title: 'Playstation Plus price rises in Europe' }, chips, 'Gaming'), 'PlayStation');
  assert.equal(matchStoryTag({ title: 'Doom: The Dark Ages gets a free update' }, chips, 'Gaming'), 'DOOM');
  assert.equal(matchStoryTag({ title: 'Ark: Survival Ascended adds a new map' }, chips, 'Gaming'), 'ARK');
});

test('generic topics lose to a specific chip in the same headline', () => {
  const chips = [['Gaming', 'gaming'], ['Industry', 'game industry'], ['Elden Ring', 'Elden Ring'], ['Razer', 'Razer']];
  assert.equal(matchStoryTag({ title: 'A gaming handheld mod for Elden Ring' }, chips, 'X'), 'Elden Ring');
  assert.equal(matchStoryTag({ title: 'New gaming mouse from Razer' }, chips, 'X'), 'Razer');
  assert.equal(matchStoryTag({ title: 'Why gaming is booming' }, chips, 'X'), 'Gaming');
});

test('the idiom "doom and gloom" never earns the DOOM tag, in any case', () => {
  for (const title of ['Doom and gloom for retail', 'DOOM AND GLOOM for retail', 'Doom & Gloom: layoffs continue']) {
    assert.equal(matchStoryTag({ title }, chips, 'Gaming'), 'Gaming', title);
  }
  assert.equal(matchStoryTag({ title: 'Doom and gloom aside, DOOM sales are up' }, chips, 'Gaming'), 'DOOM');
});

test('matchStoryTag sees a game name in its possessive form ("GTA 6\'s", "Elden Ring’s")', () => {
  const games = [['GTA 6', 'GTA 6'], ['Elden Ring', 'Elden Ring'], ['AC Black Flag', 'Assassins Creed Black Flag'], ['Gaming', 'gaming']];
  assert.equal(matchStoryTag({ title: "Rockstar's past is key to understanding GTA 6's present" }, games, 'Gaming'), 'GTA 6');
  assert.equal(matchStoryTag({ title: 'Elden Ring’s next patch nerfs the big sword' }, games, 'Gaming'), 'Elden Ring');
  // The plain apostrophe-free form still matches names that carry one.
  assert.equal(matchStoryTag({ title: "Assassin's Creed Black Flag remake rated" }, games, 'Gaming'), 'AC Black Flag');
});

test('a title-case name before a colon counts mid-headline, as a whole word, at its own place', () => {
  assert.equal(matchStoryTag({ title: 'Review: Doom: The Dark Ages' }, chips, 'Gaming'), 'DOOM');
  assert.equal(matchStoryTag({ title: 'KingDoom: a new puzzle game' }, chips, 'Gaming'), 'Gaming');
  assert.equal(matchStoryTag({ title: 'Why Doom: The Dark Ages beats GTA 6' }, chips, 'Gaming'), 'DOOM');
  assert.equal(matchStoryTag({ title: 'GTA 6 or Doom: The Dark Ages' }, chips, 'Gaming'), 'GTA 6');
});

// Safari before 16.4 cannot read look-behind, and one such pattern in the start script leaves the page blank.
test('no page code uses look-behind patterns', () => {
  const src = new URL('../src/', import.meta.url);
  const files = readdirSync(src, { recursive: true }).filter((file) => /\.(js|ts|tsx)$/.test(file));
  assert.ok(files.length > 20, 'found the page code');
  const using = files.filter((file) => /\(\?<[=!]/.test(readFileSync(new URL(file.replaceAll('\\', '/'), src), 'utf8')));
  assert.deepEqual(using, []);
});
