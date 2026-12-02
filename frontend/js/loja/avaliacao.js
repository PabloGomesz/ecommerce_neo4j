// janela pra avaliar produto comprado

import { loja as api } from "../comum/api.js";
import { $, mostrar, mensagem, avisar } from "../comum/ui.js";

let produtoAtual = null;

export function abrirAvaliacao(produto) {
  produtoAtual = produto;
  const janela = $("#janela-avaliacao");
  $("#form-avaliacao").reset();
  mostrar($("#saida-avaliacao"));
  $("#avaliacao-produto").textContent = produto.nome;
  janela.showModal();
}

export function ativarJanelaDeAvaliacao() {
  const form = $("#form-avaliacao");

  form.addEventListener("submit", async (evento) => {
    // cancelar só fecha a janela
    if (evento.submitter?.value !== "enviar") return;
    evento.preventDefault();

    const dados = new FormData(form);
    if (!dados.get("nota")) {
      mostrar($("#saida-avaliacao"), mensagem("alerta", "Escolha de 1 a 5 estrelas."));
      return;
    }

    const botao = $("#btn-enviar-avaliacao");
    botao.disabled = true;
    try {
      await api.avaliar({
        produto: produtoAtual.id,
        nota: Number(dados.get("nota")),
        comentario: dados.get("comentario"),
      });
      $("#janela-avaliacao").close();
      avisar("sucesso", "Obrigado pela sua avaliação!");
      document.dispatchEvent(new CustomEvent("avaliacao-enviada"));
    } catch (erro) {
      mostrar($("#saida-avaliacao"), mensagem("erro", erro.message));
    } finally {
      botao.disabled = false;
    }
  });
}
