# Vendored Typst compiler and fonts

This directory is a **verbatim copy** of third-party build artifacts. Nothing
here is modified: the files are the bytes published by their projects. The
Spanish notes for teachers live in `README.md` at the repository root; this file
is the technical record that `tests/informe/vendor.test.js` checks (every
SHA-256 below must match the file on disk).

## 1. Compiler (WebAssembly)

| | |
| --- | --- |
| Package | `@myriaddreamin/typst-ts-web-compiler` |
| Version | `0.7.0` |
| Upstream | <https://github.com/Myriad-Dreamin/typst.ts> |
| Typst version inside the WASM | **0.14.2** (the generated PDFs record `Creator: Typst 0.14.2`) |
| License | Apache-2.0 (`LICENSE`, copied from the upstream repository tag `v0.7.0`: <https://raw.githubusercontent.com/Myriad-Dreamin/typst.ts/v0.7.0/LICENSE>) |
| Tarball | <https://registry.npmjs.org/@myriaddreamin/typst-ts-web-compiler/-/typst-ts-web-compiler-0.7.0.tgz> |
| npm integrity | `sha512-nMwMcfOBy5pABPDuVM7/u8425SxhPUM+OJe6daqqgVOT3+neCTz4JKwx2L8XasfEHTNvd0cUI07LR9q5ADo7Gw==` |
| Tarball SHA-256 | `07aa4e9a92632eba4898df1e09c9b91456e3c0c6e0ac8d44375979f2375e4cca` (10 855 680 bytes) |

Only three of the package files are copied, on purpose (`npm pack` also ships
`wasm-pack-shim.mjs`, which is **not** copied because it needs `new Function`
to import `fs`):

| File | SHA-256 | Size (bytes) |
| --- | --- | --- |
| `typst_ts_web_compiler.mjs` | `96735c6da3dd220255ba368e34c695227fc67e0b4104e7a8e039dd9bc2fc5312` | 59 874 |
| `typst_ts_web_compiler_bg.wasm` | `1fc968438a672366dfec39c96c842c26ed29caff4eb1bcaab19a6c60867de5fd` | 28 325 178 |
| `typst_ts_web_compiler.d.ts` | `3ab44c13ea19bdb8347e537bebcbba26260af3a925c49659f2f987acfb887970` | 10 251 |
| `typst_ts_web_compiler_bg.wasm.d.ts` | `708d6892b2b82cfc9f71919c5f4f419f115a2fd2e6c7fba791c8ef20dd53b961` | 6 050 |
| `LICENSE` | `06292ffcdd7d313747999255a8411e14933df33e24427a46d169cc5ff845227c` | 11 348 |

The two `.d.ts` files are reference only: they document the JavaScript API
(`TypstCompilerBuilder`, `add_raw_font`, `set_inputs`, `add_source`,
`map_shadow`, `reset_shadow`, `compile`) and are never loaded at runtime.

The compiler is used through a thin wrapper, `extension/informe/motor-typst.js`,
which initialises the glue with the **WASM bytes** (`WebAssembly.instantiate`,
never a URL) so the WASM is instantiated from the packaged file and never
fetched, and which intercepts the glue's `new Function` calls with a whitelist
(§3) because the extension's CSP does not allow them.

## 2. Fonts

Libertinus Serif, Regular and Bold, from the pinned tag **`v0.14.2`** of
<https://github.com/typst/typst-assets> (the font set that ships with the Typst
release used by the compiler):

| File | Source URL | SHA-256 | Size (bytes) |
| --- | --- | --- | --- |
| `fonts/LibertinusSerif-Regular.otf` | <https://raw.githubusercontent.com/typst/typst-assets/v0.14.2/files/fonts/LibertinusSerif-Regular.otf> | `fcf06307a77367394fcb0ccb241e59eea70dba3d732be309647611224679c733` | 337 132 |
| `fonts/LibertinusSerif-Bold.otf` | <https://raw.githubusercontent.com/typst/typst-assets/v0.14.2/files/fonts/LibertinusSerif-Bold.otf> | `0264914210ed51b3231ebc92ce529e9f2e166ba9eebf0cd4a579558690a27b64` | 293 908 |
| `OFL.txt` | <https://raw.githubusercontent.com/alerque/libertinus/v7.051/OFL.txt> | `9aeecc8107c489ec1ec0068b0313e531a760edf3493705b32ab8ab8215a8794e` | 4 426 |

Libertinus Serif is licensed under the **SIL Open Font License 1.1**
(`OFL.txt`). Only Regular and Bold are vendored (the template uses no italic
and no other weight); anything else would be dead weight in the extension.

The template names the family as `"Libertinus Serif"`, which is the family name
inside both `.otf` files. Typst resolves it from the fonts handed to the
compiler with `add_raw_font`, so a machine without Libertinus installed still
produces the same PDF.

## 3. CSP: the `Function` shim (RD-02, RP-06, RT-08)

