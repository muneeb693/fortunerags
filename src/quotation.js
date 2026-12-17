import { products } from './products.js';

export const sizePriceLabel = 'Price depends on size';
const sizePricedProducts = new Set(products.filter(product => product.rateCents === null).map(product => product.slug));
export const isSizePriced = slug => sizePricedProducts.has(slug);

export const quotationTerms = ['X-Factory', 'FOB', 'CNF'];

export function quotationRate(term, price, currency, unit, format) {
  if (term === 'CNF') return 'Depends on destination';
  if (price == null || !currency || !unit) return 'Request a quotation';
  const rate = term === 'FOB' ? (Math.round(Number(price) * 10000) + 500) / 10000 : price;
  return format(rate, currency, unit);
}
