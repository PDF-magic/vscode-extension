# PDF-magic for VS Code

View local PDFs in a read-only editor without a browser checkout or a network
service. In VS Code, use **Reopen Editor With → PDF-magic Viewer** or select
**PDF-magic: Open Local PDF**. Use the Previous and Next buttons to change
pages. This extension does not change the default editor association.

From a Git Source Control item, **Open Git Change and Working PDF Beside It**
preserves the selected staged or unstaged native comparison and opens the
current working PDF beside it if the file still exists. When VS Code exposes a
supported built-in Git snapshot URI in the current workspace, the provider can
also open that snapshot read-only; exactly which diff surfaces offer **Reopen
Editor With** is controlled by VS Code. This is not a semantic PDF difference
engine and does not replace the native binary diff.

## Development

Use VS Code 1.151+ and Node 22.13+ for the pinned PDF.js package:

```sh
npm ci --omit=optional
npm run build
npm test
```

Launch the repository in an isolated Extension Development Host to try it.
Packaging runs the same asset staging automatically. PDF.js code, worker,
fonts and supporting data are bundled locally from the pinned dependency;
no external or remote-workspace PDF URLs, prompts, telemetry, or document
uploads are implemented. The 32 MiB transfer limit and bounded canvas keep this
first preview scoped. Password prompts, annotations, forms, PDF scripting, and
PDF Enhancer/browser integration are not part of this release.

## Migration and licensing

The related PDF command pattern comes from
[Moondancer FN at 0a63de8](https://github.com/pony-factor/moondancer-FN/tree/0a63de8152a5d7f0dd84faafddcc935e686c03b8).
The standalone editor does not modify or remove the source extension's
Markdown/footnote features or PDF commands. It uses the official
[Mozilla PDF.js](https://github.com/mozilla/pdf.js) display layer rather than
bundling the PDF-magic browser extension or sharing its settings. Moondancer's
AGPL-3.0-or-later terms and inherited MIT notice are preserved; PDF.js is
Apache-2.0 and its license is shipped with the renderer assets.
