const { rewrite } = require('../../local-ai/service');

function registerRewriteIpc(ipcMain) {
  ipcMain.handle('rewrite:run', async (_, payload) => {
    return rewrite(payload);
  });
}

module.exports = {
  registerRewriteIpc,
};
