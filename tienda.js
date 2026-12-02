// Joyería Yireth — lógica común de la tienda
import { EJEMPLOS, AJUSTES_BASE, CATEGORIAS, SUBCATEGORIAS, COLORES } from "/lib/datos.js";
import { entraEnOferta } from "/lib/precios.js";
export { SUBCATEGORIAS };
export { COLORES };
export const puntos = cs => cs?.length ? `<span class="puntos">${cs.map(c => `<i style="background:${COLORES[c]}" title="Oro ${c.toLowerCase()}"></i>`).join("")}</span>` : "";

export const $ = (s, c = document) => c.querySelector(s);
export const $$ = (s, c = document) => [...c.querySelectorAll(s)];
export const pesos = n => "$" + Number(n || 0).toLocaleString("es-CO");
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export { CATEGORIAS };

/* ---------- datos del servidor (con respaldo para la vista previa) ---------- */
export let VISTA_PREVIA = false;
async function pedirJSON(url) {
  try {
    const r = await fetch(url, { headers: { Accept: "application/json" } });
    if (r.ok && (r.headers.get("content-type") || "").includes("json")) return await r.json();
  } catch {}
  return null;
}
let _aj, _prods;
export async function ajustes() {
  if (_aj) return _aj;
  const a = await pedirJSON("/api/ajustes");
  if (!a) VISTA_PREVIA = true;
  return (_aj = a || { ...AJUSTES_BASE, pagos: { tarjeta: true, addi: "vista-previa" } });
}
// Promociones activas hoy (Black Friday, etc.), administradas en el panel
let _promos;
export async function promociones() {
  if (_promos) return _promos;
  return (_promos = (await pedirJSON("/api/promociones")) || []);
}
// Joyas disponibles (visibles y no agotadas) que entran en una promoción
export const disponible = p => p.activo !== false && p.stock !== 0;
export const joyasDePromo = (promo, lista) => lista.filter(p => disponible(p) && entraEnOferta(promo, p));
// Ventana de promoción al entrar: una vez por visita, se cierra con la X, Esc o tocando afuera
async function ventanaPromo() {
  if (/^\/(carrito|gracias|ofertas|promociones|admin)/.test(location.pathname)) return;
  const p = (await promociones()).find(x => x.emergente !== false);
  if (!p) return;
  const clave = "yj-promo-vista-" + p.id;
  try { if (sessionStorage.getItem(clave)) return; } catch {}
  const joyas = (p.todas || p.productos?.length || p.categorias?.length) ? joyasDePromo(p, await productos()).filter(j => j.imagenes?.length) : [];
  const mostrar = () => {
    const intro = document.getElementById("intro");
    if (intro && !intro.classList.contains("fuera")) return setTimeout(mostrar, 400);
    try { sessionStorage.setItem(clave, "1"); } catch {}
    const v = document.createElement("div");
    v.className = "promo-velo";
    v.innerHTML = `<div class="promo-caja${p.imagen ? " con-foto" : ""}" role="dialog" aria-modal="true" aria-labelledby="promoTit">
      <button class="promo-x" type="button" aria-label="Cerrar"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      ${p.imagen ? `<a class="promo-foto" href="${esc(p.enlace)}"><img src="${esc(p.imagen)}" alt="${esc(p.titulo)}"></a>` : ""}
      <div class="promo-txt">${p.etiqueta ? `<span class="promo-etq">${esc(p.etiqueta)}</span>` : ""}<h2 id="promoTit">${esc(p.titulo)}</h2>${p.descuento ? `<span class="promo-dcto">-${p.descuento}%</span><small>${p.todas ? "en todas las joyas" : "en las joyas seleccionadas"}</small>` : ""}${p.texto ? `<p>${esc(p.texto)}</p>` : ""}
        ${joyas.length ? `<div class="promo-minis">${joyas.slice(0, 4).map(j => `<a href="/producto/${esc(j.id)}" title="${esc(j.nombre)}"><img src="${esc(j.imagenes[0])}" alt="${esc(j.nombre)}" loading="lazy"></a>`).join("")}</div><small>${joyas.length} ${joyas.length === 1 ? "joya disponible" : "joyas disponibles"} en esta oferta</small>` : ""}
        ${p.hasta ? `<small>Válido hasta el ${new Date(p.hasta + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "long" })}</small>` : ""}
        <a class="btn btn-negro" href="${esc(p.enlace)}">${esc(p.boton || "Ver ofertas")}</a></div></div>`;
    const cerrar = () => { v.classList.remove("ver"); setTimeout(() => v.remove(), 300); document.removeEventListener("keydown", tecla); };
    const tecla = e => { if (e.key === "Escape") cerrar(); };
    v.addEventListener("click", e => { if (e.target === v || e.target.closest(".promo-x")) cerrar(); });
    document.addEventListener("keydown", tecla);
    document.body.append(v);
    requestAnimationFrame(() => v.classList.add("ver"));
  };
  setTimeout(mostrar, 900);
}
// Las joyas de "Exclusividad" (hechas a clientes) solo se muestran en su página: productos(true) las incluye.
export async function productos(todas = false) {
  if (!_prods) {
    let l = await pedirJSON("/api/productos");
    if (!Array.isArray(l)) { VISTA_PREVIA = true; l = EJEMPLOS; }
    _prods = l.filter(p => p.activo !== false).sort((a, b) => (a.orden ?? 100) - (b.orden ?? 100));
  }
  return todas ? _prods : _prods.filter(p => p.categoria !== "Exclusividad");
}
export const waUrl = (num, txt) => `https://wa.me/${num}?text=${encodeURIComponent(txt)}`;

