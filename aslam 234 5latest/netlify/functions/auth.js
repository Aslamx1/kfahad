const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://stbpjtzeaxxzuzagzhmz.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0cHBqdHplYXh4enV6YWd6aG16Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzA0MTk2MDB9.wM8gLqKqKJNlZ2qFjZt6TqQxJ3z8KqQxJ3z8KqQxJ3z8";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS"
};

function uid() {
  return crypto.randomBytes(16).toString("hex");
}

function normalizeEmail(email = "") {
  return String(email).trim().toLowerCase();
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash = "") {
  const [salt, expectedHash] = String(storedHash).split(":");
  if (!salt || !expectedHash) return false;
  const actualHash = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(actualHash, "hex"), Buffer.from(expectedHash, "hex"));
}

function buildSafeUser(user = {}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    username: user.username || "",
    role: user.role || "student",
    avatarUrl: user.avatar_url || user.avatarUrl || "",
    bio: user.bio || "",
    phoneNumber: user.phone_number || user.phoneNumber || "",
    interestedCourses: Array.isArray(user.interested_courses) ? user.interested_courses : user.interestedCourses || [],
    interestedTracks: Array.isArray(user.interested_tracks) ? user.interested_tracks : user.interestedTracks || [],
    subscriptionExpiresAt: user.subscription_expires_at || user.subscriptionExpiresAt || null,
    createdAt: Number(user.created_at) || Number(user.createdAt) || Date.now(),
    lastLoginAt: Number(user.last_login_at) || Number(user.lastLoginAt) || null,
    signInCount: Number(user.sign_in_count) || Number(user.signInCount) || 0,
    verifiedAt: user.verified_at || user.verifiedAt || null
  };
}

function getAdminDefaultUser() {
  return {
    id: "admin-kfahad",
    name: "Kandeke Fahad",
    email: "kandekefahad111@gmail.com",
    username: "kfahad",
    passwordHash: "f7af9265a94db43a4116981cb724aa13:7b7a44d73fafa22836852b81f79be6d47782f9d9072514bbd369950bc989fb43025b25a328d03447c77b544a7f4d6f334a691740dbc87d7353023f73f75dd607",
    role: "admin",
    avatar_url: "",
    bio: "Founder & CEO of KFAHAD Academy",
    phone_number: "+256702618396",
    interested_courses: [],
    interested_tracks: [],
    subscription_expires_at: null,
    created_at: Date.now(),
    last_login_at: null,
    sign_in_count: 0,
    verified_at: new Date().toISOString()
  };
}

async function getUserByEmailOrUsername(emailOrUsername) {
  try {
    const { data: byEmail, error: err1 } = await supabase
      .from("users")
      .select("*")
      .eq("email", emailOrUsername)
      .maybeSingle();
    if (byEmail) return byEmail;
    
    const { data: byUsername, error: err2 } = await supabase
      .from("users")
      .select("*")
      .eq("username", emailOrUsername)
      .maybeSingle();
    if (byUsername) return byUsername;
    
    return null;
  } catch (err) {
    console.error("getUserByEmailOrUsername error:", err);
    return null;
  }
}

async function getUsersFromSupabase() {
  try {
    const { data, error } = await supabase.from("users").select("*");
    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error("Supabase fetch error:", err);
    return [];
  }
}

async function saveUserToSupabase(user) {
  try {
    const { data, error } = await supabase
      .from("users")
      .upsert({
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username || "",
        password_hash: user.passwordHash,
        role: user.role || "student",
        avatar_url: user.avatar_url || "",
        bio: user.bio || "",
        phone_number: user.phone_number || "",
        interested_courses: user.interested_courses || [],
        interested_tracks: user.interested_tracks || [],
        subscription_expires_at: user.subscription_expires_at || null,
        created_at: user.created_at || Date.now(),
        last_login_at: user.last_login_at || null,
        sign_in_count: user.sign_in_count || 0,
        verified_at: user.verified_at || null
      }, { onConflict: "email" })
      .select();
    if (error) throw error;
    return data;
  } catch (err) {
    console.error("Supabase save error:", err);
    throw err;
  }
}

