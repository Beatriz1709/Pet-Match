import { useEffect, useState } from "react";
import {
  ClerkProvider,
  Show,
  SignIn,
  SignUp,
  useClerk,
  useUser,
} from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { ptBR } from "@clerk/localizations";
import { shadcn } from "@clerk/themes";
import {
  Link,
  Redirect,
  Route,
  Router as WouterRouter,
  Switch,
  useLocation,
} from "wouter";

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

if (!clerkPubKey) {
  throw new Error("A chave pública do Clerk não foi configurada.");
}

const clerkAppearance = {
  theme: shadcn,
  options: {
    logoPlacement: "inside",
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "#4A6B53",
    colorForeground: "#2C3E35",
    colorMutedForeground: "#66736B",
    colorDanger: "#B93838",
    colorBackground: "#FFFFFF",
    colorInput: "#FFFFFF",
    colorInputForeground: "#2C3E35",
    colorNeutral: "#2C3E35",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
    borderRadius: "12px",
  },
};

function stripBase(path) {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

function Brand({ tagline = false }) {
  return (
    <div className="logo-area">
      <div className="logo-icon" aria-hidden="true">
        🐾
      </div>
      <div>
        <h1>PetMatch</h1>
        {tagline && (
          <p className="tagline">Encontre, adote, doe e reencontre</p>
        )}
      </div>
    </div>
  );
}

function PublicLanding() {
  return (
    <div className="public-landing">
      <header className="gate-header">
        <Brand tagline />
        <nav aria-label="Acesso à conta">
          <Link className="btn-secondary" href="/sign-in">
            Entrar
          </Link>
          <Link className="btn-primary" href="/sign-up">
            Criar cadastro
          </Link>
        </nav>
      </header>
      <main className="gate-main">
        <section className="gate-card">
          <span className="badge">Conexão &amp; Cuidado</span>
          <h2>Bem-vindo ao PetMatch</h2>
          <p>
            Entre ou crie sua conta para acessar as informações de adoção,
            doação, pets perdidos e comunidade.
          </p>
          <div className="hero-buttons">
            <Link className="btn-primary" href="/sign-up">
              Criar minha conta
            </Link>
            <Link className="btn-secondary" href="/sign-in">
              Já tenho cadastro
            </Link>
          </div>
          <p className="gate-note">
            Seu cadastro é gratuito. Você poderá entrar com seu e-mail e senha.
          </p>
        </section>
      </main>
      <footer className="gate-footer">
        <p>PetMatch • Feito com carinho para conectar vidas e lares.</p>
      </footer>
    </div>
  );
}

function AuthPage({ children }) {
  return (
    <main className="auth-page">
      <Link className="auth-brand" href="/">
        <Brand tagline />
      </Link>
      <div className="auth-card">{children}</div>
    </main>
  );
}

function SignInPage() {
  return (
    <AuthPage>
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
      />
    </AuthPage>
  );
}

function SignUpPage() {
  return (
    <AuthPage>
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
      />
    </AuthPage>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/user-portal" />
      </Show>
      <Show when="signed-out">
        <PublicLanding />
      </Show>
    </>
  );
}

function UserPortal() {
  return (
    <>
      <Show when="signed-in">
        <PetMatchApp />
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function SignedInHeader() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const displayName =
    user?.firstName || user?.primaryEmailAddress?.emailAddress || "Minha conta";

  return (
    <div className="account-actions">
      <span className="account-name">{displayName}</span>
      <button
        className="btn-login"
        type="button"
        onClick={() => signOut({ redirectUrl: basePath || "/" })}
      >
        Sair
      </button>
    </div>
  );
}

function getPetEmoji(especie) {
  if (especie === "Cachorro") return "🐕";
  if (especie === "Gato") return "🐈";
  if (especie === "Equino") return "🐎";
  if (especie === "Ave") return "🐦";
  return "🐾";
}

function PetCard({ pet, onSelect }) {
  return (
    <button
      className="pet-card"
      type="button"
      onClick={() => onSelect(pet)}
      aria-label={`Ver informações de ${pet.nome}`}
    >
      <span className="pet-img">
        {pet.imageUrl ? (
          <img src={pet.imageUrl} alt={`Foto de ${pet.nome}`} />
        ) : (
          <span aria-hidden="true">{pet.emoji || getPetEmoji(pet.especie)}</span>
        )}
      </span>
      <span className="pet-info">
        <strong>{pet.nome}</strong>
        <span className="pet-location">{pet.local}</span>
        <span className="tag-badge">
          {pet.tipo === "encontrado" ? "Encontrado • " : ""}
          {pet.porte} • {pet.especie}
        </span>
      </span>
    </button>
  );
}

function PetGrid({ pets, onSelect }) {
  if (!pets.length) {
    return <p className="empty-state">Nenhum pet encontrado.</p>;
  }

  return (
    <div className="pet-grid">
      {pets.map((pet) => (
        <PetCard key={pet.id} pet={pet} onSelect={onSelect} />
      ))}
    </div>
  );
}

function PetPhotoField({ id }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return undefined;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  function handleChange(event) {
    const file = event.target.files?.[0] || null;
    if (file && file.size > 5 * 1024 * 1024) {
      window.alert("A foto deve ter no máximo 5 MB.");
      event.target.value = "";
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  }

  return (
    <div className="photo-field">
      <label htmlFor={id}>Foto do animal (opcional)</label>
      <input
        id={id}
        name="imagem"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleChange}
      />
      <small>JPG, PNG ou WebP. Tamanho máximo: 5 MB.</small>
      {previewUrl && (
        <img
          className="photo-preview"
          src={previewUrl}
          alt="Prévia da foto selecionada"
        />
      )}
    </div>
  );
}

function PetMatchApp() {
  const [activeTab, setActiveTab] = useState("home");
  const [pets, setPets] = useState([]);
  const [petsLoading, setPetsLoading] = useState(true);
  const [petsError, setPetsError] = useState("");
  const [search, setSearch] = useState("");
  const [sizeFilter, setSizeFilter] = useState("");
  const [selectedPet, setSelectedPet] = useState(null);
  const [showFoundForm, setShowFoundForm] = useState(false);
  const [donationSpecies, setDonationSpecies] = useState("Cachorro");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/pets", { credentials: "same-origin" })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Não foi possível carregar os pets.");
        }
        return response.json();
      })
      .then((data) => {
        if (!cancelled) setPets(data);
      })
      .catch(() => {
        if (!cancelled) {
          setPetsError("Não foi possível carregar os pets. Tente entrar novamente.");
        }
      })
      .finally(() => {
        if (!cancelled) setPetsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const availablePets = pets.filter((pet) => pet.tipo === "disponivel");
  const filteredPets = availablePets.filter((pet) => {
    const query = search.trim().toLocaleLowerCase("pt-BR");
    const searchableText = [
      pet.nome,
      pet.especie,
      pet.local,
      pet.desc,
    ]
      .join(" ")
      .toLocaleLowerCase("pt-BR");
    return (
      (!query || searchableText.includes(query)) &&
      (!sizeFilter || pet.porte === sizeFilter)
    );
  });

  async function submitPetListing(event, tipo) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    data.set("tipo", tipo);
    setFormError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/pets", {
        method: "POST",
        credentials: "same-origin",
        body: data,
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Não foi possível publicar o anúncio.");
      }

      setPets((currentPets) => [result, ...currentPets]);
      form.reset();
      setShowFoundForm(false);
      setDonationSpecies("Cachorro");
      setActiveTab(tipo === "encontrado" ? "perdidos" : "disponiveis");
      window.alert(
        tipo === "encontrado"
          ? "Aviso de animal encontrado publicado com sucesso!"
          : "Anúncio de adoção publicado com sucesso!",
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Não foi possível publicar o anúncio. Tente novamente.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const navItems = [
    ["home", "Home"],
    ["disponiveis", "Disponíveis"],
    ["doacao", "Doação"],
    ["perdidos", "Perdidos"],
    ["comunidade", "Comunidade"],
  ];

  return (
    <div className="app-shell">
      <header>
        <Brand tagline />
        <nav aria-label="Navegação principal">
          {navItems.map(([id, label]) => (
            <a
              key={id}
              href="#"
              className={`nav-link ${activeTab === id ? "active" : ""}`}
              onClick={(event) => {
                event.preventDefault();
                setActiveTab(id);
              }}
            >
              {label}
            </a>
          ))}
          <SignedInHeader />
        </nav>
      </header>

      <main>
        {activeTab === "home" && (
          <>
            <section className="hero">
              <div className="hero-text">
                <span className="badge">Conexão &amp; Cuidado</span>
                <h2>Uma ponte para novos encontros</h2>
                <p>
                  O PetMatch conecta pessoas e animais de forma responsável,
                  reunindo adoção, doação e localização de pets perdidos em uma
                  experiência simples e acolhedora.
                </p>
                <div className="hero-buttons">
                  <button
                    className="btn-primary"
                    type="button"
                    onClick={() => setActiveTab("disponiveis")}
                  >
                    Quero Adotar
                  </button>
                  <button
                    className="btn-secondary"
                    type="button"
                    onClick={() => setActiveTab("perdidos")}
                  >
                    Encontrei um Pet
                  </button>
                </div>
              </div>
              <div className="hero-card">
                <div className="alert-banner">
                  <span className="alert-icon" aria-hidden="true">
                    📍
                  </span>
                  <div>
                    <strong>Alerta na Vizinhança</strong>
                    <p>Pets perdidos geram notificações locais instantâneas.</p>
                  </div>
                </div>
                <div className="stats-grid">
                  <div className="stat-box">
                    <h3>+1.200</h3>
                    <p>Lares Felizes</p>
                  </div>
                  <div className="stat-box">
                    <h3>4.9 ★</h3>
                    <p>Avaliação da Rede</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="pillars">
              <h3>Tudo que importa, em um só lugar</h3>
              <div className="pillars-grid">
                <article className="pillar-card">
                  <span className="number">01</span>
                  <h4>Adoção + Doação</h4>
                  <p>
                    Encontre o pet certo ou ofereça um novo lar de forma segura.
                  </p>
                </article>
                <article className="pillar-card">
                  <span className="number">02</span>
                  <h4>Perdidos + Encontrados</h4>
                  <p>
                    Publique, busque e ative a rede de solidariedade local.
                  </p>
                </article>
                <article className="pillar-card">
                  <span className="number">03</span>
                  <h4>Perfis Completos</h4>
                  <p>
                    Histórias detalhadas e informações para decisões
                    conscientes.
                  </p>
                </article>
                <article className="pillar-card">
                  <span className="number">04</span>
                  <h4>Avaliações + Denúncias</h4>
                  <p>
                    Confiança construída e fiscalizada pela própria comunidade.
                  </p>
                </article>
              </div>
            </section>
          </>
        )}

        {activeTab === "disponiveis" && (
          <section aria-label="Pets disponíveis para adoção">
            <div className="filter-bar">
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Pesquisar por nome, espécie ou local..."
                aria-label="Pesquisar pets"
              />
              <select
                value={sizeFilter}
                onChange={(event) => setSizeFilter(event.target.value)}
                aria-label="Filtrar pelo porte"
              >
                <option value="">Todos os Portes</option>
                <option value="Pequeno">Pequeno</option>
                <option value="Médio">Médio</option>
                <option value="Grande">Grande</option>
              </select>
              <button
                className="btn-primary"
                type="button"
                onClick={() => setActiveTab("doacao")}
              >
                + Anunciar Pet
              </button>
            </div>
            {petsLoading ? (
              <p className="empty-state">Carregando pets...</p>
            ) : petsError ? (
              <p className="empty-state" role="alert">
                {petsError}
              </p>
            ) : (
              <PetGrid pets={filteredPets} onSelect={setSelectedPet} />
            )}
          </section>
        )}

        {activeTab === "doacao" && (
          <section className="form-container">
            <h3>Doação Responsável</h3>
            <p>
              Precisa encontrar um lar temporário ou definitivo para um pet?
              Preencha os dados abaixo.
            </p>
            <form onSubmit={(event) => submitPetListing(event, "disponivel")}>
              <input
                name="nome"
                type="text"
                placeholder="Nome do Pet"
                aria-label="Nome do pet"
                required
              />
              <select
                name="especie"
                aria-label="Espécie"
                value={donationSpecies}
                onChange={(event) => setDonationSpecies(event.target.value)}
              >
                <option value="Cachorro">Cachorro</option>
                <option value="Gato">Gato</option>
                <option value="Equino">Equino (cavalo, égua ou pônei)</option>
                <option value="Ave">Ave (com origem legal comprovada)</option>
              </select>
              {donationSpecies === "Ave" && (
                <div className="checkbox-field">
                  <label>
                    <input
                      name="origemLegalConfirmada"
                      type="checkbox"
                      required
                    />
                    Confirmo que a origem da ave é legal e posso apresentar
                    comprovantes quando exigidos.
                  </label>
                  <small>
                    As regras variam por espécie e local. O PetMatch não valida
                    documentos nem substitui os órgãos competentes.
                  </small>
                </div>
              )}
              <input
                name="local"
                type="text"
                placeholder="Bairro / Cidade"
                aria-label="Bairro ou cidade"
                required
              />
              <textarea
                name="descricao"
                placeholder="Conte a história e o temperamento do pet..."
                aria-label="História e temperamento do pet"
                required
              />
              <PetPhotoField id="adoption-pet-image" />
              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}
              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Publicando..." : "Publicar Anúncio de Adoção"}
              </button>
            </form>
          </section>
        )}

        {activeTab === "perdidos" && (
          <section>
            <div className="alert-header-box">
              <div>
                <h3>⚠️ Pets Perdidos e Encontrados</h3>
                <p>
                  Ajude a vizinhança reencontrando animais desaparecidos na
                  região.
                </p>
              </div>
              <div className="lost-actions">
                <button
                  className="btn-orange"
                  type="button"
                  onClick={() =>
                    window.alert(
                      "A funcionalidade de alerta regional ainda é demonstrativa.",
                    )
                  }
                >
                  🔔 Notificar Região
                </button>
                <button
                  className="btn-primary"
                  type="button"
                  onClick={() => {
                    setFormError("");
                    setShowFoundForm((visible) => !visible);
                  }}
                >
                  {showFoundForm
                    ? "Fechar formulário"
                    : "Anunciar animal encontrado"}
                </button>
              </div>
            </div>
            {showFoundForm && (
              <section className="form-container found-form">
                <h3>Animal encontrado</h3>
                <p>
                  Informe onde encontrou o animal e como ele pode ser
                  identificado para ajudar a localizar sua família.
                </p>
                <form
                  onSubmit={(event) => submitPetListing(event, "encontrado")}
                >
                  <input
                    name="nome"
                    type="text"
                    placeholder="Nome ou apelido (se souber)"
                    aria-label="Nome ou apelido do animal, se souber"
                  />
                  <select name="especie" aria-label="Espécie" required>
                    <option value="Cachorro">Cachorro</option>
                    <option value="Gato">Gato</option>
                    <option value="Equino">Equino</option>
                    <option value="Ave">Ave</option>
                  </select>
                  <input
                    name="local"
                    type="text"
                    placeholder="Bairro / Cidade onde foi encontrado"
                    aria-label="Bairro ou cidade onde foi encontrado"
                    required
                  />
                  <textarea
                    name="descricao"
                    placeholder="Descreva aparência, sinais e circunstâncias..."
                    aria-label="Descrição do animal encontrado"
                    required
                  />
                  <PetPhotoField id="found-pet-image" />
                  {formError && (
                    <p className="form-error" role="alert">
                      {formError}
                    </p>
                  )}
                  <div className="form-actions">
                    <button
                      type="submit"
                      className="btn-primary"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? "Publicando..." : "Publicar aviso"}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        setShowFoundForm(false);
                        setFormError("");
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              </section>
            )}
            {petsLoading ? (
              <p className="empty-state">Carregando pets...</p>
            ) : petsError ? (
              <p className="empty-state" role="alert">
                {petsError}
              </p>
            ) : (
              <PetGrid
                pets={pets.filter(
                  (pet) =>
                    pet.tipo === "perdido" || pet.tipo === "encontrado",
                )}
                onSelect={setSelectedPet}
              />
            )}
          </section>
        )}

        {activeTab === "comunidade" && (
          <section className="community-box">
            <h3>Comunidade e Confiança</h3>
            <div className="rating-banner">
              <div className="big-score">4.9</div>
              <div>
                <h4>Excelente índice de confiança</h4>
                <p>
                  Avaliações sobre comunicação, responsabilidade e
                  transparência entre adotantes e doadores.
                </p>
              </div>
            </div>
            <div className="reviews-list">
              <article className="review-card">
                <p>
                  "Consegui adotar a Luna com muita facilidade e suporte da
                  tutora anterior. Plataforma impecável!"
                </p>
                <span>— Mariana Souza (Bairro Centro)</span>
              </article>
              <article className="review-card">
                <p>
                  "Meu cachorro fugiu e a vizinhança me avisou em menos de 2
                  horas graças ao alerta local."
                </p>
                <span>— Carlos Eduardo (Bairro Jardim)</span>
              </article>
            </div>
          </section>
        )}
      </main>

      <footer>
        <p>PetMatch • Feito com carinho para conectar vidas e lares.</p>
      </footer>

      {selectedPet && (
        <div
          className="modal"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedPet(null);
          }}
        >
          <section
            className="modal-content"
            role="dialog"
            aria-modal="true"
            aria-labelledby="selected-pet-name"
          >
            <button
              className="close"
              type="button"
              onClick={() => setSelectedPet(null)}
              aria-label="Fechar detalhes"
            >
              &times;
            </button>
            {selectedPet.imageUrl && (
              <img
                className="pet-detail-photo"
                src={selectedPet.imageUrl}
                alt={`Foto de ${selectedPet.nome}`}
              />
            )}
            <h3 id="selected-pet-name">
              {selectedPet.nome} ({selectedPet.especie})
            </h3>
            <p>
              <strong>Local:</strong> {selectedPet.local}
            </p>
            <p>
              <strong>Detalhes:</strong> {selectedPet.desc}
            </p>
            <hr className="modal-divider" />
            <button
              className="btn-primary"
              type="button"
              onClick={() =>
                window.alert(
                  "O chat direto ainda é uma funcionalidade demonstrativa.",
                )
              }
            >
              💬 Chat Direto com Responsável
            </button>
          </section>
        </div>
      )}
    </div>
  );
}

function ClerkRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        ...ptBR,
        formFieldInputPlaceholder__newPassword: "Crie uma senha",
        formFieldInputPlaceholder__signUpPassword: "Crie uma senha",
        signIn: {
          ...ptBR.signIn,
          start: {
            ...ptBR.signIn.start,
            title: "Entre no PetMatch",
            subtitle: "Acesse sua conta para continuar.",
          },
        },
        signUp: {
          ...ptBR.signUp,
          start: {
            ...ptBR.signUp.start,
            title: "Crie sua conta",
            subtitle: "Cadastre-se para acessar o PetMatch.",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <Switch>
        <Route path="/" component={HomeRedirect} />
        <Route path="/user-portal" component={UserPortal} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route component={HomeRedirect} />
      </Switch>
    </ClerkProvider>
  );
}

export default function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkRoutes />
    </WouterRouter>
  );
}
