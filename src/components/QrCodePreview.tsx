import { useEffect, useState } from 'react';
import JSZip from 'jszip';
import QRCode from 'qrcode';
import type { AdminProjectItem } from '../types/exhibition.ts';

interface QrCodePreviewProps {
  value: string;
  label: string;
  size?: number;
  className?: string;
}

type BoothQrPosterMeta = Pick<AdminProjectItem, 'projectCode' | 'title' | 'picName' | 'category'>;

export async function generateQrDataUrl(value: string, width = 420): Promise<string> {
  return QRCode.toDataURL(value, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0B0B0D',
      light: '#FFFFFF',
    },
  });
}

async function renderBoothQrPosterCanvas(
  project: BoothQrPosterMeta,
  qrUrl: string
): Promise<HTMLCanvasElement | null> {
  const qrDataUrl = await generateQrDataUrl(qrUrl, 520);
  const qrImg = new Image();
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => reject(new Error('Failed to render QR image'));
    qrImg.src = qrDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 980;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Clean crisp white card background for physical printing
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer hairline border
  ctx.strokeStyle = '#18181B';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  // Top accent bar
  ctx.fillStyle = '#FF3B1D';
  ctx.fillRect(48, 52, 96, 8);

  // Event & booth code header
  ctx.fillStyle = '#52525B';
  ctx.font = '700 22px monospace';
  ctx.fillText(`SANYO EXHIBITION · ${project.projectCode}`, 48, 96);

  // Game title (wrap cleanly up to 2 lines)
  ctx.fillStyle = '#0B0B0D';
  ctx.font = '800 40px sans-serif';
  const words = project.title.split(/\s+/);
  let line1 = '';
  let line2 = '';
  for (const w of words) {
    const test = line1 ? `${line1} ${w}` : w;
    if (ctx.measureText(test).width <= 660 && !line2) {
      line1 = test;
    } else {
      line2 = line2 ? `${line2} ${w}` : w;
    }
  }
  ctx.fillText(line1, 48, 152);
  if (line2) {
    ctx.fillText(line2.length > 28 ? `${line2.slice(0, 27)}…` : line2, 48, 198);
  }

  // PIC / Category
  ctx.fillStyle = '#3F3F46';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(`PIC: ${project.picName}  ·  ${project.category}`, 48, line2 ? 242 : 202);

  // Centered high-contrast QR Code
  const qrSize = 520;
  const qrX = (canvas.width - qrSize) / 2;
  const qrY = 278;
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Bottom callout
  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 830);
  ctx.lineTo(canvas.width - 48, 830);
  ctx.stroke();

  ctx.fillStyle = '#0B0B0D';
  ctx.font = '700 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN QR CODE TO RATE THIS BOOTH', canvas.width / 2, 878);

  ctx.fillStyle = '#52525B';
  ctx.font = '500 18px sans-serif';
  ctx.fillText('For phones without NFC — point your camera to open & unlock rating', canvas.width / 2, 916);

  return canvas;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG blob'));
    }, 'image/png');
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadBoothQrPosterPng(
  project: BoothQrPosterMeta,
  qrUrl: string
): Promise<void> {
  const canvas = await renderBoothQrPosterCanvas(project, qrUrl);
  if (!canvas) return;
  const blob = await canvasToPngBlob(canvas);
  triggerBlobDownload(blob, `Sanyo-QR-${project.projectCode}.png`);
}

export async function downloadSelectedBoothQrZip(
  items: { project: BoothQrPosterMeta; qrUrl: string }[]
): Promise<void> {
  if (items.length === 0) return;
  if (items.length === 1) {
    await downloadBoothQrPosterPng(items[0].project, items[0].qrUrl);
    return;
  }

  const zip = new JSZip();
  for (const item of items) {
    const canvas = await renderBoothQrPosterCanvas(item.project, item.qrUrl);
    if (!canvas) continue;
    const blob = await canvasToPngBlob(canvas);
    zip.file(`Sanyo-QR-${item.project.projectCode}.png`, blob);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(zipBlob, `Sanyo-Exhibition-QR-${items.length}-Booths.zip`);
}

export function QrCodePreview({ value, label, size = 84, className = '' }: QrCodePreviewProps) {
  const [src, setSrc] = useState<string>('');

  useEffect(() => {
    let active = true;
    void generateQrDataUrl(value, Math.max(200, size * 3)).then((dataUrl) => {
      if (active) setSrc(dataUrl);
    });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-sm bg-white/10 animate-pulse shrink-0 ${className}`}
        aria-label={label}
      />
    );
  }

  return (
    <img
      src={src}
      alt={label}
      width={size}
      height={size}
      className={`rounded-sm bg-white p-1 shrink-0 object-contain ${className}`}
    />
  );
}
