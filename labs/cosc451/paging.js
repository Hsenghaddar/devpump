// Pure paging / address-translation model.

export const VA_BITS = 16; // virtual addresses are 16 bits (in the chosen addressing unit)
export const PAGE_SIZES = [256, 512, 1024, 2048, 4096]; // bytes
export const UNITS = { byte: 1, word: 4 }; // bytes per addressable unit

/** Parse "0x0A35", "2613" or "0b1010". Returns a number or null. */
export function parseAddress(text) {
  const t = text.trim().toLowerCase().replace(/_/g, "");
  if (!t) return null;
  let n;
  if (/^0x[0-9a-f]+$/.test(t)) n = parseInt(t.slice(2), 16);
  else if (/^0b[01]+$/.test(t)) n = parseInt(t.slice(2), 2);
  else if (/^\d+$/.test(t)) n = parseInt(t, 10);
  else return null;
  return Number.isSafeInteger(n) ? n : null;
}

export const hex = (n, digits = 4) => `0x${n.toString(16).toUpperCase().padStart(digits, "0")}`;
export const bin = (n, width) => n.toString(2).padStart(width, "0");

/**
 * Translate a virtual address.
 * table: [{ page, frame, valid, present }]
 * Returns { ok: false, error } for bad input, else
 * { ok: true, unitsPerPage, offsetBits, vpnBits, vpn, offset, entry, outcome, physical? }
 * outcome: "hit" | "page-fault" (valid but not in memory) | "invalid" (no valid mapping).
 */
export function translate({ addressText, pageBytes, unit, table }) {
  const address = parseAddress(addressText);
  if (address === null) return { ok: false, error: "Enter the address as hex (0x0A35), decimal (2613) or binary (0b…)." };
  const unitBytes = UNITS[unit];
  if (!unitBytes) return { ok: false, error: "Pick byte or word addressing." };
  if (!PAGE_SIZES.includes(pageBytes)) return { ok: false, error: "Pick one of the page sizes." };
  const max = 2 ** VA_BITS - 1;
  if (address > max) return { ok: false, error: `That's outside the ${VA_BITS}-bit address space (max ${hex(max)}).` };

  const unitsPerPage = pageBytes / unitBytes;
  const offsetBits = Math.log2(unitsPerPage);
  const vpnBits = VA_BITS - offsetBits;
  const vpn = Math.floor(address / unitsPerPage);
  const offset = address % unitsPerPage;
  const entry = table.find((e) => e.page === vpn) ?? null;

  let outcome = "hit";
  if (!entry || !entry.valid) outcome = "invalid";
  else if (!entry.present) outcome = "page-fault";
  const physical = outcome === "hit" ? entry.frame * unitsPerPage + offset : null;
  return { ok: true, address, unitBytes, unitsPerPage, offsetBits, vpnBits, vpn, offset, entry, outcome, physical };
}

export const DEFAULT_TABLE = [
  { page: 0, frame: 3, valid: true, present: true },
  { page: 1, frame: 7, valid: true, present: true },
  { page: 2, frame: 5, valid: true, present: true },
  { page: 3, frame: 0, valid: true, present: false },
  { page: 4, frame: 2, valid: true, present: true },
  { page: 5, frame: 0, valid: false, present: false },
];