/* ---------- dibujos de joyas (cuando el producto aún no tiene foto) ---------- */
const S = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
export const ARTE = {
  cadena: `<svg viewBox="0 0 64 64" ${S}><path d="M10 12c4 22 12 34 22 38 10-4 18-16 22-38"/><g>${[0, 1, 2, 3, 4, 5, 6].map(i => { const t = i / 6, x = 10 + 44 * t, y = 12 + 38 * Math.sin(Math.PI * t) * 1; return `<ellipse cx="${x.toFixed(1)}" cy="${(12 + (y - 12) * .98).toFixed(1)}" rx="2.6" ry="1.6"/>`; }).join("")}</g><path d="M32 50v4"/><path d="M29 54h6l-3 6z"/></svg>`,
  pulsera: `<svg viewBox="0 0 64 64" ${S}><ellipse cx="32" cy="32" rx="22" ry="14"/><ellipse cx="32" cy="32" rx="18" ry="10.5"/><circle cx="32" cy="46" r="2.5"/></svg>`,
  arete: `<svg viewBox="0 0 64 64" ${S}><circle cx="22" cy="14" r="3"/><path d="M22 17v6"/><circle cx="22" cy="34" r="10"/><circle cx="42" cy="14" r="3"/><path d="M42 17v6"/><circle cx="42" cy="34" r="10"/></svg>`,
  anillo: `<svg viewBox="0 0 64 64" ${S}><circle cx="32" cy="40" r="16"/><circle cx="32" cy="40" r="12.5"/><path d="M26 22l6-8 6 8-6 4z"/><path d="M26 22h12"/></svg>`,
  dije: `<svg viewBox="0 0 64 64" ${S}><path d="M14 8c4 10 10 16 18 18 8-2 14-8 18-18"/><circle cx="32" cy="29" r="2.5"/><path d="M32 31.5c-7 6-10 12-10 17a10 10 0 0 0 20 0c0-5-3-11-10-17z"/></svg>`,
  tejida: `<svg viewBox="0 0 64 64" ${S}><path d="M8 26c8-6 16 6 24 0s16 6 24 0"/><path d="M8 32c8-6 16 6 24 0s16 6 24 0"/><path d="M8 38c8-6 16 6 24 0s16 6 24 0"/></svg>`,
  argollas: `<svg viewBox="0 0 64 64" ${S}><circle cx="25" cy="36" r="14"/><circle cx="25" cy="36" r="11"/><circle cx="40" cy="30" r="14"/><circle cx="40" cy="30" r="11"/></svg>`,
  corona: `<svg viewBox="0 0 64 64" ${S}><path d="M12 44l4-22 10 10 6-14 6 14 10-10 4 22z"/><path d="M12 50h40"/><circle cx="32" cy="16" r="2"/></svg>`,
  piercing: `<svg viewBox="0 0 64 64" ${S}><path d="M44 22a14 14 0 1 1-24 0"/><circle cx="20" cy="22" r="3"/><circle cx="44" cy="22" r="3"/></svg>`,
  balines: `<svg viewBox="0 0 64 64" ${S}><path d="M8 40c8-10 16-14 24-14s16 4 24 14"/>${[10, 18, 26, 34, 42, 50].map((x, i) => `<circle cx="${x + 2}" cy="${[37, 31, 28, 28, 31, 37][i]}" r="3.2"/>`).join("")}</svg>`,
  personalizado: `<svg viewBox="0 0 64 64" ${S}><rect x="12" y="20" width="16" height="34" rx="5"/><path d="M15 20v-4h10v4"/><path d="M17 36h6"/><path d="M40 52l4-30 4 30z"/><path d="M42 22l2-10 2 10"/><path d="M41 46h6"/></svg>`,
  set: `<svg viewBox="0 0 64 64" ${S}><path d="M10 10c3 14 10 22 18 24 8-2 15-10 18-24"/><path d="M28 34l-3 6h6z"/><circle cx="48" cy="44" r="8"/><circle cx="48" cy="44" r="5.5"/></svg>`,
};
const ARTE_CAT = { Cadenas: "cadena", Pulseras: "pulsera", Aretes: "arete", Anillos: "anillo", "Dijes y herrajes": "dije", Tejidas: "tejida", Balines: "balines", Matrimonio: "argollas", "15 años": "corona", Piercing: "piercing", Personalizados: "personalizado", Sets: "set", Otros: "dije" };
export const arte = cat => ARTE[ARTE_CAT[cat] || "dije"];

