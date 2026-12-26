import * as THREE from 'three';

export interface MinecraftSkinOverlayFlags {
  hat: boolean;
  jacket: boolean;
  sleeves: boolean;
  pants: boolean;
}

export const DEFAULT_OVERLAY_FLAGS: MinecraftSkinOverlayFlags = {
  hat: true,
  jacket: true,
  sleeves: true,
  pants: true,
};

export const AI_MINECRAFT_SKIN_PROMPT = `Create a pixel-art character texture sheet as an exact 64x64 pixel PNG with a transparent background, following the official Minecraft Java Edition 1.8+ 64x64 dual-layer skin UV layout (no smoothing, no anti-aliasing, pixel-crisp sharp edges).

Do NOT draw a 3D preview or turnaround — output ONLY the flat 64x64 UV unwrap sprite sheet filling exact integer pixel coordinates:
- Head Base (8x8x8): bounding box X 0..31, Y 0..15 (Face front at X 8..15, Y 8..15; Top X 8..15, Y 0..7; Sides X 0..7 & 16..23, Y 8..15; Back X 24..31, Y 8..15)
- Hat / Hair / Glasses Overlay Layer (8x8x8): X 32..63, Y 0..15 (Front overlay at X 40..47, Y 8..15; keep non-hat pixels transparent!)
- Right Leg Base (4x12x4): X 0..15, Y 16..31 | Right Pants Overlay: X 0..15, Y 32..47 (transparent outside details)
- Torso Base (8x12x4): X 16..39, Y 16..31 | Jacket Overlay: X 16..39, Y 32..47 (transparent outside lapels/jacket details)
- Right Arm Base (4x12x4): X 40..55, Y 16..31 | Right Sleeve Overlay: X 40..55, Y 32..47
- Left Leg Base (4x12x4): X 16..31, Y 48..63 | Left Pants Overlay: X 0..15, Y 48..63
- Left Arm Base (4x12x4): X 32..47, Y 48..63 | Left Sleeve Overlay: X 48..63, Y 48..63

Match the attached character reference's outfit, colors, hair, glasses/hat, and shoes accurately inside these exact UV regions. Output exact 64x64 RGBA PNG.`;

interface BoxUVSpec {
  ox: number;
  oy: number;
  w: number;
  h: number;
  d: number;
}

/**
 * Applies standard Minecraft Java 1.8+ 64x64 UV coordinates to a THREE.BoxGeometry.
 * Three.js BoxGeometry face order: 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z, 5:-Z
 * Each face has 4 vertices in order: top-left, top-right, bottom-left, bottom-right.
 */
function applyMinecraftBoxUVs(geo: THREE.BoxGeometry, spec: BoxUVSpec): void {
  const { ox, oy, w, h, d } = spec;
  const setFace = (faceIdx: number, px: number, py: number, pw: number, ph: number) => {
    const u0 = px / 64;
    const u1 = (px + pw) / 64;
    const v1 = 1 - py / 64;
    const v0 = 1 - (py + ph) / 64;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const base = faceIdx * 4;
    uv.setXY(base + 0, u0, v1);
    uv.setXY(base + 1, u1, v1);
    uv.setXY(base + 2, u0, v0);
    uv.setXY(base + 3, u1, v0);
  };

  setFace(0, ox, oy + d, d, h); // +X (character left / viewer left)
  setFace(1, ox + d + w, oy + d, d, h); // -X (character right / viewer right)
  setFace(2, ox + d, oy, w, d); // +Y top
  setFace(3, ox + d + w, oy, w, d); // -Y bottom
  setFace(4, ox + d, oy + d, w, h); // +Z front
  setFace(5, ox + d + w + d, oy + d, w, h); // -Z back
  (geo.attributes.uv as THREE.BufferAttribute).needsUpdate = true;
}

function drawSkinRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/**
 * Generates the default crisp 64x64 Minecraft-compatible character skin matching
 * the Portfolio V3.4 protagonist (curly dark hair, glasses, white shirt, coral tie, blue suit).
 */
