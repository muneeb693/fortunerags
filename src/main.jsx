import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { preconnect } from 'react-dom';
import { CatalogueProvider, displayPrice, useCatalogue } from './catalogue.jsx';
import { productImageUrl } from './supabase.js';
import { isSizePriced, quotationRate, quotationTerms, sizePriceLabel } from './quotation.js';
import '../style.css';
import './responsive.css';

const photos = import.meta.glob('../assets/*.jpg', { eager: true, import: 'default', query: '?url' });
const imageUrl = name => photos['../assets/' + name + '.jpg'];
const nav = [['/products', 'Products'], ['/about', 'About'], ['/packaging', 'Packaging'], ['/warehouse', 'Warehouse'], ['/contact', 'Contact']];
const path = window.location.pathname.replace(/\.html$/i, '').replace(/\/$/, '') || '/';
const route = path === '/index' ? '/' : path;
const Admin = lazy(() => import('./admin/Admin.jsx'));
const warehouseAddress = ['Plot D, Street 67, Sindh Momin CHS D, Scheme 33', 'New Karachi Industrial Area, Karachi, Pakistan'];
const mapQuery = encodeURIComponent(warehouseAddress.join(', '));
const mapsUrl = 'https://www.google.com/maps/search/?api=1&query=' + mapQuery;
const warehouseMapOrigin = 'https://www.google.com';
const warehouseMapUrl = warehouseMapOrigin + '/maps?output=embed&q=' + mapQuery;
const contactPhone = '+923341241304';
function useContact() {
  const { settings } = useCatalogue();
  const phone = settings?.quote_phone || contactPhone;
  return { phone, email: settings?.contact_email, whatsAppUrl: 'https://wa.me/' + phone.slice(1) };
}
const socialIcons = [
  { name: 'Facebook', icon: <path d="M17 2h-3a4 4 0 0 0-4 4v3H7v4h3v9h4v-9h3l1-4h-4V6a1 1 0 0 1 1-1h2Z" /> },
  { name: 'X (Twitter)', icon: <path d="M22 5a8 8 0 0 1-2.4.7 4 4 0 0 0 1.8-2.2 8 8 0 0 1-2.6 1 4 4 0 0 0-7 3.5A11.4 11.4 0 0 1 3.6 4a4 4 0 0 0 1.3 5.4A4 4 0 0 1 3 8.9a4 4 0 0 0 3.2 4 4 4 0 0 1-1.8.1 4 4 0 0 0 3.7 2.8A8 8 0 0 1 2 17.5a11.4 11.4 0 0 0 17.6-9.6v-.5A8 8 0 0 0 22 5Z" /> },
  { name: 'Instagram', icon: <><rect x="2.5" y="2.5" width="19" height="19" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.8 6.2h.01" /></> },
  { name: 'LinkedIn', icon: <><rect x="3" y="9" width="4" height="12" /><circle cx="5" cy="4.7" r="2" /><path d="M11 21V9h4v1.6c.7-1.1 1.8-1.8 3.3-1.8 2.4 0 3.7 1.5 3.7 4.2v8h-4v-7c0-1.2-.5-1.8-1.4-1.8-1 0-1.6.8-1.6 2v6.8Z" /></> },
];

function Photo({ name, alt, lazy = false }) {
  return <img src={imageUrl(name)} alt={alt} loading={lazy ? 'lazy' : 'eager'} />;
}

function Button({ href, children, outline = false }) {
  return <a className={'button ' + (outline ? 'outline' : 'gold')} href={href}>{children} ↗</a>;
}

function Brand() {
  return <a className="brand" href="/" aria-label="Fortune Rags and Wipers Exports home"><Photo name="fortune-logo" alt="" /><span className="brand-name">FORTUNE RAGS <small>AND WIPERS EXPORTS</small></span></a>;
}

function Header({ currentProduct }) {
  const [open, setOpen] = useState(false);
  const headerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!headerRef.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  return <>
    <a className="skip" href="#main">Skip to content</a>
    <header className="header" ref={headerRef} onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        setOpen(false);
        event.currentTarget.querySelector('.menu').focus();
      }
    }}>
      <div className="wrap header-inner">
        <Brand />
        <button className="menu" type="button" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="navigation" onClick={() => setOpen(!open)}>
          <span className="menu-icon" aria-hidden="true"><span></span><span></span><span></span></span>
        </button>
        <nav id="navigation" aria-label="Main navigation">
          <ul className="nav-links">
            {nav.map(([href, label]) => <li key={href}><a href={href} aria-current={route === href ? 'page' : undefined} className={href === '/products' && currentProduct ? 'current-section' : undefined}>{label}</a></li>)}
          </ul>
          <a className="quote-nav" href="/inquiry" aria-current={route === '/inquiry' ? 'page' : undefined}>Request a quote <span aria-hidden="true">↗</span></a>
        </nav>
      </div>
    </header>
  </>;
}

