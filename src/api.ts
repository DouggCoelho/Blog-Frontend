import type { Article, AuthResponse, Comment, PublicProfile, ReactionType, User } from "./types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3333/api";

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(data?.message ?? "Não foi possível concluir a solicitação.");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  login(email: string, password: string) {
    return request<AuthResponse>("/auth/login", {
      method: "POST",
      body: { email, password }
    });
  },
  register(name: string, email: string, password: string) {
    return request<AuthResponse>("/auth/register", {
      method: "POST",
      body: { name, email, password }
    });
  },
  me(token: string) {
    return request<{ user: User }>("/auth/me", { token });
  },
  getPublicProfile(token: string, userId: number) {
    return request<{ profile: PublicProfile }>(`/auth/users/${userId}`, { token });
  },
  updateProfile(
    token: string,
    data: Pick<User, "name" | "email"> & { bio?: string; avatarUrl?: string | null }
  ) {
    return request<AuthResponse>("/auth/me", {
      method: "PUT",
      token,
      body: data
    });
  },
  updatePassword(token: string, currentPassword: string, newPassword: string) {
    return request<{ message: string }>("/auth/me/password", {
      method: "PUT",
      token,
      body: { currentPassword, newPassword }
    });
  },
  deleteAccount(token: string) {
    return request<void>("/auth/me", {
      method: "DELETE",
      token
    });
  },
  listArticles(token: string) {
    return request<{ articles: Article[] }>("/articles", { token });
  },
  getArticle(token: string, id: number) {
    return request<{ article: Article; comments: Comment[] }>(`/articles/${id}`, { token });
  },
  createArticle(token: string, data: Pick<Article, "title" | "content"> & { bannerUrl?: string }) {
    return request<{ article: Article }>("/articles", {
      method: "POST",
      token,
      body: data
    });
  },
  updateArticle(
    token: string,
    id: number,
    data: Pick<Article, "title" | "content"> & { bannerUrl?: string }
  ) {
    return request<{ article: Article }>(`/articles/${id}`, {
      method: "PUT",
      token,
      body: data
    });
  },
  async uploadBanner(token: string, file: File) {
    const formData = new FormData();
    formData.append("banner", file);

    const response = await fetch(`${API_URL}/uploads/banner`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`
      },
      body: formData
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(data?.message ?? "Não foi possível enviar a imagem.");
    }

    return response.json() as Promise<{ bannerUrl: string }>;
  },
  async uploadAvatar(token: string, file: File) {
    const formData = new FormData();
    formData.append("avatar", file);

    const response = await fetch(`${API_URL}/uploads/avatar`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`
      },
      body: formData
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(data?.message ?? "Não foi possível enviar a foto.");
    }

    return response.json() as Promise<{ avatarUrl: string }>;
  },
  deleteArticle(token: string, id: number) {
    return request<void>(`/articles/${id}`, {
      method: "DELETE",
      token
    });
  },
  reactToArticle(token: string, id: number, type: ReactionType) {
    return request<{ article: Article }>(`/articles/${id}/reactions`, {
      method: "POST",
      token,
      body: { type }
    });
  },
  listComments(token: string, articleId: number) {
    return request<{ comments: Comment[] }>(`/articles/${articleId}/comments`, { token });
  },
  createComment(token: string, articleId: number, content: string) {
    return request<{ comments: Comment[] }>(`/articles/${articleId}/comments`, {
      method: "POST",
      token,
      body: { content }
    });
  },
  deleteComment(token: string, articleId: number, commentId: number) {
    return request<void>(`/articles/${articleId}/comments/${commentId}`, {
      method: "DELETE",
      token
    });
  },
  reactToComment(token: string, articleId: number, commentId: number, type: ReactionType) {
    return request<{ comments: Comment[] }>(`/articles/${articleId}/comments/${commentId}/reactions`, {
      method: "POST",
      token,
      body: { type }
    });
  }
};
