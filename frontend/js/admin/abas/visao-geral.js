// aba visão geral da loja

import { admin as api } from "../../comum/api.js";
import { $, el, mostrar, moeda, carregando, mensagemDeErro } from "../../comum/ui.js";
import { icone } from "../../comum/icones.js";
import { nomeDaCategoria } from "../../comum/categorias.js";
import { mostrarCypher, tabelaDe, dataBr } from "../cypher.js";

const numero = new Intl.NumberFormat("pt-BR");

function indicador(nomeIcone, rotulo, valor, detalhe) {
  return el("div", { class: "metrica indicador" },
    el("div", { class: "indicador__topo" },
      el("span", { class: "metrica__rotulo" }, rotulo),
      el("span", { class: "indicador__icone" }, icone(nomeIcone))),
    el("div", { class: "metrica__valor" }, valor),
    detalhe && el("div", { class: "metrica__detalhe" }, detalhe));
}

function barras(registros) {
  const maior = Math.max(...registros.map((r) => r.faturamento ?? 0), 1);
  return el("ul", { class: "barras" }, registros.map((r) =>
    el("li", {},
      el("div", { class: "barras__rotulo" },
        el("span", {}, nomeDaCategoria(r.categoria)),
        el("strong", {}, moeda(r.faturamento))),
      el("div", { class: "barras__trilho" },
        el("div", { class: "barras__valor", style: `width:${((r.faturamento ?? 0) / maior) * 100}%` })),
      el("div", { class: "texto-suave" }, `${numero.format(r.vendas)} vendas`))));
}

function ranking(registros) {
  return el("ol", { class: "ranking" }, registros.map((r) =>
    el("li", {},
      el("div", {},
        el("strong", {}, r.produto),
        el("div", { class: "texto-suave" }, `${r.id} · ${moeda(r.faturamento)}`)),
      el("span", { class: "selo selo--info" }, `${numero.format(r.unidades)} un.`))));
}

const COLUNAS_VENDAS = [
  { titulo: "Data", valor: (r) => dataBr(r.data) },
  { titulo: "Cliente", valor: (r) => `${r.cliente} (${r.cliente_id})` },
  { titulo: "Produto", valor: (r) => r.produto },
  { titulo: "Qtd.", valor: (r) => r.quantidade, numero: true },
  { titulo: "Total", valor: (r) => moeda(r.total), numero: true },
];

async function carregar() {
  const alvos = ["#vg-indicadores", "#vg-categorias", "#vg-top", "#vg-ultimas"].map((s) => $(s));
  alvos.forEach((a) => mostrar(a, carregando()));
  try {
    const { indicadores, por_categoria, top_produtos, ultimas_vendas } = await api.visaoGeral();
    const i = indicadores.dados[0];

    mostrar($("#vg-indicadores"),
      indicador("dinheiro", "Faturamento", moeda(i.faturamento), `${numero.format(i.unidades)} unidades vendidas`),
      indicador("recibo", "Vendas", numero.format(i.itens_vendidos), `ticket médio ${moeda(i.ticket_medio)}`),
      indicador("usuarios", "Clientes", numero.format(i.clientes), `${numero.format(i.itens_em_carrinhos)} itens em carrinhos`),
      indicador("pacote", "Produtos", numero.format(i.produtos),
        `nota média ${i.nota_media ?? "—"} · ${numero.format(i.avaliacoes)} avaliações`));

    mostrar($("#vg-categorias"), barras(por_categoria.dados));
    mostrar($("#vg-top"), ranking(top_produtos.dados));
    mostrar($("#vg-ultimas"), tabelaDe(ultimas_vendas.dados, COLUNAS_VENDAS, { vazio: "Nenhuma venda ainda." }));

    mostrarCypher($("#vg-cypher"), [
      { titulo: "Indicadores (subconsultas CALL agregando nós e arestas)", cypher: indicadores.cypher },
      { titulo: "Faturamento por departamento", cypher: por_categoria.cypher },
      { titulo: "Produtos mais vendidos", cypher: top_produtos.cypher },
      { titulo: "Últimas vendas", cypher: ultimas_vendas.cypher },
    ]);
  } catch (erro) {
    mostrar($("#vg-indicadores"), mensagemDeErro(erro));
    alvos.slice(1).forEach((a) => mostrar(a));
  }
}

// recarrega toda vez que abre a aba
export default { aoMostrar: carregar };
