export function formatPrice(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

// Axis ticks have little room — drop the cents.
export function formatWholePrice(cents: number) {
  return `$${(cents / 100).toFixed(0)}`;
}
