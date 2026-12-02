// tela de login e cadastro

import { auth } from "./comum/api.js";
import { $, aoEnviar } from "./comum/ui.js";
import { hidratarIcones } from "./comum/icones.js";

hidratarIcones();

function trocarModo(modo) {
  for (const aba of document.querySelectorAll(".alternador__item")) {
    aba.setAttribute("aria-selected", String(aba.dataset.modo === modo));
  }
  for (const form of document.querySelectorAll("form[data-modo]")) {
    form.hidden = form.dataset.modo !== modo;
  }
  $(`form[data-modo="${modo}"] input`).focus();
}

for (const aba of document.querySelectorAll(".alternador__item")) {
  aba.addEventListener("click", () => trocarModo(aba.dataset.modo));
}

aoEnviar($("#form-entrar"), $("#saida-entrar"), async ({ usuario, senha }) => {
  const sessao = await auth.entrar(usuario, senha);
  location.href = sessao.destino;
});

aoEnviar($("#form-cadastrar"), $("#saida-cadastrar"), async (dados) => {
  const sessao = await auth.cadastrar(dados);
  // guarda o id pra mostrar as boas-vindas na loja
  sessionStorage.setItem("boasVindas", sessao.id);
  location.href = sessao.destino;
});