function Footer() {
  const { products } = useCatalogue();
  const { phone, email } = useContact();
  return <footer className="site-footer">
    <div className="wrap footer-main">
      <div className="footer-brand">
        <Brand />
        <p>Industrial wiping rags, cotton cleaning cloths and reclaimed textiles.</p>
        <ul className="footer-social" aria-label="Social media">
          {socialIcons.map(({ name, icon }, index) => <li key={name} title={name} className={['facebook', 'twitter', 'instagram', 'linkedin'][index]}>
            <svg viewBox="0 0 24 24" role="img" aria-label={name} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
          </li>)}
        </ul>
      </div>
      <nav className="footer-group" aria-labelledby="footer-pages">
        <h2 id="footer-pages">Pages</h2>
        <ul>
          <li><a href="/">Home</a></li>
          {nav.map(([href, label]) => <li key={href}><a href={href}>{label}</a></li>)}
        </ul>
      </nav>
      <nav className="footer-group footer-products" aria-labelledby="footer-products">
        <h2 id="footer-products">Product range</h2>
        <ul>
          {products.map(product => <li key={product.slug}><a href={'/products/' + product.slug}>{product.name}</a></li>)}
        </ul>
      </nav>
      <div className="footer-group footer-location">
        <h2>Warehouse</h2>
        <div className="footer-contacts">
          <div className="footer-contact-row">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
            <address>{warehouseAddress[0]}<br />{warehouseAddress[1]}</address>
          </div>
          <div className="footer-contact-row">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-1.7 2a13 13 0 0 1-7.3-7.3L9 8 7 3Z" /></svg>
            <a href={'tel:' + phone}>{phone}</a>
          </div>
          <div className="footer-contact-row">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
            {email ? <a href={'mailto:' + email}>{email}</a> : <span>fortunerags.com</span>}
          </div>
        </div>
      </div>
    </div>
    <div className="footer-bottom">
      <div className="wrap"><small>© {new Date().getFullYear()} Fortune Rags and Wipers Exports. All rights reserved.</small><a href="#">Back to top ↑</a></div>
    </div>
  </footer>;
}

function WhatsAppLink() {
  const { whatsAppUrl } = useContact();
  return <a className="whatsapp-link" href={whatsAppUrl} aria-label="Chat with Fortune Rags and Wipers Exports on WhatsApp">
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 3a12.5 12.5 0 0 0-10.8 18.8L3.5 28l6.5-1.7A12.5 12.5 0 1 0 16 3Z" />
      <path fill="currentColor" stroke="none" d="M12.1 9.7c-.3-.6-.6-.7-.9-.7h-.7c-.2 0-.6.1-.9.4-.4.4-1.3 1.2-1.3 2.9s1.2 3.3 1.4 3.5c.1.2 2.4 3.8 5.9 5.2 2.8 1.2 3.5.9 4.2.8.6-.1 2-1 2.3-1.9.3-.8.3-1.5.2-1.7-.1-.1-.3-.2-.7-.4l-2.5-1.2c-.3-.1-.6-.2-.8.2l-1.2 1.4c-.2.2-.4.2-.7.1-.4-.2-1.5-.5-2.8-1.7a10 10 0 0 1-1.9-2.3c-.2-.3 0-.5.2-.7l.5-.6.4-.6c.1-.2 0-.4 0-.6l-.7-2.1Z" />
    </svg>
  </a>;
}

function ProductPhoto({ product, image = product.images?.[0], alt = '', lazy = false }) {
  const coverSlug = image === product.images?.[0] ? product.slug : undefined;
  return <img src={productImageUrl(image, imageUrl, coverSlug) || imageUrl('fortune-logo')} alt={image?.alt || alt} loading={lazy ? 'lazy' : 'eager'} />;
}

