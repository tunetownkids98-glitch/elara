// Saves a record into Netlify Forms so it shows up in your Netlify dashboard
// (and email notifications, if you switch them on). Requires the hidden forms in index.html.
const { siteUrl } = require('./config');

async function saveToForm(formName, data) {
  if (!siteUrl) return false;
  const body = new URLSearchParams({ 'form-name': formName, ...data }).toString();
  try {
    const res = await fetch(siteUrl + '/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });
    return res.ok;
  } catch (e) {
    console.error('Form save failed', formName, e);
    return false;
  }
}

module.exports = { saveToForm };
