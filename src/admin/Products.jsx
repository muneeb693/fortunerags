import React, { useState } from 'react';
import { ImagePlus, Plus } from 'lucide-react';
import { displayPrice } from '../catalogue.jsx';
import { productImageUrl } from '../supabase.js';
import { call, cleanImages, stockStatus, timestamp, uploadImage } from './data.js';
import { CardTitle, Pager, ProductCell, ProductEmpty, Status, Table } from './ui.jsx';

const slugOf = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const slugPattern = '[a-z0-9]+(-[a-z0-9]+)*';

export function ProductList({ data, assetUrl, mutate, busy, confirm, notify }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [stock, setStock] = useState('');
  const [state, setState] = useState('current');
  const [order, setOrder] = useState('updated');
  const [page, setPage] = useState(0);
  function filter(setter) { return event => { setter(event.target.value); setPage(0); }; }
  const records = data.products.filter(product => (product.name + ' ' + (product.sku || '') + ' ' + product.slug).toLowerCase().includes(query.trim().toLowerCase())
    && (!category || product.category_id === category) && (!stock || stockStatus(product) === stock)
    && (state === 'current' ? product.status !== 'archived' : !state || product.status === state))
    .sort((a, b) => order === 'name' ? a.name.localeCompare(b.name) : order === 'oldest' ? a.updated_at.localeCompare(b.updated_at) : b.updated_at.localeCompare(a.updated_at));
  const size = 12;
  const activePage = Math.min(page, Math.max(0, Math.ceil(records.length / size) - 1));
  function change(product, operation) {
    confirm({
      title: operation[0].toUpperCase() + operation.slice(1) + ' product',
      message: operation === 'delete' ? 'Permanently delete ' + product.name + '? Stock and price history remain available.' : 'Confirm this change for ' + product.name + '.',
      label: operation[0].toUpperCase() + operation.slice(1), danger: operation === 'delete',
      action: async () => {
        const result = await mutate(() => call('admin_change_product', { target:product.id, expected:product.updated_at, operation }), 'Product updated.');
        if (result.ok && operation === 'delete') {
          try { await cleanImages(product.product_images); }
          catch { notify({ error:true, text:'Product deleted. Its old images can be cleaned up in Supabase Storage.' }); }
        }
      },
    });
  }
  return <section className="a-card">
    <CardTitle title="Product catalogue"><a className="a-primary" href="/admin/products/new"><Plus size={17} /> Add product</a></CardTitle>
    <div className="a-filters">
      <label>Search <input type="search" value={query} onChange={filter(setQuery)} placeholder="Name, SKU or slug" /></label>
      <label>Category <select value={category} onChange={filter(setCategory)}><option value="">All categories</option>{data.categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Stock <select value={stock} onChange={filter(setStock)}><option value="">All stock statuses</option>{['In Stock','Low Stock','Out of Stock','Unconfigured'].map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Status <select value={state} onChange={filter(setState)}><option value="current">Current products</option><option value="">All statuses</option>{['active','draft','archived'].map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Sort <select value={order} onChange={filter(setOrder)}><option value="updated">Recently updated</option><option value="oldest">Oldest updated</option><option value="name">Name A–Z</option></select></label>
    </div>
    {records.length ? <Table label="Products" columns={['Product','Category','Stock','Publication','Updated','Actions']}>
      {records.slice(activePage * size, (activePage + 1) * size).map(product => <tr key={product.id}>
        <td><ProductCell item={product} assetUrl={assetUrl} /></td>
        <td>{data.categories.find(item => item.id === product.category_id)?.name || '—'}</td>
        <td><Status item={product} /></td>
        <td>{product.status}{product.visible && product.status === 'active' ? ' · Public' : ' · Hidden'}{product.featured ? ' · Featured' : ''}</td>
        <td>{timestamp(product.updated_at)}</td>
        <td><div className="a-actions"><a className="a-button" href={'/admin/products/edit/' + product.id}>Edit</a>
          <button disabled={busy} onClick={() => change(product, product.status === 'archived' ? 'restore' : 'archive')}>{product.status === 'archived' ? 'Restore' : 'Archive'}</button>
          <button disabled={busy} onClick={() => change(product, 'delete')}>Delete</button></div></td>
      </tr>)}
    </Table> : <ProductEmpty />}
    <Pager page={activePage} total={records.length} size={size} onPage={setPage} />
  </section>;
}

export function ProductEditor({ data, id, ...props }) {
  const record = id ? data.products.find(product => product.id === id.toLowerCase()) : null;
  if (id && !record) return <p>Product not found. <a href="/admin/products">Return to products</a></p>;
  if (record?.status === 'archived') return <p>Restore this product before editing. <a href="/admin/products">Return to products</a></p>;
  return <Editor key={id || 'new'} record={record} categories={data.categories} {...props} />;
}

function Editor({ record, categories, assetUrl, mutate, busy, notify, navigate }) {
  const [initial] = useState(record);
  const [slug, setSlug] = useState(initial?.slug || '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initial));
  const [images, setImages] = useState(() => initial?.product_images.map(item => ({ ...item, key:item.id })) || []);
  const [features, setFeatures] = useState(() => initial?.features.map(([title, detail]) => ({ key:crypto.randomUUID(), title, detail })) || []);
  const [issue, setIssue] = useState('');
  function addFiles(files) {
    if (images.length + files.length > 10) { setIssue('A product can have up to ten images.'); return; }
    setIssue('');
    setImages(previous => [...previous, ...files.map(file => ({ file, alt:'', key:crypto.randomUUID() }))]);
  }
  function updateFeature(key, values) {
    setFeatures(previous => previous.map(item => item.key === key ? { ...item, ...values } : item));
  }
  async function save(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const payload = Object.fromEntries(['name','slug','sku','headline','summary','description','status'].map(key => [key, fields.get(key)?.trim()]));
    payload.category_id = fields.get('category_id') || null;
    payload.minimum_order = fields.get('minimum_order') || null;
    payload.minimum_stock = fields.get('minimum_stock') || null;
    payload.features = features.map(({ title, detail }) => [title.trim(), detail.trim()]);
    for (const key of ['visible','featured','show_availability']) payload[key] = fields.has(key);
    const uploaded = [];
    const result = await mutate(async () => {
      const entries = [];
      try {
        for (const image of images) {
          if (image.file) {
            const entry = await uploadImage(image.file, image.alt.trim() || payload.name);
            uploaded.push(entry);
            entries.push(entry);
          } else entries.push({ asset_key:image.asset_key, storage_path:image.storage_path, alt:image.alt.trim() || payload.name });
        }
        return await call('admin_save_product', { target:initial?.id || null, expected:initial?.updated_at || null, payload, images:entries });
      } catch (error) {
        // Storage policies only permit cleanup of objects that are still unreferenced.
        try { await cleanImages(uploaded); } catch { /* Storage cleanup may be retried by an admin. */ }
        throw error;
      }
    }, 'Product saved.');
    if (!result.ok) return;
    const removed = initial?.product_images.filter(old => !images.some(item => item.id === old.id)) || [];
    try { await cleanImages(removed); }
    catch { notify({ error:true, text:'Product saved. Removed images may need manual cleanup in Storage.' }); }
    navigate('/admin/products');
  }

  return <form onSubmit={save} className="a-editor">
    <section className="a-card"><CardTitle title="Product information"><a href="/admin/products">Back to products</a></CardTitle>
      <div className="a-form a-form-grid">
        <label>Name <input name="name" maxLength={160} defaultValue={initial?.name} required onChange={event => { if (!slugEdited) setSlug(slugOf(event.target.value).slice(0, 120)); }} /></label>
        <label>Slug <input name="slug" maxLength={120} required pattern={slugPattern} value={slug} readOnly={Boolean(initial)} onChange={event => { setSlugEdited(true); setSlug(event.target.value); }} /></label>
        <label>SKU <input name="sku" maxLength={80} defaultValue={initial?.sku ?? ''} /></label>
        <label>Category <select name="category_id" defaultValue={initial?.category_id || ''}><option value="">Uncategorized</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="a-full">Headline <input name="headline" maxLength={200} defaultValue={initial?.headline} required /></label>
        <label className="a-full">Short description <textarea name="summary" rows={2} maxLength={500} defaultValue={initial?.summary} required /></label>
        <label className="a-full">Detailed description <textarea name="description" rows={5} maxLength={12000} defaultValue={initial?.description} /></label>
        <label>Minimum order quantity <input name="minimum_order" type="number" min=".001" step=".001" defaultValue={initial?.minimum_order ?? ''} /></label>
        <label>Low stock threshold <input name="minimum_stock" type="number" min="0" step=".001" defaultValue={initial?.inventory?.minimum_stock ?? ''} /></label>
        <label>Status <select name="status" defaultValue={initial?.status || 'draft'}><option value="draft">Draft</option><option value="active">Active</option></select></label>
        <div className="a-checks"><label><input name="visible" type="checkbox" defaultChecked={initial?.visible} /> Public visibility</label>
        <label><input name="featured" type="checkbox" defaultChecked={initial?.featured} /> Featured product</label>
        <label><input name="show_availability" type="checkbox" defaultChecked={initial?.show_availability} /> Show public availability</label></div>
      </div>
    </section>
    <section className="a-card"><CardTitle title="Features"><button type="button" disabled={features.length >= 30} onClick={() => setFeatures([...features, { key:crypto.randomUUID(), title:'', detail:'' }])}>Add feature</button></CardTitle>
      <div className="a-form">
        {features.map(item => <div className="a-field-row" key={item.key}><label>Feature name <input maxLength={160} required value={item.title} onChange={event => updateFeature(item.key, { title:event.target.value })} /></label>
          <label>Details <input maxLength={1000} required value={item.detail} onChange={event => updateFeature(item.key, { detail:event.target.value })} /></label>
          <button type="button" onClick={() => setFeatures(features.filter(feature => feature.key !== item.key))}>Remove</button></div>)}
      </div>
    </section>
    <section className="a-card"><CardTitle title="Product images" />
      <div className="a-images">{images.map((image,index) => <div className="a-image" key={image.key}>
        {image.file ? <p>{image.file.name}</p> : <img src={productImageUrl(image, assetUrl, index === 0 ? initial?.slug : undefined)} alt="" />}
        <label>Image description <input value={image.alt} maxLength={200} onChange={event => setImages(previous => previous.map(item => item.key === image.key ? { ...item, alt:event.target.value } : item))} /></label>
        <div className="a-actions">
          <button type="button" disabled={!index} onClick={() => setImages([image, ...images.filter(item => item.key !== image.key)])}>Make cover</button>
          <button type="button" onClick={() => setImages(images.filter(item => item.key !== image.key))}>Remove</button>
        </div>
      </div>)}</div>
      <label className="a-upload"><ImagePlus size={20} /> Add images <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={event => { addFiles([...event.target.files]); event.target.value=''; }} /></label>
      <small>JPEG, PNG, WebP or AVIF, up to 5 MB each. The first image is the cover.</small>
      {issue && <p role="alert" className="a-error">{issue}</p>}
    </section>
    <section className="a-card"><CardTitle title="Price and stock" />
      <p>{initial ? 'Selling price: ' + (displayPrice(initial.selling_price, initial.currency, initial.unit) || 'Unconfigured') + ' · Cost: ' +
        (displayPrice(initial.cost_price, initial.currency, initial.unit) || 'Unconfigured') + ' · Stock: ' + (initial.inventory?.quantity ?? 'Unconfigured') +
        ' · Public price: ' + (initial.show_price ? 'On' : 'Off') : 'Save the product first. Prices and opening stock can then be configured.'}</p>
      {initial && <div className="a-actions"><a className="a-button" href={'/admin/pricing?product=' + initial.id}>Edit pricing and unit</a><a className="a-button" href={'/admin/inventory?product=' + initial.id}>Adjust stock</a></div>}
    </section>
    <div className="a-actions"><button className="a-primary" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button><a className="a-button" href="/admin/products">Cancel</a></div>
  </form>;
}
