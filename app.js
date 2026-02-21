/* app.js slimmed down: data loading and utilities have been moved to dataLoader.js and utils.js */

/* Tombstones: removed large/in-line data handling and helper functions moved to modules */
// removed const DATA_URL = './data.txt' {}
// removed parseLine() {}
// removed loadData() {}
// removed populateGroupFilter() {}
// removed debounce() {}
// removed other helper functions {}

const el = id => document.getElementById(id);
const tbody = document.querySelector('#records tbody');
const searchEl = el('search');
const groupFilter = el('groupFilter');
const countEl = el('count');
const totalEl = el('total');
const clearBtn = el('clear');
const exportBtn = el('export');

let records = []; // filled by DataLoader
let groups = [];

/* formatting and rendering remain here, but use Utils for helpers */
function formatMoney(n){
  return Utils.formatMoney(n);
}

function render(list = records){
  tbody.innerHTML = '';

  // normalize list and guard against undefined items
  if(!Array.isArray(list)) list = Array.isArray(records) ? records : [];
  if(list.length === 0){
    tbody.innerHTML = `<tr><td colspan="4">No hay resultados</td></tr>`;
    countEl.textContent = 'Registros: 0';
    totalEl.textContent = 'Total costo: $0.00';
    return;
  }

  const frag = document.createDocumentFragment();
  let total = 0;
  list.forEach(r=>{
    // guard against malformed entries
    if(!r) return;
    const code = r.code || '';
    const desc = r.desc || '';
    const group = r.group || '';
    const costNum = (typeof r.cost === 'number' && isFinite(r.cost)) ? r.cost : (Number(r.cost) || 0);

    const tr = document.createElement('tr');
    const tdCode = document.createElement('td'); tdCode.textContent = code;
    const tdDesc = document.createElement('td'); tdDesc.textContent = desc;
    const tdGroup = document.createElement('td'); tdGroup.textContent = group;
    const tdCost = document.createElement('td'); tdCost.className = 'num'; tdCost.textContent = '$' + formatMoney(costNum);
    tr.appendChild(tdCode); tr.appendChild(tdDesc); tr.appendChild(tdGroup); tr.appendChild(tdCost);
    frag.appendChild(tr);
    total += costNum;
  });
  tbody.appendChild(frag);
  countEl.textContent = `Registros: ${list.length}`;
  totalEl.textContent = `Total costo: $${formatMoney(total)}`;
}

function applyFilters(){
  const q = searchEl.value.trim().toLowerCase();
  const group = groupFilter.value;
  const filtered = records.filter(r=>{
    if(group && r.group !== group) return false;
    if(!q) return true;
    return r.code.toLowerCase().includes(q) || r.desc.toLowerCase().includes(q) || r.group.toLowerCase().includes(q);
  });
  render(filtered);
}

