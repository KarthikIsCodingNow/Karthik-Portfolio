import * as THREE from 'three';

/**
 * Portfolio V3.3 Visual Art Bible — Expanded 140x140 Village Edition
 * Restrained Cotswold / Storybook Meadow palette + differentiated PBR roughness + weathered ground skirts.
 */

export const ART_PALETTE = {
  skyTop: 0xb4d1db,
  skyHorizon: 0xdfe9e3,
  fogColor: 0xdbe6df,
  sunLight: 0xfff0cf,
  hemiSky: 0xdcebf0,
  hemiGround: 0x62734d,

  grassDeep: '#5b7946',
  grassMid: '#729055',
  grassWarm: '#89a160',
  grassWoodland: '#546b47',
  soilPath: '#af9573',
  soilWet: '#544636',

  leafOlive: 0x5c7d49,
  leafMoss: 0x4b6b3e,
  leafSage: 0x769458,
  leafAutumn: 0xb56d3b,
  leafOchre: 0xc98c44,
  barkDark: 0x57402d,
  barkWarm: 0x6c4f37,

  flagstones: [0xc6bfb0, 0xbab3a3, 0xd0c9b9, 0xafa899, 0xc3b9a8],
  curbStone: 0xa69f90,
  monolithSlate: 0x5c636b,
  brickTerracotta: 0x914c3f,
  creamPlaster: 0xe9e1cf,
  warmSandstone: 0xd6c7ae,

  oakTimber: 0x875f3b,
  oakDark: 0x543822,
  paintedCream: 0xf0ead9,
  slateShingle: 0x434851,
  clayTile: 0x99533f,
  shopNavy: 0x2c4257,
  forestTrim: 0x46634b,
  wroughtIron: 0x272a2e,
  antiqueBrass: 0xc29547,
  waterShallow: 0x61a1ab,
  waterDeep: 0x3b7682,
} as const;

