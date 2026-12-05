import fs from 'node:fs';
import * as guard from './check-ui-consistency.mjs';

const targetRules = [
  { set: 'LEGACY_OVERLAY_BASELINE', type: 'inline_modal_antipattern' },
  { set: 'LEGACY_TABLE_BASELINE', type: 'inline_table_antipattern' },
  { set: 'LEGACY_RAW_BUTTON_BASELINE', type: 'raw_button_antipattern' },
  { set: 'LEGACY_RAW_INPUT_BASELINE', type: 'raw_input_antipattern' },
  { set: 'LEGACY_STATUS_CHIP_BASELINE', type: 'local_status_chip_antipattern' },
  { set: 'LEGACY_TEXT_LOADING_BASELINE', type: 'text_loading_antipattern' },
  { set: 'LEGACY_RAW_MONEY_BASELINE', type: 'raw_money_antipattern' },
  { set: 'LEGACY_RAW_TOAST_ERROR_BASELINE', type: 'raw_toast_error_antipattern' },
];

function rewriteSet(sourceText, exportName, values) {
  const re = new RegExp(`export const ${exportName} = new Set\\(([\\s\\S]*?)\\);`);
  if (!re.test(sourceText)) {
    throw new Error(`Set not found: ${exportName}`);
  }
  const sorted = [...values].sort();
  const lines = sorted.length > 0 ? `\n${sorted.map((p) => `  "${p}",`).join('\n')}\n` : '\n';
  const next = `export const ${exportName} = new Set([${lines}]);`;
  return sourceText.replace(re, next);
}

function rewriteCap(sourceText, key, value) {
  const re = new RegExp(`(${key}:\\s*)\\d+`);
  if (!re.test(sourceText)) {
    throw new Error(`CAP key not found: ${key}`);
  }
  return sourceText.replace(re, `$1${value}`);
}

function main() {
  const scriptPath = 'scripts/check-ui-consistency.mjs';
  let text = fs.readFileSync(scriptPath, 'utf8');
  const summary = [];

  for (const rule of targetRules) {
    const setRef = guard[rule.set];
    const original = [...setRef];
    setRef.clear();

    const violations = guard.scanUiConsistencyViolations()
      .filter((v) => v.type === rule.type)
      .map((v) => v.file);
    const violatingFiles = new Set(violations);
    const next = original.filter((file) => violatingFiles.has(file));

    text = rewriteSet(text, rule.set, next);
    text = rewriteCap(text, rule.set, next.length);

    summary.push({
      set: rule.set,
      before: original.length,
      after: next.length,
      pruned: original.length - next.length,
    });
  }

  fs.writeFileSync(scriptPath, text, 'utf8');
  console.log(JSON.stringify(summary, null, 2));
}

main();
