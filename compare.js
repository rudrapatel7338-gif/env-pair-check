// Keep presence information only. Invalid lines may contain secrets.
export function parse(text, source) {
  const keys = new Map();
  const issues = [];
  const lines = text.split(/\r\n?|\n/);
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const entry = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    const at = { source, line: index + 1 };
    if (!entry) {
      issues.push({ type: 'invalid', ...at });
      continue;
    }
    const [, key, rhs] = entry;
    const value = singleLineValue(rhs);
    if (value === null) {
      // Stop before a possible multiline continuation gets treated as a key.
      issues.push({ type: 'invalid', ...at });
      break;
    }
    if (keys.has(key)) issues.push({ type: 'duplicate', key, ...at });
    keys.set(key, { line: at.line, empty: !value.trim() });
  }
  return { keys, issues };
}

function singleLineValue(rhs) {
  if (!/^['"`]/.test(rhs)) return rhs.split('#', 1)[0];
  for (let i = 1; i < rhs.length; i++) {
    if (rhs[i] === '\\') {
      i++;
    } else if (rhs[i] === rhs[0]) {
      return /^\s*(?:#.*)?$/.test(rhs.slice(i + 1)) ? rhs.slice(1, i) : null;
    }
  }
  return null;
}

export function compare(template, local, { strict = false } = {}) {
  const expected = parse(template, 'template');
  const actual = parse(local, 'local');
  const issues = [...expected.issues, ...actual.issues];
  if (issues.some(item => item.type === 'invalid')) return issues;
  if (!expected.keys.size) return [...issues, { type: 'empty-template', source: 'template' }];

  for (const [key, origin] of expected.keys) {
    const entry = actual.keys.get(key);
    if (!entry) issues.push({ type: 'missing', key, source: 'template', line: origin.line });
    else if (entry.empty) issues.push({ type: 'blank', key, source: 'local', line: entry.line });
  }
  if (strict) {
    for (const [key, entry] of actual.keys) {
      if (!expected.keys.has(key)) issues.push({ type: 'extra', key, source: 'local', line: entry.line });
    }
  }
  return issues;
}
