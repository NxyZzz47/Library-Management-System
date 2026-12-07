const { isValidDate } = require('./dates');

/** Positive whole number, or null. */
function toId(value) {
  return /^\d+$/.test(String(value ?? '')) && Number(value) > 0 ? Number(value) : null;
}

/** Always an array of ids, whether the form sent none, one or many. */
function toIdList(value) {
  const list = value === undefined ? [] : [].concat(value);
  return [...new Set(list.map(toId).filter((n) => n !== null))];
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Small field checker. Each rule adds a Thai error message; `values` keeps
 * only the fields the form is allowed to set.
 */
class Form {
  constructor(body = {}) {
    this.body = body;
    this.values = {};
    this.errors = [];
  }

  text(name, label, { max, required = true } = {}) {
    const v = text(this.body[name]);
    if (required && !v) this.errors.push(`กรุณากรอก${label}`);
    else if (max && v.length > max) this.errors.push(`${label}ยาวเกิน ${max} ตัวอักษร`);
    this.values[name] = v || null;
    return this;
  }

  date(name, label) {
    const v = text(this.body[name]);
    if (!isValidDate(v)) this.errors.push(`${label}ไม่ถูกต้อง`);
    this.values[name] = v;
    return this;
  }

  get ok() {
    return this.errors.length === 0;
  }
}

/**
 * Publish year in A.D. Accepts Thai Buddhist-era years (e.g. 2567) and
 * converts them. MySQL YEAR columns hold 1901–2155.
 */
function publishYear(value) {
  let y = Number.parseInt(text(value), 10);
  if (!Number.isFinite(y)) return { error: 'กรุณากรอกปีพิมพ์เป็นตัวเลข' };
  if (y >= 2444 && y <= 2698) y -= 543;
  if (y < 1901 || y > 2155) return { error: 'ปีพิมพ์ต้องอยู่ระหว่าง ค.ศ. 1901–2155 (พ.ศ. 2444–2698)' };
  return { year: y };
}

module.exports = { toId, toIdList, text, Form, publishYear };
