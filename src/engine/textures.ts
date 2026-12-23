import * as THREE from 'three';
import { LiveryPattern } from '../types/game';

export function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base dark asphalt
  ctx.fillStyle = '#262930';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 32 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Side curbs / shoulder white lines
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(18, 0, 8, 512);
  ctx.fillRect(486, 0, 8, 512);

  // Center double yellow or dashed lane divider
  ctx.fillStyle = '#f59e0b';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(252, y, 8, 36);
  }

  // Subtle outer lane dashes
  ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
  for (let y = 8; y < 512; y += 64) {
    ctx.fillRect(132, y, 5, 28);
    ctx.fillRect(375, y, 5, 28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createTerrainTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d4c2b';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const g = 60 + Math.floor(Math.random() * 36);
    const r = 34 + Math.floor(Math.random() * 24);
    const b = 28 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createBuildingWindowTexture(
  maxAniso: number,
  emissive = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = emissive ? '#05070c' : '#1e293b';
  ctx.fillRect(0, 0, 256, 512);

  const cols = 8;
  const rows = 16;
  const padX = 6;
  const padY = 8;
  const cellW = 256 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random() > 0.36;
      if (emissive) {
        if (lit) {
          const warm = Math.random() > 0.3;
          ctx.fillStyle = warm ? '#fde68a' : '#bae6fd';
        } else {
          ctx.fillStyle = '#070b14';
        }
      } else {
        ctx.fillStyle = lit ? '#475569' : '#334155';
      }
      ctx.fillRect(
        c * cellW + padX,
        r * cellH + padY,
        cellW - padX * 2,
        cellH - padY * 2,
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBusLiveryTexture(
  primaryColor: string,
  accentColor: string,
  livery: LiveryPattern,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 0, 512, 256);

  if (livery === 'stripe') {
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 148, 512, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 174, 512, 6);
  } else if (livery === 'two-tone') {
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 152, 512, 104);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 146, 512, 6);
  } else if (livery === 'chevron') {
    ctx.fillStyle = accentColor;
    for (let x = 260; x < 480; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.lineTo(x + 28, 256);
      ctx.lineTo(x + 88, 96);
      ctx.lineTo(x + 60, 96);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillRect(0, 178, 265, 16);
  }

  // Subtle panel seam lines
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  for (let x = 64; x < 512; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createLedSignTexture(
  text: string,
  color: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070a0f';
  ctx.fillRect(0, 0, 512, 96);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 92);

  ctx.fillStyle = color;
  ctx.font = 'bold 34px "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 26).toUpperCase(), 256, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createDashboardTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 0, 512, 192);

  // Speedometer dial (left)
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(130, 102, 68, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();

  // RPM dial (right)
  ctx.strokeStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(382, 102, 68, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();

  // Tick marks
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.78 + (i / 10) * Math.PI * 1.44;
    ctx.beginPath();
    ctx.moveTo(130 + Math.cos(a) * 54, 102 + Math.sin(a) * 54);
    ctx.lineTo(130 + Math.cos(a) * 65, 102 + Math.sin(a) * 65);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(382 + Math.cos(a) * 54, 102 + Math.sin(a) * 54);
    ctx.lineTo(382 + Math.cos(a) * 65, 102 + Math.sin(a) * 65);
    ctx.stroke();
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('KM/H', 130, 134);
  ctx.fillText('RPM', 382, 134);

  // Center transit computer screen
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(216, 46, 80, 104);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(216, 46, 80, 104);
  ctx.fillStyle = '#22c55e';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('AIR OK', 256, 72);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('TRANSIT', 256, 100);
  ctx.fillStyle = '#f59e0b';
  ctx.fillText('SYS ON', 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}
