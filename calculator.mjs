// All results are scenario estimates. No live transport, tax or FX data.
export function calculate(input) {
  const get = (key, min = 0, max = 100_000_000) => {
    const raw = input[key];
    const n = Number(raw);
    if (raw == null || String(raw).trim() === '' || !Number.isFinite(n) || n < min || n > max) {
      throw new RangeError(key);
    }
    return n;
  };
  const optional = (key, min = 0) => input[key] == null || String(input[key]).trim() === '' ? null : get(key, min);
  const qty = get('qty', 1, 1_000_000);
  if (!Number.isInteger(qty)) throw new RangeError('qty');
  const fx = get('fx', 0.001, 10_000);
  const grams = get('grams', 1, 1_000_000);
  const months = get('months', 1, 120);
  const price = optional('price', 1);
  const fixed = get('fixed');
  const fee = get('fee', 0, 100);
  const revenue = price === null ? null : price * (1 - fee / 100);
  // Intentionally fictional bounds per kg and a per-item floor. Not a tariff table.
  const freightRates = {'空運':[120,250], '海運':[70,160], '國際快遞':[220,480], '郵政':[160,350]};
  const rates = Object.hasOwn(freightRates, input.channel) ? freightRates[input.channel] : null;
  if (!rates) throw new RangeError('channel');
  const assumedFreight = rates.map(rate => Math.max(20, Math.ceil(grams * rate / 1000)));
  function lane(prefix, extras, allocated) {
    const product = get(prefix+'Product') / fx;
    const duty = get(prefix+'Duty', 0, 100) / 100;
    const manual = optional(prefix+'Freight');
    const freightTwd = manual === null ? assumedFreight : [manual, manual];
    const detail = freightTwd.map(n => {
      const freight = n / fx;
      const tariff = duty * (product + freight);
      const variable = product + freight + tariff + extras;
      const total = variable + allocated;
      const gross = revenue === null ? null : revenue - total;
      return {product, freight, tariff, extras, variable, allocated, total, gross, margin:gross === null ? null : gross / price * 100};
    });
    return {detail, freightTwd, assumed:manual === null};
  }
  const finished = lane('finished', get('finishedDomestic') + get('labeling'), 0);
  const bulk = lane('bulk', get('bulkDomestic') + get('packing'), fixed / qty);
  const delta = finished.detail.map((x,i) => {
    const other = bulk.detail[1-i].variable;
    const difference = x.variable - other;
    // Ignore only floating-point roundoff, not genuine fractional-yen differences.
    const roundoff = 8 * Number.EPSILON * Math.max(1,x.variable,other);
    return Math.abs(difference) <= roundoff ? 0 : difference;
  });
  const atQty = delta.map(n => n - fixed/qty);
  const breakEven = [...delta].reverse().map(n => {
    if (fixed === 0) return n >= 0 ? 1 : null;
    return n <= 0 ? null : Math.max(1, Math.ceil(fixed / n));
  });
  return {finished,bulk,delta,atQty,breakEven,price,qty,fx,months,fixed,fee,revenue};
}