/* ---------- tarjeta de producto ---------- */
export function tarjeta(p) {
  const agotado = p.stock === 0;
  const marcas = [agotado && ["agotado", "Agotado"], !agotado && p.precioAntes && ["oferta", p.descuento ? `-${p.descuento}%` : "Oferta"], p.top && ["top", "★ Top"], p.destacado && ["tendencia", "Tendencia"], p.nuevo && ["", "Nuevo"]].filter(Boolean).slice(0, 2);
  const etq = marcas.length ? `<div class="etqs">${marcas.map(([c, t]) => `<span class="etq ${c}">${t}</span>`).join("")}</div>` : "";
  const fotos = p.imagenes?.length
    ? `<img class="pri" src="${esc(p.imagenes[0])}" alt="${esc(p.nombre)}" loading="lazy">${p.imagenes[1] ? `<img class="seg" src="${esc(p.imagenes[1])}" alt="" loading="lazy">` : ""}`
    : `<div class="arte">${arte(p.categoria)}</div>`;
  const meta = [p.material, p.peso, p.medida].filter(Boolean).join(" · ");
  return `<article class="prod rev" data-id="${esc(p.id)}">
    <div class="prod-media"><a class="prod-foto" href="/producto/${esc(p.id)}">${etq}${fotos}</a>
    ${agotado ? "" : p.precio ? `<button class="add-rapido" data-add>Agregar al carrito</button>` : `<a class="add-rapido" href="/producto/${esc(p.id)}">Ver y consultar precio</a>`}</div>
    <div class="prod-info">
      <h3><a href="/producto/${esc(p.id)}">${esc(p.nombre)}</a></h3>
      <div class="meta">${esc(meta)}${puntos(p.colores)}</div>
      <div class="precio">${!p.precio ? `<span class="consultar">Consulta el precio</span>` : p.precioAntes ? `<span class="rojo">${pesos(p.precio)}</span><s>${pesos(p.precioAntes)}</s>` : pesos(p.precio)}</div>
      ${p.precio >= 50000 ? `<div class="cuotas">Paga a cuotas con Addi</div>` : ""}
    </div>
  </article>`;
}
export function pintarRejilla(cont, lista, vacio = "Pronto nuevas joyas.") {
  cont.innerHTML = lista.length ? lista.map(tarjeta).join("") : `<p class="vacio">${vacio}</p>`;
  animar(cont.parentElement || cont);
}
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-add]"); if (!b) return;
  const card = b.closest("[data-id]"); if (!card) return;
  const p = (await productos(true)).find(x => x.id === card.dataset.id);
  if (p) Carrito.agregar(p, 1);
});

