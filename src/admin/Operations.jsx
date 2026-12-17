import React, { useState } from 'react';
import { isSizePriced, quotationRate, sizePriceLabel } from '../quotation.js';
import { displayPrice } from '../catalogue.jsx';
import { adjustStock, currencies, exportInventory, money, stockStatus, timestamp, units, updatePrices } from './data.js';
import { CardTitle, Empty, Modal, Pager, ProductCell, Status, Table } from './ui.jsx';

const modes = { add:'Add Stock', remove:'Remove Stock', set:'Set Exact Stock' };

function useSelection() {
  const [selected, setSelected] = useState(new Set());
  return [selected, id => setSelected(previous => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  }), () => setSelected(new Set())];
}

function operationProducts(products, search, productId) {
  return products.filter(item => item.status !== 'archived' &&
    (!productId || productId === item.id) &&
    (item.name + ' ' + (item.sku || '')).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b) => a.name.localeCompare(b.name));
}

function StockAdjustment({ items, close, mutate, busy }) {
  const [mode, setMode] = useState(items.some(item => item.inventory?.quantity == null) ? 'set' : 'add');
  const [error, setError] = useState('');
  const unit = items[0].unit;
  async function submit(event) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const changes = items.map(item => ({
      id:item.id, unit:item.unit, mode, amount:data.get('amount'), reason:data.get('reason').trim(),
      expected_quantity:item.inventory?.quantity ?? null,
    }));
    const result = await mutate(() => adjustStock(changes), 'Stock updated.');
    if (result.ok) close();
    else setError(result.error);
  }
  const needsOpeningStock = items.some(item => item.inventory?.quantity == null);
  return <Modal title={items.length === 1 ? items[0].name : 'Bulk stock update'} close={close} pending={busy}>
    <p>{items.length === 1 ? 'Current stock: ' + (items[0].inventory?.quantity ?? 'Unconfigured') : items.length + ' selected products'} · {unit}</p>
    <form className="a-form" onSubmit={submit}>
      <label>Adjustment <select value={mode} onChange={event => setMode(event.target.value)}>{Object.entries(modes).map(([value,label]) => <option value={value} key={value} disabled={needsOpeningStock && value !== 'set'}>{label}</option>)}</select></label>
      <label>Quantity ({unit}) <input name="amount" type="number" step=".001" min={mode === 'set' ? 0 : '.001'} required /></label>
      <label>Reason <textarea name="reason" rows={3} maxLength={500} required /></label>
      {error && <p role="alert" className="a-error">{error}</p>}
      <div className="a-actions"><button type="button" disabled={busy} onClick={close}>Cancel</button><button disabled={busy} className="a-primary">{busy ? 'Saving…' : 'Save adjustment'}</button></div>
    </form>
  </Modal>;
}

function usePage() {
  const [page,setPage] = useState(0);
  const [search,setSearch] = useState('');
  return { page, setPage, search, updateSearch: event => { setSearch(event.target.value); setPage(0); } };
}

