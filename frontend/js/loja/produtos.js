// partes de produto usadas em várias páginas da loja

import { el, mostrar, moeda, avisar } from "../comum/ui.js";
import { icone } from "../comum/icones.js";
import { nomeDaCategoria } from "../comum/categorias.js";
import { carrinho } from "./carrinho-estado.js";

export const PARCELAS = 10;

const formatoNota = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// ícone e cores de cada departamento (no lugar de foto)
const DEPARTAMENTOS = {
  Notebooks:     { icone: "notebook",   tom: "#4f46e5", fundo: "#eef0ff" },
  Smartphones:   { icone: "smartphone", tom: "#0284c7", fundo: "#e8f5fd" },
  Perifericos:   { icone: "mouse",      tom: "#9333ea", fundo: "#f5edff" },
  Hardware:      { icone: "chip",       tom: "#059669", fundo: "#e7f8f1" },
  Monitores:     { icone: "monitor",    tom: "#2563eb", fundo: "#ebf2ff" },
  Audio:         { icone: "fone",       tom: "#e11d48", fundo: "#fff0f2" },
  Redes:         { icone: "wifi",       tom: "#0891b2", fundo: "#e6f8fb" },
  "Smart Home":  { icone: "casa",       tom: "#d97706", fundo: "#fff6e5" },
  Armazenamento: { icone: "disco",      tom: "#475569", fundo: "#eff2f6" },
  Acessorios:    { icone: "sacola",     tom: "#ea580c", fundo: "#fff2e8" },
};
const PADRAO = { icone: "pacote", tom: "#6a6a78", fundo: "#f3f3f6" };

const departamento = (categoria) => DEPARTAMENTOS[categoria] ?? PADRAO;

export const iconeDaCategoria = (categoria) => icone(departamento(categoria).icone);
export { nomeDaCategoria };
export const linkDoProduto = (id) => `#produto/${encodeURIComponent(id)}`;
export const parcela = (preco) => `${PARCELAS}x de ${moeda(preco / PARCELAS)} sem juros`;

// variáveis de cor pro css
export function estiloDaCategoria(categoria) {
  const { tom, fundo } = departamento(categoria);
  return `--tom:${tom};--tom-fundo:${fundo}`;
}

export function visualDoProduto(categoria, { classe = "visual", href } = {}) {
  const atributos = { class: classe, style: estiloDaCategoria(categoria) };
  if (href) Object.assign(atributos, { href, "aria-hidden": "true", tabindex: "-1" });
  return el(href ? "a" : "div", atributos, iconeDaCategoria(categoria));
}

// estrelas de 1 a 5
export function estrelasFixas(nota) {
  return el("span", { class: "estrelas", role: "img", "aria-label": `${nota} de 5 estrelas` },
    el("span", { class: "estrelas__cheias" }, "★".repeat(nota)),
    el("span", { class: "estrelas__vazias" }, "★".repeat(5 - nota)));
}

export function estrelas(media, quantidade, { mostrarQuantidade = true } = {}) {
  if (!quantidade || media == null) {
    return el("div", { class: "classificacao classificacao--vazia" }, "Sem avaliações ainda");
  }
  return el("div", { class: "classificacao", title: `${formatoNota.format(media)} de 5` },
    estrelasFixas(Math.round(media)),
    el("span", { class: "classificacao__valor" }, formatoNota.format(media)),
    mostrarQuantidade && el("span", { class: "classificacao__quantidade" }, `(${quantidade})`));
}

// botão de adicionar ao carrinho
export function botaoCarrinho(produtoId, { grande = false } = {}) {
  const botao = el("button", {
    type: "button",
    class: `botao card__botao${grande ? " botao--grande botao--primario" : ""}`,
    "data-adicionar": produtoId,
  });
  atualizarBotao(botao);
  return botao;
}

function atualizarBotao(botao) {
  const quantidade = carrinho.quantidadeDe(botao.dataset.adicionar);
  botao.replaceChildren(
    icone(quantidade ? "check" : "carrinho"),
    quantidade ? `No carrinho (${quantidade})` : "Adicionar");
  botao.classList.toggle("card__botao--no-carrinho", quantidade > 0);
}

// um listener só pra todos os botões de adicionar
export function ativarBotoesDeCarrinho() {
  document.addEventListener("click", async (evento) => {
    const botao = evento.target.closest("[data-adicionar]");
    if (!botao) return;

    botao.disabled = true;
    try {
      await carrinho.adicionar(botao.dataset.adicionar);
      avisar("sucesso", "Produto adicionado ao carrinho.", 2500);
    } catch (erro) {
      avisar("erro", erro.message);
    } finally {
      botao.disabled = false;
    }
  });
  carrinho.aoMudar(() => {
    for (const botao of document.querySelectorAll("[data-adicionar]")) atualizarBotao(botao);
  });
}

// card
export function cardProduto(produto, { selo } = {}) {
  const link = linkDoProduto(produto.id);
  return el("article", { class: "card" },
    el("div", { class: "card__topo" },
      visualDoProduto(produto.categoria, { classe: "card__imagem", href: link }),
      selo && el("span", { class: "card__selo" }, icone("brilho"), selo)),
    el("div", { class: "card__corpo" },
      el("div", { class: "card__meta" }, produto.marca),
      el("a", { class: "card__nome", href: link }, produto.nome),
      estrelas(produto.nota_media, produto.avaliacoes),
      el("div", { class: "card__rodape" },
        el("div", {},
          el("div", { class: "card__preco" }, moeda(produto.preco)),
          el("div", { class: "card__parcela" }, parcela(produto.preco))),
        botaoCarrinho(produto.id))));
}

export function gradeDeCards(container, produtos, { vazio, selo } = {}) {
  if (!produtos.length) {
    mostrar(container, el("div", { class: "vazio vazio--grade" },
      el("div", { class: "vazio__icone" }, icone("busca")),
      el("p", {}, vazio ?? "Nenhum produto por aqui.")));
    return;
  }
  mostrar(container, produtos.map((p) => cardProduto(p, { selo: selo?.(p) })));
}
