import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import bodyParser from "body-parser";
import { v4 as uuidv4 } from "uuid";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { users, posts as postsStore } from "./store";
import { OperationType, Post } from "./types";

let posts = postsStore;

const app = express();
const PORT = 4000;
const SECRET_KEY = "super-secret-key-ellty";

app.use(cors());
app.use(bodyParser.json());

interface AuthRequest extends Request {
  user?: { id: string; username: string };
}

const authenticate = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const decoded = jwt.verify(token, SECRET_KEY) as {
      id: string;
      username: string;
    };
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid token" });
  }
};

app.post(
  "/auth/register",
  async (req: Request, res: Response): Promise<void> => {
    const { username, password } = req.body;
    if (!username || !password) {
      res.status(400).json({ error: "Username and password required" });
      return;
    }
    const existingUser = users.find((u) => u.username === username);
    if (existingUser) {
      res.status(400).json({ error: "User already exists" });
      return;
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = { id: uuidv4(), username, passwordHash: hashedPassword };
    users.push(newUser);
    res.json({ message: "Registered successfully" });
  }
);

app.post("/auth/login", async (req: Request, res: Response): Promise<void> => {
  const { username, password } = req.body;
  const user = users.find((u) => u.username === username);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  const token = jwt.sign({ id: user.id, username: user.username }, SECRET_KEY, {
    expiresIn: "24h",
  });
  res.json({ token, username: user.username });
});

app.post(
  "/auth/logout",
  authenticate,
  (req: AuthRequest, res: Response): void => {
    const userIdToDelete = req.user!.id;

    posts = posts.filter((post) => post.authorId !== userIdToDelete);

    console.log(
      `User ${req.user!.username} logged out. Their posts are deleted.`
    );
    res.json({ message: "Logged out and posts deleted successfully" });
  }
);

app.get("/posts", (req: Request, res: Response) => {

  res.json(posts);
});

app.post(
  "/posts/root",
  authenticate,
  (req: AuthRequest, res: Response): void => {
    const { value } = req.body;
    if (value === undefined || value === "") {
      res.status(400).json({ error: "Value required" });
      return;
    }

    const newPost: Post = {
      id: uuidv4(),
      authorId: req.user!.id,
      authorName: req.user!.username,
      parentId: null,
      value: Number(value),
      operation: null,
      calculatedValue: Number(value),
      createdAt: new Date().toISOString(),
    };
    posts.push(newPost);
    res.json(newPost);
  }
);

app.post(
  "/posts/reply",
  authenticate,
  (req: AuthRequest, res: Response): void => {
    const { parentId, operation, value } = req.body;

    const parentPost = posts.find((p) => p.id === parentId);
    if (!parentPost) {
      res.status(404).json({ error: "Parent post not found" });
      return;
    }

    const numValue = Number(value);
    if (isNaN(numValue)) {
      res.status(400).json({ error: "Invalid number value" });
      return;
    }

    let result = 0;

    switch (operation as OperationType) {
      case "+":
        result = parentPost.calculatedValue + numValue;
        break;
      case "-":
        result = parentPost.calculatedValue - numValue;
        break;
      case "*":
        result = parentPost.calculatedValue * numValue;
        break;
      case "/":
        if (numValue === 0) {
          res.status(400).json({ error: "Division by zero" });
          return;
        }
        result = parentPost.calculatedValue / numValue;
        break;
      default:
        res.status(400).json({ error: "Invalid operation" });
        return;
    }

    const newPost: Post = {
      id: uuidv4(),
      authorId: req.user!.id,
      authorName: req.user!.username,
      parentId,
      value: numValue,
      operation,
      calculatedValue: result,
      createdAt: new Date().toISOString(),
    };
    posts.push(newPost);
    res.json(newPost);
  }
);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