The extension's only extra CSP permission is `script-src 'self'
'wasm-unsafe-eval'` (Firefox ≥ 102, Chrome ≥ 97): what `WebAssembly.instantiate`
needs. `'unsafe-eval'` is **not** requested, so the browser forbids `eval(...)`
and `new Function(...)` inside the extension pages.

The wasm-bindgen glue calls `new Function(...)` nonetheless. It happens in two
bridge imports, `__wbg_new_no_args_*` (`.mjs` line ~1409) and
`__wbg_new_with_args_*` (line ~1413), and the WASM reaches them from
`new TypstCompilerBuilder()` and `set_dummy_access_model()` — without them the
engine does not start. A probe (recorded below) showed that the code strings
passed are **always constants of the WASM itself**, never data: no student data
can travel through that path.

Because these files are vendored byte to byte (§6), the wrapper does not patch
them. Instead, around every call into the glue/compiler (`init`, builder
construction, `add_raw_font`, `set_dummy_access_model`, `build`, `add_source`,
`set_inputs`, `map_shadow`, `reset_shadow`, `compile`) it temporarily replaces
`globalThis.Function` with a `Proxy` of the page's real one, whose `construct`
and `apply` traps compare the argument list (as `JSON.stringify`) against this
exact whitelist and return a hand-written equivalent:

| Arguments (exact) | Equivalent returned |
| --- | --- |
| `["return 0"]` | `() => 0` |
| `["return true"]` | `() => true` |
| `["path","return path"]` | `(path) => path` |
| `["throw new Error('Dummy AccessModel, please initialize compiler with withAccessModel()')"]` | a function that throws `Error` with that same message |
| `["throw new Error('Dummy Registry, please initialize compiler with withPackageRegistry()')"]` | a function that throws `Error` with that same message |

Anything else **fails closed**: the shim throws an `EvalError` with the message
`código no permitido por la política de seguridad`. No string is ever handed to
the real `Function`, so the extension still needs no `'unsafe-eval'`. The real
`globalThis.Function` is restored in a `finally` (the wrapped task is awaited
inside the `try`), so it comes back both on success and on failure, sync or
async. The wrapper's own code contains no `new Function(` and no `eval(`;
`tests/informe/motor-estatico.test.js` enforces that and pins the whitelist
above, and `tests/informe/motor-csp.test.mjs` compiles a report with
`globalThis.Function` and `globalThis.eval` replaced by throwers, asserting zero
real constructions, zero `eval` and zero `fetch`.

**Console output.** The wrapper never calls `console.*`, but the WASM does write
to the browser console on its own. On a failed compile it prints, for example:

    tinymist-vfs::ProxyAccessModel::read_all failure /fotos/alumno-1.png Error: Dummy AccessModel, ...

That is the internal path of the virtual file system that the template could not
read. Photo shadow paths are opaque by construction (`/fotos/alumno-<n>.<ext>`,
the student's position in the report), never the name or the Séneca identifier
of the student, so this output carries no personal data. Typst's own diagnostics
(which can quote the document text, i.e. student data) are discarded by the
wrapper and never logged.

## 4. Why (RD-02, RP-06, RT-08)

- **RT-08 — local engine.** The PDF is compiled inside the browser tab of the
  extension by a WebAssembly build of Typst that travels with the extension.
  Teachers install nothing: no Typst, no LaTeX, no server.
- **RP-01 / RP-06 — no network, no remote code.** The WASM bytes and the fonts
  are read from the packaged extension (`chrome.runtime.getURL` /
  `fetch` of an extension-relative path, which is the extension's own origin,
  not the network). The wrapper never `fetch`es anything remote, never loads a
  remote script, and never evaluates a string: the only dynamic code is
  `WebAssembly.instantiate` of the packaged bytes, plus the constant strings of
  §3, which are mapped to hand-written functions instead of being compiled.
- **CSP.** The only extra permission in the manifest is
  `script-src 'self' 'wasm-unsafe-eval'` (Firefox ≥ 102, Chrome ≥ 97). It is
  what `WebAssembly.instantiate` needs; `'unsafe-eval'` is **not** requested and
  `new Function` never runs (see §3 for the shim that keeps the glue's two
  `__wbg_new_*` bridge imports working without it).
- **RD-02 — store record.** The originating requirements (RF-16, RF-17, RT-08,
  RD-02, RP-06) are argued in `README.md` and in this record: local WASM, no
  network, no `eval`, sources for every byte, licenses included.

## 5. Size

The WASM file dominates: **~28.3 MB** uncompressed. Browsers store the
extension package compressed, and the extension store packages are compressed
too, so the installed footprint is roughly a third of that. It is accepted
because generating the PDF offline is a hard requirement (RP-01, RT-08).

## 6. How to update

1. In a temporary directory outside the repository:
   `npm pack @myriaddreamin/typst-ts-web-compiler@<new-version>`.
2. Extract the tarball and copy `pkg/typst_ts_web_compiler.mjs`,
   `pkg/typst_ts_web_compiler_bg.wasm`, `pkg/typst_ts_web_compiler.d.ts` and
   `pkg/typst_ts_web_compiler_bg.wasm.d.ts` here, replacing the old ones.
3. Copy `LICENSE` from the upstream repository tag of the same version, and the
   `.otf` files plus `OFL.txt` from the matching `typst-assets` tag.
4. Rewrite the tables above (version, integrity, SHA-256, sizes). The test
   `tests/informe/vendor.test.js` fails until the hashes match, which is the
   point.
5. Re-run the probe of §3 (a `Proxy` of `globalThis.Function` that records
   `JSON.stringify` of the arguments) and update the whitelist in
   `extension/informe/motor-typst.js`, this record and
   `tests/informe/motor-estatico.test.js` if the new version needs any other
   constant. The engine fails closed, so a missing entry shows up as an
   `EvalError` naming the policy, never as silently compiled code.
6. Delete the temporary directory. Nothing of it is kept in the repository.
