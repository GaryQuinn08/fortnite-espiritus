'use strict';

const $ = (id) => document.getElementById(id);
const MAX_LEVEL = 5;
const apiBase = 'https://prod.api-fortnite.com';
const storageKey = 'fortnite-espiritus.manual.v1';
const sample = [
  ['Espíritu de Agua', 'Base', 'C7 · T3', true, 3, 50, false],
  ['Espíritu de Fuego', 'Dorada', 'C7 · T3', true, 5, null, false],
  ['Espíritu de Tierra', 'Base', 'C7 · T3', true, 5, null, true],
  ['Halfpeel’d', 'Base', 'C7 · T5', true, 2, 25, false],
  ['Re-Pete', 'Base', 'C7 · T5', false, null, null, false],
  ['Espíritu de Pato', 'Base', 'C7 · T3', false, null, null, false],
].map(([name, variant, season, owned, level, percent, mastered], id) =>
  ({ id: String(id), name, variant, season, owned, level, percent, mastered }));

let mode = 'demo';
let records = sample;
let manualRecords = [];
let editId = null;
let lookupController;
let liveLabel = '';
try {
  const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(stored)) manualRecords = stored;
} catch {
  // A fresh register is available even when storage is blocked or unreadable.
}

const statusMatches = {
  owned: (row) => row.owned,
  maxed: (row) => row.owned && row.level === MAX_LEVEL,
  mastered: (row) => row.mastered,
  missing: (row) => !row.owned,
};

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function normalized(text) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function renderCard(row) {
  const article = node('article', undefined, 'card');
  const head = node('div', undefined, 'card-head');
  const tile = node('span', row.mastered ? '★' : '✦', 'tile');
  tile.setAttribute('aria-hidden', 'true');
  if (row.image) {
    const image = node('img');
    image.alt = '';
    image.loading = 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = row.image;
    tile.append(image);
  }
  const info = node('div');
  info.append(node('h3', row.name), node('p', [row.variant, row.season].filter(Boolean).join(' · '), 'meta'));
  head.append(tile, info);
  article.append(head);

  const line = node('p', undefined, 'progress-label');
  const level = !row.owned ? 'Por conseguir' : row.level === null ? 'Nivel desconocido' : `Nivel ${row.level}`;
  let detail = row.owned ? 'Avance desconocido' : '';
  if (row.level === MAX_LEVEL) detail = 'Maestría pendiente';
  if (row.percent !== null) detail = `${row.percent} % al nivel ${row.level + 1}`;
  if (row.mastered) detail = 'Dominado';
  line.append(node('strong', level), node('span', detail));
  article.append(line);
  if (row.owned && (row.percent !== null || row.level === MAX_LEVEL)) {
    const progress = node('progress');
    progress.max = 100;
    progress.value = row.level === MAX_LEVEL ? 100 : row.percent;
    progress.setAttribute('aria-label', row.level === MAX_LEVEL ? 'Nivel máximo' : 'Avance al siguiente nivel');
    article.append(progress);
  }
  if (mode === 'manual') {
    const edit = node('button', 'Editar', 'text-button card-edit');
    edit.type = 'button';
    edit.setAttribute('aria-label', `Editar ${row.name}`);
    edit.addEventListener('click', () => openEditor(row));
    article.append(edit);
  }
  return article;
}

function render() {
  const season = $('season').value;
  const rows = season ? records.filter((row) => row.season === season) : [...new Map(records.map((row) => [row.id, row])).values()];
  const counts = Object.fromEntries(Object.entries(statusMatches).map(([key, predicate]) =>
    [key, rows.filter(predicate).length]));
  $('owned').textContent = `${counts.owned} / ${rows.length}`;
  for (const key of ['maxed', 'mastered', 'missing']) $(key).textContent = counts[key];

  const query = normalized($('search').value.trim());
  const filter = statusMatches[$('status').value];
  const visible = rows.filter((row) => (!filter || filter(row)) &&
    normalized(`${row.name} ${row.family || ''} ${row.variant}`).includes(query));
  $('result-count').textContent = `${visible.length} ${visible.length === 1 ? 'resultado' : 'resultados'}`;
  const empty = records.length ? 'No hay espíritus que coincidan con estos filtros.' : 'Añade un espíritu para empezar tu registro en este navegador.';
  $('sprites').replaceChildren(...(visible.length ? visible.map(renderCard) : [node('p', empty, 'empty')]));
}