export function createDefaultSkinDataUrl(): string {
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, 64, 64);

  // Head Base (8x8x8 at 0,0)
  drawSkinRect(ctx, 0, 0, 32, 16, '#eec3a5'); // clear face block area first
  ctx.clearRect(0, 0, 8, 8);
  ctx.clearRect(24, 0, 8, 8);
  drawSkinRect(ctx, 8, 0, 8, 8, '#1e2028'); // top hair
  drawSkinRect(ctx, 16, 0, 8, 8, '#d9aa8b'); // chin under
  drawSkinRect(ctx, 0, 8, 8, 8, '#e8bc9d'); // left cheek
  drawSkinRect(ctx, 0, 8, 8, 3, '#1e2028'); // side hair
  drawSkinRect(ctx, 16, 8, 8, 8, '#e8bc9d'); // right cheek
  drawSkinRect(ctx, 16, 8, 8, 3, '#1e2028'); // side hair
  drawSkinRect(ctx, 24, 8, 8, 8, '#1e2028'); // back hair
  drawSkinRect(ctx, 8, 8, 8, 8, '#f0c7aa'); // face front
  drawSkinRect(ctx, 8, 8, 8, 2, '#1e2028'); // hair fringe
  drawSkinRect(ctx, 9, 10, 1, 1, '#1e2028'); // brow/curl
  drawSkinRect(ctx, 14, 10, 1, 1, '#1e2028');
  drawSkinRect(ctx, 9, 12, 2, 1, '#ffffff'); // sclera L
  drawSkinRect(ctx, 10, 12, 1, 1, '#1f2937'); // pupil L
  drawSkinRect(ctx, 13, 12, 2, 1, '#ffffff'); // sclera R
  drawSkinRect(ctx, 13, 12, 1, 1, '#1f2937'); // pupil R
  drawSkinRect(ctx, 11, 14, 2, 1, '#c67d63'); // subtle warm mouth

  // Hat / Curly Hair + Glasses Overlay (32,0)
  drawSkinRect(ctx, 40, 0, 8, 8, '#262934'); // curly hair crown puff
  drawSkinRect(ctx, 41, 1, 2, 2, '#343846');
  drawSkinRect(ctx, 44, 3, 2, 2, '#181a20');
  drawSkinRect(ctx, 32, 8, 8, 3, '#262934'); // hair temple curl L
  drawSkinRect(ctx, 48, 8, 8, 3, '#262934'); // hair temple curl R
  drawSkinRect(ctx, 56, 8, 8, 7, '#262934'); // curly back puff
  drawSkinRect(ctx, 40, 8, 8, 2, '#262934'); // front curls
  drawSkinRect(ctx, 40, 10, 2, 1, '#262934');
  // Sleek dark glasses rims on front overlay
  drawSkinRect(ctx, 41, 11, 2, 1, '#111827');
  drawSkinRect(ctx, 45, 11, 2, 1, '#111827');
  drawSkinRect(ctx, 43, 12, 2, 1, '#111827'); // nose bridge

  // Torso Base (16,16): White dress shirt + muted coral tie
  drawSkinRect(ctx, 20, 16, 8, 4, '#f8fafc'); // top shoulders
  drawSkinRect(ctx, 28, 16, 8, 4, '#e2e8f0'); // bottom waist
  drawSkinRect(ctx, 16, 20, 4, 12, '#f1f5f9'); // side shirt L
  drawSkinRect(ctx, 28, 20, 4, 12, '#f1f5f9'); // side shirt R
  drawSkinRect(ctx, 20, 20, 8, 12, '#ffffff'); // front white shirt
  drawSkinRect(ctx, 23, 20, 2, 1, '#e2e8f0'); // collar
  drawSkinRect(ctx, 23, 21, 2, 8, '#d95b50'); // coral red tie
  drawSkinRect(ctx, 24, 29, 1, 1, '#c0443b'); // tie tip
  drawSkinRect(ctx, 32, 20, 8, 12, '#f1f5f9'); // back shirt

  // Torso Overlay Jacket (16,32): Tailored Slate Blue Blazer leaving central V-neck shirt & tie visible
  drawSkinRect(ctx, 20, 32, 8, 4, '#29486b'); // blazer shoulders top
  drawSkinRect(ctx, 16, 36, 4, 12, '#2d5078'); // blazer side L
  drawSkinRect(ctx, 28, 36, 4, 12, '#2d5078'); // blazer side R
  drawSkinRect(ctx, 32, 36, 8, 12, '#29486b'); // blazer back
  drawSkinRect(ctx, 20, 36, 2, 12, '#2f547e'); // front lapel L
  drawSkinRect(ctx, 26, 36, 2, 12, '#2f547e'); // front lapel R
  drawSkinRect(ctx, 22, 41, 1, 7, '#27466a'); // inner lower jacket L
  drawSkinRect(ctx, 25, 41, 1, 7, '#27466a'); // inner lower jacket R
  drawSkinRect(ctx, 20, 40, 2, 1, '#3b6491'); // pocket trim

  // Arms Base: White cuffs & skin hands (Right 40,16 | Left 32,48)
  for (const [ax, ay] of [
    [40, 16],
    [32, 48],
  ] as const) {
    drawSkinRect(ctx, ax + 4, ay, 4, 4, '#ffffff');
    drawSkinRect(ctx, ax + 8, ay, 4, 4, '#f0c7aa'); // palm bottom
    drawSkinRect(ctx, ax, ay + 4, 16, 9, '#f8fafc'); // white sleeve base
    drawSkinRect(ctx, ax, ay + 13, 16, 3, '#f0c7aa'); // hands
  }

  // Arms Overlay: Blue Suit Sleeves (Right 40,32 | Left 48,48)
  for (const [ax, ay] of [
    [40, 32],
    [48, 48],
  ] as const) {
    drawSkinRect(ctx, ax + 4, ay, 4, 4, '#2f547e');
    drawSkinRect(ctx, ax, ay + 4, 16, 9, '#2f547e');
    drawSkinRect(ctx, ax, ay + 12, 16, 1, '#3d6898'); // blazer cuff accent
  }

  // Legs Base (Right 0,16 | Left 16,48): Blue trousers + Dark Oxford Shoes
  for (const [lx, ly] of [
    [0, 16],
    [16, 48],
  ] as const) {
    drawSkinRect(ctx, lx + 4, ly, 4, 4, '#243c5a');
    drawSkinRect(ctx, lx + 8, ly, 4, 4, '#15171e'); // shoe sole
    drawSkinRect(ctx, lx, ly + 4, 16, 9, '#243c5a'); // trousers
    drawSkinRect(ctx, lx, ly + 13, 16, 3, '#1a1c24'); // dark shoes
  }

  // Legs Overlay (Right 0,32 | Left 0,48): Subtle trouser hem crease & shoe tongue
  for (const [lx, ly] of [
    [0, 32],
    [0, 48],
  ] as const) {
    drawSkinRect(ctx, lx, ly + 11, 16, 2, '#2d496d');
    drawSkinRect(ctx, lx + 4, ly + 14, 4, 2, '#232631');
  }

  return c.toDataURL('image/png');
}

