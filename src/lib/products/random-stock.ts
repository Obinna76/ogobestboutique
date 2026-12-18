/** Smallest and largest starting count for a new size x colour row. */
const MIN_STOCK = 3;
const MAX_STOCK = 10;

let lastStock = 0;

/**
 * A random starting stock from 3 to 10 for a new size x colour row.
 * Never returns the same value twice in a row, so neighbouring rows and consecutive posts differ.
 * Call it from event handlers, not during render.
 */
export function nextRandomStock(): number {
  const span = MAX_STOCK - MIN_STOCK + 1;
  let next = MIN_STOCK + Math.floor(Math.random() * span);
  if (next === lastStock) {
    next = MIN_STOCK + ((next - MIN_STOCK + 1) % span);
  }
  lastStock = next;
  return next;
}
