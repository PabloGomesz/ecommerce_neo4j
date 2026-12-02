// aba clientes, clicando mostra compras e recomendações

import { admin as api } from "../../comum/api.js";
import { $, el, mostrar, moeda, carregando, mensagemDeErro } from "../../comum/ui.js";
import { icone } from "../../comum/icones.js";
import { nomeDaCategoria } from "../../comum/categorias.js";
import { mostrarCypher, filtrarPorTexto, tabelaDe, dataBr } from "../cypher.js";

let clientes = [];
let selecionado = null;

const COLUNAS = [
  { titulo: "Código", valor: (c) => el("code", {}, c.id) },
  { titulo: "Nome", valor: (c) => el("strong", {}, c.nome) },
  { titulo: "Perfil", valor: (c) => c.perfil ?? "—" },
  { titulo: "Itens", valor: (c) => c.itens_comprados, numero: true },
  { titulo: "Total gasto", valor: (c) => moeda(c.total_gasto), numero: true },
  { titulo: "Última compra", valor: (c) => dataBr(c.ultima_compra) },
];

function iniciais(nome) {
  return nome.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

function lista(titulo, itens, vazio, item) {
  return el("section", { class: "detalhe__bloco" },
    el("h4", {}, titulo),
    itens.length ? el("ul", { class: "detalhe__lista" }, itens.map((i) => el("li", {}, item(i))))
      : el("p", { class: "texto-suave" }, vazio));
}

async function abrirCliente(cliente, linha) {
  selecionado = cliente.id;
  for (const tr of document.querySelectorAll("#clientes-tabela tr.selecionada")) tr.classList.remove("selecionada");
  linha?.classList.add("selecionada");

  const painel = $("#clientes-detalhe");
  mostrar(painel, carregando());
  try {
    const { perfil, compras, vizinhos, recomendados } = await api.recomendacao(cliente.id);
    mostrar(painel,
      el("div", { class: "detalhe__cabecalho" },
        el("span", { class: "avatar" }, iniciais(perfil.nome)),
        el("div", {},
          el("h3", {}, perfil.nome),
          el("p", { class: "texto-suave" }, `${perfil.id} · ${perfil.perfil ?? "sem perfil"} · ${perfil.tipo ?? ""}`))),
      el("div", { class: "detalhe__numeros" },
        el("div", {}, el("strong", {}, cliente.itens_comprados), el("span", {}, "itens")),
        el("div", {}, el("strong", {}, moeda(cliente.total_gasto)), el("span", {}, "gasto total"))),
      lista("Compras", compras, "Ainda não comprou nada.", (c) => [
        el("span", {}, c.Produto),
        el("span", { class: "texto-suave" }, `${dataBr(c.Data)} · ${moeda(c.Preco)}`)]),
      lista("Clientes com gosto parecido", vizinhos, "Nenhum cliente com compras em comum.", (v) => [
        el("span", {}, `${v.Vizinho} (${v.ClienteID})`),
        el("span", { class: "texto-suave" }, `${v.ProdutosEmComum} em comum · ${v.AfinidadePct}%`)]),
      lista("Recomendações para ele", recomendados, "Sem recomendações por enquanto.", (r) => [
        el("span", {}, r.Recomendado),
        el("span", { class: "texto-suave" }, `${nomeDaCategoria(r.Categoria)} · ${moeda(r.Preco)}`)]),
      el("a", { class: "link-seta", href: "#recomendacao" }, "Análise detalhada", icone("seta_dir")));
  } catch (erro) {
    mostrar(painel, mensagemDeErro(erro));
  }
}

function renderizar() {
  const perfil = $("#clientes-perfil").value;
  let filtrados = filtrarPorTexto(clientes, $("#clientes-busca").value, ["id", "nome"]);
  if (perfil) filtrados = filtrados.filter((c) => c.perfil === perfil);
  $("#clientes-total").textContent = `${filtrados.length} de ${clientes.length} clientes`;
  mostrar($("#clientes-tabela"), tabelaDe(filtrados, COLUNAS, { vazio: "Nenhum cliente encontrado.", aoClicar: abrirCliente }));
  if (selecionado) {
    const indice = filtrados.findIndex((c) => c.id === selecionado);
    if (indice >= 0) $("#clientes-tabela tbody").children[indice].classList.add("selecionada");
  }
}

async function carregar() {
  mostrar($("#clientes-tabela"), carregando());
  try {
    const resposta = await api.clientes();
    clientes = resposta.dados;

    const select = $("#clientes-perfil");
    const atual = select.value;
    const perfis = [...new Set(clientes.map((c) => c.perfil).filter(Boolean))].sort();
    mostrar(select, el("option", { value: "" }, "Todos os perfis"),
      perfis.map((p) => el("option", { value: p, selected: p === atual }, p)));

    renderizar();
    mostrarCypher($("#clientes-cypher"), [
      { titulo: "Clientes com total de itens e valor gasto", cypher: resposta.cypher },
      {
        titulo: "Detalhe: clientes parecidos (similaridade de Jaccard sobre COMPROU)",
        cypher: "MATCH (c1:Cliente {id: $id})-[:COMPROU]->(p:Produto)<-[:COMPROU]-(c2:Cliente)\nWHERE c1 <> c2\nWITH c1, c2, count(DISTINCT p) AS intersecao\nMATCH (c1)-[:COMPROU]->(p1:Produto)\nWITH c1, c2, intersecao, count(DISTINCT p1) AS total_c1\nMATCH (c2)-[:COMPROU]->(p2:Produto)\nWITH c1, c2, intersecao, total_c1, count(DISTINCT p2) AS total_c2\nRETURN c2.label AS vizinho, intersecao,\n       toFloat(intersecao) / (total_c1 + total_c2 - intersecao) AS jaccard\nORDER BY jaccard DESC LIMIT 5",
      },
    ]);
  } catch (erro) {
    mostrar($("#clientes-tabela"), mensagemDeErro(erro));
  }
}

export default {
  iniciar() {
    $("#clientes-busca").addEventListener("input", renderizar);
    $("#clientes-perfil").addEventListener("change", renderizar);
  },
  aoMostrar: carregar,
};
