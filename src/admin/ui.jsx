import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { stockStatus, thumbnail } from './data.js';

export function Modal({ title, children, close, pending = false }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return <dialog className="a-modal" ref={ref} aria-labelledby="modal-title" onCancel={event => { event.preventDefault(); if (!pending) close(); }}>
    <h2 id="modal-title">{title}</h2>
    {children}
  </dialog>;
}

export function Confirm({ dialog, close }) {
  const [pending, setPending] = useState(false);
  if (!dialog) return null;
  async function confirm() {
    setPending(true);
    try { await dialog.action(); close(); }
    finally { setPending(false); }
  }
  return <Modal title={dialog.title} close={close} pending={pending}>
    <p>{dialog.message}</p>
    {dialog.preview}
    <div className="a-actions"><button disabled={pending} onClick={close}>Cancel</button><button className={dialog.danger ? 'a-danger' : 'a-primary'} disabled={pending} onClick={confirm}>{pending ? 'Saving…' : dialog.label || 'Confirm'}</button></div>
  </Modal>;
}

export function Empty({ children = 'No records found.' }) { return <p className="a-empty">{children}</p>; }

export function Table({ columns, children, label }) {
  return <div className="a-table-scroll" tabIndex={0} role="region" aria-label={label}><table>
    <thead><tr>{columns.map((column, index) => <th key={index} scope="col">{column}</th>)}</tr></thead><tbody>{children}</tbody>
  </table></div>;
}

export function ProductCell({ item, assetUrl }) {
  return <div className="a-product-cell"><img src={thumbnail(item, assetUrl)} alt="" width="42" height="42" /><span><strong>{item.name}</strong><small>{item.sku || 'No SKU'}</small></span></div>;
}

export function Status({ item }) {
  const label = stockStatus(item);
  return <span className={'a-badge a-' + label.toLowerCase().replaceAll(' ', '-')}>{label}</span>;
}

export function CardTitle({ title, children }) {
  return <div className="a-card-title"><h2>{title}</h2>{children}</div>;
}

export function Pager({ page, total, size, onPage }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return <div className="a-pager"><span>{total} records · Page {page + 1} of {pages}</span>
    <button aria-label="Previous page" disabled={!page} onClick={() => onPage(page - 1)}><ChevronLeft size={17} /></button>
    <button aria-label="Next page" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={17} /></button>
  </div>;
}

export function Skeleton() {
  return <div className="a-skeleton" role="status" aria-label="Loading dashboard"><span /><span /><span /><span /></div>;
}

export function ProductEmpty() { return <Empty><Package size={22} /> No matching products.</Empty>; }
