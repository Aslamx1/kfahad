const { GoogleGenerativeAI } = require("@google/generative-ai");

const GEMINI_API_KEY = "AIzaSyDE4j5qrqVu2-dNlq3ffVtEtew9qiYULF4";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers };

  try {
    const body = JSON.parse(event.body || "{}");
    const messages = body.messages || [];
    const systemPrompt = body.system || "You are the KFAHAD Academy AI Tutor. Help students with Psychology and Web Development. You are friendly, patient, and encouraging. Provide helpful answers about HTML, CSS, JavaScript, Psychology, Web Development, and other courses offered at KFAHAD Academy.";

    const apiKey = GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY is not set");
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          content: [{ type: "text", text: "AI bot is not configured. Please contact the administrator." }]
        })
      };
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      systemInstruction: systemPrompt
    });

    const userMsg = messages?.[messages.length - 1]?.content || "";
    
    if (!userMsg.trim()) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ content: [{ type: "text", text: "Hello! I'm your KFAHAD AI Tutor. How can I help you today?" }] })
      };
    }

    console.log("Processing AI request for:", userMsg.substring(0, 50));
    
    const result = await model.generateContent(userMsg);
    const responseText = result.response?.text() || "I'm having trouble generating a response. Please try again.";

    console.log("AI response generated successfully");

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ content: [{ type: "text", text: responseText }] })
    };
  } catch (err) {
    console.error("AI Chat error:", err.message, err.stack);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        content: [{ type: "text", text: "I'm temporarily unavailable. Please try again in a moment. Error: " + err.message }]
      })
    };
  }
};
