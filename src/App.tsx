import {
  Bell,
  Clock,
  FileText,
  Github,
  Grid3X3,
  Heart,
  Linkedin,
  MessageCircle,
  Edit3,
  KeyRound,
  ListFilter,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Save,
  Sun,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingUp,
  Twitter,
  UserRound,
  X
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import type { Article, Comment, PublicProfile, ReactionType, User } from "./types";

type AuthMode = "login" | "register";
type Theme = "light" | "dark";
type ViewMode = "reader" | "all" | "dashboard";

type ArticleFormState = {
  id?: number;
  title: string;
  content: string;
  bannerUrl: string;
  bannerFile?: File | null;
};

type ProfileFormState = {
  name: string;
  email: string;
  bio: string;
  avatarUrl: string;
  avatarFile?: File | null;
  currentPassword: string;
  newPassword: string;
};

const emptyArticle: ArticleFormState = {
  title: "",
  content: "",
  bannerUrl: ""
};

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function App() {
  const [token, setToken] = useState(() => localStorage.getItem("mind_blog_token"));
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem("mind_blog_theme") as Theme) || "dark");
  const [user, setUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem("mind_blog_user");
    return savedUser ? (JSON.parse(savedUser) as User) : null;
  });
  const [articles, setArticles] = useState<Article[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [selectedArticleId, setSelectedArticleId] = useState<number | null>(null);
  const [articleForm, setArticleForm] = useState<ArticleFormState>(emptyArticle);
  const [viewMode, setViewMode] = useState<ViewMode>("reader");
  const [articleSearch, setArticleSearch] = useState("");
  const [articleFilter, setArticleFilter] = useState("Todos");
  const [commentText, setCommentText] = useState("");
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [isWriting, setIsWriting] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [seenArticleIds, setSeenArticleIds] = useState<number[]>(() => {
    const saved = localStorage.getItem("mind_blog_seen_articles");
    return saved ? (JSON.parse(saved) as number[]) : [];
  });
  const [profileForm, setProfileForm] = useState<ProfileFormState>({
    name: user?.name ?? "",
    email: user?.email ?? "",
    bio: user?.bio ?? "",
    avatarUrl: user?.avatarUrl ?? "",
    currentPassword: "",
    newPassword: ""
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedArticle = useMemo(
    () => articles.find((article) => article.id === selectedArticleId) ?? articles[0],
    [articles, selectedArticleId]
  );
  const filteredArticles = useMemo(() => {
    return articles.filter((article) => {
      const matchesSearch =
        article.title.toLowerCase().includes(articleSearch.toLowerCase()) ||
        article.content.toLowerCase().includes(articleSearch.toLowerCase()) ||
        article.author.name.toLowerCase().includes(articleSearch.toLowerCase());
      const matchesFilter = articleFilter === "Todos" || article.author.name === articleFilter;

      return matchesSearch && matchesFilter;
    });
  }, [articleFilter, articleSearch, articles]);
  const articleFilterOptions = useMemo(
    () => ["Todos", ...Array.from(new Set(articles.map((article) => article.author.name)))],
    [articles]
  );
  const myArticles = useMemo(
    () => articles.filter((article) => article.author.id === user?.id),
    [articles, user?.id]
  );
  const dashboardStats = useMemo(() => {
    const likes = myArticles.reduce((total, article) => total + article.likesCount, 0);
    const dislikes = myArticles.reduce((total, article) => total + article.dislikesCount, 0);
    const words = myArticles.reduce(
      (total, article) => total + article.content.split(/\s+/).filter(Boolean).length,
      0
    );

    return {
      totalArticles: myArticles.length,
      engagement: likes + dislikes,
      likes,
      averageReadTime: Math.max(1, Math.round(words / 180))
    };
  }, [myArticles]);
  const recentArticles = articles.slice(0, 5);
  const unreadArticles = articles.filter((article) => !seenArticleIds.includes(article.id));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("mind_blog_theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!user) {
      return;
    }

    setProfileForm((current) => ({
      ...current,
      name: user.name,
      email: user.email,
      bio: user.bio ?? "",
      avatarUrl: user.avatarUrl ?? ""
    }));
  }, [user]);

  useEffect(() => {
    if (!token) {
      return;
    }

    loadArticles().catch((error: Error) => setError(error.message));
    api
      .me(token)
      .then(({ user }) => persistAuth(token, user))
      .catch(() => undefined);
  }, [token]);

  useEffect(() => {
    if (!token || !selectedArticleId) {
      setComments([]);
      return;
    }

    api
      .getArticle(token, selectedArticleId)
      .then(({ article, comments }) => {
        setArticles((current) =>
          current.map((item) => (item.id === article.id ? article : item))
        );
        setComments(comments);
      })
      .catch((error: Error) => setError(error.message));
  }, [token, selectedArticleId]);

  function persistAuth(nextToken: string, nextUser: User) {
    localStorage.setItem("mind_blog_token", nextToken);
    localStorage.setItem("mind_blog_user", JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }

  function markNotificationsSeen(nextArticles = articles) {
    const ids = nextArticles.map((article) => article.id);
    localStorage.setItem("mind_blog_seen_articles", JSON.stringify(ids));
    setSeenArticleIds(ids);
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    try {
      const response =
        authMode === "login"
          ? await api.login(authForm.email, authForm.password)
          : await api.register(authForm.name, authForm.email, authForm.password);

      persistAuth(response.token, response.user);
      setNotice(authMode === "login" ? "Login realizado." : "Cadastro criado.");
    } catch (error) {
      setError((error as Error).message);
    }
  }

  function logout() {
    localStorage.removeItem("mind_blog_token");
    localStorage.removeItem("mind_blog_user");
    setToken(null);
    setUser(null);
    setArticles([]);
    setSelectedArticleId(null);
    setNotice("");
    setError("");
  }

  function startCreate() {
    setIsWriting(true);
    setViewMode("reader");
    setArticleForm(emptyArticle);
  }

  function startEdit(article: Article) {
    setIsWriting(true);
    setViewMode("reader");
    setArticleForm({
      id: article.id,
      title: article.title,
      content: article.content,
      bannerUrl: article.bannerUrl ?? "",
      bannerFile: null
    });
  }

  async function loadArticles() {
    if (!token) {
      return;
    }

    const response = await api.listArticles(token);
      setArticles(response.articles);
      setSelectedArticleId((current) => current ?? response.articles[0]?.id ?? null);
  }

  function replaceArticle(article: Article) {
    setArticles((current) => current.map((item) => (item.id === article.id ? article : item)));
  }

  async function reactToArticle(type: ReactionType) {
    if (!token || !selectedArticle) {
      return;
    }

    try {
      const response = await api.reactToArticle(token, selectedArticle.id, type);
      replaceArticle(response.article);
    } catch (error) {
      setError((error as Error).message);
    }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !selectedArticle) {
      return;
    }

    try {
      const response = await api.createComment(token, selectedArticle.id, commentText);
      setComments(response.comments);
      setCommentText("");
      setNotice("Comentário publicado.");
    } catch (error) {
      setError((error as Error).message);
    }
  }

  async function deleteComment(comment: Comment) {
    if (!token || !selectedArticle) {
      return;
    }

    const confirmed = window.confirm("Remover este comentário?");

    if (!confirmed) {
      return;
    }

    try {
      await api.deleteComment(token, selectedArticle.id, comment.id);
      const response = await api.listComments(token, selectedArticle.id);
      setComments(response.comments);
      setNotice("Comentário removido.");
    } catch (error) {
      setError((error as Error).message);
    }
  }

  async function reactToComment(comment: Comment, type: ReactionType) {
    if (!token || !selectedArticle) {
      return;
    }

    try {
      const response = await api.reactToComment(token, selectedArticle.id, comment.id, type);
      setComments(response.comments);
    } catch (error) {
      setError((error as Error).message);
    }
  }

  async function submitArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      return;
    }

    setError("");

    try {
      const bannerUrl = articleForm.bannerFile
        ? (await api.uploadBanner(token, articleForm.bannerFile)).bannerUrl
        : articleForm.bannerUrl;
      const payload = {
        title: articleForm.title,
        content: articleForm.content,
        bannerUrl
      };

      if (articleForm.id) {
        await api.updateArticle(token, articleForm.id, payload);
        setNotice("Artigo atualizado.");
      } else {
        const response = await api.createArticle(token, payload);
        setSelectedArticleId(response.article.id);
        setNotice("Artigo publicado.");
      }

      setIsWriting(false);
      setArticleForm(emptyArticle);
      await loadArticles();
    } catch (error) {
      setError((error as Error).message);
    }
  }

  async function deleteArticle(article: Article) {
    if (!token) {
      return;
    }

    const confirmed = window.confirm(`Remover "${article.title}"?`);

    if (!confirmed) {
      return;
    }

    try {
      await api.deleteArticle(token, article.id);
      setNotice("Artigo removido.");
      setSelectedArticleId(null);
      await loadArticles();
    } catch (error) {
      setError((error as Error).message);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      return;
    }

    setError("");

    try {
      const avatarUrl = profileForm.avatarFile
        ? (await api.uploadAvatar(token, profileForm.avatarFile)).avatarUrl
        : profileForm.avatarUrl;
      const response = await api.updateProfile(token, {
        name: profileForm.name,
        email: profileForm.email,
        bio: profileForm.bio,
        avatarUrl
      });

      if (profileForm.currentPassword || profileForm.newPassword) {
        await api.updatePassword(token, profileForm.currentPassword, profileForm.newPassword);
      }

      persistAuth(response.token, response.user);
      setProfileForm((current) => ({ ...current, currentPassword: "", newPassword: "" }));
      setIsProfileOpen(false);
      setNotice("Perfil atualizado.");
    } catch (error) {
      setError((error as Error).message);
    }
  }

  async function deleteAccount() {
    if (!token) {
      return;
    }

    const confirmed = window.confirm(
      "Excluir sua conta permanentemente? Seus artigos também serão removidos."
    );

    if (!confirmed) {
      return;
    }

    try {
      await api.deleteAccount(token);
      logout();
    } catch (error) {
      setError((error as Error).message);
    }
  }

  async function openPublicProfile(profileUser: User) {
    if (!token) {
      return;
    }

    try {
      const response = await api.getPublicProfile(token, profileUser.id);
      setPublicProfile(response.profile);
    } catch (error) {
      setError((error as Error).message);
    }
  }

  if (!token || !user) {
    return (
      <main className="auth-page">
        <section className="auth-panel">
          <div>
            <p className="eyebrow">Mind Group</p>
            <h1>Blog editorial</h1>
            <p className="muted">Acesse sua conta para publicar, editar e organizar artigos.</p>
          </div>

          <div className="auth-tabs" role="tablist">
            <button
              className={authMode === "login" ? "active" : ""}
              type="button"
              onClick={() => setAuthMode("login")}
            >
              Login
            </button>
            <button
              className={authMode === "register" ? "active" : ""}
              type="button"
              onClick={() => setAuthMode("register")}
            >
              Cadastro
            </button>
          </div>

          <form onSubmit={handleAuth} className="stack">
            {authMode === "register" && (
              <label>
                Nome
                <input
                  value={authForm.name}
                  onChange={(event) => setAuthForm({ ...authForm, name: event.target.value })}
                  required
                />
              </label>
            )}
            <label>
              Email
              <input
                type="email"
                value={authForm.email}
                onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })}
                required
              />
            </label>
            <label>
              Senha
              <input
                type="password"
                value={authForm.password}
                onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })}
                minLength={6}
                required
              />
            </label>

            {error && <p className="alert">{error}</p>}
            <button className="primary-button" type="submit">
              {authMode === "login" ? "Entrar" : "Criar conta"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <header className="brand">
          <div>
            <p className="eyebrow">Mind Group</p>
            <h1>Blog</h1>
          </div>
          <button className="icon-button sidebar-logout" type="button" onClick={logout} title="Sair">
            <LogOut size={18} />
          </button>
        </header>

        <button className="primary-button" type="button" onClick={startCreate}>
          <Plus size={18} />
          Novo artigo
        </button>

        <nav className="article-list" aria-label="Artigos">
          {articles.map((article) => (
            <button
              key={article.id}
              className={selectedArticle?.id === article.id ? "article-item active" : "article-item"}
              type="button"
              onClick={() => {
                setSelectedArticleId(article.id);
                setViewMode("reader");
                setIsWriting(false);
              }}
            >
              <strong>{article.title}</strong>
              <span>{article.author.name}</span>
            </button>
          ))}
          {articles.length === 0 && <p className="empty">Nenhum artigo publicado ainda.</p>}
        </nav>
      </aside>

      <section className="content">
        <header className="topbar">
          <div>
            <span>Olá, {user.name}</span>
            <strong>
              {viewMode === "all"
                ? "Todos os artigos"
                : viewMode === "dashboard"
                  ? "Dashboard"
                  : `${articles.length} artigos publicados`}
            </strong>
          </div>

          <div className="top-actions">
            {notice && <p className="notice">{notice}</p>}
            <button
              className={viewMode === "dashboard" ? "nav-button active" : "nav-button"}
              type="button"
              onClick={() => {
                setViewMode("dashboard");
                setIsWriting(false);
              }}
            >
              <TrendingUp size={17} />
              Dashboard
            </button>
            <button
              className={viewMode === "all" ? "nav-button active" : "nav-button"}
              type="button"
              onClick={() => {
                setViewMode("all");
                setIsWriting(false);
              }}
            >
              <Grid3X3 size={17} />
              Artigos
            </button>
            <button
              className="icon-button"
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              title={theme === "dark" ? "Tema claro" : "Tema escuro"}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <div className="notification-wrap">
              <button
                className="icon-button"
                type="button"
                onClick={() => {
                  setIsNotificationsOpen(!isNotificationsOpen);
                  markNotificationsSeen();
                }}
                title="Notificações"
              >
                <Bell size={18} />
                {unreadArticles.length > 0 && <span className="badge">{unreadArticles.length}</span>}
              </button>
              {isNotificationsOpen && (
                <div className="popover">
                  <strong>Notificações</strong>
                  {recentArticles.length > 0 ? (
                    recentArticles.map((article) => (
                      <button
                        key={article.id}
                        type="button"
                        onClick={() => {
                          setSelectedArticleId(article.id);
                          setIsNotificationsOpen(false);
                          setIsWriting(false);
                        }}
                      >
                        <span>Novo artigo</span>
                        <b>{article.title}</b>
                        <small>Por {article.author.name}</small>
                      </button>
                    ))
                  ) : (
                    <p className="empty">Nada novo por enquanto.</p>
                  )}
                </div>
              )}
            </div>
            <button className="avatar-button" type="button" onClick={() => setIsProfileOpen(true)}>
              {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <span>{initials(user.name)}</span>}
            </button>
          </div>
        </header>

        {error && <p className="alert">{error}</p>}

        {viewMode === "dashboard" && !isWriting ? (
          <section className="dashboard-view">
            <div className="dashboard-heading">
              <div>
                <h2>Dashboard</h2>
                <p>Bem-vindo de volta, {user.name}!</p>
              </div>
              <div className="dashboard-actions">
                <button className="nav-button" type="button" onClick={() => setIsProfileOpen(true)}>
                  <Settings size={17} />
                  Configurações
                </button>
                <button className="primary-button" type="button" onClick={startCreate}>
                  <Plus size={18} />
                  Novo artigo
                </button>
              </div>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <span>Total de Artigos</span>
                <strong>{dashboardStats.totalArticles}</strong>
                <FileText size={20} />
              </div>
              <div className="stat-card">
                <span>Engajamento</span>
                <strong>{dashboardStats.engagement}</strong>
                <MessageCircle size={20} />
              </div>
              <div className="stat-card">
                <span>Curtidas</span>
                <strong>{dashboardStats.likes}</strong>
                <Heart size={20} />
              </div>
              <div className="stat-card">
                <span>Tempo médio de leitura</span>
                <strong>{dashboardStats.averageReadTime} min</strong>
                <Clock size={20} />
              </div>
            </div>

            <div className="dashboard-grid">
              <section className="dashboard-panel">
                <h3>Meus Artigos</h3>
                <div className="my-articles-list">
                  {myArticles.map((article) => (
                    <article className="my-article-row" key={article.id}>
                      {article.bannerUrl ? (
                        <img src={article.bannerUrl} alt="" />
                      ) : (
                        <div className="mini-placeholder">Mind</div>
                      )}
                      <div>
                        <strong>{article.title}</strong>
                        <p>{article.content}</p>
                        <footer>
                          <span>{new Intl.DateTimeFormat("pt-BR").format(new Date(article.updatedAt))}</span>
                          <span>
                            <MessageCircle size={14} />
                            {selectedArticle?.id === article.id ? comments.length : 0}
                          </span>
                          <span>
                            <Heart size={14} />
                            {article.likesCount}
                          </span>
                        </footer>
                      </div>
                      <div className="row-actions">
                        <button className="nav-button" type="button" onClick={() => startEdit(article)}>
                          <Edit3 size={15} />
                          Editar
                        </button>
                        <button className="danger-button small" type="button" onClick={() => deleteArticle(article)}>
                          <Trash2 size={15} />
                          Excluir
                        </button>
                      </div>
                    </article>
                  ))}
                  {myArticles.length === 0 && <p className="empty">Você ainda não publicou artigos.</p>}
                </div>
              </section>

              <section className="dashboard-panel">
                <h3>Atividade Recente</h3>
                <div className="activity-list">
                  {recentArticles.map((article) => (
                    <button
                      className="activity-item"
                      key={article.id}
                      type="button"
                      onClick={() => {
                        setSelectedArticleId(article.id);
                        setViewMode("reader");
                      }}
                    >
                      <div className="activity-avatar">
                        {article.author.avatarUrl ? (
                          <img src={article.author.avatarUrl} alt="" />
                        ) : (
                          <span>{initials(article.author.name)}</span>
                        )}
                      </div>
                      <div>
                        <p>
                          <strong>{article.author.name}</strong> publicou
                        </p>
                        <span>{article.title}</span>
                        <small>{new Intl.DateTimeFormat("pt-BR").format(new Date(article.updatedAt))}</small>
                      </div>
                    </button>
                  ))}
                  {recentArticles.length === 0 && <p className="empty">Nenhuma atividade recente.</p>}
                </div>
              </section>
            </div>
          </section>
        ) : viewMode === "all" && !isWriting ? (
          <section className="all-articles">
            <div className="page-heading">
              <div>
                <h2>Todos os Artigos</h2>
                <p>Explore nossa coleção completa de publicações.</p>
              </div>
              <button className="primary-button" type="button" onClick={startCreate}>
                <Plus size={18} />
                Novo artigo
              </button>
            </div>

            <div className="article-tools">
              <label className="search-box">
                <Search size={16} />
                <input
                  value={articleSearch}
                  onChange={(event) => setArticleSearch(event.target.value)}
                  placeholder="Buscar artigos..."
                />
              </label>
              <label className="filter-box">
                <ListFilter size={16} />
                <select
                  value={articleFilter}
                  onChange={(event) => setArticleFilter(event.target.value)}
                >
                  {articleFilterOptions.map((option) => (
                    <option key={option} value={option}>
                      {option === "Todos" ? "Todos os autores" : option}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="article-grid">
              {filteredArticles.map((article) => (
                <button
                  className="article-card"
                  key={article.id}
                  type="button"
                  onClick={() => {
                    setSelectedArticleId(article.id);
                    setViewMode("reader");
                    setIsWriting(false);
                  }}
                >
                  {article.bannerUrl ? (
                    <img src={article.bannerUrl} alt="" />
                  ) : (
                    <div className="card-placeholder">Mind Group</div>
                  )}
                  <div className="card-body">
                    <div className="card-meta">
                      <span>Desenvolvimento web</span>
                      <time>{new Intl.DateTimeFormat("pt-BR").format(new Date(article.updatedAt))}</time>
                    </div>
                    <h3>{article.title}</h3>
                    <p>{article.content}</p>
                    <footer>
                      <span>{article.author.name}</span>
                      <span>
                        <ThumbsUp size={14} />
                        {article.likesCount}
                      </span>
                      <span>
                        <ThumbsDown size={14} />
                        {article.dislikesCount}
                      </span>
                    </footer>
                  </div>
                </button>
              ))}
              {filteredArticles.length === 0 && <p className="empty">Nenhum artigo encontrado.</p>}
            </div>
          </section>
        ) : isWriting ? (
          <form className="editor" onSubmit={submitArticle}>
            <div className="editor-toolbar">
              <h2>{articleForm.id ? "Editar artigo" : "Novo artigo"}</h2>
              <button className="icon-button" type="button" onClick={() => setIsWriting(false)}>
                <X size={18} />
              </button>
            </div>
            <label>
              Título
              <input
                value={articleForm.title}
                onChange={(event) => setArticleForm({ ...articleForm, title: event.target.value })}
                required
              />
            </label>
            <label>
              Imagem banner
              <input
                type="file"
                accept="image/*"
                onChange={(event) =>
                  setArticleForm({
                    ...articleForm,
                    bannerFile: event.target.files?.[0] ?? null
                  })
                }
              />
            </label>
            {articleForm.bannerUrl && (
              <p className="file-hint">Imagem atual preservada se nenhum arquivo novo for enviado.</p>
            )}
            <label>
              Conteúdo
              <textarea
                value={articleForm.content}
                onChange={(event) =>
                  setArticleForm({ ...articleForm, content: event.target.value })
                }
                required
              />
            </label>
            <button className="primary-button" type="submit">
              <Save size={18} />
              Salvar artigo
            </button>
          </form>
        ) : selectedArticle ? (
          <article className="article-view">
            {selectedArticle.bannerUrl && (
              <img src={selectedArticle.bannerUrl} alt="" className="article-banner" />
            )}
            <div className="article-heading">
              <div>
                <p className="eyebrow">
                  {new Intl.DateTimeFormat("pt-BR").format(new Date(selectedArticle.updatedAt))}
                </p>
                <h2>{selectedArticle.title}</h2>
                <button
                  className="author-link"
                  type="button"
                  onClick={() => openPublicProfile(selectedArticle.author)}
                >
                  Por {selectedArticle.author.name}
                </button>
              </div>
              {selectedArticle.canManage && (
                <div className="actions">
                  <button
                    className="icon-button"
                    type="button"
                    onClick={() => startEdit(selectedArticle)}
                    title="Editar"
                  >
                    <Edit3 size={18} />
                  </button>
                  <button
                    className="icon-button danger"
                    type="button"
                    onClick={() => deleteArticle(selectedArticle)}
                    title="Remover"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              )}
            </div>
            <div className="reaction-row" aria-label="Reações do artigo">
              <button
                className={selectedArticle.currentUserReaction === "like" ? "reaction active" : "reaction"}
                type="button"
                onClick={() => reactToArticle("like")}
              >
                <ThumbsUp size={17} />
                {selectedArticle.likesCount}
              </button>
              <button
                className={
                  selectedArticle.currentUserReaction === "dislike" ? "reaction active" : "reaction"
                }
                type="button"
                onClick={() => reactToArticle("dislike")}
              >
                <ThumbsDown size={17} />
                {selectedArticle.dislikesCount}
              </button>
              <span>
                <MessageCircle size={17} />
                {comments.length} comentários
              </span>
            </div>
            <p className="article-body">{selectedArticle.content}</p>

            <section className="comments-section">
              <div className="section-heading">
                <h3>Comentários</h3>
                <span>{comments.length}</span>
              </div>

              <form className="comment-form" onSubmit={submitComment}>
                <textarea
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  placeholder="Escreva um comentário..."
                  required
                />
                <button className="primary-button" type="submit">
                  Comentar
                </button>
              </form>

              <div className="comment-list">
                {comments.map((comment) => (
                  <article className="comment-item" key={comment.id}>
                    <div className="comment-avatar">
                      {comment.author.avatarUrl ? (
                        <img src={comment.author.avatarUrl} alt="" />
                      ) : (
                        <span>{initials(comment.author.name)}</span>
                      )}
                    </div>
                    <div className="comment-content">
                      <header>
                        <div>
                          <button
                            className="author-link compact-author"
                            type="button"
                            onClick={() => openPublicProfile(comment.author)}
                          >
                            {comment.author.name}
                          </button>
                          <span>
                            {new Intl.DateTimeFormat("pt-BR").format(new Date(comment.createdAt))}
                          </span>
                        </div>
                        {comment.canDelete && (
                          <button
                            className="icon-button danger"
                            type="button"
                            onClick={() => deleteComment(comment)}
                            title="Remover comentário"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </header>
                      <p>{comment.content}</p>
                      <div className="reaction-row compact">
                        <button
                          className={comment.currentUserReaction === "like" ? "reaction active" : "reaction"}
                          type="button"
                          onClick={() => reactToComment(comment, "like")}
                        >
                          <ThumbsUp size={15} />
                          {comment.likesCount}
                        </button>
                        <button
                          className={
                            comment.currentUserReaction === "dislike" ? "reaction active" : "reaction"
                          }
                          type="button"
                          onClick={() => reactToComment(comment, "dislike")}
                        >
                          <ThumbsDown size={15} />
                          {comment.dislikesCount}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
                {comments.length === 0 && <p className="empty">Seja o primeiro a comentar.</p>}
              </div>
            </section>
          </article>
        ) : (
          <section className="blank-state">
            <h2>Comece pelo primeiro artigo</h2>
            <button className="primary-button" type="button" onClick={startCreate}>
              <Plus size={18} />
              Criar artigo
            </button>
          </section>
        )}

        <footer className="site-footer">
          <div className="footer-main">
            <div>
              <strong className="footer-logo">&lt;M/&gt;</strong>
              <p>Seu portal de tecnologia com artigos, tutoriais e novidades do mundo tech.</p>
            </div>
            <nav aria-label="Navegação do rodapé">
              <strong>Navegação</strong>
              <button type="button" onClick={() => setViewMode("reader")}>
                Home
              </button>
              <button type="button" onClick={() => setViewMode("all")}>
                Artigos
              </button>
              <button type="button" onClick={() => setViewMode("dashboard")}>
                Dashboard
              </button>
            </nav>
            <div className="footer-social">
              <strong>Redes Sociais</strong>
              <div>
                <a href="https://www.linkedin.com" target="_blank" rel="noreferrer" aria-label="LinkedIn">
                  <Linkedin size={18} />
                </a>
                <a href="https://github.com" target="_blank" rel="noreferrer" aria-label="GitHub">
                  <Github size={18} />
                </a>
                <a href="https://twitter.com" target="_blank" rel="noreferrer" aria-label="Twitter">
                  <Twitter size={18} />
                </a>
              </div>
            </div>
          </div>
          <p className="footer-copy">© 2025 TechBlog. Todos os direitos reservados.</p>
        </footer>
      </section>

      {isProfileOpen && (
        <div className="modal-backdrop">
          <form className="profile-modal" onSubmit={saveProfile}>
            <div className="editor-toolbar">
              <div>
                <p className="eyebrow">Perfil</p>
                <h2>Configurações do Perfil</h2>
              </div>
              <button className="icon-button" type="button" onClick={() => setIsProfileOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="profile-preview">
              <div className="profile-photo">
                {profileForm.avatarUrl ? (
                  <img src={profileForm.avatarUrl} alt="" />
                ) : (
                  <UserRound size={32} />
                )}
              </div>
              <label>
                Foto de perfil
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    setProfileForm({
                      ...profileForm,
                      avatarFile: event.target.files?.[0] ?? null
                    })
                  }
                />
              </label>
            </div>

            <label>
              Nome completo
              <input
                value={profileForm.name}
                onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })}
                required
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={profileForm.email}
                onChange={(event) => setProfileForm({ ...profileForm, email: event.target.value })}
                required
              />
            </label>
            <label>
              Bio
              <textarea
                className="bio-input"
                value={profileForm.bio}
                onChange={(event) => setProfileForm({ ...profileForm, bio: event.target.value })}
                maxLength={500}
              />
            </label>

            <div className="password-box">
              <h3>
                <KeyRound size={18} />
                Alterar senha
              </h3>
              <label>
                Senha atual
                <input
                  type="password"
                  value={profileForm.currentPassword}
                  onChange={(event) =>
                    setProfileForm({ ...profileForm, currentPassword: event.target.value })
                  }
                />
              </label>
              <label>
                Nova senha
                <input
                  type="password"
                  value={profileForm.newPassword}
                  onChange={(event) =>
                    setProfileForm({ ...profileForm, newPassword: event.target.value })
                  }
                  minLength={6}
                />
              </label>
            </div>

            <button className="primary-button" type="submit">
              <Save size={18} />
              Salvar alterações
            </button>

            <div className="danger-zone">
              <div>
                <h3>Excluir conta</h3>
                <p>Remove seu usuário e todos os artigos associados a ele.</p>
              </div>
              <button className="danger-button" type="button" onClick={deleteAccount}>
                <Trash2 size={18} />
                Excluir conta
              </button>
            </div>
          </form>
        </div>
      )}

      {publicProfile && (
        <div className="modal-backdrop">
          <section className="public-profile-modal">
            <div className="editor-toolbar">
              <div>
                <p className="eyebrow">Perfil público</p>
                <h2>{publicProfile.name}</h2>
              </div>
              <button className="icon-button" type="button" onClick={() => setPublicProfile(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="public-profile-head">
              <div className="profile-photo round">
                {publicProfile.avatarUrl ? (
                  <img src={publicProfile.avatarUrl} alt="" />
                ) : (
                  <span>{initials(publicProfile.name)}</span>
                )}
              </div>
              <div>
                <strong>{publicProfile.name}</strong>
                <span>{publicProfile.email}</span>
              </div>
            </div>

            <div className="public-bio">
              <h3>Bio</h3>
              <p>{publicProfile.bio || "Este usuário ainda não adicionou uma bio."}</p>
            </div>

            <div className="profile-stats">
              <div>
                <strong>{publicProfile.articlesCount}</strong>
                <span>artigos publicados</span>
              </div>
              <div>
                <strong>{publicProfile.likesGivenCount}</strong>
                <span>curtidas dadas</span>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
