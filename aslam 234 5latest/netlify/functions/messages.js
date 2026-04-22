const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://stbpjtzeaxxzuzagzhmz.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0cHBqdHplYXh4enV6YWd6aG16Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzA0MTk2MDB9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0cHBqdHplYXh4enV6YWd6aG16Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzA0MTk2MDB9.wM8gLqKqKJNlZ2qFjZt6TqQxJ3z8KqQxJ3z8KqQxJ3z8";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function normalizeMessage(message = {}) {
  const readBy = Array.isArray(message.read_by) ? [...new Set(message.read_by.filter(Boolean))] : [];
  const deliveredTo = Array.isArray(message.delivered_to) ? [...new Set(message.delivered_to.filter(Boolean))] : [];
  const senderId = message.sender_id || message.senderId;
  const receiverId = message.receiver_id || message.receiverId;
  if (senderId && !readBy.includes(senderId)) readBy.push(senderId);
  if (receiverId && !deliveredTo.includes(receiverId)) deliveredTo.push(receiverId);
  return {
    id: message.id,
    senderId: senderId,
    text: typeof message.text === "string" ? message.text : "",
    createdAt: Number(message.created_at) || Number(message.createdAt) || Date.now(),
    channel: message.channel || (receiverId ? "dm" : "group"),
    receiverId: receiverId || null,
    read: Boolean(message.read),
    readBy: readBy,
    deliveredTo: deliveredTo
  };
}

async function getMessagesFromSupabase() {
  try {
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error("Supabase fetch messages error:", err);
    return [];
  }
}

async function saveMessageToSupabase(message) {
  try {
    const { data, error } = await supabase
      .from("messages")
      .upsert({
        id: message.id,
        sender_id: message.senderId,
        text: message.text,
        created_at: message.createdAt || Date.now(),
        channel: message.channel || (message.receiverId ? "dm" : "group"),
        receiver_id: message.receiverId || null,
        read: message.read || false,
        read_by: message.readBy || [],
        delivered_to: message.deliveredTo || []
      }, { onConflict: "id" })
      .select();
    if (error) throw error;
    return data;
  } catch (err) {
    console.error("Supabase save message error:", err);
    throw err;
  }
}

async function updateMessageReadStatus(messageId, viewerId) {
  try {
    const { data: msg } = await supabase.from("messages").select("*").eq("id", messageId).single();
    if (!msg) return;
    
    let readBy = msg.read_by || [];
    if (!readBy.includes(viewerId)) readBy.push(viewerId);
    
    await supabase
      .from("messages")
      .update({ read_by: readBy, read: true })
      .eq("id", messageId);
  } catch (err) {
    console.error("Update read status error:", err);
  }
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers };

  try {
    if (event.httpMethod === "GET") {
      const messages = await getMessagesFromSupabase();
      const normalized = messages.map(normalizeMessage);
      return { statusCode: 200, headers, body: JSON.stringify({ messages: normalized }) };
    }

    if (event.httpMethod !== "POST") {
      return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
    }

    const body = JSON.parse(event.body || "{}");
    const action = body.action;

    if (action === "send") {
      const message = normalizeMessage(body.message);
      if (message.id && message.senderId && message.text?.trim()) {
        await saveMessageToSupabase(message);
      }
      const messages = await getMessagesFromSupabase();
      return { statusCode: 200, headers, body: JSON.stringify({ messages: messages.map(normalizeMessage) }) };
    }

    if (action === "read") {
      const viewerId = body.viewerId;
      const channel = body.channel;
      const userId = body.userId || null;
      if (!viewerId || !channel) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: "viewerId and channel are required" }) };
      }
      
      const messages = await getMessagesFromSupabase();
      for (const message of messages) {
        const shouldMarkGroup = channel === "group" && message.channel === "group" && message.sender_id !== viewerId;
        const shouldMarkDm = channel === "dm" && message.channel === "dm" && message.sender_id === userId && message.receiver_id === viewerId;
        if (shouldMarkGroup || shouldMarkDm) {
          await updateMessageReadStatus(message.id, viewerId);
        }
      }
      
      const updatedMessages = await getMessagesFromSupabase();
      return { statusCode: 200, headers, body: JSON.stringify({ messages: updatedMessages.map(normalizeMessage) }) };
    }

    return { statusCode: 400, headers, body: JSON.stringify({ error: "Unknown action" }) };
  } catch (error) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: error.message }) };
  }
};
