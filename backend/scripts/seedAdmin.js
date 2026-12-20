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

async function createAdmin() {
  const adminEmail = 'admin@supportdesk.test';
  const adminPassword = 'AdminPassword123!';
  const adminRole = 'admin';

  // Ensure ticket counter exists idempotently
  await Counter.findByIdAndUpdate(
    'ticketId',
    { $setOnInsert: { seq: 0 } },
    { upsert: true, returnDocument: 'after' }
  );

  // Check if admin already exists
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (existingAdmin) {
    console.log('Admin user already exists');
    return;
  }

  // Hash password with cost factor 12
  const passwordHash = bcrypt.hashSync(adminPassword, 12);

  const adminUser = new User({
    email: adminEmail,
    passwordHash,
    role: adminRole,
    name: 'Admin User',
  });

  await adminUser.save();
  console.log('Admin user created:', adminUser.email);
}

async function main() {
  await connect();
  await createAdmin();
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Error in seedAdmin:', err);
  process.exit(1);
});
