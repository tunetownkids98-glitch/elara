// Shared settings. Everything secret comes from Netlify environment variables.
const mode = (process.env.PAYMENT_MODE || 'test').toLowerCase() === 'live' ? 'live' : 'test';
const live = mode === 'live';

module.exports = {
  mode,
  deposit: parseInt(process.env.DEPOSIT_NPR || '500', 10), // NPR, set DEPOSIT_NPR in Netlify
  siteUrl: (process.env.SITE_URL || process.env.URL || '').replace(/\/$/, ''),
  khalti: {
    base: live ? 'https://khalti.com/api/v2' : 'https://dev.khalti.com/api/v2',
    secret: process.env.KHALTI_SECRET_KEY || ''
  },
  esewa: {
    formUrl: live
      ? 'https://epay.esewa.com.np/api/epay/main/v2/form'
      : 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
    statusUrl: live
      ? 'https://epay.esewa.com.np/api/epay/transaction/status/'
      : 'https://rc.esewa.com.np/api/epay/transaction/status/',
    // eSewa's public test credentials are used automatically in test mode.
    secret: process.env.ESEWA_SECRET_KEY || (live ? '' : '8gBm/:&EnhH.1/q'),
    productCode: process.env.ESEWA_PRODUCT_CODE || (live ? '' : 'EPAYTEST')
  }
};
