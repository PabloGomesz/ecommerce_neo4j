// aba vendas mais recentes

import { admin as api } from "../../comum/api.js";
import { $, el, mostrar, moeda, carregando, mensagemDeErro } from "../../comum/ui.js";
import { mostrarCypher, filtrarPorTexto, tabelaDe, dataBr } from "../cypher.js";

let vendas = [];

const COLUNAS = [
  { titulo: "Data", valor: (v) => dataBr(v.data) },
  { titulo: "Cliente", valor: (v) => el("div", { class: "celula-produto" }, el("strong", {}, v.cliente), el("span", {}, v.cliente_id)) },
  { titulo: "Produto", valor: (v) => v.produto },
  { titulo: "Qtd.", valor: (v) => v.quantidade, numero: true },
  { titulo: "Total", valor: (v) => moeda(v.total), numero: true },
];

function renderizar() {
  const lista = filtrarPorTexto(vendas, $("#vendas-busca").value, ["cliente", "cliente_id", "produto"]);
  const total = lista.reduce((soma, v) => soma + (v.total ?? 0), 0);
  $("#vendas-total").textContent = `${lista.length} vendas · ${moeda(total)}`;
  mostrar($("#vendas-tabela"), tabelaDe(lista, COLUNAS, { vazio: "Nenhuma venda encontrada." }));
}

async function carregar() {
  mostrar($("#vendas-tabela"), carregando());
  try {
    const resposta = await api.vendas();
    vendas = resposta.dados;
    renderizar();
    mostrarCypher($("#vendas-cypher"), [
      { titulo: "Vendas mais recentes ($limite = 200)", cypher: resposta.cypher },
    ]);
  } catch (erro) {
    mostrar($("#vendas-tabela"), mensagemDeErro(erro));
  }
}

export default {
  iniciar() { $("#vendas-busca").addEventListener("input", renderizar); },
  aoMostrar: carregar,
};
