const crypto = require('crypto');
const cfg = require('../lib/config');
const { saveToForm } = require('../lib/forms');

const json = (status, body) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
});

const SERVICES = ['Custom Press-Ons', 'Gel-X Extensions', 'Gel Extensions'];
const SLOTS = ['Morning (9am–12pm)', 'Afternoon (12–4pm)', 'Evening (4–7pm)'];
const clean = (v, max = 300) => String(v || '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

exports.handler = async (event) => {
  // GET: tell the page the deposit amount, so the number is only ever set in one place.
  if (event.httpMethod === 'GET') {
    return json(200, { deposit: cfg.deposit, mode: cfg.mode });
  }
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });

  let b;
  try { b = JSON.parse(event.body || '{}'); } catch { return json(400, { error: 'Invalid request.' }); }

  if (b.company) return json(200, { ok: true }); // honeypot: bots fill this in

  const name = clean(b.name, 80);
  const phone = clean(b.phone, 15).replace(/\s|-/g, '');
  const service = clean(b.service);
  const date = clean(b.date, 10);
  const slot = clean(b.slot);
  const address = clean(b.address, 300);
  const notes = clean(b.notes, 600);
  const method = b.method;

  if (!name) return json(400, { error: 'Enter your name.' });
  if (!/^9[78]\d{8}$/.test(phone)) return json(400, { error: 'Enter a 10-digit Nepal mobile number starting with 97 or 98.' });
  if (!SERVICES.includes(service)) return json(400, { error: 'Choose a service.' });
  if (!SLOTS.includes(slot)) return json(400, { error: 'Choose a time of day.' });
  if (!address) return json(400, { error: 'Enter your address in Lalitpur.' });
  if (!['khalti', 'esewa'].includes(method)) return json(400, { error: 'Choose Khalti or eSewa.' });

  const d = new Date(date + 'T00:00:00');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (isNaN(d) || d <= today) return json(400, { error: 'Choose a date from tomorrow onwards.' });

  if (!cfg.siteUrl) return json(500, { error: 'Payments are not set up yet.' });
  if (!Number.isInteger(cfg.deposit) || cfg.deposit < 10) return json(500, { error: 'Payments are not set up yet.' });

  const orderId = 'ELR-' + date.replace(/-/g, '') + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();

  try {
    let payload;

    if (method === 'khalti') {
      if (!cfg.khalti.secret) return json(500, { error: 'Khalti is not set up yet.' });
      const res = await fetch(cfg.khalti.base + '/epayment/initiate/', {
        method: 'POST',
        headers: { Authorization: 'Key ' + cfg.khalti.secret, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          return_url: cfg.siteUrl + '/payment-result.html',
          website_url: cfg.siteUrl,
          amount: cfg.deposit * 100, // Khalti counts in paisa
          purchase_order_id: orderId,
          purchase_order_name: 'Booking deposit – ' + service,
          customer_info: { name, phone }
        })
      });
      const data = await res.json();
      if (!res.ok || !data.payment_url) {
        console.error('Khalti initiate failed', data);
        return json(502, { error: 'Khalti could not start the payment. Try again, or use eSewa.' });
      }
      payload = { method, orderId, redirect: data.payment_url };
    } else {
      if (!cfg.esewa.secret || !cfg.esewa.productCode) return json(500, { error: 'eSewa is not set up yet.' });
      const total = String(cfg.deposit);
      const message = `total_amount=${total},transaction_uuid=${orderId},product_code=${cfg.esewa.productCode}`;
      const signature = crypto.createHmac('sha256', cfg.esewa.secret).update(message).digest('base64');
      payload = {
        method, orderId,
        formUrl: cfg.esewa.formUrl,
        fields: {
          amount: total,
          tax_amount: '0',
          total_amount: total,
          transaction_uuid: orderId,
          product_code: cfg.esewa.productCode,
          product_service_charge: '0',
          product_delivery_charge: '0',
          success_url: cfg.siteUrl + '/payment-result.html',
          failure_url: cfg.siteUrl + '/payment-result.html#failed',
          signed_field_names: 'total_amount,transaction_uuid,product_code',
          signature
        }
      };
    }

    // Record the request so you can see it even if the customer never finishes paying.
    await saveToForm('booking-request', {
      order_id: orderId, status: 'Awaiting payment', name, phone, service, date, time_of_day: slot,
      address, notes, payment_method: method, deposit_npr: String(cfg.deposit)
    });

    return json(200, payload);
  } catch (e) {
    console.error(e);
    return json(500, { error: 'Something went wrong starting the payment. Try again in a moment.' });
  }
};
