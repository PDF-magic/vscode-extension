const path = require("node:path");

const LIMIT = 32 * 1024 * 1024;

function isPdfUri(uri, inWorkspace, localPath) {
  if (!uri || uri.authority || uri.fragment || typeof uri.path !== "string" || !/\.pdf$/i.test(uri.path)) return false;
  if (uri.scheme === "file") return !uri.query && path.isAbsolute(uri.fsPath);
  if (uri.scheme !== "git" || typeof uri.query !== "string" || uri.query.length > 8192) return false;
  try {
    const params = JSON.parse(uri.query);
    return Object.keys(params).length === 2 && typeof params.path === "string"
      && !params.path.includes("\0") && path.isAbsolute(params.path)
      && path.normalize(params.path) === path.normalize(localPath(uri.path))
      && typeof params.ref === "string" && /^(?:|HEAD|~|:[0-3]|[a-f0-9]{40}|[a-f0-9]{64})$/i.test(params.ref)
      && inWorkspace(params.path);
  } catch { return false; }
}

async function readPdf(uri, fs) {
  const stat = await fs.stat(uri);
  if (!(stat.type & 1) || stat.size > LIMIT) throw Error("A PDF must be a file of at most 32 MiB.");
  const data = await fs.readFile(uri);
  if (data.byteLength > LIMIT || Buffer.from(data.subarray(0, 5)).toString("ascii") !== "%PDF-")
    throw Error("This file is not a supported PDF of at most 32 MiB.");
  return data;
}

module.exports = { isPdfUri, readPdf, LIMIT };