function PublicProductFacts({ product, showPriceTerm = false }) {
  const sizePriced = isSizePriced(product.slug);
  const price = sizePriced ? sizePriceLabel : displayPrice(product.price, product.currency, product.price_unit);
  if (!price && !product.availability) return null;
  return <div className="public-product-facts">
    {price && <strong>{showPriceTerm && !sizePriced ? 'X-Factory · ' + price : price}</strong>}
    {product.availability && <span><span aria-hidden="true">{product.availability === 'Out of Stock' ? '\u25ef' : '\u25cf'}</span> {product.availability}</span>}
  </div>;
}

function ProductCards({ items, featured = false }) {
  const { products, loading, error } = useCatalogue();
  const entries = items ?? products;
  if (!entries.length) {
    return <p role={error ? 'alert' : 'status'}>{loading ? 'Loading products…' : error ? 'The catalogue is temporarily unavailable.' : 'No products available.'}</p>;
  }
  return <div className={featured ? 'cards featured-products' : 'cards'}>{entries.map(product => <article className="card" key={product.slug}>
    <a className="card-photo" href={'/products/' + product.slug} aria-label={product.name}><ProductPhoto product={product} lazy /></a>
    <div>
      <h3>{product.name}</h3><p>{product.summary}</p>
      {featured ? <div className="featured-card-bottom">
        <PublicProductFacts product={product} />
        <a href={'/products/' + product.slug}>View details<span className="sr-only"> for {product.name}</span><span className="featured-card-arrow" aria-hidden="true">↗</span></a>
      </div> : <><PublicProductFacts product={product} /><a href={'/products/' + product.slug}>View details <span className="sr-only">for {product.name}</span> ↗</a></>}
    </div>
  </article>)}</div>;
}

function WarehouseHero() {
  const [motionEnabled, setMotionEnabled] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [available, setAvailable] = useState(true);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = event => setMotionEnabled(!event.matches);
    preference.addEventListener('change', updateMotion);
    return () => preference.removeEventListener('change', updateMotion);
  }, []);

  return <>
    <section className="hero">
      {motionEnabled && available && <video
        className="hero-video"
        src={new URL('../assets/textile-hero.mp4', import.meta.url).href}
        poster={imageUrl('textile-hero-poster')}
        autoPlay
        muted
        loop
        playsInline
        aria-hidden="true"
        onError={() => setAvailable(false)}
      />}
      <div className="wrap"><div className="hero-copy">
      <p className="eyebrow">Industrial wiping &amp; reclaimed textiles</p>
      <h1>Textiles made<br />to <em>work harder.</em></h1>
      <p className="intro">Wiping rags, cotton cleaning cloths and reclaimed textiles for workshops, industrial buyers and distributors.</p>
      <div className="actions"><Button href="/products">Explore products</Button><Button href="/inquiry" outline>Get a quote</Button></div>
      </div></div>
    </section>
  </>;
}

function spotlight(products) {
  const featured = products.filter(product => product.featured);
  return (featured.length ? featured : products).slice(0, 3);
}

const packingFormats = [
  ['Compressed bales', 'For loose cloth or reclaimed textiles where compact storage matters.'],
  ['Cartons', 'For folded towels or smaller units organized by count.'],
  ['Bulk loads', 'For larger textile orders. Specify handling limits and unloading requirements.'],
];

function Home() {
  const { products } = useCatalogue();
  return <>
    <WarehouseHero />
    <section className="section"><div className="wrap">
      <div className="section-heading featured-products-heading"><div><p className="eyebrow">Product range</p><h2>Find the right material.</h2></div><Button href="/products">Full catalogue</Button></div>
      <ProductCards items={spotlight(products)} featured />
    </div></section>
    <section className="section about" aria-labelledby="home-about-heading"><div className="wrap split">
      <Photo name="reclaimed-textiles" alt="Bales of reclaimed garments" lazy />
      <div>
        <h2 id="home-about-heading">About Us</h2>
        <p>Fortune Rags and Wipers Exports is based in Karachi, Pakistan. We supply industrial wiping rags, cleaning cloths and recovered textiles to commercial buyers.</p>
        <p>Our range includes general-purpose wiping rags for workshops and maintenance teams, as well as absorbent cotton cloths for cleaning. Buyers can choose from knits, flannel, towels and die-cut cloths to suit their work.</p>
        <div className="actions"><Button href="/about">More about us</Button><a className="detail-link" href="/warehouse">Warehouse gallery ↗</a></div>
      </div>
    </div></section>
    <section className="section home-packaging" aria-labelledby="home-packaging-heading">
      <div className="wrap">
        <div className="section-heading">
          <div><p className="eyebrow">Packaging</p><h2 id="home-packaging-heading">Pack for the way you work.</h2></div>
          <p>Choose a packing format that suits how you receive, store and handle your order.</p>
        </div>
        <InfoGrid entries={packingFormats} />
        <div className="actions">
          <Button href="/packaging">Explore packaging</Button>
          <a className="detail-link" href="/inquiry#order-details">Add packing requirements ↗</a>
        </div>
      </div>
    </section>
  </>;
}

