// aba 1: modelo e volumetria (o diagrama fica no html)

import { admin as api } from "../../comum/api.js";
import { $, el, mostrar, tabela, carregando, mensagemDeErro } from "../../comum/ui.js";

const MINIMO_EXIGIDO = 500;
const numero = new Intl.NumberFormat("pt-BR");

function metrica(rotulo, valor, delta) {
  return el("div", { class: "metrica" },
    el("div", { class: "metrica__rotulo" }, rotulo),
    el("div", { class: "metrica__valor" }, numero.format(valor)),
    delta && el("div", { class: "metrica__delta" }, delta));
}

async function aoMostrar() {
  const metricas = $("#modelo-metricas");
  mostrar(metricas, carregando());

  let dados;
  try {
    dados = await api.volumetria();
  } catch (erro) {
    mostrar(metricas, mensagemDeErro(erro));
    return;
  }

  const totalNos = dados.nos.reduce((soma, linha) => soma + linha.quantidade, 0);
  const totalArestas = dados.arestas.reduce((soma, linha) => soma + linha.quantidade, 0);
  const total = totalNos + totalArestas;
  const sobra = total - MINIMO_EXIGIDO;

  mostrar(metricas,
    metrica("Total de nós", totalNos),
    metrica("Total de arestas", totalArestas),
    metrica("Registros na base", total,
      `${sobra >= 0 ? "+" : ""}${numero.format(sobra)} vs. mínimo exigido (${MINIMO_EXIGIDO})`));

  mostrar($("#modelo-nos"), tabela(
    dados.nos.map((l) => ({ Entidade: l.entidade, Quantidade: l.quantidade }))));
  mostrar($("#modelo-arestas"), tabela(
    dados.arestas.map((l) => ({ Relacionamento: l.relacionamento, Quantidade: l.quantidade }))));
}

export default { aoMostrar };
