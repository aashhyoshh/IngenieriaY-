import React, {
  useState,
  useEffect,
  lazy,
  Suspense,
  createContext,
  useContext,
  useMemo,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  useNavigate,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  Menu,
  X,
  Plus,
  Search,
  BookOpen,
  Bookmark,
  Users,
  MessageSquare,
  LayoutDashboard,
  UploadCloud,
  Settings,
  LogOut,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Trash2,
  FileText,
  Maximize,
  Sparkles,
  Cpu,
  Leaf,
  FlaskConical,
  Layers,
  Globe,
  ExternalLink,
  CircleUser,
  Sun,
  Moon,
  Heart,
  Share2,
} from "lucide-react";
import "./styles.css";
import { supabase, supabaseConfigured } from "./lib/supabase";
const PdfViewer = lazy(() => import("./PdfViewer"));
const Context = createContext();
const topics = [
  ["Tecnología", Cpu, "Lo que viene, hoy."],
  ["Sostenibilidad", Leaf, "Diseñar un mejor mañana."],
  ["Ciencia", FlaskConical, "Preguntas que abren caminos."],
  ["Diseño e innovación", Layers, "Otra forma de ver las cosas."],
];
function BrandLockup({ className = "" }) {
  return (
    <span
      className={`brand-lockup ${className}`.trim()}
      role="img"
      aria-label="Ingeniería y +"
    >
      <span className="brand-word">Ingeniería</span>
      <span className="brand-conjunction">y</span>
      <span className="brand-symbol">+</span>
    </span>
  );
}
function App() {
  const [session, setSession] = useState(null),
    [profile, setProfile] = useState(null),
    [role, setRole] = useState("reader"),
    [magazines, setMagazines] = useState([]),
    [comments, setComments] = useState([]),
    [likes, setLikes] = useState([]),
    [users, setUsers] = useState([]),
    [loading, setLoading] = useState(true),
    [backendError, setBackendError] = useState(""),
    [toast, setToast] = useState("");
  function notify(t) {
    setToast(t);
    setTimeout(() => setToast(""), 4500);
  }
  const user = useMemo(() => {
    if (!session?.user) return null;
    return {
      id: session.user.id,
      email: session.user.email || "",
      name:
        profile?.display_name ||
        session.user.user_metadata?.display_name ||
        session.user.email?.split("@")[0] ||
        "Lector",
      bio: profile?.bio || "",
      role,
    };
  }, [session, profile, role]);
  const isAdmin = role === "admin" && Boolean(session?.user);

  useEffect(() => {
    if (!supabaseConfigured) {
      setBackendError("Falta configurar Supabase para conectar cuentas y contenido.");
      setLoading(false);
      return undefined;
    }
    let alive = true;
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setBackendError("No se pudo comprobar la sesión de Supabase.");
        setSession(data?.session || null);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setBackendError("No se pudo comprobar la sesión de Supabase.");
        setLoading(false);
      });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setProfile(null);
      setRole("reader");
      if (!nextSession) {
        setLikes([]);
        setUsers([]);
      }
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabaseConfigured || loading) return;
    let alive = true;
    async function loadData() {
      const userId = session?.user?.id;
      setProfile(null);
      setRole("reader");
      setLikes([]);
      setUsers([]);
      setMagazines([]);
      setComments([]);
      const magazineQuery = supabase
        .from("magazines")
        .select("*")
        .order("published_at", { ascending: false, nullsFirst: false });
      const commentQuery = supabase
        .from("comments")
        .select("*")
        .order("created_at", { ascending: false });
      const [magazineResult, commentResult] = await Promise.all([
        magazineQuery,
        commentQuery,
      ]);
      if (!alive) return;
      if (magazineResult.error || commentResult.error) {
        setBackendError(
          "No se pudo leer Supabase. Comprueba que la migración esté aplicada y la clave configurada.",
        );
      } else {
        setBackendError("");
        setMagazines(magazineResult.data || []);
        setComments(commentResult.data || []);
      }
      if (!userId) return;
      const [profileResult, roleResult] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId).maybeSingle(),
      ]);
      if (!alive) return;
      if (profileResult.error || roleResult.error) {
        setBackendError(
          "La sesión existe, pero falta aplicar el esquema de perfiles y roles de Supabase.",
        );
        return;
      }
      setProfile(profileResult.data);
      const currentRole = roleResult.data?.role || "reader";
      setRole(currentRole);
      const likesResult = await supabase
        .from("magazine_likes")
        .select("magazine_id")
        .eq("user_id", userId);
      if (!alive) return;
      if (!likesResult.error)
        setLikes((likesResult.data || []).map((like) => like.magazine_id));
      else setBackendError("No se pudieron cargar los me gusta de esta cuenta.");
      if (currentRole === "admin") {
        const usersResult = await supabase
          .from("profiles")
          .select("id,email,display_name,role,created_at")
          .order("created_at", { ascending: false });
        if (alive && !usersResult.error) setUsers(usersResult.data || []);
        else if (alive) setBackendError("No se pudo cargar el directorio de cuentas.");
      } else {
        setUsers([]);
      }
    }
    loadData().catch(() => {
      if (alive)
        setBackendError("No se pudo conectar con Supabase. Inténtalo de nuevo más tarde.");
    });
    return () => {
      alive = false;
    };
  }, [session, loading]);

  async function refreshContent() {
    if (!supabaseConfigured) return;
    const [magazineResult, commentResult] = await Promise.all([
      supabase
        .from("magazines")
        .select("*")
        .order("published_at", { ascending: false, nullsFirst: false }),
      supabase.from("comments").select("*").order("created_at", { ascending: false }),
    ]);
    if (magazineResult.error || commentResult.error)
      throw magazineResult.error || commentResult.error;
    setMagazines(magazineResult.data || []);
    setComments(commentResult.data || []);
  }

  async function createComment(body, magazineId = null) {
    const { error } = await supabase
      .from("comments")
      .insert({ body: body.trim(), magazine_id: magazineId });
    if (error) throw error;
    await refreshContent();
  }
  async function removeComment(id) {
    const { error } = await supabase.from("comments").delete().eq("id", id);
    if (error) throw error;
    await refreshContent();
  }
  async function toggleLike(magazineId) {
    const liked = likes.includes(magazineId);
    const request = liked
      ? supabase
          .from("magazine_likes")
          .delete()
          .eq("user_id", user.id)
          .eq("magazine_id", magazineId)
      : supabase
          .from("magazine_likes")
          .insert({ user_id: user.id, magazine_id: magazineId });
    const { error } = await request;
    if (error) throw error;
    setLikes(liked ? likes.filter((id) => id !== magazineId) : [...likes, magazineId]);
  }
  async function updateProfile(displayName, bio) {
    const { data, error } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim(), bio: bio.trim() })
      .eq("id", user.id)
      .select("*")
      .single();
    if (error) throw error;
    setProfile(data);
  }
  return (
    <Context.Provider
      value={{
        user,
        session,
        profile,
        role,
        isAdmin,
        loading,
        backendError,
        magazines,
        comments,
        likes,
        users,
        notify,
        refreshContent,
        createComment,
        removeComment,
        toggleLike,
        updateProfile,
      }}
    >
      <BrowserRouter>
        <ScrollReset />
        <Header />
        <main id="main">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/revistas" element={<Catalog />} />
            <Route path="/revistas/:id" element={<Reader />} />
            <Route path="/lector" element={<Reader />} />
            <Route path="/comunidad" element={<Community />} />
            <Route path="/nosotros" element={<About />} />
            <Route path="/acceso" element={<Login />} />
            <Route path="/perfil" element={<Profile />} />
            <Route path="/admin/*" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
        {toast && (
          <div className="toast" role="status">
            <Check size={19} />
            {toast}
          </div>
        )}
      </BrowserRouter>
    </Context.Provider>
  );
}
function Header() {
  const [open, setOpen] = useState(false),
    { user } = useContext(Context);
  return (
    <>
      <a className="skip" href="#main">
        Saltar al contenido
      </a>
      <header>
        <Link to="/" className="brand" aria-label="Ingeniería y +, inicio">
          <BrandLockup />
        </Link>
        <nav
          aria-label="Navegación principal"
          id="main-navigation"
          className={open ? "open" : ""}
          onClick={() => setOpen(false)}
        >
          {[
            ["/", "Inicio"],
            ["/revistas", "Revistas"],
            ["/comunidad", "Comunidad"],
            ["/nosotros", "Nosotros"],
          ].map(([p, t]) => (
            <NavLink key={p} to={p} end={p === "/"}>
              {t}
            </NavLink>
          ))}
        </nav>
        <Link className="account" aria-label={user ? "Mi perfil" : "Mi cuenta"} to={user ? "/perfil" : "/acceso"}>
          <CircleUser size={18} />
          <span>{user ? user.name.split(" ")[0] : "Mi cuenta"}</span>
        </Link>
        <button
          className="mobile-toggle icon-btn"
          aria-expanded={open}
          aria-controls="main-navigation"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </header>
    </>
  );
}
function Home() {
  return (
    <>
      <section className="hero shell">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="tiny-square" /> UNA REVISTA. MUCHAS PERSPECTIVAS.
          </div>
          <h1>
            Las ideas
            <br />
            no tienen
            <br />
            <em>límites.</em>
            <span className="asterisk">✳</span>
          </h1>
          <p>
            Ingeniería, ciencia y creatividad en un mismo lugar.
            <br className="desktop" /> Una nueva forma de entender lo que nos
            mueve
            <br className="desktop" /> y de imaginar lo que sigue.
          </p>
          <div className="hero-actions">
            <Link className="btn primary" to="/revistas">
              Explorar revistas <BookOpen size={18} />
            </Link>
            <Link className="text-link" to="/nosotros">
              Conoce el proyecto <Plus size={16} />
            </Link>
          </div>
          <div className="hero-foot">
            <span>HECHA PARA MENTES CURIOSAS</span>
            <span>EST. 2026</span>
          </div>
        </div>
        <div
          className="hero-art"
          role="img"
          aria-label="Composición editorial de Ingeniería y + con una y, un signo más y órbitas"
        >
          <div className="art-top">
            <span>
              IDEAS EN
              <br />
              CONSTANTE MOVIMIENTO.
            </span>
            <span>
              <BrandLockup className="art-brand" />
              <br />TODO LO DEMÁS
            </span>
          </div>
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="orbit orbit-three" />
          <div className="giant-y">y</div>
          <div className="giant-plus" aria-hidden="true">
            +
          </div>
          <div className="art-sticker">
            EL FUTURO
            <br />
            SE CUESTIONA.
            <br />
            <strong>Y SE CONSTRUYE.</strong>
          </div>
          <div className="art-bottom">
            <span>CIENCIA / CULTURA / INNOVACIÓN</span>
            <span>✳</span>
          </div>
        </div>
      </section>
      <div className="ticker" aria-hidden="true">
        <span>INGENIERÍA</span>✳<span>IDEAS QUE CONECTAN</span>✳
        <span>CIENCIA</span>✳<span>PENSAR DIFERENTE</span>✳
        <span>INNOVACIÓN</span>✳
      </div>
      <section className="shell section">
        <div className="section-head">
          <div>
            <div className="eyebrow">EL SIGUIENTE CAPÍTULO</div>
            <h2>
              Una revista.
              <br />
              <span>Infinitas posibilidades.</span>
            </h2>
          </div>
          <Link className="text-link" to="/revistas">
            Ver todas las revistas <Plus size={18} />
          </Link>
        </div>
        <div className="launch-panel">
          <div className="launch-visual">
            <div className="paper-sheet">
              <BrandLockup className="paper-brand" />
              <div className="paper-lines" />
              <b>
                TODO
                <br />
                EMPIEZA
                <br />
                CON UNA
                <br />
                <em>IDEA.</em>
              </b>
              <small>UN NUEVO ESPACIO PARA EXPLORAR</small>
            </div>
            <div className="launch-tag">PRÓXIMAMENTE</div>
          </div>
          <div className="launch-copy">
            <span className="pill">ESTAMOS PREPARANDO ALGO NUEVO</span>
            <h3>
              Las buenas ideas
              <br />
              merecen su espacio.
            </h3>
            <p>
              Nuestra primera edición está en camino. Aquí encontrarás las
              revistas publicadas por el equipo editorial, listas para leer a tu
              ritmo y desde cualquier lugar.
            </p>
            <Link className="btn light" to="/revistas">
              Conocer la biblioteca <BookOpen size={18} />
            </Link>
            <small>
              Sin ediciones publicadas todavía. La curiosidad ya está aquí.
            </small>
          </div>
        </div>
      </section>
      <section className="shell section">
        <div className="section-head">
          <div>
            <div className="eyebrow">CONECTA LOS PUNTOS</div>
            <h2>
              Hay mucho por <em>descubrir.</em>
            </h2>
          </div>
          <p>
            Distintas disciplinas.
            <br />
            Una misma curiosidad.
          </p>
        </div>
        <div className="topic-grid">
          {topics.map(([n, Icon, d]) => (
            <Link
              key={n}
              to={"/revistas?tema=" + encodeURIComponent(n)}
              className="topic-card"
            >
              <Icon size={30} strokeWidth={1.3} />
              <div>
                <h3>{n}</h3>
                <p>{d}</p>
              </div>
              <Plus size={20} />
            </Link>
          ))}
        </div>
      </section>
      <section className="community-banner shell">
        <div className="community-symbol">✳</div>
        <div>
          <div className="eyebrow">LAS MEJORES IDEAS SE COMPARTEN</div>
          <h2>
            Tu perspectiva
            <br />
            también cuenta.
          </h2>
          <p>Un espacio para preguntar, conversar y construir ideas juntos.</p>
        </div>
        <Link to="/comunidad" className="btn dark">
          Explorar la comunidad <Users size={18} />
        </Link>
      </section>
    </>
  );
}
function PageTitle({ label, title, description }) {
  return (
    <div className="page-title">
      <div className="eyebrow">{label}</div>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}
function Empty({ icon: Icon = BookOpen, title, children, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon size={34} strokeWidth={1.3} />
      </div>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
function BackendNotice({ message }) {
  return (
    <div className="note backend-notice" role="status">
      <Settings size={20} />
      <p>{message}</p>
    </div>
  );
}
function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
function Catalog() {
  const { magazines, likes, user, toggleLike, notify, backendError } =
      useContext(Context),
    [topic, setTopic] = useState(
      new URLSearchParams(window.location.search).get("tema") || "Todas",
    ),
    [query, setQuery] = useState(""),
    [sort, setSort] = useState("recent");
  const visibleMagazines = magazines
    .filter((magazine) => topic === "Todas" || magazine.topic === topic)
    .filter((magazine) =>
      `${magazine.title} ${magazine.description} ${magazine.topic}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title, "es");
      const dateA = a.published_at || a.created_at;
      const dateB = b.published_at || b.created_at;
      return sort === "old"
        ? new Date(dateA) - new Date(dateB)
        : new Date(dateB) - new Date(dateA);
    });
  async function share(magazine) {
    const url = `${window.location.origin}/revistas/${magazine.id}`;
    try {
      if (navigator.share) await navigator.share({ title: magazine.title, url });
      else {
        await navigator.clipboard.writeText(url);
        notify("Enlace copiado para compartir");
      }
    } catch (error) {
      if (error.name !== "AbortError") notify("No se pudo compartir el enlace");
    }
  }
  return (
    <div className="shell inner">
      <PageTitle
        label="LA BIBLIOTECA"
        title={
          <>
            Ideas para leer.
            <br />
            <em>Mundos por descubrir.</em>
          </>
        }
        description="Explora nuestras ediciones y encuentra tu próxima gran idea."
      />
      <div className="catalog-tools">
        <label className="search">
          <Search size={20} />
          <input
            aria-label="Buscar revistas"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por título, tema o autor…"
          />
          {query && (
            <button
              className="icon-btn"
              aria-label="Limpiar búsqueda"
              onClick={() => setQuery("")}
            >
              <X size={16} />
            </button>
          )}
        </label>
        <div className="select-wrap">
          <SlidersHorizontal size={17} />
          <select
            aria-label="Ordenar revistas"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="recent">Más recientes</option>
            <option value="old">Más antiguas</option>
            <option value="title">Título A–Z</option>
          </select>
          <ChevronDown size={15} />
        </div>
      </div>
      <div className="filter-row">
        {["Todas", ...topics.map((t) => t[0])].map((t) => (
          <button
            key={t}
            className={topic === t ? "filter selected" : "filter"}
            aria-pressed={topic === t}
            onClick={() => setTopic(t)}
          >
            {t}
          </button>
        ))}
        <span>{visibleMagazines.length} ediciones</span>
      </div>
      {backendError && <BackendNotice message={backendError} />}
      {visibleMagazines.length ? (
        <div className="magazine-grid">
          {visibleMagazines.map((magazine) => (
            <article className="panel magazine-card" key={magazine.id}>
              <Link to={`/revistas/${magazine.id}`} className="magazine-cover">
                {magazine.cover_url ? (
                  <img src={magazine.cover_url} alt={`Portada: ${magazine.title}`} />
                ) : (
                  <div className="magazine-cover-placeholder">
                    <BrandLockup />
                    <span>{magazine.topic}</span>
                    <strong>{magazine.title}</strong>
                  </div>
                )}
              </Link>
              <div className="magazine-card-copy">
                <span className="pill">{magazine.topic}</span>
                <h2><Link to={`/revistas/${magazine.id}`}>{magazine.title}</Link></h2>
                <p>{magazine.description || "Una nueva edición de Ingeniería y +."}</p>
                <div className="magazine-actions">
                  <Link className="btn primary" to={`/revistas/${magazine.id}`}>
                    Leer edición <BookOpen size={17} />
                  </Link>
                  {user && (
                    <button
                      className={`icon-btn ${likes.includes(magazine.id) ? "liked" : ""}`}
                      aria-label={likes.includes(magazine.id) ? "Quitar me gusta" : "Dar me gusta"}
                      title={likes.includes(magazine.id) ? "Quitar me gusta" : "Dar me gusta"}
                      onClick={async () => {
                        try {
                          await toggleLike(magazine.id);
                        } catch {
                          notify("No se pudo guardar tu me gusta");
                        }
                      }}
                    >
                      <Heart size={18} fill={likes.includes(magazine.id) ? "currentColor" : "none"} />
                    </button>
                  )}
                  <button className="icon-btn" aria-label="Compartir edición" onClick={() => share(magazine)}>
                    <Share2 size={18} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty
          title={query ? "Aún no hay resultados" : "Las grandes ideas están en camino"}
        >
          {query
            ? `No hay ediciones para “${query}”.`
            : "Nuestro equipo editorial todavía no ha publicado una edición. Vuelve pronto para descubrirla aquí."}
        </Empty>
      )}
      {!backendError && !magazines.length && (
        <div className="note">
          <Sparkles size={20} />
          <div>
            <strong>Un espacio que está por comenzar</strong>
            <p>Cuando el equipo editorial publique una edición, aparecerá aquí para su lectura en línea.</p>
          </div>
        </div>
      )}
    </div>
  );
}
function Community() {
  const { user, comments, createComment, removeComment, notify, backendError } = useContext(Context),
    [text, setText] = useState(""),
    [sort, setSort] = useState("recent"),
    [submitting, setSubmitting] = useState(false);
  const communityComments = comments.filter((comment) => !comment.magazine_id);
  async function submit(e) {
    e.preventDefault();
    if (!text.trim() || submitting) return;
    setSubmitting(true);
    try {
      await createComment(text);
      setText("");
      notify("Comentario publicado");
    } catch {
      notify("No se pudo publicar el comentario");
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <div className="shell inner">
      <PageTitle
        label="LA COMUNIDAD"
        title={
          <>
            Las ideas crecen
            <br />
            <em>cuando se comparten.</em>
          </>
        }
        description="Preguntas, perspectivas y conversaciones que nos llevan más lejos."
      />
      <div className="two-column">
        <section>
          <div className="panel composer">
            <h3>Abre una conversación</h3>
            <p>¿Qué tema te gustaría explorar en la revista?</p>
            {user ? (
              <form onSubmit={submit}>
                <label className="sr-only" htmlFor="comment">
                  Tu comentario
                </label>
                <textarea
                  id="comment"
                  maxLength={1500}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Comparte tu perspectiva…"
                  required
                />
                <div className="composer-bottom">
                  <small>
                    {text.length}/1500 · Se publicará en la comunidad
                  </small>
                  <button className="btn primary" disabled={!text.trim() || submitting}>
                    Publicar comentario
                  </button>
                </div>
              </form>
            ) : (
              <Link className="btn primary" to="/acceso">
                Entrar para participar <CircleUser size={18} />
              </Link>
            )}
          </div>
          <div className="section-head compact">
            <h3>
              Conversaciones <span className="count">{communityComments.length}</span>
            </h3>
            <select
              aria-label="Ordenar comentarios"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="recent">Más recientes</option>
              <option value="old">Más antiguos</option>
            </select>
          </div>
          {!communityComments.length ? (
            <Empty icon={MessageSquare} title="La conversación empieza contigo">
              Todavía no hay comentarios. Comparte la primera idea y abre un
              nuevo punto de vista.
            </Empty>
          ) : (
            [...communityComments]
              .sort((a, b) =>
                sort === "recent"
                  ? b.created_at.localeCompare(a.created_at)
                  : a.created_at.localeCompare(b.created_at),
              )
              .map((c) => (
                <article className="panel comment" key={c.id}>
                  <div className="avatar">{(c.author_name || "L")[0].toUpperCase()}</div>
                  <div>
                    <strong>{c.author_name}</strong>
                    <small>
                      {new Date(c.created_at).toLocaleDateString("es-MX", {
                        day: "numeric",
                        month: "long",
                      })}
                    </small>
                    <p>{c.body}</p>
                  </div>
                  {user?.id === c.author_id && (
                    <button
                      className="icon-btn"
                      aria-label="Eliminar mi comentario"
                      onClick={async () => {
                        try {
                          await removeComment(c.id);
                          notify("Comentario eliminado");
                        } catch {
                          notify("No se pudo eliminar el comentario");
                        }
                      }}
                    >
                      <Trash2 size={17} />
                    </button>
                  )}
                </article>
              ))
          )}
        </section>
        <aside>
          <div className="panel community-guide">
            <Users size={28} />
            <h3>La curiosidad nos une.</h3>
            <p>Este espacio se construye entre todos.</p>
            <ul>
              <li>Comparte ideas con respeto.</li>
              <li>Cuestiona las ideas, cuida a las personas.</li>
              <li>Aporta contexto y fuentes cuando puedas.</li>
              <li>Mantén viva la curiosidad.</li>
            </ul>
          </div>
          <div className="note stacked">
            <span className="eyebrow">CONVERSACIÓN ABIERTA</span>
            <p>Los comentarios publicados se comparten con la comunidad. Las cuentas autenticadas pueden participar y eliminar sus propios comentarios.</p>
          </div>
          {backendError && <BackendNotice message={backendError} />}
        </aside>
      </div>
    </div>
  );
}
function Login() {
  const { notify, backendError, loading } = useContext(Context),
    nav = useNavigate(),
    [mode, setMode] = useState("signin"),
    [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (!supabaseConfigured || busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() } },
        });
        if (error) throw error;
        if (data.session) nav("/perfil");
        else setMessage("Cuenta creada. Revisa tu correo para confirmar el registro y después inicia sesión.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        nav("/perfil");
      }
    } catch (error) {
      setMessage(
        error.message === "Invalid login credentials"
          ? "El correo o la contraseña no coinciden."
          : error.message || "No se pudo completar la autenticación.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="shell auth-layout">
      <div>
        <div className="eyebrow">UN ESPACIO PARA TI</div>
        <h1>
          La siguiente
          <br />
          gran idea
          <br />
          podría ser <em>tuya.</em>
        </h1>
        <p>
          Guarda tus lecturas, comparte tus preguntas
          <br />y conecta con otras perspectivas.
        </p>
        <div className="auth-star">✳</div>
      </div>
      <form
        className="panel auth-form"
        onSubmit={submit}
      >
        <span className="pill">CUENTA DE INGENIERÍA Y +</span>
        <h2>{mode === "signup" ? "Crea tu cuenta." : "Entra a la comunidad."}</h2>
        <p>{mode === "signup" ? "Tu cuenta nueva tendrá permisos de lector." : "Accede a tus lecturas y conversaciones."}</p>
        {mode === "signup" && <label>
          Tu nombre
          <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="¿Cómo te llamas?" pattern=".*\S.*" />
        </label>}
        <label>
          Correo electrónico
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="tu@correo.com"
          />
        </label>
        <label>
          Contraseña
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder="Al menos 8 caracteres" />
        </label>
        <button className="btn primary" disabled={!supabaseConfigured || busy || loading}>
          {busy ? "Conectando…" : mode === "signup" ? "Crear cuenta" : "Iniciar sesión"} <Plus size={18} />
        </button>
        {message && <p className={message.includes("Cuenta creada") ? "form-note" : "error"} role="status">{message}</p>}
        {backendError && <BackendNotice message={backendError} />}
        <button type="button" className="text-link auth-switch" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setMessage(""); }}>
          {mode === "signup" ? "¿Ya tienes cuenta? Inicia sesión" : "¿Primera vez? Crea una cuenta"}
        </button>
      </form>
    </div>
  );
}
function Profile() {
  const { user, comments, magazines, likes, updateProfile, notify, backendError } = useContext(Context),
    [tab, setTab] = useState("saved"),
    [saving, setSaving] = useState(false),
    nav = useNavigate();
  if (!user)
    return (
      <div className="shell inner">
        <Empty
          icon={CircleUser}
          title="Tu espacio te espera"
          action={
            <Link className="btn primary" to="/acceso">
              Iniciar sesión o crear cuenta
            </Link>
          }
        >
          Entra para explorar tu perfil y tu biblioteca personal.
        </Empty>
      </div>
    );
  return (
    <div className="shell inner">
      <PageTitle
        label="MI ESPACIO"
        title={
          <>
            Hola, <em>{user.name.split(" ")[0]}.</em>
          </>
        }
        description="Tu curiosidad, tus lecturas y tus conversaciones."
      />
      <div className="two-column">
        <section>
          <div className="filter-row">
            {[
              ["saved", "Mis me gusta"],
              ["comments", "Mis comentarios"],
              ["settings", "Editar perfil"],
            ].map(([id, t]) => (
              <button
                key={id}
                className={"filter " + (tab === id ? "selected" : "")}
                onClick={() => setTab(id)}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === "saved" && (
            likes.length ? (
              <div className="magazine-grid">
                {magazines.filter((magazine) => likes.includes(magazine.id)).map((magazine) => (
                  <article className="panel magazine-card" key={magazine.id}>
                    <Link to={`/revistas/${magazine.id}`} className="magazine-cover">
                      {magazine.cover_url ? <img src={magazine.cover_url} alt={`Portada: ${magazine.title}`} /> : <div className="magazine-cover-placeholder"><BrandLockup /><strong>{magazine.title}</strong></div>}
                    </Link>
                    <div className="magazine-card-copy"><h3>{magazine.title}</h3><Link className="text-link" to={`/revistas/${magazine.id}`}>Leer edición <BookOpen size={16} /></Link></div>
                  </article>
                ))}
              </div>
            ) : <Empty icon={Bookmark} title="Tu próxima lectura te espera" action={<Link className="btn light" to="/revistas">Explorar revistas</Link>}>Pulsa el botón de me gusta en una edición para guardarla en tu espacio.</Empty>
          )}
          {tab === "comments" &&
            (comments.some((c) => c.author_id === user.id) ? (
              comments
                .filter((c) => c.author_id === user.id)
                .map((c) => (
                  <article key={c.id} className="panel">
                    <p>{c.body}</p>
                    <Link to="/comunidad" className="text-link">
                      Ver conversación
                    </Link>
                  </article>
                ))
            ) : (
              <Empty icon={MessageSquare} title="Todo empieza con una idea">
                Tus comentarios aparecerán aquí cuando participes en la
                comunidad.
              </Empty>
            ))}
          {tab === "settings" && (
            <form
              className="panel profile-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                setSaving(true);
                try {
                  await updateProfile(f.get("name"), f.get("bio"));
                  notify("Perfil actualizado");
                } catch {
                  notify("No se pudo guardar el perfil");
                } finally {
                  setSaving(false);
                }
              }}
            >
              <label>
                Nombre
                <input
                  name="name"
                  required
                  pattern=".*\S.*"
                  maxLength={60}
                  defaultValue={user.name}
                />
              </label>
              <label>
                Acerca de ti
                <textarea
                  name="bio"
                  maxLength={350}
                  defaultValue={user.bio}
                  placeholder="¿Qué despierta tu curiosidad?"
                />
              </label>
              <button className="btn primary" disabled={saving}>{saving ? "Guardando…" : "Guardar cambios"}</button>
            </form>
          )}
        </section>
        <aside className="panel profile-card">
          <div className="avatar large">{user.name[0].toUpperCase()}</div>
          <h3>{user.name}</h3>
          <p className="break">{user.email}</p>
          <span className="pill">{user.role === "admin" ? "ADMINISTRADOR" : "LECTOR"}</span>
          <p>{user.bio || "Una mente curiosa, muchas posibilidades."}</p>
          <button
            className="text-link"
            onClick={async () => {
              await supabase.auth.signOut();
              nav("/");
            }}
          >
            <LogOut size={17} /> Salir del perfil
          </button>
        </aside>
      </div>
      {backendError && <BackendNotice message={backendError} />}
    </div>
  );
}
function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const names = {
      "/": "Inicio",
      "/revistas": "Revistas",
      "/comunidad": "Comunidad",
      "/nosotros": "Nosotros",
      "/acceso": "Mi cuenta",
      "/perfil": "Mi perfil",
      "/admin": "Estudio editorial",
      "/lector": "Lector",
    };
    document.title =
      (names[pathname] || "Ingeniería y +") + " — Ingeniería y +";
  }, [pathname]);
  return null;
}
function Reader() {
  const { id } = useParams(),
    { magazines, likes, loading, isAdmin, user, toggleLike, notify, backendError } = useContext(Context),
    magazine = magazines.find((edition) => edition.id === id),
    [signedUrl, setSignedUrl] = useState(""),
    [readError, setReadError] = useState("");
  useEffect(() => {
    let alive = true;
    setSignedUrl("");
    setReadError("");
    if (!magazine || (!isAdmin && magazine.status !== "published")) return undefined;
    supabase.storage
      .from("magazine-pdfs")
      .createSignedUrl(magazine.pdf_path, 3600)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setReadError("No se pudo generar el acceso seguro a esta edición.");
        else setSignedUrl(data.signedUrl);
      })
      .catch(() => {
        if (alive) setReadError("No se pudo generar el acceso seguro a esta edición.");
      });
    return () => {
      alive = false;
    };
  }, [magazine, isAdmin]);
  return (
    <div className="reader">
      <div className="reader-toolbar">
        <Link to={isAdmin ? "/admin" : "/revistas"} className="text-link">
          <ChevronLeft size={18} />
          {isAdmin ? "Estudio editorial" : "Biblioteca"}
        </Link>
        <span>{magazine?.title || "Lector de revistas"}</span>
      </div>
      {magazine && signedUrl ? (
        <Suspense fallback={<div className="empty">Preparando el lector…</div>}>
          <PdfViewer
            draft={{ ...magazine, url: signedUrl }}
            isLiked={likes.includes(magazine.id)}
            onLike={async () => {
              if (!user) return notify("Inicia sesión para dar me gusta");
              try { await toggleLike(magazine.id); } catch { notify("No se pudo guardar tu me gusta"); }
            }}
            canLike={Boolean(user)}
          />
        </Suspense>
      ) : magazine && readError ? (
        <div className="shell"><Empty icon={BookOpen} title="No pudimos abrir la edición">{readError}</Empty></div>
      ) : loading || (magazine && !signedUrl) ? (
        <div className="shell"><Empty title="Preparando tu lectura">Comprobando el acceso seguro a la revista…</Empty></div>
      ) : (
        <div className="shell">
          <Empty
            icon={BookOpen}
            title="Cada gran lectura tiene un comienzo"
            action={
              <Link className="btn primary" to="/revistas">
                Volver a la biblioteca
              </Link>
            }
          >
            {backendError || "Esta edición no existe, aún no se ha publicado o no tienes permisos para leerla."}
          </Empty>
        </div>
      )}
      {magazine && <div className="shell magazine-discussion"><MagazineDiscussion magazineId={magazine.id} /></div>}
    </div>
  );
}
function MagazineDiscussion({ magazineId }) {
  const { user, comments, createComment, removeComment, notify } = useContext(Context);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const discussion = comments.filter((comment) => comment.magazine_id === magazineId);
  return (
    <section className="magazine-discussion-panel">
      <div className="section-head compact"><h2>Conversación sobre esta edición</h2><span className="count">{discussion.length}</span></div>
      {user ? (
        <form className="panel composer" onSubmit={async (event) => {
          event.preventDefault();
          if (!text.trim() || busy) return;
          setBusy(true);
          try { await createComment(text, magazineId); setText(""); notify("Comentario publicado"); }
          catch { notify("No se pudo publicar el comentario"); }
          finally { setBusy(false); }
        }}>
          <label className="sr-only" htmlFor="magazine-comment">Tu comentario</label>
          <textarea id="magazine-comment" maxLength={1500} value={text} onChange={(event) => setText(event.target.value)} placeholder="Comparte tu opinión sobre la edición…" required />
          <div className="composer-bottom"><small>{text.length}/1500</small><button className="btn primary" disabled={!text.trim() || busy}>{busy ? "Publicando…" : "Comentar"}</button></div>
        </form>
      ) : <div className="panel note"><p>Inicia sesión para comentar esta edición.</p><Link className="btn primary" to="/acceso">Iniciar sesión</Link></div>}
      {discussion.length ? discussion.map((comment) => (
        <article className="panel comment" key={comment.id}>
          <div className="avatar">{(comment.author_name || "L")[0].toUpperCase()}</div>
          <div><strong>{comment.author_name}</strong><small>{new Date(comment.created_at).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}{comment.status === "hidden" ? " · Oculto para otros lectores" : ""}</small><p>{comment.body}</p></div>
          {user?.id === comment.author_id && <button className="icon-btn" aria-label="Eliminar mi comentario" onClick={async () => { try { await removeComment(comment.id); notify("Comentario eliminado"); } catch { notify("No se pudo eliminar el comentario"); } }}><Trash2 size={17} /></button>}
        </article>
      )) : <Empty icon={MessageSquare} title="Sé el primero en comentar">Cuéntanos qué te pareció esta edición.</Empty>}
    </section>
  );
}
function Admin() {
  const {
    user,
    isAdmin,
    loading,
    magazines,
    comments,
    users,
    refreshContent,
    removeComment,
    notify,
    backendError,
  } = useContext(Context);
  const [tab, setTab] = useState("overview");
  const [form, setForm] = useState(false);
  const [file, setFile] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(e) {
    e.preventDefault();
    if (!file) return setError("Selecciona un archivo PDF.");
    if (file.type !== "application/pdf") return setError("Solo se admiten archivos PDF.");
    if (file.size > 50 * 1024 * 1024) return setError("El PDF debe pesar menos de 50 MB.");
    const formElement = e.currentTarget;
    const data = new FormData(formElement);
    const title = String(data.get("title") || "").trim();
    const status = String(data.get("status") || "draft");
    const path = user.id + "/" + crypto.randomUUID() + "-" + file.name.replace(/[^A-Za-z0-9._-]/g, "-");
    setBusy(true);
    setError("");
    try {
      const { error: uploadError } = await supabase.storage
        .from("magazine-pdfs")
        .upload(path, file, { contentType: "application/pdf", upsert: false });
      if (uploadError) throw uploadError;
      const { error: insertError } = await supabase.from("magazines").insert({
        title,
        slug: slugify(title) + "-" + crypto.randomUUID().slice(0, 8),
        description: String(data.get("description") || "").trim(),
        topic: String(data.get("topic") || "Ciencia"),
        issue_number: data.get("issue_number") ? Number(data.get("issue_number")) : null,
        cover_url: String(data.get("cover_url") || "").trim() || null,
        pdf_path: path,
        status,
        created_by: user.id,
        published_at: status === "published" ? new Date().toISOString() : null,
      });
      if (insertError) {
        await supabase.storage.from("magazine-pdfs").remove([path]);
        throw insertError;
      }
      await refreshContent();
      formElement.reset();
      setForm(false);
      setFile(null);
      notify("Edición guardada en Supabase");
    } catch (submitError) {
      setError(submitError.message || "No se pudo guardar la edición.");
    } finally {
      setBusy(false);
    }
  }

  async function saveMagazine(e, magazine) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const title = String(data.get("title") || "").trim();
    const status = String(data.get("status"));
    setBusy(true);
    setError("");
    try {
      const { error: updateError } = await supabase
        .from("magazines")
        .update({
          title,
          slug: slugify(title) + "-" + magazine.id.slice(0, 8),
          description: String(data.get("description") || "").trim(),
          topic: String(data.get("topic")),
          issue_number: data.get("issue_number") ? Number(data.get("issue_number")) : null,
          cover_url: String(data.get("cover_url") || "").trim() || null,
          status,
          published_at: status === "published"
            ? magazine.published_at || new Date().toISOString()
            : null,
        })
        .eq("id", magazine.id);
      if (updateError) throw updateError;
      await refreshContent();
      setEditing(null);
      notify("Edición actualizada");
    } catch (updateError) {
      setError(updateError.message || "No se pudo actualizar la edición.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteMagazine(magazine) {
    if (!window.confirm("¿Eliminar la edición “" + magazine.title + "”?")) return;
    setBusy(true);
    try {
      const { error: deleteError } = await supabase
        .from("magazines")
        .delete()
        .eq("id", magazine.id);
      if (deleteError) throw deleteError;
      const { error: storageError } = await supabase.storage
        .from("magazine-pdfs")
        .remove([magazine.pdf_path]);
      await refreshContent();
      notify(storageError ? "Edición eliminada; el archivo requiere limpieza en Storage" : "Edición eliminada");
    } catch (deleteError) {
      notify(deleteError.message || "No se pudo eliminar la edición");
    } finally {
      setBusy(false);
    }
  }

  async function moderate(comment) {
    const { error: updateError } = await supabase
      .from("comments")
      .update({ status: comment.status === "visible" ? "hidden" : "visible" })
      .eq("id", comment.id);
    if (updateError) return notify("No se pudo cambiar la visibilidad del comentario");
    await refreshContent();
    notify(comment.status === "visible" ? "Comentario ocultado" : "Comentario visible");
  }

  if (loading) {
    return <div className="shell inner"><Empty title="Comprobando permisos">Consultando sesión y rol de Supabase…</Empty></div>;
  }
  if (!user) {
    return (
      <div className="shell inner">
        <Empty icon={Settings} title="Acceso editorial" action={<Link className="btn primary" to="/acceso">Iniciar sesión</Link>}>
          El panel está protegido. Solo las cuentas con rol administrador pueden gestionar publicaciones.
        </Empty>
        {backendError && <BackendNotice message={backendError} />}
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="shell inner">
        <Empty icon={Settings} title="No tienes permisos de administración">
          Tu cuenta tiene rol de lector. Un administrador del proyecto debe asignar el rol desde Supabase.
        </Empty>
        {backendError && <BackendNotice message={backendError} />}
      </div>
    );
  }

  return (
    <div className="shell inner">
      <div className="admin-heading">
        <PageTitle
          label="ESTUDIO EDITORIAL"
          title={<>Detrás de las <em>ideas.</em></>}
          description="Gestiona ediciones, comentarios y cuentas de la revista."
        />
        <span className="pill">ADMIN · {user.email}</span>
      </div>
      <div className="admin-layout">
        <aside className="admin-nav">
          {[
            ["overview", LayoutDashboard, "Resumen"],
            ["editions", BookOpen, "Ediciones"],
            ["comments", MessageSquare, "Comentarios"],
            ["users", Users, "Usuarios"],
          ].map(([id, Icon, title]) => (
            <button key={id} className={tab === id ? "active" : ""} onClick={() => { setTab(id); setForm(false); }}>
              <Icon size={19} />{title}
            </button>
          ))}
          <Link to="/">Ver sitio <Globe size={18} /></Link>
        </aside>
        <section>
          {tab === "overview" && (
            <>
              <div className="stats">
                {[
                  ["Ediciones publicadas", magazines.filter((magazine) => magazine.status === "published").length],
                  ["Borradores", magazines.filter((magazine) => magazine.status === "draft").length],
                  ["Comentarios", comments.length],
                ].map(([title, count]) => (
                  <div className="panel" key={title}><span>{title}</span><strong>{count.toString().padStart(2, "0")}</strong></div>
                ))}
              </div>
              <div className="panel welcome-admin">
                <Sparkles size={28} />
                <h2>El próximo capítulo<br />empieza aquí.</h2>
                <p>Sube una edición, revisa sus detalles y decide cuándo estará disponible para lectores.</p>
                <button className="btn primary" onClick={() => { setTab("editions"); setForm(true); }}>
                  Crear edición <Plus size={18} />
                </button>
              </div>
            </>
          )}
          {tab === "editions" && (
            <>
              <div className="section-head compact">
                <h3>Ediciones</h3>
                <button className="btn primary" onClick={() => { setForm(!form); setError(""); }}>
                  {form ? "Cerrar formulario" : "Nueva edición"}{form ? <X size={17} /> : <Plus size={17} />}
                </button>
              </div>
              {form && (
                <form onSubmit={add} className="panel profile-form">
                  <h3>Crear una edición</h3>
                  <label>Título<input name="title" required pattern=".*\S.*" maxLength={160} placeholder="Título de la edición" /></label>
                  <label>Descripción<textarea name="description" maxLength={1000} placeholder="¿Qué encontrará el lector?" /></label>
                  <label>Tema<select name="topic">{topics.map(([title]) => <option key={title}>{title}</option>)}</select></label>
                  <label>Número de edición (opcional)<input name="issue_number" type="number" min="1" /></label>
                  <label>URL de portada (opcional)<input name="cover_url" type="url" placeholder="https://…" /></label>
                  <label>Estado<select name="status"><option value="draft">Guardar como borrador</option><option value="published">Publicar ahora</option></select></label>
                  <label className="upload-zone">
                    <UploadCloud size={30} />
                    <strong>{file ? file.name : "Selecciona el PDF de la revista"}</strong>
                    <small>PDF privado · Máximo 50 MB</small>
                    <input aria-label="Archivo PDF" type="file" accept="application/pdf,.pdf" onChange={(event) => { setFile(event.target.files[0] || null); setError(""); }} />
                  </label>
                  {error && <p role="alert" className="error">{error}</p>}
                  <button className="btn primary" disabled={busy}>{busy ? "Subiendo…" : "Guardar edición"}</button>
                </form>
              )}
              {!magazines.length && !form ? (
                <Empty icon={FileText} title="Un lienzo en blanco">Todavía no hay ediciones en la base de datos. Crea la primera desde este panel.</Empty>
              ) : magazines.map((magazine) => editing === magazine.id ? (
                <form className="panel profile-form magazine-edit-form" key={magazine.id} onSubmit={(event) => saveMagazine(event, magazine)}>
                  <h3>Editar edición</h3>
                  <label>Título<input name="title" required maxLength={160} defaultValue={magazine.title} /></label>
                  <label>Descripción<textarea name="description" maxLength={1000} defaultValue={magazine.description} /></label>
                  <label>Tema<select name="topic" defaultValue={magazine.topic}>{topics.map(([title]) => <option key={title}>{title}</option>)}</select></label>
                  <label>Número de edición<input name="issue_number" type="number" min="1" defaultValue={magazine.issue_number || ""} /></label>
                  <label>URL de portada<input name="cover_url" type="url" defaultValue={magazine.cover_url || ""} /></label>
                  <label>Estado<select name="status" defaultValue={magazine.status}><option value="draft">Borrador</option><option value="published">Publicada</option></select></label>
                  {error && <p role="alert" className="error">{error}</p>}
                  <div className="magazine-actions">
                    <button className="btn primary" disabled={busy}>Guardar cambios</button>
                    <button type="button" className="btn light" onClick={() => setEditing(null)}>Cancelar</button>
                  </div>
                </form>
              ) : (
                <div className="panel draft" key={magazine.id}>
                  <div className="draft-icon"><FileText size={26} /></div>
                  <div>
                    <h3>{magazine.title}</h3>
                    <small>{magazine.topic} · {magazine.status === "published" ? "Publicada" : "Borrador"}</small>
                    <p>{magazine.description}</p>
                  </div>
                  <Link className="btn light" to={"/revistas/" + magazine.id}>{magazine.status === "published" ? "Abrir lector" : "Vista previa"}</Link>
                  <button className="icon-btn" aria-label={"Editar " + magazine.title} onClick={() => { setEditing(magazine.id); setError(""); }}><Settings size={18} /></button>
                  <button className="icon-btn" aria-label={"Eliminar " + magazine.title} disabled={busy} onClick={() => deleteMagazine(magazine)}><Trash2 size={18} /></button>
                </div>
              ))}
            </>
          )}
          {tab === "comments" && (
            <>
              <h3>Moderación de comentarios</h3>
              {!comments.length ? (
                <Empty icon={MessageSquare} title="Todo está en calma">Los comentarios publicados en la comunidad aparecerán aquí.</Empty>
              ) : comments.map((comment) => (
                <div key={comment.id} className="panel comment">
                  <div><strong>{comment.author_name}</strong><p>{comment.body}</p><small>{comment.status === "visible" ? "Visible" : "Oculto"}</small></div>
                  <button className="btn light" onClick={() => moderate(comment)}>{comment.status === "visible" ? "Ocultar" : "Mostrar"}</button>
                  <button className="icon-btn" aria-label="Eliminar comentario" onClick={async () => { try { await removeComment(comment.id); notify("Comentario eliminado"); } catch { notify("No se pudo eliminar el comentario"); } }}><Trash2 size={18} /></button>
                </div>
              ))}
            </>
          )}
          {tab === "users" && <UserManagement users={users} />}
        </section>
      </div>
    </div>
  );
}

function UserManagement({ users }) {
  const [query, setQuery] = useState("");
  const matches = users.filter((entry) => (entry.display_name + " " + entry.email).toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <h3>Gestión de usuarios</h3>
      <p className="admin-description">Cuentas registradas en Supabase y sus roles asignados.</p>
      <label className="search user-search">
        <Search size={19} />
        <input aria-label="Buscar usuarios" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre o correo…" />
      </label>
      {matches.length ? (
        <div className="user-table-wrap">
          <table className="user-table">
            <thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th></tr></thead>
            <tbody>{matches.map((entry) => (
              <tr key={entry.id}>
                <td><div className="user-cell"><span className="avatar">{(entry.display_name || "L")[0].toUpperCase()}</span><div><strong>{entry.display_name}</strong><small>{entry.email}</small></div></div></td>
                <td>{entry.role === "admin" ? "Administrador" : "Lector"}</td>
                <td><span className="pill">CUENTA REAL</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <Empty icon={Users} title={query ? "Sin coincidencias" : "Las personas hacen la comunidad"}>
          {query ? "No se encontraron cuentas con esa búsqueda." : "Las cuentas registradas aparecerán aquí."}
        </Empty>
      )}
      <div className="note"><Settings size={20} /><p>El cambio de rol se realiza en Supabase con privilegios de proyecto. Las cuentas no pueden asignarse privilegios desde el navegador.</p></div>
    </>
  );
}function About() {
  return (
    <div className="shell inner about">
      <PageTitle
        label="SOBRE EL PROYECTO"
        title={
          <>
            <BrandLockup className="heading-brand" />
            <br />Y todo lo que <em>conecta.</em>
          </>
        }
        description="Creemos en las preguntas que cruzan disciplinas y en las ideas que encuentran nuevas posibilidades."
      />
      <div className="about-manifesto">
        <span>✳</span>
        <h2>
          El conocimiento
          <br />
          se mueve mejor
          <br />
          cuando se comparte.
        </h2>
      </div>
      <div className="about-grid">
        <div>
          <div className="eyebrow">NUESTRA RAZÓN DE SER</div>
          <h2>Una mirada abierta.</h2>
          <p>
            Ingeniería y + es un proyecto editorial para explorar la relación
            entre ingeniería, ciencia, tecnología y creatividad. Un lugar donde
            una pregunta puede convertirse en el inicio de algo nuevo.
          </p>
          <p>
            Buscamos acercar distintas perspectivas y hacer del conocimiento una
            conversación accesible, curiosa y compartida.
          </p>
        </div>
        <div>
          <div className="eyebrow">LO QUE NOS MUEVE</div>
          {[
            [
              "Curiosidad",
              "Hacer preguntas. Explorar conexiones. Seguir aprendiendo.",
            ],
            ["Claridad", "Compartir ideas con contexto y un lenguaje cercano."],
            [
              "Colaboración",
              "Construir un espacio donde distintas voces encuentren lugar.",
            ],
          ].map(([t, d]) => (
            <div className="value" key={t}>
              <Plus size={21} />
              <div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <Link to="/comunidad" className="btn primary">
        Forma parte de la conversación <Users size={18} />
      </Link>
    </div>
  );
}
function NotFound() {
  return (
    <div className="shell inner">
      <Empty
        title="Esta página aún no tiene una historia"
        action={
          <Link to="/" className="btn primary">
            Volver al inicio
          </Link>
        }
      >
        La dirección que buscas no existe. Hay otras ideas por descubrir.
      </Empty>
    </div>
  );
}
function Footer() {
  const { user, isAdmin } = useContext(Context);
  return (
    <footer className="shell">
      <div className="footer-top">
        <div>
          <Link to="/" className="brand" aria-label="Ingeniería y +, inicio">
            <BrandLockup />
          </Link>
          <p>
            Para quienes nunca dejan
            <br />
            de hacerse preguntas.
          </p>
        </div>
        <div>
          <span className="eyebrow">EXPLORA</span>
          <Link to="/revistas">Revistas</Link>
          <Link to="/comunidad">Comunidad</Link>
          <Link to="/nosotros">Nosotros</Link>
        </div>
        <div>
          <span className="eyebrow">TU ESPACIO</span>
          <Link to={user ? "/perfil" : "/acceso"}>{user ? "Mi perfil" : "Iniciar sesión"}</Link>
          <Link to="/lector">Lector en línea</Link>
          {isAdmin && <Link to="/admin">Estudio editorial</Link>}
        </div>
        <div className="footer-statement">
          La curiosidad
          <br />
          es solo el <em>comienzo.</em>
        </div>
      </div>
      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} {" "}
          <BrandLockup className="footer-brand-inline" />. Todos los derechos
          reservados.
        </span>
        <span>HECHO DE IDEAS. CONECTADO POR PERSONAS.</span>
      </div>
    </footer>
  );
}
createRoot(document.getElementById("root")).render(<App />);
