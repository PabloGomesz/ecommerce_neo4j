// cópia local do carrinho (o de verdade fica no neo4j)

import { loja as api } from "../comum/api.js";

const VAZIO = { itens: [], quantidade_total: 0, total: 0 };

let estado = VAZIO;
const ouvintes = new Set();

function definir(novo) {
  estado = novo;
  for (const ouvinte of ouvintes) ouvinte(estado);
}

export const carrinho = {
  atual: () => estado,

  quantidadeDe: (produtoId) => estado.itens.find((i) => i.id === produtoId)?.quantidade ?? 0,

  aoMudar(ouvinte) {
    ouvintes.add(ouvinte);
  },

  async carregar() {
    definir(await api.carrinho());
  },

  async adicionar(produtoId, quantidade = 1) {
    definir(await api.adicionar(produtoId, quantidade));
  },

  async alterarQuantidade(produtoId, quantidade) {
    definir(await api.alterarQuantidade(produtoId, quantidade));
  },

  async remover(produtoId) {
    definir(await api.remover(produtoId));
  },

  // vira compra e avisa a loja
  async finalizar() {
    const pedido = await api.finalizar();
    definir(VAZIO);
    document.dispatchEvent(new CustomEvent("compra-finalizada", { detail: pedido }));
    return pedido;
  },
};
