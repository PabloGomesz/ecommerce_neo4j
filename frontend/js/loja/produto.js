// página do produto

import { loja as api } from "../comum/api.js";
import { $, el, mostrar, moeda, carregando, mensagemDeErro } from "../comum/ui.js";
import { icone } from "../comum/icones.js";
import {
  botaoCarrinho, estrelas, estrelasFixas, gradeDeCards, nomeDaCategoria, parcela, visualDoProduto,
} from "./produtos.js";

const formatoData = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" });

// ex: "2026-09-10" vira "10 de set. de 2026"
export function dataCurta(iso) {
  if (!iso) return "";
  const [ano, mes, dia] = iso.split("-").map(Number);
  return formatoData.format(new Date(ano, mes - 1, dia));
}

// ex: "Lucas Silva" vira "Lucas S."
const nomePublico = (nome) => {
  const [primeiro, ...resto] = nome.split(" ");
  return resto.length ? `${primeiro} ${resto.at(-1)[0]}.` : primeiro;
};

function distribuicaoDeNotas(distribuicao, total) {
  return el("div", { class: "distribuicao" },
    [5, 4, 3, 2, 1].map((nota) => {
      const quantidade = distribuicao[nota] ?? 0;
      const porcentagem = total ? Math.round((quantidade / total) * 100) : 0;
      return el("div", { class: "distribuicao__linha" },
        el("span", {}, `${nota} ★`),
        el("span", { class: "distribuicao__barra" },
          el("span", { style: `width: ${porcentagem}%` })),
        el("span", {}, quantidade));
    }));
}

const iniciais = (nome) => nome.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

function avaliacao(item) {
  return el("article", { class: "avaliacao" },
    el("div", { class: "avatar" }, iniciais(item.autor)),
    el("div", {},
      el("div", { class: "avaliacao__topo" },
        el("strong", {}, nomePublico(item.autor)),
        el("span", { class: "texto-suave" }, dataCurta(item.data))),
      estrelasFixas(item.nota),
      item.comentario && el("p", {}, item.comentario),
      el("span", { class: "selo selo--verificado" }, icone("check"), "Compra verificada")));
}

function pagina(p) {
  const tambem = el("div", { class: "grade-cards" });
  gradeDeCards(tambem, p.tambem_compraram);

  return [
    el("nav", { class: "trilha", "aria-label": "Você está em" },
      el("a", { href: "#inicio" }, "Início"), icone("seta_dir"),
      el("span", {}, nomeDaCategoria(p.categoria)), icone("seta_dir"),
      el("span", {}, p.marca)),

    el("div", { class: "produto" },
      visualDoProduto(p.categoria, { classe: "produto__imagem" }),
      el("div", { class: "produto__info" },
        el("div", { class: "card__meta" }, `${p.marca} · Cód. ${p.id}`),
        el("h1", {}, p.nome),
        el("div", { class: "produto__linha" },
          el("a", { href: "#avaliacoes-produto", class: "produto__nota" }, estrelas(p.nota_media, p.avaliacoes)),
          p.vendas ? el("span", { class: "produto__vendidos" }, `· ${p.vendas} vendidos`) : null),

        el("div", { class: "produto__compra" },
          el("div", {},
            el("div", { class: "produto__preco" }, moeda(p.preco)),
            el("div", { class: "produto__parcela" }, `ou ${parcela(p.preco)}`)),
          botaoCarrinho(p.id, { grande: true }),
          el("ul", { class: "produto__vantagens" },
            el("li", {}, icone("caminhao"), "Frete grátis para todo o Brasil"),
            el("li", {}, icone("devolucao"), "Devolução grátis em até 7 dias"),
            el("li", {}, icone("escudo"), "Garantia de 12 meses"))),

        el("h4", { class: "ficha__titulo" }, "Ficha técnica"),
        el("dl", { class: "ficha" },
          el("div", {}, el("dt", {}, "Marca"), el("dd", {}, p.marca)),
          el("div", {}, el("dt", {}, "Departamento"), el("dd", {}, nomeDaCategoria(p.categoria))),
          el("div", {}, el("dt", {}, "Tipo"), el("dd", {}, p.tipo))))),

    p.tambem_compraram.length
      ? el("section", { class: "secao-produto" },
          el("h2", {}, "Quem comprou este produto também comprou"), tambem)
      : null,

    el("section", { class: "secao-produto", id: "avaliacoes-produto" },
      el("h2", {}, "Avaliações de clientes"),
      p.avaliacoes
        ? el("div", { class: "avaliacoes" },
            el("div", { class: "avaliacoes__resumo painel" },
              el("div", { class: "avaliacoes__media" }, p.nota_media.toFixed(1).replace(".", ",")),
              estrelasFixas(Math.round(p.nota_media)),
              el("p", { class: "texto-suave" }, `${p.avaliacoes} ${p.avaliacoes === 1 ? "avaliação" : "avaliações"}`),
              distribuicaoDeNotas(p.distribuicao, p.avaliacoes)),
            el("div", { class: "avaliacoes__lista" }, p.lista_avaliacoes.map(avaliacao)))
        : el("p", { class: "texto-suave" }, "Este produto ainda não tem avaliações.")),
  ];
}

async function aoMostrar(produtoId) {
  const container = $("#visao-produto");
  mostrar(container, carregando());
  try {
    const produto = await api.produto(produtoId);
    document.title = `${produto.nome} — GrafoShop`;
    mostrar(container, pagina(produto));
  } catch (erro) {
    mostrar(container, mensagemDeErro(erro),
      el("a", { class: "botao botao--fantasma", href: "#inicio" }, "Voltar para a loja"));
  }
}

function aoSair() {
  document.title = "GrafoShop — Tecnologia que combina com você";
}

export default { aoMostrar, aoSair };
