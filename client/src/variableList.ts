export interface DeclaredName {
  name: string;
  start: number;
}

// Preserve column offsets when a string contains a comma, a brace or a semicolon.
export function declarationCode(line: string): string {
  return line.replace(/"[^"]*"|'[^']*'/g, text => ' '.repeat(text.length)).split(';')[0];
}

export function getVariableListNames(list: string, offset: number): DeclaredName[] {
  const names: DeclaredName[] = [];
  let depth = 0;
  let start = 0;

  // Only top-level commas introduce another variable.
  for (let i = 0; i <= list.length; i++) {
    const char = list[i];
    if (char === '[' || char === '{' || char === '(') depth++;
    if (char === ']' || char === '}' || char === ')') depth = Math.max(0, depth - 1);
    if (i < list.length && (char !== ',' || depth !== 0)) continue;

    const match = /^\s*([^\s=\[]+)/.exec(list.slice(start, i));
    if (match) {
      names.push({ name: match[1], start: offset + start + match[0].length - match[1].length });
    }
    start = i + 1;
  }
  return names;
}
