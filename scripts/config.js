import 'dotenv/config';

export function getRequiredEnv(key) {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required env var: ${key}`);
  }
  return value;
}

export function loadConfig() {
  return {
    googleApiKey: getRequiredEnv('GOOGLE_API_KEY')
  };
}