export function Inventory({ data, assetUrl, mutate, busy, notify, searchParams: query }) {
  const { page,setPage,search,updateSearch } = usePage();
  const [status,setStatus] = useState(query.get('status') || '');
  const [selected,toggle,clear] = useSelection();
  const [adjusting,setAdjusting] = useState(null);
  const size = 15;
  const list = operationProducts(data.products, search, query.get('product')).filter(item => !status || stockStatus(item) === status);
  const visiblePage = Math.min(page, Math.max(0, Math.ceil(list.length / size) - 1));
  const chosen = list.filter(item => selected.has(item.id));
  function open(items) {
    if (!items.length) return;
    if (!items[0].unit || items.some(item => item.unit !== items[0].unit)) {
      notify({ error:true, text:'Configure a measurement unit in Price Management and select products with the same unit.' });
      return;
    }
    if (items.length > 500) { notify({ error:true,text:'Select up to 500 products per batch.' }); return; }
    setAdjusting(items);
  }

  return <>
    <section className="a-card">
      <CardTitle title="Stock levels"><a href="/admin/history?tab=stock_movements">Stock movement history</a></CardTitle>
      <div className="a-filters">
        <label>Search <input type="search" value={search} onChange={updateSearch} placeholder="Product or SKU" /></label>
        <label>Stock status <select value={status} onChange={event => { setStatus(event.target.value); setPage(0); }}><option value="">All statuses</option>{['In Stock','Low Stock','Out of Stock','Unconfigured'].map(label => <option key={label}>{label}</option>)}</select></label>
        <button disabled={!chosen.length || busy} className="a-primary" onClick={() => open(chosen)}>Bulk stock update ({chosen.length})</button>
        <button disabled={!list.length} onClick={() => exportInventory(list, data.categories)}>Export CSV</button>
        {query.has('product') && <a href="/admin/inventory">Show all products</a>}
      </div>
      {list.length ? <Table label="Inventory" columns={['Select','Product / SKU','Category','Current stock','Unit','Stock status','Last updated','Actions']}>
        {list.slice(visiblePage * size, (visiblePage + 1) * size).map(item => <tr key={item.id}>
          <td><input type="checkbox" aria-label={'Select ' + item.name} checked={selected.has(item.id)} onChange={() => toggle(item.id)} /></td>
          <td><ProductCell item={item} assetUrl={assetUrl} /></td>
          <td>{data.categories.find(category => category.id === item.category_id)?.name || '—'}</td>
          <td>{item.inventory?.quantity ?? '—'}</td><td>{item.unit || '—'}</td><td><Status item={item} /></td>
          <td>{item.inventory?.quantity != null ? timestamp(item.inventory.updated_at) : '—'}</td>
          <td>{item.unit ? <button disabled={busy} onClick={() => open([item])}>Adjust stock</button> : <a href={'/admin/pricing?product=' + item.id}>Set unit</a>}</td>
        </tr>)}
      </Table> : <Empty />}
      <Pager page={visiblePage} size={size} total={list.length} onPage={setPage} />
    </section>
    <section className="a-card"><CardTitle title="Recent stock movements"/>
      {data.stockHistory.length ? <Table label="Recent movements" columns={['Product','Previous','New','Difference','Reason','Admin','Date']}>
        {data.stockHistory.map(row => <tr key={row.id}><td>{row.product_name}</td><td>{row.previous_quantity ?? '—'}</td><td>{row.new_quantity} {row.unit}</td><td>{row.difference ?? '—'}</td><td>{row.reason}</td><td>{row.actor_email || row.actor_id || '—'}</td><td>{timestamp(row.created_at)}</td></tr>)}
      </Table> : <Empty>No stock movements recorded.</Empty>}
    </section>
    {adjusting && <StockAdjustment items={adjusting} busy={busy} mutate={mutate} close={() => { setAdjusting(null); clear(); }} />}
  </>;
}

function changesFor(item, price, { cost = item.cost_price, currency = item.currency, unit = item.unit, visible = item.show_price } = {}) {
  return { id:item.id, expected:item.updated_at, price, cost, currency, unit, visible };
}

function PriceRow({ item, checked, toggle, assetUrl, mutate, busy }) {
  const [price,setPrice] = useState(item.selling_price ?? '');
  const [cost,setCost] = useState(item.cost_price ?? '');
  const [currency,setCurrency] = useState(item.currency || '');
  const [unit,setUnit] = useState(item.unit || '');
  const [visible,setVisible] = useState(item.show_price);
  const form = 'price-' + item.id;
  async function save(event) {
    event.preventDefault();
    await mutate(() => updatePrices([changesFor(item, price === '' ? null : price, {
      cost:cost === '' ? null : cost, currency:currency || null, unit:unit || null, visible,
    })]), 'Price settings saved.');
  }

  return <tr>
    <td><input type="checkbox" aria-label={'Select ' + item.name} checked={checked} onChange={toggle} /></td>
    <td><ProductCell item={item} assetUrl={assetUrl} /></td>
    <td>{isSizePriced(item.slug) ? sizePriceLabel : <>{money(item.selling_price,item.currency)}<br /><small>FOB · {quotationRate('FOB', item.selling_price, item.currency, item.unit, displayPrice)}</small></>}</td>
    <td><input form={form} className="a-number" type="number" min="0" step=".0001" value={price} onChange={event => setPrice(event.target.value)} aria-label={'Selling price for ' + item.name} /></td>
    <td><input form={form} className="a-number" type="number" min="0" step=".0001" value={cost} onChange={event => setCost(event.target.value)} aria-label={'Cost price for ' + item.name} /></td>
    <td><select form={form} value={currency} onChange={event => setCurrency(event.target.value)} required={price !== '' || cost !== ''} aria-label={'Currency for ' + item.name}><option value="">—</option>{currencies.map(option => <option key={option}>{option}</option>)}</select></td>
    <td><select form={form} disabled={item.inventory?.quantity != null} value={unit} onChange={event => setUnit(event.target.value)} required={price !== '' || cost !== ''} aria-label={'Unit for ' + item.name}><option value="">—</option>{units.map(option => <option key={option}>{option}</option>)}</select></td>
    <td><input form={form} type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} aria-label={'Show price for ' + item.name} /></td>
    <td>{timestamp(item.price_updated_at)}</td>
    <td><form id={form} onSubmit={save}><button disabled={busy} className="a-primary">Save</button></form></td>
  </tr>;
}

