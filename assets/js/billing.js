/**
 * GUL FOODS - ENTERPRISE BILLING & TAX INVOICE PRINT ENGINE v2.0
 * Official A4 Corporate Invoice & 80mm Thermal POS Packing Slip Generator
 * Fixed: thermal slip number formatting, modal close button styles
 */

import { dbService } from './firebase-service.js';
import { GUL_STORE_INFO } from '../../data/products.js';

export class BillingEngine {
  static showInvoiceModal(orderId) {
    const order = dbService.getOrderById(orderId);
    if (!order) {
      // Use toast if available, else alert
      if (typeof window.showAdminToast === 'function') {
        window.showAdminToast(`Order ${orderId} not found in the system.`, 'error');
      } else {
        console.error(`Order ${orderId} not found.`);
      }
      return;
    }

    let modal = document.getElementById('gul-invoice-preview-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'gul-invoice-preview-modal';
      modal.className = 'modal-backdrop invoice-modal-backdrop';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-dialog invoice-modal-dialog" style="max-width:860px;background:#fff;color:#1e293b;padding:0;overflow:hidden;border-radius:16px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);">
        <div class="invoice-toolbar no-print" style="background:#0f172a;color:#fff;padding:14px 24px;display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #c8102e;flex-wrap:wrap;gap:12px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <i class="fa-solid fa-receipt" style="color:#f59e0b;font-size:1.25rem;"></i>
            <span style="font-weight:800;font-size:1.05rem;">Official Tax Invoice: <strong style="color:#ff4d6d;font-family:monospace;">${order.id}</strong></span>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <button id="btn-trigger-a4-print" style="padding:9px 18px;font-size:0.88rem;font-weight:700;border-radius:8px;background:linear-gradient(135deg,#c8102e,#9e0c24);color:#fff;border:none;cursor:pointer;display:inline-flex;align-items:center;gap:8px;">
              <i class="fa-solid fa-print"></i> Print A4 Invoice / PDF
            </button>
            <button id="btn-trigger-pos-print" style="padding:9px 16px;font-size:0.85rem;font-weight:600;border-radius:8px;background:#334155;color:#fff;border:1px solid #475569;cursor:pointer;display:inline-flex;align-items:center;gap:8px;">
              <i class="fa-solid fa-note-sticky"></i> Thermal POS Slip (80mm)
            </button>
            <button id="btn-close-invoice-modal" class="modal-close-btn" style="background:#1e293b;border:1px solid #334155;color:#94a3b8;">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div style="max-height:82vh;overflow-y:auto;padding:36px 40px;background:#fff;" id="invoice-render-wrapper">
          ${BillingEngine.getInvoiceHtmlTemplate(order)}
        </div>
      </div>
    `;

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';

    modal.querySelector('#btn-close-invoice-modal').addEventListener('click', () => {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) { modal.classList.remove('active'); document.body.style.overflow = ''; }
    });
    modal.querySelector('#btn-trigger-a4-print').addEventListener('click', () => BillingEngine.executeDirectPrint(order, 'a4'));
    modal.querySelector('#btn-trigger-pos-print').addEventListener('click', () => BillingEngine.executeDirectPrint(order, 'thermal'));
  }

  static getInvoiceHtmlTemplate(order) {
    const formattedDate = new Date(order.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const formattedTime = new Date(order.date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    return `
      <div class="official-invoice-document" id="active-printable-sheet" style="font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#0f172a;line-height:1.5;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c8102e;padding-bottom:24px;margin-bottom:24px;">
          <div style="display:flex;gap:16px;align-items:center;">
            <div style="width:58px;height:58px;background:radial-gradient(circle at 30% 30%,#ff4766,#c8102e 70%,#9e0c24 100%);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-family:Georgia,serif;font-size:2rem;font-weight:900;font-style:italic;box-shadow:0 4px 10px rgba(200,16,46,0.3);border:2px solid #fff;">Gul</div>
            <div>
              <h1 style="font-size:1.6rem;font-weight:800;color:#c8102e;margin:0;line-height:1.1;">GUL FOODS (PVT) LIMITED</h1>
              <div style="font-size:0.85rem;font-weight:700;color:#d97706;text-transform:uppercase;letter-spacing:1px;margin-top:2px;">Taste of Purity • Since 1990</div>
              <div style="font-size:0.78rem;color:#64748b;margin-top:4px;">Plot 42-B, Sector 15, Korangi Industrial Area, Karachi, Pakistan<br>WhatsApp: +92 329 9308737 | Prop: M. Nouman Khan | gulfoods5@gmail.com</div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="display:inline-block;background:#c8102e;color:#fff;font-weight:800;font-size:0.82rem;padding:4px 14px;border-radius:4px;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">TAX INVOICE / BILL</div>
            <div style="font-family:monospace;font-size:1.25rem;font-weight:800;color:#0f172a;">${order.id}</div>
            <div style="font-size:0.82rem;color:#64748b;margin-top:4px;">Date: <strong>${formattedDate}</strong> at ${formattedTime}</div>
            <div style="font-size:0.82rem;color:#64748b;">Status: <span style="display:inline-block;background:#ecfdf5;color:#059669;font-weight:700;padding:1px 8px;border-radius:4px;font-size:0.75rem;">${order.status}</span></div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:24px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:18px;margin-bottom:24px;">
          <div>
            <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;color:#64748b;letter-spacing:0.5px;margin-bottom:4px;">Billed & Delivered To:</div>
            <div style="font-size:1.05rem;font-weight:800;color:#0f172a;margin-bottom:2px;">${order.customerName}</div>
            <div style="font-size:0.85rem;color:#334155;margin-bottom:4px;">ðŸ“ž ${order.phone}</div>
            ${order.email && order.email !== 'N/A' ? `<div style="font-size:0.85rem;color:#334155;margin-bottom:4px;">âœ‰ ${order.email}</div>` : ''}
            <div style="font-size:0.85rem;color:#334155;line-height:1.4;margin-top:6px;">ðŸ“ <strong>${order.city}:</strong> ${order.address}</div>
          </div>
          <div style="border-left:1px solid #e2e8f0;padding-left:20px;">
            <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;color:#64748b;letter-spacing:0.5px;margin-bottom:4px;">Order & Payment Terms:</div>
            <div style="font-size:0.88rem;margin-bottom:6px;">Payment: <strong>${order.paymentMethod}</strong></div>
            <div style="font-size:0.88rem;margin-bottom:6px;">Status: <strong style="color:${order.paymentMethod === 'Cash on Delivery' ? '#d97706' : '#10b981'};">${order.paymentStatus || (order.paymentMethod === 'Cash on Delivery' ? 'Collect on Doorstep (COD)' : 'Paid / Verified')}</strong></div>
            <div style="font-size:0.88rem;margin-bottom:6px;">Courier: <strong>Gul Express / TCS Logistics</strong></div>
            ${order.notes ? `<div style="font-size:0.82rem;background:#fef3c7;color:#92400e;padding:6px 10px;border-radius:6px;margin-top:8px;">ðŸ“ Note: "${order.notes}"</div>` : ''}
          </div>
        </div>

        <table style="width:100%;border-collapse:collapse;margin-bottom:24px;font-size:0.88rem;">
          <thead>
            <tr style="background:#0f172a;color:#fff;text-align:left;">
              <th style="padding:10px 12px;border:1px solid #0f172a;width:40px;text-align:center;">#</th>
              <th style="padding:10px 12px;border:1px solid #0f172a;">Item Description</th>
              <th style="padding:10px 12px;border:1px solid #0f172a;text-align:center;">Pack Size</th>
              <th style="padding:10px 12px;border:1px solid #0f172a;text-align:right;">Unit Price</th>
              <th style="padding:10px 12px;border:1px solid #0f172a;text-align:center;">Qty</th>
              <th style="padding:10px 12px;border:1px solid #0f172a;text-align:right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${order.items.map((item, idx) => `
              <tr style="border-bottom:1px solid #e2e8f0;background:${idx % 2 === 0 ? '#fff' : '#fcfcfc'};">
                <td style="padding:10px 12px;text-align:center;color:#64748b;font-family:monospace;">${idx + 1}</td>
                <td style="padding:10px 12px;"><div style="font-weight:700;color:#0f172a;">${item.name}</div></td>
                <td style="padding:10px 12px;text-align:center;"><span style="background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:0.8rem;font-weight:600;">${item.unit}</span></td>
                <td style="padding:10px 12px;text-align:right;font-family:monospace;">Rs. ${item.price.toLocaleString()}</td>
                <td style="padding:10px 12px;text-align:center;font-weight:700;">${item.quantity}</td>
                <td style="padding:10px 12px;text-align:right;font-weight:800;font-family:monospace;">Rs. ${(item.price * item.quantity).toLocaleString()}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:28px;flex-wrap:wrap;gap:20px;">
          <div style="max-width:360px;">
            <div style="border:1px dashed #cbd5e1;border-radius:8px;padding:12px;font-size:0.78rem;color:#64748b;background:#faf8f5;">
              <strong style="color:#0f172a;display:block;margin-bottom:4px;">âœ… 100% Halal & Pure Quality Guarantee</strong>
              Manufactured under ISO 9001:2015 hygiene standards. If any seal is broken upon arrival, please return to courier rider immediately.
            </div>
            <div style="margin-top:14px;font-size:0.75rem;color:#94a3b8;font-family:monospace;">BARCODE: ||| || |||| ||||||| |||||| ${order.id}</div>
          </div>
          <div style="width:320px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;">
            <div style="display:flex;justify-content:space-between;font-size:0.88rem;margin-bottom:6px;color:#475569;">
              <span>Subtotal:</span>
              <strong style="font-family:monospace;">Rs. ${order.subtotal.toLocaleString()}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.88rem;margin-bottom:6px;color:#475569;">
              <span>Delivery Fee:</span>
              <strong style="font-family:monospace;">${order.shippingFee === 0 ? '<span style="color:#10b981;">FREE</span>' : `Rs. ${order.shippingFee.toLocaleString()}`}</strong>
            </div>
            ${order.discount ? `<div style="display:flex;justify-content:space-between;font-size:0.88rem;margin-bottom:6px;color:#10b981;"><span>Discount (${order.couponCode || 'Promo'}):</span><strong style="font-family:monospace;">-Rs. ${order.discount.toLocaleString()}</strong></div>` : ''}
            <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:8px;color:#94a3b8;"><span>GST / Sales Tax:</span><span>Inclusive (0%)</span></div>
            <div style="display:flex;justify-content:space-between;align-items:baseline;border-top:2px solid #c8102e;padding-top:10px;margin-top:6px;">
              <span style="font-size:1.05rem;font-weight:800;color:#0f172a;">Total Payable:</span>
              <span style="font-size:1.45rem;font-weight:900;color:#c8102e;font-family:monospace;">Rs. ${order.total.toLocaleString()}</span>
            </div>
          </div>
        </div>

        <div style="border-top:1px solid #e2e8f0;padding-top:18px;display:flex;justify-content:space-between;align-items:flex-end;font-size:0.8rem;color:#64748b;flex-wrap:wrap;gap:12px;">
          <div>
            <div>Thank you for choosing <strong>Gul Foods</strong> â€” Taste of Purity Since 1990.</div>
            <div style="margin-top:2px;">For inquiries: <strong style="color:#0f172a;">support@gulfoods.com.pk</strong></div>
          </div>
          <div style="text-align:center;width:200px;">
            <div style="height:38px;border-bottom:1px solid #94a3b8;display:flex;align-items:flex-end;justify-content:center;">
              <span style="font-family:'Brush Script MT',cursive,serif;font-size:1.3rem;color:#1e293b;">Gul Dispatch Dept</span>
            </div>
            <div style="font-size:0.72rem;color:#94a3b8;margin-top:4px;text-transform:uppercase;">Authorized Signatory</div>
          </div>
        </div>
      </div>
    `;
  }

  /** Fixed: all numbers now use .toLocaleString() */
  static getThermalSlipHtmlTemplate(order) {
    return `
      <div style="width:280px;margin:0 auto;font-family:'Courier New',Courier,monospace;font-size:12px;color:#000;line-height:1.3;padding:10px;">
        <div style="text-align:center;border-bottom:1px dashed #000;padding-bottom:8px;margin-bottom:8px;">
          <h2 style="margin:0;font-size:18px;">GUL FOODS</h2>
          <div style="font-size:10px;">Taste of Purity Since 1990</div>
          <div style="font-size:10px;">WhatsApp: +92 329 9308737</div>
          <div style="margin-top:4px;font-weight:bold;">RIDER PACKING SLIP</div>
        </div>
        <div style="margin-bottom:8px;font-size:11px;">
          <div><strong>ORDER #:</strong> ${order.id}</div>
          <div><strong>DATE:</strong> ${new Date(order.date).toLocaleDateString('en-GB')}</div>
          <div><strong>CUSTOMER:</strong> ${order.customerName}</div>
          <div><strong>PHONE:</strong> ${order.phone}</div>
          <div><strong>CITY:</strong> ${order.city}</div>
          <div><strong>ADDRESS:</strong> ${order.address}</div>
          <div><strong>PAY METHOD:</strong> ${order.paymentMethod}</div>
        </div>
        <div style="border-top:1px dashed #000;border-bottom:1px dashed #000;padding:6px 0;margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;font-weight:bold;margin-bottom:4px;">
            <span>ITEM</span><span>QTY Ã— AMT</span>
          </div>
          ${order.items.map(item => `
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:11px;">
              <span style="max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${item.name.substring(0, 22)}</span>
              <span>${item.quantity} Ã— Rs.${item.price.toLocaleString()}</span>
            </div>
          `).join('')}
        </div>
        <div style="margin-bottom:10px;font-size:12px;">
          <div style="display:flex;justify-content:space-between;"><span>Subtotal:</span><span>Rs. ${order.subtotal.toLocaleString()}</span></div>
          <div style="display:flex;justify-content:space-between;"><span>Shipping:</span><span>${order.shippingFee === 0 ? 'FREE' : 'Rs. ' + order.shippingFee.toLocaleString()}</span></div>
          ${order.discount ? `<div style="display:flex;justify-content:space-between;"><span>Discount:</span><span>-Rs. ${order.discount.toLocaleString()}</span></div>` : ''}
          <div style="display:flex;justify-content:space-between;font-weight:bold;font-size:15px;border-top:1px solid #000;padding-top:4px;margin-top:4px;">
            <span>COLLECT:</span><span>Rs. ${order.total.toLocaleString()}</span>
          </div>
        </div>
        ${order.notes ? `<div style="border:1px solid #000;padding:4px;font-size:10px;margin-bottom:8px;">NOTE: ${order.notes}</div>` : ''}
        <div style="text-align:center;font-size:10px;border-top:1px dashed #000;padding-top:6px;">
          Thank you for buying Gul Foods!<br>100% Halal â€¢ Since 1990
        </div>
      </div>
    `;
  }

  static executeDirectPrint(order, format = 'a4') {
    const htmlContent = format === 'thermal'
      ? BillingEngine.getThermalSlipHtmlTemplate(order)
      : BillingEngine.getInvoiceHtmlTemplate(order);

    const existingFrame = document.getElementById('gul-hidden-print-frame');
    if (existingFrame) existingFrame.remove();

    const printFrame = document.createElement('iframe');
    printFrame.id = 'gul-hidden-print-frame';
    Object.assign(printFrame.style, { position: 'fixed', right: '0', bottom: '0', width: '10px', height: '10px', opacity: '0.01', border: '0', pointerEvents: 'none', zIndex: '-999' });
    document.body.appendChild(printFrame);

    const doc = printFrame.contentWindow.document;
    doc.open();
    doc.write(`<!DOCTYPE html><html><head>
      <title>Gul Foods - Invoice ${order.id}</title>
      <meta charset="utf-8">
      <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css">
      <style>
        @page { size: ${format === 'thermal' ? '80mm auto' : 'A4 portrait'}; margin: ${format === 'thermal' ? '3mm' : '8mm 12mm'}; }
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; background: #fff !important; color: #0f172a !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; padding: ${format === 'thermal' ? '2mm' : '6mm'}; }
      </style>
    </head><body>${htmlContent}</body></html>`);
    doc.close();

    setTimeout(() => {
      try { printFrame.contentWindow.focus(); printFrame.contentWindow.print(); }
      catch (err) { console.warn('Iframe print fallback:', err); window.print(); }
    }, 350);
  }
}

window.printInvoice = function(orderId) {
  BillingEngine.showInvoiceModal(orderId);
};