function exportCSV(){
  // export only captured records (those with a saved systemExist) and include captured columns
  const headers = ['Código','Descripción','Grupo','Costo','Existencia sistema','Existencia física','Diferencia','Dif. Costo','Registro'];
  const rows = [headers];

  const captured = records.filter(r=> typeof r.systemExist !== 'undefined' && !isNaN(Number(r.systemExist)));
  captured.forEach(r=>{
    const codigo = r.code || '';
    const desc = r.desc || '';
    const group = r.group || '';
    const costoNum = (typeof r.cost === 'number' && isFinite(r.cost)) ? r.cost : (Number(r.cost) || 0);
    const costo = '$' + Utils.formatMoney(costoNum);
    const sys = (typeof r.systemExist !== 'undefined' && r.systemExist !== '') ? Utils.formatNumber(r.systemExist) : '';
    const phy = (typeof r.physicalExist !== 'undefined' && r.physicalExist !== '') ? Utils.formatNumber(r.physicalExist) : '';
    let diff = '';
    let diffCost = '';
    if(sys !== '' && phy !== ''){
      const d = Number((Number(r.physicalExist) || 0) - (Number(r.systemExist) || 0));
      diff = Utils.formatNumber(d);
      // calculate cost difference: d * costoNum
      const dc = d * costoNum;
      // format with currency; keep sign if negative
      diffCost = (dc === 0) ? '$0.00' : ((dc < 0) ? ('-$' + Utils.formatMoney(Math.abs(dc))) : ('$' + Utils.formatMoney(dc)));
    }
    const reg = r._registeredAt ? new Date(r._registeredAt).toLocaleString() : '';
    rows.push([codigo, desc, group, costo, sys, phy, diff, diffCost, reg]);
  });

  const csv = rows.map(r=>r.map(cell=>{
    const c = String(cell ?? '');
    if(c.includes(',')||c.includes('"')||c.includes('\n')) return `"${c.replace(/"/g,'""')}"`;
    return c;
  }).join(',')).join('\n');

  const blob = new Blob([csv],{type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'export_capturados.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* Render the list of captured items (records that have systemExist defined) as a table with columns.
   Adds an "Acciones" column with a lupa (view counts) button, and makes Código clickable to add extra units. */
function renderCapturedList(){
  const container = document.getElementById('capturedList');
  const tbodyCaptured = document.getElementById('capturedItemsBody');
  if(!container || !tbodyCaptured) return;
  const captured = records.filter(r => typeof r.systemExist !== 'undefined' && !isNaN(r.systemExist));
  tbodyCaptured.innerHTML = '';
  if(captured.length === 0){
    container.style.display = 'none';
    return;
  }
  container.style.display = 'block';
  const frag = document.createDocumentFragment();
  captured.forEach(r=>{
    // ensure each record has a simple counts history array
    if(!Array.isArray(r.counts)) r.counts = [];

    const tr = document.createElement('tr');

    // Código (clickable to add more units)
    const tdCode = document.createElement('td');
    tdCode.style.padding = '8px';
    tdCode.style.fontWeight = '700';
    tdCode.style.cursor = 'pointer';
    tdCode.title = 'Hacer click para agregar unidades (se suman al físico)';
    tdCode.textContent = r.code;
    // attach dataset code so click handler can identify record
    tdCode.dataset.code = r.code;

    const tdDesc = document.createElement('td');
    tdDesc.style.padding = '8px';
    tdDesc.textContent = r.desc;

    const tdSys = document.createElement('td');
    tdSys.style.padding = '8px';
    tdSys.style.textAlign = 'right';
    tdSys.textContent = (typeof r.systemExist !== 'undefined' && r.systemExist !== '') ? Utils.formatNumber(r.systemExist) : '-';

    const tdPhy = document.createElement('td');
    tdPhy.style.padding = '8px';
    tdPhy.style.textAlign = 'right';
    tdPhy.textContent = (typeof r.physicalExist !== 'undefined' && r.physicalExist !== '') ? Utils.formatNumber(r.physicalExist) : '-';

    // difference column (physical - system) — color red for faltante (negative), green for sobrante (positive)
    const tdDiff = document.createElement('td');
    tdDiff.style.padding = '8px';
    tdDiff.style.textAlign = 'right';
    let diffText = '-';
    // default color (inherit)
    tdDiff.style.color = '';
    let numericDiff = null;
    if(typeof r.systemExist !== 'undefined' && typeof r.physicalExist !== 'undefined' && !isNaN(Number(r.systemExist)) && !isNaN(Number(r.physicalExist))){
      const diff = Number(r.physicalExist) - Number(r.systemExist);
      numericDiff = diff;
      // format number with Utils
      diffText = Utils.formatNumber(diff);
      // color logic: negative = faltante (red), positive = sobrante (green), zero = default
      if(diff < 0){
        tdDiff.style.color = 'crimson';
        // ensure negative sign is visible
        if(!String(diffText).startsWith('-')) diffText = '-' + diffText;
      } else if(diff > 0){
        tdDiff.style.color = 'green';
      } else {
        tdDiff.style.color = '';
      }
    }
    tdDiff.textContent = diffText;

    // Dif. Costo column = (physical - system) * cost
    const tdDiffCost = document.createElement('td');
    tdDiffCost.style.padding = '8px';
    tdDiffCost.style.textAlign = 'right';
    tdDiffCost.style.fontWeight = '600';
    tdDiffCost.textContent = '-';

    if(numericDiff !== null && !isNaN(Number(r.cost))){
      const costNum = Number(r.cost) || 0;
      const diffCost = numericDiff * costNum;
      // colorize similarly to diff (negative cost in crimson, positive in green)
      if(diffCost < 0) tdDiffCost.style.color = 'crimson';
      else if(diffCost > 0) tdDiffCost.style.color = 'green';
      // format with sign and currency
      tdDiffCost.textContent = (diffCost < 0)
        ? ('-$' + Utils.formatMoney(Math.abs(diffCost)))
        : ('$' + Utils.formatMoney(diffCost));
    }

    // actions column: magnifier (lupa) to open counts modal
    const tdActions = document.createElement('td');
    tdActions.style.padding = '6px';
    tdActions.style.textAlign = 'center';

    // "Agregar" button: opens existencia directly at physical step to add physical counts
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.title = 'Agregar existencia física';
    addBtn.textContent = 'Agregar';
    addBtn.style.marginRight = '8px';
    addBtn.style.padding = '6px 8px';
    addBtn.style.borderRadius = '6px';
    addBtn.style.border = '1px solid rgba(0,0,0,0.08)';
    addBtn.style.background = '#fff';
    addBtn.style.cursor = 'pointer';
    addBtn.dataset.code = r.code;
    addBtn.dataset.action = 'add';
    tdActions.appendChild(addBtn);

    const lupaBtn = document.createElement('button');
    lupaBtn.type = 'button';
    lupaBtn.title = 'Ver historial de conteos';
    lupaBtn.style.border = '0';
    lupaBtn.style.background = 'transparent';
    lupaBtn.style.cursor = 'pointer';
    lupaBtn.style.fontSize = '16px';
    lupaBtn.dataset.code = r.code;
    lupaBtn.dataset.action = 'lupa'; // mark action
    // simple magnifier icon (SVG) for clarity
    lupaBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z" stroke="#333" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 21l-4.35-4.35" stroke="#333" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    tdActions.appendChild(lupaBtn);

    // Kardex button
    const kardexBtn = document.createElement('button');
    kardexBtn.type = 'button';
    kardexBtn.title = 'Abrir Kardex';
    kardexBtn.textContent = 'Kardex';
    kardexBtn.style.marginLeft = '8px';
    kardexBtn.style.padding = '6px 8px';
    kardexBtn.style.borderRadius = '6px';
    kardexBtn.style.border = '1px solid rgba(0,0,0,0.08)';
    kardexBtn.style.background = 'white';
    kardexBtn.style.cursor = 'pointer';
    kardexBtn.dataset.code = r.code;
    kardexBtn.dataset.action = 'kardex'; // mark action
    tdActions.appendChild(kardexBtn);

    tr.appendChild(tdCode);
    tr.appendChild(tdDesc);
    tr.appendChild(tdSys);
    tr.appendChild(tdPhy);
    tr.appendChild(tdDiff);
    tr.appendChild(tdDiffCost);
    tr.appendChild(tdActions);

    frag.appendChild(tr);
  });
  tbodyCaptured.appendChild(frag);
}

/* Click handler for the captured list: Código cell adds units, lupa button shows counts modal
   NOTE: add a dedicated delegated listener on the captured tbody to reliably catch "Agregar"
   clicks even when other document-level handlers or propagation quirks are present. */
(function(){
  // primary delegated listener on the captured items body for predictable handling
  const capBody = document.getElementById('capturedItemsBody');
  if(capBody){
    capBody.addEventListener('click', (ev)=>{
      const btn = ev.target.closest('button[data-action]');
      if(btn){
        ev.stopPropagation();
        const code = btn.dataset.code;
        const rec = records.find(r=>r.code === code);
        if(!rec) return;
        const action = btn.dataset.action;
        if(action === 'add'){
          // open existencia modal directly at physical input for this record and clear the physical input so user adds additional units
          openExistModal(rec, 2, true);
          return;
        }
        if(action === 'lupa'){
          openCountsModal(rec);
          return;
        }
        if(action === 'kardex'){
          openKardexModal(rec);
          return;
        }
      }

      // clicking a Código cell (td with data-code) should open existencia modal at physical step
      const codeCell = ev.target.closest('td[data-code]');
      if(codeCell && codeCell.closest('#capturedItemsBody')){
        ev.stopPropagation();
        const code = codeCell.dataset.code;
        const rec = records.find(r=>r.code === code);
        if(!rec) return;
        openExistModal(rec, 2);
        return;
      }
    }, {capture:false});
  }

  // keep a document-level fallback listener (preserves existing behavior for other UI areas)
  document.addEventListener('click', (e)=>{
    // clicking Código cell in captured list: open existencia modal at step 2 (physical) — do not use prompt
    const codeCell = e.target.closest('#capturedItemsBody td[data-code]');
    if(codeCell){
      e.stopPropagation();
      const code = codeCell.dataset.code;
      const rec = records.find(r=>r.code === code);
      if(!rec) return;
      // open the existencia modal directly at step 2 so the physical section is available
      openExistModal(rec, 2);
      return;
    }

    // action buttons in captured list: handle lupa (counts) and kardex explicitly using data-action
    const actionBtn = e.target.closest('#capturedItemsBody button[data-action]');
    if(actionBtn){
      e.stopPropagation();
      const code = actionBtn.dataset.code;
      const rec = records.find(r=>r.code === code);
      if(!rec) return;
      const action = actionBtn.dataset.action;
      if(action === 'add'){
        // open existencia modal directly at physical input for this record and clear the physical input so user adds additional units
        openExistModal(rec, 2, true);
        return;
      }
      if(action === 'lupa'){
        openCountsModal(rec);
        return;
      }
      if(action === 'kardex'){
        openKardexModal(rec);
        return;
      }
    }
  });
})();

/* Counts modal utilities */
const countsModal = document.getElementById('countsModal');
const countsBody = document.getElementById('countsBody');
const countsTitle = document.getElementById('countsTitle');
const countsClose = document.getElementById('countsClose');
// export button for counts modal
const countsExportBtn = document.getElementById('countsExport');

function openCountsModal(record){
  if(!countsModal) return;
  // expose current record code on modal dataset for delegated handlers
  countsModal.dataset.code = record.code || '';
  countsTitle.textContent = `Historial: ${record.code} — ${record.desc}`;
  countsBody.innerHTML = '';
  const entries = Array.isArray(record.counts) ? record.counts.slice().reverse() : [];
  if(entries.length === 0){
    countsBody.innerHTML = `<tr><td colspan="5" style="padding:8px">No hay registros de conteo</td></tr>`;
    countsModal.style.display = 'flex';
    return;
  }

  const frag = document.createDocumentFragment();
  // use reversed entries but remember original index by mapping to their position in record.counts
  // create an index map so clicking the status button can update the right entry
  entries.forEach((ent, idx)=>{
    const tr = document.createElement('tr');
    tr.dataset.idx = idx; // index within reversed array (0 = newest)
    const tdDate = document.createElement('td'); tdDate.style.padding='8px'; tdDate.textContent = new Date(ent.date).toLocaleString();
    const tdType = document.createElement('td'); tdType.style.padding='8px'; tdType.textContent = ent.type || '';
    const tdQty = document.createElement('td'); tdQty.style.padding='8px'; tdQty.style.textAlign='right'; tdQty.textContent = (typeof ent.qty !== 'undefined') ? Utils.formatNumber(ent.qty) : '';
    const tdNote = document.createElement('td'); tdNote.style.padding='8px'; tdNote.textContent = ent.note || '';

    // Caducidad column: show expiry date if present
    const tdExpiry = document.createElement('td');
    tdExpiry.style.padding = '8px';
    tdExpiry.style.textAlign = 'left';
    tdExpiry.style.color = '#333';
    tdExpiry.textContent = '';
    if(ent.expiryDate){
      try{
        const d = new Date(ent.expiryDate);
        // if valid date
        if(!isNaN(d.getTime())){
          tdExpiry.textContent = d.toLocaleDateString();
        } else {
          tdExpiry.textContent = ent.expiryDate;
        }
      }catch(e){
        tdExpiry.textContent = ent.expiryDate;
      }
    }

    // Estatus column: show current status or a button to set it
    const tdStatus = document.createElement('td');
    tdStatus.style.padding = '8px';
    tdStatus.style.textAlign = 'center';

    const statusText = ent.status || '';
    const statusBtn = document.createElement('button');
    statusBtn.type = 'button';
    statusBtn.className = 'status-btn';
    statusBtn.dataset.idx = idx; // refer to reversed index
    statusBtn.style.padding = '6px 8px';
    statusBtn.style.borderRadius = '6px';
    statusBtn.style.border = '1px solid rgba(0,0,0,0.08)';
    statusBtn.style.background = '#fff';
    statusBtn.style.cursor = 'pointer';
    statusBtn.textContent = statusText ? statusText : 'Estatus';
    statusBtn.title = 'Asignar estatus';
    tdStatus.appendChild(statusBtn);

    // If this count entry has a saved photo, add a "Ver" button to view it in a full-screen viewer.
    if(ent._photoBlob || ent._photoBlobUrl){
      const viewBtn = document.createElement('button');
      viewBtn.type = 'button';
      viewBtn.style.marginLeft = '6px';
      viewBtn.style.padding = '6px 8px';
      viewBtn.style.borderRadius = '6px';
      viewBtn.style.border = '1px solid rgba(0,0,0,0.08)';
      viewBtn.style.background = '#fff';
      viewBtn.style.cursor = 'pointer';
      viewBtn.textContent = 'Ver';
      viewBtn.title = 'Ver evidencia (imagen)';
      // store data for click handler: we will pass record code and reversed-index (so viewer can resolve to original entry)
      viewBtn.dataset.idx = idx;
      tdStatus.appendChild(viewBtn);
    }

    tr.appendChild(tdDate);
    tr.appendChild(tdType);
    tr.appendChild(tdQty);
    tr.appendChild(tdNote);
    tr.appendChild(tdExpiry);
    tr.appendChild(tdStatus);
    frag.appendChild(tr);
  });

  countsBody.appendChild(frag);
  countsModal.style.display = 'flex';
}

/* If user clicks a counts row of type "fisico", open the existencia modal at physical step cleared to 0
   Delegated click on countsBody to detect row clicks (not only the Estatus button). */
countsBody.addEventListener('click', (ev) => {
  const tr = ev.target.closest('tr');
  if(!tr) return;
  // ensure this is a row inside the countsBody that has the structure we created
  // the "Tipo" cell is the second cell (index 1)
  const tipoCell = tr.children[1];
  if(!tipoCell) return;
  const tipoText = String(tipoCell.textContent || '').trim().toLowerCase();
  if(tipoText === 'fisico'){
    // resolve the record from the modal dataset code and open existencia modal at step 2 with clearPhysical=true
    const code = countsModal.dataset.code;
    if(!code) return;
    const rec = records.find(r => r.code === code);
    if(!rec) return;
    // open existencia in physical step and clear the physical input so user can add from zero
    openExistModal(rec, 2, true);
  }
});

 // export CSV for the currently opened counts modal (uses countsModal.dataset.code)
if(countsExportBtn){
  countsExportBtn.addEventListener('click', ()=>{
    const code = countsModal.dataset.code;
    if(!code) return;
    const rec = records.find(r=>r.code === code);
    if(!rec) return;
    const entries = Array.isArray(rec.counts) ? rec.counts : [];
    const headers = ['Fecha','Tipo','Cantidad','Nota','Caducidad','Estatus'];
    const rows = [headers];
    entries.forEach(ent=>{
      const fecha = ent.date ? new Date(ent.date).toLocaleString() : '';
      const tipo = ent.type || '';
      const qty = (typeof ent.qty !== 'undefined' && ent.qty !== '') ? Utils.formatNumber(ent.qty) : '';
      const nota = ent.note || '';
      const cad = ent.expiryDate || '';
      const est = ent.status || '';
      rows.push([fecha,tipo,qty,nota,cad,est]);
    });
    const csv = rows.map(r=>r.map(cell=>{
      const c = String(cell ?? '');
      if(c.includes(',')||c.includes('"')||c.includes('\n')) return `"${c.replace(/"/g,'""')}"`;
      return c;
    }).join(',')).join('\n');
    const blob = new Blob([csv],{type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `historial_${code}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
}

// add "Pendiente de facturar" / "Pendiente de entregar" buttons to the counts (lupa) modal
const countsPendFactBtn = document.getElementById('countsPendFact');
const countsPendEntBtn = document.getElementById('countsPendEnt');

function _countsAddStatus(code, statusText){
  if(!code) return;
  const rec = records.find(r=>r.code === code);
  if(!rec) return;
  if(!Array.isArray(rec.counts)) rec.counts = [];
  const entry = {
    date: new Date().toISOString(),
    type: 'estatus',
    qty: '',
    note: statusText,
    status: statusText
  };
  rec.counts.push(entry);
  if(!rec._registeredAt) rec._registeredAt = new Date().toISOString();
  // refresh the counts modal to show the new entry and update captured list
  try{ renderCapturedList(); }catch(e){/*ignore*/ }
  openCountsModal(rec);
}

if(countsPendFactBtn){
  countsPendFactBtn.addEventListener('click', ()=>{
    const code = countsModal.dataset.code || '';
    _countsAddStatus(code, 'Pendiente de facturar');
  });
}
if(countsPendEntBtn){
  countsPendEntBtn.addEventListener('click', ()=>{
    const code = countsModal.dataset.code || '';
    _countsAddStatus(code, 'Pendiente de entregar');
  });
}

// Delegated handler for the Estatus button: shows a small menu with options and persists choice to the underlying count entry
(function(){
  // create a floating menu element (singleton)
  let statusMenu = document.getElementById('statusMenu');
  if(!statusMenu){
    statusMenu = document.createElement('div');
    statusMenu.id = 'statusMenu';
    statusMenu.style.position = 'fixed';
    statusMenu.style.zIndex = 1300;
    statusMenu.style.background = '#fff';
    statusMenu.style.border = '1px solid rgba(0,0,0,0.08)';
    statusMenu.style.borderRadius = '6px';
    statusMenu.style.boxShadow = '0 6px 20px rgba(0,0,0,0.12)';
    statusMenu.style.padding = '6px';
    statusMenu.style.display = 'none';
    statusMenu.style.minWidth = '160px';
    // main options include Mal Estado (will open submenu) and Caducado (will open date modal)
    statusMenu.innerHTML = `
      <div id="statusMain" style="display:flex;flex-direction:column;gap:6px;">
        <button data-status="Mal Estado" id="btnMalEstado" style="padding:8px;border-radius:6px;border:0;background:#f8f8f8;cursor:pointer;text-align:left;">Mal Estado ▶</button>
        <button data-status="Caducado" id="btnCaducado" style="padding:8px;border-radius:6px;border:0;background:#f8f8f8;cursor:pointer;text-align:left;">Caducado</button>
      </div>
      <div id="statusSub" style="display:none;flex-direction:column;gap:6px;margin-top:4px;">
        <button data-sub="Roto" style="padding:8px;border-radius:6px;border:0;background:#fff;cursor:pointer;text-align:left;">Roto</button>
        <button data-sub="Merma" style="padding:8px;border-radius:6px;border:0;background:#fff;cursor:pointer;text-align:left;">Merma</button>
        <button id="subBack" style="padding:8px;border-radius:6px;border:0;background:#f3f3f3;cursor:pointer;text-align:left;">← Volver</button>
      </div>`;
    document.body.appendChild(statusMenu);
  }

  // create a small date modal for Caducado input (singleton)
  let expiryModal = document.getElementById('expiryModal');
  if(!expiryModal){
    expiryModal = document.createElement('div');
    expiryModal.id = 'expiryModal';
    expiryModal.style.position = 'fixed';
    expiryModal.style.inset = '0';
    expiryModal.style.display = 'none';
    expiryModal.style.alignItems = 'center';
    expiryModal.style.justifyContent = 'center';
    expiryModal.style.background = 'linear-gradient(rgba(0,0,0,0.35), rgba(0,0,0,0.35))';
    expiryModal.style.zIndex = 1350;
    expiryModal.innerHTML = `
      <div style="background:#fff;border-radius:8px;padding:12px;min-width:280px;box-shadow:0 8px 30px rgba(0,0,0,0.15);">
        <div style="font-weight:700;margin-bottom:8px;">Fecha de Caducidad</div>
        <input id="expiryDateInput" type="date" style="width:100%;padding:8px;border:1px solid rgba(0,0,0,0.06);border-radius:6px;margin-bottom:8px;" />
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button id="expiryCancel" style="padding:8px;border-radius:6px;border:1px solid #ddd;background:#fff;cursor:pointer;">Cancelar</button>
          <button id="expirySave" style="padding:8px;border-radius:6px;border:0;background:var(--accent);color:#fff;cursor:pointer;">Guardar</button>
        </div>
      </div>`;
    document.body.appendChild(expiryModal);
  }

  // when a status button inside countsBody is clicked, show menu positioned near the button
  countsBody.addEventListener('click', (ev)=>{
    const btn = ev.target.closest('.status-btn');
    if(!btn) return;
    ev.stopPropagation();
    const rect = btn.getBoundingClientRect();
    // position menu below the button where there's space
    const top = Math.min(window.innerHeight - 10 - 120, rect.bottom + 6);
    const left = Math.min(window.innerWidth - 200, rect.left);
    statusMenu.style.top = `${top}px`;
    statusMenu.style.left = `${left}px`;
    statusMenu.style.display = 'block';
    statusMenu.dataset.targetIdx = btn.dataset.idx;
    // store reference to which record is active (from modal dataset.code)
    statusMenu.dataset.code = countsModal.dataset.code || '';
    // ensure main view displayed by default
    const main = statusMenu.querySelector('#statusMain');
    const sub = statusMenu.querySelector('#statusSub');
    if(main) main.style.display = 'flex';
    if(sub) sub.style.display = 'none';
  });

  // handle clicks inside statusMenu for main options, submenu options and back
  statusMenu.addEventListener('click', (ev)=>{
    ev.stopPropagation();
    // if clicked on "Mal Estado" show submenu
    const malBtn = ev.target.closest('#btnMalEstado');
    if(malBtn){
      const main = statusMenu.querySelector('#statusMain');
      const sub = statusMenu.querySelector('#statusSub');
      if(main) main.style.display = 'none';
      if(sub) sub.style.display = 'flex';
      return;
    }

    // if clicked on a submenu option (Roto / Merma), apply that as status
    const subOpt = ev.target.closest('button[data-sub]');
    if(subOpt){
      const chosen = subOpt.getAttribute('data-sub');
      const targetIdx = Number(statusMenu.dataset.targetIdx);
      const code = statusMenu.dataset.code;
      if(!code){ statusMenu.style.display = 'none'; return; }
      const rec = records.find(r=>r.code === code);
      if(!rec || !Array.isArray(rec.counts)){ statusMenu.style.display = 'none'; return; }
      const originalIdx = rec.counts.length - 1 - targetIdx;
      if(originalIdx < 0 || originalIdx >= rec.counts.length){ statusMenu.style.display = 'none'; return; }
      // store more detailed status like "Mal Estado: Roto"
      rec.counts[originalIdx].status = `Mal Estado: ${chosen}`;
      openCountsModal(rec);
      statusMenu.style.display = 'none';
      return;
    }

    // "Volver" button in submenu
    const back = ev.target.closest('#subBack');
    if(back){
      const main = statusMenu.querySelector('#statusMain');
      const sub = statusMenu.querySelector('#statusSub');
      if(main) main.style.display = 'flex';
      if(sub) sub.style.display = 'none';
      return;
    }

    // Caducado chosen: open expiry modal to collect date
    const cadBtn = ev.target.closest('#btnCaducado');
    if(cadBtn){
      // hide statusMenu and show expiryModal; expiryModal will apply status on save
      statusMenu.style.display = 'none';
      expiryModal.style.display = 'flex';
      // prefill if the entry already has an expiry saved
      const targetIdx = Number(statusMenu.dataset.targetIdx);
      const code = statusMenu.dataset.code;
      let prefill = '';
      if(code){
        const rec = records.find(r=>r.code === code);
        if(rec && Array.isArray(rec.counts)){
          const originalIdx = rec.counts.length - 1 - targetIdx;
          if(originalIdx >=0 && originalIdx < rec.counts.length){
            prefill = rec.counts[originalIdx].expiryDate || '';
          }
        }
      }
      const dateInput = document.getElementById('expiryDateInput');
      if(dateInput){
        dateInput.value = prefill;
        dateInput.focus();
      }
      return;
    }
  });

  // expiry modal controls
  document.getElementById('expiryCancel').addEventListener('click', ()=>{
    expiryModal.style.display = 'none';
  });
  document.getElementById('expirySave').addEventListener('click', ()=>{
    const dateInput = document.getElementById('expiryDateInput');
    const dateVal = dateInput ? dateInput.value : '';
    // map to record/count and save status + expiryDate
    const targetIdx = Number(statusMenu.dataset.targetIdx);
    const code = statusMenu.dataset.code;
    if(!code){ expiryModal.style.display = 'none'; return; }
    const rec = records.find(r=>r.code === code);
    if(!rec || !Array.isArray(rec)){ expiryModal.style.display = 'none'; return; }
    const originalIdx = rec.counts.length - 1 - targetIdx;
    if(originalIdx < 0 || originalIdx >= rec.counts.length){ expiryModal.style.display = 'none'; return; }
    // set status and expiry date
    rec.counts[originalIdx].status = 'Caducado';
    if(dateVal) rec.counts[originalIdx].expiryDate = dateVal;
    // refresh modal to show updated values
    openCountsModal(rec);
    expiryModal.style.display = 'none';
  });

  // Create a lightweight image viewer modal (singleton) for "Ver" actions in counts/kardex
  let imageViewer = document.getElementById('imageViewer');
  if(!imageViewer){
    imageViewer = document.createElement('div');
    imageViewer.id = 'imageViewer';
    imageViewer.style.position = 'fixed';
    imageViewer.style.inset = '0';
    imageViewer.style.display = 'none';
    imageViewer.style.alignItems = 'center';
    imageViewer.style.justifyContent = 'center';
    imageViewer.style.background = 'linear-gradient(rgba(0,0,0,0.8), rgba(0,0,0,0.8))';
    imageViewer.style.zIndex = 2500;
    imageViewer.innerHTML = `
      <div style="max-width:94%;max-height:94%;display:flex;flex-direction:column;gap:8px;align-items:center;">
        <img id="viewerImg" src="" alt="Evidencia" style="max-width:100%;max-height:80vh;border-radius:8px;box-shadow:0 8px 30px rgba(0,0,0,0.4);background:#000" />
        <div style="display:flex;gap:8px;">
          <button id="viewerClose" style="padding:8px;border-radius:6px;border:1px solid #ddd;background:#fff;cursor:pointer;">Cerrar</button>
        </div>
      </div>
    `;
    document.body.appendChild(imageViewer);
    document.getElementById('viewerClose').addEventListener('click', ()=>{
      const vi = document.getElementById('imageViewer');
      if(vi) vi.style.display = 'none';
      const viImg = document.getElementById('viewerImg');
      if(viImg) viImg.src = '';
    });
  }

  // hide menu on outside clicks
  document.addEventListener('click', (ev)=>{
    if(ev.target.closest('#statusMenu') || ev.target.closest('.status-btn') || ev.target.closest('#expiryModal')) return;
    if(statusMenu) statusMenu.style.display = 'none';
    if(expiryModal) expiryModal.style.display = 'none';
  });

  // delegated click handler for "Ver" buttons inside counts and kardex tables
  document.addEventListener('click', (ev)=>{
    const viewBtn = ev.target.closest('button[title="Ver evidencia (imagen)"]');
    if(!viewBtn) return;
    ev.stopPropagation();
    // determine which modal the button is in (countsModal or kardexModal) and the record code
    // counts buttons are inside countsBody/kardexCountsBody rows; we can try to find closest modal with dataset code
    let modalOwner = ev.target.closest('#countsModal') || ev.target.closest('#kardexModal');
    if(!modalOwner) return;
    const code = modalOwner.dataset && modalOwner.dataset.code;
    if(!code) return;
    const rec = records.find(r=>r.code === code);
    if(!rec || !Array.isArray(rec.counts)) return;
    const idxReversed = Number(viewBtn.dataset.idx);
    const originalIdx = rec.counts.length - 1 - idxReversed;
    if(originalIdx < 0 || originalIdx >= rec.counts.length) return;
    const entry = rec.counts[originalIdx];
    if(!entry) return;

    // prefer blob if present, else blobUrl
    let url = '';
    if(entry._photoBlob){
      // create objectURL for blob and remember to revoke when closing
      try{
        url = URL.createObjectURL(entry._photoBlob);
        // attach to entry so we can revoke later
        entry._viewerBlobUrl = url;
      }catch(e){}
    } else if(entry._photoBlobUrl){
      url = entry._photoBlobUrl;
    }

    if(!url) return;
    const vi = document.getElementById('imageViewer');
    const viImg = document.getElementById('viewerImg');
    if(vi && viImg){
      viImg.src = url;
      vi.style.display = 'flex';
    }
  });

  // revoke any generated viewer blobUrls when closing imageViewer to free memory
  document.getElementById('viewerClose').addEventListener && document.getElementById('viewerClose').addEventListener('click', ()=>{
    records.forEach(r=>{
      if(Array.isArray(r.counts)){
        r.counts.forEach(ent=>{
          if(ent._viewerBlobUrl){
            try{ URL.revokeObjectURL(ent._viewerBlobUrl); }catch(e){}
            ent._viewerBlobUrl = null;
          }
        });
      }
    });
  });
})();

/* close counts modal */
if(countsClose) countsClose.addEventListener('click', ()=>{ if(countsModal) countsModal.style.display = 'none'; });

/* Kardex modal utilities */
const kardexModal = document.getElementById('kardexModal');
const kardexTitle = document.getElementById('kardexTitle');
const kardexCodeEl = document.getElementById('kardexCode');
const kardexDescEl = document.getElementById('kardexDesc');
const kardexGroupEl = document.getElementById('kardexGroup');
const kardexCostEl = document.getElementById('kardexCost');
const kardexRegisteredEl = document.getElementById('kardexRegistered');
const kardexClose = document.getElementById('kardexClose');
// new buttons
const kardexPendFactBtn = document.getElementById('kardexPendFact');
const kardexPendEntBtn = document.getElementById('kardexPendEnt');

function openKardexModal(record){
  if(!kardexModal) return;
  // store active code on modal for actions
  kardexModal.dataset.code = record.code || '';
  kardexTitle.textContent = `Kardex: ${record.code}`;
  kardexCodeEl.textContent = record.code || '';
  kardexDescEl.textContent = record.desc || '';
  kardexGroupEl.textContent = record.group || '';
  kardexCostEl.textContent = Utils.formatMoney(record.cost || 0);
  // show registration timestamp if present
  if(record._registeredAt){
    kardexRegisteredEl.textContent = new Date(record._registeredAt).toLocaleString();
  } else {
    kardexRegisteredEl.textContent = 'No registrado aún';
  }

  // populate counts history exactly like the Lupa (counts modal)
  const kb = document.getElementById('kardexCountsBody');
  if(kb){
    kb.innerHTML = '';
    const entries = Array.isArray(record.counts) ? record.counts.slice().reverse() : [];
    if(entries.length === 0){
      kb.innerHTML = `<tr><td colspan="6" style="padding:8px">No hay registros de conteo</td></tr>`;
    } else {
      const frag = document.createDocumentFragment();
      entries.forEach((ent, idx)=>{
        const tr = document.createElement('tr');
        tr.dataset.idx = idx; // index within reversed array (0 = newest)
        const tdDate = document.createElement('td'); tdDate.style.padding='8px'; tdDate.textContent = ent.date ? new Date(ent.date).toLocaleString() : '';
        const tdType = document.createElement('td'); tdType.style.padding='8px'; tdType.textContent = ent.type || '';
        const tdQty = document.createElement('td'); tdQty.style.padding='8px'; tdQty.style.textAlign='right'; tdQty.textContent = (typeof ent.qty !== 'undefined') ? Utils.formatNumber(ent.qty) : '';
        const tdNote = document.createElement('td'); tdNote.style.padding='8px'; tdNote.textContent = ent.note || '';

        // Caducidad column: show expiry date if present
        const tdExpiry = document.createElement('td');
        tdExpiry.style.padding = '8px';
        tdExpiry.style.textAlign = 'left';
        tdExpiry.style.color = '#333';
        tdExpiry.textContent = '';
        if(ent.expiryDate){
          try{
            const d = new Date(ent.expiryDate);
            if(!isNaN(d.getTime())){
              tdExpiry.textContent = d.toLocaleDateString();
            } else {
              tdExpiry.textContent = ent.expiryDate;
            }
          }catch(e){
            tdExpiry.textContent = ent.expiryDate;
          }
        }

        // Estatus + viewer button if photo present
        const tdStatus = document.createElement('td');
        tdStatus.style.padding = '8px';
        tdStatus.style.textAlign = 'center';

        tdStatus.textContent = ''; // will append children

        const statusSpan = document.createElement('span');
        statusSpan.textContent = ent.status || '';
        tdStatus.appendChild(statusSpan);

        if(ent._photoBlob || ent._photoBlobUrl){
          const viewBtn = document.createElement('button');
          viewBtn.type = 'button';
          viewBtn.style.marginLeft = '8px';
          viewBtn.style.padding = '6px 8px';
          viewBtn.style.borderRadius = '6px';
          viewBtn.style.border = '1px solid rgba(0,0,0,0.08)';
          viewBtn.style.background = '#fff';
          viewBtn.style.cursor = 'pointer';
          viewBtn.textContent = 'Ver';
          viewBtn.title = 'Ver evidencia (imagen)';
          viewBtn.dataset.idx = idx;
          tdStatus.appendChild(viewBtn);
        }

        tr.appendChild(tdDate);
        tr.appendChild(tdType);
        tr.appendChild(tdQty);
        tr.appendChild(tdNote);
        tr.appendChild(tdExpiry);
        tr.appendChild(tdStatus);
        frag.appendChild(tr);
      });
      kb.appendChild(frag);
    }
  }

  kardexModal.style.display = 'flex';
}

/* helper to add a simple status/count entry to the record from Kardex actions */
function _kardexAddStatus(code, statusText){
  if(!code) return;
  const rec = records.find(r=>r.code === code);
  if(!rec) return;
  if(!Array.isArray(rec.counts)) rec.counts = [];
  const entry = {
    date: new Date().toISOString(),
    type: 'estatus',
    qty: '',
    note: statusText,
    status: statusText
  };
  rec.counts.push(entry);
  if(!rec._registeredAt) rec._registeredAt = new Date().toISOString();
  // reflect change in UI
  try{ renderCapturedList(); }catch(e){/*ignore*/ }
  // refresh kardex modal to show any updated timestamp
  openKardexModal(rec);
}

/* close kardex modal */
if(kardexClose) kardexClose.addEventListener('click', ()=>{ if(kardexModal) kardexModal.style.display = 'none'; });

/* wire newly added kardex buttons */
if(kardexPendFactBtn){
  kardexPendFactBtn.addEventListener('click', ()=>{
    const code = kardexModal.dataset.code || '';
    _kardexAddStatus(code, 'Pendiente de facturar');
  });
}
if(kardexPendEntBtn){
  kardexPendEntBtn.addEventListener('click', ()=>{
    const code = kardexModal.dataset.code || '';
    _kardexAddStatus(code, 'Pendiente de entregar');
  });
}

/* also close counts modal when clicking outside the modal-card
   but ignore clicks inside the on-screen calculator (#miniCalc) so calculator interactions
   don't inadvertently close modals or hide the calc. */
document.addEventListener('click', (e)=>{
  if(!countsModal) return;
  if(countsModal.style.display !== 'flex') return;
  // if the click was inside the counts modal card or inside the mini calculator, do nothing
  if(e.target.closest('#countsModal .modal-card') || e.target.closest('#miniCalc')) return;
  countsModal.style.display = 'none';
});

/* Events wired using Utils.debounce */
const suggestionsEl = document.getElementById('suggestions');

/* Existence modal handling */
const existModal = document.getElementById('existModal');
const existCodeEl = document.getElementById('existCode');
const existDescEl = document.getElementById('existDesc');
// new: system input and physical section controls
const existSystemInput = document.getElementById('existSystemInput');
const physicalSection = document.getElementById('physicalSection');
const existPhysicalInput = document.getElementById('existPhysical');
const existCancelBtn = document.getElementById('existCancel');
const existSaveBtn = document.getElementById('existSave');
const existTitle = document.getElementById('existTitle');
// new status/observations elements
const statusObsWrap = document.getElementById('statusObservations');
const statusObsInput = document.getElementById('statusObs');
let pendingCode = null;
let _editingRecord = null;
let _step = 1; // 1 = system, 2 = physical

/* show modal for a given record; step=1 (system) or step=2 (open physical directly) */
function openExistModal(record, step = 1, clearPhysical = false){
  pendingCode = record.code;
  _editingRecord = record;
  _step = (step === 2) ? 2 : 1;
  existCodeEl.textContent = record.code;
  existDescEl.textContent = record.desc;

  // When opening directly at physical step, hide the system input/label entirely
  const labelSystem = document.getElementById('labelSystem');
  if(_step === 2){
    if(labelSystem) labelSystem.style.display = 'none';
    if(existSystemInput) existSystemInput.style.display = 'none';
  } else {
    if(labelSystem) labelSystem.style.display = '';
    if(existSystemInput) existSystemInput.style.display = '';
  }

  // prefill system input if present (leave blank otherwise) — keep value but hide when step 2
  existSystemInput.value = (typeof record.systemExist !== 'undefined') ? record.systemExist : '';

  // if opening at step 2, reveal physical section immediately; otherwise hide it
  if(_step === 2){
    physicalSection.style.display = 'block';
    existTitle.textContent = 'Agregar existencia física';
    // ensure status defaults to Buen estado and observations hidden
    const radios = document.getElementsByName('physStatus');
    if(radios && radios.length){
      radios.forEach(r=>{ r.checked = (r.value === 'Buen estado'); });
    }
    if(statusObsWrap) statusObsWrap.style.display = 'none';
    if(statusObsInput) statusObsInput.value = '';

    // if caller asked to clear the physical input (e.g. "Agregar" action), show blank; otherwise prefill if present
    if(clearPhysical){
      existPhysicalInput.value = '';
    } else {
      existPhysicalInput.value = (typeof record.physicalExist !== 'undefined') ? record.physicalExist : '';
    }
    setTimeout(()=> existPhysicalInput.focus(), 60);
    // show mini calculator
    const mc = document.getElementById('miniCalc');
    if(mc){
      mc.style.display = 'flex';
      mc.setAttribute('aria-hidden','false');
    }

    // wire status change to show/hide observations (idempotent) and expiry input when Caducado
    const statusExpiryWrap = document.getElementById('statusExpiryWrap');
    const statusExpiryInput = document.getElementById('statusExpiry');
    const photoWrap = document.getElementById('photoWrap');
    const photoInput = document.getElementById('photoInput');
    const photoPreviewWrap = document.getElementById('photoPreviewWrap');
    const photoPreview = document.getElementById('photoPreview');
    const photoClearBtn = document.getElementById('photoClearBtn');

    // helper to clear photo UI and stored blob URL
    function clearPhotoUI(){
      try{
        if(photoInput) photoInput.value = '';
        if(photoPreview) { photoPreview.src = ''; }
        if(photoPreviewWrap) photoPreviewWrap.style.display = 'none';
        if(photoWrap) photoWrap.dataset.blobUrl = '';
      }catch(e){}
    }

    // handle selected image silently: store blob for later but DO NOT show preview in modal
    if(photoInput){
      photoInput.addEventListener('change', (ev)=>{
        const f = photoInput.files && photoInput.files[0];
        if(!f){
          clearPhotoUI();
          return;
        }
        // revoke previous blob if any
        const prev = photoWrap && photoWrap.dataset && photoWrap.dataset.blobUrl;
        if(prev) try{ URL.revokeObjectURL(prev); }catch(e){}
        // create blob URL only for internal reference; do NOT display it in preview
        const blobUrl = URL.createObjectURL(f);
        if(photoPreview){
          // ensure preview remains hidden to keep modal compact
          photoPreview.src = '';
          if(photoPreviewWrap) photoPreviewWrap.style.display = 'none';
        }
        if(photoWrap){
          photoWrap.dataset.blobUrl = blobUrl;
          photoWrap.dataset.fileName = f.name || '';
          // keep an in-memory reference to the blob for saving to the count entry later
          photoWrap._lastBlob = f;
          // keep the photo UI hidden (we still show the "Capturar evidencia" button)
          photoWrap.style.display = 'none';
        }
      });

      // If a visible capture button exists, clicking it should open the device camera via getUserMedia,
      // capture a photo and populate preview; fallback to file input when camera API isn't available/allowed.
      const captureBtn = document.getElementById('captureEvidenceBtn');
      if(captureBtn){
        captureBtn.addEventListener('click', async (ev)=>{
          ev.preventDefault();
          ev.stopPropagation();

          // prefer native camera via MediaDevices API when available
          if(navigator.mediaDevices && navigator.mediaDevices.getUserMedia){
            // create modal for live camera preview if not already present
            let camModal = document.getElementById('cameraModal');
            if(!camModal){
              camModal = document.createElement('div');
              camModal.id = 'cameraModal';
              camModal.style.position = 'fixed';
              camModal.style.inset = '0';
              camModal.style.display = 'flex';
              camModal.style.alignItems = 'center';
              camModal.style.justifyContent = 'center';
              camModal.style.background = 'linear-gradient(rgba(0,0,0,0.6), rgba(0,0,0,0.6))';
              camModal.style.zIndex = 2000;
              camModal.innerHTML = `
                <div style="background:#fff;border-radius:8px;padding:8px;max-width:420px;width:92%;box-shadow:0 8px 30px rgba(0,0,0,0.25);display:flex;flex-direction:column;gap:8px;align-items:center;">
                  <video id="cameraVideo" autoplay playsinline style="width:100%;border-radius:6px;background:#000;"></video>
                  <div style="display:flex;gap:8px;width:100%;justify-content:flex-end;">
                    <button id="cameraCancel" style="padding:8px;border-radius:6px;border:1px solid #ddd;background:#fff;cursor:pointer;">Cancelar</button>
                    <button id="cameraSnap" style="padding:8px;border-radius:6px;border:0;background:var(--accent);color:#fff;cursor:pointer;">Capturar</button>
                  </div>
                </div>`;
              document.body.appendChild(camModal);
            }

            const camVideo = document.getElementById('cameraVideo');
            const camSnap = document.getElementById('cameraSnap');
            const camCancel = document.getElementById('cameraCancel');
            let stream = null;

            // helper to stop stream and remove modal
            const stopCamera = ()=>{
              try{
                if(stream){
                  stream.getTracks().forEach(t=>t.stop());
                  stream = null;
                }
              }catch(e){}
              const cm = document.getElementById('cameraModal');
              if(cm) cm.style.display = 'none';
            };

            try{
              // request rear camera if possible
              stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
              if(camVideo){
                camVideo.srcObject = stream;
                camVideo.play().catch(()=>{});
              }
              // show modal
              const cm = document.getElementById('cameraModal');
              if(cm) cm.style.display = 'flex';

              // Cancel handler
              camCancel.onclick = (e)=>{ e.preventDefault(); stopCamera(); };

              // Snap handler: capture current frame to canvas and store blob silently (no preview)
              camSnap.onclick = (e)=>{
                e.preventDefault();
                try{
                  const video = camVideo;
                  const w = video.videoWidth || video.clientWidth || 640;
                  const h = video.videoHeight || video.clientHeight || 480;
                  const canvas = document.createElement('canvas');
                  canvas.width = w;
                  canvas.height = h;
                  const ctx = canvas.getContext('2d');
                  ctx.drawImage(video, 0, 0, w, h);
                  canvas.toBlob((blob)=>{
                    if(!blob){
                      stopCamera();
                      return;
                    }
                    // revoke previous blob if present
                    const prev = photoWrap && photoWrap.dataset && photoWrap.dataset.blobUrl;
                    if(prev) try{ URL.revokeObjectURL(prev); }catch(e){}
                    const blobUrl = URL.createObjectURL(blob);
                    if(photoPreview){
                      // do not set preview src; keep preview hidden to preserve modal space
                      photoPreview.src = '';
                      if(photoPreviewWrap) photoPreviewWrap.style.display = 'none';
                    }
                    if(photoWrap){
                      // store references for later saving but keep UI hidden
                      photoWrap.dataset.blobUrl = blobUrl;
                      photoWrap.dataset.fileName = `camera_${Date.now()}.jpg`;
                      photoWrap._lastBlob = blob;
                      photoWrap.style.display = 'none';
                    }
                    stopCamera();
                  }, 'image/jpeg', 0.92);
                }catch(err){
                  console.error('camera capture failed', err);
                  stopCamera();
                }
              };
            }catch(err){
              // if camera access denied or not available, fallback to file input (native chooser)
              console.warn('Camera not available, falling back to file input', err);
              try{ photoInput.click(); }catch(e){ try{ photoInput.focus(); }catch(_){} }
              if(stream){ try{ stream.getTracks().forEach(t=>t.stop()); }catch(e){} }
              return;
            }
            return;
          }

          // fallback: if MediaDevices not available, open the hidden file input (may open camera on some mobile browsers)
          try{
            photoInput.click();
          }catch(e){
            try{ photoInput.focus(); }catch(_){}
          }
        });
      }
    }
    if(photoClearBtn){
      photoClearBtn.addEventListener('click', ()=>{
        const prev = photoWrap && photoWrap.dataset && photoWrap.dataset.blobUrl;
        if(prev) URL.revokeObjectURL(prev);
        clearPhotoUI();
        // return focus to capture button to allow retake
        const captureBtn = document.getElementById('captureEvidenceBtn');
        if(captureBtn) captureBtn.focus();
      });
    }

    const onStatusChange = (ev)=>{
      const v = ev.target.value;
      // show observations for Caducado or Dañado/Contaminado
      if(v === 'Caducado' || v === 'Dañado/Contaminado'){
        if(statusObsWrap) statusObsWrap.style.display = 'block';
      } else {
        if(statusObsWrap) statusObsWrap.style.display = 'none';
        if(statusObsInput) statusObsInput.value = '';
        if(statusExpiryWrap) statusExpiryWrap.style.display = 'none';
        if(statusExpiryInput) statusExpiryInput.value = '';
        // hide and clear photo when status goes back to Buen estado
        if(photoWrap){
          const prev = photoWrap.dataset && photoWrap.dataset.blobUrl;
          if(prev) URL.revokeObjectURL(prev);
          clearPhotoUI();
          photoWrap.style.display = 'none';
        }
      }

      // specifically show expiry date input only for Caducado
      if(v === 'Caducado'){
        if(statusExpiryWrap) statusExpiryWrap.style.display = 'block';
      } else {
        if(statusExpiryWrap) statusExpiryWrap.style.display = 'none';
        if(statusExpiryInput) statusExpiryInput.value = '';
      }

      // show photo capture for Caducado and Dañado/Contaminado
      if(v === 'Caducado' || v === 'Dañado/Contaminado'){
        if(photoWrap) photoWrap.style.display = 'block';
      } else {
        if(photoWrap){
          const prev = photoWrap.dataset && photoWrap.dataset.blobUrl;
          if(prev) URL.revokeObjectURL(prev);
          clearPhotoUI();
          photoWrap.style.display = 'none';
        }
      }
    };
    const radios2 = document.getElementsByName('physStatus');
    if(radios2 && radios2.length){
      radios2.forEach(r=> r.removeEventListener('change', onStatusChange));
      radios2.forEach(r=> r.addEventListener('change', onStatusChange));
    }
  } else {
    physicalSection.style.display = 'none';
    existTitle.textContent = 'Existencia en sistema';
    const mc = document.getElementById('miniCalc');
    if(mc){
      mc.style.display = 'none';
      mc.setAttribute('aria-hidden','true');
      const disp = document.getElementById('calcDisplay');
      if(disp) disp.textContent = '0';
    }
    // focus system input for step 1
    setTimeout(()=> existSystemInput.focus(), 60);
  }

  if(existModal) existModal.style.display = 'flex';
}

function closeExistModal(){
  pendingCode = null;
  _editingRecord = null;
  _step = 1;
  if(existModal) existModal.style.display = 'none';
  // reset system input visibility + value
  const labelSystem = document.getElementById('labelSystem');
  if(labelSystem) labelSystem.style.display = '';
  if(existSystemInput){
    existSystemInput.style.display = '';
    existSystemInput.value = '';
  }
  if(existPhysicalInput) existPhysicalInput.value = '';
  physicalSection.style.display = 'none';
  existTitle.textContent = 'Existencia en sistema';
  // hide calculator when closing
  const mc = document.getElementById('miniCalc');
  if(mc){
    mc.style.display = 'none';
    mc.setAttribute('aria-hidden','true');
  }
  // clear and hide photo UI when closing
  const pWrap = document.getElementById('photoWrap');
  if(pWrap){
    const prev = pWrap.dataset && pWrap.dataset.blobUrl;
    if(prev) URL.revokeObjectURL(prev);
    try{ 
      const pIn = document.getElementById('photoInput');
      if(pIn) pIn.value = '';
      const pPrev = document.getElementById('photoPreview');
      if(pPrev) pPrev.src = '';
      const pPrevWrap = document.getElementById('photoPreviewWrap');
      if(pPrevWrap) pPrevWrap.style.display = 'none';
    }catch(e){}
    pWrap.style.display = 'none';
    pWrap.dataset.blobUrl = '';
    pWrap.dataset.fileName = '';
  }
}

/* two-step save handler: first save system, then show physical; final save stores both and moves record to top of list */
function savePhysicalExistence(){
  try{
    // Re-query DOM elements at call-time and provide resilient fallbacks.
    const systemInput = document.getElementById('existSystemInput') || window.existSystemInput || null;
    const physicalInput = document.getElementById('existPhysical') || window.existPhysicalInput || null;
    const statusObsEl = document.getElementById('statusObs') || null;
    const statusExpiryInput = document.getElementById('statusExpiry') || null;

    // defensive checks to avoid null-pointer errors when elements or record state are missing
    if(!_editingRecord){
      console.warn('savePhysicalExistence: no editing record');
      return;
    }

    // If step 1 (system) we only need the system input; if missing, recover gracefully.
    if(_step === 1){
      if(!systemInput){
        console.warn('savePhysicalExistence: system input not found (step 1)');
        closeExistModal();
        return;
      }
      const sysStr = typeof systemInput.value !== 'undefined' ? systemInput.value : '';
      const sysVal = sysStr === '' ? NaN : Number(sysStr);
      if(isNaN(sysVal)){
        try{ systemInput.focus(); }catch(e){}
        return;
      }
      _editingRecord.systemExist = sysVal;

      try { renderCapturedList(); } catch (err) { console.warn('renderCapturedList error', err); }

      closeExistModal();

      searchEl.value = _editingRecord.code || '';
      if(suggestionsEl){
        suggestionsEl.innerHTML = '';
        suggestionsEl.setAttribute('data-visible','false');
      }
      applyFilters();
      return;
    }

    // For step 2 we need the physical input; if missing, recover gracefully.
    if(!physicalInput){
      console.warn('savePhysicalExistence: physical input not found (step 2)');
      closeExistModal();
      return;
    }

    const physStr = typeof physicalInput.value !== 'undefined' ? physicalInput.value : '';
    const physVal = physStr === '' ? NaN : Number(physStr);
    if(isNaN(physVal)){
      try{ physicalInput.focus(); }catch(e){}
      return;
    }

    // get selected status safely (convert node list to Array to avoid forEach/iteration issues)
    let chosenStatus = 'Buen estado';
    try{
      const radiosNode = document.getElementsByName ? document.getElementsByName('physStatus') : null;
      const radios = radiosNode ? Array.from(radiosNode) : [];
      for(const r of radios){ if(r && r.checked){ chosenStatus = r.value; break; } }
    }catch(err){
      // fallback: keep default chosenStatus
    }

    const obs = (statusObsEl && typeof statusObsEl.value !== 'undefined') ? String(statusObsEl.value).trim() : '';
    const expiryVal = (statusExpiryInput && statusExpiryInput.value) ? statusExpiryInput.value : '';

    // validations for required fields depending on status
    if(chosenStatus === 'Dañado/Contaminado' && !obs){
      if(statusObsEl) statusObsEl.focus();
      return;
    }
    if(chosenStatus === 'Caducado' && !expiryVal){
      if(statusExpiryInput) statusExpiryInput.focus();
      return;
    }

    // require a photo when status is Caducado or Dañado/Contaminado
    const photoWrapElm = document.getElementById('photoWrap');
    const photoBlobUrl = photoWrapElm && photoWrapElm.dataset && photoWrapElm.dataset.blobUrl;
    if((chosenStatus === 'Caducado' || chosenStatus === 'Dañado/Contaminado') && !photoBlobUrl){
      // prompt user to take/attach photo by focusing file input
      const pIn = document.getElementById('photoInput');
      if(pIn) pIn.focus();
      // simple visual hint: show photoWrap if hidden
      if(photoWrapElm) photoWrapElm.style.display = 'block';
      return;
    }

    if(!Array.isArray(_editingRecord.counts)) _editingRecord.counts = [];

    const prev = (typeof _editingRecord.physicalExist !== 'undefined' && !isNaN(Number(_editingRecord.physicalExist)))
      ? Number(_editingRecord.physicalExist)
      : 0;

    const newTotal = prev + physVal;
    _editingRecord.physicalExist = newTotal;

    let baseNote = prev > 0 ? `Sumado a ${Utils.formatNumber(prev)} => total ${Utils.formatNumber(newTotal)}` : `Registro inicial ${Utils.formatNumber(newTotal)}`;
    if(obs) baseNote = `${baseNote} — Obs: ${obs}`;

    const entry = {
      date: new Date().toISOString(),
      type: prev > 0 ? 'adicional' : 'fisico',
      qty: physVal,
      note: obs || '',
      _meta: baseNote,
      status: chosenStatus,
      expiryDate: (chosenStatus === 'Caducado') ? (expiryVal || undefined) : undefined
    };

    // If a photo was captured (camera path) store the blob on the entry but DO NOT display it in the modal.
    try{
      const pWrap = document.getElementById('photoWrap');
      if(pWrap && pWrap._lastBlob){
        // store blob object reference (will not be serialized by default but kept in-memory for this session)
        entry._photoBlob = pWrap._lastBlob;
        entry._photoFileName = pWrap.dataset.fileName || '';
      } else if(pWrap && pWrap.dataset && pWrap.dataset.blobUrl){
        // fallback: store the blobUrl reference if only that exists
        entry._photoBlobUrl = pWrap.dataset.blobUrl;
        entry._photoFileName = pWrap.dataset.fileName || '';
      }
    }catch(e){
      // ignore photo attach errors
    }

    _editingRecord.counts.push(entry);
    // ensure we clear any transient photo stored on the modal (we don't want it visible)
    try{
      const pWrap = document.getElementById('photoWrap');
      if(pWrap){
        const prev = pWrap.dataset && pWrap.dataset.blobUrl;
        if(prev) URL.revokeObjectURL(prev);
        pWrap.dataset.blobUrl = '';
        pWrap.dataset.fileName = '';
        pWrap._lastBlob = null;
        // keep photoWrap hidden in modal
        pWrap.style.display = 'none';
        const pPreview = document.getElementById('photoPreview');
        if(pPreview) pPreview.src = '';
        const pPrevWrap = document.getElementById('photoPreviewWrap');
        if(pPrevWrap) pPrevWrap.style.display = 'none';
      }
    }catch(e){}

    if(!_editingRecord._registeredAt) _editingRecord._registeredAt = new Date().toISOString();

    const idx = records.findIndex(r=>r.code === _editingRecord.code);
    if(idx > -1){
      const [rec] = records.splice(idx,1);
      records.unshift(rec);
    }

    renderCapturedList();

    const codeToShow = _editingRecord.code;
    closeExistModal();
    searchEl.value = codeToShow;
    if(suggestionsEl){
      suggestionsEl.innerHTML = '';
      suggestionsEl.setAttribute('data-visible','false');
    }
    applyFilters();

    requestAnimationFrame(()=>{
      const firstRow = tbody.querySelector('tr');
      if(firstRow){
        firstRow.style.transition = 'background-color 0.4s';
        const orig = firstRow.style.backgroundColor;
        firstRow.style.backgroundColor = 'rgba(255,250,200,0.95)';
        setTimeout(()=> { firstRow.style.backgroundColor = orig || ''; }, 800);
      }
    });
  }catch(err){
    // Log and recover instead of throwing to caller (prevents uncaught TypeError)
    console.error('savePhysicalExistence error', err);
    try{ closeExistModal(); }catch(e){}
  }
}

// wire modal buttons
if(existCancelBtn) existCancelBtn.addEventListener('click', ()=>{ closeExistModal(); });
if(existSaveBtn) existSaveBtn.addEventListener('click', savePhysicalExistence);

// wire the calculator button in the physical section to open the mini-calculator
const openCalcBtn = document.getElementById('openCalcBtn');
if(openCalcBtn){
  openCalcBtn.addEventListener('click', (e)=>{
    e.stopPropagation();
    const mc = document.getElementById('miniCalc');
    if(mc){
      mc.style.display = 'flex';
      mc.setAttribute('aria-hidden','false');
      // reset calculator display for clarity
      const disp = document.getElementById('calcDisplay');
      if(disp) disp.textContent = '0';
      // focus physical input so user can paste result or continue editing
      setTimeout(()=>{ const phys = document.getElementById('existPhysical'); if(phys) phys.focus(); }, 60);
    }
  });
}

/* close existence modal when clicking outside modal-card, but ignore clicks inside the mini calculator
   or the camera modal so using the camera/recorder doesn't inadvertently close the existence modal. */
document.addEventListener('click', (e)=>{
  if(!existModal) return;
  if(existModal.style.display !== 'flex') return;
  // if click happened inside the existence modal card or the on-screen calculator, ignore
  if(e.target.closest('#existModal .modal-card') || e.target.closest('#miniCalc')) return;
  // also ignore clicks when a live camera modal is open (so taking a photo doesn't close existModal)
  const camModal = document.getElementById('cameraModal');
  if(camModal && camModal.style && camModal.style.display === 'flex') return;
  closeExistModal();
});

function renderSuggestions(q){
  if(!q){
    suggestionsEl.innerHTML = '';
    suggestionsEl.setAttribute('data-visible','false');
    suggestionsEl.setAttribute('aria-hidden','true');
    return;
  }
  const norm = q.trim().toLowerCase();
  // match codes that include the query, then fallback to description matches
  const byCode = records.filter(r => r.code.toLowerCase().includes(norm));
  const byDesc = records.filter(r => r.desc.toLowerCase().includes(norm) && !r.code.toLowerCase().includes(norm));
  const combined = byCode.concat(byDesc).slice(0, 12);
  if(combined.length===0){
    suggestionsEl.innerHTML = `<div class="item muted">No hay coincidencias</div>`;
  } else {
    suggestionsEl.innerHTML = combined.map(r=>`<div class="item" data-code="${r.code}"><strong>${r.code}</strong> — <span class="muted">${r.desc}</span></div>`).join('');
  }
  suggestionsEl.setAttribute('data-visible','true');
  suggestionsEl.setAttribute('aria-hidden','false');
}

// when user types: show suggestions and apply filtering by description/group as before
const handleSearchInput = Utils.debounce((ev)=>{
  const q = searchEl.value.trim();
  renderSuggestions(q);
  // still apply regular filters (includes code/desc/group)
  applyFilters();
}, 120);

searchEl.addEventListener('input', handleSearchInput);

/* click suggestion => reliably set the search input, hide suggestions, focus, then open existencia modal */
suggestionsEl.addEventListener('click', (e)=>{
  // prevent document-level click handlers from immediately hiding the suggestions
  e.stopPropagation();

  const item = e.target.closest('.item');
  if(!item) return;
  const code = item.getAttribute('data-code');
  if(!code) return;

  // set the search input so the selection is visible and filtering works
  searchEl.value = code;
  searchEl.focus();

  // hide suggestions cleanly
  suggestionsEl.innerHTML = '';
  suggestionsEl.setAttribute('data-visible','false');
  suggestionsEl.setAttribute('aria-hidden','true');

  // find the record and open existencia modal (ensuring systemExist default)
  const record = records.find(r => r.code === code);
  if(record){
    openExistModal(record);
  } else {
    // fallback: apply filters so the selected code (text) is shown in the list
    applyFilters();
  }
});

/* allow clicking table rows to open the existencia modal for that item (delegated) */
tbody.addEventListener('click', (e)=>{
  const tr = e.target.closest('tr');
  if(!tr) return;
  // skip empty "No hay resultados" row
  const firstTd = tr.querySelector('td');
  if(!firstTd) return;
  const code = firstTd.textContent.trim();
  if(!code) return;
  const record = records.find(r => r.code === code);
  if(record){
    openExistModal(record);
  }
});

// close suggestions when clicking outside
document.addEventListener('click', (e)=>{
  if(!e.target.closest('#search') && !e.target.closest('#suggestions')){
    suggestionsEl.setAttribute('data-visible','false');
    suggestionsEl.setAttribute('aria-hidden','true');
  }
});

groupFilter.addEventListener('change', applyFilters);
clearBtn.addEventListener('click', ()=>{
  searchEl.value=''; groupFilter.value=''; suggestionsEl.innerHTML=''; suggestionsEl.setAttribute('data-visible','false'); applyFilters();
});
exportBtn.addEventListener('click', exportCSV);

 // Exportar PDF: uses jspdf (dynamically imported from esm.sh) and embeds images if present.
 // It exports the captured records with counts, differences, status and photos.
 async function exportPDF(){
   try{
     // collect captured records
     const captured = records.filter(r=> typeof r.systemExist !== 'undefined' && !isNaN(Number(r.systemExist)));
     if(captured.length === 0){
       alert('No hay registros capturados para exportar.');
       return;
     }
 
     // dynamic import of jspdf from esm.sh
     const [{ jsPDF }] = await Promise.all([
       import('https://esm.sh/jspdf@2.5.1')
     ]);
 
     const doc = new jsPDF({ unit: 'pt', format: 'a4' });
     const pageWidth = doc.internal.pageSize.getWidth();
     const pageHeight = doc.internal.pageSize.getHeight();
     const margin = 40;
     const usableWidth = pageWidth - margin * 2;
     const lineHeight = 14;
     const imageMaxWidth = usableWidth * 0.6;
     const smallGap = 14.17322835; // 0.5 cm in points (1 cm = 28.3464567 pt)
 
     // helper: convert Blob (or blobUrl) to dataURL
     const blobToDataURL = (blob) => new Promise((resolve,reject)=>{
       try{
         const reader = new FileReader();
         reader.onload = ()=> resolve(reader.result);
         reader.onerror = (e)=> reject(e);
         reader.readAsDataURL(blob);
       }catch(e){ reject(e); }
     });
 
     // start positioning
     let cursorY = margin;

     // Add global PDF title, logo and folio at top of first page (uniform bordered header)
     doc.setFontSize(14);
     doc.setFont(undefined,'bold');

     // Full header box that contains logo (left), title (center) and folio (right)
     const headerBoxH = 64; // taller to accommodate two title lines
     const headerBoxY = cursorY - 8;
     const headerBoxX = margin - 6;
     const headerBoxW = pageWidth - (margin - 6) * 2;

     // Draw outer bordered header (uniform)
     doc.setDrawColor(160);
     doc.setLineWidth(0.8);
     doc.rect(headerBoxX, headerBoxY, headerBoxW, headerBoxH, 'S');

     // inside padding and layout metrics
     const innerPad = 8;
     const leftAreaW = Math.min(pageWidth * 0.18, 140);
     const rightAreaW = Math.min(pageWidth * 0.22, 160);
     const centerAreaX = headerBoxX + leftAreaW + innerPad;
     const centerAreaW = headerBoxW - leftAreaW - rightAreaW - innerPad * 2;

     // vertical centering helper for title lines
     const titleLines = ['Informe de Inventarios', 'ALMACÉN ALBA'];
     const titleBlockTop = headerBoxY + (headerBoxH - (titleLines.length * lineHeight)) / 2;

     // Draw a faint divider for logo area and folio area to make them visually uniform
     doc.setDrawColor(200);
     doc.setLineWidth(0.5);
     // vertical divider left (between logo and center)
     doc.line(headerBoxX + leftAreaW + innerPad/2, headerBoxY + 6, headerBoxX + leftAreaW + innerPad/2, headerBoxY + headerBoxH - 6);
     // vertical divider right (between center and folio)
     doc.line(headerBoxX + headerBoxW - rightAreaW - innerPad/2, headerBoxY + 6, headerBoxX + headerBoxW - rightAreaW - innerPad/2, headerBoxY + headerBoxH - 6);

     // Attempt to fetch and draw the company logo at top-left inside leftArea
     try{
       const logoResp = await fetch('./LOGO DSC MARCA REGISTRADA (1).png');
       if(logoResp && logoResp.ok){
         const logoBlob = await logoResp.blob();
         const logoDataUrl = await blobToDataURL(logoBlob);
         try{
           const img = new Image();
           const imgLoaded = await new Promise((resolve)=>{
             img.onload = () => resolve(true);
             img.onerror = () => resolve(false);
             img.src = logoDataUrl;
           });
           if(imgLoaded){
             const maxH = headerBoxH - 16;
             const maxW = leftAreaW - 16;
             const ratio = img.width ? Math.min(maxW / img.width, maxH / img.height) : 1;
             const drawW = (img.width || 1) * ratio;
             const drawH = (img.height || 1) * ratio;
             const imgY = headerBoxY + (headerBoxH - drawH) / 2;
             const imgX = headerBoxX + innerPad + ((leftAreaW - drawW) / 2);
             doc.addImage(logoDataUrl, 'PNG', imgX, imgY, drawW, drawH);
           }
         }catch(e){}
       }
     }catch(e){ /* ignore logo errors */ }

     // Render centered title lines inside center area
     doc.setFontSize(14);
     doc.setFont(undefined,'bold');
     titleLines.forEach((ln, idx)=>{
       const y = titleBlockTop + (idx * (lineHeight + 2)) + lineHeight;
       const textWidth = doc.getTextWidth(ln);
       const tx = centerAreaX + (centerAreaW - textWidth) / 2;
       doc.text(ln, tx, y);
     });

     // Folio on the right area, vertically centered (aligned with title block)
     doc.setFontSize(10);
     doc.setFont(undefined,'normal');
     const folioTxt = 'No. de Folio:';
     const folioX = headerBoxX + headerBoxW - rightAreaW + innerPad;
     const folioY = headerBoxY + (headerBoxH / 2) + 4;
     doc.text(folioTxt, folioX, folioY);

     // move cursor below header box + small spacing
     cursorY += headerBoxH + 8;
 
     doc.setFontSize(12);
     doc.setFont(undefined,'normal');
 
     for(let i=0;i<captured.length;++i){
       const r = captured[i];
 
       // add new page per record (clean and predictable)
       if(i > 0){
         doc.addPage();
         cursorY = margin;
       } else {
         // if first page we've already used some vertical space for title; leave cursorY as-is
       }
 
       // Header for item
       doc.setFontSize(13);
       doc.setFont(undefined,'bold');
       doc.text(`${r.code} — ${r.desc}`, margin, cursorY);
       doc.setFontSize(11);
       doc.setFont(undefined,'normal');
       cursorY += lineHeight + 4;
 
       // Basic info line
       const costoTxt = '$' + Utils.formatMoney(Number(r.cost || 0));
       doc.text(`Grupo: ${r.group}`, margin, cursorY);
       doc.text(`Costo: ${costoTxt}`, margin + usableWidth/2, cursorY);
       cursorY += lineHeight;
 
       // System / Physical / Diff / Status (if latest entry has status)
       const sys = (typeof r.systemExist !== 'undefined' && r.systemExist !== '') ? Utils.formatNumber(r.systemExist) : '-';
       const phy = (typeof r.physicalExist !== 'undefined' && r.physicalExist !== '') ? Utils.formatNumber(r.physicalExist) : '-';
       let diff = '-';
       if(sys !== '-' && phy !== '-'){
         const d = Number((Number(r.physicalExist) || 0) - (Number(r.systemExist) || 0));
         diff = Utils.formatNumber(d);
       }
       doc.text(`Existencia sistema: ${sys}`, margin, cursorY);
       doc.text(`Existencia física: ${phy}`, margin + usableWidth/2, cursorY);
       cursorY += lineHeight;
       doc.text(`Diferencia: ${diff}`, margin, cursorY);
       // show last registered time if any
       const reg = r._registeredAt ? new Date(r._registeredAt).toLocaleString() : '';
       if(reg) doc.text(`Registro: ${reg}`, margin + usableWidth/2, cursorY);
       cursorY += lineHeight;
 
 
       // print counts history summary (up to few entries) showing only Conteo y Estatus
       if(Array.isArray(r.counts) && r.counts.length){
         doc.setFontSize(11);
         doc.setFont(undefined,'bold');
        doc.text('Conteos registrados:', margin, cursorY);
         cursorY += lineHeight;
         doc.setFont(undefined,'normal');
         const entries = r.counts.slice(-6).reverse(); // show up to last 6
         entries.forEach(ent=>{
           const qty = (typeof ent.qty !== 'undefined' && ent.qty !== '') ? Utils.formatNumber(ent.qty) : '';
           const status = ent.status || '';
           const line = `${qty} • ${status}`;
           const splitted = doc.splitTextToSize(line, usableWidth);
           doc.text(splitted, margin, cursorY);
           cursorY += splitted.length * lineHeight;
         });
         cursorY += 4;
       }
 
       // collect all photo-bearing entries (in chronological order: older -> newer)
       const photoEntries = [];
       if(Array.isArray(r.counts)){
         for(let j=0;j<r.counts.length;++j){
           const ent = r.counts[j];
           if(ent && (ent._photoBlob || ent._photoBlobUrl)){
             photoEntries.push(ent);
           }
         }
       }
 
       // layout photos in two narrower columns so two images can appear at the same height
       const bottomMarginPts = 2.5 * 28.3464567; // 2.5 cm in points
       const reservedForText = 90; // space reserved for headers and brief text
       const availableHeight = doc.internal.pageSize.getHeight() - margin - bottomMarginPts - reservedForText;
       // compute column width (half usable width minus small gap) and cap it
       const gapBetweenImages = 12;
       const colWidth = Math.min((usableWidth - gapBetweenImages) / 2, imageMaxWidth * 0.5, 320);
       const imageBoxHeight = Math.max(60, Math.min(colWidth, availableHeight)); // square-like but smaller allowed
 
       // helper to render a single photo and its caption at given x,y within its column
       async function renderPhotoInBox(ent, posX, posY, boxSize){
         try{
           let dataUrl = null;
           if(ent._photoBlob){
             dataUrl = await blobToDataURL(ent._photoBlob);
           } else if(ent._photoBlobUrl){
             const resp = await fetch(ent._photoBlobUrl);
             const blob = await resp.blob();
             dataUrl = await blobToDataURL(blob);
           }
           if(!dataUrl) return { used: false };
 
           const img = new Image();
           const loaded = await new Promise((resolve)=>{
             img.onload = ()=> resolve(true);
             img.onerror = ()=> resolve(false);
             img.src = dataUrl;
           });
           if(!loaded) return { used: false };
 
           const iw = img.width || 1;
           const ih = img.height || 1;
           // scale to fit within box preserving aspect
           const ratio = Math.min(boxSize / iw, boxSize / ih);
           const drawW = iw * ratio;
           const drawH = ih * ratio;
           const drawX = posX + (boxSize - drawW) / 2;
           const drawY = posY + (boxSize - drawH) / 2;
 
           doc.addImage(dataUrl, 'JPEG', drawX, drawY, drawW, drawH);
 
           // caption: tighter spacing (closer to image) and constrained to column width
           const captionParts = [];
           if(ent.date) captionParts.push(new Date(ent.date).toLocaleString());
           if(ent.type) captionParts.push(ent.type);
           if(ent.status) captionParts.push(ent.status);
           const captionStr = captionParts.length ? captionParts.join(' • ') : '';
           if(captionStr){
             doc.setFontSize(9);
             doc.setFont(undefined,'italic');
             const captionLines = doc.splitTextToSize(captionStr, boxSize);
             const captionY = posY + boxSize + 4; // 4pt gap (closer)
             doc.text(captionLines, posX, captionY);
             // restore font
             doc.setFont(undefined,'normal');
             doc.setFontSize(12);
             return { used: true, height: boxSize + (captionLines.length * lineHeight) + 4 };
           }
 
           return { used: true, height: boxSize + 6 };
         }catch(e){
           console.warn('renderPhotoInBox error', e);
           return { used: false };
         }
       }
 
       // render photos two-per-row
       for(let p=0; p<photoEntries.length; p += 2){
         const left = photoEntries[p];
         const right = photoEntries[p+1];
 
         // check vertical space for box + minimal caption; add page if needed
         const approxCaptionLines = 1;
         const neededHeight = imageBoxHeight + (approxCaptionLines * lineHeight) + 8;
         if(cursorY + neededHeight + bottomMarginPts > doc.internal.pageSize.getHeight()){
           doc.addPage();
           cursorY = margin;
         }
 
         const leftX = margin;
         const rightX = margin + colWidth + gapBetweenImages;
         // render left
         const leftRes = await renderPhotoInBox(left, leftX, cursorY, colWidth);
         // render right if exists
         let rightRes = { used: false, height: 0 };
         if(right){
           rightRes = await renderPhotoInBox(right, rightX, cursorY, colWidth);
         }
 
         // advance cursor by the taller of the two rendered blocks (so they stay aligned)
         const usedHeights = [leftRes.height || 0, rightRes.height || 0];
         const advanceBy = Math.max(...usedHeights, imageBoxHeight) + 8; // small gap after row
         cursorY += advanceBy;
       }
 
       // divider line
       doc.setDrawColor(200);
       doc.setLineWidth(0.5);
       doc.line(margin, cursorY, pageWidth - margin, cursorY);
       cursorY += 12;
     }
 
     // Append signature block on final page (two spaces side-by-side)
     // Ensure there is room; otherwise add new page
     const sigBlockHeight = 110;
     if(cursorY + sigBlockHeight + margin > pageHeight){
       doc.addPage();
       cursorY = margin;
     }
     cursorY += 20;
     const sigWidth = (usableWidth - 40) / 2; // space for two signatures with small gap
     const leftX = margin;
     const rightX = margin + sigWidth + 40;
 
     // left signature line
     doc.setFontSize(11);
     doc.text('_____________________________', leftX, cursorY);
     doc.text('ANALISTA DE INVENTARIOS', leftX, cursorY + 16);
     doc.text('ING. GUSTAVO CHAPARRO MIRANDA', leftX, cursorY + 32);
 
     // right signature line
     doc.text('_____________________________', rightX, cursorY);
     doc.text('GERENTE DE ALMACÉN', rightX, cursorY + 16);
     doc.text('LUIS CALLEJAS BELTRÁN', rightX, cursorY + 32);
 
     // finalize and save
     doc.save('capturados_con_fotos.pdf');
   }catch(err){
     console.error('Export PDF failed', err);
     alert('Error al generar PDF: ' + (err && err.message ? err.message : String(err)));
   }
 }

// wire PDF button and enable it when data is loaded / when captures exist
const exportPdfBtn = document.getElementById('exportPdf');
if(exportPdfBtn){
  exportPdfBtn.addEventListener('click', exportPDF);
  // enable if there are captured records whenever renderCapturedList updates UI; simple hook:
  const originalRenderCapturedList = renderCapturedList;
  renderCapturedList = function(){
    originalRenderCapturedList();
    const hasCaptured = records.some(r=> typeof r.systemExist !== 'undefined' && !isNaN(Number(r.systemExist)));
    exportPdfBtn.disabled = !hasCaptured;
  };
}

/* Module selection handling: keep app locked until user selects a module */
const modal = document.getElementById('moduleModal');
let currentModule = null;

/* Module navigation: show separate module views and navigate between them */
function showModuleView(moduleName){
  currentModule = moduleName;
  // hide selector modal
  if(modal) modal.style.display = 'none';
  // hide main app list to focus on module
  const appEl = document.getElementById('app');
  if(appEl) appEl.style.display = 'none';

  // common: enable core controls (so modules can open list or run searches)
  const search = document.getElementById('search');
  if(search) search.disabled = false;
  if(document.getElementById('groupFilter')) document.getElementById('groupFilter').disabled = false;
  if(document.getElementById('clear')) document.getElementById('clear').disabled = false;
  if(document.getElementById('export')) document.getElementById('export').disabled = false;

  if(moduleName === 'inventory'){
    // inventory module: open the main app list directly so the user works against the "Capturados" area and main table
    openMainFromModule();
    if(document.getElementById('reportsView')) document.getElementById('reportsView').style.display = 'none';
    if(search) search.placeholder = 'Buscar (Captura de Inventario)';
  } else if(moduleName === 'reports'){
    if(document.getElementById('inventoryView')) document.getElementById('inventoryView').style.display = 'none';
    if(document.getElementById('reportsView')) document.getElementById('reportsView').style.display = 'flex';
    if(document.getElementById('inventoryView')) document.getElementById('inventoryView').style.display = 'none';
    if(search) search.placeholder = 'Buscar (Generar Reportes)';
  }
  // render current filtered list in background so export/list operations work
  applyFilters();
}

/* return to module selector */
function returnToSelector(){
  // hide module views
  if(document.getElementById('inventoryView')) document.getElementById('inventoryView').style.display = 'none';
  if(document.getElementById('reportsView')) document.getElementById('reportsView').style.display = 'none';
  // show selector modal
  if(modal) modal.style.display = 'flex';
  // keep app hidden until user opens it from the selector or module
  if(document.getElementById('app')) document.getElementById('app').style.display = 'none';
}

/* open the main list from a module (keeps module selection active but shows the list) */
function openMainFromModule(){
  if(document.getElementById('app')) document.getElementById('app').style.display = 'flex';
  // hide module panels but keep modal hidden
  if(document.getElementById('inventoryView')) document.getElementById('inventoryView').style.display = 'none';
  if(document.getElementById('reportsView')) document.getElementById('reportsView').style.display = 'none';
  applyFilters();
}

/* Wire up modal buttons to navigate to module views - attach after DOM ready and guard elements */
document.addEventListener('DOMContentLoaded', ()=>{
  const btnInv = document.getElementById('modInventory');
  const btnRep = document.getElementById('modReports');

  if(btnInv) btnInv.addEventListener('click', ()=>{ showModuleView('inventory'); });
  if(btnRep) btnRep.addEventListener('click', ()=>{ showModuleView('reports'); });
});

/* Back / open main buttons inside module views */
document.addEventListener('DOMContentLoaded', ()=>{
  const backInv = document.getElementById('backFromInventory');
  const backRep = document.getElementById('backFromReports');
  const openInv = document.getElementById('openMainFromInventory');
  const openRep = document.getElementById('openMainFromReports');
  const focusSearchBtn = document.getElementById('focusSearchFromInventory');

  if(backInv) backInv.addEventListener('click', returnToSelector);
  if(backRep) backRep.addEventListener('click', returnToSelector);
  if(openInv) openInv.addEventListener('click', openMainFromModule);
  if(openRep) openRep.addEventListener('click', openMainFromModule);

  // wire "Buscar código" button: ensure inventory module is active, open main list and focus search
  if(focusSearchBtn) focusSearchBtn.addEventListener('click', ()=>{
    // activate inventory module view (keeps module state)
    showModuleView('inventory');
    // open the main list and focus the search input for immediate typing
    openMainFromModule();
    const s = document.getElementById('search');
    if(s){
      s.disabled = false;
      s.focus();
      // show suggestions for current value (helps user start typing/selecting)
      renderSuggestions(s.value || '');
    }
  });
});

/* ensure selector modal shown on initial load (app hidden until module chosen) */
document.getElementById('app').style.display = 'none';
if(modal){
  modal.style.display = 'flex';
}

/* Start: use DataLoader to fetch and parse records, then populate UI state */
DataLoader.loadFromTextFile('./data.txt').then(result=>{
  records = result.records;
  groups = Array.from(new Set(records.map(r=>r.group))).sort();
  // populate group filter
  groups.forEach(g=>{
    const opt = document.createElement('option');
    opt.value = g;
    opt.textContent = g;
    groupFilter.appendChild(opt);
  });
  applyFilters();
  // initial render of captured list (if any defaults were present)
  renderCapturedList();
}).catch(err=>{
  console.error(err);
  tbody.innerHTML = `<tr><td colspan="4">Error al cargar data.txt</td></tr>`;
});

/* --- Mini calculator logic: handle digits, ops, =, clear and paste --- */
(function(){
  const calc = document.getElementById('miniCalc');
  if(!calc) return;

  const display = calc.querySelector('#calcDisplay');
  const keys = calc.querySelector('.calc-keys');

  // Calculator state
  let state = {
    displayValue: '0',
    firstOperand: null,
    operator: null,
    waitingForSecond: false
  };

  function updateDisplay(){
    if(display) display.textContent = state.displayValue;
  }

  function inputDigit(d){
    if(state.waitingForSecond){
      state.displayValue = String(d);
      state.waitingForSecond = false;
    } else {
      state.displayValue = (state.displayValue === '0') ? String(d) : (state.displayValue + String(d));
    }
  }

  function inputDecimal(dot){
    if(state.waitingForSecond){
      state.displayValue = '0' + dot;
      state.waitingForSecond = false;
      return;
    }
    if(!state.displayValue.includes(dot)){
      state.displayValue += dot;
    }
  }

  function handleOperator(nextOperator){
    const inputValue = parseFloat(state.displayValue);
    if(state.operator && state.waitingForSecond){
      state.operator = nextOperator;
      return;
    }
    if(state.firstOperand === null && !isNaN(inputValue)){
      state.firstOperand = inputValue;
    } else if(state.operator){
      const result = performCalculation(state.operator, state.firstOperand, inputValue);
      state.displayValue = String((Math.round((result + Number.EPSILON) * 1000000) / 1000000));
      state.firstOperand = result;
    }
    state.waitingForSecond = true;
    state.operator = nextOperator;
  }

  function performCalculation(op, a, b){
    a = Number(a); b = Number(b);
    switch(op){
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return b === 0 ? 0 : a / b;
    }
    return b;
  }

  function calculateEquals(){
    if(state.operator === null || state.firstOperand === null) return;
    const inputValue = parseFloat(state.displayValue);
    const result = performCalculation(state.operator, state.firstOperand, inputValue);
    state.displayValue = String((Math.round((result + Number.EPSILON) * 1000000) / 1000000));
    state.firstOperand = null;
    state.operator = null;
    state.waitingForSecond = false;
  }

  function clearAll(){
    state.displayValue = '0';
    state.firstOperand = null;
    state.operator = null;
    state.waitingForSecond = false;
  }

  // Button click handling delegated to keys container
  keys.addEventListener('click', (ev)=>{
    const btn = ev.target.closest('button');
    if(!btn) return;
    ev.preventDefault();
    ev.stopPropagation();

    if(btn.classList.contains('calc-key')){
      const val = btn.getAttribute('data-val');
      if(val === '.') inputDecimal('.');
      else inputDigit(val);
      updateDisplay();
      return;
    }

    if(btn.classList.contains('calc-op')){
      const op = btn.getAttribute('data-op');
      handleOperator(op);
      updateDisplay();
      return;
    }

    if(btn.classList.contains('calc-eq') || btn.id === 'calcEquals'){
      calculateEquals();
      updateDisplay();
      return;
    }

    if(btn.classList.contains('calc-action') && btn.id === 'calcClear'){
      clearAll();
      updateDisplay();
      return;
    }

    if(btn.classList.contains('calc-action') && btn.id === 'calcPaste'){
      // paste the current display value into existence física input (if modal open)
      const phys = document.getElementById('existPhysical') || document.getElementById('existPhysicalInput') || existPhysicalInput;
      if(phys){
        // ensure numeric string normalized (remove leading +)
        let v = state.displayValue.replace(/^\+/, '');
        // if it's empty or not a number, do nothing
        if(v === '' || isNaN(Number(v))) return;
        phys.value = v;
        phys.focus();
      }
      return;
    }
  });

  // keyboard support while calc focused: optional small helper
  calc.addEventListener('keydown', (ev)=>{
    const k = ev.key;
    if(/\d/.test(k)) { inputDigit(k); updateDisplay(); ev.preventDefault(); }
    else if(k === '.' || k === ','){ inputDecimal('.'); updateDisplay(); ev.preventDefault(); }
    else if(k === '+'||k === '-'||k === '*'||k ==='/'){ handleOperator(k); updateDisplay(); ev.preventDefault(); }
    else if(k === 'Enter' || k === '='){ calculateEquals(); updateDisplay(); ev.preventDefault(); }
    else if(k === 'Escape'){ clearAll(); updateDisplay(); ev.preventDefault(); }
  });

  // initialize
  updateDisplay();

  // wire the calculator "Cerrar" button to hide the mini calculator cleanly
  const calcCloseBtn = document.getElementById('calcClose');
  if(calcCloseBtn){
    calcCloseBtn.addEventListener('click', (ev)=>{
      ev.preventDefault();
      ev.stopPropagation();
      const mc = document.getElementById('miniCalc');
      if(mc){
        mc.style.display = 'none';
        mc.setAttribute('aria-hidden','true');
      }
      // return focus to physical existence input if present
      const phys = document.getElementById('existPhysical') || existPhysicalInput;
      if(phys) phys.focus();
    });
  }
})();