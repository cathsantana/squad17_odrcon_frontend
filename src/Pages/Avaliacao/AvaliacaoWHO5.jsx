import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AvaliacaoWHO5.css";



const OPCOES = [
  { valor: 5, texto: "Todo o tempo" },
  { valor: 4, texto: "A maior parte do tempo" },
  { valor: 3, texto: "Mais da metade do tempo" },
  { valor: 2, texto: "Menos da metade do tempo" },
  { valor: 1, texto: "Algumas vezes" },
  { valor: 0, texto: "Em momento algum" },
];

const PERGUNTAS = [
  { id: "q1", texto: "Tenho me sentido alegre e de bom humor." },
  { id: "q2", texto: "Tenho me sentido calmo(a) e relaxado(a)." },
  { id: "q3", texto: "Tenho me sentido com energia e ativo(a)." },
  { id: "q4", texto: "Acordo me sentindo descansado(a) e revigorado(a)." },
  {
    id: "q5",
    texto: "A minha vida diária tem sido cheia de coisas que me interessam.",
  },
];

const DADOS_INICIAIS = {
  email: "",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AvaliacaoWHO5() {
  const navigate = useNavigate();
  const [dados, setDados] = useState(DADOS_INICIAIS);
  const [respostas, setRespostas] = useState({});
  const [erros, setErros] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");

  function alterarDado(campo, valor) {
    setDados((atual) => ({
      ...atual,
      [campo]: valor,
    }));
    setErros((atual) => ({ ...atual, [campo]: undefined }));
  }

  function responder(id, valor) {
    setRespostas((atual) => ({ ...atual, [id]: valor }));
    setErros((atual) => ({ ...atual, [id]: undefined }));
  }

  function validar() {
    const e = {};
    if (!dados.email.trim()) e.email = "Informe o e-mail.";
    else if (!EMAIL_REGEX.test(dados.email.trim()))
      e.email = "Informe um e-mail válido.";
    PERGUNTAS.forEach((p) => {
      if (respostas[p.id] === undefined) e[p.id] = "Escolha uma opção.";
    });
    return e;
  }

  async function enviar(evento) {
    evento.preventDefault();
    const e = validar();
    setErros(e);
    if (Object.keys(e).length > 0) {
      // leva a pessoa até o primeiro campo com erro
      document.querySelector("[data-erro='true']")?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }

    // Identificação e respostas vão separadas para preservar o anonimato (LGPD).
    // A pontuação é calculada de novo no back-end; aqui não mandamos o total.
    const corpo = {
      identificacao: { email: dados.email.trim() },
      avaliacao: {
        respostas,
        preenchidaEm: new Date().toISOString(),
      },
    };

    setEnviando(true);
    setErroEnvio("");
    try {
      const respostaCsrf = await fetch("/api/auth/csrf", {
        credentials: "include",
      });

      if (!respostaCsrf.ok) {
        throw new Error("Nao foi possivel obter o token de seguranca.");
      }

      const { headerName, token } = await respostaCsrf.json();

      if (!headerName || !token) {
        throw new Error("Token de seguranca invalido.");
      }

      const resposta = await fetch("/api/who5/avaliacoes", {
        credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json", [headerName]: token },
        body: JSON.stringify(corpo),
      });

      if (!resposta.ok) {
        const detalhe = await resposta.json().catch(() => null);
        throw new Error(
          detalhe?.erros?.join(" ") ?? `Erro ${resposta.status} no servidor.`,
        );
      }

      navigate("/");
    } catch (err) {
      setErroEnvio(
        err instanceof TypeError
          ? "Não consegui falar com o servidor. Confira se o back-end está rodando."
          : err.message,
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="who5-pagina">
      <header className="who5-topo">
        <span className="who5-topo__icone" aria-hidden="true" />
        <h1>Avaliação de bem-estar (WHO-5)</h1>
      </header>

      <form onSubmit={enviar} noValidate>
        <section className="who5-bloco">
          <span className="who5-etiqueta">Identificação</span>
          <div className="who5-cartao who5-grade who5-grade--campos">
            <Campo id="email" rotulo="E-mail" erro={erros.email}>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="nome@empresa.com"
                value={dados.email}
                onChange={(e) => alterarDado("email", e.target.value)}
              />
            </Campo>
          </div>
        </section>

        <section className="who5-bloco">
          <span className="who5-etiqueta">Como você tem se sentido</span>
          <p className="who5-texto-apoio">
            Indique qual afirmação melhor descreve como você tem se sentido nas
            últimas duas semanas.
          </p>

          {PERGUNTAS.map((pergunta, indice) => (
            <fieldset
              key={pergunta.id}
              className="who5-cartao who5-pergunta"
              data-erro={erros[pergunta.id] ? "true" : undefined}
            >
              <legend>
                {indice + 1}. {pergunta.texto}
              </legend>
              <div className="who5-opcoes">
                {OPCOES.map((opcao) => (
                  <label key={opcao.valor} className="who5-opcao">
                    <input
                      type="radio"
                      name={pergunta.id}
                      value={opcao.valor}
                      checked={respostas[pergunta.id] === opcao.valor}
                      onChange={() => responder(pergunta.id, opcao.valor)}
                    />
                    <span>
                      <b>{opcao.valor}</b> {opcao.texto}
                    </span>
                  </label>
                ))}
              </div>
              {erros[pergunta.id] && (
                <p className="who5-erro" role="alert">
                  {erros[pergunta.id]}
                </p>
              )}
            </fieldset>
          ))}
        </section>

        <p className="who5-aviso">
          Os dados são usados para acompanhar indicadores de bem-estar e
          identificar melhorias no ambiente de trabalho. Eles são tratados
          conforme a LGPD, com acesso restrito, e os relatórios mostram apenas
          resultados coletivos, sem expor participantes.
        </p>

        {erroEnvio && (
          <p className="who5-erro who5-erro--envio" role="alert">
            {erroEnvio}
          </p>
        )}

        <div className="who5-acoes">
          <button type="submit" className="who5-botao" disabled={enviando}>
            {enviando ? "Enviando..." : "Enviar avaliação"}
          </button>
        </div>
      </form>
    </main>
  );
}

function Campo({ id, rotulo, erro, children }) {
  return (
    <div className="who5-campo" data-erro={erro ? "true" : undefined}>
      <label htmlFor={id}>{rotulo}</label>
      {children}
      {erro && (
        <p className="who5-erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}
