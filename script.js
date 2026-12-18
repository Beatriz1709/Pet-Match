// Base de dados simulada de pets
let pets = [
  { id: 1, nome: "Mel", especie: "Cachorro", porte: "Médio", local: "Bairro Centro", desc: "Dócil, vacinada e adora crianças. Procura uma família amorosa.", tipo: "disponivel", emoji: "🐕" },
  { id: 2, nome: "Simba", especie: "Gato", porte: "Pequeno", local: "Bairro Jardim", desc: "Castrado, muito carinhoso e calmo em ambientes internos.", tipo: "disponivel", emoji: "🐈" },
  { id: 3, nome: "Pipoca", especie: "Cachorro", porte: "Pequeno", local: "Visto por último perto da Praça", desc: "Usa coleira verde, porte pequeno, assustado.", tipo: "perdido", emoji: "🐕‍🦺" },
  { id: 4, nome: "Bob", especie: "Cachorro", porte: "Grande", local: "Bairro Alto", desc: "Procurando um lar temporário urgente.", tipo: "disponivel", emoji: "🦮" }
];

// Alternar abas
function mudarAba(abaId, event) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));

  document.getElementById('tab-' + abaId).classList.add('active');
  if(event) event.target.classList.add('active');

  if(abaId === 'disponiveis') renderizarPets(pets.filter(p => p.tipo === 'disponivel'), 'gridPets');
  if(abaId === 'perdidos') renderizarPets(pets.filter(p => p.tipo === 'perdido'), 'gridPerdidos');
}

// Renderizar cards de pets
function renderizarPets(lista, elementId) {
  const grid = document.getElementById(elementId);
  grid.innerHTML = "";

  if(lista.length === 0) {
    grid.innerHTML = "<p style='color:#777;'>Nenhum pet encontrado.</p>";
    return;
  }

  lista.forEach(pet => {
    grid.innerHTML += `
      <div class="pet-card" onclick="abrirDetalhes(${pet.id})">
        <div class="pet-img">${pet.emoji}</div>
        <div class="pet-info">
          <h4>${pet.nome}</h4>
          <p>${pet.local}</p>
          <span class="tag-badge">${pet.porte} • ${pet.especie}</span>
        </div>
      </div>
    `;
  });
}

// Filtrar pets na aba Disponíveis
function filtrarPets() {
  const termo = document.getElementById('buscaInput').value.toLowerCase();
  const porte = document.getElementById('filtroPorte').value;

  let filtrados = pets.filter(p => p.tipo === 'disponivel');

  if(termo) {
    filtrados = filtrados.filter(p => p.nome.toLowerCase().includes(termo) || p.desc.toLowerCase().includes(termo));
  }
  if(porte) {
    filtrados = filtrados.filter(p => p.porte === porte);
  }

  renderizarPets(filtrados, 'gridPets');
}

// Cadastrar doação pelo formulário
function cadastrarDoacao(event) {
  event.preventDefault();
  const novoPet = {
    id: pets.length + 1,
    nome: document.getElementById('nomeDoacao').value,
    especie: document.getElementById('especieDoacao').value,
    porte: "Médio",
    local: document.getElementById('localDoacao').value,
    desc: document.getElementById('descDoacao').value,
    tipo: "disponivel",
    emoji: document.getElementById('especieDoacao').value === 'Cachorro' ? '🐕' : '🐈'
  };

  pets.push(novoPet);
  alert("Anúncio de doação publicado com sucesso!");
  document.querySelector('form').reset();
  mudarAba('disponiveis');
}

// Modais
function abrirDetalhes(id) {
  const pet = pets.find(p => p.id === id);
  document.getElementById('modalNomePet').innerText = pet.nome + " (" + pet.especie + ")";
  document.getElementById('modalInfoPet').innerHTML = `<strong>Local:</strong> ${pet.local}<br><br><strong>Detalhes:</strong> ${pet.desc}`;
  document.getElementById('modalDetalhes').style.display = 'flex';
}

function fecharModal() {
  document.getElementById('modalDetalhes').style.display = 'none';
}

function abrirModalLogin() {
  document.getElementById('modalLogin').style.display = 'flex';
}

function fecharModalLogin() {
  document.getElementById('modalLogin').style.display = 'none';
}

function finalizarLogin(event) {
  event.preventDefault();
  fecharModalLogin();
  alert('Login efetuado com sucesso!');
}

function abrirModalAnuncio() {
  mudarAba('doacao');
}

// Inicializar carregamento padrão
renderizarPets(pets.filter(p => p.tipo === 'disponivel'), 'gridPets');
renderizarPets(pets.filter(p => p.tipo === 'perdido'), 'gridPerdidos');