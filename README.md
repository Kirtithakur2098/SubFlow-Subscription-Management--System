# SubFlow Studio — Subscription Management System

## Run with VS Code Live Server (local demo)
1. Extract the entire ZIP and open the Subscription-Management-System folder in VS Code.
2. Install the **Live Server** extension by Ritwick Dey if needed.
3. Right-click public/index.html and choose **Open with Live Server**.
4. Sign in as admin: admin@subflow.local / Admin123!
5. Use Create account to register a new customer with a new email and an 8-character or longer password.

Live Server mode uses browser localStorage, not the Node backend. Data is saved in that browser and origin only. It is a classroom demo, not secure authentication or real payment processing. Do not use real passwords or payment data. Changes in Live Server and Node mode are separate. Automatic background billing requires the Node server; in Live Server mode use Billing > Process due billing to process due events. To reset the browser demo, clear the site's local storage (this deletes its demo changes).

## Node mode (optional)
Run `node server.js` in the project folder and open http://localhost:3000. Keep the terminal running. Node mode uses data/database.json. Stop with Ctrl+C. Node.js 18+ required. The original Node server is retained.

## Dashboard
New purple editorial workspace with a subscription mix donut, plan performance bars, KPI cards, recent subscriptions and activity log. No sidebar or budget graph. Admin and customer views show their respective data.

## Features
Plans, customer profiles, subscriptions, simulated renewals and payment retries, coupons, invoices and print/PDF, analytics. All payments are simulated.