function selectMode(nextMode, nextRecords, label, resetFilters = true) {
  mode = nextMode;
  records = nextRecords;
  if (nextMode === 'live') liveLabel = label;
  const previousSeason = resetFilters ? '' : $('season').value;
  const seasons = [...new Set(records.map((row) => row.season).filter(Boolean))];
  $('season').replaceChildren(new Option('Todas', ''), ...seasons.map((name) => new Option(name, name)));
  $('season').value = seasons.includes(previousSeason) ? previousSeason : '';
  if (resetFilters) {
    $('search').value = '';
    $('status').value = '';
  }
  $('source-label').textContent = {
    demo: 'Vista de ejemplo · estos datos son ilustrativos',
    manual: 'Mi registro manual · guardado en este navegador',
    live: liveLabel,
  }[mode];
  $('demo').hidden = mode === 'demo';
  $('add').hidden = mode !== 'manual';
  render();
}

const editor = $('editor');
const editForm = $('edit-form');
const field = (name) => editForm.elements.namedItem(name);

function syncEditor() {
  const owned = field('state').value === 'owned';
  field('level').disabled = !owned;
  field('percent').disabled = !owned || ['', String(MAX_LEVEL)].includes(field('level').value);
}

function openEditor(row) {
  editId = row?.id || null;
  editForm.reset();
  $('edit-status').textContent = '';
  $('editor-title').textContent = row ? 'Editar espíritu' : 'Añadir espíritu';
  $('remove').hidden = !row;
  if (row) {
    for (const key of ['name', 'season', 'variant', 'level', 'percent']) field(key).value = row[key] ?? '';
    field('state').value = row.mastered ? 'mastered' : row.owned ? 'owned' : 'missing';
  }
  syncEditor();
  editor.showModal();
}

function saveRecords(nextRecords) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextRecords));
  } catch {
    $('edit-status').textContent = 'El navegador no permite guardar el registro. Revisa su configuración de almacenamiento.';
    return;
  }
  manualRecords = nextRecords;
  editor.close();
  selectMode('manual', manualRecords, '', false);
  $('add').focus();
}

editForm.addEventListener('input', syncEditor);
editForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = field('name').value.trim();
  if (!name) {
    $('edit-status').textContent = 'Escribe el nombre del espíritu.';
    field('name').focus();
    return;
  }
  const state = field('state').value;
  const row = {
    id: editId || crypto.randomUUID(),
    name,
    season: field('season').value.trim(),
    variant: field('variant').value.trim() || 'Base',
    owned: state !== 'missing',
    mastered: state === 'mastered',
    level: state === 'mastered' ? MAX_LEVEL : field('level').disabled ? null : Number(field('level').value) || null,
    percent: field('percent').disabled || field('percent').value === '' ? null : field('percent').valueAsNumber,
  };
  saveRecords(editId ? manualRecords.map((old) => old.id === editId ? row : old) : [...manualRecords, row]);
});
$('remove').addEventListener('click', () => saveRecords(manualRecords.filter((row) => row.id !== editId)));

function calculateProgress(xp, curve) {
  if (!Number.isFinite(xp) || xp < 0 || !Array.isArray(curve)) return { level: null, percent: null };
  const thresholds = curve.filter((item) => Number.isInteger(item.level) && item.level >= 1 &&
    item.level <= MAX_LEVEL && Number.isFinite(item.xp)).sort((a, b) => a.level - b.level);
  if (thresholds[0]?.level === 2) thresholds.unshift({ level: 1, xp: 0 });
  const valid = thresholds.length === MAX_LEVEL && thresholds.every((item, index) =>
    item.level === index + 1 && (index === 0 || item.xp > thresholds[index - 1].xp));
  if (!valid) return { level: null, percent: null };
  const nextIndex = thresholds.findIndex((item) => item.xp > xp);
  if (nextIndex === -1) return { level: MAX_LEVEL, percent: null };
  if (nextIndex === 0) return { level: 1, percent: 0 };
  const from = thresholds[nextIndex - 1];
  const to = thresholds[nextIndex];
  return { level: from.level, percent: Math.floor(100 * (xp - from.xp) / (to.xp - from.xp)) };
}

