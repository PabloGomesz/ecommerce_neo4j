// página minha conta

import { loja as api } from "../comum/api.js";
import { $, el, mostrar, moeda, carregando, mensagem, mensagemDeErro, aoEnviar } from "../comum/ui.js";
import { icone } from "../comum/icones.js";
import { estrelasFixas, linkDoProduto, visualDoProduto } from "./produtos.js";
import { dataCurta } from "./produto.js";
import { abrirAvaliacao } from "./avaliacao.js";

const SECAO_PADRAO = "pedidos";
const SECOES = ["pedidos", "avaliacoes", "dados"];

const formatoDataLonga = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

function dataLonga(iso) {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return formatoDataLonga.format(new Date(ano, mes - 1, dia));
}

function hojeIso() {
  const hoje = new Date();
  const doisDigitos = (n) => String(n).padStart(2, "0");
  return `${hoje.getFullYear()}-${doisDigitos(hoje.getMonth() + 1)}-${doisDigitos(hoje.getDate())}`;
}

const iniciais =(nome) => nome.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

// resumo
async function carregarResumo() {
  const conta = await api.conta();
  $("#conta-avatar").textContent = iniciais(conta.nome);
  $("#conta-nome").textContent = conta.nome;
  $("#conta-codigo").textContent = `Cliente ${conta.id}`;

  const caixa = (nomeIcone, rotulo, valor) =>
    el("div", { class: "conta__indicador" }, icone(nomeIcone),
      el("div", {}, el("span", {}, rotulo), el("strong", {}, valor)));
  mostrar($("#conta-resumo"),
    caixa("pacote", "Pedidos", conta.pedidos),
    caixa("dinheiro", "Total em compras", moeda(conta.total_gasto)),
    caixa("estrela", "Avaliações", conta.avaliacoes));

  const form = $("#form-dados");
  form.elements.nome.value = conta.nome;
  form.elements.codigo.value = conta.id;
  form.elements.perfil.value = conta.perfil;
}

// pedidos
function itemDoPedido(item) {
  let avaliacao;
  if (item.minha_nota) {
    avaliacao = el("span", { class: "pedido__nota" }, "Sua nota", estrelasFixas(item.minha_nota));
  } else {
    avaliacao = el("button", { type: "button", class: "botao botao--fantasma botao--pequeno" }, icone("estrela"), "Avaliar");
    avaliacao.addEventListener("click", () => abrirAvaliacao(item));
  }

  return el("div", { class: "pedido__item" },
    visualDoProduto(item.categoria, { classe: "pedido__icone", href: linkDoProduto(item.id) }),
    el("div", {},
      el("a", { class: "pedido__nome", href: linkDoProduto(item.id) }, item.nome),
      el("div", { class: "texto-suave" }, `${item.quantidade} × ${moeda(item.preco)}`)),
    avaliacao,
    el("span", { class: "pedido__subtotal" }, moeda(item.subtotal)));
}

function pedido(data, itens) {
  const total = itens.reduce((soma, i) => soma + i.subtotal, 0);
  return el("article", { class: "pedido painel" },
    el("header", { class: "pedido__cabecalho" },
      el("div", {}, el("span", { class: "texto-suave" }, "Pedido feito em"), el("strong", {}, dataLonga(data))),
      data === hojeIso()
        ? el("span", { class: "selo selo--preparando" }, "Em preparação")
        : el("span", { class: "selo selo--entregue" }, "Entregue"),
      el("div", {}, el("span", { class: "texto-suave" }, "Total"), el("strong", {}, moeda(total)))),
    itens.map(itemDoPedido));
}

async function carregarPedidos() {
  const container = $("#lista-pedidos");
  mostrar(container, carregando());
  try {
    const itens = await api.pedidos();
    if (!itens.length) {
      mostrar(container, el("div", { class: "vazio painel" },
        el("div", { class: "vazio__icone" }, icone("pacote")),
        el("h3", {}, "Você ainda não fez nenhum pedido"),
        el("a", { class: "botao botao--primario", href: "#inicio" }, "Começar a comprar")));
      return;
    }
    // mesmo dia = mesmo pedido
    const porData = Map.groupBy(itens, (item) => item.data);
    mostrar(container, [...porData].map(([data, grupo]) => pedido(data, grupo)));
  } catch (erro) {
    mostrar(container, mensagemDeErro(erro));
  }
}

// avaliações
async function carregarAvaliacoes() {
  const container = $("#lista-avaliacoes");
  mostrar(container, carregando());
  try {
    const avaliacoes = await api.avaliacoes();
    if (!avaliacoes.length) {
      mostrar(container, el("div", { class: "vazio painel" },
        el("div", { class: "vazio__icone" }, icone("estrela")),
        el("h3", {}, "Você ainda não avaliou nenhum produto"),
        el("p", {}, "Avalie suas compras em Meus pedidos."),
        el("a", { class: "botao botao--fantasma", href: "#conta/pedidos" }, "Ir para meus pedidos")));
      return;
    }
    mostrar(container, avaliacoes.map((a) =>
      el("article", { class: "minha-avaliacao painel" },
        visualDoProduto(a.categoria, { classe: "pedido__icone", href: linkDoProduto(a.produto_id) }),
        el("div", {},
          el("a", { class: "pedido__nome", href: linkDoProduto(a.produto_id) }, a.produto),
          el("div", {},
            estrelasFixas(a.nota),
            el("span", { class: "texto-suave" }, ` · ${dataCurta(a.data)}`)),
          a.comentario && el("p", {}, a.comentario)))));
  } catch (erro) {
    mostrar(container, mensagemDeErro(erro));
  }
}

const CARREGAR = { pedidos: carregarPedidos, avaliacoes: carregarAvaliacoes, dados: null };

function iniciar() {
  aoEnviar($("#form-dados"), $("#saida-dados"), async ({ nome, perfil }) => {
    const atualizado = await api.atualizarConta({ nome, perfil });
    document.dispatchEvent(new CustomEvent("nome-alterado", { detail: atualizado.nome }));
    await carregarResumo();
    return mensagem("sucesso", "Dados atualizados.");
  });

  aoEnviar($("#form-senha"), $("#saida-senha"), async (dados) => {
    await api.alterarSenha(dados);
    $("#form-senha").reset();
    return mensagem("sucesso", "Senha alterada.");
  });

  // depois de avaliar atualiza pedidos e resumo
  document.addEventListener("avaliacao-enviada", () => {
    carregarResumo();
    carregarPedidos();
  });
}

async function aoMostrar(secao) {
  secao = SECOES.includes(secao) ? secao : SECAO_PADRAO;
  for (const link of document.querySelectorAll(".conta__links a")) {
    if (link.dataset.secao === secao) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  for (const bloco of document.querySelectorAll(".conta__secao")) {
    bloco.hidden = bloco.dataset.secao !== secao;
  }
  await Promise.all([carregarResumo(), CARREGAR[secao]?.()]);
}

export default { iniciar, aoMostrar };
