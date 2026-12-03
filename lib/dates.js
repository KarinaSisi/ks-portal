// All dates are handled as local 'YYYY-MM-DD' strings.

const pad = (n) => String(n).padStart(2, '0');

export function toISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today() {
  return toISO(new Date());
}

export function parse(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso, n) {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function startOfWeek(iso = today()) {
  const d = parse(iso);
  const shift = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - shift);
  return toISO(d);
}

export function weekDays(start) {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function diffDays(iso, from = today()) {
  return Math.round((parse(iso) - parse(from)) / 864e5);
}

export function dm(iso) {
  if (!iso) return '';
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
}

export function dmy(iso) {
  if (!iso) return '';
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
}

export const WD = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'НД'];

const MONTHS_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];

export function monthName(iso) {
  return MONTHS[Number(iso.slice(5, 7)) - 1];
}

export function weekTitle(start) {
  const end = addDays(start, 6);
  const a = `${Number(start.slice(8, 10))} ${MONTHS_GEN[Number(start.slice(5, 7)) - 1]}`;
  const b = `${Number(end.slice(8, 10))} ${MONTHS_GEN[Number(end.slice(5, 7)) - 1]}`;
  return `Тиждень ${a} – ${b}`;
}

// Deadline label + tone: 'late' | 'today' | 'soon' | 'none'
export function deadline(iso) {
  if (!iso) return { label: 'Без дедлайну', tone: 'none' };
  const n = diffDays(iso);
  if (n < 0) return { label: `Прострочено ${-n} дн. // ${dm(iso)}`, tone: 'late' };
  if (n === 0) return { label: 'Сьогодні', tone: 'today' };
  if (n === 1) return { label: 'Завтра', tone: 'soon' };
  return { label: `Через ${n} дн.`, tone: 'soon' };
}
