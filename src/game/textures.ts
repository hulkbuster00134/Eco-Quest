import * as THREE from 'three';

function applyTextureSettings(
  canvas: HTMLCanvasElement,
  renderer: THREE.WebGLRenderer,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}

export function createSandTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e6cf9e';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const wave = Math.sin((y / size) * Math.PI * 16) * 0.5 + 0.5;
    ctx.fillStyle = `rgba(196, 165, 114, ${0.06 + wave * 0.08})`;
    ctx.fillRect(0, y, size, 1);
  }
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = rand();
    ctx.fillStyle =
      v > 0.65
        ? `rgba(255, 248, 224, ${0.22 * rand()})`
        : v > 0.28
          ? `rgba(182, 148, 96, ${0.22 * rand()})`
          : `rgba(130, 102, 68, ${0.14 * rand()})`;
    ctx.fillRect(x, y, 2, 2);
  }
  return applyTextureSettings(canvas, renderer, 24, 24, true);
}

export function createWoodTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#926743';
  ctx.fillRect(0, 0, size, size);
  const planks = 6;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const shade = (p % 3) * 8 - 8;
    ctx.fillStyle = `rgb(${144 + shade}, ${103 + shade}, ${68 + shade})`;
    ctx.fillRect(0, p * plankH, size, plankH - 2);
    for (let g = 0; g < 18; g++) {
      const gy = p * plankH + (g / 18) * (plankH - 3);
      ctx.strokeStyle = `rgba(68, 44, 24, ${0.14 + (g % 2) * 0.08})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        size * 0.33,
        gy + Math.sin(g + p) * 2.5,
        size * 0.66,
        gy - Math.cos(g * 1.4) * 2.5,
        size,
        gy,
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#3f2a18';
    ctx.fillRect(0, (p + 1) * plankH - 2, size, 2);
  }
  return applyTextureSettings(canvas, renderer, 2, 2, true);
}

export function createPalmBarkTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8b6e4e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y += 12) {
    ctx.fillStyle = y % 24 === 0 ? '#74593e' : '#9c7d5b';
    ctx.fillRect(0, y, canvas.width, 6);
    ctx.fillStyle = 'rgba(42, 30, 18, 0.35)';
    ctx.fillRect(0, y + 6, canvas.width, 2);
  }
  return applyTextureSettings(canvas, renderer, 1, 2, true);
}

export function createRecyclerSignTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.strokeStyle = '#6ee7b7';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(92, 96, 42, 0.3, Math.PI * 1.9);
  ctx.stroke();
  ctx.fillStyle = '#6ee7b7';
  ctx.beginPath();
  ctx.moveTo(132, 82);
  ctx.lineTo(148, 106);
  ctx.lineTo(118, 104);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ecfdf5';
  ctx.font = 'bold 50px Outfit, sans-serif';
  ctx.fillText('ECO DROP', 168, 92);
  ctx.fillStyle = '#6ee7b7';
  ctx.font = '600 28px Plus Jakarta Sans, sans-serif';
  ctx.fillText('PRESS [E] TO RECYCLE', 168, 138);
  const tex = applyTextureSettings(canvas, renderer, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createHelipadTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(256, 256, 198, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(164, 134, 40, 244);
  ctx.fillRect(308, 134, 40, 244);
  ctx.fillRect(164, 236, 184, 40);

  const tex = applyTextureSettings(canvas, renderer, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createWhaleSkinTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#4f6d8a');
  grad.addColorStop(0.55, '#6688a8');
  grad.addColorStop(0.75, '#9ab2c8');
  grad.addColorStop(1, '#cddbe8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle mottled pale-blue blue whale markings
  let s = 88;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const x = rng() * w;
    const y = rng() * (h * 0.65);
    const rx = 4 + rng() * 14;
    const ry = 2 + rng() * 6;
    ctx.fillStyle = `rgba(186, 214, 235, ${0.12 + rng() * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Iconic ventral baleen throat pleats (longitudinal grooves along belly)
  ctx.strokeStyle = 'rgba(42, 62, 84, 0.48)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const y = h * 0.72 + (i / 16) * (h * 0.27);
    ctx.beginPath();
    ctx.moveTo(w * 0.05, y);
    ctx.lineTo(w * 0.56, y);
    ctx.stroke();
  }

  return applyTextureSettings(canvas, renderer, 1, 1, true);
}

export function createGaugeTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0b1924';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  const drawArc = (start: number, end: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(128, 128, 84, start, end);
    ctx.stroke();
  };
  drawArc(Math.PI * 0.75, Math.PI * 1.45, '#10b981');
  drawArc(Math.PI * 1.45, Math.PI * 1.85, '#f59e0b');
  drawArc(Math.PI * 1.85, Math.PI * 2.25, '#ef4444');
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = i % 2 === 0 ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 62, 128 + Math.sin(a) * 62);
    ctx.lineTo(128 + Math.cos(a) * 76, 128 + Math.sin(a) * 76);
    ctx.stroke();
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 26px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SUCTION', 128, 198);
  const tex = applyTextureSettings(canvas, renderer, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(180, 245, 255, 0.72)');
  grad.addColorStop(0.7, 'rgba(56, 189, 248, 0.2)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 32, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 32, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 32, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createLeafClusterTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  let s = 307;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // Overlapping tropical broadleaf blades radiating from center-bottom
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const dist = 16 + rng() * 56;
    const cx = size * 0.5 + Math.cos(a) * dist;
    const cy = size * 0.5 + Math.sin(a) * dist;
    const len = 34 + rng() * 28;
    const wid = 13 + rng() * 11;
    const g = Math.round(92 + rng() * 58);
    const r = Math.round(28 + rng() * 32);
    const b = Math.round(28 + rng() * 24);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.beginPath();
    ctx.moveTo(-len * 0.35, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.65, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.35, 0);
    ctx.fill();
    ctx.strokeStyle = `rgba(180, 230, 120, 0.28)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-len * 0.3, 0);
    ctx.lineTo(len * 0.55, 0);
    ctx.stroke();
    ctx.restore();
  }

  const tex = applyTextureSettings(canvas, renderer, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createPalmFrondTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Central stem
  ctx.strokeStyle = '#4d7c2f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.lineTo(w * 0.5, 6);
  ctx.stroke();

  // Paired tapered leaflets along the frond spine
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const y = h - 10 - t * (h - 22);
    const span = Math.sin(t * Math.PI * 0.92 + 0.14) * (w * 0.48);
    const g = Math.round(108 + (1 - t) * 32 + (i % 2) * 10);
    ctx.fillStyle = `rgb(44, ${g}, 34)`;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5, y + 3);
      ctx.quadraticCurveTo(w * 0.5 + dir * span * 0.55, y - 4, w * 0.5 + dir * span, y - 14);
      ctx.quadraticCurveTo(w * 0.5 + dir * span * 0.45, y + 2, w * 0.5, y - 3);
      ctx.fill();
    }
  }

  const tex = applyTextureSettings(canvas, renderer, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createWaterFlowTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0ea5c6';
  ctx.fillRect(0, 0, size, size);

  let s = 519;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 120; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const h = 24 + rng() * 68;
    const w = 2 + rng() * 7;
    const alpha = 0.08 + rng() * 0.24;
    ctx.fillStyle = rng() > 0.35 ? `rgba(224, 248, 255, ${alpha})` : `rgba(8, 120, 152, ${alpha})`;
    ctx.fillRect(x, y, w, h);
    if (y + h > size) ctx.fillRect(x, y - size, w, h);
  }
  return applyTextureSettings(canvas, renderer, 2, 6, true);
}

export function createCliffRockTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#57534e';
  ctx.fillRect(0, 0, size, size);

  let s = 777;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let y = 0; y < size; y += 6) {
    const shade = Math.round(70 + rng() * 38);
    ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 8})`;
    ctx.fillRect(0, y, size, 6);
  }
  for (let i = 0; i < 1200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = rng();
    ctx.fillStyle = v > 0.5 ? `rgba(140, 134, 126, ${0.18 * rng()})` : `rgba(34, 31, 28, ${0.22 * rng()})`;
    ctx.fillRect(x, y, 2 + rng() * 6, 2 + rng() * 3);
  }
  return applyTextureSettings(canvas, renderer, 2, 2, true);
}

