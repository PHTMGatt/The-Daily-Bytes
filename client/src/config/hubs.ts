// Hub config for the Games hub (/games) and the Tech hub (/tech): chips and copy.

export type Chip = [label: string, query: string];

export interface HubConfig {
  path: string;
  /** Page name in the header (and the menu). */
  name: string;
  /** One line under the name: what this section covers. */
  blurb: string;
  // The hub opens on one combined feed of everything in the "mine" row.
  defaultTopic: string;
  mineLabel: string;
  allLabel: string;
  mine: Chip[];
  topics: Chip[];
  /** Badge shown when a story matches no chip. */
  fallbackTag: string;
}

// One line under each "Jump to" row (copy from the original Daily Bytes; other chips get a plain line).
export const JUMP_COPY: Record<string, string> = {
  'Witcher 3': 'CDPR updates, mods, visuals and everything around the Continent.',
  'Crimson Desert': 'Pearl Abyss updates, patches and Pywel news.',
  'AC Black Flag': 'Black Flag Resynced, Kenway and Ubisoft news.',
  'Apex Legends': 'Seasons, ranked, legends and Respawn updates.',
  'NVIDIA': 'GeForce launches, drivers, DLSS, RTX hardware and GPU moves.',
  'GPU Prices': 'Graphics card pricing, availability and new deals.',
  'RAM + SSD': 'Memory, storage, DDR5 and SSD pricing.',
  'Corsair': 'Dominator, XENEON, cases, iCUE and the rest of your build.',
  'GTA 6': 'Rockstar news, trailers, leaks and launch talk.',
  'The Witcher': 'The Witcher 4, the series and everything from CD Projekt Red.',
  'AC Shadows': 'Updates, patches and Ubisoft news for Shadows.',
  'Cyberpunk 2077': 'Patches, mods and what comes next for Night City.',
  'Elden Ring': 'FromSoftware news, DLC and Nightreign.',
  'Black Ops': 'Call of Duty seasons, maps and Treyarch news.',
  'Hitman': 'IO Interactive news, new targets and Hitman updates.',
  'Batman Arkham': 'Arkham games, Rocksteady and Batman game news.',
  'Far Cry': 'Far Cry news and what Ubisoft has next.',
  'ARK': 'ARK updates, DLC and Studio Wildcard news.',
  'Rocket League': 'Seasons, esports and Psyonix updates.',
  'CS2': 'Counter-Strike 2 updates, maps and majors.',
  'DOOM': 'id Software news and everything DOOM.',
  'RTX 5090': 'NVIDIA\'s flagship: prices, stock, drivers and benchmarks.',
  'RTX 5080': 'Prices, stock, drivers and benchmarks.',
  'Ryzen 9950X3D': 'AMD\'s X3D flagship: prices, BIOS updates and benchmarks.',
  'Dominator Ti': 'Corsair Dominator Titanium memory news and deals.',
  'RAM Prices': 'DDR5 pricing and where memory costs are heading.',
  '9100 Pro SSD': 'Samsung 9100 Pro news, prices and benchmarks.',
  'XENEON EDGE': 'Corsair\'s touchscreen display: news and updates.',
  'Razer': 'Razer launches, peripherals and laptops.',
  'ASUS ROG': 'ROG boards, GPUs, laptops and launches.',
  'ROG OLED': 'ASUS ROG OLED monitors: launches and prices.',
  'EK Cooling': 'EK water cooling news and launches.',
  'Raspberry Pi': 'New boards, projects and Raspberry Pi news.',
  'Elgato': 'Stream Deck, capture cards and Elgato news.',
  'NVIDIA Drivers': 'Game Ready drivers, fixes and known issues.',
  'Logitech G': 'Logitech G mice, keyboards and headsets.',
};

export const jumpCopy = (label: string, kind: 'game' | 'tech') =>
  JUMP_COPY[label] ?? (kind === 'tech' ? `The latest ${label} hardware news.` : `The latest ${label} news.`);

