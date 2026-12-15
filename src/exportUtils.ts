import {AZHAR_GRADES, type StudentCertificate} from './types';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function imageToDataUrl(src: string): Promise<string> {
  try {
    const res = await fetch(src);
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1000);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatArabicDateNow(): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date());
  } catch {
    return new Date().toLocaleDateString();
  }
}

// ==================== Teacher Credential Card Export ====================

export async function exportCredentialCardPng(input: {
  teacherName: string;
  password: string;
  platformUrl: string;
}): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const [logoImg, portraitImg] = await Promise.all([
    loadImage('/assets/almohr-logo.png'),
    loadImage('/assets/aistudio/______f0b1ca5f.jpg'),
  ]);

  const width = 1600;
  const height = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Ivory paper background
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative corner glow
  const grad = ctx.createRadialGradient(
    width / 2,
    height / 2,
    120,
    width / 2,
    height / 2,
    900,
  );
  grad.addColorStop(0, 'rgba(200, 162, 78, 0.04)');
  grad.addColorStop(1, 'rgba(11, 38, 29, 0.06)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Outer Emerald Frame & Inner Gold Frame
  ctx.strokeStyle = '#0B261D';
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, 32, 32, width - 64, height - 64, 28);
  ctx.stroke();

  ctx.strokeStyle = '#C8A24E';
  ctx.lineWidth = 3.5;
  drawRoundedRect(ctx, 50, 50, width - 100, height - 100, 20);
  ctx.stroke();

  // Top Header Band
  ctx.save();
  drawRoundedRect(ctx, 74, 74, width - 148, 220, 18);
  ctx.fillStyle = '#09241B';
  ctx.fill();
  ctx.strokeStyle = '#C8A24E';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  // Logo Plaque on left of header
  if (logoImg) {
    const plaqueW = 300;
    const plaqueH = 148;
    const plaqueX = 110;
    const plaqueY = 110;
    drawRoundedRect(ctx, plaqueX, plaqueY, plaqueW, plaqueH, 16);
    ctx.fillStyle = '#FAF7F0';
    ctx.fill();
    ctx.strokeStyle = '#C8A24E';
    ctx.lineWidth = 2;
    ctx.stroke();

    const ratio = Math.min(
      (plaqueW - 36) / logoImg.width,
      (plaqueH - 24) / logoImg.height,
    );
    const dw = logoImg.width * ratio;
    const dh = logoImg.height * ratio;
    ctx.drawImage(
      logoImg,
      plaqueX + (plaqueW - dw) / 2,
      plaqueY + (plaqueH - dh) / 2,
      dw,
      dh,
    );
  }

  // Circular Teacher Portrait on right of header
  const portraitCx = width - 190;
  const portraitCy = 184;
  const portraitR = 72;
  if (portraitImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(portraitCx, portraitCy, portraitR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(
      portraitImg,
      portraitCx - portraitR,
      portraitCy - portraitR,
      portraitR * 2,
      portraitR * 2,
    );
    ctx.restore();

    ctx.beginPath();
    ctx.arc(portraitCx, portraitCy, portraitR + 3, 0, Math.PI * 2);
    ctx.strokeStyle = '#E4CA88';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Header Arabic Titles (RTL)
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  const headerTextRight = portraitImg ? width - 295 : width - 115;

  ctx.fillStyle = '#E4CA88';
  ctx.font = 'bold 26px "Cairo", sans-serif';
  ctx.fillText(
    'بطاقة بيانات دخول لوحة التحكم — نسخة رسمية للحفظ',
    headerTextRight,
    138,
  );

  ctx.fillStyle = '#FAF7F0';
  ctx.font = 'bold 54px "Amiri", Georgia, serif';
  ctx.fillText('منصة المهر التعليمية', headerTextRight, 204);

  ctx.fillStyle = '#CFC7B7';
  ctx.font = '600 24px "Cairo", sans-serif';
  ctx.fillText(
    'مخصّصة لطلاب الأزهر الشريف · المرحلتان الإعدادية والثانوية',
    headerTextRight,
    254,
  );

  // Greeting Banner
  ctx.fillStyle = '#0B261D';
  ctx.font = 'bold 34px "Amiri", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `بيانات الدخول الخاصة بالأستاذ ${input.teacherName}`,
    width / 2,
    364,
  );

  // Divider line
  ctx.beginPath();
  ctx.moveTo(220, 392);
  ctx.lineTo(width - 220, 392);
  ctx.strokeStyle = '#C8A24E';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Box 1: Teacher Name
  const boxX = 140;
  const boxW = width - 280;
  drawRoundedRect(ctx, boxX, 430, boxW, 170, 20);
  ctx.fillStyle = '#FAF4E4';
  ctx.fill();
  ctx.strokeStyle = '#C8A24E';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#4A5D54';
  ctx.font = 'bold 26px "Cairo", sans-serif';
  ctx.fillText('اسم الدخول (الأستاذ):', boxX + boxW - 44, 486);

  ctx.fillStyle = '#061812';
  ctx.font = 'bold 56px "Amiri", Georgia, serif';
  ctx.fillText(input.teacherName, boxX + boxW - 44, 558);

  // Box 2: Password
  drawRoundedRect(ctx, boxX, 630, boxW, 170, 20);
  ctx.fillStyle = '#FAF4E4';
  ctx.fill();
  ctx.strokeStyle = '#C8A24E';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#4A5D54';
  ctx.font = 'bold 26px "Cairo", sans-serif';
  ctx.fillText('كلمة المرور:', boxX + boxW - 44, 686);

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#061812';
  ctx.font = 'bold 48px monospace';
  ctx.fillText(input.password || '—', boxX + 44, 756);

  // Box 3: Platform Link & Date
  drawRoundedRect(ctx, boxX, 830, boxW, 110, 16);
  ctx.fillStyle = '#F3EFE4';
  ctx.fill();
  ctx.strokeStyle = 'rgba(11, 38, 29, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4A5D54';
  ctx.font = 'bold 22px "Cairo", sans-serif';
  ctx.fillText('رابط المنصة:', boxX + boxW - 36, 874);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#555555';
  ctx.font = '600 21px "Cairo", sans-serif';
  ctx.fillText(`تاريخ الإصدار: ${formatArabicDateNow()}`, boxX + 36, 874);

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0B261D';
  ctx.font = 'bold 23px monospace';
  ctx.fillText(input.platformUrl || 'منصة المهر', boxX + 36, 916);

  // Footer note
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0B261D';
  ctx.font = 'bold 23px "Cairo", sans-serif';
  ctx.fillText(
    'بطاقة سرية خاصة بالأستاذ محمد المهر — يُرجى الاحتفاظ بها في مكان آمن للرجوع إليها عند الحاجة',
    width / 2,
    1018,
  );

  await new Promise<void>((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        triggerBlobDownload(blob, 'بيانات-دخول-الأستاذ-محمد-المهر.png');
      }
      resolve();
    }, 'image/png');
  });
}

