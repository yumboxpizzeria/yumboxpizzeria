/**
 * Normalises a Pakistani mobile number to the 03XXXXXXXXX form the database stores.
 * Accepts +92 / 0092 / 92 prefixes, a missing leading 0, spaces and dashes.
 * Shared by checkout, order tracking and the POS customer lookup so all three agree.
 */
export function normalizePkMobile(input: string): string {
  const d = input.trim().replace(/[\s\-().]/g, "");
  if (d.startsWith("+92")) return "0" + d.slice(3);
  if (d.startsWith("0092")) return "0" + d.slice(4);
  if (d.startsWith("92") && d.length === 12) return "0" + d.slice(2);
  if (d.length === 10 && d.startsWith("3")) return "0" + d;
  return d;
}

export const isPkMobile = (normalized: string) => /^03\d{9}$/.test(normalized);