async function ensureAdminUserExists() {
  let adminUser = await getUserByEmailOrUsername("kandekefahad111@gmail.com");
  if (!adminUser) {
    adminUser = await getUserByEmailOrUsername("kfahad");
  }
  if (!adminUser) {
    const admin = getAdminDefaultUser();
    await saveUserToSupabase(admin);
    console.log("Admin user created in database");
    return admin;
  }
  return adminUser;
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };

  try {
    const body = JSON.parse(event.body || "{}");
    const action = body.action;

    if (action === "public_stats") {
      const users = await getUsersFromSupabase();
      return { statusCode: 200, headers, body: JSON.stringify({ registeredUsers: users.length }) };
    }

    if (action === "register_direct") {
      const name = String(body.name || "").trim();
      const password = String(body.password || "");
      const phoneNumber = String(body.phoneNumber || "");
      const accountType = body.accountType;
      const username = String(body.username || name.split(" ")[0].toLowerCase().replace(/[^a-z0-9]/g, ""));
      const interestedCourses = Array.isArray(body.interestedCourses) ? body.interestedCourses : [];
      const interestedTracks = Array.isArray(body.interestedTracks) ? body.interestedTracks : [];
      const avatarUrl = String(body.avatarUrl || "");

      let role = "student";
      if (accountType === "guest") role = "guest";
      else if (accountType === "lecturer") role = "lecturer";
      else if (accountType === "admin") role = "admin";

      if (!name || !body.email || !password) {
        return { statusCode: 400, headers, body: JSON.stringify({ error: "Name, email, and password are required" }) };
      }

      const email = normalizeEmail(body.email);
      const existingUser = await getUserByEmailOrUsername(email);
      if (existingUser) {
        return { statusCode: 409, headers, body: JSON.stringify({ error: "Email already exists" }) };
      }

      const user = {
        id: uid(),
        name,
        email,
        username,
        passwordHash: hashPassword(password),
        role,
        avatarUrl,
        bio: "",
        phoneNumber,
        interestedCourses: role === "guest" ? [] : interestedCourses,
        interestedTracks: role === "guest" ? [] : interestedTracks,
        subscriptionExpiresAt: null,
        createdAt: Date.now(),
        lastLoginAt: Date.now(),
        signInCount: 1,
        verifiedAt: new Date().toISOString()
      };

      await saveUserToSupabase(user);
      const token = uid() + uid();
      return { statusCode: 200, headers, body: JSON.stringify({ user: buildSafeUser(user), token }) };
    }

    if (action === "login_direct") {
      const password = String(body.password || "");
      const loginType = body.loginType || "student";
      const inputValue = String(body.email || "").trim().toLowerCase();
      
      // ADMIN LOGIN - Hardcoded credentials (fast, no database check)
      if (loginType === "admin" && inputValue === "admin" && password === "Admin123") {
        const adminUser = {
          id: "admin-kfahad",
          name: "Kandeke Fahad",
          email: "kandekefahad111@gmail.com",
          username: "admin",
          role: "admin",
          avatar_url: "",
          bio: "Founder & CEO of KFAHAD Academy",
          phone_number: "+256702618396",
          created_at: Date.now(),
          last_login_at: Date.now(),
          sign_in_count: 1
        };
        const token = uid() + uid();
        return { statusCode: 200, headers, body: JSON.stringify({ user: buildSafeUser(adminUser), token }) };
      }
      
      // Normal login
      let user = await getUserByEmailOrUsername(inputValue);
      
      if (!user || !verifyPassword(password, user.password_hash)) {
        return { statusCode: 401, headers, body: JSON.stringify({ error: "Invalid email/username or password" }) };
      }

      const userRole = user.role || "student";
      if (loginType === "admin" && userRole !== "admin") {
        return { statusCode: 401, headers, body: JSON.stringify({ error: "You don't have admin access" }) };
      }
      if (loginType === "lecturer" && userRole !== "lecturer") {
        return { statusCode: 401, headers, body: JSON.stringify({ error: "You don't have lecturer access" }) };
      }

      const updatedUser = {
        ...user,
        last_login_at: Date.now(),
        sign_in_count: (user.sign_in_count || 0) + 1
      };
      await saveUserToSupabase(updatedUser);
      
      const token = uid() + uid();
      return { statusCode: 200, headers, body: JSON.stringify({ user: buildSafeUser(user), token }) };
    }

    if (action === "update_profile") {
      const authHeader = event.headers?.authorization || event.headers?.Authorization || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      
      if (!token || !body.email) {
        return { statusCode: 401, headers, body: JSON.stringify({ error: "Unauthorized" }) };
      }

      const user = await getUserByEmailOrUsername(normalizeEmail(body.email));
      if (!user) {
        return { statusCode: 404, headers, body: JSON.stringify({ error: "User not found" }) };
      }

      const updates = body.updates || {};
      const updatedUser = {
        ...user,
        name: String(updates.name || user.name).trim(),
        phone_number: String(updates.phoneNumber || user.phone_number || ""),
        bio: String(updates.bio || ""),
        avatar_url: String(updates.avatarUrl || user.avatar_url || ""),
        interested_courses: Array.isArray(updates.interestedCourses) ? updates.interestedCourses : user.interested_courses || [],
        interested_tracks: Array.isArray(updates.interestedTracks) ? updates.interestedTracks : user.interested_tracks || []
      };

      await saveUserToSupabase(updatedUser);
      return { statusCode: 200, headers, body: JSON.stringify({ user: buildSafeUser(updatedUser) }) };
    }

    if (action === "get_session_user") {
      const authHeader = event.headers?.authorization || event.headers?.Authorization || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      
      if (!token || !body.email) {
        return { statusCode: 401, headers, body: JSON.stringify({ error: "Unauthorized" }) };
      }

      const user = await getUserByEmailOrUsername(normalizeEmail(body.email));
      if (!user) {
        return { statusCode: 401, headers, body: JSON.stringify({ error: "Unauthorized" }) };
      }
      return { statusCode: 200, headers, body: JSON.stringify({ user: buildSafeUser(user) }) };
    }

    if (action === "list_users") {
      const authHeader = event.headers?.authorization || event.headers?.Authorization || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      
      if (!token) {
        return { statusCode: 401, headers, body: JSON.stringify({ error: "Unauthorized" }) };
      }

      const users = await getUsersFromSupabase();
      return { statusCode: 200, headers, body: JSON.stringify({ users: users.map(buildSafeUser) }) };
    }

    return { statusCode: 400, headers, body: JSON.stringify({ error: "Unknown action" }) };
  } catch (error) {
    console.error("Auth error:", error);
    return { statusCode: 500, headers, body: JSON.stringify({ error: error.message }) };
  }
};