function Catalogue() {
  const { products } = useCatalogue();
  const category = new URLSearchParams(window.location.search).get('category');
  const visibleProducts = category ? products.filter(product => product.category === category) : products;
  return <>
    <section className="catalogue-hero"><div className="wrap">
      <div className="catalogue-heading"><h1>Product<br />catalogue.</h1><div><p>Shop knit, cotton, flannel, towels and die-cut cloths for bulk orders.</p><a className="detail-link" href="#range">Browse all products ↓</a></div></div>
      <div className="catalogue-strip">{spotlight(products).map(product => <a key={product.slug} href={'/products/' + product.slug}><ProductPhoto product={product} /><span>{product.name} ↗</span></a>)}</div>
    </div></section>
    <section className="section" id="range"><div className="wrap">
      {category ? <div className="section-heading"><h2>{category}</h2><a className="detail-link" href="/products#range">View all products ↗</a></div> : <h2 className="section-title">All products</h2>}
      <ProductCards items={visibleProducts} />
    </div></section>
  </>;
}

function Product({ product }) {
  const { products } = useCatalogue();
  return <>
    <section className={'product-hero product-' + product.slug}><div className="wrap product-stage">
      <div className="product-copy"><a className="back-link" href="/products">← Product catalogue</a><p className="eyebrow">{product.name}</p><h1>{product.headline}</h1><p>{product.summary}</p><PublicProductFacts product={product} showPriceTerm /><Button href={'/inquiry?product=' + product.slug}>Request a quote</Button></div>
      <div className="product-visual"><ProductPhoto product={product} alt={product.name} /></div>
    </div></section>
    <section className="section"><div className="wrap"><div className="section-heading"><h2>Choosing your material</h2><a className="detail-link" href="/packaging">Packaging options ↗</a></div>{product.description && <p className="public-product-description">{product.description}</p>}
      {product.features.length > 0 && <InfoGrid entries={product.features} />}
      {product.images.length > 1 && <div className="public-product-gallery">{product.images.slice(1).map((image, index) => <ProductPhoto key={index} product={product} image={image} alt={product.name} lazy />)}</div>}</div></section>
    <section className="section about"><div className="wrap"><div className="section-heading"><h2>More from the catalogue</h2><a className="detail-link" href="/products">View all products ↗</a></div><ProductCards items={products.filter(item => item !== product).slice(0, 3)} /></div></section>
  </>;
}

function InfoGrid({ entries }) {
  return <div className="info-grid">{entries.map(([title, copy]) => <article key={title}><h3>{title}</h3><p>{copy}</p></article>)}</div>;
}

function About() {
  return <>
    <section className="story-hero"><div className="wrap story-layout">
      <div className="story-photo">
        <Photo name="about-textile-sorting" alt="Two textile workers sorting cotton cloth and denim by hand" />
      </div>
      <div className="story-heading">
        <p className="eyebrow">About Fortune Rags and Wipers Exports</p>
        <h1>Reclaimed textiles <em>for everyday work.</em></h1>
        <p className="story-intro">Based in Karachi, Pakistan, we supply industrial wiping rags, cleaning cloths and recovered textiles for commercial buyers.</p>
        <div className="actions"><Button href="/products">Explore products</Button><a className="detail-link" href="/warehouse">Warehouse gallery ↗</a></div>
      </div>
    </div></section>
    <section className="section"><div className="wrap">
      <div className="section-heading">
        <h2>What we supply</h2>
        <p>Fortune Rags and Wipers Exports serves buyers looking for cloth for wiping, cleaning or further textile processing.</p>
      </div>
      <InfoGrid entries={[
        ['Industrial wiping rags', 'Recycled and new wiping rags for general maintenance, spill cleanup and workshop use.'],
        ['Towels and die cuts', 'Color towels, white towels, bar mops, shop towels and die-cut cloths for commercial cleaning.'],
        ['Recovered textiles', 'Fabric offcuts and other textile waste for buyers sourcing material for reuse or reprocessing.'],
      ]} />
    </div></section>
    <section className="section about"><div className="wrap split">
      <div><p className="eyebrow">Product specifications</p><h2>Choosing the right material</h2></div>
      <div className="about-order">
        <p>Start with the job the material needs to do. A maintenance team may need absorbent cloth for spills, while a finishing team may need a specific fabric texture. For textile recovery, tell us which fibers, colors and blends your process accepts.</p>
        <p>Include the required quantity, dimensions, packaging and delivery destination in your inquiry. If you need a specific grade, share that requirement so it can be discussed before the order.</p>
        <div className="actions"><Button href="/inquiry">Request a quote</Button><a className="detail-link" href="/packaging">Packaging options ↗</a></div>
      </div>
    </div></section>
  </>;
}

