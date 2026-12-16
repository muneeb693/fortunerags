import React, { useEffect, useState } from 'react';
import { checked, supabase } from '../supabase.js';
import { money, stockStatus, timestamp } from './data.js';
import { CardTitle, Empty, Pager, ProductCell, Table } from './ui.jsx';

export function Dashboard({ data, assetUrl }) {
  const active = data.products.filter(product => product.status !== 'archived');
  const count = label => active.filter(product => stockStatus(product) === label).length;
  const groups = ['In Stock', 'Low Stock', 'Out of Stock', 'Unconfigured'];
  const values = new Map();
  for (const product of active) {
    const quantity = product.inventory?.quantity;
    if (quantity == null || product.cost_price == null || !product.currency) continue;
    values.set(product.currency, (values.get(product.currency) ?? 0) + Number(quantity) * Number(product.cost_price));
  }
  const recent = [...data.products].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5);
  const alerts = active.filter(product => stockStatus(product) === 'Low Stock');
  const shown = active.filter(product => product.visible && product.status === 'active').length;

  return <>
    <div className="a-actions a-quick"><a className="a-primary" href="/admin/products/new">Add product</a><a className="a-button" href="/admin/inventory">Adjust stock</a><a className="a-button" href="/admin/pricing">Update prices</a></div>
    <div className="a-metrics">
      {[['Total products', data.products.length], ...groups.slice(0, 3).map(label => [label, count(label)])].map(([label, value]) => <article className="a-card" key={label}><p>{label}</p><strong>{value}</strong></article>)}
      <article className="a-card"><p>Inventory value at cost</p>
        {values.size ? [...values].sort().map(([currency, value]) => <strong key={currency}>{money(value, currency)}</strong>) : <strong>—</strong>}
        <small>Excludes archived and unconfigured values.</small>
      </article>
    </div>
    <div className="a-grid">
      <section className="a-card"><CardTitle title="Stock overview" />
        {groups.map(label => <div className="a-bar-row" key={label}><span>{label}</span><meter min="0" max={active.length || 1} value={count(label)} aria-label={label} /><strong>{count(label)}</strong></div>)}
      </section>
      <section className="a-card"><CardTitle title="Product availability" />
        {[['Public catalogue', shown], ['Hidden or archived', data.products.length - shown]].map(([label, value]) => <div key={label} className="a-bar-row"><span>{label}</span><meter min="0" max={data.products.length || 1} value={value} aria-label={label} /><strong>{value}</strong></div>)}
      </section>
      <section className="a-card"><CardTitle title="Recently updated products" />
        {recent.length ? <ul className="a-records">{recent.map(product => <li key={product.id}><a href={'/admin/products/edit/' + product.id}><ProductCell item={product} assetUrl={assetUrl} /></a><small>{timestamp(product.updated_at)}</small></li>)}</ul> : <Empty />}
      </section>
      <section className="a-card"><CardTitle title="Low stock alerts"><a href="/admin/inventory?status=Low%20Stock">View inventory</a></CardTitle>
        {alerts.length ? <ul className="a-records">{alerts.slice(0, 5).map(product => <li key={product.id}><span>{product.name}</span><strong>{product.inventory.quantity} {product.unit}</strong></li>)}</ul> : <Empty>No low stock alerts.</Empty>}
      </section>
    </div>
    <section className="a-card"><CardTitle title="Recent admin activities"><a href="/admin/history">View history</a></CardTitle>
      {data.activity.length ? <ul className="a-records">{data.activity.slice(0, 6).map(item => <li key={item.id}><span>{item.action} · {item.label}<small>{item.actor_email || item.actor_id || 'System'}</small></span><small>{timestamp(item.created_at)}</small></li>)}</ul> : <Empty>No admin activity recorded.</Empty>}
    </section>
  </>;
}

export function Categories({ data, mutate, busy, confirm }) {
  const [editing, setEditing] = useState(null);
  async function save(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const values = {name: fields.get('name').trim(), slug: fields.get('slug').trim()};
    const result = await mutate(async () => {
      const table = supabase.from('categories');
      const query = editing ? table.update(values).eq('id', editing.id).eq('updated_at', editing.updated_at) : table.insert(values);
      await checked(query.select('id').single());
    }, 'Category saved.');
    if (result.ok) {
      event.target.reset();
      setEditing(null);
    }
  }
  return <>
    <section className="a-card"><CardTitle title={editing ? 'Edit category' : 'Add category'} />
      <form key={editing?.id || 'new'} className="a-form a-form-inline" onSubmit={save}>
        <label>Name <input name="name" required maxLength="120" defaultValue={editing?.name} /></label>
        <label>Slug <input name="slug" required maxLength="120" pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={editing?.slug} /></label>
        <button className="a-primary" disabled={busy}>Save category</button>
        {editing && <button type="button" onClick={() => setEditing(null)}>Cancel</button>}
      </form>
    </section>
    <section className="a-card"><CardTitle title="Categories" />
      <Table label="Categories" columns={['Name','Slug','Products','Actions']}>{data.categories.map(category => {
        const count = data.products.filter(product => product.category_id === category.id).length;
        return <tr key={category.id}><td>{category.name}</td><td>{category.slug}</td><td>{count}</td><td><div className="a-actions">
          <button onClick={() => setEditing(category)}>Edit</button>
          <button disabled={busy || count > 0} title={count ? 'Move products to another category first' : undefined} onClick={() => confirm({
            title:'Delete category', message:'Delete ' + category.name + '?', danger:true, label:'Delete',
            action:() => mutate(() => checked(supabase.from('categories').delete().eq('id',category.id).eq('updated_at',category.updated_at).select('id').single()), 'Category deleted.'),
          })}>Delete</button>
        </div></td></tr>;
      })}</Table>
      {!data.categories.length && <Empty />}
    </section>
  </>;
}

