'use strict';
/* ---------- تصدير PDF بنفس شكل الاستمارة (صفحات A4 مصوّرة) دون مكتبات خارجية ---------- */
class PdfMaker {
  static async dataUri(url) {
    const key = Object.keys(window.__assets || {}).find(k => url.endsWith(k));
    if (key) return window.__assets[key];
    const b = await (await fetch(url)).blob();
    return new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
  }
  static async inline(html) {
    const us = [...new Set([...html.matchAll(/url\(([^)"']+\.woff2)\)/g)].map(m => m[1]).concat([...html.matchAll(/src="([^"]+\.png)"/g)].map(m => m[1])))];
    for (const u of us) { try { html = html.split(u).join(await PdfMaker.dataUri(u)); } catch (e) {} }
    return html;
  }
  /* يرجع قائمة صور JPEG لصفحات A4 */
  static async render(html) {
    html = await PdfMaker.inline(html);
    const f = h('iframe', { style: 'position:fixed;left:-9999px;top:0;width:794px;height:1123px;border:0;visibility:hidden' });
    document.body.append(f);
    try {
      const d = f.contentDocument; d.open(); d.write(html); d.close();
      try { await d.fonts.ready; await Promise.all([...d.images].map(i => i.decode().catch(() => {}))); } catch (e) {}
      const css = [...d.querySelectorAll('style')].map(s => s.textContent).join('\n');
      const pages = [...d.querySelectorAll('.page')], isForm = pages.length > 0;
      const srcs = isForm ? pages : [d.body];
      const cs = d.defaultView.getComputedStyle(d.body), W = 794, PH = 1123, S = 2, out = [];
      for (const p of srcs) {
        const wrap = d.createElement('div');
        wrap.style.cssText = `width:${W}px;padding:${isForm ? '30px 42px' : '49px 45px'};box-sizing:border-box;background:#fff;color:${cs.color};font:${cs.font};direction:rtl`;
        const st = d.createElement('style'); st.textContent = css; wrap.append(st);
        if (isForm) wrap.append(p.cloneNode(true)); else [...d.body.childNodes].forEach(c => wrap.append(c.cloneNode(true)));
        d.body.append(wrap);
        const H = Math.max(PH, wrap.offsetHeight);
        const xml = new XMLSerializer().serializeToString(wrap);
        wrap.remove();
        const img = new Image();
        await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`); });
        for (let y = 0; y < H; y += PH) {
          const sh = Math.min(PH, H - y), cv = document.createElement('canvas');
          cv.width = W * S; cv.height = sh * S;
          const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.scale(S, S); c.drawImage(img, 0, -y);
          const b64 = cv.toDataURL('image/jpeg', 0.92).split(',')[1], bin = atob(b64), u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          out.push({ jpg: u, w: cv.width, h: cv.height });
        }
      }
      return out;
    } finally { f.remove(); }
  }
  static build(pages) {
    const enc = new TextEncoder(), chunks = [], offs = []; let len = 0;
    const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; };
    const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`); };
    push('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${5 + 3 * i} 0 R`).join(' ')}] >>`);
    pages.forEach((p, i) => {
      const iw = 595.28, ih = iw * p.h / p.w, im = 3 + 3 * i;
      offs[im] = len;
      push(`${im} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.length} >>\nstream\n`);
      push(p.jpg); push('\nendstream\nendobj\n');
      const cs = `q ${iw} 0 0 ${ih.toFixed(2)} 0 ${(841.89 - ih).toFixed(2)} cm /Im0 Do Q`;
      obj(im + 1, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
      obj(im + 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${im + 1} 0 R >>`);
    });
    const total = 2 + 3 * pages.length, xr = len;
    let x = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
    for (let n = 1; n <= total; n++) x += String(offs[n]).padStart(10, '0') + ' 00000 n \n';
    push(x + `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
    return new Blob(chunks, { type: 'application/pdf' });
  }
  static async make(html) { return PdfMaker.build(await PdfMaker.render(html)); }
}
