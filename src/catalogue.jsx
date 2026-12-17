import { createContext, useContext, useEffect, useState } from 'react';
import { products as original, quoteCurrency, quoteUnit } from './products.js';
import { checked, publicSupabase, readAll } from './supabase.js';

const featured = new Set(['color-knit-light', 'white-cotton-1-light', 'white-towel']);
const fallback = original.map(product => ({
  ...product,
  featured: featured.has(product.slug),
  price: product.rateCents === null ? null : product.rateCents / 100,
  currency: quoteCurrency,
  price_unit: quoteUnit,
  images: [{ asset_key: product.photo, alt: 'Illustrative textile image for ' + product.name }],
}));
const CatalogueContext = createContext(null);
export const useCatalogue = () => useContext(CatalogueContext);
export const displayPrice = (price, currency, unit) => price == null || !currency ? '' :
  currency + ' ' + new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(price) + (unit ? ' / ' + unit : '');

export function CatalogueProvider({ children }) {
  const [state, setState] = useState(() => ({ products: publicSupabase ? [] : fallback, settings: null, loading: Boolean(publicSupabase), error: false }));
  useEffect(() => {
    if (!publicSupabase) return;
    const controller = new AbortController();
    let busy = false;
    async function refresh(initial = false) {
      if (busy || (document.hidden && initial !== true)) return;
      busy = true;
      try {
        const products = await readAll(() => publicSupabase.from('catalogue_products').select('*').order('sort_order').order('slug'), controller.signal);
        if (!controller.signal.aborted) setState(previous => ({ ...previous, products, loading: false, error: false }));
        const settings = await checked(publicSupabase.from('catalogue_settings').select('*').maybeSingle().abortSignal(controller.signal)).catch(() => undefined);
        if (!controller.signal.aborted && settings !== undefined) setState(previous => ({ ...previous, settings }));
      } catch {
        if (!controller.signal.aborted) setState(previous => ({ ...previous, loading: false, error: true }));
      } finally {
        busy = false;
      }
    }
    const refreshVisible = () => void refresh();
    void refresh(true);
    const interval = setInterval(refreshVisible, 15000);
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      controller.abort();
      clearInterval(interval);
      window.removeEventListener('focus', refreshVisible);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, []);
  return <CatalogueContext.Provider value={state}>{children}</CatalogueContext.Provider>;
}
