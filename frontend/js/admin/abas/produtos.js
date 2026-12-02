// aba produtos, com edição de preço na tabela

import { admin as api } from "../../comum/api.js";
import { $, el, mostrar, moeda, carregando, mensagemDeErro, avisar } from "../../comum/ui.js";
import { icone } from "../../comum/icones.js";
import { nomeDaCategoria } from "../../comum/categorias.js";
import { mostrarCypher, filtrarPorTexto, tabelaDe } from "../cypher.js";

let produtos = [];

function celulaPreco(produto) {
  const valor = el("span", {}, moeda(produto.preco));
  const editar = el("button", { class: "botao-icone", type: "button", title: "Alterar preço", "aria-label": `Alterar preço de ${produto.nome}` }, icone("editar"));
  const celula = el("span", { class: "preco-editavel" }, valor, editar);

  editar.addEventListener("click", (evento) => {
    evento.stopPropagation();
    const campo = el("input", { type: "number", min: "0.01", step: "0.01", value: produto.preco, class: "campo-preco", "aria-label": "Novo preço" });
    const salvar = el("button", { class: "botao botao--primario botao--pequeno", type: "submit" }, "Salvar");
    const cancelar = el("button", { class: "botao botao--fantasma botao--pequeno", type: "button", "aria-label": "Cancelar" }, icone("fechar"));
    const form = el("form", { class: "preco-form" }, campo, salvar, cancelar);

    cancelar.addEventListener("click", () => form.replaceWith(celula));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const novo = Number(campo.value);
      if (!(novo > 0)) return avisar("alerta", "Informe um preço maior que zero.");
      salvar.disabled = true;
      try {
        await api.atualizarPreco(produto.id, novo);
        produto.preco = novo;
        valor.textContent = moeda(novo);
        form.replaceWith(celula);
        avisar("sucesso", `Preço de ${produto.nome} atualizado para ${moeda(novo)}.`);
        document.dispatchEvent(new CustomEvent("base-alterada"));
      } catch (erro) {
        salvar.disabled = false;
        avisar("erro", erro.message);
      }
    });
    celula.replaceWith(form);
    campo.focus();
    campo.select();
  });
  return celula;
}

const COLUNAS = [
  { titulo: "Código", valor: (p) => el("code", {}, p.id) },
  { titulo: "Produto", valor: (p) => el("div", { class: "celula-produto" }, el("strong", {}, p.nome), el("span", {}, p.marca)) },
  { titulo: "Departamento", valor: (p) => nomeDaCategoria(p.categoria) },
  { titulo: "Preço", valor: celulaPreco, numero: true },
  { titulo: "Vendas", valor: (p) => p.vendas, numero: true },
  { titulo: "Unidades", valor: (p) => p.unidades, numero: true },
  { titulo: "Avaliação", valor: (p) => (p.avaliacoes
      ? el("span", {}, el("span", { class: "estrela-mini" }, "★ "), `${p.nota} `, el("span", { class: "texto-suave" }, `(${p.avaliacoes})`))
      : "—"), numero: true },
];

function renderizar() {
  const categoria = $("#produtos-categoria").value;
  let lista = filtrarPorTexto(produtos, $("#produtos-busca").value, ["id", "nome", "marca"]);
  if (categoria) lista = lista.filter((p) => p.categoria === categoria);
  $("#produtos-total").textContent = `${lista.length} de ${produtos.length} produtos`;
  mostrar($("#produtos-tabela"), tabelaDe(lista, COLUNAS, { vazio: "Nenhum produto encontrado." }));
}

async function carregar() {
  mostrar($("#produtos-tabela"), carregando());
  try {
    const resposta = await api.produtos();
    produtos = resposta.dados;

    const select = $("#produtos-categoria");
    const atual = select.value;
    const categorias = [...new Set(produtos.map((p) => p.categoria))].sort();
    mostrar(select, el("option", { value: "" }, "Todos os departamentos"),
      categorias.map((c) => el("option", { value: c, selected: c === atual }, nomeDaCategoria(c))));

    renderizar();
    mostrarCypher($("#produtos-cypher"), [
      { titulo: "Produtos com departamento, marca, vendas e avaliações", cypher: resposta.cypher },
      {
        titulo: "Alteração de preço (ícone de lápis na tabela)",
        cypher: "MATCH (p:Produto {id: $id})\nWITH p, p.preco AS preco_antigo\nSET p.preco = $preco, p.atualizado_em = date()\nRETURN p.id AS id, p.label AS produto,\n       preco_antigo AS preco_anterior, p.preco AS preco_novo",
      },
    ]);
  } catch (erro) {
    mostrar($("#produtos-tabela"), mensagemDeErro(erro));
  }
}

export default {
  iniciar() {
    $("#produtos-busca").addEventListener("input", renderizar);
    $("#produtos-categoria").addEventListener("change", renderizar);
  },
  aoMostrar: carregar,
};
