// scripts/seed-demo.js
// Usage:  node scripts/seed-demo.js
//         node scripts/seed-demo.js --reset    (drops demo users then re-creates)
const mongoose = require('mongoose');
const bcrypt   = require('bcrypt');   // or 'bcryptjs' — match package.json

require('dotenv').config();
require('../config/db_config');

const Admin    = require('../models/Admin.Model');
const Customer = require('../models/Customer.Model');
const Driver   = require('../models/Driver.Model');

const PASSWORD = 'DemoPass123!';
const DEMO_DOMAIN = '@acapshop.test';

// ─────────────────────────────────────────────
// Guardrail: refuse to seed anything outside the
// demo domain — catches typos before they hit prod.
// ─────────────────────────────────────────────
function assertDemoEmail(email) {
  if (!email.endsWith(DEMO_DOMAIN)) {
    throw new Error(`Refusing to seed non-demo email: ${email}`);
  }
}

const adminAccounts = [
  {
    model: Admin,
    doc: {
      adminId:   'ADM-DEMO-SALES',
      firstName: 'Demo',
      lastName:  'Sales',
      username:  'demo.sales',
      email:     `demo.sales${DEMO_DOMAIN}`,
      role:      'Sales',
    },
  },
  {
    model: Admin,
    doc: {
      adminId:   'ADM-DEMO-PROD',
      firstName: 'Demo',
      lastName:  'Production',
      username:  'demo.production',
      email:     `demo.production${DEMO_DOMAIN}`,
      role:      'Production',
    },
  },
];

const customerAccounts = [
  {
    model: Customer,
    doc: {
      customerId: 'CUST-DEMO-001',
      firstName:  'Demo',
      lastName:   'Customer',
      username:   'demo.customer',
      email:      `demo.customer${DEMO_DOMAIN}`,
      status:     'Active',
      provider:   'local',
    },
  },
];

const driverAccounts = [
  {
    model: Driver,
    doc: {
      driverId:      'DRV-DEMO-001',
      firstName:     'Demo',
      lastName:      'Driver',
      username:      'demo.driver',
      email:         `demo.driver${DEMO_DOMAIN}`,
      phoneNumber:   '+639000000001',
      plateNumber:   'DEMO-001',
      vehicleDescription: 'Demo truck',
      available:     true,
    },
  },
];

async function upsert(model, query, doc) {
  assertDemoEmail(doc.email);
  const hashed = await bcrypt.hash(PASSWORD, 10);
  const existing = await model.findOne(query);
  if (existing) {
    Object.assign(existing, doc, { password: hashed, updatedAt: new Date() });
    await existing.save();
    return 'updated';
  }
  await model.create({ ...doc, password: hashed });
  return 'created';
}

async function main() {
  const reset = process.argv.includes('--reset');
  const db = mongoose.connection;
  await db.asPromise(); // wait for db_config to connect

  const results = [];

  if (reset) {
    await Promise.all([
      Admin.deleteMany({    email: { $regex: `${DEMO_DOMAIN}$` } }),
      Customer.deleteMany({ email: { $regex: `${DEMO_DOMAIN}$` } }),
      Driver.deleteMany({   email: { $regex: `${DEMO_DOMAIN}$` } }),
    ]);
    results.push('reset: deleted existing demo users');
  }

  for (const { model, doc } of [...adminAccounts, ...customerAccounts, ...driverAccounts]) {
    const outcome = await upsert(model, { email: doc.email }, doc);
    results.push(`${outcome}: ${doc.email}`);
  }

  console.log(results.join('\n'));
  console.log(`\nPassword for all demo accounts: ${PASSWORD}`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});