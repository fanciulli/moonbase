/** Moonbase pixel art palette. Every color in the game comes from here. */
export const PALETTE = {
  space: '#0b0d17',
  regolith: ['#8a8d99', '#868994', '#8f929e'],
  regolithDark: '#6f727e',
  regolithLight: '#a3a6b3',
  gridLine: '#5c5f6b',
  mapEdge: '#3d404b',
  highlight: '#7fe3ff',

  // Meteorite crater (regolith); light comes from the left, like on the buildings
  craterShadow: '#575a65',
  craterFloor: '#6b6e7a',
  craterLit: '#9da0ac',
  craterRim: '#b6b9c5',
  craterEjecta: '#a9acb8',

  // Worked ground under every building (foundation pad)
  pad: '#4d505c',
  padEdge: '#3a3d48',
  padSpeck: '#585b67',

  // Building hulls (shared)
  hullTop: '#d9dce6',
  hullLeft: '#b4b8c6',
  hullRight: '#8b8fa0',
  hullOutline: '#3a3d4a',
  hullTrim: '#e8a33d',
  windowLit: '#ffd77a',
  windowDark: '#2b3550',
  /** Unpowered buildings (load shedding): every pixel is multiplied by this color. */
  unpoweredShade: '#7a7f99',
  // Damaged and destroyed buildings
  crack: '#1b1d25',
  wreckHole: '#121319',
  rubble: '#5f6270',
  roofHatch: '#6d7182',
  antenna: '#c8cbe0',
  beacon: '#ff5a5a',

  // Large Residential: glass tower
  towerTop: '#9fb0cc',
  towerLeft: '#55688c',
  towerRight: '#3e4e6d',
  towerOutline: '#1f2638',
  towerFrame: '#7d8fb0',

  // Solar generators
  solarCell: '#22397a',
  solarCellLight: '#4a6cc4',
  solarFrame: '#c8cbe0',
  solarGlint: '#a9c4ff',
  solarEdge: '#1d2547',

  // Commercial units
  commerceSign: '#3fd0b4',
  commerceSignDark: '#1f8574',
  shopGlass: '#a6ecff',
  // Facade billboards (fake ads: a soft drink and a burger)
  adBack: '#fff3d6',
  adInk: '#2b2d3a',
  adRed: '#e23b3b',
  adRedDark: '#9e2230',
  adRedLight: '#ff7b6e',
  adWhite: '#ffffff',
  adSilver: '#c9cfdb',
  adSilverDark: '#8a91a3',
  adBun: '#e0973f',
  adBunLight: '#f6c27a',
  adBunDark: '#b0682a',
  adSeed: '#fff1c9',
  adLettuce: '#58c24e',
  adLettuceDark: '#2f8a3a',
  adCheese: '#ffcf3a',
  adPatty: '#6b3a22',
  // Demolish tool: lunar bulldozer
  dozerTrack: '#4a4d59',
  dozerTrackTop: '#62656f',
  dozerTreadDark: '#2c2e37',
  dozerGlass: '#6fb7d6',
  dozerGlassDark: '#3f7f9e',
  dozerBlade: '#e8a33d',
  dozerBladeLight: '#f6c97a',
  dozerBladeDark: '#a8661f',
  /** Tint of a building about to be demolished (Demolish tool hovering over it). */
  demolishTarget: '#ff6060',
  ghostInvalid: '#ff6060', // placement preview tint on a tile that can't be built on

  // UI (applied as CSS variables)
  uiBg: '#141828',
  uiBgAlpha: 'rgba(20, 24, 40, 0.94)',
  uiBorder: '#3d4466',
  uiBorderLight: '#5d6694',
  uiText: '#c8cbe0',
  uiAccent: '#7fe3ff',
  uiCard: '#1c2136',
  uiCardHover: '#252b47',
  uiError: '#ff6b6b',
  uiCredits: '#ffd77a',
} as const;
