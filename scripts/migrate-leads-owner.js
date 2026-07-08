import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import Lead from '../models/Lead.js';
import User from '../models/User.js';
import connectDB from '../config/database.js';

// Setup environment variables properly before connecting
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const migrateLeadsOwner = async () => {
  console.log('--- Starting Leads Ownership Migration ---');
  
  try {
    // Connect to the database
    await connectDB();

    // Find leads that do not have an owner assigned
    const unownedLeads = await Lead.find({ owner: { $exists: false } });

    if (unownedLeads.length === 0) {
      console.log('✅ All leads already have an assigned owner. No migration needed.');
      process.exit(0);
    }

    console.log(`⚠️ Found ${unownedLeads.length} leads without an owner.`);

    // Find a default user to assign the leads to (prefer admin, otherwise first available user)
    let defaultUser = await User.findOne({ role: 'admin' });
    if (!defaultUser) {
      defaultUser = await User.findOne({});
    }

    if (!defaultUser) {
      console.error('❌ FATAL: No users found in the database. Please create at least one user account before running this migration.');
      process.exit(1);
    }

    console.log(`🔄 Assigning ${unownedLeads.length} leads to user: ${defaultUser.name} (${defaultUser.email})`);

    // Perform bulk update to assign the default user's ID
    const result = await Lead.updateMany(
      { owner: { $exists: false } },
      { $set: { owner: defaultUser._id } }
    );

    console.log(`✅ Successfully migrated ${result.modifiedCount} leads.`);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } else {
    // Disconnect securely
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
      console.log('Database connection closed.');
    }
    process.exit(0);
  }
};

migrateLeadsOwner();
