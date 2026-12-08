const map = L.map('map').setView([40.252166, -111.643902], 13);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', minZoom: 0, maxZoom: 19 }).addTo(map);
L.control.scale({ position: 'bottomleft', metric: true, imperial: true }).addTo(map);
let markers = new Map(), selected = null, addMode = false, pendingLocation = null, placementMarker = null;
const markerGroup = L.markerClusterGroup({
  showCoverageOnHover: false,
  maxClusterRadius: 48,
  animate: false,
  animateAddingMarkers: false,
  zoomToBoundsOnClick: false,
  spiderfyOnMaxZoom: false,
  iconCreateFunction(cluster) {
    const count = cluster.getChildCount();
    const size = count < 10 ? 42 : count < 100 ? 48 : 54;
    return L.divIcon({
      className: 'fountain-cluster',
      html: `<span><img src="${iconUrl}" alt=""><b>${count}</b></span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2]
    });
  }
});
markerGroup.on('clusterclick', event => {
  const cluster = event.layer;
  const nextZoom = Math.min(map.getZoom() + 2, map.getMaxZoom());
  map.flyTo(cluster.getLatLng(), nextZoom, { animate: true, duration: 0.55, easeLinearity: 0.35 });
});
map.addLayer(markerGroup);
const makeIcon = rating => {
  const color = rating == null ? '#9ca3af' : rating >= 4.5 ? '#075985' : rating >= 3.5 ? '#0369a1' : rating >= 2.5 ? '#0284c7' : '#7dd3fc';
  return L.divIcon({ className: 'fountain-marker', html: `<span style="--marker-color:${color}"><img src="${iconUrl}" alt=""></span>`, iconSize: [42, 48], iconAnchor: [21, 47] });
};
function addMarker(f) {
  const marker = L.marker([f.lat, f.lng], { icon: makeIcon(f.average_rating) }).on('click', () => openFountain(f));
  markerGroup.addLayer(marker);
  markers.set(f.id, marker);
}
fetch('/api/fountains').then(r => r.json()).then(items => items.forEach(addMarker)).catch(console.error);
map.locate({ setView: true, maxZoom: 15, timeout: 10000 });

L.Control.LocateMe = L.Control.extend({ onAdd() { const b=L.DomUtil.create('button','locate-control'); b.type='button'; b.setAttribute('aria-label','Show my location'); b.title='Show my location'; b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg>'; L.DomEvent.on(b,'click',e=>{L.DomEvent.stop(e);map.locate({setView:true,maxZoom:17});}); return b; } });
new L.Control.LocateMe({ position: 'bottomright' }).addTo(map);
map.on('locationerror', e => alert(`Could not find your location: ${e.message}`));
document.getElementById('addFountain').addEventListener('click', () => {
  if (selected) return;
  beginAddMode();
});
function beginAddMode() {
  if (selected) return;
  addMode = true; document.body.classList.add('add-mode');
  document.getElementById('modeBanner').hidden = false; document.getElementById('addPanel').hidden = false;
  document.getElementById('addCoords').textContent = 'Tap the map to choose a spot';
  pendingLocation = null;
  const panel = document.getElementById('addPanel');
  panel.classList.remove('expanded');
  panel.classList.add('minimized');
}
function stopAdd() { addMode = false; pendingLocation=null; placementMarker?.remove(); placementMarker=null; document.body.classList.remove('add-mode'); document.getElementById('modeBanner').hidden = true; document.getElementById('addPanel').hidden = true; }
document.getElementById('cancelAddMode').addEventListener('click', stopAdd);
document.getElementById('closeAddPanel').addEventListener('click', stopAdd);
map.on('click', async e => {
  if (!addMode) return;
  pendingLocation=e.latlng; document.getElementById('addCoords').textContent=`${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`;
  if (placementMarker) placementMarker.setLatLng(e.latlng);
  else placementMarker = L.marker(e.latlng, { icon: makeIcon(null), interactive: false, zIndexOffset: 1000 }).addTo(map);
  framePlacementLocation(e.latlng);
});
function framePlacementLocation(latlng) {
  if (!window.matchMedia('(max-width: 768px)').matches) return;
  const point = map.latLngToContainerPoint(latlng);
  const targetX = map.getSize().x / 2;
  const targetY = map.getSize().y * 0.25;
  map.panBy([point.x - targetX, point.y - targetY], { animate: true, duration: 0.35 });
}

// On phones, a long press on an open map area starts the add flow. Markers and map controls
// are excluded so long-pressing them does not unexpectedly open the form.
if (L.Browser.touch) {
  let pressTimer = null, pressOrigin = null, longPressFired = false;
  const mapElement = map.getContainer();
  mapElement.addEventListener('touchstart', event => {
    if (event.touches.length !== 1 || event.target.closest('.leaflet-marker-icon, .leaflet-control, .map-actions, .add-panel, .sidebar')) return;
    if (selected) return;
    const touch = event.touches[0];
    pressOrigin = { x: touch.clientX, y: touch.clientY };
    longPressFired = false;
    pressTimer = window.setTimeout(() => {
      const point = L.point(pressOrigin.x, pressOrigin.y);
      const latlng = map.containerPointToLatLng(point);
      longPressFired = true;
      beginAddMode();
      pendingLocation = latlng;
      placementMarker?.remove();
      placementMarker = L.marker(latlng, { icon: makeIcon(null), interactive: false, zIndexOffset: 1000 }).addTo(map);
      framePlacementLocation(latlng);
      document.getElementById('addCoords').textContent = `${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}`;
      document.getElementById('addPanel').classList.remove('expanded');
      document.getElementById('addPanel').classList.add('minimized');
      if (navigator.vibrate) navigator.vibrate(25);
    }, 600);
  }, { passive: false });
  const cancelPress = () => { window.clearTimeout(pressTimer); };
  mapElement.addEventListener('touchmove', event => {
    if (!pressOrigin || !event.touches.length) return;
    const touch = event.touches[0];
    if (Math.hypot(touch.clientX - pressOrigin.x, touch.clientY - pressOrigin.y) > 12) cancelPress();
  }, { passive: true });
  mapElement.addEventListener('touchend', cancelPress, { passive: true });
  mapElement.addEventListener('touchcancel', cancelPress, { passive: true });
  mapElement.addEventListener('click', event => {
    if (longPressFired) { event.stopPropagation(); longPressFired = false; }
  }, true);
}
document.getElementById('createFountainForm').addEventListener('submit', async e => {
  e.preventDefault(); const error=document.getElementById('createFountainError'); error.hidden=true;
  if (!pendingLocation) { error.textContent='Tap the map to choose a location.'; error.hidden=false; return; }
  const data = new FormData(); data.append('name', document.getElementById('newFountainName').value.trim()); data.append('description', document.getElementById('newFountainDescription').value); data.append('lat', pendingLocation.lat); data.append('lng', pendingLocation.lng);
  const file = document.getElementById('newFountainPhoto').files[0]; if (file) data.append('photo', file);
  const initialScore = Number(document.querySelector('.new-fountain-star.active')?.dataset.value || 0);
  const initialComment = document.getElementById('newFountainComment').value.trim();
  try {
    const response = await fetch('/api/fountains', { method: 'POST', body: data });
    const payload = await response.text();
    let f;
    try { f = JSON.parse(payload); }
    catch { throw Error(`Server returned an unexpected response (${response.status}). Check the Flask server log.`); }
    if (!response.ok) throw Error(f.error || `Could not save fountain (${response.status})`);
    if (initialScore) {
      const ratingResponse = await fetch(`/api/fountains/${f.id}/ratings`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: initialScore, comment: initialComment })
      });
      const rated = await ratingResponse.json();
      if (!ratingResponse.ok) throw Error(rated.error || 'Fountain saved, but its initial rating could not be saved.');
      f = rated;
    }
    addMarker(f); e.target.reset(); stopAdd(); placementMarker?.remove(); placementMarker=null;
    document.querySelectorAll('.new-fountain-star').forEach(item => { item.classList.remove('active'); item.textContent='☆'; });
  } catch (err) { error.textContent=err.message; error.hidden=false; }
});
document.querySelectorAll('.new-fountain-star').forEach(star => star.addEventListener('click', () => {
  const score = Number(star.dataset.value);
  document.querySelectorAll('.new-fountain-star').forEach(item => {
    item.textContent = Number(item.dataset.value) <= score ? '★' : '☆';
    item.classList.toggle('active', item === star);
  });
}));

async function openFountain(f) {
  selected = f;
  const detailPanel = document.getElementById('sidebar');
  detailPanel.classList.add('open');
  detailPanel.classList.remove('expanded', 'minimized');
  document.getElementById('sidebar').setAttribute('aria-hidden', 'false');
  const size = map.getSize();
  const visibleHeight = window.matchMedia('(max-width: 768px)').matches ? size.y * 0.5 : size.y;
  const target = L.point(size.x / 2, visibleHeight / 2);
  const current = map.latLngToContainerPoint([f.lat, f.lng]);
  map.panBy(current.subtract(target), { animate: true, duration: 0.4 });
  document.getElementById('fountainName').textContent = f.name;
  document.getElementById('fountainDescription').textContent = f.description || '';
  document.getElementById('compactRating').textContent = f.average_rating == null ? 'Not rated' : `★ ${f.average_rating} (${f.rating_count})`;
  const photoWrap = document.getElementById('photoWrap');
  if (f.photo_url) { document.getElementById('fountainPhoto').src = f.photo_url; photoWrap.hidden = false; }
  else photoWrap.hidden = true;
  document.getElementById('avgText').textContent = f.average_rating == null ? 'No ratings yet' : `${f.average_rating} (${f.rating_count} reviews)`;
  document.getElementById('avgStars').textContent = f.average_rating == null ? '' : '★'.repeat(Math.round(f.average_rating)) + '☆'.repeat(5 - Math.round(f.average_rating));
  const list = await fetch(`/api/fountains/${f.id}`).then(r => r.json());
  document.getElementById('commentsList').replaceChildren(...list.map(item => { const li = document.createElement('li'); li.className='comment'; li.textContent = `★ ${item.score}${item.comment ? ` — ${item.comment}` : ''}`; return li; }));
}
document.getElementById('closeSidebar').addEventListener('click', () => { selected=null; document.getElementById('sidebar').classList.remove('open'); document.getElementById('sidebar').setAttribute('aria-hidden', 'true'); });
document.getElementById('fountainPhotoUpload').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file || !selected) return;
  const body = new FormData(); body.append('photo', file);
  try {
    const response = await fetch(`/api/fountains/${selected.id}/photo`, { method: 'POST', body });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not upload photo');
    selected = result;
    const image = document.getElementById('fountainPhoto');
    image.src = `${result.photo_url}?v=${Date.now()}`;
    document.getElementById('photoWrap').hidden = false;
  } catch (error) { alert(error.message); }
  event.target.value = '';
});
document.getElementById('showRatingForm').addEventListener('click', () => {
  const form = document.getElementById('ratingForm');
  form.hidden = false;
  form.scrollIntoView({ behavior: 'smooth', block: 'end' });
  document.querySelector('.sidebar-body').scrollTo({ top: document.querySelector('.sidebar-body').scrollHeight, behavior: 'smooth' });
});
document.getElementById('deleteFountain').addEventListener('click', async () => {
  if (!selected || !confirm(`Remove “${selected.name}” and its reviews?`)) return;
  const response = await fetch(`/api/fountains/${selected.id}`, { method: 'DELETE' });
  if (!response.ok) { alert('Could not remove fountain.'); return; }
  markerGroup.removeLayer(markers.get(selected.id)); markers.delete(selected.id); selected = null;
  document.getElementById('sidebar').classList.remove('open');
});

let chosenRating = 0;
const stars = [...document.querySelectorAll('.star')];
stars.forEach(star => star.addEventListener('click', () => { chosenRating = Number(star.dataset.value); stars.forEach(s => s.textContent = Number(s.dataset.value) <= chosenRating ? '★' : '☆'); }));
document.getElementById('ratingForm').addEventListener('submit', async e => {
  e.preventDefault(); if (!selected || !chosenRating) { alert('Choose a star rating first.'); return; }
  const response = await fetch(`/api/fountains/${selected.id}/ratings`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({score: chosenRating, comment: document.getElementById('commentInput').value}) });
  if (!response.ok) { alert('Could not submit review.'); return; }
  selected = await response.json(); markers.get(selected.id)?.setIcon(makeIcon(selected.average_rating)); openFountain(selected); e.target.reset(); chosenRating = 0; stars.forEach(s => s.textContent = '☆'); e.target.hidden = true;
});

// Swipe the top handle/header of either phone sheet to change its snap size.
const detailSheet = document.getElementById('sidebar');
const addSheet = document.getElementById('addPanel');
function enableSheetGestures(sheet, isDetails) {
  let startY = null;
  sheet.addEventListener('touchstart', event => {
    if (window.matchMedia('(min-width: 769px)').matches || !event.touches.length) return;
    if (!event.target.closest('.sidebar-header, .sheet-handle')) return;
    startY = event.touches[0].clientY;
  }, { passive: true });
  sheet.addEventListener('touchend', event => {
    if (startY === null || !event.changedTouches.length) return;
    const delta = event.changedTouches[0].clientY - startY;
    if (delta < -35) { sheet.classList.remove('minimized'); sheet.classList.add('expanded'); }
    else if (delta > 35) {
      if (sheet.classList.contains('expanded')) { sheet.classList.remove('expanded'); }
      else if (isDetails && !sheet.classList.contains('minimized')) { sheet.classList.add('minimized'); }
      else if (isDetails) { sheet.classList.remove('open', 'minimized'); sheet.setAttribute('aria-hidden', 'true'); selected = null; }
      else stopAdd();
    }
    startY = null;
  }, { passive: true });
}
enableSheetGestures(detailSheet, true);
enableSheetGestures(addSheet, false);
