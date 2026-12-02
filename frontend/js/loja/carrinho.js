// página do carrinho

import { $, el, mostrar, mensagem, moeda, avisar } from "../comum/ui.js";
import { carrinho } from "./carrinho-estado.js";
import { icone } from "../comum/icones.js";
import { linkDoProduto, parcela, visualDoProduto } from "./produtos.js";

const MAXIMO_POR_ITEM = 99;

function linhaDoItem(item) {
  const alterar = (delta) => async () => {
    const nova = item.quantidade + delta;
    try {
      if (nova < 1) await carrinho.remover(item.id);
      else await carrinho.alterarQuantidade(item.id, Math.min(nova, MAXIMO_POR_ITEM));
    } catch (erro) {
      avisar("erro", erro.message);
    }
  };

  const botao = (texto, rotulo, acao, desabilitado = false) => {
    const b = el("button", { type: "button", class: "quantidade__botao", "aria-label": rotulo, disabled: desabilitado }, texto);
    b.addEventListener("click", acao);
    return b;
  };

  const remover = el("button", { type: "button", class: "link-perigo" }, icone("lixeira"), "Remover");
  remover.addEventListener("click", alterar(-item.quantidade));

  return el("article", { class: "item-carrinho" },
    visualDoProduto(item.categoria, { classe: "item-carrinho__imagem", href: linkDoProduto(item.id) }),
    el("div", { class: "item-carrinho__info" },
      el("div", { class: "card__meta" }, item.marca),
      el("a", { class: "card__nome", href: linkDoProduto(item.id) }, item.nome),
      el("div", { class: "texto-suave" }, `${moeda(item.preco)} cada`),
      remover),
    el("div", { class: "quantidade" },
      botao(icone("menos"), "Diminuir quantidade", alterar(-1)),
      el("span", { class: "quantidade__valor" }, item.quantidade),
      botao(icone("mais"), "Aumentar quantidade", alterar(+1), item.quantidade >= MAXIMO_POR_ITEM)),
    el("div", { class: "item-carrinho__subtotal" }, moeda(item.subtotal)));
}

function vazio() {
  return el("div", { class: "vazio painel" },
    el("div", { class: "vazio__icone" }, icone("carrinho")),
    el("h3", {}, "Seu carrinho está vazio"),
    el("p", {}, "Que tal dar uma olhada nas nossas ofertas?"),
    el("a", { class: "botao botao--primario", href: "#inicio" }, "Ver produtos"));
}

function desenhar({ itens, quantidade_total, total }) {
  $("#carrinho-conteudo").hidden = itens.length === 0;
  $("#resumo-itens").textContent = quantidade_total;
  $("#resumo-subtotal").textContent = moeda(total);
  $("#resumo-total").textContent = moeda(total);
  $("#resumo-parcelas").textContent = total ? `ou ${parcela(total)}` : "";

  const aviso = $("#pedido-concluido");
  if (!itens.length) {
    // se acabou de comprar deixa a confirmação no lugar
    if (!aviso.querySelector(".confirmacao")) mostrar(aviso, vazio());
    return;
  }
  mostrar(aviso);
  mostrar($("#carrinho-itens"), itens.map(linhaDoItem));
}

function confirmacao(pedido) {
  return el("div", { class: "confirmacao painel" },
    el("div", { class: "vazio__icone" }, icone("check")),
    el("h3", {}, "Pedido realizado com sucesso!"),
    el("p", {}, `${pedido.itens.length} ${pedido.itens.length === 1 ? "produto" : "produtos"} · total ${moeda(pedido.total)}`),
    el("p", { class: "texto-suave" }, "Você pode acompanhar a entrega em Meus pedidos."),
    el("div", { class: "confirmacao__acoes" },
      el("a", { class: "botao botao--primario", href: "#conta/pedidos" }, "Ver meus pedidos"),
      el("a", { class: "botao botao--fantasma", href: "#inicio" }, "Continuar comprando")));
}

function iniciar() {
  carrinho.aoMudar(desenhar);

  $("#btn-finalizar").addEventListener("click", async (evento) => {
    const botao = evento.currentTarget;
    botao.disabled = true;
    try {
      const pedido = await carrinho.finalizar();
      mostrar($("#pedido-concluido"), confirmacao(pedido));
    } catch (erro) {
      mostrar($("#pedido-concluido"), mensagem("erro", erro.message));
    } finally {
      botao.disabled = false;
    }
  });
}

function aoSair() {
  // limpa a confirmação ao sair
  if (!carrinho.atual().itens.length) mostrar($("#pedido-concluido"));
}

export default { iniciar, aoMostrar: () => desenhar(carrinho.atual()), aoSair };
