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
fetched.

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

## 3. Why (RD-02, RP-06, RT-08)

- **RT-08 — local engine.** The PDF is compiled inside the browser tab of the
  extension by a WebAssembly build of Typst that travels with the extension.
  Teachers install nothing: no Typst, no LaTeX, no server.
- **RP-01 / RP-06 — no network, no remote code.** The WASM bytes and the fonts
  are read from the packaged extension (`chrome.runtime.getURL` /
  `fetch` of an extension-relative path, which is the extension's own origin,
  not the network). The wrapper never `fetch`es anything remote, never loads a
  remote script, and never evaluates a string: the only dynamic code is
  `WebAssembly.instantiate` of the packaged bytes.
- **CSP.** The only extra permission in the manifest is
  `script-src 'self' 'wasm-unsafe-eval'` (Firefox ≥ 102, Chrome ≥ 97). It is
  what `WebAssembly.instantiate` needs; `'unsafe-eval'` is **not** requested.
  Note that the wasm-bindgen glue contains two bridge imports
  (`__wbg_new_no_args_*`, `__wbg_new_with_args_*`) that call `new Function`;
  they are the generic "wasm converts a JS closure" path. This extension never
  hands a JavaScript closure to Typst (no `plugin`, no `add_lazy_font`
  callbacks), so those imports are never called and `'wasm-unsafe-eval'` is
  enough. If a future template ever needed them, this decision would have to be
  revisited with the store (RD-02).
- **RD-02 — store record.** The originating requirements (RF-16, RF-17, RT-08,
  RD-02, RP-06) are argued in `README.md` and in this record: local WASM, no
  network, no `eval`, sources for every byte, licenses included.

## 4. Size

The WASM file dominates: **~28.3 MB** uncompressed. Browsers store the
extension package compressed, and the extension store packages are compressed
too, so the installed footprint is roughly a third of that. It is accepted
because generating the PDF offline is a hard requirement (RP-01, RT-08).

## 5. How to update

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
5. Delete the temporary directory. Nothing of it is kept in the repository.
