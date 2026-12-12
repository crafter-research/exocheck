export const constants = {
  Z_NO_COMPRESSION: 0,
  Z_BEST_SPEED: 1,
  Z_BEST_COMPRESSION: 9,
  Z_DEFAULT_COMPRESSION: -1,
};

export function gzipSync(): Uint8Array {
  throw new Error("gzipSync is not available in browser shell mode");
}

export function gunzipSync(): Uint8Array {
  throw new Error("gunzipSync is not available in browser shell mode");
}
