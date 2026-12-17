const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { contributes } = require("../package.json");

const command = "pdfMagic.openGitBeside";

test("Git SCM context does not require active-editor keys; the argument-only action stays out of the palette", () => {
  assert.deepEqual(contributes.menus["scm/resourceState/context"], [{ command, when: "scmProvider == git" }]);
  assert.deepEqual(contributes.menus.commandPalette.find(item => item.command === command), { command, when: "false" });
});

function activate(fileType = 1) {
  const calls = [];
  const commands = new Map();
  class Uri {
    constructor(scheme, fsPath) {
      Object.assign(this, { scheme, fsPath, path: fsPath });
    }
    static file(fsPath) { return new Uri("file", fsPath); }
    static joinPath(uri, name) { return Uri.file(path.join(uri.fsPath, name)); }
  }
  const vscode = {
    Uri, FileType: { File: 1 }, ViewColumn: { Beside: 2 },
    commands: {
      registerCommand(name, callback) { commands.set(name, callback); },
      executeCommand(...args) { calls.push(args); },
    },
    window: {
      registerCustomEditorProvider() {},
      showWarningMessage(message) { calls.push(["warning", message]); },
    },
    workspace: {
      getWorkspaceFolder: ({ fsPath }) => fsPath.startsWith("/fixture/") ? { name: "fixture" } : undefined,
      fs: { stat: async uri => { calls.push(["stat", uri]); return { type: fileType }; } },
    },
  };
  const context = { module: {}, require: name => name === "vscode" ? vscode : require("../src/pdf-input") };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../src/extension.js"), "utf8"), context);
  context.module.exports.activate({ extensionUri: Uri.file("/extension"), subscriptions: [] });
  return { Uri, calls, open: commands.get(command) };
}

test("Git SCM command no-ops with a useful warning for absent, non-PDF or remote resources", async () => {
  const { Uri, calls, open } = activate();
  for (const resource of [undefined, { resourceUri: Uri.file("/fixture/readme.txt") },
    { resourceUri: new Uri("vscode-remote", "/fixture/report.pdf") }]) {
    await open(resource);
  }
  assert.deepEqual(calls, Array.from({ length: 3 }, () => ["warning", "Select a local PDF in Git Source Control."]));
});

test("Git SCM forwards the exact comparison resource before opening the local PDF beside it", async () => {
  const { Uri, calls, open } = activate();
  const resource = { resourceUri: Uri.file("/fixture/report.PDF"), contextValue: "modified" };
  await open(resource);
  assert.equal(calls[0][0], "git.openChange");
  assert.equal(calls[0][1], resource);
  assert.deepEqual(calls[1], ["stat", resource.resourceUri]);
  assert.deepEqual(calls[2].slice(0, 3), ["vscode.openWith", resource.resourceUri, "pdfMagic.viewer"]);
  assert.equal(calls[2][3].viewColumn, 2);
});

test("Git SCM retains the comparison but does not open a missing or non-file working PDF", async () => {
  const { Uri, calls, open } = activate(2);
  const resource = { resourceUri: Uri.file("/fixture/deleted.pdf") };
  await open(resource);
  assert.deepEqual(calls, [["git.openChange", resource], ["stat", resource.resourceUri],
    ["warning", "No working PDF is available. The Git change is still open."]]);
});