const history = {
  activity_logs: ['Admin activity', ['Action','Record','Admin','Date'], item => [item.action, item.label, item.actor_email || item.actor_id, timestamp(item.created_at)]],
  stock_movements: ['Stock movements', ['Product','Previous','New','Difference','Unit','Reason','Admin','Date'], item => [item.product_name,item.previous_quantity,item.new_quantity,item.difference,item.unit,item.reason,item.actor_email || item.actor_id,timestamp(item.created_at)]],
  price_history: ['Price history', ['Product','Previous','New','Previous cost','New cost','Previous unit','Unit','Admin','Date'], item => [item.product_name,money(item.previous_price,item.previous_currency),money(item.new_price,item.currency),money(item.previous_cost,item.previous_currency),money(item.new_cost,item.currency),item.previous_unit,item.unit,item.actor_email || item.actor_id,timestamp(item.created_at)]],
};

export function Activity() {
  const initialTab = new URLSearchParams(window.location.search).get('tab');
  const [selection, setSelection] = useState({ table: Object.hasOwn(history, initialTab) ? initialTab : 'activity_logs', page: 0 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const size = 20;
  useEffect(() => {
    const controller = new AbortController();
    supabase.from(selection.table).select('*', { count:'exact' }).order('id', { ascending:false })
      .range(selection.page * size, (selection.page + 1) * size - 1).abortSignal(controller.signal).then(response => {
        if (controller.signal.aborted) return;
        if (response.error) setError(response.error.message);
        else setResult({ ...response, selection });
      });
    return () => controller.abort();
  }, [selection]);
  const [title, columns, cells] = history[selection.table];
  return <section className="a-card">
    <div className="a-actions">{Object.entries(history).map(([table,[label]]) => <button key={table} aria-pressed={table === selection.table} onClick={() => { setError(''); setSelection({ table, page:0 }); }}>{label}</button>)}</div>
    <CardTitle title={title} />
    {error ? <p role="alert" className="a-error">{error}</p> : result?.selection !== selection ? <p role="status">Loading history…</p> : <>
      {result.data.length ? <Table label={title} columns={columns}>{result.data.map(item => <tr key={item.id}>{cells(item).map((value,index) => <td key={index}>{value ?? '—'}</td>)}</tr>)}</Table> : <Empty />}
      <Pager page={selection.page} size={size} total={result.count} onPage={page => setSelection({ ...selection, page })} />
    </>}
  </section>;
}

export function Settings({ data, mutate, busy, session }) {
  async function save(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const phone = fields.get('phone').trim();
    const email = fields.get('email').trim();
    await mutate(() => checked(supabase.from('site_settings').upsert({ id:1, quote_phone:phone || null, contact_email:email || null })), 'Website settings saved.');
  }
  async function changePassword(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const result = await mutate(async () => {
      if (fields.get('password') !== fields.get('confirm')) throw Error('The passwords do not match.');
      await checked(supabase.auth.updateUser({ password:fields.get('password') }));
    }, 'Password updated.', { refreshData:false });
    if (result.ok) form.reset();
  }
  return <div className="a-grid">
    <section className="a-card"><CardTitle title="Website contact details" />
      <form className="a-form" onSubmit={save}>
        <label>Quote and WhatsApp phone <input type="tel" name="phone" defaultValue={data.settings?.quote_phone ?? ''} placeholder="+923341241304" pattern="[+][1-9][0-9]{7,14}" /></label>
        <label>Public contact email <input type="email" name="email" maxLength={254} defaultValue={data.settings?.contact_email ?? ''} /></label>
        <button className="a-primary" disabled={busy}>Save settings</button>
      </form>
    </section>
    <section className="a-card"><CardTitle title="Administrator account" />
      <p>{session.user.email}</p>
      <form className="a-form" onSubmit={changePassword}>
        <label>New password <input type="password" name="password" minLength={12} autoComplete="new-password" required /></label>
        <label>Confirm password <input type="password" name="confirm" minLength={12} autoComplete="new-password" required /></label>
        <button className="a-primary" disabled={busy}>Change password</button>
      </form>
    </section>
  </div>;
}
