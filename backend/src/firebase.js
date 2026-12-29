import { readFileSync } from 'node:fs';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function getOptions() {
  const env = process.env;
  // Emulators need no credentials
  if (env.FIRESTORE_EMULATOR_HOST) return { projectId: env.GCLOUD_PROJECT };
  if (env.FIREBASE_KEY_FILE) {
    return { credential: cert(JSON.parse(readFileSync(env.FIREBASE_KEY_FILE, 'utf8'))) };
  }
  return {
    credential: cert({
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      // Hosting panels store line breaks as "\n"
      privateKey: env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  };
}

const app = initializeApp(getOptions());

export const auth = getAuth(app);
export const db = getFirestore(app);
