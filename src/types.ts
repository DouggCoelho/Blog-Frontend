export type User = {
  id: number;
  name: string;
  email: string;
  avatarUrl?: string | null;
  bio?: string | null;
  createdAt?: string;
};

export type PublicProfile = User & {
  articlesCount: number;
  likesGivenCount: number;
};

export type Article = {
  id: number;
  title: string;
  content: string;
  bannerUrl: string | null;
  author: User;
  likesCount: number;
  dislikesCount: number;
  currentUserReaction: ReactionType | null;
  publishedAt: string;
  updatedAt: string;
  canManage: boolean;
};

export type ReactionType = "like" | "dislike";

export type Comment = {
  id: number;
  articleId: number;
  content: string;
  author: User;
  likesCount: number;
  dislikesCount: number;
  currentUserReaction: ReactionType | null;
  createdAt: string;
  updatedAt: string;
  canDelete: boolean;
};

export type AuthResponse = {
  user: User;
  token: string;
};
