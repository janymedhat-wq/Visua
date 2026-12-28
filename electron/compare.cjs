const fs = require('node:fs/promises');
const path = require('node:path');

const outputs = path.join(require('./root.cjs'), 'outputs');
const read = async (name) =>
  'data:image/png;base64,' + (await fs.readFile(path.join(outputs, name))).toString('base64');

module.exports = async () => {
  try {
    return { before: await read('before.png'), after: await read('after.png') };
  } catch {
    return null;
  }
};