/* ---------- carrusel de la portada ---------- */
const FL = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${d ? "m9 6 6 6-6 6" : "m15 6-6 6 6 6"}"/></svg>`;
export async function montarCarrusel(sec, lista) {
  if (!sec) return;
  lista ||= await pedirJSON("/api/banners");
  if (!Array.isArray(lista) || !lista.length) return; // sin diapositivas: queda la portada de siempre
  const car = document.createElement("section");
  car.className = "carrusel"; car.setAttribute("aria-roledescription", "carrusel"); car.setAttribute("aria-label", "Novedades");
  car.innerHTML = `<div class="diapos">${lista.map((b, i) => `
    ${b.completa ? `<a class="diapo completa" href="${esc(b.enlace || "/tienda")}" role="group" aria-label="${i + 1} de ${lista.length}">
      <picture>${b.imagenMovil ? `<source media="(max-width:700px)" srcset="${esc(b.imagenMovil)}">` : ""}<img src="${esc(b.imagen)}" alt="${esc([b.linea1, b.linea2].filter(Boolean).join(" ") || "Joyería Yireth")}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}></picture></a>` : `
    <div class="diapo ${b.alinear || "izquierda"}${b.oscurecer !== false ? " oscuro" : ""}" role="group" aria-label="${i + 1} de ${lista.length}">
      <picture>${b.imagenMovil ? `<source media="(max-width:700px)" srcset="${esc(b.imagenMovil)}">` : ""}<img src="${esc(b.imagen)}" alt="${esc([b.linea1, b.linea2].filter(Boolean).join(" ") || "Joyería Yireth")}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}></picture>
      <div class="contenedor"><div class="caja-txt">
        ${b.linea1 || b.linea2 ? `<h2>${esc(b.linea1)}${b.linea2 ? `<em>${esc(b.linea2)}</em>` : ""}</h2>` : ""}
        ${b.texto ? `<p>${esc(b.texto)}</p>` : ""}
        ${b.boton ? `<a class="btn btn-oro" href="${esc(b.enlace || "/tienda")}">${esc(b.boton)}</a>` : ""}
      </div></div>
      ${!b.boton ? `<a href="${esc(b.enlace || "/tienda")}" style="position:absolute;inset:0;z-index:1" aria-label="Ver"></a>` : ""}
    </div>`}`).join("")}</div>
    ${lista.length > 1 ? `<button class="flecha izq" aria-label="Anterior">${FL(0)}</button><button class="flecha der" aria-label="Siguiente">${FL(1)}</button>
    <div class="puntos">${lista.map((_, i) => `<button aria-label="Ir a la diapositiva ${i + 1}"></button>`).join("")}</div>` : ""}`;
  sec.replaceWith(car);
  if (lista.length < 2) return;
  const pista = $(".diapos", car), puntos = $$(".puntos button", car);
  let i = 0, t;
  const ir = n => { i = (n + lista.length) % lista.length; pista.style.transform = `translateX(-${i * 100}%)`; puntos.forEach((p, k) => p.classList.toggle("sel", k === i)); [...pista.children].forEach((d, k) => d.classList.toggle("activa", k === i)); reiniciar(); };
  const reiniciar = () => { clearInterval(t); if (!matchMedia("(prefers-reduced-motion: reduce)").matches) t = setInterval(() => ir(i + 1), 6000); };
  $(".izq", car).onclick = () => ir(i - 1); $(".der", car).onclick = () => ir(i + 1);
  puntos.forEach((p, k) => p.onclick = () => ir(k));
  car.addEventListener("mouseenter", () => clearInterval(t)); car.addEventListener("mouseleave", reiniciar);
  let x0 = null;
  car.addEventListener("touchstart", e => x0 = e.touches[0].clientX, { passive: true });
  car.addEventListener("touchend", e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) ir(i + (dx < 0 ? 1 : -1)); x0 = null; });
  document.addEventListener("visibilitychange", () => document.hidden ? clearInterval(t) : reiniciar());
  ir(0);
}

