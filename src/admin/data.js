import { checked, productImageUrl, readAll, supabase } from '../supabase.js';

export const currencies = ['USD', 'PKR', 'EUR', 'GBP', 'AED'];
export const units = ['KG', 'LB', 'Pieces', 'Bales', 'Cartons', 'Metric Tonnes'];
export const stockStatus = product => {
  const quantity = product.inventory?.quantity;
  if (quantity == null) return 'Unconfigured';
  if (Number(quantity) === 0) return 'Out of Stock';
  return Number(quantity) <= Number(product.inventory.minimum_stock ?? 0) ? 'Low Stock' : 'In Stock';
};
export const timestamp = value => value ? new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
export const call = (functionName, args) => checked(supabase.rpc(functionName, args));
export const money = (value, currency) => value == null ? '—' : (currency || '') + ' ' + new Intl.NumberFormat('en', { maximumFractionDigits: 4, minimumFractionDigits: 2 }).format(Number(value));

export async function loadAdmin() {
  const [products, categories, settings, activity, stockHistory, priceHistory] = await Promise.all([
    readAll(() => supabase.from('products').select('*, inventory(*), product_images(*)').order('id')),
    readAll(() => supabase.from('categories').select('*').order('name').order('id')),
    checked(supabase.from('site_settings').select('*').maybeSingle()),
    checked(supabase.from('activity_logs').select('*').order('id', { ascending: false }).limit(10)),
    checked(supabase.from('stock_movements').select('*').order('id', { ascending: false }).limit(5)),
    checked(supabase.from('price_history').select('*').order('id', { ascending: false }).limit(5)),
  ]);
  return {
    products: products.map(product => ({
      ...product,
      inventory: Array.isArray(product.inventory) ? product.inventory[0] : product.inventory,
      product_images: product.product_images.sort((a, b) => a.position - b.position),
    })),
    categories, settings, activity, stockHistory, priceHistory,
  };
}

const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };

export async function uploadImage(file, alt) {
  const extension = extensions[file.type];
  if (!extension || file.size > 5 * 1024 * 1024) throw Error('Choose a JPEG, PNG, WebP or AVIF image up to 5 MB.');
  const storage_path = 'catalogue/' + crypto.randomUUID() + '.' + extension;
  await checked(supabase.storage.from('product-images').upload(storage_path, file, { upsert: false, contentType: file.type }));
  return { storage_path, alt };
}

export async function cleanImages(images) {
  const paths = images.map(image => image.storage_path).filter(Boolean);
  if (paths.length) await checked(supabase.storage.from('product-images').remove(paths));
}

export function thumbnail(product, assetUrl) {
  return productImageUrl(product.product_images[0], assetUrl, product.slug) || assetUrl('fortune-logo');
}

export function updatePrices(changes) { return call('admin_update_prices', { changes }); }
export function adjustStock(changes) { return call('admin_adjust_stock', { changes }); }

export function exportInventory(products, categories) {
  function encode(value) {
    let text = String(value ?? '');
    if (/^[\s]*[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }
  const rows = [['Product','SKU','Category','Stock','Unit','Stock status','Updated']];
  for (const product of products) {
    rows.push([product.name, product.sku, categories.find(category => category.id === product.category_id)?.name,
      product.inventory?.quantity, product.unit, stockStatus(product), product.inventory?.updated_at]);
  }
  const uri = URL.createObjectURL(new Blob([rows.map(row => row.map(encode).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = uri;
  link.download = 'fortune-inventory.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(uri), 1000);
}
