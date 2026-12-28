// Reads real names from the installed cv2 and numpy, for autocomplete.
const { execFile } = require('node:child_process');

const CODE = `
import json, keyword, builtins, importlib
def names(obj):
    return [[n, callable(getattr(obj, n, None))] for n in dir(obj) if not n.startswith("_")]
def module(name):
    try:
        return names(importlib.import_module(name))
    except Exception:
        return []
print(json.dumps({"cv2": module("cv2"), "np": module("numpy"),
                  "builtins": names(builtins), "keywords": keyword.kwlist}))
`;

const attempt = ([cmd, ...args]) => new Promise((resolve) => {
  execFile(cmd, [...args, '-c', CODE], { timeout: 30_000, maxBuffer: 4_000_000 }, (error, stdout) => {
    try { resolve(error ? null : JSON.parse(stdout)); } catch { resolve(null); }
  });
});

module.exports = async () => {
  const custom = process.env.VISUA_PYTHON;
  for (const candidate of custom ? [[custom]] : [['python'], ['py', '-3'], ['python3']]) {
    const result = await attempt(candidate);
    if (result) return result;
  }
  return null;
};
