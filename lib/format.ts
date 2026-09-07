export function formatPrice(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

// Axis ticks have little room — drop the cents.
export function formatWholePrice(cents: number) {
  return `$${(cents / 100).toFixed(0)}`;
}

// Axis ticks only need cents when the gap between them is under a dollar.
export function priceFormatterForStep(stepCents: number) {
  return stepCents % 100 === 0 ? formatWholePrice : formatPrice;
}