/**
 * Generates a color-coded labeled 64x64 transparent UV template PNG for custom skin artists.
 */
export function createBlankUvTemplateDataUrl(): string {
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, 64, 64);

  const outlineBlock = (ox: number, oy: number, w: number, h: number, d: number, fill: string, stroke: string) => {
    const rects: Array<[number, number, number, number]> = [
      [ox + d, oy, w, d],
      [ox + d + w, oy, w, d],
      [ox, oy + d, d, h],
      [ox + d, oy + d, w, h],
      [ox + d + w, oy + d, d, h],
      [ox + d + w + d, oy + d, w, h],
    ];
    for (const [rx, ry, rw, rh] of rects) {
      ctx.fillStyle = fill;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
    }
  };

  // Base parts
  outlineBlock(0, 0, 8, 8, 8, 'rgba(249, 168, 212, 0.75)', '#be185d'); // Head
  outlineBlock(16, 16, 8, 12, 4, 'rgba(147, 197, 253, 0.75)', '#1d4ed8'); // Torso
  outlineBlock(40, 16, 4, 12, 4, 'rgba(134, 239, 172, 0.75)', '#15803d'); // R Arm
  outlineBlock(32, 48, 4, 12, 4, 'rgba(110, 231, 183, 0.75)', '#047857'); // L Arm
  outlineBlock(0, 16, 4, 12, 4, 'rgba(253, 224, 71, 0.75)', '#a16207'); // R Leg
  outlineBlock(16, 48, 4, 12, 4, 'rgba(252, 211, 77, 0.75)', '#b45309'); // L Leg

  // Outer 3D Overlay parts (translucent guides)
  outlineBlock(32, 0, 8, 8, 8, 'rgba(244, 114, 182, 0.35)', '#9d174d'); // Hat
  outlineBlock(16, 32, 8, 12, 4, 'rgba(96, 165, 250, 0.35)', '#1e40af'); // Jacket
  outlineBlock(40, 32, 4, 12, 4, 'rgba(74, 222, 128, 0.35)', '#166534'); // R Sleeve
  outlineBlock(48, 48, 4, 12, 4, 'rgba(52, 211, 153, 0.35)', '#065f46'); // L Sleeve
  outlineBlock(0, 32, 4, 12, 4, 'rgba(250, 204, 21, 0.35)', '#854d0e'); // R Pants
  outlineBlock(0, 48, 4, 12, 4, 'rgba(245, 158, 11, 0.35)', '#92400e'); // L Pants

  return c.toDataURL('image/png');
}

