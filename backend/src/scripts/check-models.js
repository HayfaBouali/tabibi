import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import * as models from '../models/index.js';

await connectDB();

for (const [name, Model] of Object.entries(models)) {
  await Model.createCollection();
  await Model.syncIndexes();
  console.log(`✔ ${name}`);
}

await mongoose.disconnect();