function Packaging() {
  return <>
    <section className="packing-hero"><div className="wrap packing-stage">
      <div><p className="eyebrow">Packaging</p><h1>Pack for the way you work.</h1><p>Choose a format based on how you receive, store and use the material.</p><Button href="/inquiry#order-details">Add packing requirements</Button></div>
      <figure><Photo name="reclaimed-textiles" alt="Compressed textile bales with straps" /><figcaption>Compressed textile bales</figcaption></figure>
    </div></section>
    <section className="section"><div className="wrap"><h2>Discuss a packing format</h2><InfoGrid entries={packingFormats} /></div></section>
  </>;
}

const gallery = [['warehouse', 'Warehouse storage'], ['wiping-rags', 'Sorted wiping cloth'], ['reclaimed-textiles', 'Compressed textiles']];

function Warehouse() {
  return <>
    <section className="warehouse-hero">
      <Photo name="warehouse" alt="Illustration of rows of bales in a textile warehouse" />
      <div className="wrap"><div className="warehouse-title"><p className="eyebrow">Warehouse gallery</p><h1>From cloth<br />to bale.</h1><a className="directions" href="#gallery">View the gallery ↓</a></div></div>
    </section>
    <section className="section" id="gallery"><div className="wrap"><div className="section-heading"><div><h2>Textile handling</h2><p>Illustrative images of storage, sorting and packing.</p></div><a className="detail-link" href="/contact">Karachi warehouse address ↗</a></div>
      <div className="warehouse-gallery">{gallery.map(([photo, label]) => <figure key={photo}><a href={imageUrl(photo)} aria-label={'Open larger image of ' + label.toLowerCase()}><Photo name={photo} alt={label} lazy /></a><figcaption>{label}</figcaption></figure>)}</div>
    </div></section>
  </>;
}

function Contact() {
  const [mapLoaded, setMapLoaded] = useState(false);
  preconnect(warehouseMapOrigin);

  return <>
    <section className="contact-hero"><div className="wrap contact-stage">
      <div><p className="eyebrow">Contact Fortune Rags and Wipers Exports</p><h1>Find us in Karachi.</h1><p>For order inquiries, include your product, quantity and delivery destination.</p><Button href="/inquiry">Prepare a quote request</Button></div>
      <div className="location-card">
        <Photo name="fortune-logo" alt="" />
        <h2>Warehouse address</h2>
        <address>{warehouseAddress[0]}<br />{warehouseAddress[1]}</address>
        <div className="warehouse-map" aria-busy={!mapLoaded}>
          {!mapLoaded && <p className="warehouse-map-loading" role="status">Loading Google Maps…</p>}
          <iframe title="Fortune Rags and Wipers Exports warehouse on Google Maps" src={warehouseMapUrl} loading="eager" referrerPolicy="strict-origin-when-cross-origin" onLoad={() => setMapLoaded(true)} allowFullScreen />
        </div>
        <a className="directions" href={mapsUrl}>Open in Google Maps ↗</a>
      </div>
    </div></section>
  </>;
}

