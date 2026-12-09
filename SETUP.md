# Élara — going live with Khalti + eSewa

Deploy this whole folder to Netlify (drag-and-drop of just index.html will NOT work anymore —
the payment functions live in `netlify/functions`). Easiest: connect a GitHub repo, or use `netlify deploy`.

## 1. Environment variables (Netlify → Site settings → Environment variables)

| Name | Value |
|---|---|
| `DEPOSIT_NPR` | Booking deposit in rupees, e.g. `500` |
| `PAYMENT_MODE` | `test` while trying it, `live` when ready |
| `KHALTI_SECRET_KEY` | Khalti secret key (test key from test-admin.khalti.com, live key from your Khalti merchant dashboard) |
| `ESEWA_SECRET_KEY` | Live only. Given by eSewa when your merchant account is approved |
| `ESEWA_PRODUCT_CODE` | Live only. Your eSewa merchant/product code |
| `SITE_URL` | Optional. Your final URL, e.g. `https://elaranails.com` (Netlify sets one automatically) |

In `test` mode eSewa works with its public test credentials, so you only need the Khalti test key.
Test eSewa login: 9806800001 (password Nepal@123, MPIN 1122, OTP 123456). Check eSewa's developer docs in case these changed.

## 2. Where bookings show up
Netlify dashboard → Forms. Two forms are created automatically:
- `booking-request`: every booking request, including ones where the customer never paid (status "Awaiting payment")
- `payment-confirmed`: only verified payments. Match it to the booking by `order_id`

Turn on email notifications for both: Forms → Form notifications.

## 3. Test before going live
1. Set `PAYMENT_MODE=test`, deploy, make a booking, pay with the test wallets.
2. Confirm both Forms entries appear.
3. Switch `PAYMENT_MODE=live` and add the live keys.
