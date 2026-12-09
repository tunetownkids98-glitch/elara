const crypto = require('crypto');
const cfg = require('../lib/config');
const { saveToForm } = require('../lib/forms');

const json = (status, body) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
});

async function verifyKhalti(pidx) {
  const res = await fetch(cfg.khalti.base + '/epayment/lookup/', {
    method: 'POST',
    headers: { Authorization: 'Key ' + cfg.khalti.secret, 'Content-Type': 'application/json' },
    body: JSON.stringify({ pidx })
  });
  const data = await res.json();
  const paid = res.ok && data.status === 'Completed' && Number(data.total_amount) === cfg.deposit * 100;
  return { paid, status: data.status || 'Unknown', reference: data.transaction_id || pidx, amount: cfg.deposit };
}

async function verifyEsewa(encoded) {
  let d;
  try { d = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')); } catch { return { paid: false, status: 'Invalid' }; }

  // 1. Signature must match, otherwise the data was tampered with.
  const fields = String(d.signed_field_names || '').split(',');
  const message = fields.map((f) => `${f}=${d[f]}`).join(',');
  const expected = crypto.createHmac('sha256', cfg.esewa.secret).update(message).digest('base64');
  const a = Buffer.from(expected), b = Buffer.from(String(d.signature || ''));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { paid: false, status: 'Invalid signature' };

  // 2. Ask eSewa directly whether this transaction is complete.
  const qs = new URLSearchParams({
    product_code: cfg.esewa.productCode,
    total_amount: String(cfg.deposit),
    transaction_uuid: d.transaction_uuid
  });
  const res = await fetch(cfg.esewa.statusUrl + '?' + qs.toString());
  const s = await res.json();
  const paid = res.ok && s.status === 'COMPLETE' && d.product_code === cfg.esewa.productCode
    && parseFloat(d.total_amount) === cfg.deposit;
  return { paid, status: s.status || d.status, reference: d.transaction_code || s.ref_id, amount: cfg.deposit, orderId: d.transaction_uuid };
}

exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  try {
    let result;
    if (q.pidx) {
      if (!cfg.khalti.secret) return json(500, { error: 'Khalti is not set up.' });
      result = await verifyKhalti(q.pidx);
      result.orderId = String(q.purchase_order_id || '').slice(0, 40);
      result.method = 'khalti';
    } else if (q.data) {
      if (!cfg.esewa.secret) return json(500, { error: 'eSewa is not set up.' });
      result = await verifyEsewa(q.data);
      result.method = 'esewa';
    } else {
      return json(400, { error: 'Missing payment details.' });
    }

    // notify=1 is sent once per browser so a page refresh doesn't create duplicate records.
    if (result.paid && q.notify === '1') {
      await saveToForm('payment-confirmed', {
        order_id: result.orderId, payment_method: result.method,
        reference: String(result.reference || ''), amount_npr: String(result.amount)
      });
    }
    return json(200, result);
  } catch (e) {
    console.error(e);
    return json(500, { error: 'Could not check the payment.' });
  }
};
