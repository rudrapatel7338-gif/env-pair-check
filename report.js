// Only pass the summary returned by inspect(). Escape all dynamic labels.
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

const css = `
*{box-sizing:border-box}body{margin:0;color:#172e32;background:#f3f6f5;font:15px/1.5 system-ui,sans-serif}
main{max-width:1120px;margin:auto;padding:36px 28px 50px}header,.tools,.brand,.stats{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header,.tools{justify-content:space-between}header{padding-bottom:20px;border-bottom:1px solid #cedbd7;font-weight:650}
.brand{font:700 17px monospace;letter-spacing:-.5px}.mark{background:#124f49;color:white;padding:6px 8px;border-radius:9px}
small,footer{color:#536967;font-size:13px}h1{font-size:clamp(28px,4vw,42px);line-height:1.15;letter-spacing:-1.5px;margin:32px 0 10px}
p{margin:6px 0 20px;color:#405958}.stats{margin:24px 0;display:grid;grid-template-columns:repeat(4,1fr)}
.stat{background:#fff;border:1px solid #d8e3e0;border-radius:12px;padding:14px 20px;color:#4d6665;font-size:14px}
b{display:block;color:#153f3b;font-size:30px;line-height:1.25;font-variant-numeric:tabular-nums}
section{background:white;border-radius:14px;border:1px solid #d6e2df;overflow:hidden}
.tools{padding:16px}input,button{font:inherit;font-size:14px;background:#fff;color:inherit;border-radius:8px;border:1px solid #bdd0cb;padding:9px 14px}
input{max-width:100%;width:260px}button{cursor:pointer;font-weight:600}button[aria-pressed=true]{background:#124f49;color:white}
.scroll{overflow:auto}table{border-collapse:collapse;width:100%;text-align:left;white-space:nowrap}th,td{padding:12px 20px;border-top:1px solid #e3ebe9}
thead th{font-size:13px;color:#365853;background:#f1f7f5}tbody th{font:600 14px monospace}tr:hover{background:#f8fbfa}
.badge{display:inline-block;padding:3px 9px;font-size:13px;border-radius:6px;font-weight:600}
.set{color:#116647;background:#e2f6eb}.absent{color:#667975}.extra{color:#3a4f9a;background:#ebefff}
.blank,.warn{color:#864408;background:#fff1d8}.missing{color:#a33036;background:#ffe8e8}.warn{margin-left:8px;font:600 12px system-ui;padding:3px 6px;border-radius:4px}
td small{margin-left:8px;font:12px monospace}footer{padding-top:16px}aside{margin:18px 0;background:#fff5df;padding:14px 18px;border-radius:10px;color:#704414}
#empty{padding:15px}code{font-weight:600}li{margin:8px 0}
@media(max-width:650px){main{padding:18px 12px}.stats{grid-template-columns:1fr 1fr;gap:8px}.stat{padding:10px 14px}
th,td{padding:10px 12px}input{width:100%}.tools{gap:8px}.warn{display:block;width:max-content;margin:4px 0 0}}
@media print{.tools{display:none}.scroll{overflow:visible}main{padding:0}th,td{padding:6px}tr[hidden]{display:table-row}}
`;

function matrix({ columns, rows }) {
  const flagged = rows.filter(r => r.flagged).length;
  const review = rows.filter(r => r.review).map(r => '<code>' + esc(r.key) + '</code>');
  const stats = [[columns.length, 'Environments'], [rows.length, 'Unique keys'],
    [flagged, 'Keys to review'], [review.length, 'Public name warnings']];
  const cells = rows.map(row => {
    const heading = esc(row.key) + (row.review ? '<span class="warn">Check prefix</span>' : '');
    const values = row.cells.map(({ status, line }) => {
      const label = status === 'absent' ? '—' : status[0].toUpperCase() + status.slice(1);
      const at = line ? '<small>L' + esc(line) + '</small>' : '';
      return '<td><span class="badge ' + esc(status) + '">' + esc(label) + '</span>' + at + '</td>';
    });
    return '<tr data-flag="' + row.flagged + '"><th scope="row">' + heading + '</th>' + values.join('') + '</tr>';
  });
  return `
    <p>Compare required keys across files. Line numbers point to the corresponding environment file.</p>
    <div class="stats">${stats.map(([n, label]) => '<div class="stat"><b>' + n + '</b>' + label + '</div>').join('')}</div>
    ${review.length ? '<aside><strong>Check browser visibility</strong> &nbsp;' + review.join(', ') +
      ' — these names combine a public prefix with a sensitive term. Check how your build handles them. Names alone cannot establish exposure.</aside>' : ''}
    <section><div class="tools">
      <input type="search" placeholder="Search keys" aria-label="Search keys" id="query">
      <small aria-live="polite" id="count">${rows.length} of ${rows.length} keys</small>
      <button type="button" aria-pressed="false" id="filter">Only keys to review</button>
    </div>
    <div class="scroll" tabindex="0" role="region" aria-label="Environment comparison">
    <table><thead><tr><th scope="col">Variable</th>${columns.map(c => '<th scope="col">' + esc(c) + '</th>').join('')}</tr></thead>
    <tbody>${cells.join('')}</tbody></table><p id="empty" hidden>No matching keys. Try another search or turn off the filter.</p></div></section>
    <footer>Set = nonblank &nbsp; · &nbsp; Missing = required key absent &nbsp; · &nbsp; Blank = empty value &nbsp; · &nbsp; Extra = outside the template &nbsp; · &nbsp; — = optional key absent</footer>
    <script>
      const input = document.getElementById('query');
      const toggle = document.getElementById('filter');
      const rows = Array.from(document.querySelectorAll('tbody tr'));
      function update() {
        const term = input.value.trim().toLowerCase();
        const only = toggle.getAttribute('aria-pressed') === 'true';
        let shown = 0;
        for (const row of rows) {
          const key = row.cells[0].firstChild.textContent.toLowerCase();
          row.hidden = !key.includes(term) || (only && row.dataset.flag !== 'true');
          if (!row.hidden) shown++;
        }
        document.getElementById('count').textContent = shown + ' of ' + rows.length + ' keys';
        document.getElementById('empty').hidden = shown !== 0;
      }
      input.addEventListener('input', update);
      toggle.addEventListener('click', () => {
        toggle.setAttribute('aria-pressed', String(toggle.getAttribute('aria-pressed') !== 'true'));
        update();
      });
    </script>`;
}

export function renderHtml(result) {
  const content = result.errors
    ? '<p>Fix these input errors and rerun the check. Comparison paused.</p><ul>' +
      result.errors.map(e => '<li>' + [e.source, e.line && 'line ' + e.line, e.type, e.key]
        .filter(Boolean).map(esc).join(' · ') + '</li>').join('') + '</ul>'
    : matrix(result);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
    <title>Environment comparison | env-pair-check</title><style>${css}</style></head>
    <body><main><header><div class="brand"><span class="mark">{=}</span>env-pair-check</div><small>Offline report &nbsp; / &nbsp; Values omitted</small></header>
    <h1>Environment comparison</h1>${content}
    <footer>Key names and environment labels are visible. Review before sharing.</footer></main></body></html>`;
}
