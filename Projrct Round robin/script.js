const COLORS = ['#2f6fed', '#d6336c', '#0f9d84', '#e08a00', '#7b4bc4', '#2f9e44', '#0b7fc4', '#c2410c'];
const UNIT = 44; // lebar piksel per 1 satuan waktu di diagram

const rowsEl = document.getElementById('rows');
const errorEl = document.getElementById('error');
const resultEl = document.getElementById('result');
const ganttEl = document.getElementById('gantt');

let lastSim = null;

/* ---------- Input ---------- */

function addRow(name, at, bt) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="f-name" value="${name}" aria-label="Nama proses"></td>
    <td><input type="number" class="f-at" min="0" value="${at}" aria-label="Waktu datang"></td>
    <td><input type="number" class="f-bt" min="1" value="${bt}" aria-label="Waktu eksekusi"></td>
    <td><button type="button" class="del">Hapus</button></td>`;
  tr.querySelector('.del').addEventListener('click', () => {
    if (rowsEl.children.length > 1) tr.remove();
    else showError('Minimal harus ada satu proses.');
  });
  rowsEl.appendChild(tr);
}

function nextName() {
  return 'P' + (rowsEl.children.length + 1);
}

function readInput() {
  const q = Number(document.getElementById('quantum').value);
  if (!Number.isInteger(q) || q < 1) {
    return { error: 'Time quantum harus bilangan bulat minimal 1.' };
  }
  const list = [];
  for (const tr of rowsEl.children) {
    const name = tr.querySelector('.f-name').value.trim();
    const at = Number(tr.querySelector('.f-at').value);
    const bt = Number(tr.querySelector('.f-bt').value);
    if (!name) return { error: 'Setiap proses harus punya nama.' };
    if (!Number.isInteger(at) || at < 0) {
      return { error: `Waktu datang ${name} harus bilangan bulat 0 atau lebih.` };
    }
    if (!Number.isInteger(bt) || bt < 1) {
      return { error: `Waktu eksekusi ${name} harus bilangan bulat minimal 1.` };
    }
    list.push({ name, at, bt });
  }
  return { q, list };
}

function showError(msg) {
  errorEl.textContent = msg;
}

/* ---------- Algoritma Round Robin ---------- */

function simulate(list, q) {
  const procs = list.map((p, i) => ({ ...p, i, rem: p.bt, ft: 0 }));
  const byArrival = [...procs].sort((a, b) => a.at - b.at || a.i - b.i);
  const queue = [];
  const gantt = [];
  let t = 0, next = 0, done = 0;

  // Masukkan semua proses yang sudah datang pada waktu t ke antrean
  const admit = () => {
    while (next < byArrival.length && byArrival[next].at <= t) {
      queue.push(byArrival[next++]);
    }
  };

  while (done < procs.length) {
    admit();
    if (queue.length === 0) {
      // CPU menganggur sampai proses berikutnya datang
      const start = t;
      t = byArrival[next].at;
      gantt.push({ idle: true, start, end: t });
      continue;
    }
    const cur = queue.shift();
    const run = Math.min(q, cur.rem);
    const start = t;
    t += run;
    cur.rem -= run;
    gantt.push({ idx: cur.i, name: cur.name, start, end: t });
    admit(); // proses yang datang selama jatah ini masuk lebih dulu
    if (cur.rem > 0) queue.push(cur);
    else { cur.ft = t; done++; }
  }
  return { procs, gantt };
}

/* ---------- Tampilan hasil ---------- */

function renderGantt(gantt) {
  ganttEl.innerHTML = '';
  gantt.forEach((g, n) => {
    const el = document.createElement('div');
    el.className = 'slice' + (g.idle ? ' idle' : '');
    el.style.width = (g.end - g.start) * UNIT + 'px';
    el.style.animationDelay = n * 0.25 + 's';
    if (g.idle) el.textContent = 'idle';
    else {
      el.textContent = g.name;
      el.style.background = COLORS[g.idx % COLORS.length];
    }
    const tick = document.createElement('span');
    tick.className = 'tick' + (n === 0 ? ' first' : '');
    tick.textContent = g.start;
    if (n === 0) tick.style.left = '0';
    else tick.style.left = '0';
    el.appendChild(tick);
    if (n === gantt.length - 1) {
      const end = document.createElement('span');
      end.className = 'tick end';
      end.textContent = g.end;
      el.appendChild(end);
    }
    ganttEl.appendChild(el);
  });
}

function renderTable(procs) {
  const body = document.getElementById('out-rows');
  body.innerHTML = '';
  let sumTat = 0, sumWt = 0;
  procs.forEach(p => {
    const tat = p.ft - p.at;
    const wt = tat - p.bt;
    sumTat += tat;
    sumWt += wt;
    const tr = document.createElement('tr');
    tr.innerHTML = `<td><strong>${p.name}</strong></td><td>${p.at}</td><td>${p.bt}</td><td>${p.ft}</td><td>${tat}</td><td>${wt}</td>`;
    body.appendChild(tr);
  });
  const n = procs.length;
  document.getElementById('avg-tat').textContent = (sumTat / n).toFixed(2);
  document.getElementById('avg-wt').textContent = (sumWt / n).toFixed(2);
  renderCalc(procs, sumTat, sumWt);
}

function renderCalc(procs, sumTat, sumWt) {
  const n = procs.length;
  const tats = procs.map(p => p.ft - p.at);
  const wts = procs.map((p, i) => tats[i] - p.bt);
  let html = '';
  procs.forEach((p, i) => {
    html += `
      <div class="calc-item">
        <strong>${p.name}</strong>
        <span>Turnaround = ${p.ft} − ${p.at} = <b>${tats[i]}</b></span>
        <span>Waiting = ${tats[i]} − ${p.bt} = <b>${wts[i]}</b></span>
      </div>`;
  });
  html += `
    <div class="calc-item total">
      <strong>Rata-rata</strong>
      <span>Turnaround = (${tats.join(' + ')}) / ${n} = ${sumTat} / ${n} = <b>${(sumTat / n).toFixed(2)}</b></span>
      <span>Waiting = (${wts.join(' + ')}) / ${n} = ${sumWt} / ${n} = <b>${(sumWt / n).toFixed(2)}</b></span>
    </div>`;
  document.getElementById('calc').innerHTML = html;
}

function run() {
  showError('');
  const input = readInput();
  if (input.error) { showError(input.error); return; }
  lastSim = simulate(input.list, input.q);
  renderGantt(lastSim.gantt);
  renderTable(lastSim.procs);
  resultEl.hidden = false;
  resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- Event ---------- */

document.getElementById('add').addEventListener('click', () => addRow(nextName(), 0, 4));
document.getElementById('run').addEventListener('click', run);
document.getElementById('replay').addEventListener('click', () => {
  if (lastSim) renderGantt(lastSim.gantt);
});

// Data contoh awal
[['P1', 0, 5], ['P2', 1, 3], ['P3', 2, 8], ['P4', 3, 6]].forEach(r => addRow(...r));