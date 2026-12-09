/* Fundo "rede neural": neurônios ligados por axônios, impulsos que viajam
   entre eles e sinapses que acendem. Reage ao mouse (aproximar, mover, clicar). */
(() => {
  const canvas = document.createElement('canvas');
  canvas.className = 'rede-neural';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');

  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CORES = ['56,189,248', '125,211,252', '167,139,250', '52,211,153']; // ciano, ciano claro, violeta, verde
  const MAX_PULSOS = 140;

  let L = 0, A = 0, dpr = 1;
  let nos = [], arestas = [], pulsos = [], raios = [], ondas = [];
  const mouse = { x: -9999, y: -9999, ativo: false, andou: 0 };
  let tempo = 0, ultimo = performance.now(), proximoDisparo = 0;

  /* ------------------------------------------------------------ montagem */
  function montar() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    L = window.innerWidth; A = window.innerHeight;
    canvas.width = L * dpr; canvas.height = A * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const qtd = Math.min(170, Math.max(40, Math.round((L * A) / 13000)));
    nos = [];
    for (let i = 0; i < qtd; i++) {
      nos.push({
        ax: Math.random() * L, ay: Math.random() * A, x: 0, y: 0,
        amp: 4 + Math.random() * 10, f: 0.15 + Math.random() * 0.35, fase: Math.random() * 6.28,
        r: 0.8 + Math.random() * 1.6, brilho: 0, viz: [],
      });
    }
    // liga cada neurônio aos 3 vizinhos mais próximos (sem repetir arestas)
    arestas = [];
    const chave = new Set();
    const alcance = Math.max(L, A) * 0.18;
    nos.forEach((n, i) => {
      nos.map((m, j) => ({ j, d: Math.hypot(n.ax - m.ax, n.ay - m.ay) }))
        .filter((o) => o.j !== i && o.d < alcance)
        .sort((a, b) => a.d - b.d).slice(0, 3)
        .forEach(({ j, d }) => {
          const k = i < j ? i + '-' + j : j + '-' + i;
          if (chave.has(k)) return;
          chave.add(k);
          const e = { a: i, b: j, curva: (Math.random() - 0.5) * d * 0.5, cor: Math.random() < 0.8 ? 0 : 2 };
          arestas.push(e);
          n.viz.push(e); nos[j].viz.push(e);
        });
    });
    pulsos = []; raios = []; ondas = [];
    posicionar(0);
  }

  function posicionar(t) {
    for (const n of nos) {
      n.x = n.ax + Math.sin(t * n.f + n.fase) * n.amp;
      n.y = n.ay + Math.cos(t * n.f * 0.8 + n.fase) * n.amp;
    }
  }

  // ponto da curva (bezier quadrática) da aresta e, no parâmetro t (0..1), saindo do nó "de"
  function pontoNaAresta(e, t, de) {
    const p = nos[e.a], q = nos[e.b];
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
    const cx = mx - (dy / d) * e.curva, cy = my + (dx / d) * e.curva;
    const s = de === e.a ? t : 1 - t, u = 1 - s;
    return { x: u * u * p.x + 2 * u * s * cx + s * s * q.x, y: u * u * p.y + 2 * u * s * cy + s * s * q.y, cx, cy };
  }

  /* ------------------------------------------------------------ disparos */
  function disparar(i, forca, excluir, cor) {
    const n = nos[i];
    n.brilho = Math.min(1, n.brilho + 0.6 * forca + 0.3);
    for (const e of n.viz) {
      if (e === excluir || pulsos.length >= MAX_PULSOS) continue;
      if (excluir && Math.random() > 0.55) continue; // propagação não vai para todos os ramos
      pulsos.push({ e, de: i, t: 0, vel: 0.6 + Math.random() * 0.7 + forca * 0.5, forca, cor: cor ?? (Math.random() < 0.85 ? 0 : 2) });
    }
  }

  function noMaisProximo(x, y) {
    let melhor = -1, dm = Infinity;
    nos.forEach((n, i) => { const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < dm) { dm = d; melhor = i; } });
    return melhor;
  }

  // raio elétrico em zigue-zague entre dois pontos
  function criarRaio(x1, y1, x2, y2, cor) {
    const pts = [{ x: x1, y: y1 }];
    const passos = 8, dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1;
    for (let k = 1; k < passos; k++) {
      const s = k / passos, desvio = (Math.random() - 0.5) * d * 0.18;
      pts.push({ x: x1 + dx * s - (dy / d) * desvio, y: y1 + dy * s + (dx / d) * desvio });
    }
    pts.push({ x: x2, y: y2 });
    raios.push({ pts, vida: 1, cor });
  }

  /* ------------------------------------------------------------ interação */
  window.addEventListener('pointermove', (ev) => {
    const dx = ev.clientX - mouse.x, dy = ev.clientY - mouse.y;
    if (mouse.ativo) mouse.andou += Math.hypot(dx, dy);
    mouse.x = ev.clientX; mouse.y = ev.clientY; mouse.ativo = true;
    if (mouse.andou > 110 && !reduzido) { // ao mexer o mouse, o neurônio mais perto dispara
      mouse.andou = 0;
      const i = noMaisProximo(mouse.x, mouse.y);
      if (i >= 0) disparar(i, 0.5);
    }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.ativo = false; mouse.x = mouse.y = -9999; });

  window.addEventListener('pointerdown', (ev) => {
    if (reduzido) return;
    const x = ev.clientX, y = ev.clientY;
    ondas.push({ x, y, r: 0, vida: 1 });
    // raios do clique até os neurônios mais próximos, que disparam em cascata
    nos.map((n, i) => ({ i, d: Math.hypot(n.x - x, n.y - y) }))
      .sort((a, b) => a.d - b.d).slice(0, 4)
      .forEach(({ i }, k) => {
        criarRaio(x, y, nos[i].x, nos[i].y, k === 0 ? 1 : 0);
        disparar(i, 1, null, k % 2 ? 2 : 0);
      });
  }, { passive: true });

  /* ------------------------------------------------------------ quadro */
  function atualizar(dt) {
    tempo += dt;
    posicionar(tempo);

    // atividade espontânea: de vez em quando um neurônio dispara sozinho
    proximoDisparo -= dt;
    if (proximoDisparo <= 0) {
      disparar(Math.floor(Math.random() * nos.length), Math.random() < 0.2 ? 0.9 : 0.35);
      proximoDisparo = 0.5 + Math.random() * 1.4;
    }

    for (let k = pulsos.length - 1; k >= 0; k--) {
      const p = pulsos[k];
      p.t += p.vel * dt;
      if (p.t >= 1) {
        pulsos.splice(k, 1);
        const destino = p.de === p.e.a ? p.e.b : p.e.a;
        nos[destino].brilho = Math.min(1, nos[destino].brilho + 0.5 * p.forca + 0.25); // sinapse acende
        if (p.forca > 0.25 && Math.random() < 0.35 + p.forca * 0.5) disparar(destino, p.forca * 0.72, p.e, p.cor);
      }
    }
    for (const n of nos) n.brilho = Math.max(0, n.brilho - dt * 1.1);
    for (let k = raios.length - 1; k >= 0; k--) if ((raios[k].vida -= dt * 3.2) <= 0) raios.splice(k, 1);
    for (let k = ondas.length - 1; k >= 0; k--) {
      const o = ondas[k]; o.r += dt * 420; o.vida -= dt * 1.4;
      if (o.vida <= 0) { ondas.splice(k, 1); continue; }
      // a onda do clique acende os neurônios por onde passa
      for (const n of nos) {
        const d = Math.hypot(n.x - o.x, n.y - o.y);
        if (Math.abs(d - o.r) < 10) n.brilho = Math.max(n.brilho, o.vida * 0.8);
      }
    }
  }

  function desenhar() {
    ctx.clearRect(0, 0, L, A);
    ctx.lineCap = 'round';

    // axônios
    ctx.lineWidth = 1;
    for (const e of arestas) {
      const p = nos[e.a], q = nos[e.b], c = pontoNaAresta(e, 0, e.a);
      const ativo = Math.max(p.brilho, q.brilho);
      ctx.strokeStyle = `rgba(${CORES[e.cor]},${0.07 + ativo * 0.18})`;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(c.cx, c.cy, q.x, q.y); ctx.stroke();
    }

    // ligações com o cursor
    if (mouse.ativo) {
      for (const n of nos) {
        const d = Math.hypot(n.x - mouse.x, n.y - mouse.y);
        if (d > 170) continue;
        const f = 1 - d / 170;
        n.brilho = Math.max(n.brilho, f * 0.45);
        ctx.strokeStyle = `rgba(${CORES[1]},${f * 0.28})`;
        ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(n.x, n.y); ctx.stroke();
      }
    }

    // impulsos viajando (cabeça brilhante + rastro)
    ctx.globalCompositeOperation = 'lighter';
    for (const p of pulsos) {
      const cor = CORES[p.cor];
      for (let s = 0; s < 7; s++) {
        const t = p.t - s * 0.035;
        if (t < 0) break;
        const pt = pontoNaAresta(p.e, t, p.de), a = (1 - s / 7) * (0.35 + p.forca * 0.55);
        ctx.fillStyle = `rgba(${cor},${a})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, (s === 0 ? 2.2 : 1.6) * (1 - s / 9), 0, 6.283); ctx.fill();
      }
      const h = pontoNaAresta(p.e, p.t, p.de);
      const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 10);
      g.addColorStop(0, `rgba(${cor},${0.35 * p.forca + 0.1})`); g.addColorStop(1, `rgba(${cor},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, 10, 0, 6.283); ctx.fill();
    }

    // raios do clique
    for (const r of raios) {
      ctx.strokeStyle = `rgba(${CORES[r.cor]},${r.vida * 0.9})`;
      ctx.lineWidth = 1.4;
      ctx.shadowColor = `rgba(${CORES[r.cor]},1)`; ctx.shadowBlur = 12;
      ctx.beginPath(); r.pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // ondas do clique
    for (const o of ondas) {
      ctx.strokeStyle = `rgba(${CORES[0]},${o.vida * 0.35})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 6.283); ctx.stroke();
    }

    // neurônios e sinapses
    for (const n of nos) {
      if (n.brilho > 0.05) {
        const raio = 6 + n.brilho * 16;
        const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, raio);
        g.addColorStop(0, `rgba(${CORES[1]},${n.brilho * 0.55})`); g.addColorStop(1, `rgba(${CORES[0]},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.x, n.y, raio, 0, 6.283); ctx.fill();
      }
      ctx.fillStyle = `rgba(${CORES[1]},${0.22 + n.brilho * 0.7})`;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r + n.brilho * 1.5, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function quadro(agora) {
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    atualizar(dt);
    desenhar();
    requestAnimationFrame(quadro);
  }

  let espera;
  window.addEventListener('resize', () => {
    clearTimeout(espera);
    espera = setTimeout(() => { if (Math.abs(window.innerWidth - L) > 40 || Math.abs(window.innerHeight - A) > 140) { montar(); if (reduzido) desenhar(); } }, 200);
  });

  montar();
  if (reduzido) desenhar(); // movimento reduzido: rede estática, sem animação
  else requestAnimationFrame((t) => { ultimo = t; quadro(t); });
})();
