export interface User {
  id: string;
  username: string;
  passwordHash: string;
}

export type OperationType = "+" | "-" | "*" | "/";

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  parentId: string | null;
  value: number; 
  operation: OperationType | null; 
  calculatedValue: number;
  createdAt: string;
}
