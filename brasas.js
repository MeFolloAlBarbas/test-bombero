// Brasas (17/12/2026): al ganar puntos, vuelan desde la respuesta hasta el anillo de Perfil. Solo dibuja; los puntos son de cartas.js.
// Un lienzo para todas, que existe solo mientras vuelan y no recibe toques. Cada brasa es una función del tiempo: su estela es dónde estaba un instante antes.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, SALTO = 200, GIRO = 240;
  const azar = (a, b) => a + Math.random() * (b - a), sale = t => 1 - (1 - t) ** 3, entra = t => t ** 2.1;
  const curva = (a, m, b, t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]]; };
  // Cuántas salen: 6 con 1 punto, 16 con 5 puntos, 28 con 10 y 76 con 30.
  const cuantas = p => Math.min(90, Math.round(4 + 2.4 * p));

  let sprites, lienzo, cx, vivas = [];
  function pinta(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return c; }
  const brillo = paradas => pinta(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); paradas.forEach(([p, c]) => g.addColorStop(p, c)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const cola = (c, punta) => pinta(64, 16, x => { const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(.6, `rgba(${c},.45)`); g.addColorStop(1, punta); x.fillStyle = g; x.beginPath(); x.moveTo(0, 8); x.lineTo(64, 1); x.lineTo(64, 15); x.fill(); });
  const prepara = () => sprites = {
    noche: [brillo([[0, 'rgb(255,250,235)'], [.16, 'rgb(255,214,130)'], [.34, 'rgba(255,128,50,.75)'], [.62, 'rgba(235,80,30,.18)'], [1, 'rgba(235,80,30,0)']]), cola('255,140,60', 'rgba(255,215,150,.95)')],
    dia: [brillo([[0, 'rgb(255,225,150)'], [.2, 'rgb(250,150,40)'], [.4, 'rgba(228,84,24,.95)'], [.52, 'rgba(224,80,24,.25)'], [1, 'rgba(224,80,24,0)']]), cola('232,96,28', 'rgba(232,96,28,.9)')],
  };
  function cuadro(n) {
    const d = Math.min(1.5, devicePixelRatio || 1), W = innerWidth, H = innerHeight, oscuro = getComputedStyle(document.documentElement).colorScheme === 'dark', [luz, rastro] = sprites[oscuro ? 'noche' : 'dia'];
    if (lienzo.width !== (W * d | 0) || lienzo.height !== (H * d | 0)) { lienzo.width = W * d; lienzo.height = H * d; }
    cx.setTransform(d, 0, 0, d, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; cx.clearRect(0, 0, W, H); if (oscuro) cx.globalCompositeOperation = 'lighter';
    vivas = vivas.filter(b => {
      const t = n - b.t0; if (t < 0) return true; if (t >= b.ms) { b.fin(); return false; }
      const u = Math.max(0, (t - b.ms + GIRO) / GIRO), r = b.r * (1 - .5 * u) * (.8 + .2 * Math.sin(t * .05 + b.fase)), p = b.f(t), q = b.f(Math.max(0, t - 45)), x = p[0] - q[0], y = p[1] - q[1], L = Math.hypot(x, y);
      cx.globalAlpha = 1 - u * .7;
      if (L > 3) { cx.setTransform(d * x / L, d * y / L, -d * y / L, d * x / L, d * p[0], d * p[1]); cx.drawImage(rastro, -L, -r * .34, L, r * .68); cx.setTransform(d, 0, 0, d, 0, 0); }
      cx.drawImage(luz, p[0] - r, p[1] - r, r * 2, r * 2); return true;
    });
    if (vivas.length) requestAnimationFrame(cuadro); else { lienzo.remove(); lienzo = null; }
  }
  const centro = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  // desde: la respuesta acertada · anillo: el del menú · llega(parte): cada brasa que entra · fin: ha entrado la última
  function vuela(desde, anillo, puntos, llega, fin) {
    if (!sprites) prepara();
    const R = desde.getBoundingClientRect(), a = [R.width < 150 ? R.left + R.width / 2 : R.right - 96, Math.max(60, Math.min(innerHeight - 100, R.top + R.height / 2))], b = centro(anillo), N = cuantas(puntos), t0 = performance.now(), paso = Math.min(13, 560 / N);
    // a 96 px del borde, para no pisar el porcentaje. En el móvil caen en arco hacia abajo; en el ordenador, hacia el menú de la izquierda
    const m = [Math.abs(b[0] - a[0]) < 200 ? a[0] - 120 : a[0] + (b[0] - a[0]) * .4, a[1] + (b[1] - a[1]) * .45], ancho = puntos > 10 ? 1.5 : 1; let van = 0;
    for (let k = 0; k < N; k++) {
      const g = azar(0, TAU), d = azar(8, 40) * ancho, c = [a[0] + Math.cos(g) * d, a[1] + Math.sin(g) * d * .7], fase = azar(0, TAU), onda = azar(5, 15) * ancho, vuelo = azar(470, 560), g0 = -Math.PI / 2 + azar(-.5, .5), borde = [b[0] + Math.cos(g0) * 22, b[1] + Math.sin(g0) * 22];
      vivas.push({ t0: t0 + k * paso, ms: SALTO + vuelo + GIRO, r: azar(3.6, 7), fase, fin() { llega(1 / N); if (++van === N) fin(); },
        f(t) {
          if (t < SALTO) return curva(a, a, c, sale(t / SALTO));
          if (t < SALTO + vuelo) { const u = (t - SALTO) / vuelo, q = curva(c, m, borde, entra(u)), w = Math.sin(u * 9 + fase) * onda * (1 - u); return [q[0] + w, q[1] + w * .3]; }
          const u = Math.min(1, (t - SALTO - vuelo) / GIRO), h = g0 + u * TAU * .8, r = 22 - 6 * u; return [b[0] + Math.cos(h) * r, b[1] + Math.sin(h) * r];
        } });
    }
    if (!lienzo) { lienzo = document.createElement('canvas'); lienzo.className = 'brasas'; lienzo.setAttribute('aria-hidden', 'true'); document.body.appendChild(lienzo); cx = lienzo.getContext('2d'); requestAnimationFrame(cuadro); }
    const t = document.createElement('span'); t.className = 'brasas-n'; t.setAttribute('aria-hidden', 'true'); t.textContent = '+' + puntos; t.style.left = (R.width < 150 ? R.right + 20 : a[0]) + 'px';   // junto a un botón pequeño, sin taparlo
    t.style.top = a[1] + 'px'; document.body.appendChild(t); t.onanimationend = () => t.remove();
  }
  root.Brasas = { vuela, cuantas };
})(typeof window !== 'undefined' ? window : globalThis);
