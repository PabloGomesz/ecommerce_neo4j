// arquivo principal da loja, troca de página pelo hash da url

import { auth, loja as api, sair } from "../comum/api.js";
import { $, el, mostrar, avisar } from "../comum/ui.js";
import { hidratarIcones } from "../comum/icones.js";
import { carrinho } from "./carrinho-estado.js";
import { ativarBotoesDeCarrinho, nomeDaCategoria } from "./produtos.js";
import { ativarJanelaDeAvaliacao } from "./avaliacao.js";

import vitrine, { filtrarPorCategoria } from "./vitrine.js";
import produto from "./produto.js";
import carrinhoPagina from "./carrinho.js";
import conta from "./conta.js";

const PAGINAS = { inicio: vitrine, produto, carrinho: carrinhoPagina, conta };
const PAGINA_PADRAO = "inicio";
const iniciadas = new Map(); // páginas que já rodaram o iniciar
let paginaAberta = null;
let opcoes = null;
let categoriaPendente = null;

// cabeçalho
function atualizarContador({ quantidade_total }) {
  const contador = $("#contador-carrinho");
  contador.textContent = quantidade_total > 99 ? "99+" : quantidade_total;
  contador.hidden = quantidade_total === 0;
}

function mostrarNome(nome) {
  $("#usuario-nome").textContent = nome.split(" ")[0];
}

function boasVindas(usuario) {
  const codigoNovo = sessionStorage.getItem("boasVindas");
  if (!codigoNovo) return;
  sessionStorage.removeItem("boasVindas");
  const aviso = el("div", { class: "mensagem mensagem--sucesso" },
    `Bem-vindo(a), ${usuario.nome.split(" ")[0]}! Sua conta foi criada. Seu código de cliente é `,
    el("strong", {}, codigoNovo), " — use-o para entrar nas próximas vezes.");
  $(".principal").prepend(aviso);
}

function montarBarraDeCategorias() {
  const barra = $("#barra-categorias");
  mostrar(barra, opcoes.categorias.map((categoria) => {
    const link = el("a", { href: "#inicio" }, nomeDaCategoria(categoria));
    link.addEventListener("click", (evento) => {
      evento.preventDefault();
      if (paginaAtual().nome === "inicio" && iniciadas.has("inicio")) {
        filtrarPorCategoria(categoria);
      } else {
        // filtra depois que a página inicial abrir
        categoriaPendente = categoria;
        location.hash = "#inicio";
      }
    });
    return link;
  }));
}

// navegação
function paginaAtual() {
  const [nome, ...resto] = decodeURIComponent(location.hash.slice(1)).split("/");
  return nome in PAGINAS
    ? { nome, parametro: resto.join("/") || undefined }
    : { nome: PAGINA_PADRAO };
}

function garantirIniciada(nome) {
  if (!iniciadas.has(nome)) {
    const promessa = Promise.resolve(PAGINAS[nome].iniciar?.(opcoes));
    promessa.catch(() => iniciadas.delete(nome));
    iniciadas.set(nome, promessa);
  }
  return iniciadas.get(nome);
}

async function abrirPagina() {
  const { nome, parametro } = paginaAtual();
  if (paginaAberta && paginaAberta !== nome) PAGINAS[paginaAberta].aoSair?.();
  const mudouDePagina = paginaAberta !== nome;
  paginaAberta = nome;

  $(".menu-conta").open = false;
  for (const secao of document.querySelectorAll(".visao")) {
    secao.hidden = secao.id !== `visao-${nome}`;
  }
  if (mudouDePagina || nome === "produto") window.scrollTo({ top: 0 });

  try {
    await garantirIniciada(nome);
    await PAGINAS[nome].aoMostrar?.(parametro);
    if (nome === "inicio" && categoriaPendente) {
      filtrarPorCategoria(categoriaPendente);
      categoriaPendente = null;
    }
  } catch (erro) {
    avisar("erro", erro.message, 6000);
  }
}

// início
hidratarIcones();
const usuario = await auth.sessao(); // se não tiver sessão o api.js manda pro login
mostrarNome(usuario.nome);
boasVindas(usuario);
$("#btn-sair").addEventListener("click", sair);
document.addEventListener("nome-alterado", (evento) => mostrarNome(evento.detail));

// fecha o menu da conta ao clicar fora
document.addEventListener("click", (evento) => {
  const menu = $(".menu-conta");
  if (menu.open && !menu.contains(evento.target)) menu.open = false;
});

carrinho.aoMudar(atualizarContador);
ativarBotoesDeCarrinho();
ativarJanelaDeAvaliacao();

[opcoes] = await Promise.all([
  api.filtros(),
  carrinho.carregar().catch((erro) => avisar("erro", erro.message)),
]);
montarBarraDeCategorias();

window.addEventListener("hashchange", abrirPagina);
abrirPagina();
