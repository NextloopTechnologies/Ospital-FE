// Test-only ESM resolve hooks for `node --test`:
// - "next/server" -> "next/server.js" (the next package has no exports map)
// - "@/foo" -> "<project root>/foo(.ts|.tsx|.js)" (tsconfig path alias)
// - image imports become placeholder objects; "../dir" resolves to "../dir/index.ts"
// - project .ts/.mts/.tsx files are compiled with the TypeScript compiler (automatic JSX runtime), so components
//   can be rendered in tests and enums work without Node's transform flag
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);
const ts = createRequire(import.meta.url)("typescript");

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/server" || specifier === "next/link") return nextResolve(`${specifier}.js`, context);

  if (specifier.startsWith("@/")) {
    const base = fileURLToPath(new URL(specifier.slice(2), root));
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}/index.ts`]) {
      // a directory such as "@/assets" is skipped here; its "/index.ts" candidate is the file to load
      if (existsSync(candidate) && statSync(candidate).isFile()) {
        try {
          return nextResolve(pathToFileURL(candidate).href, context);
        } catch {
          // directory or unreadable; try the next candidate
        }
      }
    }
  }

  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    // directory import such as "../assets" -> "../assets/index.ts" (bundler-style resolution)
    if (error?.code === "ERR_UNSUPPORTED_DIR_IMPORT") return nextResolve(`${specifier.replace(/\/$/, "")}/index.ts`, context);
    // extensionless relative import such as "./ImagePreview" -> "./ImagePreview.tsx" (bundler-style resolution)
    if (error?.code === "ERR_MODULE_NOT_FOUND" && specifier.startsWith(".")) {
      for (const suffix of [".ts", ".tsx", ".js", "/index.ts", "/index.tsx"]) {
        try {
          return await nextResolve(`${specifier}${suffix}`, context);
        } catch {
          // try the next suffix
        }
      }
    }
    throw error;
  }
}

export async function load(url, context, nextLoad) {
  // images are imported by the app for next/image; tests only need a placeholder object
  if (/\.(png|jpe?g|svg|webp|gif|ico)$/.test(url)) {
    return { format: "module", source: "export default { src: '/test-asset', width: 1, height: 1 };", shortCircuit: true };
  }
  if (!/\.(tsx|ts|mts)$/.test(url) || url.includes("/node_modules/")) return nextLoad(url, context);
  const file = fileURLToPath(url);
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    fileName: file,
  });
  return { format: "module", source: outputText, shortCircuit: true };
}