export function Pricing({ data, assetUrl, mutate, busy, confirm, notify, searchParams: query }) {
  const { page,setPage,search,updateSearch } = usePage();
  const [selected,toggle,clear] = useSelection();
  const list = operationProducts(data.products, search, query.get('product'));
  const size = 15;
  const visiblePage = Math.min(page, Math.max(0, Math.ceil(list.length / size) - 1));
  const chosen = list.filter(item => selected.has(item.id));
  function preview(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const mode = fields.get('mode');
    const amount = Number(fields.get('amount'));
    if (!chosen.length || chosen.length > 500) { notify({ error:true,text:'Select 1 to 500 products.' }); return; }
    if (!Number.isFinite(amount) || amount <= 0 || (mode === 'percent-down' && amount > 100)) {
      notify({ error:true, text:'Enter a positive adjustment. Percentage decreases cannot exceed 100%.' }); return;
    }
    if (chosen.some(item => item.selling_price == null || !item.currency || !item.unit)) {
      notify({ error:true,text:'Set a selling price, currency and unit on every selected product first.' }); return;
    }
    if (mode.startsWith('fixed') && new Set(chosen.map(item => item.currency)).size !== 1) {
      notify({ error:true,text:'Fixed adjustments require a single currency.' }); return;
    }
    const changes = chosen.map(item => {
      const current = Number(item.selling_price);
      const result = mode === 'percent-up' ? current * (1 + amount / 100) : mode === 'percent-down' ? current * (1 - amount / 100) :
        mode === 'fixed-up' ? current + amount : current - amount;
      return changesFor(item, result.toFixed(4));
    });
    if (changes.some(change => Number(change.price) < 0 || Number(change.price) >= 1e12)) {
      notify({error:true,text:'An adjusted price falls outside the supported range.'}); return;
    }
    confirm({
      title:'Confirm bulk price update',
      message:'Review each new selling price before saving. Cost prices are preserved.',
      label:'Apply changes',
      preview:<Table label="Bulk price preview" columns={['Product','Current','New','Per']}>{chosen.map((item,index) => <tr key={item.id}><td>{item.name}</td><td>{money(item.selling_price,item.currency)}</td><td>{money(changes[index].price,item.currency)}</td><td>{item.unit}</td></tr>)}</Table>,
      action:async () => { const result = await mutate(() => updatePrices(changes), 'Bulk prices updated.'); if (result.ok) clear(); },
    });
  }
  return <>
    <section className="a-card">
      <CardTitle title="Quotation rates"><a href="/admin/history?tab=price_history">Price history</a></CardTitle>
      <p>Enter the X-Factory rate as the selling price. FOB adds 0.05 per unit. CNF depends on destination.</p>
      <div className="a-filters"><label>Search <input type="search" value={search} onChange={updateSearch} placeholder="Product or SKU" /></label>{query.has('product') && <a href="/admin/pricing">Show all products</a>}</div>
      {list.length ? <Table label="Product prices" columns={['Select','Product','X-Factory and FOB','New X-Factory','Cost price','Currency','Price per unit','Public price','Last updated','Action']}>
        {list.slice(visiblePage * size, (visiblePage + 1) * size).map(item => <PriceRow key={item.id + item.updated_at} item={item} checked={selected.has(item.id)} toggle={() => toggle(item.id)} assetUrl={assetUrl} mutate={mutate} busy={busy} />)}
      </Table> : <Empty />}
      <Pager page={visiblePage} size={size} total={list.length} onPage={setPage} />
    </section>
    <section className="a-card"><CardTitle title={'Bulk price management (' + chosen.length + ' selected)'} />
      <form className="a-form a-form-inline" onSubmit={preview}>
        <label>Adjustment <select name="mode"><option value="percent-up">Percentage increase</option><option value="percent-down">Percentage decrease</option><option value="fixed-up">Fixed amount increase</option><option value="fixed-down">Fixed amount decrease</option></select></label>
        <label>Amount <input name="amount" type="number" step=".0001" min=".0001" required /></label>
        <button className="a-primary" disabled={!chosen.length || busy}>Preview bulk update</button>
      </form>
    </section>
  </>;
}