export const HUBS: Record<'gaming' | 'tech', HubConfig> = {
  gaming: {
    path: '/games',
    fallbackTag: 'Gaming',
    name: 'Gaming',
    blurb: 'Gaming news: your games, new releases and the industry.',
    defaultTopic: 'my games',
    mineLabel: 'My games',
    allLabel: 'All my games',
    // Bryen's own library: what he is playing now first, then the franchises he keeps coming back to.
    mine: [
      ['Witcher 3', 'The Witcher 3'],
      ['AC Black Flag', 'Assassins Creed Black Flag'],
      ['Crimson Desert', 'Crimson Desert'],
      ['AC Shadows', 'Assassins Creed Shadows'],
      ['Cyberpunk 2077', 'Cyberpunk 2077'],
      ['Elden Ring', 'Elden Ring'],
      ['Apex Legends', 'Apex Legends'],
      ['Black Ops', 'Call of Duty Black Ops'],
      ['Hitman', 'Hitman'],
      ['Batman Arkham', 'Batman Arkham'],
      ['Far Cry', 'Far Cry'],
      ['GTA 6', 'GTA 6'],
      ['ARK', 'ARK Survival'],
      ['Rocket League', 'Rocket League'],
      ['CS2', 'Counter Strike 2'],
      ['DOOM', 'DOOM'],
    ],
    topics: [
      ['Gaming', 'gaming'],
      ['Game Releases', 'video game releases'],
      ['Xbox', 'Xbox'],
      ['PlayStation', 'PlayStation'],
      ['Nintendo', 'Nintendo'],
      ['Steam', 'Steam'],
      ['Industry', 'game industry'],
      ['Esports', 'esports'],
    ],
  },
  tech: {
    path: '/tech',
    fallbackTag: 'Tech',
    name: 'Tech',
    blurb: 'Hardware news: GPUs, CPUs, memory and the gear on your desk.',
    defaultTopic: 'my gear',
    mineLabel: 'My gear',
    allLabel: 'All my gear',
    // Bryen's build and desk: GPUs, CPU, memory, storage, brands and the gear around it.
    mine: [
      ['RTX 5090', 'RTX 5090'],
      ['RTX 5080', 'RTX 5080'],
      ['Ryzen 9950X3D', 'Ryzen 9 9950X3D'],
      ['Dominator Ti', 'Corsair Dominator Titanium'],
      ['RAM Prices', 'RAM prices'],
      ['9100 Pro SSD', 'Samsung 9100 Pro'],
      ['Corsair', 'Corsair'],
      ['XENEON EDGE', 'Corsair XENEON EDGE'],
      ['Razer', 'Razer'],
      ['ASUS ROG', 'ASUS ROG'],
      ['ROG OLED', 'ROG Swift OLED'],
      ['EK Cooling', 'EK water cooling'],
      ['Raspberry Pi', 'Raspberry Pi'],
      ['Elgato', 'Elgato Stream Deck'],
      ['NVIDIA Drivers', 'NVIDIA driver'],
      ['Logitech G', 'Logitech G'],
    ],
    topics: [
      ['NVIDIA', 'NVIDIA GPU'],
      ['AMD', 'AMD GPU'],
      ['Intel', 'Intel CPU'],
      ['GPU Prices', 'GPU prices'],
      ['RAM + SSD', 'RAM SSD prices'],
      ['PC Hardware', 'PC hardware'],
      ['CPUs', 'CPU'],
      ['Monitors', 'gaming monitor'],
      ['Handhelds', 'handheld PC'],
      ['VR', 'VR'],
      ['AI Chips', 'AI chips'],
      ['Next-gen Consoles', 'next gen consoles'],
    ],
  },
};

/** Every chip from both hubs, games and gear first, for tagging stories outside a hub page. */
export const ALL_CHIPS: Chip[] = [
  ...HUBS.gaming.mine,
  ...HUBS.tech.mine,
  ...HUBS.gaming.topics,
  ...HUBS.tech.topics,
];