/* ---------- carrito ---------- */
/* ---------- videos del inicio ---------- */
// Sección "Así llegas a Joyería Yireth": video de cómo llegar (enlace puesto en Ajustes del panel)
function tipoVideo(u) {
  try {
    const x = new URL(u), h = x.hostname.replace(/^www\.|^m\./, "");
    if (h === "youtu.be") return { tipo: "youtube", id: x.pathname.slice(1) };
    if (h.endsWith("youtube.com")) { const id = x.searchParams.get("v") || (x.pathname.match(/\/(?:shorts|embed|live)\/([\w-]+)/) || [])[1]; if (id) return { tipo: "youtube", id }; }
    if (h.endsWith("instagram.com")) { const m = x.pathname.match(/\/(reel|p|tv)\/([\w-]+)/); if (m) return { tipo: "instagram", id: m[2], clase: m[1] }; }
    if (h.endsWith("tiktok.com")) { const m = x.pathname.match(/\/video\/(\d+)/); if (m) return { tipo: "tiktok", id: m[1] }; }
    if (/\.(mp4|webm|mov)(\?|$)/i.test(x.pathname) || x.pathname.startsWith("/api/video")) return { tipo: "archivo" };
  } catch {}
  return { tipo: "enlace" };
}
export async function montarLlegar(sec) {
  if (!sec) return;
  const u = (await ajustes()).videoLlegar;
  if (!u) return;
  const v = tipoVideo(u), btn = sec.querySelector("#verLlegar"), fondo = sec.querySelector("#llegarFondo");
  btn.hidden = false;
  const play = `<button class="llegar-play" type="button" aria-label="Ver video de cómo llegar"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></button>`;
  if (v.tipo === "archivo") fondo.innerHTML = `<video src="${esc(u)}" autoplay muted loop playsinline preload="metadata"></video>${play}`;
  else if (v.tipo === "youtube") {
    // el video se reproduce en el recuadro (sin sonido, en bucle). El reproductor se dibuja al doble de tamaño
    // y se reduce con CSS, así YouTube entrega la calidad más alta (1080p o más si el video la tiene)
    const yt = `https://www.youtube-nocookie.com/embed/${esc(v.id)}?autoplay=1&mute=1&loop=1&playlist=${esc(v.id)}&controls=0&disablekb=1&modestbranding=1&playsinline=1&rel=0&iv_load_policy=3&vq=hd2160`;
    fondo.innerHTML = `<img src="https://i.ytimg.com/vi/${esc(v.id)}/maxresdefault.jpg" alt="Video de cómo llegar a Joyería Yireth" loading="lazy" onerror="this.src='https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg'">
      <div class="yt-fondo"><iframe src="${yt}" title="Video de cómo llegar a Joyería Yireth" tabindex="-1" allow="autoplay; encrypted-media" loading="lazy"></iframe></div>${play}`;
  }
  else if (v.tipo !== "enlace") fondo.insertAdjacentHTML("beforeend", play);
  fondo.classList.add("con-video");
  const contenido = () => v.tipo === "youtube" ? `<iframe class="mv-ifr ancho" src="https://www.youtube-nocookie.com/embed/${esc(v.id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1&vq=hd2160" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Cómo llegar a Joyería Yireth"></iframe>`
    : v.tipo === "instagram" ? `<iframe class="mv-ifr alto" src="https://www.instagram.com/${v.clase}/${esc(v.id)}/embed/" allow="autoplay; encrypted-media" title="Cómo llegar a Joyería Yireth"></iframe>`
    : v.tipo === "tiktok" ? `<iframe class="mv-ifr alto" src="https://www.tiktok.com/embed/v2/${esc(v.id)}" allow="autoplay; encrypted-media; fullscreen" title="Cómo llegar a Joyería Yireth"></iframe>`
    : `<video src="${esc(u)}" controls autoplay playsinline></video>`;
  fondo.addEventListener("click", e => { if (e.target.closest(".llegar-play") || v.tipo === "archivo" || v.tipo === "youtube") btn.onclick(); });
  btn.onclick = () => {
    if (v.tipo === "enlace") return window.open(u, "_blank", "noopener");
    let m = document.getElementById("modalLlegar");
    if (!m) { m = document.createElement("div"); m.id = "modalLlegar"; m.className = "modal-video"; document.body.append(m); }
    m.innerHTML = `<button class="mv-cerrar" aria-label="Cerrar">×</button><div class="mv-caja ${v.tipo === "youtube" ? "ancha" : ""}">${contenido()}</div>`;
    m.hidden = false; document.body.style.overflow = "hidden";
    const cerrar = () => { m.hidden = true; m.innerHTML = ""; document.body.style.overflow = ""; document.removeEventListener("keydown", tecla); };
    const tecla = e => { if (e.key === "Escape") cerrar(); };
    m.onclick = e => { if (e.target === m || e.target.closest(".mv-cerrar")) cerrar(); };
    document.addEventListener("keydown", tecla);
  };
}

export async function montarVideos(sec) {
  if (!sec) return;
  let l = [];
  if (VISTA_PREVIA) l = [];
  else try { const r = await fetch("/api/videos"); if (r.ok) l = await r.json(); } catch {}
  if (!l.length) return;
  sec.hidden = false;
  const caja = sec.querySelector(".videos");
  caja.innerHTML = l.map((v, i) => `<button class="video-tarj" data-v="${i}" aria-label="Ver video${v.titulo ? ": " + esc(v.titulo) : ""}">
    <span class="video-img" style="${v.poster ? `background-image:url('${esc(v.poster)}')` : ""}"></span>
    <span class="video-play"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span>
    ${v.titulo ? `<span class="video-tit">${esc(v.titulo)}</span>` : ""}</button>`).join("");
  let modal = document.getElementById("modalVideo");
  if (!modal) {
    modal = document.createElement("div"); modal.id = "modalVideo"; modal.className = "modal-video"; modal.hidden = true;
    modal.innerHTML = `<button class="mv-cerrar" aria-label="Cerrar">×</button><button class="mv-nav ant" aria-label="Video anterior">‹</button><div class="mv-caja"></div><button class="mv-nav sig" aria-label="Video siguiente">›</button>`;
    document.body.append(modal);
  }
  let actual = 0;
  const mostrar = i => {
    actual = (i + l.length) % l.length; const v = l[actual];
    modal.querySelector(".mv-caja").innerHTML = `<video src="${esc(v.src)}" ${v.poster ? `poster="${esc(v.poster)}"` : ""} controls autoplay playsinline></video>${v.titulo ? `<p>${esc(v.titulo)}</p>` : ""}`;
    modal.querySelectorAll(".mv-nav").forEach(b => b.hidden = l.length < 2);
    modal.hidden = false; document.body.style.overflow = "hidden";
  };
  const cerrar = () => { modal.hidden = true; modal.querySelector(".mv-caja").innerHTML = ""; document.body.style.overflow = ""; };
  caja.onclick = e => { const b = e.target.closest("[data-v]"); if (b) mostrar(+b.dataset.v); };
  modal.onclick = e => {
    if (e.target.closest(".mv-cerrar") || e.target === modal) cerrar();
    else if (e.target.closest(".ant")) mostrar(actual - 1);
    else if (e.target.closest(".sig")) mostrar(actual + 1);
  };
  document.addEventListener("keydown", e => { if (modal.hidden) return; if (e.key === "Escape") cerrar(); if (e.key === "ArrowRight") mostrar(actual + 1); if (e.key === "ArrowLeft") mostrar(actual - 1); });
}

