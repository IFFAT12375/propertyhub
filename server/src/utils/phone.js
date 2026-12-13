// Strips formatting so "+92 300-000 0000" and "+923000000000" count as the same number.
export function normalizePhone(phone) {
  return typeof phone === 'string' ? phone.replace(/[\s\-().]/g, '') : phone
}
