import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import "./App.css";
import type { Post } from "./types";

const API_URL = "http://localhost:4000";

const buildTree = (items: Post[]) => {
  const postMap: Record<string, Post> = {};
  const roots: Post[] = [];

  items.forEach((item) => {
    postMap[item.id] = { ...item, children: [] };
  });

  items.forEach((item) => {
    const currentPost = postMap[item.id];
    if (item.parentId && postMap[item.parentId]) {
      postMap[item.parentId].children!.push(currentPost);
    } else if (!item.parentId) {
      roots.push(currentPost);
    }
  });

  return roots;
};

function App() {
  const [token, setToken] = useState<string | null>(
    localStorage.getItem("token")
  );
  const [username, setUsername] = useState<string | null>(
    localStorage.getItem("username")
  );
  const [posts, setPosts] = useState<Post[]>([]);

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authInput, setAuthInput] = useState({ username: "", password: "" });
  const [rootValue, setRootValue] = useState<string>("");

  const fetchPosts = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/posts`);
      setPosts(buildTree(res.data));
    } catch (err) {
      console.error("Error fetching posts:", err);
    }
  }, []);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const endpoint = authMode === "login" ? "/auth/login" : "/auth/register";
      const res = await axios.post(`${API_URL}${endpoint}`, authInput);
      if (authMode === "login") {
        setToken(res.data.token);
        setUsername(res.data.username);
        localStorage.setItem("token", res.data.token);
        localStorage.setItem("username", res.data.username);
        setAuthInput({ username: "", password: "" });
      } else {
        alert("Registration successful! Please login.");
        setAuthMode("login");
      }
    } catch (err) {
      console.error(err);
      alert("Auth failed. Check username/password.");
    }
  };
  const logout = async () => {
    if (token) {
      try {
        await axios.post(
          `${API_URL}/auth/logout`,
          {},
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
      } catch (err) {
        console.error("Error during server logout:", err);
      }
    }

    setToken(null);
    setUsername(null);
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    fetchPosts();
  };

  const handleCreateRoot = async () => {
    if (!token || !rootValue) return;
    try {
      await axios.post(
        `${API_URL}/posts/root`,
        { value: rootValue },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setRootValue("");
      fetchPosts();
    } catch (err) {
      console.error(err);
      alert("Failed to create post. Make sure you entered a number.");
    }
  };

  return (
    <div className="container">
      <h1>Number Discussion Tree</h1>

      {!token ? (
        <div className="auth-box">
          <h3>{authMode === "login" ? "Login" : "Register"}</h3>
          <form onSubmit={handleAuth}>
            <input
              type="text"
              placeholder="Username"
              value={authInput.username}
              onChange={(e) =>
                setAuthInput({ ...authInput, username: e.target.value })
              }
            />
            <input
              type="password"
              placeholder="Password"
              value={authInput.password}
              onChange={(e) =>
                setAuthInput({ ...authInput, password: e.target.value })
              }
            />
            <button type="submit" className="primary-button">
              {authMode === "login" ? "Login" : "Register"}
            </button>
          </form>
          <button
            onClick={() =>
              setAuthMode(authMode === "login" ? "register" : "login")
            }>
            Switch to {authMode === "login" ? "Register" : "Login"}
          </button>
        </div>
      ) : (
        <div className="auth-box">
          <p>
            Welcome, <b>{username}</b>
          </p>
          <div
            style={{
              display: "flex",
              gap: "10px",
              width: "100%",
              maxWidth: "400px",
            }}>
            <input
              type="number"
              placeholder="Start number..."
              value={rootValue}
              onChange={(e) => setRootValue(e.target.value)}
              style={{ flexGrow: 1 }}
            />
            <button
              onClick={handleCreateRoot}
              className="primary-button"
              style={{ width: "auto", whiteSpace: "nowrap" }}>
              Post Starting Number
            </button>
          </div>
          <button
            onClick={logout}
            style={{
              marginTop: "15px",
              background: "transparent",
              color: "#dc3545",
              border: "1px solid #dc3545",
              width: "auto",
              padding: "8px 15px",
            }}>
            Logout (Deletes your posts)
          </button>
        </div>
      )}

      <div className="tree-container">
        {posts.length > 0 ? (
          posts.map((post) => (
            <TreeNode
              key={post.id}
              post={post}
              token={token}
              refresh={fetchPosts}
            />
          ))
        ) : (
          <p style={{ textAlign: "center", color: "#666" }}>
            No discussions yet. Be the first!
          </p>
        )}
      </div>
    </div>
  );
}

const TreeNode = ({
  post,
  token,
  refresh,
}: {
  post: Post;
  token: string | null;
  refresh: () => void;
}) => {
  const [replyMode, setReplyMode] = useState(false);
  const [replyData, setReplyData] = useState({ operation: "+", value: "" });

  const handleReply = async () => {
    if (!replyData.value) return;
    try {
      await axios.post(
        `${API_URL}/posts/reply`,
        {
          parentId: post.id,
          operation: replyData.operation,
          value: replyData.value,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setReplyMode(false);
      setReplyData({ operation: "+", value: "" });
      refresh();
    } catch (err) {
      console.error(err);
      alert("Failed to reply");
    }
  };

  return (
    <div className="tree-node">
      <div className="meta">
        {post.authorName} • {new Date(post.createdAt).toLocaleString()}
      </div>
      <div className="value">
        {post.parentId ? (
          <span>
            {post.operation} {post.value} ={" "}
            <span className="calculation-result">{post.calculatedValue}</span>
          </span>
        ) : (
          <span>
            Starting Number:{" "}
            <span className="calculation-result">{post.value}</span>
          </span>
        )}
      </div>

      {token && (
        <div className="actions">
          {!replyMode ? (
            <button
              onClick={() => setReplyMode(true)}
              className="primary-button">
              Reply
            </button>
          ) : (
            <div
              style={{
                display: "flex",
                gap: "5px",
                flexWrap: "wrap",
                width: "100%",
              }}>
              <div style={{ display: "flex", gap: "5px", flexGrow: 1 }}>
                <select
                  value={replyData.operation}
                  onChange={(e) =>
                    setReplyData({ ...replyData, operation: e.target.value })
                  }>
                  <option value="+">+</option>
                  <option value="-">-</option>
                  <option value="*">*</option>
                  <option value="/">/</option>
                </select>
                <input
                  type="number"
                  placeholder="Num"
                  value={replyData.value}
                  onChange={(e) =>
                    setReplyData({ ...replyData, value: e.target.value })
                  }
                  style={{ minWidth: "80px" }}
                />
              </div>
              <div style={{ display: "flex", gap: "5px" }}>
                <button onClick={handleReply} className="primary-button">
                  Send
                </button>
                <button
                  onClick={() => setReplyMode(false)}
                  style={{
                    background: "transparent",
                    color: "#6c757d",
                    border: "1px solid #ced4da",
                  }}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {post.children && post.children.length > 0 && (
        <div className="tree-children">
          {post.children.map((child) => (
            <TreeNode
              key={child.id}
              post={child}
              token={token}
              refresh={refresh}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default App;
