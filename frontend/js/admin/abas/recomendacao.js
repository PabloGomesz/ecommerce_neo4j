// aba 4: recomendação (jaccard) e caminho mais curto

import { admin as api } from "../../comum/api.js";
import { $, el, mensagem, aoEnviar, moeda } from "../../comum/ui.js";
import { nomeDaCategoria } from "../../comum/categorias.js";
import { tabelaDe, dataBr } from "../cypher.js";
import { atualizarSugestoesDeClientes } from "../dados.js";

// recomendação

function iniciais(nome) {
  return nome.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

// porcentagem com barrinha
function afinidade(pct) {
  const valor = Number(pct) || 0;
  return el("span", { class: "afinidade" },
    el("span", { class: "afinidade__barra" },
      el("span", { style: `width: ${Math.min(valor, 100)}%` })),
    `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
}

// bloco de cada passo do resultado
function etapa(numero, titulo, descricao, conteudo, classe = "") {
  return el("section", { class: `etapa ${classe}`.trim() },
    el("header", { class: "etapa__cabecalho" },
      el("span", { class: "etapa__numero" }, numero),
      el("div", {},
        el("h3", {}, titulo),
        el("p", { class: "texto-suave" }, descricao))),
    conteudo);
}

async function gerarRecomendacao({ cliente }) {
  const { perfil, compras, vizinhos, recomendados } = await api.recomendacao(cliente.trim());
  return [
    el("div", { class: "perfil-alvo" },
      el("span", { class: "avatar avatar--pequeno" }, iniciais(perfil.nome)),
      el("div", {},
        el("strong", {}, perfil.nome),
        el("span", { class: "texto-suave" },
          `${perfil.id ?? cliente.trim()} · perfil ${perfil.perfil ?? "—"} · ${perfil.tipo ?? ""}`))),
    el("div", { class: "etapas-grade" },
      etapa(1, "Já comprou", "Ponto de partida: os produtos ligados ao cliente por :COMPROU.",
        tabelaDe(compras, [
          { titulo: "Produto", valor: (c) => c.Produto },
          { titulo: "Preço", valor: (c) => moeda(c.Preco), numero: true },
          { titulo: "Data", valor: (c) => dataBr(c.Data) },
        ], { vazio: "Este cliente ainda não comprou nada." })),
      etapa(2, "Vizinhos mais parecidos", "Clientes com maior índice de Jaccard sobre as compras.",
        tabelaDe(vizinhos, [
          { titulo: "Cliente", valor: (v) => el("span", { class: "celula-dupla" },
            el("span", {}, v.Vizinho), el("code", {}, v.ClienteID)) },
          { titulo: "Em comum", valor: (v) => v.ProdutosEmComum, numero: true },
          { titulo: "Afinidade", valor: (v) => afinidade(v.AfinidadePct), numero: true },
        ], { vazio: "Nenhum vizinho com compras em comum." }))),
    etapa(3, "Produtos recomendados", "O que os vizinhos compraram e este cliente ainda não tem.",
      tabelaDe(recomendados, [
        { titulo: "Código", valor: (r) => el("code", {}, r.ID) },
        { titulo: "Produto", valor: (r) => r.Recomendado },
        { titulo: "Departamento", valor: (r) => nomeDaCategoria(r.Categoria) },
        { titulo: "Preço", valor: (r) => moeda(r.Preco), numero: true },
        { titulo: "Vizinhos que compraram", valor: (r) => r.Relevancia, numero: true },
        { titulo: "Afinidade", valor: (r) => afinidade(r.AfinidadePct), numero: true },
      ], { vazio: "Sem recomendações para este cliente." }), "etapa--destaque"),
  ];
}

// caminho mais curto

const SVG = "http://www.w3.org/2000/svg";

function svg(tag, atributos = {}, texto) {
  const elemento = document.createElementNS(SVG, tag);
  for (const [nome, valor] of Object.entries(atributos)) elemento.setAttribute(nome, valor);
  if (texto != null) elemento.textContent = texto;
  return elemento;
}

// quebra o nome em 2 linhas pra caber
function quebrarNome(nome, limite = 18) {
  if (nome.length <= limite) return [nome];
  const corte = nome.lastIndexOf(" ", limite);
  const ponto = corte > 0 ? corte : limite;
  const resto = nome.slice(ponto).trim();
  return [nome.slice(0, ponto), resto.length > limite ? `${resto.slice(0, limite - 1)}…` : resto];
}

function desenharCaminho(nos) {
  const passo = 150;
  const raio = 26;
  const margem = 75;
  const largura = margem * 2 + passo * (nos.length - 1);
  const y = 40;

  const desenho = svg("svg", {
    viewBox: `0 0 ${largura} 120`, width: largura, height: 120,
    role: "img", "aria-label": "Caminho encontrado no grafo",
  });

  nos.forEach((_, i) => {
    if (i === nos.length - 1) return;
    const x = margem + passo * i;
    desenho.append(svg("line", { x1: x + raio, y1: y, x2: x + passo - raio, y2: y }));
  });

  nos.forEach((no, i) => {
    const x = margem + passo * i;
    const classe = `no no--${no.tipo.toLowerCase()}`;
    const grupo = svg("g", { class: classe });
    grupo.append(
      svg("circle", { cx: x, cy: y, r: raio }),
      svg("text", { x, y: y + 4 }, no.tipo === "Cliente" ? "C" : "P"),
    );
    quebrarNome(no.nome).forEach((linha, j) => {
      grupo.append(svg("text", { x, y: y + raio + 18 + j * 14, class: "caminho__rotulo" }, linha));
    });
    desenho.append(grupo);
  });

  return el("div", { class: "caminho" }, desenho);
}

async function calcularCaminho(dados) {
  const resultado = await api.caminho(dados);
  if (!resultado) {
    return mensagem("alerta",
      `Nenhum caminho de até ${dados.max_saltos} saltos entre ${dados.origem} e ${dados.destino} ` +
      "(ou algum dos IDs não existe).");
  }

  const clientes = resultado.nos.filter((no) => no.tipo === "Cliente").length;
  const resumo = (rotulo, valor) =>
    el("div", { class: "resumo-caminho__item" }, el("strong", {}, valor), el("span", {}, rotulo));

  return [
    el("div", { class: "resumo-caminho" },
      resumo("saltos no grafo", resultado.saltos),
      resumo("clientes na cadeia", clientes),
      resumo("produtos na cadeia", resultado.nos.length - clientes)),
    el("div", { class: "etapas-grade etapas-grade--caminho" },
      etapa(1, "Desenho do caminho", "C = cliente, P = produto. Cada linha é uma aresta :COMPROU.",
        desenharCaminho(resultado.nos)),
      etapa(2, "Cadeia encontrada", "A ordem em que o shortestPath percorreu os nós.",
        el("ol", { class: "lista-caminho" },
          resultado.nos.map((no) =>
            el("li", {}, el("span", { class: `selo selo--${no.tipo.toLowerCase()}` }, no.tipo), no.nome))))),
  ];
}

function iniciar() {
  aoEnviar($("#form-recomendacao"), $("#recomendacao-saida"), gerarRecomendacao);
  aoEnviar($("#form-caminho"), $("#caminho-saida"), calcularCaminho);

  const saltos = $("#form-caminho").elements.max_saltos;
  saltos.addEventListener("input", () => { $("#caminho-saltos-valor").value = saltos.value; });
}

async function aoMostrar() {
  await atualizarSugestoesDeClientes();
}

export default { iniciar, aoMostrar };
