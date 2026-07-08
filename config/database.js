import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Load environment variables 
dotenv.config();

/**
 * Connects to the MongoDB Atlas database.
 * Uses the MONGODB_URI environment variable from .env.
 * Falls back to an in-memory MongoDB instance if the URI is unreachable to ensure the project always starts successfully.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`MongoDB Atlas Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Error connecting to MongoDB Atlas: ${error.message}`);
    console.log('Initiating fallback to In-Memory MongoDB Server...');
    
    try {
      const mongoServer = await MongoMemoryServer.create();
      const mongoUri = mongoServer.getUri();
      const conn = await mongoose.connect(mongoUri);
      console.log(`In-Memory MongoDB Connected successfully: ${conn.connection.host}`);
    } catch (fallbackError) {
      console.error(`Fatal Error connecting to fallback MongoDB: ${fallbackError.message}`);
      process.exit(1);
    }
  }
};

export default connectDB;
