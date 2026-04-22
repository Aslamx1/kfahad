const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://stbpjtzeaxxzuzagzhmz.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0cHBqdHplYXh4enV6YWd6aG16Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzA0MTk2MDB9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0cHBqdHplYXh4enV6YWd6aG16Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzA0MTk2MDB9.wM8gLqKqKJNlZ2qFjZt6TqQxJ3z8KqQxJ3z8KqQxJ3z8";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS"
};

function uid() {
  return crypto.randomBytes(16).toString("hex");
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers };
  }

  try {
    const body = event.httpMethod === "GET" ? {} : JSON.parse(event.body || "{}");
    const { table, action, id, data } = body;

    if (!table) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "Table name required" }) };
    }

    // GET all records
    if (event.httpMethod === "GET") {
      const { data: records, error } = await supabase
        .from(table)
        .select("*")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return { statusCode: 200, headers, body: JSON.stringify({ records: records || [] }) };
    }

    // CREATE
    if (action === "create") {
      const record = {
        ...data,
        id: data.id || uid(),
        created_at: data.created_at || Date.now()
      };
      
      const { data: created, error } = await supabase
        .from(table)
        .upsert(record, { onConflict: "id" })
        .select()
        .single();
      
      if (error) throw error;
      return { statusCode: 200, headers, body: JSON.stringify({ record: created }) };
    }

    // UPDATE
    if (action === "update" && id) {
      const { data: updated, error } = await supabase
        .from(table)
        .update({ ...data, updated_at: Date.now() })
        .eq("id", id)
        .select()
        .single();
      
      if (error) throw error;
      return { statusCode: 200, headers, body: JSON.stringify({ record: updated }) };
    }

    // DELETE
    if (action === "delete" && id) {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq("id", id);
      
      if (error) throw error;
      return { statusCode: 200, headers, body: JSON.stringify({ success: true }) };
    }

    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid action" }) };
  } catch (error) {
    console.error("Data API error:", error);
    return { statusCode: 500, headers, body: JSON.stringify({ error: error.message }) };
  }
};