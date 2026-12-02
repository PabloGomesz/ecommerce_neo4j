// funções de tela usadas no login, loja e painel (dados do banco entram só como texto)

// ex: el("p", { class: "x" }, "texto")
export function el(tag, atributos = {}, ...filhos) {
  const elemento = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === false || valor == null) continue;
    elemento.setAttribute(nome, valor === true ? "" : valor);
  }
  elemento.append(...filhos.flat().filter((f) => f != null && f !== false));
  return elemento;
}

// troca o conteúdo do container
export function mostrar(container, ...filhos) {
  container.replaceChildren(...filhos.flat().filter(Boolean));
}

export const $ = (seletor, raiz = document) => raiz.querySelector(seletor);

// formatação
const formatoMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const formatoNumero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

export const moeda = (valor) => formatoMoeda.format(valor ?? 0);

export function formatarValor(valor, coluna = "") {
  if (valor == null) return "—";
  if (Array.isArray(valor)) return valor.join("  →  ");
  if (typeof valor === "number") {
    return /preco|faturamento/i.test(coluna) ? moeda(valor) : formatoNumero.format(valor);
  }
  return String(valor);
}

// tipo pode ser sucesso, alerta, erro ou info
export function mensagem(tipo, texto) {
  return el("div", { class: `mensagem mensagem--${tipo}`, role: tipo === "erro" ? "alert" : null }, texto);
}

export function mensagemDeErro(erro) {
  const caixa = mensagem("erro", erro.message);
  if (erro.detalhe) {
    caixa.append(el("details", {}, el("summary", {}, "detalhes"), el("pre", {}, erro.detalhe)));
  }
  return caixa;
}

export const carregando = (texto = "Carregando…") => el("div", { class: "carregando" }, texto);

// aviso que some sozinho
export function avisar(tipo, texto, duracaoMs = 4000) {
  const aviso = mensagem(tipo, texto);
  $("#avisos").append(aviso);
  setTimeout(() => aviso.remove(), duracaoMs);
}

// roda a ação com "carregando" e botão desabilitado
export async function executarCom({ botao, container }, acao) {
  if (botao) { botao.disabled = true; botao.setAttribute("aria-busy", "true"); }
  if (container) mostrar(container, carregando());
  try {
    const conteudo = await acao();
    if (container) mostrar(container, conteudo);
  } catch (erro) {
    if (container) mostrar(container, mensagemDeErro(erro));
    else avisar("erro", erro.message);
  } finally {
    if (botao) { botao.disabled = false; botao.removeAttribute("aria-busy"); }
  }
}

// no submit manda os campos do form pra ação
export function aoEnviar(form, container, acao) {
  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const dados = Object.fromEntries(new FormData(form));
    executarCom({ botao: form.querySelector("[type=submit]"), container }, () => acao(dados));
  });
}

// tabela genérica
export function tabela(registros, vazio = "Nenhum registro retornado.") {
  if (!registros?.length) return mensagem("alerta", vazio);

  const colunas = Object.keys(registros[0]);
  const cabecalho = el("tr", {}, colunas.map((c) => el("th", { scope: "col" }, c)));
  const linhas = registros.map((registro) =>
    el("tr", {}, colunas.map((c) =>
      el("td", { class: typeof registro[c] === "number" ? "numero" : null },
        formatarValor(registro[c], c)))));

  return el("div", { class: "tabela-rolavel" },
    el("table", { class: "tabela" }, el("thead", {}, cabecalho), el("tbody", {}, linhas)));
}

export function preencherSelect(select, itens, { valor, rotulo, selecionado } = {}) {
  const atual = selecionado ?? select.value;
  mostrar(select, itens.map((item) => {
    const v = valor ? valor(item) : item;
    return el("option", { value: v, selected: v === atual }, rotulo ? rotulo(item) : v);
  }));
}
