export const protocolVersion = 1;
const simple = new Set(['PLAYER_READY', 'READY', 'START', 'EXIT_REQUESTED', 'DISPOSE', 'DISPOSED']);
const assetNames = new Set(['engine', 'scene', 'helper']);
const isNumber = value => Number.isSafeInteger(value) && value >= 0;
const validUrl = value => {
  if (typeof value !== 'string') return false;
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
};

export function validRelease(release) {
  return !!release && release.protocolVersion === protocolVersion &&
    ['gameId', 'releaseId', 'releaseVersion', 'title', 'engineVersion']
      .every(key => typeof release[key] === 'string' && release[key].length > 0 && release[key].length < 160) &&
    ['playerUrl', 'engineUrl', 'entryUrl'].every(key => validUrl(release[key])) &&
    (release.runtimeVersion === null || (typeof release.runtimeVersion === 'string' &&
      /^\d+\.\d+\.\d+$/.test(release.runtimeVersion))) &&
    !!release.rules && typeof release.rules === 'object' && !Array.isArray(release.rules);
}

export function message(channel, type, payload) {
  return { version: protocolVersion, channel, type, payload };
}

export function readMessage(event, source, origin, channel) {
  if (!source || event.source !== source || event.origin !== origin) return null;
  const data = event.data;
  if (!data || data.version !== protocolVersion || data.channel !== channel) return null;
  const { type, payload } = data;
  if (simple.has(type) && payload === undefined) return data;
  if (type === 'INIT' && validRelease(payload?.release)) {
    const { edition } = payload;
    if (edition && typeof edition.id === 'string' && /^[\w-]{1,80}$/.test(edition.id) &&
      isNumber(edition.opensAt) && isNumber(edition.closesAt) && edition.opensAt < edition.closesAt) return data;
  }
  if (type === 'DOWNLOAD' && assetNames.has(payload?.asset) && validUrl(payload.url)) return data;
  if (type === 'LOADED' && assetNames.has(payload?.asset) &&
      (payload.transfer === null || isNumber(payload.transfer)) &&
      (payload.encoded === null || isNumber(payload.encoded))) return data;
  if (type === 'SURFACE' && payload &&
      ['cssWidth', 'cssHeight', 'pixelWidth', 'pixelHeight'].every(key => isNumber(payload[key]) && payload[key] > 0) &&
      Number.isFinite(payload.dpr) && payload.dpr > 0 && typeof payload.capped === 'boolean') return data;
  if (type === 'COMPLETE' && Number.isSafeInteger(payload?.score) && payload.score >= 0 &&
      Array.isArray(payload.evidence) && payload.evidence.length <= 32 &&
      Array.from(payload.evidence).every(value => isNumber(value) && value <= 255)) return data;
  if (type === 'ERROR' && typeof payload === 'string' && payload.length <= 240) return data;
  return null;
}
