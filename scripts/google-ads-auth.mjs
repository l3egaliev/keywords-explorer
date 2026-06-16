#!/usr/bin/env node
/**
 * One-time OAuth setup for Google Ads API (Keyword Planner).
 *
 * Prerequisites:
 * 1. Google Ads account: https://ads.google.com
 * 2. Developer token: https://ads.google.com/aw/apicenter
 * 3. OAuth client (Desktop app) in Google Cloud Console:
 *    https://console.cloud.google.com/apis/credentials
 *    - Enable "Google Ads API"
 *    - Create OAuth 2.0 Client ID → Desktop app
 *
 * Usage:
 *   GOOGLE_ADS_CLIENT_ID=xxx GOOGLE_ADS_CLIENT_SECRET=yyy node scripts/google-ads-auth.mjs
 */

import { createInterface } from "readline";
import { exec } from "child_process";

const CLIENT_ID = process.env.GOOGLE_ADS_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_ADS_CLIENT_SECRET;
const REDIRECT_URI = "urn:ietf:wg:oauth:2.0:oob";
const SCOPE = "https://www.googleapis.com/auth/adwords";

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error(`
Missing credentials. Set environment variables:

  GOOGLE_ADS_CLIENT_ID=your_client_id
  GOOGLE_ADS_CLIENT_SECRET=your_client_secret

Then run: node scripts/google-ads-auth.mjs
`);
  process.exit(1);
}

const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
authUrl.searchParams.set("client_id", CLIENT_ID);
authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
authUrl.searchParams.set("response_type", "code");
authUrl.searchParams.set("scope", SCOPE);
authUrl.searchParams.set("access_type", "offline");
authUrl.searchParams.set("prompt", "consent");

console.log("\n=== Google Ads OAuth Setup ===\n");
console.log("1. Open this URL in your browser:\n");
console.log(authUrl.toString());
console.log("\n2. Sign in with the Google account linked to your Ads account.");
console.log("3. Copy the authorization code from the page.\n");

try {
  exec(`start "" "${authUrl.toString()}"`);
} catch {
  // ignore on non-Windows
}

const rl = createInterface({ input: process.stdin, output: process.stdout });

rl.question("Paste authorization code: ", async (code) => {
  rl.close();
  const trimmed = code.trim();
  if (!trimmed) {
    console.error("No code provided.");
    process.exit(1);
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: trimmed,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
    }),
  });

  const data = await res.json();

  if (!res.ok || !data.refresh_token) {
    console.error("\nFailed to get refresh token:");
    console.error(data.error_description ?? data.error ?? JSON.stringify(data));
    process.exit(1);
  }

  console.log("\n=== Success! Add these to .dev.vars ===\n");
  console.log(`GOOGLE_ADS_CLIENT_ID=${CLIENT_ID}`);
  console.log(`GOOGLE_ADS_CLIENT_SECRET=${CLIENT_SECRET}`);
  console.log(`GOOGLE_ADS_REFRESH_TOKEN=${data.refresh_token}`);
  console.log("\nAlso set:");
  console.log("GOOGLE_ADS_DEVELOPER_TOKEN=<from https://ads.google.com/aw/apicenter>");
  console.log("GOOGLE_ADS_CUSTOMER_ID=<client account ID, 10 digits, no dashes>");
  console.log("GOOGLE_ADS_LOGIN_CUSTOMER_ID=<MCC manager account ID, if using MCC>");
  console.log("\nThen restart: npm run dev");
});