function safeImage(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function flattenCollection(collection, catalogs) {
  const seasonName = { '41': 'C7 · T3', '42': 'C7 · T4', '43': 'C7 · T5' };
  const rows = new Map();
  for (const version of collection.versions) {
    const number = String(version.gameVersion);
    const season = seasonName[number.split('.')[0]] || `Versión ${number}`;
    const curve = catalogs.get(number)?.levelUpCurve;
    for (const family of version.sprites || []) {
      for (const variant of family.variants || []) {
        const key = `${season}/${variant.id}`;
        if (!variant.id || rows.has(key)) continue;
        const mastered = variant.mastered === true;
        const owned = variant.owned === true || mastered;
        const progress = owned ? calculateProgress(variant.xp, curve) : { level: null, percent: null };
        if (mastered && progress.level === null) progress.level = MAX_LEVEL;
        rows.set(key, {
          ...progress, id: variant.id, name: variant.name || family.name || variant.id,
          family: family.name, variant: variant.variant || 'Base', season, owned, mastered,
          image: safeImage(variant.images?.icon || family.images?.icon),
        });
      }
    }
  }
  return [...rows.values()].reverse();
}

class ApiError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

async function request(path, { key, token, body, signal }) {
  const headers = { 'x-api-key': key };
  if (token) headers['x-fortnite-token'] = token;
  if (body) headers['Content-Type'] = 'application/json';
  const result = await fetch(apiBase + path, {
    method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined,
    headers, credentials: 'omit', cache: 'no-store', redirect: 'error', signal,
  });
  if (!result.ok) throw new ApiError(result.status);
  return { status: result.status, data: await result.json() };
}

const account = $('account');
const lookupForm = $('lookup');
const setRequestStatus = (value) => { $('request-status').textContent = value; };

function busy(isBusy) {
  for (const id of ['key', 'username', 'epic', 'public']) $(id).disabled = isBusy;
}

function resetLookup() {
  lookupController?.abort();
  lookupController = undefined;
  lookupForm.reset();
  $('epic-link').removeAttribute('href');
  $('device-code').textContent = '';
  $('verification').hidden = true;
  setRequestStatus('');
  busy(false);
}

function userMessage(error, kind) {
  if (error.status === 401) return 'La clave no es válida o la sesión de Epic caducó.';
  if (error.status === 403) return 'La clave necesita acceso Pro para consultar esta colección.';
  if (error.status === 404 && kind === 'public') return 'No hay una colección compartida con ese nombre.';
  if (error.status === 429) return 'El proveedor recibió demasiadas solicitudes. Intenta de nuevo en unos minutos.';
  if (error instanceof TypeError) return 'No se pudo conectar con el proveedor de datos.';
  return error instanceof ApiError ? 'El proveedor no pudo completar la consulta.' : error.message;
}

function delay(ms, signal) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

async function epicToken(options) {
  const { data: start } = await request('/api/v1/oauth/get-token', options);
  const urlValue = start.verificationUriComplete || start.verification_uri_complete ||
    start.verificationUrl || start.url || start.verificationUri || start.verification_uri;
  if (!start.flowId || !urlValue) throw new Error('El proveedor no devolvió un enlace de verificación.');
  const verification = new URL(urlValue);
  if (verification.protocol !== 'https:' || verification.username || verification.password ||
    !['epicgames.com', 'www.epicgames.com', 'accounts.epicgames.com'].includes(verification.hostname)) {
    throw new Error('El enlace de verificación no pertenece a Epic Games.');
  }
  $('epic-link').href = verification.href;
  const userCode = start.userCode || start.user_code;
  $('device-code').textContent = userCode ? `Código de vinculación: ${userCode}` : '';
  $('verification').hidden = false;
  setRequestStatus('Abre Epic Games y autoriza la consulta. La página se actualizará cuando termines.');
  const expiry = Date.now() + 10 * 60 * 1000;
  let interval = 5500;
  while (Date.now() < expiry) {
    await delay(interval, options.signal);
    options.signal.throwIfAborted();
    try {
      const { status, data } = await request('/api/v1/oauth/complete', { ...options, body: { flowId: start.flowId } });
      if (status === 202) continue;
      const token = data.accessToken || data.access_token || data.token?.accessToken ||
        data.token?.access_token || (typeof data.token === 'string' ? data.token : '');
      if (typeof token === 'string' && token) return token;
      throw new Error('El proveedor no devolvió una sesión de Fortnite.');
    } catch (error) {
      if (error.status !== 429) throw error;
      interval += 5000;
    }
  }
  throw new Error('La autorización caducó. Vuelve a iniciar la consulta.');
}

async function lookup(kind) {
  if (lookupController || !$('key').reportValidity()) return;
  const username = $('username').value.trim();
  if (kind === 'public' && !username) {
    setRequestStatus('Escribe el nombre de Epic de la colección compartida.');
    $('username').focus();
    return;
  }
  const controller = new AbortController();
  const signal = controller.signal;
  const options = { key: $('key').value.trim(), signal };
  lookupController = controller;
  busy(true);
  setRequestStatus('Conectando con el proveedor de datos…');
  try {
    const collection = kind === 'epic'
      ? (await request('/api/v2/sprites/collection/all', { ...options, token: await epicToken(options) })).data
      : (await request(`/api/v2/sprites/collection/shared/${encodeURIComponent(username)}`, options)).data.collection;
    if (!Array.isArray(collection?.versions)) throw new Error('El proveedor devolvió una colección que no se puede leer.');
    $('verification').hidden = true;
    setRequestStatus('Cargando los niveles y el progreso…');
    const versions = [...new Set(collection.versions.map((item) => item.gameVersion).filter(Boolean))];
    const results = await Promise.allSettled(versions.map(async (version) => [String(version),
      (await request(`/api/v2/sprites?version=${encodeURIComponent(version)}`, options)).data]));
    signal.throwIfAborted();
    const catalogs = new Map(results.filter((item) => item.status === 'fulfilled').map((item) => item.value));
    const rows = flattenCollection(collection, catalogs);
    const name = collection.displayName || username || 'Mi colección';
    const limited = catalogs.size < versions.length ? ' · Algunos niveles no están disponibles' : '';
    selectMode('live', rows, `${name} · ${kind === 'epic' ? 'Cuenta de Epic' : 'Colección compartida'}${limited}`);
    resetLookup();
    account.close();
  } catch (error) {
    if (!signal.aborted) {
      $('verification').hidden = true;
      $('epic-link').removeAttribute('href');
      setRequestStatus(userMessage(error, kind));
    }
  } finally {
    if (lookupController === controller) {
      lookupController = undefined;
      busy(false);
    }
  }
}

for (const id of ['source', 'connect']) $(id).addEventListener('click', () => account.showModal());
account.addEventListener('close', resetLookup);
$('epic').addEventListener('click', () => lookup('epic'));
lookupForm.addEventListener('submit', (event) => {
  event.preventDefault();
  lookup('public');
});
for (const dialog of [account, editor]) dialog.querySelector('.close').addEventListener('click', () => dialog.close());
$('manual').addEventListener('click', () => {
  selectMode('manual', manualRecords);
  $('collection-title').scrollIntoView({ block: 'start' });
  $('add').focus({ preventScroll: true });
});
$('demo').addEventListener('click', () => selectMode('demo', sample));
$('add').addEventListener('click', () => openEditor());
$('search').addEventListener('input', render);
for (const id of ['season', 'status']) $(id).addEventListener('change', render);
selectMode(manualRecords.length ? 'manual' : 'demo', manualRecords.length ? manualRecords : sample);
