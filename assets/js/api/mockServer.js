import { config } from "../config.js";

function now() {
  return new Date().toISOString();
}

function uid(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function parseToken(token) {
  if (!token || typeof token !== "string") {
    return null;
  }
  if (!token.startsWith("mock-token:")) {
    return null;
  }
  return token.split(":")[1] || null;
}

function getInitialDb() {
  return {
    users: [],
    posts: []
  };
}

function loadDb() {
  const raw = localStorage.getItem(config.STORAGE_DB_KEY);
  if (!raw) {
    const initial = getInitialDb();
    localStorage.setItem(config.STORAGE_DB_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(raw);
  } catch {
    const reset = getInitialDb();
    localStorage.setItem(config.STORAGE_DB_KEY, JSON.stringify(reset));
    return reset;
  }
}

function saveDb(db) {
  localStorage.setItem(config.STORAGE_DB_KEY, JSON.stringify(db));
}

function sanitizeUser(user) {
  const { password, ...safe } = user;
  return safe;
}

function enrichPost(db, post) {
  const author = db.users.find((u) => u.id === post.userId);
  return {
    ...post,
    author: author ? sanitizeUser(author) : null,
    comments: post.comments.map((comment) => {
      const user = db.users.find((u) => u.id === comment.userId);
      return {
        ...comment,
        author: user ? sanitizeUser(user) : null
      };
    })
  };
}

function requireAuth(headers, db) {
  const token = headers?.Authorization?.replace("Bearer ", "");
  const userId = parseToken(token);
  if (!userId) {
    throw new Error("Unauthorized");
  }
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

function jsonResponse(data, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => data
  };
}

export async function handleMockRequest(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = options.headers || {};
  const body = options.body ? JSON.parse(options.body) : null;

  const db = loadDb();

  try {
    if (url === "/api/auth/register" && method === "POST") {
      const { username, email, password } = body || {};
      if (!username || !email || !password) {
        return jsonResponse({ message: "All fields are required" }, false, 400);
      }
      const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (existing) {
        return jsonResponse({ message: "Email already registered" }, false, 409);
      }

      const user = {
        id: uid("usr"),
        username,
        email,
        password,
        bio: "",
        followers: [],
        following: [],
        createdAt: now()
      };
      db.users.push(user);
      saveDb(db);
      return jsonResponse({ user: sanitizeUser(user) }, true, 201);
    }

    if (url === "/api/auth/login" && method === "POST") {
      const { email, password } = body || {};
      const user = db.users.find((u) => u.email.toLowerCase() === String(email || "").toLowerCase());
      if (!user || user.password !== password) {
        return jsonResponse({ message: "Invalid credentials" }, false, 401);
      }
      return jsonResponse({
        token: `mock-token:${user.id}`,
        user: sanitizeUser(user)
      });
    }

    if (url === "/api/users/me" && method === "GET") {
      const current = requireAuth(headers, db);
      return jsonResponse({ user: sanitizeUser(current) });
    }

    if (url === "/api/posts" && method === "GET") {
      const posts = db.posts
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((p) => enrichPost(db, p));
      return jsonResponse({ posts });
    }

    if (url === "/api/posts" && method === "POST") {
      const current = requireAuth(headers, db);
      const content = String(body?.content || "").trim();
      if (!content) {
        return jsonResponse({ message: "Post content is required" }, false, 400);
      }
      const post = {
        id: uid("pst"),
        userId: current.id,
        content,
        likes: [],
        comments: [],
        createdAt: now()
      };
      db.posts.push(post);
      saveDb(db);
      return jsonResponse({ post: enrichPost(db, post) }, true, 201);
    }

    const userByIdMatch = url.match(/^\/api\/users\/([^/]+)$/);
    if (userByIdMatch && method === "GET") {
      const user = db.users.find((u) => u.id === userByIdMatch[1]);
      if (!user) {
        return jsonResponse({ message: "User not found" }, false, 404);
      }
      return jsonResponse({ user: sanitizeUser(user) });
    }

    const userPostsMatch = url.match(/^\/api\/users\/([^/]+)\/posts$/);
    if (userPostsMatch && method === "GET") {
      const userId = userPostsMatch[1];
      const posts = db.posts
        .filter((p) => p.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((p) => enrichPost(db, p));
      return jsonResponse({ posts });
    }

    const followMatch = url.match(/^\/api\/users\/([^/]+)\/follow$/);
    if (followMatch && (method === "POST" || method === "DELETE")) {
      const current = requireAuth(headers, db);
      const targetId = followMatch[1];
      const target = db.users.find((u) => u.id === targetId);

      if (!target) {
        return jsonResponse({ message: "User not found" }, false, 404);
      }
      if (target.id === current.id) {
        return jsonResponse({ message: "Cannot follow yourself" }, false, 400);
      }

      const currentDbUser = db.users.find((u) => u.id === current.id);

      if (method === "POST") {
        if (!currentDbUser.following.includes(target.id)) {
          currentDbUser.following.push(target.id);
        }
        if (!target.followers.includes(currentDbUser.id)) {
          target.followers.push(currentDbUser.id);
        }
      } else {
        currentDbUser.following = currentDbUser.following.filter((id) => id !== target.id);
        target.followers = target.followers.filter((id) => id !== currentDbUser.id);
      }

      saveDb(db);
      return jsonResponse({ user: sanitizeUser(target), me: sanitizeUser(currentDbUser) });
    }

    const likeMatch = url.match(/^\/api\/posts\/([^/]+)\/likes$/);
    if (likeMatch && (method === "POST" || method === "DELETE")) {
      const current = requireAuth(headers, db);
      const post = db.posts.find((p) => p.id === likeMatch[1]);
      if (!post) {
        return jsonResponse({ message: "Post not found" }, false, 404);
      }

      if (method === "POST") {
        if (!post.likes.includes(current.id)) {
          post.likes.push(current.id);
        }
      } else {
        post.likes = post.likes.filter((id) => id !== current.id);
      }

      saveDb(db);
      return jsonResponse({ post: enrichPost(db, post) });
    }

    const commentsMatch = url.match(/^\/api\/posts\/([^/]+)\/comments$/);
    if (commentsMatch && method === "POST") {
      const current = requireAuth(headers, db);
      const post = db.posts.find((p) => p.id === commentsMatch[1]);
      if (!post) {
        return jsonResponse({ message: "Post not found" }, false, 404);
      }

      const text = String(body?.text || "").trim();
      if (!text) {
        return jsonResponse({ message: "Comment text is required" }, false, 400);
      }

      post.comments.push({
        id: uid("cmt"),
        userId: current.id,
        text,
        createdAt: now()
      });
      saveDb(db);
      return jsonResponse({ post: enrichPost(db, post) }, true, 201);
    }

    return jsonResponse({ message: "Not found" }, false, 404);
  } catch (error) {
    if (error.message === "Unauthorized") {
      return jsonResponse({ message: "Unauthorized" }, false, 401);
    }
    return jsonResponse({ message: "Server error" }, false, 500);
  }
}