export const Carrito = {
  items: [],
  cargar() { try { this.items = JSON.parse(localStorage.getItem("yj-carrito") || "[]"); } catch { this.items = []; } },
  guardar() { try { localStorage.setItem("yj-carrito", JSON.stringify(this.items)); } catch {} this.pintar(); document.dispatchEvent(new Event("carrito")); },
  // cada texto de marcación distinto es una línea aparte del carrito
  sumar(p, n = 1, marcacion = "") {
    const clave = marcacion ? p.id + "|" + marcacion : p.id;
    const it = this.items.find(i => (i.clave || i.id) === clave);
    if (it) it.cantidad += n; else this.items.push({ id: p.id, clave, nombre: p.nombre, precio: p.precio, categoria: p.categoria, imagen: p.imagenes?.[0] || "", cantidad: n, ...(marcacion ? { marcacion } : {}) });
    this.guardar();
  },
  async agregar(p, n = 1, marcacion = "") {
    const origen = imagenDeOrigen();
    this.reciente = marcacion ? p.id + "|" + marcacion : p.id;
    this.sumar(p, n, marcacion);
    await volarAlCarrito(origen, p.imagenes?.[0]);
    aviso(`${p.nombre} agregado al carrito`); abrirCarrito(true);
  },
  cambiar(id, d) {
    const it = this.items.find(i => (i.clave || i.id) === id); if (!it) return;
    this.tocado = id;
    it.cantidad += d; if (it.cantidad <= 0) this.items = this.items.filter(i => i !== it);
    this.guardar();
  },
  quitar(id) { this.items = this.items.filter(i => (i.clave || i.id) !== id); this.guardar(); },
  vaciar() { this.items = []; this.guardar(); },
  // Pone al día los precios guardados (por si empezó o terminó una oferta)
  actualizarPrecios(lista) {
    let cambio = false;
    for (const i of this.items) { const p = lista.find(x => x.id === i.id); if (p && p.precio && p.precio !== i.precio) { i.precio = p.precio; cambio = true; } }
    if (cambio) this.guardar();
    return cambio;
  },
  subtotal() { return this.items.reduce((s, i) => s + i.precio * i.cantidad, 0); },
  cuenta() { return this.items.reduce((s, i) => s + i.cantidad, 0); },
  pintar() {
    const c = this.cuenta();
    $$("[data-contador]").forEach(e => { if (e.textContent !== String(c || "") && c) { e.classList.remove("pop"); void e.offsetWidth; e.classList.add("pop"); } e.textContent = c || ""; });
    const caja = $("#carritoItems"); if (!caja) return;
    caja.innerHTML = this.items.length ? this.items.map(itemHTML).join("") : `<p class="carrito-vacio">Tu carrito está vacío.</p>`;
    caja.querySelectorAll(".item").forEach((el, k) => {
      el.style.setProperty("--i", k);
      const id = this.items[k] && (this.items[k].clave || this.items[k].id);
      if (id === this.reciente) el.classList.add("recien");
      if (id === this.tocado) el.querySelector(".cant span")?.classList.add("pop");
    });
    this.reciente = this.tocado = null;
    $("#carritoSub").textContent = pesos(this.subtotal());
    $("#irPagar").classList.toggle("off", !this.items.length);
  },
};
export const itemHTML = (i, fijo) => `<div class="item">
  <span class="mini" style="${i.imagen ? `background-image:url('${esc(i.imagen)}')` : ""}">${i.imagen ? "" : arte(i.categoria)}</span>
  <div><b>${esc(i.nombre)}</b>${i.marcacion ? `<small class="marca-txt">✎ ${esc(i.marcacion).split(" · ").join("<br>")}</small>` : ""}<small>${pesos(i.precio)}</small>
    ${fijo ? `<small> · Cant. ${i.cantidad}</small>` : `<div><span class="cant"><button data-menos="${esc(i.clave || i.id)}" aria-label="Quitar uno">−</button><span>${i.cantidad}</span><button data-mas="${esc(i.clave || i.id)}" aria-label="Agregar uno">+</button></span></div>`}
  </div>
  <div style="text-align:right">${pesos(i.precio * i.cantidad)}${fijo ? "" : `<br><button class="quitar" data-quitar="${esc(i.clave || i.id)}">Quitar</button>`}</div>
</div>`;