export async function exportCredentialCardHtml(input: {
  teacherName: string;
  password: string;
  platformUrl: string;
}): Promise<void> {
  const [logoData, portraitData] = await Promise.all([
    imageToDataUrl('/assets/almohr-logo.png'),
    imageToDataUrl('/assets/aistudio/______f0b1ca5f.jpg'),
  ]);

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>بيانات دخول الأستاذ ${escapeHtml(input.teacherName)} - منصة المهر</title>
  <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@700&family=Cairo:wght@500;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 28px; background: #f4efe6; font-family: 'Cairo', sans-serif; color: #061812; }
    .toolbar { max-width: 760px; margin: 0 auto 18px; display: flex; justify-content: flex-end; gap: 10px; }
    .print-btn { background: #0B261D; color: #E4CA88; border: 2px solid #C8A24E; border-radius: 10px; padding: 10px 22px; font-family: 'Cairo', sans-serif; font-weight: 700; font-size: 14px; cursor: pointer; }
    .card { max-width: 760px; margin: 0 auto; background: #FFFDF7; border: 6px solid #0B261D; border-radius: 22px; padding: 10px; box-shadow: 0 14px 40px rgba(0,0,0,0.12); }
    .inner { border: 2px solid #C8A24E; border-radius: 14px; padding: 28px; }
    .header { background: #09241B; border: 2px solid #C8A24E; border-radius: 14px; padding: 20px 24px; display: flex; align-items: center; justify-content: space-between; gap: 18px; color: #FAF7F0; }
    .header-info { flex: 1; }
    .header-kicker { color: #E4CA88; font-size: 12px; font-weight: 700; margin: 0; }
    .header-title { font-family: 'Amiri', serif; font-size: 32px; margin: 4px 0; color: #FFFFFF; }
    .header-sub { font-size: 13px; color: #CFC7B7; margin: 0; }
    .logo-box { background: #FAF7F0; border: 1.5px solid #C8A24E; border-radius: 12px; padding: 8px 14px; }
    .logo-box img { height: 56px; display: block; }
    .portrait { width: 76px; height: 76px; border-radius: 50%; border: 3px solid #E4CA88; object-fit: cover; object-position: top; }
    .field { margin-top: 20px; background: #FAF4E4; border: 1.5px solid #C8A24E; border-radius: 14px; padding: 18px 22px; }
    .field-label { font-size: 13px; font-weight: 700; color: #4A5D54; margin: 0 0 6px; }
    .field-value-ar { font-family: 'Amiri', serif; font-size: 30px; font-weight: 700; margin: 0; color: #061812; }
    .field-value-pass { font-family: monospace; font-size: 28px; font-weight: 700; margin: 0; color: #061812; direction: ltr; text-align: left; }
    .meta { margin-top: 18px; background: #F3EFE4; border-radius: 12px; padding: 14px 18px; font-size: 13px; color: #3A4A43; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
    .footer { margin-top: 22px; padding-top: 16px; border-top: 1px solid #D8CEB8; text-align: center; font-size: 13px; font-weight: 700; color: #0B261D; }
    @media print { body { background: #fff; padding: 0; } .toolbar { display: none; } .card { box-shadow: none; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="print-btn" onclick="window.print()">طباعة الورقة الآن</button>
  </div>
  <div class="card">
    <div class="inner">
      <div class="header">
        ${portraitData ? `<img class="portrait" src="${portraitData}" alt="الأستاذ محمد المهر" />` : ''}
        <div class="header-info">
          <p class="header-kicker">بطاقة بيانات دخول لوحة التحكم — نسخة رسمية للحفظ</p>
          <h1 class="header-title">منصة المهر التعليمية</h1>
          <p class="header-sub">مخصّصة لطلاب الأزهر الشريف · المرحلتان الإعدادية والثانوية</p>
        </div>
        ${logoData ? `<div class="logo-box"><img src="${logoData}" alt="شعار منصة المهر" /></div>` : ''}
      </div>
      <div class="field">
        <p class="field-label">اسم الدخول (الأستاذ):</p>
        <p class="field-value-ar">${escapeHtml(input.teacherName)}</p>
      </div>
      <div class="field">
        <p class="field-label">كلمة المرور:</p>
        <p class="field-value-pass">${escapeHtml(input.password)}</p>
      </div>
      <div class="meta">
        <span><strong>تاريخ الإصدار:</strong> ${escapeHtml(formatArabicDateNow())}</span>
        <span dir="ltr"><strong>URL:</strong> ${escapeHtml(input.platformUrl)}</span>
      </div>
      <p class="footer">بطاقة سرية خاصة بالأستاذ محمد المهر — يُرجى حفظها في مكان آمن للرجوع إليها عند نسيان كلمة المرور</p>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
  triggerBlobDownload(blob, 'ورقة-بيانات-دخول-الاستاذ.html');
}

// ==================== Student Certificate Export ====================

export async function exportCertificatePng(
  certificate: StudentCertificate,
): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const logoImg = await loadImage('/assets/almohr-logo.png');
  const gradeTitle =
    AZHAR_GRADES.find((g) => g.id === certificate.gradeId)?.title || '';

  const width = 1600;
  const height = 1130;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(0, 0, width, height);

  // Double Azhari Frame
  ctx.strokeStyle = '#0B261D';
  ctx.lineWidth = 12;
  drawRoundedRect(ctx, 30, 30, width - 60, height - 60, 26);
  ctx.stroke();

  ctx.strokeStyle = '#C8A24E';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 50, 50, width - 100, height - 100, 18);
  ctx.stroke();

  // Logo at top center
  if (logoImg) {
    const ratio = Math.min(280 / logoImg.width, 120 / logoImg.height);
    const dw = logoImg.width * ratio;
    const dh = logoImg.height * ratio;
    ctx.drawImage(logoImg, (width - dw) / 2, 85, dw, dh);
  }

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';

  ctx.fillStyle = '#0B261D';
  ctx.font = 'bold 26px "Cairo", sans-serif';
  ctx.fillText('منصة المهر التعليمية · لطلاب الأزهر الشريف', width / 2, 245);

  ctx.fillStyle = '#061812';
  ctx.font = 'bold 68px "Amiri", Georgia, serif';
  ctx.fillText('شهادة تقدير وتفوّق', width / 2, 330);

  ctx.beginPath();
  ctx.moveTo(300, 365);
  ctx.lineTo(width - 300, 365);
  ctx.strokeStyle = '#C8A24E';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#2C3E35';
  ctx.font = '600 30px "Cairo", sans-serif';
  ctx.fillText(
    'تتشرف منصة المهر التعليمية بإشراف الأستاذ محمد المهر بمنح هذه الشهادة للطالب:',
    width / 2,
    435,
  );

  // Student Name Plaque
  drawRoundedRect(ctx, 280, 475, width - 560, 130, 18);
  ctx.fillStyle = '#FAF4E4';
  ctx.fill();
  ctx.strokeStyle = '#C8A24E';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#061812';
  ctx.font = 'bold 58px "Amiri", Georgia, serif';
  ctx.fillText(certificate.studentName, width / 2, 560);

  ctx.fillStyle = '#1E2F27';
  ctx.font = '600 28px "Cairo", sans-serif';
  ctx.fillText(
    'وذلك لتفوّقه واجتيازه بنجاح سؤال التقييم الخاص بدرس:',
    width / 2,
    668,
  );

  ctx.fillStyle = '#0B261D';
  ctx.font = 'bold 42px "Amiri", Georgia, serif';
  ctx.fillText(`«${certificate.videoTitle}»`, width / 2, 735);

  ctx.fillStyle = '#495B52';
  ctx.font = '600 25px "Cairo", sans-serif';
  ctx.fillText(`${gradeTitle} · فرع ${certificate.branch}`, width / 2, 790);

  ctx.fillStyle = '#8B6B1E';
  ctx.font = 'bold 34px "Amiri", Georgia, serif';
  ctx.fillText(
    'سائلين المولى عز وجل له دوام التوفيق والسداد في طلب العلم بالأزهر الشريف',
    width / 2,
    865,
  );

  // Bottom signature row
  ctx.beginPath();
  ctx.moveTo(140, 920);
  ctx.lineTo(width - 140, 920);
  ctx.strokeStyle = 'rgba(200, 162, 78, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const issuedDate = (() => {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(certificate.issuedAt));
    } catch {
      return formatArabicDateNow();
    }
  })();

  ctx.fillStyle = '#061812';
  ctx.font = 'bold 24px "Cairo", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`رقم الشهادة: ${certificate.certificateCode}`, width - 160, 980);

  ctx.textAlign = 'center';
  ctx.fillText(`تاريخ المنح: ${issuedDate}`, width / 2, 980);

  ctx.textAlign = 'left';
  ctx.fillText('المشرف على المنصة:', 160, 975);
  ctx.fillStyle = '#0B261D';
  ctx.font = 'bold 34px "Amiri", Georgia, serif';
  ctx.fillText('أ. محمد المهر', 160, 1022);

  await new Promise<void>((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        triggerBlobDownload(
          blob,
          `شهادة-تقدير-${certificate.certificateCode}.png`,
        );
      }
      resolve();
    }, 'image/png');
  });
}

export async function exportCertificateHtml(
  certificate: StudentCertificate,
): Promise<void> {
  const logoData = await imageToDataUrl('/assets/almohr-logo.png');
  const gradeTitle =
    AZHAR_GRADES.find((g) => g.id === certificate.gradeId)?.title || '';

  const issuedDate = (() => {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(certificate.issuedAt));
    } catch {
      return formatArabicDateNow();
    }
  })();

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>شهادة تقدير - ${escapeHtml(certificate.studentName)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@700&family=Cairo:wght@500;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; background: #f4efe6; font-family: 'Cairo', sans-serif; color: #061812; }
    .toolbar { max-width: 980px; margin: 0 auto 16px; display: flex; justify-content: flex-end; }
    .print-btn { background: #0B261D; color: #E4CA88; border: 2px solid #C8A24E; border-radius: 10px; padding: 10px 22px; font-family: 'Cairo', sans-serif; font-weight: 700; font-size: 14px; cursor: pointer; }
    .sheet { max-width: 980px; margin: 0 auto; background: #FFFDF8; border: 7px solid #0B261D; border-radius: 20px; padding: 10px; box-shadow: 0 14px 40px rgba(0,0,0,0.12); }
    .inner { border: 2px solid #C8A24E; border-radius: 14px; padding: 34px 40px; text-align: center; }
    .logo { height: 74px; margin: 0 auto 10px; display: block; }
    .subtitle { font-size: 14px; font-weight: 700; color: #0B261D; margin: 0; }
    h1 { font-family: 'Amiri', serif; font-size: 46px; margin: 8px 0 10px; color: #061812; }
    .divider { width: 220px; height: 2px; background: #C8A24E; margin: 0 auto 22px; }
    .lead { font-size: 17px; color: #2C3E35; margin: 0; }
    .name-box { display: inline-block; min-width: 340px; margin: 18px 0; padding: 14px 42px; background: #FAF4E4; border: 2px solid #C8A24E; border-radius: 16px; font-family: 'Amiri', serif; font-size: 38px; font-weight: 700; color: #061812; }
    .lesson { font-family: 'Amiri', serif; font-size: 28px; color: #0B261D; margin: 10px 0 4px; }
    .branch { font-size: 15px; color: #495B52; margin: 0; }
    .dua { font-family: 'Amiri', serif; font-size: 22px; color: #8B6B1E; margin: 22px 0 0; }
    .footer { margin-top: 28px; padding-top: 18px; border-top: 1px solid #C8A24E; display: flex; justify-content: space-between; align-items: flex-end; font-size: 13px; text-align: right; }
    .teacher-name { font-family: 'Amiri', serif; font-size: 24px; font-weight: 700; color: #0B261D; margin: 4px 0 0; }
    @media print { body { background: #fff; padding: 0; } .toolbar { display: none; } .sheet { box-shadow: none; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="print-btn" onclick="window.print()">طباعة الشهادة الآن</button>
  </div>
  <div class="sheet">
    <div class="inner">
      ${logoData ? `<img class="logo" src="${logoData}" alt="شعار منصة المهر" />` : ''}
      <p class="subtitle">منصة المهر التعليمية · لطلاب الأزهر الشريف</p>
      <h1>شهادة تقدير وتفوّق</h1>
      <div class="divider"></div>
      <p class="lead">تتشرف منصة المهر التعليمية بإشراف الأستاذ محمد المهر بمنح هذه الشهادة للطالب:</p>
      <div class="name-box">${escapeHtml(certificate.studentName)}</div>
      <p class="lead">وذلك لتفوّقه واجتيازه بنجاح سؤال التقييم الخاص بدرس:</p>
      <p class="lesson">«${escapeHtml(certificate.videoTitle)}»</p>
      <p class="branch">${escapeHtml(gradeTitle)} · فرع ${escapeHtml(certificate.branch)}</p>
      <p class="dua">سائلين المولى عز وجل له دوام التوفيق والسداد في طلب العلم بالأزهر الشريف</p>
      <div class="footer">
        <div>
          <div>رقم الشهادة: <strong dir="ltr">${escapeHtml(certificate.certificateCode)}</strong></div>
          <div>تاريخ المنح: <strong>${escapeHtml(issuedDate)}</strong></div>
        </div>
        <div>
          <div>المشرف على المنصة</div>
          <p class="teacher-name">أ. محمد المهر</p>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
  triggerBlobDownload(blob, `شهادة-تقدير-${certificate.certificateCode}.html`);
}