function Inquiry() {
  const { products, loading } = useCatalogue();
  const { whatsAppUrl } = useContact();
  const requested = new URLSearchParams(window.location.search).get('product');
  const chosen = products.find(product => product.slug === requested);
  const [productSlug, setProductSlug] = useState(null);
  const [term, setTerm] = useState('X-Factory');
  const selectedSlug = productSlug ?? chosen?.slug ?? '';
  const selectedProduct = products.find(product => product.slug === selectedSlug);
  const sizePriced = isSizePriced(selectedProduct?.slug);
  const rate = sizePriced
    ? term === 'CNF' ? 'Price depends on size and destination' : sizePriceLabel
    : quotationRate(term, selectedProduct?.price, selectedProduct?.currency, selectedProduct?.price_unit, displayPrice);

  function submitInquiry(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set('Product', selectedProduct?.name ?? 'Other');
    form.set('Indicative rate', rate);
    const fields = Array.from(form, ([label, value]) => [label, value.trim()])
      .filter(([, value]) => value)
      .map(([label, value]) => label + ': ' + value);
    const message = ['Quote request for Fortune Rags and Wipers Exports', '', ...fields].join('\n');
    window.location.assign(whatsAppUrl + '?text=' + encodeURIComponent(message));
  }

  return <section className="quote-hero"><div className="wrap quote-stage">
    <div className="quote-copy"><p className="eyebrow">Fortune Rags and Wipers Exports inquiries</p><h1>Request a quote.</h1><p>Tell us what you need, how much you plan to order and where the material is going.</p><a className="directions" href="/products">Browse the catalogue ↗</a></div>
    <form id="inquiry" onSubmit={submitInquiry}>
      <h2>Order details</h2><p>Submit your details to open WhatsApp with your inquiry ready to send.</p>
      <div className="fields">
        <label>Name <input name="Name" autoComplete="name" required /></label>
        <label>Email <input type="email" name="Email" autoComplete="email" required /></label>
        <label>Company <input name="Company" autoComplete="organization" /></label>
        <label>Quantity <input name="Quantity" placeholder="e.g. 500 kg" required /></label>
        <label className="full">Product <select name="Product" disabled={loading} value={selectedSlug} onChange={event => setProductSlug(event.target.value)} required><option value="">Choose a product</option>{products.map(product => <option key={product.slug} value={product.slug}>{product.name}</option>)}<option value="other">Other</option></select></label>
        <label>Quotation term <select name="Quotation term" value={term} onChange={event => setTerm(event.target.value)}>{quotationTerms.map(option => <option key={option}>{option}</option>)}</select></label>
        <label>Destination <input name="Destination" placeholder="City or destination port" required={term === 'CNF'} /></label>
        {selectedSlug && <p className="full" aria-live="polite"><strong>{term}</strong> · {rate}</p>}
        {sizePriced && <label className="full">Size <input name="Size" placeholder="Enter the size you need" required /></label>}
        <label className="full">Order details <textarea id="order-details" name="Order details" rows={3} placeholder="Material grade, packing and delivery destination" /></label>
      </div>
      <button className="button gold" type="submit" disabled={loading}>Submit Inquiry ↗</button>
    </form>
  </div></section>;
}

const pages = {
  '/': ['Industrial wiping and reclaimed textiles', Home],
  '/products': ['Product Catalogue', Catalogue],
  '/about': ['About Fortune Rags and Wipers Exports', About],
  '/packaging': ['Packaging', Packaging],
  '/warehouse': ['Warehouse Gallery', Warehouse],
  '/contact': ['Contact', Contact],
  '/inquiry': ['Request a Quote', Inquiry],
};

function NotFound() {
  return <section className="section"><div className="wrap"><h1>Page not found.</h1><div className="actions"><Button href="/">Return home</Button></div></div></section>;
}

function App() {
  const { products, loading, error } = useCatalogue();
  const currentProduct = products.find(item => route === '/products/' + item.slug || route === '/' + item.slug);
  const knownPage = Object.hasOwn(pages, route) ? pages[route] : null;
  const needsProduct = !knownPage && !currentProduct && (loading || error);
  const [title, Page] = currentProduct ? [currentProduct.name, Product] : knownPage ?? ['Page not found', NotFound];
  useEffect(() => {
    document.title = title + ' | Fortune Rags and Wipers Exports';
    const target = window.location.hash.slice(1);
    if (target) document.getElementById(target)?.scrollIntoView();
  }, [title]);
  return <><Header currentProduct={currentProduct} /><main id="main">{needsProduct ? <div className="section wrap" role={error ? 'alert' : 'status'}>{error ? 'The catalogue is temporarily unavailable.' : 'Loading product…'}</div> : <Page product={currentProduct} />}</main><Footer /><WhatsAppLink /></>;
}

const isAdminRoute = route === '/admin' || route.startsWith('/admin/');
createRoot(document.getElementById('root')).render(isAdminRoute
  ? <Suspense fallback={<main className="section wrap" role="status">Loading administration…</main>}><Admin route={route} logo={imageUrl('fortune-logo')} assetUrl={imageUrl} /></Suspense>
  : <CatalogueProvider><App /></CatalogueProvider>);
