const crypto = require("crypto");

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function buildSignature(params, apiSecret) {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return crypto.createHash("sha1").update(`${toSign}${apiSecret}`).digest("hex");
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };

  try {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error("Missing Cloudinary environment variables");
    }

    const body = JSON.parse(event.body || "{}");
    const file = String(body.file || "");
    const folder = String(body.folder || "kfahad/profile-photos");
    const publicId = String(body.publicId || `profile_${Date.now()}`);

    if (!file.startsWith("data:image/")) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "A valid image data URI is required" }) };
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const params = { folder, public_id: publicId, timestamp };
    const signature = buildSignature(params, apiSecret);

    const form = new URLSearchParams();
    form.set("file", file);
    form.set("folder", folder);
    form.set("public_id", publicId);
    form.set("timestamp", String(timestamp));
    form.set("api_key", apiKey);
    form.set("signature", signature);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: "POST",
      body: form
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.error?.message || "Cloudinary upload failed");
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        secureUrl: data.secure_url,
        publicId: data.public_id,
        assetId: data.asset_id
      })
    };
  } catch (error) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: error.message }) };
  }
};
