const remoteUrl = process.env.ARENA_X_REMOTE_SKINS_URL || "https://xarena.online/api/skins/export";
const localImportUrl = process.env.ARENA_X_LOCAL_SKIN_IMPORT_URL || "http://127.0.0.1:3000/api/admin/skins/import";

const fetchJsonWithFallback = async (url) => {
  const urls = [url];
  if (url.startsWith("https://")) {
    urls.push(`http://${url.slice("https://".length)}`);
  }

  let lastError;
  for (const candidate of urls) {
    try {
      console.log(`Downloading skin selections from ${candidate}`);
      const response = await fetch(candidate);
      if (!response.ok) {
        throw new Error(`Remote export failed: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      lastError = error;
      if (candidate === urls[urls.length - 1]) {
        break;
      }
      console.warn(`${error.message}. Trying HTTP fallback...`);
    }
  }

  throw lastError;
};

const main = async () => {
  const payload = await fetchJsonWithFallback(remoteUrl);
  console.log(`Importing skins into ${localImportUrl}`);
  const headers = { "content-type": "application/json" };
  if (process.env.ADMIN_SYNC_TOKEN) {
    headers["x-arena-sync-token"] = process.env.ADMIN_SYNC_TOKEN;
  }

  const importResponse = await fetch(localImportUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const result = await importResponse.json().catch(() => ({}));
  if (!importResponse.ok) {
    throw new Error(result.error || `Local import failed: ${importResponse.status}`);
  }

  console.log(`Imported skin profiles: ${result.imported || 0}`);
};

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
