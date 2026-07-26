"use client";

import { useState } from "react";
import type { ManagerStoreData, PortalStoreData, Product, PurchaseRequest } from "@/lib/store/domain";

export function StoreCatalog({ data, busy, onRequest, onCancel }: { data: PortalStoreData | null; busy: string | null; onRequest: (productId: string, quantity: number) => void; onCancel: (id: string) => void }) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  if (!data) return <div className="portal-loading">Loading store…</div>;
  return <div className="store-grid-wrap">
    <section className="portal-panel">
      <PanelHeadLite title="Products" count={data.products.length} />
      <div className="store-grid">
        {data.products.map((product) => {
          const quantity = quantities[product.id] ?? 1;
          return <article className="card store-product" key={product.id}>
            <div className="store-product-head"><strong>{product.name}</strong><span>{formatIdr(product.priceIdr)}</span></div>
            <p>{product.description}</p>
            <div className="store-product-row">
              <div className="store-qty-stepper">
                <button type="button" onClick={() => setQuantities({ ...quantities, [product.id]: Math.max(1, quantity - 1) })} aria-label="Decrease quantity">−</button>
                <span>{quantity}</span>
                <button type="button" onClick={() => setQuantities({ ...quantities, [product.id]: Math.min(20, quantity + 1) })} aria-label="Increase quantity">+</button>
                <small className="store-stock-max">/ {product.stock}</small>
              </div>
              <button className="primary-button" disabled={busy === product.id || product.stock < 1} onClick={() => onRequest(product.id, quantity)}>{busy === product.id ? "Requesting…" : "Request purchase"}</button>
            </div>
          </article>;
        })}
      </div>
    </section>
    <section className="portal-panel">
      <PanelHeadLite title="My requests" count={data.myPurchaseRequests.length} />
      {data.myPurchaseRequests.length ? data.myPurchaseRequests.map((request) => {
        const product = data.products.find((item) => item.id === request.productId);
        return <div className={`queue-row purchase-row-${request.status}`} key={request.id}>
          <span>{(product?.name ?? request.productId).slice(0, 2).toUpperCase()}</span>
          <div><strong>{product?.name ?? request.productId}</strong><small>Qty {request.quantity} · {formatIdr((product?.priceIdr ?? 0) * request.quantity)}</small><time>{relative(request.requestedAt)}</time></div>
          {request.status === "pending" ? <button type="button" className="cancel-request-button" disabled={busy === request.id} onClick={() => onCancel(request.id)}>Cancel</button> : <span className="purchase-row-label">{request.status}</span>}
        </div>;
      }) : <div className="today-empty">No purchase requests yet.</div>}
    </section>
  </div>;
}

export function StoreInventoryPanel({ data, busy, onAdjustStock, onReview }: { data: ManagerStoreData | null; busy: string | null; onAdjustStock: (productId: string, delta: number) => void; onReview: (id: string, decision: "accepted" | "rejected") => void }) {
  if (!data) return <div className="portal-loading">Loading inventory…</div>;
  return <div className="store-grid-wrap">
    <section className="portal-panel">
      <PanelHeadLite title="Products & stock" count={data.products.length} />
      <div className="store-grid">
        {data.products.map((product) => <article className="card store-product" key={product.id}>
          <div className="store-product-head"><strong>{product.name}</strong><span>{formatIdr(product.priceIdr)}</span></div>
          <p>{product.description}</p>
          <div className="store-stock-control">
            <button type="button" disabled={busy === product.id} onClick={() => onAdjustStock(product.id, -1)} aria-label="Decrease stock">−</button>
            <strong>{product.stock} in stock</strong>
            <button type="button" disabled={busy === product.id} onClick={() => onAdjustStock(product.id, 1)} aria-label="Increase stock">+</button>
          </div>
        </article>)}
      </div>
    </section>
    <section className="portal-panel review-list">
      <PanelHeadLite title="Purchase requests" count={data.purchaseRequests.filter((request) => request.status === "pending").length} />
      {data.purchaseRequests.length ? data.purchaseRequests.map((request) => <PurchaseRequestRow key={request.id} request={request} product={data.products.find((item) => item.id === request.productId)} busy={busy} onReview={onReview} />) : <div className="today-empty">No purchase requests yet.</div>}
    </section>
  </div>;
}

function PurchaseRequestRow({ request, product, busy, onReview }: { request: PurchaseRequest; product: Product | undefined; busy: string | null; onReview: (id: string, decision: "accepted" | "rejected") => void }) {
  return <div className={`review-row purchase-row-${request.status}`}>
    <div className={`role-avatar ${request.requesterRole}`}>{request.requesterRole.slice(0, 2).toUpperCase()}</div>
    <div><span className="role-pill">{request.requesterRole}</span><h3>{request.requesterName}</h3><p>{product?.name ?? request.productId} · Qty {request.quantity} · {formatIdr((product?.priceIdr ?? 0) * request.quantity)}</p></div>
    <time>{relative(request.requestedAt)}</time>
    {request.status === "pending" ? <div className="review-actions"><button className="reject" disabled={busy === request.id} onClick={() => onReview(request.id, "rejected")}>Reject</button><button className="approve" disabled={busy === request.id} onClick={() => onReview(request.id, "accepted")}>Accept</button></div> : <span className="purchase-row-label">{request.status}</span>}
  </div>;
}

export function PurchaseSuggestions({ title, products, onOpenStore }: { title: string; products: Product[]; onOpenStore: () => void }) {
  if (!products.length) return null;
  return <article className="card store-suggestions">
    <div className="card-label"><span>{title}</span><button type="button" className="store-suggestions-cta" onClick={onOpenStore}>Go to store →</button></div>
    <div className="suggestion-tiles">{products.slice(0, 4).map((product) => <button type="button" className="suggestion-tile" key={product.id} onClick={onOpenStore}><strong>{product.name}</strong><span>{formatIdr(product.priceIdr)}</span></button>)}</div>
  </article>;
}

export function WorkoutGearTip({ products, onOpenStore }: { products: Product[]; onOpenStore: () => void }) {
  if (!products.length) return null;
  return <div className="workout-gear-tip">
    <span className="workout-gear-tip-label"><i>⚡</i>Gear for this workout</span>
    <div className="workout-gear-tip-items">{products.slice(0, 3).map((product) => <span key={product.id}>{product.name}</span>)}</div>
    <button type="button" onClick={onOpenStore}>Shop →</button>
  </div>;
}

function PanelHeadLite({ title, count }: { title: string; count: number }) { return <div className="panel-head"><h2>{title}</h2><span>{count}</span></div>; }
function formatIdr(value: number) { return `Rp ${value.toLocaleString("id-ID")}`; }
function relative(value: string) { const days = Math.round((Date.now() - new Date(value).getTime()) / 86400000); if (days <= 0) return "Today"; if (days === 1) return "Yesterday"; if (days < 7) return `${days} days ago`; return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
