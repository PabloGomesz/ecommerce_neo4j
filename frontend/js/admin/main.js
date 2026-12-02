// arquivo principal do painel admin, troca de aba pelo hash da url

import { admin as api, sair } from "../comum/api.js";
import { $, avisar } from "../comum/ui.js";
import { hidratarIcones } from "../comum/icones.js";

import visaoGeral from "./abas/visao-geral.js";
import produtos from "./abas/produtos.js";
import clientes from "./abas/clientes.js";
import vendas from "./abas/vendas.js";
import modelo from "./abas/modelo.js";
import crud from "./abas/crud.js";
import consultas from "./abas/consultas.js";
import recomendacao from "./abas/recomendacao.js";

const ABAS = {
  "visao-geral": visaoGeral,
  produtos,
  clientes,
  vendas,
  modelo,
  crud,
  consultas,
  recomendacao,
  comparacao: {}, // só html
};

const SUBTITULOS = {
  "visao-geral": "Como a loja está indo",
  produtos: "Catálogo, vendas e avaliações de cada produto",
  clientes: "Quem compra na loja e o que o grafo recomenda para cada um",
  vendas: "Vendas mais recentes",
  modelo: "Entidades, relacionamentos e volume de dados",
  crud: "MERGE, SET e DETACH DELETE executados direto no Neo4j",
  consultas: "As 10 consultas obrigatórias, executadas no Neo4j",
  recomendacao: "Filtragem colaborativa com Jaccard e caminho mais curto no grafo",
  comparacao: "Neo4j × banco relacional e a conclusão do trabalho",
};

const ABA_PADRAO = "visao-geral";
const iniciadas = new Set();
let conectado = false;

// conexão com o banco
function exibirStatus(estado, texto, info = {}) {
  const status = $("#status");
  status.classList.toggle("status--ok", estado === "ok");
  status.classList.toggle("status--erro", estado === "erro");
  $(".status__texto", status).textContent = texto;
  $("#conexao-servidor").textContent = info.servidor ?? "—";
  $("#conexao-base").textContent = info.base ?? "—";
  $("#conexao-nos").textContent = info.nos?.toLocaleString("pt-BR") ?? "—";
}

async function verificarConexao(reconectar = false) {
  exibirStatus(null, "Conectando…");
  try {
    const info = await (reconectar ? api.reconectar() : api.status());
    conectado = true;
    exibirStatus("ok", "Banco conectado", info);
    $("#aviso-conexao").hidden = true;
    if (info.nos === 0) avisar("alerta", "Base vazia. Rode python popular_banco.py.", 8000);
  } catch (erro) {
    conectado = false;
    exibirStatus("erro", "Sem conexão");
    $("#status").open = true;
    $("#aviso-conexao-detalhe").textContent = erro.detalhe ?? erro.message;
    $("#aviso-conexao").hidden = false;
  }
  return conectado;
}

// navegação
function abaAtual() {
  const nome = location.hash.slice(1);
  return nome in ABAS ? nome : ABA_PADRAO;
}

async function abrirAba() {
  const nome = abaAtual();

  let grupo = "";
  for (const item of $(".lateral__menu").children) {
    if (item.matches(".lateral__grupo")) { grupo = item.textContent; continue; }
    if (item.dataset.aba === nome) {
      item.setAttribute("aria-current", "page");
      $("#titulo-secao").textContent = item.textContent.trim();
      $("#grupo-secao").textContent = grupo;
    } else {
      item.removeAttribute("aria-current");
    }
  }
  $("#subtitulo-secao").textContent = SUBTITULOS[nome] ?? "";
  document.title = `${$("#titulo-secao").textContent} — Painel GrafoShop`;
  for (const secao of document.querySelectorAll(".aba")) {
    secao.hidden = secao.id !== `aba-${nome}`;
  }
  window.scrollTo({ top: 0 });

  const modulo = ABAS[nome];
  if (!conectado || (!modulo.iniciar && !modulo.aoMostrar)) return;

  try {
    if (!iniciadas.has(nome)) {
      iniciadas.add(nome);
      await modulo.iniciar?.();
    }
    await modulo.aoMostrar?.();
  } catch (erro) {
    iniciadas.delete(nome);
    avisar("erro", erro.message, 8000);
  }
}

// crud e edição de preço avisam quando a base muda
document.addEventListener("base-alterada", () => {
  for (const modulo of Object.values(ABAS)) modulo.aoAlterarBase?.();
  verificarConexao();
});

$("#btn-reconectar").addEventListener("click", async () => {
  if (await verificarConexao(true)) {
    iniciadas.clear();
    abrirAba();
  }
});

// fecha o menu ao clicar fora ou apertar Esc
const menuUsuario = $("#menu-usuario");
document.addEventListener("click", (evento) => {
  if (menuUsuario.open && !menuUsuario.contains(evento.target)) menuUsuario.open = false;
});
document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape" && menuUsuario.open) {
    menuUsuario.open = false;
    menuUsuario.querySelector("summary").focus();
  }
});

hidratarIcones();
$("#btn-sair").addEventListener("click", sair);
window.addEventListener("hashchange", abrirAba);

await verificarConexao();
abrirAba();
