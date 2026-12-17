const catalogue = [
  ['color-knit-light', 'Color Knit Light (Color Polo)', 20, 'Knits', 'wiping-rags'],
  ['color-knit', 'Color Knit (Color Polo)', 30, 'Knits', 'wiping-rags'],
  ['gray-color-knit', 'Gray Color Knit (Gray Polo)', 30, 'Knits', 'wiping-rags'],
  ['color-sweatshirt', 'Color Sweatshirt (Color Jogging)', 5, 'Sweatshirt Rags', 'wiping-rags'],
  ['gray-sweatshirt', 'Gray Sweatshirt (Gray Jogging)', 9, 'Sweatshirt Rags', 'wiping-rags'],
  ['light-color-sweatshirt', 'Light Color Sweatshirt (Light Color Jogging)', 12, 'Sweatshirt Rags', 'wiping-rags'],
  ['color-cotton-light', 'Color Cotton Light', 5, 'Cotton Rags', 'wiping-rags', 'Thin cotton material.'],
  ['color-cotton-medium', 'Color Cotton Medium', 5, 'Cotton Rags', 'wiping-rags', 'Heavy cotton material.'],
  ['white-cotton-1-light', 'White Cotton #1 Light', 50, 'Cotton Rags', 'new-wiping-rags'],
  ['white-cotton-2-light', 'White Cotton #2 Light', 40, 'Cotton Rags', 'new-wiping-rags'],
  ['white-cotton-bed-sheeting', 'White Cotton Bed Sheeting', 55, 'Cotton Rags', 'new-wiping-rags'],
  ['color-towel', 'Color Towel', 80, 'Towels', 'wiping-rags'],
  ['white-towel', 'White Towel', 90, 'Towels', 'cotton-cloths'],
  ['flannel', 'Flannel', 45, 'Cotton Rags', 'wiping-rags'],
  ['white-polo-1', 'White Polo #1 (White Knit)', 125, 'Knits', 'new-wiping-rags'],
  ['white-polo-2', 'White Polo #2 (White Knit)', 90, 'Knits', 'new-wiping-rags'],
  ['white-polo-mix', 'White Polo Mix (White Knit)', 115, 'Knits', 'new-wiping-rags'],
  ['white-polo-print', 'White Polo Print (Knit)', 40, 'Knits', 'wiping-rags'],
  ['fresh-die-cut', 'Fresh Die Cut (All Sizes)', null, 'Die Cuts', 'new-wiping-rags', 'Available in multiple sizes. Pricing depends on size.'],
  ['flannel-die-cut', 'Flannel Die Cut', null, 'Die Cuts', 'wiping-rags'],
  ['color-knit-die-cut', 'Color Knit Die Cut', null, 'Die Cuts', 'wiping-rags'],
  ['color-sweat-die-cut', 'Color Sweat Die Cut', null, 'Die Cuts', 'wiping-rags'],
  ['bar-mop', 'Bar Mop', null, 'Towels', 'terry-bar-mops'],
  ['shop-towels', 'Shop Towels', null, 'Towels', 'cotton-cloths'],
];

export const products = catalogue.map(([slug, name, rateCents, category, previousPhoto, summary]) => ({
  slug, name, rateCents, category, photo: 'product-' + slug, previousPhoto, headline: name, features: [],
  summary: summary || (rateCents === null ? 'Contact us for a quotation.' : category + ' for bulk orders.'),
}));

export const quoteCurrency = 'USD';
export const quoteUnit = 'KG';
