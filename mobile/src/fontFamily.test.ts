/// <reference types="node" />
// This test reads the source files: it runs in Node, so it needs the Node types.
import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

const ROOT = join(__dirname, '..');

/** Source files of the app (screens, components, routes), tests left out. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

// React Native has no app-wide default font: every text style must name the family,
// or Android draws it with the system font (ADR-0022).
describe('fontFamily', () => {
  const files = [...sourceFiles(join(ROOT, 'src')), ...sourceFiles(join(ROOT, 'app'))];

  it.each(files.map((file) => [relative(ROOT, file), file]))('%s: every text style uses Manrope', (_, file) => {
    const source = readFileSync(file, 'utf8');
    const textStyles = source.match(/\{[^{}]*\bfontSize:[^{}]*\}/g) ?? [];
    const missing = textStyles.filter((style) => !/\bfontFamily\b/.test(style));

    expect(missing).toEqual([]);
  });
});
