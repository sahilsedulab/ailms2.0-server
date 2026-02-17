import 'dotenv/config';
import { google } from "googleapis";

const CLIENT_ID = process.env.YOUTUBE_CLIENT_ID!;
const CLIENT_SECRET = process.env.YOUTUBE_CLIENT_SECRET!;
const REDIRECT_URI = process.env.YOUTUBE_REDIRECT_URI!;

// console.log("CLIENT_ID:", CLIENT_ID);
// console.log("REDIRECT_URI:", REDIRECT_URI);

const oauth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);

// const scopes = [
//   "https://www.googleapis.com/auth/youtube.upload",
//   "https://www.googleapis.com/auth/youtube",
// ];

// const authUrl = oauth2Client.generateAuthUrl({
//   access_type: "offline",
//   prompt: "consent",
//   scope: scopes,
// });

// console.log("\n👉 Open this URL in browser:\n");
// console.log(authUrl);

async function getRefreshToken() {
  const code = "4/0ATX87lPyiG1oyLlDbra95lnX-lFszl3rAlg4mi5btRHWL1skWH0RefiVO3BdUUD5YtWy_A";

  const { tokens } = await oauth2Client.getToken(code);
  console.log(tokens);
}

getRefreshToken();
