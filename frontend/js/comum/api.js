// chamadas para a API do servidor

async function requisitar(metodo, caminho, corpo) {
  const opcoes = { method: metodo, headers: {}, credentials: "same-origin" };
  if (corpo !== undefined) {
    opcoes.headers["Content-Type"] = "application/json";
    opcoes.body = JSON.stringify(corpo);
  }

  let resposta;
  try {
    resposta = await fetch(caminho, opcoes);
  } catch {
    throw new Error("Sem conexão com o site. Verifique sua internet e tente novamente.");
  }

  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    if (resposta.status === 401 && location.pathname !== "/login") {
      location.href = "/login";
    }
    const erro = new Error(dados?.erro ?? `Erro ${resposta.status}`);
    erro.detalhe = dados?.detalhe;
    erro.status = resposta.status;
    throw erro;
  }
  return dados;
}

const get = (caminho) => requisitar("GET", caminho);
const post = (caminho, corpo) => requisitar("POST", caminho, corpo ?? {});
const patch = (caminho, corpo) => requisitar("PATCH", caminho, corpo);
const del = (caminho) => requisitar("DELETE", caminho);
const id = encodeURIComponent;

// login
export const auth = {
  entrar: (usuario, senha) => post("/api/login", { usuario, senha }),
  cadastrar: (dados) => post("/api/cadastro", dados),
  sair: () => post("/api/logout"),
  sessao: () => get("/api/sessao"),
};

// sai e volta pro login
export async function sair() {
  await auth.sair().catch(() => {});
  location.href = "/login";
}

// loja
export const loja = {
  filtros: () => get("/api/loja/filtros"),
  catalogo: (parametros) => get(`/api/loja/catalogo?${parametros}`),
  recomendacoes: () => get("/api/loja/recomendacoes"),
  produto: (produto) => get(`/api/loja/produtos/${id(produto)}`),

  conta: () => get("/api/loja/conta"),
  atualizarConta: (dados) => patch("/api/loja/conta", dados),
  alterarSenha: (dados) => post("/api/loja/conta/senha", dados),
  pedidos: () => get("/api/loja/pedidos"),
  avaliacoes: () => get("/api/loja/avaliacoes"),
  avaliar: (dados) => post("/api/loja/avaliacoes", dados),

  carrinho: () => get("/api/loja/carrinho"),
  adicionar: (produto, quantidade = 1) => post("/api/loja/carrinho", { produto, quantidade }),
  alterarQuantidade: (produto, quantidade) => patch(`/api/loja/carrinho/${id(produto)}`, { quantidade }),
  remover: (produto) => del(`/api/loja/carrinho/${id(produto)}`),
  finalizar: () => post("/api/loja/carrinho/finalizar"),
};

// admin
export const admin = {
  status: () => get("/api/admin/status"),
  reconectar: () => post("/api/admin/reconectar"),

  visaoGeral: () => get("/api/admin/visao-geral"),
  produtos: () => get("/api/admin/produtos"),
  clientes: () => get("/api/admin/clientes"),
  vendas: () => get("/api/admin/vendas"),
  volumetria: () => get("/api/admin/volumetria"),

  ids: () => get("/api/admin/ids"),
  inserirCliente: (dados) => post("/api/admin/clientes", dados),
  atualizarPreco: (produto, preco) => patch(`/api/admin/produtos/${id(produto)}/preco`, { preco }),
  removerCliente: (cliente) => del(`/api/admin/clientes/${id(cliente)}`),

  consultas: () => get("/api/admin/consultas"),
  executarConsulta: (numero) => post(`/api/admin/consultas/${numero}/executar`),
  testeDeSanidade: () => post("/api/admin/consultas/sanidade"),

  recomendacao: (cliente) => get(`/api/admin/recomendacao/${id(cliente)}`),
  caminho: ({ origem, destino, max_saltos }) =>
    get(`/api/admin/caminho?${new URLSearchParams({ origem, destino, max_saltos })}`),};
