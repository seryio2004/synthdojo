import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';
import ts from 'typescript';

// Run the actual TypeScript core modules without a browser or generated files.
export function loadCore(name) {
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = { exports: {} };
    cache.set(filename, module);
    const code = ts.transpileModule(readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const require = (specifier) => specifier.startsWith('.')
      ? load(resolve(dirname(filename), `${specifier}.ts`))
      : createRequire(filename)(specifier);
    runInThisContext(`(function(require, module, exports) {${code}\n})`, { filename })(require, module, module.exports);
    return module.exports;
  }
  return load(resolve('src/core', `${name}.ts`));
}
