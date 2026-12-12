import * as THREE from 'three/webgpu';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNoise3(seed) {
  const R = rng(seed);
  const H = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) H[i] = R();
  const hash = (x, y, z) =>
    H[((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 4095];
  const smooth = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const fx = smooth(x - X), fy = smooth(y - Y), fz = smooth(z - Z);
    const z0 = lerp(
      lerp(hash(X, Y, Z), hash(X + 1, Y, Z), fx),
      lerp(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), fx),
      fy,
    );
    const z1 = lerp(
      lerp(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), fx),
      lerp(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), fx),
      fy,
    );
    return lerp(z0, z1, fz);
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function configureTexture(tex, { srgb = true, repeat = true, anisotropy = 8 } = {}) {
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormalCanvas(height, w, h, strength = 3.0) {
  const [c, g] = makeCanvas(w, h);
  const img = g.createImageData(w, h);
  const D = img.data;
  const at = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dhdu = (at(x + 1, y) - at(x - 1, y)) * 0.5 * strength;
      const dhdv = (at(x, y - 1) - at(x, y + 1)) * 0.5 * strength;
      let nx = -dhdu;
      let ny = -dhdv;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const k = (y * w + x) * 4;
      D[k] = Math.round((nx * 0.5 + 0.5) * 255);
      D[k + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      D[k + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      D[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function makeShipTextures(anisotropy = 8) {
  const W = 256, H = 256;
  const [colC, colG] = makeCanvas(W, H);
  const [roughC, roughG] = makeCanvas(W, H);
  const [emisC, emisG] = makeCanvas(W, H);
  const height = new Float32Array(W * H).fill(0.75);

  colG.fillStyle = '#b8c0ca';
  colG.fillRect(0, 0, W, H);

  roughG.fillStyle = 'rgb(120,120,120)';
  roughG.fillRect(0, 0, W, H);

  const groove = (x0, y0, x1, y1) => {
    colG.fillStyle = 'rgba(30,38,50,0.45)';
    colG.fillRect(x0, y0, x1 - x0, y1 - y0);
    roughG.fillStyle = 'rgb(224,224,224)';
    roughG.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
        height[y * W + x] = 0.25;
      }
    }
  };
  groove(0, 82, W, 86);
  groove(0, 170, W, 174);
  groove(126, 0, 130, H);

  emisG.fillStyle = '#000000';
  emisG.fillRect(0, 0, W, H);
  emisG.fillStyle = '#38d9f0';
  emisG.fillRect(28, 36, 56, 8);
  emisG.fillRect(172, 36, 56, 8);
  colG.fillStyle = '#38d9f0';
  colG.fillRect(28, 36, 56, 8);
  colG.fillRect(172, 36, 56, 8);

  const normC = heightToNormalCanvas(height, W, H, 3.2);

  return {
    colorMap: configureTexture(new THREE.CanvasTexture(colC), { srgb: true, repeat: true, anisotropy }),
    normalMap: configureTexture(new THREE.CanvasTexture(normC), { srgb: false, repeat: true, anisotropy }),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughC), { srgb: false, repeat: true, anisotropy }),
    emissiveMap: configureTexture(new THREE.CanvasTexture(emisC), { srgb: true, repeat: true, anisotropy }),
  };
}

export function makeAsteroidTextures(anisotropy = 8) {
  const W = 256, H = 256;
  const height = new Float32Array(W * H).fill(0.65);
  const R = rng(9001);

  for (let i = 0; i < W * H; i++) {
    height[i] += (R() - 0.5) * 0.08;
  }

  for (let i = 0; i < 16; i++) {
    const cx = R() * W;
    const cy = R() * H;
    const r = 10 + R() * 24;
    const depth = 0.22 + R() * 0.16;
    const rMax = Math.ceil(r);
    for (let dy = -rMax; dy <= rMax; dy++) {
      const py = (Math.floor(cy) + dy + H) % H;
      for (let dx = -rMax; dx <= rMax; dx++) {
        const px = (Math.floor(cx) + dx + W) % W;
        const d = Math.hypot(dx, dy) / r;
        if (d < 1.0) {
          height[py * W + px] = Math.max(0.05, height[py * W + px] - depth * Math.cos(d * Math.PI * 0.5));
        }
      }
    }
  }

  const [colC, colG] = makeCanvas(W, H);
  const [roughC, roughG] = makeCanvas(W, H);
  const colImg = colG.createImageData(W, H);
  const roughImg = roughG.createImageData(W, H);
  const CD = colImg.data;
  const RD = roughImg.data;

  for (let i = 0; i < W * H; i++) {
    const h = height[i];

    const shade = Math.max(0.35, Math.min(0.85, 0.45 + h * 0.42));
    const k = i * 4;
    CD[k] = Math.round(shade * 225);
    CD[k + 1] = Math.round(shade * 218);
    CD[k + 2] = Math.round(shade * 212);
    CD[k + 3] = 255;

    const rough = Math.max(0.68, Math.min(0.98, 0.98 - h * 0.26));
    const rv = Math.round(rough * 255);
    RD[k] = RD[k + 1] = RD[k + 2] = rv;
    RD[k + 3] = 255;
  }
  colG.putImageData(colImg, 0, 0);
  roughG.putImageData(roughImg, 0, 0);

  const normC = heightToNormalCanvas(height, W, H, 3.6);

  return {
    colorMap: configureTexture(new THREE.CanvasTexture(colC), { srgb: true, repeat: true, anisotropy }),
    normalMap: configureTexture(new THREE.CanvasTexture(normC), { srgb: false, repeat: true, anisotropy }),
    roughnessMap: configureTexture(new THREE.CanvasTexture(roughC), { srgb: false, repeat: true, anisotropy }),
  };
}

export function makeSpaceSkyTexture(starDir, w = 1024, h = 512) {
  const [c, g] = makeCanvas(w, h);
  const img = g.createImageData(w, h);
  const D = img.data;
  const neb = makeNoise3(107);
  const sx = starDir.x, sy = starDir.y, sz = starDir.z;

  for (let j = 0; j < h; j++) {
    const lat = (0.5 - (j + 0.5) / h) * Math.PI;
    const y = Math.sin(lat);
    const cl = Math.cos(lat);
    for (let i = 0; i < w; i++) {
      const lon = ((i + 0.5) / w - 0.5) * 2 * Math.PI;
      const x = cl * Math.cos(lon);
      const z = cl * Math.sin(lon);

      const n = 0.6 * neb(x * 2.0 + 3, y * 2.0 + 1, z * 2.0 + 5)
              + 0.4 * neb(x * 4.0 + 3, y * 4.0 + 1, z * 4.0 + 5);
      const wash = Math.max(0, n - 0.52) * 0.35;
      let r = 0.015 + wash * 0.25;
      let gg = 0.020 + wash * 0.30;
      let b = 0.038 + wash * 0.65;

      const cs = x * sx + y * sy + z * sz;
      if (cs > 0) {
        const glow = Math.pow(cs, 40) * 0.55;
        r += glow * 1.05;
        gg += glow * 0.95;
        b += glow * 0.78;
        if (cs > 0.9993) { r = 1; gg = 0.98; b = 0.92; }
      }

      const k = (j * w + i) * 4;
      D[k] = Math.min(255, Math.round(r * 255));
      D[k + 1] = Math.min(255, Math.round(gg * 255));
      D[k + 2] = Math.min(255, Math.round(b * 255));
      D[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  const R = rng(40599);
  for (let s = 0; s < 1600; s++) {
    const lon = (R() - 0.5) * 2 * Math.PI;
    const lat = Math.asin(R() * 2 - 1);
    const px = (lon / (2 * Math.PI) + 0.5) * w;
    const py = (0.5 - lat / Math.PI) * h;
    const size = R() < 0.06 ? 0.85 : 0.45;
    g.globalAlpha = 0.4 + R() * 0.6;
    g.fillStyle = R() < 0.25 ? '#cfe0ff' : '#ffffff';
    g.beginPath();
    const cosLat = Math.max(0.25, Math.cos(lat));
    g.ellipse(px, py, size / cosLat, size, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function makeRadialGlowTexture() {
  const S = 64;
  const [c, g] = makeCanvas(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  gr.addColorStop(0.0, 'rgb(255,255,255)');
  gr.addColorStop(0.45, 'rgb(180,180,180)');
  gr.addColorStop(1.0, 'rgb(0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
