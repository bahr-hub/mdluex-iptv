const AUTH_URL = "https://oauth2.quran.foundation";
const API_URL = "https://apis.quran.foundation";

let cachedToken = null;
let tokenExpiresAt = 0;
let tokenRequest = null;

async function getAccessToken() {
  if (cachedToken && Date.now() < tokenExpiresAt - 30_000) {
    return cachedToken;
  }

  // Share one token request if multiple function requests arrive together.
  if (!tokenRequest) {
    tokenRequest = (async () => {
      const clientId = process.env.QF_CLIENT_ID;
      const clientSecret = process.env.QF_CLIENT_SECRET;

      if (!clientId || !clientSecret) {
        throw new Error("QF_CLIENT_ID or QF_CLIENT_SECRET is missing");
      }

      const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString(
        "base64",
      );

      const response = await fetch(`${AUTH_URL}/oauth2/token`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicAuth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          scope: process.env.QF_SCOPE || "content.metadata.read",
        }),
      });

      const text = await response.text();

      if (!response.ok) {
        throw new Error(`Token request failed (${response.status}): ${text}`);
      }

      const tokenData = JSON.parse(text);

      cachedToken = tokenData.access_token;
      tokenExpiresAt = Date.now() + tokenData.expires_in * 1000;

      return cachedToken;
    })().finally(() => {
      tokenRequest = null;
    });
  }

  return tokenRequest;
}

export async function getQfJson(path) {
  async function requestWithToken(token) {
    return fetch(`${API_URL}${path}`, {
      headers: {
        "x-auth-token": token,
        "x-client-id": process.env.QF_CLIENT_ID,
      },
    });
  }

  let token = await getAccessToken();
  let response = await requestWithToken(token);

  // If the token expired, get a new one and retry just once.
 if (response.status === 401 || response.status === 403) {
   const errorBody = await response.clone().text();

   // A 403 with insufficient_scope can mean this function instance
   // is holding a token cached before the scope was granted.
   if (response.status === 401 || errorBody.includes('"insufficient_scope"')) {
     cachedToken = null;
     tokenExpiresAt = 0;
     token = await getAccessToken();
     response = await requestWithToken(token);
   }
 }

  const text = await response.text();

  if (!response.ok) {
    throw new Error(`Quran API request failed (${response.status}): ${text}`);
  }

  return JSON.parse(text);
}
