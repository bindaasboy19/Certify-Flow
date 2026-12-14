import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { resumePendingCampaigns } from './services/campaignWorker.js';

async function start() {
  try {
    await connectDatabase();
    console.log(`Connected to MongoDB: ${env.mongodbUri}`);
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err?.message || err);
    console.error('Make sure mongod is running locally or update MONGODB_URI in backend/.env');
    process.exit(1);
  }

  const app = createApp();

  app.listen(env.port, () => {
    console.log(`Certify backend listening on https://certifyflow.sanjeevchaurasia.me,https://certifyflow1.vercel.app,
https://certify-flow-bice.vercel.app, https://certify-flow-l6jzz8flj-ciphercore-751.vercel.app, http://localhost:${env.port}`);
    console.log(
      `AI placement: ${env.geminiApiKey ? `Gemini (${env.geminiModel})` : 'Heuristic fallback (set GEMINI_API_KEY in backend/.env)'}`
    );
  });

  await resumePendingCampaigns();
}

start();
