export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  parentId: string | null;
  value: number;
  operation: "+" | "-" | "*" | "/" | null;
  calculatedValue: number;
  createdAt: string;
  children?: Post[];
}
