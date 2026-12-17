const vscode = require("vscode");
const { isPdfUri, readPdf } = require("./pdf-input");

const viewer = "pdfMagic.viewer";
const localPdf = uri => uri instanceof vscode.Uri && uri.scheme === "file" && allowed(uri);
const allowed = uri => isPdfUri(uri, path => Boolean(vscode.workspace.getWorkspaceFolder(vscode.Uri.file(path))),
  path => uri.with({ path, scheme: "file", query: "" }).fsPath);

function activate(context) {
  const dist = vscode.Uri.joinPath(context.extensionUri, "dist");
  const warning = message => vscode.window.showWarningMessage(message);
  context.subscriptions.push(vscode.window.registerCustomEditorProvider(viewer, {
    openCustomDocument(uri) {
      if (!allowed(uri)) throw Error("Select a local PDF or a supported Git revision in this workspace.");
      return { uri, dispose() {} };
    },
    resolveCustomEditor(document, panel) {
      const web = panel.webview;
      web.options = { enableScripts: true, localResourceRoots: [dist] };
      const resource = name => web.asWebviewUri(vscode.Uri.joinPath(dist, name)).toString();
      let disposed = false;
      let ready = false;
      const listener = web.onDidReceiveMessage(async message => {
        if (disposed || ready || message?.type !== "ready") return;
        ready = true;
        try {
          const data = await readPdf(document.uri, vscode.workspace.fs);
          if (!disposed) await web.postMessage({ type: "pdf", bytes: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) });
        } catch {
          if (!disposed) await web.postMessage({ type: "error" });
        }
      });
      panel.onDidDispose(() => { disposed = true; listener.dispose(); });
      web.html = `<!doctype html><html><head><meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${web.cspSource}; worker-src ${web.cspSource} blob:; connect-src ${web.cspSource}; style-src ${web.cspSource}; img-src ${web.cspSource} blob: data:; font-src ${web.cspSource} blob: data:; form-action 'none'; base-uri 'none'">
        <link rel="stylesheet" href="${resource("viewer.css")}"></head><body>
        <nav aria-label="PDF pages"><button id="previous" disabled>Previous</button><span id="position">PDF-magic</span><button id="next" disabled>Next</button></nav>
        <p id="status" role="status">Loading PDF…</p>
        <main><canvas aria-label="Current PDF page"></canvas></main>
        <script type="module" src="${resource("viewer.mjs")}"></script></body></html>`;
    },
  }, { supportsMultipleEditorsPerDocument: true }));
  context.subscriptions.push(vscode.commands.registerCommand("pdfMagic.openLocal", async uri => {
    if (!uri) [uri] = await vscode.window.showOpenDialog({ canSelectMany: false, filters: { PDF: ["pdf"] } }) || [];
    if (!uri) return;
    if (!localPdf(uri)) return warning("Select a local PDF.");
    return vscode.commands.executeCommand("vscode.openWith", uri, viewer);
  }));
  context.subscriptions.push(vscode.commands.registerCommand("pdfMagic.openGitBeside", async resource => {
    const uri = resource?.resourceUri;
    if (!localPdf(uri)) return warning("Select a local PDF in Git Source Control.");
    // Keep the resource object so Git retains the staged or unstaged comparison.
    try { await vscode.commands.executeCommand("git.openChange", resource); }
    catch { return warning("Could not open the Git change."); }
    try {
      if (!((await vscode.workspace.fs.stat(uri)).type & vscode.FileType.File)) throw Error();
    } catch { return warning("No working PDF is available. The Git change is still open."); }
    return vscode.commands.executeCommand("vscode.openWith", uri, viewer,
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true, preview: false });
  }));
}
module.exports = { activate };