function montarCarrito() {
  document.body.insertAdjacentHTML("beforeend", `
  <div class="velo" id="velo"></div>
  <aside class="carrito" id="carrito" aria-label="Carrito">
    <div class="carrito-cab"><h3>Tu carrito</h3><button id="cerrarCarrito" aria-label="Cerrar">×</button></div>
    <div class="carrito-items" id="carritoItems"></div>
    <div class="carrito-pie">
      <div class="fila-total grande"><span>Subtotal</span><span id="carritoSub">$0</span></div>
      <small style="color:var(--gris)">El envío se calcula al finalizar la compra.</small>
      <a class="btn btn-negro" id="irPagar" href="/carrito">Finalizar compra</a>
      <button class="btn btn-borde" id="seguir">Seguir comprando</button>
    </div>
  </aside>
  <div class="toast" id="toast"></div>`);
  $("#cerrarCarrito").onclick = $("#velo").onclick = $("#seguir").onclick = () => abrirCarrito(false);
  $$("[data-abrir-carrito]").forEach(b => b.addEventListener("click", () => abrirCarrito(true)));
  document.addEventListener("click", e => {
    const m = e.target.closest("[data-mas]"), n = e.target.closest("[data-menos]"), q = e.target.closest("[data-quitar]");
    if (m) Carrito.cambiar(m.dataset.mas, 1);
    if (n) { const it = Carrito.items.find(i => (i.clave || i.id) === n.dataset.menos); if (it && it.cantidad <= 1) salir(n, () => Carrito.cambiar(n.dataset.menos, -1)); else Carrito.cambiar(n.dataset.menos, -1); }
    if (q) salir(q, () => Carrito.quitar(q.dataset.quitar));
  });
  Carrito.cargar(); Carrito.pintar();
  if (Carrito.items.length) productos().then(l => Carrito.actualizarPrecios(l)).catch(() => {});
}
// ---- animaciones del carrito ----
const sinMovimiento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let ultimoToque = null;
document.addEventListener("pointerdown", e => { ultimoToque = e.target; }, true);
function imagenDeOrigen() {
  const t = ultimoToque && ultimoToque.isConnected ? ultimoToque : null;
  const zona = t?.closest("[data-id], .ficha, .producto, main") || document;
  return zona.querySelector("#gPri img, .tarjeta-img img, img") || null;
}
// la foto de la joya "vuela" hasta la bolsa del encabezado
function volarAlCarrito(img, src) {
  const destino = [...$$("[data-abrir-carrito]")].find(b => b.offsetParent);
  if (sinMovimiento() || !destino || !img || !img.getBoundingClientRect().width) return Promise.resolve();
  const a = img.getBoundingClientRect(), b = destino.getBoundingClientRect();
  const lado = Math.min(140, Math.max(70, a.width * .6));
  const x0 = a.left + a.width / 2 - lado / 2, y0 = a.top + a.height / 2 - lado / 2;
  const dx = b.left + b.width / 2 - (x0 + lado / 2), dy = b.top + b.height / 2 - (y0 + lado / 2);
  const f = document.createElement("div");
  f.className = "vuelo";
  f.style.cssText = `left:${x0}px;top:${y0}px;width:${lado}px;height:${lado}px;background-image:url('${(src || img.currentSrc || img.src).replace(/'/g, "%27")}')`;
  document.body.append(f);
  const anim = f.animate([
    { transform: "translate(0,0) scale(1)", opacity: 1 },
    { transform: `translate(${dx * .45}px,${dy * .45 - 90}px) scale(.62)`, opacity: 1, offset: .45 },
    { transform: `translate(${dx}px,${dy}px) scale(.12)`, opacity: .35 },
  ], { duration: 720, easing: "cubic-bezier(.45,.05,.3,1)" });
  return new Promise(ok => anim.onfinish = () => {
    f.remove();
    destino.classList.remove("rebote"); void destino.offsetWidth; destino.classList.add("rebote");
    setTimeout(ok, 160);
  });
}
// el artículo se desliza hacia afuera antes de quitarse
function salir(boton, fin) {
  const el = boton.closest(".item");
  if (!el || sinMovimiento()) return fin();
  el.style.height = el.offsetHeight + "px";
  el.classList.add("saliendo");
  setTimeout(fin, 320);
}

