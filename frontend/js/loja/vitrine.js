// página inicial: recomendações e catálogo com filtros

import { loja as api } from "../comum/api.js";
import { $, el, mostrar, preencherSelect, carregando, mensagemDeErro } from "../comum/ui.js";
import { gradeDeCards, nomeDaCategoria } from "./produtos.js";

const elementos = {};
let pagina = 0;
let recomendacoesDesatualizadas = false;
let ultimaBusca = 0; // pra ignorar resposta antiga que chegar depois

// recomendações
async function carregarRecomendacoes() {
  mostrar(elementos.recomendados, carregando());
  try {
    const { tipo, itens } = await api.recomendacoes();
    const personalizada = tipo === "personalizada";
    $("#titulo-recomendados").textContent = personalizada ? "Recomendados para você" : "Mais vendidos";
    $("#subtitulo-recomendados").textContent = personalizada
      ? "Selecionados a partir das suas compras."
      : "Os produtos favoritos dos nossos clientes.";
    gradeDeCards(elementos.recomendados, itens.slice(0, 8), {
      selo: () => (personalizada ? "Para você" : "Mais vendido"),
    });
  } catch (erro) {
    mostrar(elementos.recomendados, mensagemDeErro(erro));
  }
}

// catálogo
function parametrosDoFiltro() {
  const form = new FormData(elementos.filtros);
  const parametros = new URLSearchParams();
  for (const categoria of form.getAll("categoria")) parametros.append("categoria", categoria);
  for (const marca of form.getAll("marca")) parametros.append("marca", marca);
  for (const campo of ["busca", "preco_min", "preco_max", "ordem"]) {
    parametros.set(campo, form.get(campo) ?? "");
  }
  parametros.set("pagina", pagina);
  return parametros;
}

function tituloDoCatalogo() {
  const busca = elementos.busca.value.trim();
  const categorias = new FormData(elementos.filtros).getAll("categoria");
  if (busca) return `Resultados para “${busca}”`;
  if (categorias.length === 1) return nomeDaCategoria(categorias[0]);
  return "Todos os produtos";
}

async function carregarCatalogo() {
  const numero = ++ultimaBusca;
  mostrar(elementos.catalogo, carregando());

  let resposta;
  try {
    resposta = await api.catalogo(parametrosDoFiltro());
  } catch (erro) {
    if (numero === ultimaBusca) mostrar(elementos.catalogo, mensagemDeErro(erro));
    return;
  }
  if (numero !== ultimaBusca) return;

  pagina = resposta.pagina;
  $("#titulo-catalogo").textContent = tituloDoCatalogo();
  elementos.resumo.textContent = resposta.total
    ? `${resposta.total} ${resposta.total === 1 ? "produto" : "produtos"}`
    : "";
  gradeDeCards(elementos.catalogo, resposta.itens, {
    vazio: "Não encontramos produtos com esses filtros. Tente outra busca.",
  });

  elementos.anterior.disabled = pagina === 0;
  elementos.proxima.disabled = pagina >= resposta.paginas - 1;
  elementos.paginaAtual.textContent = resposta.total ? `Página ${pagina + 1} de ${resposta.paginas}` : "";
}

// mudou filtro, volta pra primeira página
function filtroAlterado() {
  pagina = 0;
  carregarCatalogo();
}

function debounce(funcao, esperaMs) {
  let temporizador;
  return (...argumentos) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => funcao(...argumentos), esperaMs);
  };
}

function caixasDeMarcar(container, nome, valores, rotulo = (v) => v) {
  mostrar(container, valores.map((valor) =>
    el("label", { class: "marcar" }, el("input", { type: "checkbox", name: nome, value: valor }), rotulo(valor))));
}

function rolarParaCatalogo() {
  $("#catalogo-topo").scrollIntoView({ behavior: "smooth", block: "start" });
}

// clique na barra de departamentos
export function filtrarPorCategoria(categoria) {
  for (const caixa of elementos.filtros.querySelectorAll('input[name="categoria"]')) {
    caixa.checked = caixa.value === categoria;
  }
  filtroAlterado();
  rolarParaCatalogo();
}

async function iniciar(opcoes) {
  Object.assign(elementos, {
    filtros: $("#filtros"),
    ordem: $("#ordem"),
    busca: $(".loja-topo__busca"),
    recomendados: $("#recomendados"),
    catalogo: $("#catalogo"),
    resumo: $("#resumo-catalogo"),
    anterior: $("#pagina-anterior"),
    proxima: $("#pagina-proxima"),
    paginaAtual: $("#pagina-atual"),
  });

  // busca e ordem ficam fora do form mas usam o atributo form
  elementos.filtros.addEventListener("change", filtroAlterado);
  elementos.ordem.addEventListener("change", filtroAlterado);
  elementos.busca.addEventListener("input", debounce(() => {
    if (location.hash.startsWith("#inicio") || !location.hash) rolarParaCatalogo();
    else location.hash = "#inicio";
    filtroAlterado();
  }, 350));
  elementos.filtros.addEventListener("submit", (evento) => evento.preventDefault());
  elementos.filtros.addEventListener("reset", () => setTimeout(filtroAlterado));

  $("#btn-ver-ofertas").addEventListener("click", rolarParaCatalogo);
  elementos.anterior.addEventListener("click", () => { pagina -= 1; carregarCatalogo(); rolarParaCatalogo(); });
  elementos.proxima.addEventListener("click", () => { pagina += 1; carregarCatalogo(); rolarParaCatalogo(); });

  // depois de comprar recarrega as recomendações
  document.addEventListener("compra-finalizada", () => { recomendacoesDesatualizadas = true; });

  preencherSelect(elementos.ordem, opcoes.ordenacoes, { valor: (o) => o.chave, rotulo: (o) => o.rotulo });
  caixasDeMarcar($("#filtro-categorias"), "categoria", opcoes.categorias, nomeDaCategoria);
  caixasDeMarcar($("#filtro-marcas"), "marca", opcoes.marcas);

  await Promise.all([carregarRecomendacoes(), carregarCatalogo()]);
}

async function aoMostrar() {
  if (recomendacoesDesatualizadas) {
    recomendacoesDesatualizadas = false;
    await carregarRecomendacoes();
  }
}

export default { iniciar, aoMostrar };
