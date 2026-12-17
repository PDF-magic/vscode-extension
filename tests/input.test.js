const test = require("node:test");
const assert = require("node:assert/strict");
const { isPdfUri, readPdf, LIMIT } = require("../src/pdf-input");
const file = { scheme: "file", fsPath: "/workspace/Agenda.pdf", path: "/workspace/Agenda.pdf" };
const git = (path, ref) => ({ ...file, scheme: "git", query: JSON.stringify({ path, ref }) });
const allowed = uri => isPdfUri(uri, path => path.startsWith("/workspace/"), path => path);

test("explicit local PDFs and bounded Git snapshots only", () => {
  assert.equal(allowed(file), true);
  for (const ref of ["HEAD", "", "~", ":0", "a".repeat(40), "a".repeat(64)]) assert.equal(allowed(git(file.path, ref)), true);
  assert.equal(allowed(git("/other/Agenda.pdf", "HEAD")), false);
  assert.equal(allowed({ ...git("/other/Agenda.pdf", "HEAD"), path: "/other/Agenda.pdf" }), false);
  assert.equal(allowed({ ...file, scheme: "https" }), false);
  assert.equal(allowed({ ...file, scheme: "vscode-remote" }), false);
  assert.equal(allowed({ ...file, authority: "remote" }), false);
});

test("size, type and PDF marker enforced before passing bytes to the webview", async () => {
  const pdf = Buffer.from("%PDF-1.7\n");
  const mock = (size, type = 1) => ({ stat: async () => ({ size, type }), readFile: async () => pdf });
  assert.equal(await readPdf(file, mock(pdf.length)), pdf);
  await assert.rejects(readPdf(file, { stat: async () => ({ size: LIMIT + 1, type: 1 }),
    readFile: async () => assert.fail("must not read oversized file") }), /32 MiB/);
  await assert.rejects(readPdf(file, mock(pdf.length, 2)), /PDF must be a file/);
  await assert.rejects(readPdf(file, { ...mock(9), readFile: async () => Buffer.from("not a PDF") }), /not a supported PDF/);
});
