// Tidebound Atlas — shared constants: canvas layout, palette, the five charts.
export const W = 1280, H = 800;
export const MAZE_X = 24, MAZE_Y = 92, MAZE_W = 836, MAZE_H = 684;
export const PANEL_X = 884, PANEL_W = 372;

export const PALETTE = {
  ink: '#17384f', deepInk: '#0e2a3f', wall: '#1d4e63', wallTop: '#2e7d8c',
  sand: '#f3e5c3', sandDark: '#e7d3a8', parchment: '#f7ecd2',
  water: '#1b9aaa', waterDeep: '#11708c', foam: '#c9f2ee',
  gold: '#f2b234', goldLight: '#ffd97a', red: '#d64541', redDark: '#a93232',
  teal: '#17877b', cream: '#fff8e6', brown: '#7a5230',
};

export const CHARTS = [
  { name: 'Chart I · Gullwater Steps', cols: 21, rows: 17, tideEvery: 2.6, sluices: 1, currents: 3, pearls: 3, braid: 7 },
  { name: 'Chart II · The Sluice Gardens', cols: 25, rows: 19, tideEvery: 2.2, sluices: 2, currents: 5, pearls: 3, braid: 9 },
  { name: 'Chart III · Whirlpool Reach', cols: 27, rows: 21, tideEvery: 1.9, sluices: 2, currents: 7, pearls: 4, braid: 11 },
  { name: 'Chart IV · The Drowned Archive', cols: 31, rows: 23, tideEvery: 1.65, sluices: 3, currents: 9, pearls: 4, braid: 13 },
  { name: 'Chart V · Lighthouse of Last Light', cols: 35, rows: 25, tideEvery: 1.45, sluices: 3, currents: 11, pearls: 5, braid: 16 },
];

export const PLAYER_SPEED = 178;
export const SPRINT_SPEED = 252;
export const BREATH_MAX = 100;