export interface MinecraftAnimInput {
  grounded: boolean;
  sitting: boolean;
  swimming: boolean;
  carriedByKraken: boolean;
  jetpackThrottle: number;
  hSpeed: number;
  velY: number;
  time: number;
  ragdollBlend: number;
  accelX?: number;
  accelZ?: number;
  accelY?: number;
  jumpSquatTimer?: number;
  landCompression?: number;
}

export class MinecraftDualLayerRig {
  public readonly root: THREE.Group;
  private readonly hips: THREE.Group;
  private readonly torsoGroup: THREE.Group;
  private readonly headGroup: THREE.Group;
  private readonly armLGroup: THREE.Group;
  private readonly armRGroup: THREE.Group;
  private readonly legLGroup: THREE.Group;
  private readonly legRGroup: THREE.Group;

  private readonly overlayMeshes: {
    hat: THREE.Mesh;
    jacket: THREE.Mesh;
    sleeves: THREE.Mesh[];
    pants: THREE.Mesh[];
  };

  private readonly baseMat: THREE.MeshStandardMaterial;
  private readonly overlayMat: THREE.MeshStandardMaterial;
  private readonly jetMats: THREE.MeshStandardMaterial[] = [];
  private activeTex: THREE.Texture | null = null;
  private disposed = false;
  private walkPhase = 0;