export function createStoneRuinTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#78716c';
  ctx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 3;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 108 + ((r * 7 + c * 13) % 24);
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 10})`;
      ctx.fillRect(c * colW + offset + 3, r * rowH + 3, colW - 6, rowH - 6);
    }
  }
  // Subtle moss patches
  let s = 211;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = `rgba(68, 108, 52, ${0.16 + rng() * 0.22})`;
    ctx.beginPath();
    ctx.ellipse(rng() * size, rng() * size, 8 + rng() * 18, 4 + rng() * 10, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return applyTextureSettings(canvas, renderer, 2, 2, true);
}

export function createThatchTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#a38246';
  ctx.fillRect(0, 0, size, size);

  let s = 91;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 1600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const l = 14 + rng() * 24;
    ctx.strokeStyle = rng() > 0.45 ? `rgba(186, 152, 86, 0.55)` : `rgba(92, 68, 32, 0.45)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 4, y + l);
    ctx.stroke();
  }
  return applyTextureSettings(canvas, renderer, 3, 2, true);
}

export function createFabricTarpTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2d5a46';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < size; i += 4) {
    ctx.fillStyle = i % 8 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(i, 0, 2, size);
    ctx.fillRect(0, i, size, 2);
  }
  return applyTextureSettings(canvas, renderer, 2, 2, true);
}

export function createMonsterScaleTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b2824';
  ctx.fillRect(0, 0, size, size);

  const scaleR = 14;
  for (let row = 0; row < size / 12 + 2; row++) {
    const y = row * 12;
    const ox = (row % 2) * 12;
    for (let col = -1; col < size / 24 + 2; col++) {
      const x = col * 24 + ox;
      const g = 46 + ((row * 5 + col * 3) % 24);
      ctx.fillStyle = `rgb(${24 + (col % 3) * 4}, ${g}, ${38})`;
      ctx.beginPath();
      ctx.arc(x, y, scaleR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 16, 14, 0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  return applyTextureSettings(canvas, renderer, 3, 3, true);
}

export function createBanditClothTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7f2d28';
  ctx.fillRect(0, 0, size, size);
  let s = 404;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(42, 22, 18, 0.25)' : 'rgba(138, 62, 48, 0.22)';
    ctx.beginPath();
    ctx.ellipse(rng() * size, rng() * size, 10 + rng() * 14, 6 + rng() * 10, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return applyTextureSettings(canvas, renderer, 1, 1, true);
}

