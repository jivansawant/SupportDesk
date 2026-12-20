require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Counter = require('../src/models/Counter');
const User = require('../src/models/User');

const MONGODB_URI = process.env.MONGODB_URI;

async function connect() {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is not defined in environment');
  }
  await mongoose.connect(MONGODB_URI);
  console.log('MongoDB connected');
}

async function seedUser({ email, password, role, name }) {
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`${role} user already exists: ${email}`);
    return existing;
  }

  const passwordHash = bcrypt.hashSync(password, 12);
  const user = new User({ email, passwordHash, role, name });
  await user.save();
  console.log(`${role} user created: ${user.email}`);
  return user;
}

async function seedDefaults() {
  // Ensure ticket counter exists idempotently
  await Counter.findByIdAndUpdate(
    'ticketId',
    { $setOnInsert: { seq: 0 } },
    { upsert: true, returnDocument: 'after' }
  );

  await seedUser({
    email: process.env.SEED_ADMIN_EMAIL || 'admin@supportdesk.test',
    password: process.env.SEED_ADMIN_PASSWORD || 'AdminPassword123!',
    role: 'admin',
    name: 'Admin User',
  });

  await seedUser({
    email: process.env.SEED_SUPPORT_EMAIL || 'support@supportdesk.test',
    password: process.env.SEED_SUPPORT_PASSWORD || 'SupportPassword123!',
    role: 'support',
    name: 'Support Agent',
  });

  await seedUser({
    email: process.env.SEED_EMPLOYEE_EMAIL || 'employee@supportdesk.test',
    password: process.env.SEED_EMPLOYEE_PASSWORD || 'EmployeePassword123!',
    role: 'employee',
    name: 'Sample Employee',
  });
}

async function main() {
  await connect();
  await seedDefaults();
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Error in seedAdmin:', err);
  process.exit(1);
});