  constructor(initialSkinUrl?: string | null, initialOverlays?: Partial<MinecraftSkinOverlayFlags>) {
    this.root = new THREE.Group();
    this.root.name = 'MinecraftDualLayerRig';

    const tex = new THREE.Texture();
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.activeTex = tex;

    this.baseMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.04,
    });
    this.overlayMat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.75,
      metalness: 0.04,
    });

    // Scale: 1 Minecraft texel = 0.048m -> total height = 32 * 0.048 = 1.536m (exact match to V3.4 world props)
    const U = 0.048;

    this.hips = new THREE.Group();
    this.hips.position.set(0, 12 * U, 0);
    this.root.add(this.hips);

    this.torsoGroup = new THREE.Group();
    this.hips.add(this.torsoGroup);

    const mkPart = (
      wTex: number,
      hTex: number,
      dTex: number,
      baseUv: { ox: number; oy: number },
      overlayUv: { ox: number; oy: number },
      offsetY: number,
      inflate = 0.055
    ) => {
      const baseGeo = new THREE.BoxGeometry(wTex * U, hTex * U, dTex * U);
      applyMinecraftBoxUVs(baseGeo, { ox: baseUv.ox, oy: baseUv.oy, w: wTex, h: hTex, d: dTex });
      const baseMesh = new THREE.Mesh(baseGeo, this.baseMat);
      baseMesh.position.y = offsetY;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;

      const ovGeo = new THREE.BoxGeometry(
        wTex * U + inflate,
        hTex * U + inflate,
        dTex * U + inflate
      );
      applyMinecraftBoxUVs(ovGeo, { ox: overlayUv.ox, oy: overlayUv.oy, w: wTex, h: hTex, d: dTex });
      const ovMesh = new THREE.Mesh(ovGeo, this.overlayMat);
      ovMesh.position.y = offsetY;
      ovMesh.castShadow = true;
      return { baseMesh, ovMesh };
    };

    // Torso (8x12x4) extending from hips (0) up to shoulders (+12U)
    const torso = mkPart(8, 12, 4, { ox: 16, oy: 16 }, { ox: 16, oy: 32 }, 6 * U, 0.055);
    this.torsoGroup.add(torso.baseMesh, torso.ovMesh);

    // Head (8x8x8) pivoting from neck (+12U)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 12 * U, 0);
    this.torsoGroup.add(this.headGroup);
    const head = mkPart(8, 8, 8, { ox: 0, oy: 0 }, { ox: 32, oy: 0 }, 4 * U, 0.068);
    this.headGroup.add(head.baseMesh, head.ovMesh);

    // Left Arm (+X) & Right Arm (-X) pivoting from shoulders (+12U)
    this.armLGroup = new THREE.Group();
    this.armLGroup.position.set(6 * U, 11.5 * U, 0);
    this.torsoGroup.add(this.armLGroup);
    const armL = mkPart(4, 12, 4, { ox: 32, oy: 48 }, { ox: 48, oy: 48 }, -5.5 * U, 0.048);
    this.armLGroup.add(armL.baseMesh, armL.ovMesh);

    this.armRGroup = new THREE.Group();
    this.armRGroup.position.set(-6 * U, 11.5 * U, 0);
    this.torsoGroup.add(this.armRGroup);
    const armR = mkPart(4, 12, 4, { ox: 40, oy: 16 }, { ox: 40, oy: 32 }, -5.5 * U, 0.048);
    this.armRGroup.add(armR.baseMesh, armR.ovMesh);

    // Left Leg (+X) & Right Leg (-X) pivoting at hips
    this.legLGroup = new THREE.Group();
    this.legLGroup.position.set(2 * U, 0, 0);
    this.hips.add(this.legLGroup);
    const legL = mkPart(4, 12, 4, { ox: 16, oy: 48 }, { ox: 0, oy: 48 }, -6 * U, 0.046);
    this.legLGroup.add(legL.baseMesh, legL.ovMesh);

    this.legRGroup = new THREE.Group();
    this.legRGroup.position.set(-2 * U, 0, 0);
    this.hips.add(this.legRGroup);
    const legR = mkPart(4, 12, 4, { ox: 0, oy: 16 }, { ox: 0, oy: 32 }, -6 * U, 0.046);
    this.legRGroup.add(legR.baseMesh, legR.ovMesh);

    // Fitted Low-Poly Dual-Thruster Backpack + Exhaust Sockets mounted onto Torso back (-Z)
    this.buildJetpackModule(U);

    this.overlayMeshes = {
      hat: head.ovMesh,
      jacket: torso.ovMesh,
      sleeves: [armL.ovMesh, armR.ovMesh],
      pants: [legL.ovMesh, legR.ovMesh],
    };

    this.setOverlayVisibility({
      ...DEFAULT_OVERLAY_FLAGS,
      ...initialOverlays,
    });
    this.applySkinUrl(initialSkinUrl || createDefaultSkinDataUrl());
  }

  private buildJetpackModule(U: number): void {
    const jetGrp = new THREE.Group();
    jetGrp.position.set(0, 6.2 * U, -3.5 * U);
    this.torsoGroup.add(jetGrp);

    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x8d959e, roughness: 0.48, metalness: 0.42 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.52, metalness: 0.5 });
    const coreMatL = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });
    const coreMatR = coreMatL.clone();
    const gaugeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    this.jetMats.push(coreMatL, coreMatR, gaugeMat);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.14), chassisMat);
    chassis.castShadow = true;
    jetGrp.add(chassis);

    const tankGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.34, 10);
    const nozzleGeo = new THREE.CylinderGeometry(0.056, 0.082, 0.09, 10);
    for (const [side, xOff, cMat, sockName, coreName] of [
      [-1, -0.095, coreMatL, 'Jetpack_Left_Exhaust', 'JetCore_L'],
      [1, 0.095, coreMatR, 'Jetpack_Right_Exhaust', 'JetCore_R'],
    ] as const) {
      const tank = new THREE.Mesh(tankGeo, trimMat);
      tank.position.set(xOff, -0.01, -0.03);
      tank.castShadow = true;
      jetGrp.add(tank);

      const nozzle = new THREE.Mesh(nozzleGeo, trimMat);
      nozzle.position.set(xOff, -0.20, -0.03);
      jetGrp.add(nozzle);

      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10), cMat);
      core.name = coreName;
      core.position.set(xOff, -0.23, -0.03);
      jetGrp.add(core);

      const sock = new THREE.Object3D();
      sock.name = sockName;
      sock.position.set(xOff, -0.26, -0.03);
      jetGrp.add(sock);
      void side;
    }

    const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.03), gaugeMat);
    gauge.name = 'JetpackGauge';
    gauge.position.set(0, 0.09, -0.07);
    jetGrp.add(gauge);
  }

  public getJetpackMaterials(): THREE.MeshStandardMaterial[] {
    return this.jetMats;
  }

  public setOverlayVisibility(flags: Partial<MinecraftSkinOverlayFlags>): void {
    if (typeof flags.hat === 'boolean') this.overlayMeshes.hat.visible = flags.hat;
    if (typeof flags.jacket === 'boolean') this.overlayMeshes.jacket.visible = flags.jacket;
    if (typeof flags.sleeves === 'boolean') {
      for (const m of this.overlayMeshes.sleeves) m.visible = flags.sleeves;
    }
    if (typeof flags.pants === 'boolean') {
      for (const m of this.overlayMeshes.pants) m.visible = flags.pants;
    }
  }

  public applySkinUrl(url: string): void {
    const src = url?.trim() || createDefaultSkinDataUrl();
    if (!src || this.disposed) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.disposed || !this.activeTex) return;
      this.activeTex.image = img;
      this.activeTex.needsUpdate = true;
    };
    img.src = src;
  }

  public updateAnimation(dt: number, state: MinecraftAnimInput): void {
    const alpha = 1 - Math.exp(-14 * Math.min(0.05, dt));
    const lerpTo = (obj: THREE.Object3D, rx: number, ry: number, rz: number) => {
      obj.rotation.x += (rx - obj.rotation.x) * alpha;
      obj.rotation.y += (ry - obj.rotation.y) * alpha;
      obj.rotation.z += (rz - obj.rotation.z) * alpha;
    };

    let tgtHipY = 12 * 0.048;
    let torsoRx = 0;
    let torsoRy = 0;
    let torsoRz = 0;
    let headRx = Math.sin(state.time * 1.4) * 0.04;
    let headRy = Math.sin(state.time * 0.7) * 0.07;
    let armLRx = 0;
    let armLRz = 0.06;
    let armRRx = 0;
    let armRRz = -0.06;
    let legLRx = 0;
    let legLRz = 0.02;
    let legRRx = 0;
    let legRRz = -0.02;
    const accelX = state.accelX ?? 0;
    const accelZ = state.accelZ ?? 0;
    const accelY = state.accelY ?? 0;
    const jumpSquat = Math.max(0, Math.min(1, (state.jumpSquatTimer ?? 0) / 0.16));
    const landSquash = Math.max(0, Math.min(1, state.landCompression ?? 0));

    if (state.carriedByKraken) {
      // Fearful panicked waddling & frantic bicycling in the tentacle coil!
      const panic = Math.sin(state.time * 16.5);
      const panicAlt = Math.cos(state.time * 13.0);
      tgtHipY = 10.4 * 0.048 + panicAlt * 0.014;
      torsoRx = 0.28 + Math.sin(state.time * 8.5) * 0.11;
      torsoRz = panicAlt * 0.12;
      headRx = -0.26 + Math.sin(state.time * 11) * 0.14;
      headRy = Math.sin(state.time * 19.5) * 0.44;
      armLRx = -2.35 + panic * 0.68;
      armRRx = -2.35 - Math.sin(state.time * 14.8) * 0.68;
      armLRz = 0.46 + panicAlt * 0.16;
      armRRz = -0.46 - panicAlt * 0.16;
      legLRx = panic * 0.86;
      legRRx = -panic * 0.86;
      legLRz = 0.16 + Math.abs(panicAlt) * 0.12;
      legRRz = -0.16 - Math.abs(panicAlt) * 0.12;
    } else if (state.sitting) {
      tgtHipY = 7.4 * 0.048;
      torsoRx = -0.06;
      legLRx = -1.46;
      legRRx = -1.46;
      legLRz = 0.07;
      legRRz = -0.07;
      armLRx = -0.36 + Math.sin(state.time * 1.6) * 0.03;
      armRRx = -0.36 - Math.sin(state.time * 1.6) * 0.03;
      armLRz = 0.14;
      armRRz = -0.14;
    } else if (state.swimming) {
      tgtHipY = 9.5 * 0.048 + Math.sin(state.time * 4.5) * 0.04;
      torsoRx = 0.18;
      armLRx = -0.6 + Math.sin(state.time * 5.2) * 0.55;
      armRRx = -0.6 - Math.sin(state.time * 5.2) * 0.55;
      armLRz = 0.55;
      armRRz = -0.55;
      legLRx = Math.sin(state.time * 6.5) * 0.52;
      legRRx = -Math.sin(state.time * 6.5) * 0.52;
    } else if (!state.grounded && state.jetpackThrottle > 0.06) {
      const th = state.jetpackThrottle;
      const yaw = this.root.rotation.y;
      const fwdAccel = accelX * Math.sin(yaw) + accelZ * Math.cos(yaw);
      const latAccel = accelX * Math.cos(yaw) - accelZ * Math.sin(yaw);
      const accelLag = THREE.MathUtils.clamp(fwdAccel * 0.045, -0.35, 0.35);
      const latLag = THREE.MathUtils.clamp(latAccel * 0.045, -0.28, 0.28);
      const vLag = THREE.MathUtils.clamp(accelY * 0.032, -0.24, 0.28);
      torsoRx = 0.16 * th + accelLag * 0.45;
      torsoRz = -latLag * 0.42;
      headRx = -0.12 * th - vLag * 0.35;
      armLRx = -0.25 - accelLag * 0.65 + vLag * 0.4 + Math.sin(state.time * 7) * 0.08;
      armRRx = -0.25 - accelLag * 0.65 + vLag * 0.4 - Math.sin(state.time * 7) * 0.08;
      armLRz = 0.24 + th * 0.18 + Math.max(0, latLag * 0.35);
      armRRz = -0.24 - th * 0.18 - Math.max(0, -latLag * 0.35);
      legLRx = -0.34 - accelLag * 0.85 + vLag * 0.55 + Math.sin(state.time * 4.2) * 0.12;
      legRRx = 0.24 - accelLag * 0.85 + vLag * 0.55 - Math.sin(state.time * 4.2) * 0.12;
    } else if (!state.grounded) {
      const rise = THREE.MathUtils.clamp(state.velY * 0.09, -0.35, 0.35);
      const vLag = THREE.MathUtils.clamp(accelY * 0.025, -0.2, 0.2);
      torsoRx = 0.12;
      armLRx = -0.55 - rise + vLag;
      armRRx = 0.38 + rise + vLag;
      armLRz = 0.26;
      armRRz = -0.26;
      legLRx = -0.45 + rise * 0.4;
      legRRx = 0.38 - rise * 0.4;
    } else if (state.hSpeed > 0.28) {
      const strideRate = Math.min(13.5, 4.5 + state.hSpeed * 1.45);
      this.walkPhase += dt * strideRate;
      const swing = Math.min(0.95, state.hSpeed / 5.2);
      const s = Math.sin(this.walkPhase) * swing;
      const bounce = Math.abs(Math.cos(this.walkPhase)) * 0.036 * swing;
      tgtHipY += bounce;
      torsoRx = 0.07 * swing;
      torsoRy = -s * 0.12;
      armLRx = -s * 0.92;
      armRRx = s * 0.92;
      armLRz = 0.08 + swing * 0.05;
      armRRz = -0.08 - swing * 0.05;
      legLRx = s * 0.98;
      legRRx = -s * 0.98;
    } else {
      // Relaxed breathing idle (never frozen or stiff!)
      const b = Math.sin(state.time * 1.9);
      tgtHipY += b * 0.008;
      torsoRx = b * 0.02;
      armLRx = b * 0.045;
      armRRx = -b * 0.045;
      armLRz = 0.07 + b * 0.015;
      armRRz = -0.07 - b * 0.015;
    }

    // Weight-driven elastic pre-jump knee bend squat & touchdown knee absorption
    if (!state.carriedByKraken && !state.sitting) {
      if (jumpSquat > 0.02) {
        const sq = Math.sin(jumpSquat * Math.PI);
        tgtHipY -= sq * 0.078;
        torsoRx += sq * 0.28;
        headRx -= sq * 0.16;
        armLRx += sq * 0.42;
        armRRx += sq * 0.42;
        legLRx -= sq * 0.46;
        legRRx -= sq * 0.38;
      }
      if (landSquash > 0.02 && state.grounded) {
        const ls = Math.sin(landSquash * Math.PI);
        tgtHipY -= ls * 0.095;
        torsoRx += ls * 0.24;
        armLRz += ls * 0.28;
        armRRz -= ls * 0.28;
        legLRx -= ls * 0.34;
        legRRx += ls * 0.14;
      }
    }

    if (state.ragdollBlend > 0.02 && !state.carriedByKraken) {
      torsoRz += Math.sin(state.time * 16) * 0.26 * state.ragdollBlend;
      headRx += Math.cos(state.time * 14) * 0.14 * state.ragdollBlend;
      armLRz += 0.44 * state.ragdollBlend;
      armRRz -= 0.44 * state.ragdollBlend;
    }

    this.hips.position.y += (tgtHipY - this.hips.position.y) * alpha;
    lerpTo(this.torsoGroup, torsoRx, torsoRy, torsoRz);
    lerpTo(this.headGroup, headRx, headRy, 0);
    lerpTo(this.armLGroup, armLRx, 0, armLRz);
    lerpTo(this.armRGroup, armRRx, 0, armRRz);
    lerpTo(this.legLGroup, legLRx, 0, legLRz);
    lerpTo(this.legRGroup, legRRx, 0, legRRz);
  }

  public dispose(): void {
    this.disposed = true;
    this.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry?.dispose();
      }
    });
    this.baseMat.dispose();
    this.overlayMat.dispose();
    this.activeTex?.dispose();
    for (const jm of this.jetMats) jm.dispose();
  }
}