export function abrirCarrito(v) {
  if (location.pathname.startsWith("/carrito")) return;
  const c = $("#carrito"); if (!c) return;
  if (v && !c.classList.contains("abierto")) { c.classList.add("animar"); clearTimeout(c._t); c._t = setTimeout(() => c.classList.remove("animar"), 1200); }
  c.classList.toggle("abierto", v); $("#velo")?.classList.toggle("abierto", v);
}
let tA;
export function aviso(t) {
  const el = $("#toast"); if (!el) return;
  el.textContent = t; el.classList.add("ver"); clearTimeout(tA); tA = setTimeout(() => el.classList.remove("ver"), 2000);
}

let obs;
// Animaciones de aparición: títulos, tarjetas (en cascada), categorías, servicios, pie de página…
const SEL_ANIM = ".sec-cab, .cab-pag .contenedor > *, .rejilla > *, .circulos > *, .circulo, .servicio, .promo-tarjeta, .video-tarj, .llegar-txt > *, .llegar-medio, .dos-col > *, .pie-col, .pie > .contenedor > div > *, .legal-indice, .pagina-texto > *";
export function animar(raiz = document) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const grupos = new Map();
  raiz.querySelectorAll(SEL_ANIM).forEach(el => {
    if (el.classList.contains("anim") || el.closest(".carrito, .modal-video, .promo-velo, .diapo")) return;
    el.classList.add("rev", "anim");
    if (el.matches(".prod-foto, .rejilla > *")) el.classList.add("anim-foto");
    const p = el.parentElement; const k = (grupos.get(p) || 0); grupos.set(p, k + 1);
    el.style.setProperty("--d", `${Math.min(k, 8) * 85}ms`);
  });
  observar();
}
export function observar() {
  if (!("IntersectionObserver" in window)) return $$(".rev").forEach(e => e.classList.add("ver"));
  obs ||= new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("ver"); obs.unobserve(e.target); } }), { rootMargin: "0px 0px -30px" });
  $$(".rev:not(.ver)").forEach(e => obs.observe(e));
}

export const ICONO_WA = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1s-.5-.1-.7.1-.8 1-.9 1.2-.3.2-.6.1a8 8 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6a1.1 1.1 0 0 0-.8.4 3.4 3.4 0 0 0-1 2.5 5.9 5.9 0 0 0 1.2 3.1 13.4 13.4 0 0 0 5.2 4.6c1.9.8 2.7.9 3.6.7a3.1 3.1 0 0 0 2-1.4 2.5 2.5 0 0 0 .2-1.4c-.1-.2-.3-.3-.6-.4ZM12 21.8a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4a9.8 9.8 0 1 1 8.3 4.6Zm8.4-18.2A11.8 11.8 0 0 0 1.8 17.8L.1 24l6.3-1.7a11.8 11.8 0 0 0 5.6 1.4A11.8 11.8 0 0 0 20.4 3.6Z"/></svg>`;

/* ---------- arranque común ---------- */
export async function iniciar() {
  // encabezado compacto al bajar y animaciones de aparición
  const cab = document.querySelector(".cab");
  if (cab) { const f = () => cab.classList.toggle("bajo", scrollY > 40); addEventListener("scroll", f, { passive: true }); f(); }
  document.documentElement.classList.add("listo");
  requestAnimationFrame(() => animar());
  $(".hamb")?.addEventListener("click", () => $(".nav").classList.toggle("abierto"));
  $$(".buscador").forEach(f => f.addEventListener("submit", e => { e.preventDefault(); const q = $("input", f).value.trim(); location.href = "/tienda" + (q ? "?q=" + encodeURIComponent(q) : ""); }));
  $$("[data-anio]").forEach(e => e.textContent = new Date().getFullYear());
  montarCarrito(); observar();
  const a = await ajustes();
  $$("[data-anuncio]").forEach(e => { if (a.anuncio) e.textContent = a.anuncio; else e.remove(); });
  $$("[data-direccion]").forEach(e => e.textContent = a.direccion);
  $$("[data-horario]").forEach(e => e.textContent = a.horario);
  $$("[data-wa]").forEach(el => { el.href = waUrl(a.whatsapp, el.dataset.wa || "¡Hola Joyería Yireth! Quiero información ✨"); el.target = "_blank"; el.rel = "noopener"; });
  ventanaPromo();
  document.body.insertAdjacentHTML("beforeend", `<a class="wa-flot" href="${waUrl(a.whatsapp, "¡Hola Joyería Yireth! Quiero información ✨")}" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp">${ICONO_WA}</a>`);
  return a;
}