export interface MaterialBank {
  terrainMap: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  marbleMap: THREE.CanvasTexture;
  slateMap: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  timber: (color?: number) => THREE.MeshStandardMaterial;
  paintedWood: (color: number) => THREE.MeshStandardMaterial;
  brick: (tint?: number) => THREE.MeshStandardMaterial;
  stone: (color?: number) => THREE.MeshStandardMaterial;
  plaster: (color?: number) => THREE.MeshStandardMaterial;
  slateRoof: (color?: number) => THREE.MeshStandardMaterial;
  foliage: (color: number) => THREE.MeshStandardMaterial;
  fabric: (color: number) => THREE.MeshStandardMaterial;
  leather: (color: number) => THREE.MeshStandardMaterial;
  ceramic: (color: number) => THREE.MeshStandardMaterial;
  metal: (color: number, brassy?: boolean) => THREE.MeshStandardMaterial;
  glass: (tint?: number, opacity?: number) => THREE.MeshStandardMaterial;
  skin: (color: number) => THREE.MeshStandardMaterial;
  feather: (color: number) => THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

// World terrain spans [-90..+90] in world X/Z (180x180 PlaneGeometry covering expandable 124x116 playable bounds + distant hills)
function generateTerrainMaps(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(2048, 2048);
  const [bc, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = ART_PALETTE.grassMid;
  ctx.fillRect(0, 0, 2048, 2048);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Lush meadow drifts & soft botanical lighting zones
  for (let i = 0; i < 650; i++) {
    const x = (Math.sin(i * 19.7) * 0.5 + 0.5) * 2048;
    const y = (Math.cos(i * 13.1) * 0.5 + 0.5) * 2048;
    const r = 28 + (i % 7) * 18;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(137, 161, 96, 0.23)'
        : i % 3 === 1
          ? 'rgba(91, 121, 70, 0.25)'
          : 'rgba(114, 144, 85, 0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.45, r * 0.9, (i % 8) * 0.35, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = i % 2 === 0 ? 'rgba(165,165,165,0.2)' : 'rgba(95,95,95,0.2)';
    bctx.beginPath();
    bctx.arc((x / 2048) * 512, (y / 2048) * 512, (r / 2048) * 512, 0, Math.PI * 2);
    bctx.fill();
  }

  const toUV = (wx: number, wz: number): [number, number] => [
    ((wx + 90) / 180) * 2048,
    ((wz + 90) / 180) * 2048,
  ];

  // Dappled darker woodland soil zone in NE Rune Forest (+18..+46, -42..-16)
  const [wu, wv] = toUV(32, -29);
  const wGrad = ctx.createRadialGradient(wu, wv, 40, wu, wv, 290);
  wGrad.addColorStop(0, 'rgba(84, 107, 71, 0.58)');
  wGrad.addColorStop(1, 'rgba(114, 144, 85, 0)');
  ctx.fillStyle = wGrad;
  ctx.beginPath();
  ctx.arc(wu, wv, 290, 0, Math.PI * 2);
  ctx.fill();

  const paintPath = (pts: Array<[number, number]>, width: number, shade = 'rgba(172, 148, 114, 0.86)') => {
    const pxW = (width / 180) * 2048;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [col, mult] of [
      ['rgba(122, 112, 82, 0.35)', 1.42],
      [shade, 0.96],
      ['rgba(192, 171, 138, 0.45)', 0.48],
    ] as Array<[string, number]>) {
      ctx.strokeStyle = col;
      ctx.lineWidth = pxW * mult;
      ctx.beginPath();
      pts.forEach(([wx, wz], idx) => {
        const [u, v] = toUV(wx, wz);
        if (idx === 0) ctx.moveTo(u, v);
        else ctx.lineTo(u, v);
      });
      ctx.stroke();
    }
    ctx.restore();
  };

  // Main Civic & Village Thoroughfares across the Expanded 124x116 World
  paintPath([[0, 4], [0, -14], [0, -32]], 3.6, 'rgba(180, 168, 144, 0.86)'); // North Civic Ave to Town Hall
  paintPath([[-4, 4], [-14, 4], [-22, 4.5], [-33, 8.5], [-42, -2], [-35, -14], [-23, -14]], 3.2); // Market Lane -> Project District loop
  paintPath([[4, 4], [17, 4.5], [30, 6.2]], 3.0); // East Botanical Garden Terrace -> Pond
  paintPath([[34, 4], [46, -11]], 2.5); // Cliff Scenic Overlook trail
  paintPath([[4, -29], [16, -24], [25, -22], [33, -27]], 2.9); // NE Woodland Pines trail from Town Hall Sq to Rune Cove
  paintPath([[0, 8], [0, 22], [0, 39]], 3.2); // South Stone Bridge road to The Sentient Stairs clearing
  paintPath([[18, 8], [24, 21], [14, 34], [3, 38]], 2.4); // Eastern Timber Footbridge orchard trail

  // Sculpted Creek Silted Channel across Southern Meadow (-54..+46 along z ~ +21..+24)
  paintPath([[-54, 23], [-24, 21], [0, 22], [24, 21], [40, 11]], 5.6, '#5b4e3c');

  // Damp shoreline silt beneath Wishing Pond (+38, +8)
  const [pu, pv] = toUV(38, 8);
  const pg = ctx.createRadialGradient(pu, pv, 45, pu, pv, 120);
  pg.addColorStop(0, '#473c2e');
  pg.addColorStop(0.7, '#87765b');
  pg.addColorStop(1, 'rgba(114, 144, 85, 0)');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.ellipse(pu, pv, 122, 108, 0, 0, Math.PI * 2);
  ctx.fill();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(bc);
  return { map, bump };
}

function generateWoodMaps(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9b6e47';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let p = 0; p < 4; p++) {
    const x = p * 64;
    ctx.fillStyle = p % 2 === 0 ? '#936741' : '#a1744d';
    ctx.fillRect(x, 0, 62, 256);
    ctx.fillStyle = 'rgba(42, 26, 14, 0.5)';
    ctx.fillRect(x + 62, 0, 2, 256);
    bctx.fillStyle = '#303030';
    bctx.fillRect(x + 61, 0, 3, 256);

    ctx.strokeStyle = 'rgba(68, 42, 20, 0.25)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g < 9; g++) {
      ctx.beginPath();
      ctx.moveTo(x + 5 + g * 6.5, 0);
      ctx.bezierCurveTo(x + 2 + g * 6.5, 85, x + 9 + g * 6.5, 170, x + 4 + g * 6.5, 256);
      ctx.stroke();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

function generateBrickMaps(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#aba195';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 256, 256);

  const tones = ['#945143', '#87463a', '#9e5a4c', '#8e4c3e'];
  const rows = 8;
  const cols = 4;
  const bw = 256 / cols;
  const bh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : bw * 0.5;
    for (let col = -1; col <= cols; col++) {
      ctx.fillStyle = tones[(r * 3 + col + 4) % tones.length]!;
      ctx.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
      bctx.fillStyle = '#b8b8b8';
      bctx.fillRect(col * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1.5);
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 1.5);
  return { map, bump };
}

function generateSlateTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#444952';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) {
    const off = y % 2 === 0 ? 0 : 16;
    for (let x = -1; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#4d525c' : '#3d424b';
      ctx.fillRect(x * 32 + off + 1, y * 32 + 1, 30, 30);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function generateMarbleTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#dee2e7';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(116, 128, 145, 0.36)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 22);
    ctx.bezierCurveTo(85, i * 22 + ((i % 3) - 1) * 26, 170, i * 22 - ((i % 2) - 0.5) * 24, 256, i * 20 + 12);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function generateWaterNormalMap(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const x = (i * 47) % 256;
    const y = (i * 73) % 256;
    const r = 14 + (i % 4) * 8;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(155, 155, 255, 0.65)');
    g.addColorStop(0.5, 'rgba(105, 140, 255, 0.45)');
    g.addColorStop(1, 'rgba(128, 128, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  return tex;
}

export function createMaterialBank(): MaterialBank {
  const terrain = generateTerrainMaps();
  const wood = generateWoodMaps();
  const brickMaps = generateBrickMaps();
  const marbleMap = generateMarbleTexture();
  const slateMap = generateSlateTexture();
  const waterNormal = generateWaterNormalMap();

  const cache = new Map<string, THREE.Material>();
  const reg = <T extends THREE.Material>(key: string, make: () => T): T => {
    const hit = cache.get(key);
    if (hit) return hit as T;
    const created = make();
    cache.set(key, created);
    return created;
  };

  return {
    terrainMap: terrain.map,
    terrainBump: terrain.bump,
    woodMap: wood.map,
    woodBump: wood.bump,
    brickMap: brickMaps.map,
    brickBump: brickMaps.bump,
    marbleMap,
    slateMap,
    waterNormal,
    timber: (color = 0xffffff) =>
      reg(`timber:${color}`, () =>
        new THREE.MeshStandardMaterial({
          map: wood.map,
          bumpMap: wood.bump,
          bumpScale: 0.025,
          color,
          roughness: 0.88,
          metalness: 0.02,
        })
      ),
    paintedWood: (color: number) =>
      reg(`pwood:${color}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.84, metalness: 0.02 })
      ),
    brick: (tint = 0xffffff) =>
      reg(`brick:${tint}`, () =>
        new THREE.MeshStandardMaterial({
          map: brickMaps.map,
          bumpMap: brickMaps.bump,
          bumpScale: 0.035,
          color: tint,
          roughness: 0.92,
          metalness: 0.01,
        })
      ),
    stone: (color = ART_PALETTE.curbStone) =>
      reg(`stone:${color}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.93, metalness: 0.01 })
      ),
    plaster: (color = ART_PALETTE.creamPlaster) =>
      reg(`plaster:${color}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.0 })
      ),
    slateRoof: (color = 0xffffff) =>
      reg(`slate:${color}`, () =>
        new THREE.MeshStandardMaterial({
          map: slateMap,
          color,
          roughness: 0.86,
          metalness: 0.04,
        })
      ),
    foliage: (color: number) =>
      reg(`foliage:${color}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.0 })
      ),
    fabric: (color: number) =>
      reg(`fabric:${color}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.94, metalness: 0.0 })
      ),
    leather: (color: number) =>
      reg(`leather:${color}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.74, metalness: 0.04 })
      ),
    ceramic: (color: number) =>
      reg(`ceramic:${color}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.03 })
      ),
    metal: (color: number, brassy = false) =>
      reg(`metal:${color}:${brassy}`, () =>
        new THREE.MeshStandardMaterial({
          color,
          roughness: brassy ? 0.44 : 0.56,
          metalness: brassy ? 0.72 : 0.58,
        })
      ),
    glass: (tint = 0x3b5363, opacity = 1) =>
      reg(`glass:${tint}:${opacity}`, () =>
        new THREE.MeshStandardMaterial({
          color: tint,
          roughness: 0.18,
          metalness: 0.1,
          transparent: opacity < 1,
          opacity,
        })
      ),
    skin: (color: number) =>
      reg(`skin:${color}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.84, metalness: 0.01 })
      ),
    feather: (color: number) =>
      reg(`feather:${color}`, () =>
        new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.0 })
      ),
    dispose: () => {
      terrain.map.dispose();
      terrain.bump.dispose();
      wood.map.dispose();
      wood.bump.dispose();
      brickMaps.map.dispose();
      brickMaps.bump.dispose();
      marbleMap.dispose();
      slateMap.dispose();
      waterNormal.dispose();
      for (const m of cache.values()) m.dispose();
      cache.clear();
    },
  };
}
