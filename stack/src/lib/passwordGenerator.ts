const LOWER = "abcdefghijklmnopqrstuvwxyz";
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ALL = LOWER + UPPER;

/** Random password: letters only (upper + lower), no digits or special characters. */
export function generateLetterOnlyPassword(length = 14): string {
  const n = Math.max(length, 2);
  let out = "";
  const cryptoObj =
    typeof globalThis !== "undefined" &&
    typeof globalThis.crypto?.getRandomValues === "function"
      ? globalThis.crypto
      : null;

  for (let i = 0; i < n; i++) {
    if (cryptoObj) {
      const buf = new Uint32Array(1);
      cryptoObj.getRandomValues(buf);
      out += ALL[buf[0] % ALL.length];
    } else {
      out += ALL[Math.floor(Math.random() * ALL.length)];
    }
  }

  if (!/[a-z]/.test(out) || !/[A-Z]/.test(out)) {
    return generateLetterOnlyPassword(length);
  }
  return out;
}
