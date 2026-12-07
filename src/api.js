export async function obterCsrf() {
  const respostaCsrf = await fetch("/api/auth/csrf", {
    credentials: "include",
    cache: "no-store",
  });
  const dadosCsrf = await respostaCsrf.json().catch(() => null);
  if (!respostaCsrf.ok) {
    throw new Error(dadosCsrf?.erro || "Não foi possível obter o token de segurança.");
  }

  const { headerName, token } = dadosCsrf ?? {};
  if (!headerName || !token) {
    throw new Error("O servidor retornou um token de segurança inválido.");
  }

  return { headerName, token };
}

async function postComCsrf(url, dados) {
  const { headerName, token } = await obterCsrf();

  const multipart = dados instanceof FormData;

  return fetch(url, {
    method: "POST",
    credentials: "include",
    headers: {
      ...(multipart ? {} : { "Content-Type": "application/json" }),
      [headerName]: token,
    },
    body: multipart ? dados : JSON.stringify(dados),
  });
}

export async function reformularReclamacao(textoOriginal) {
  const resposta = await postComCsrf("/api/ia/reformular", { textoOriginal });
  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    if (resposta.status === 403) {
      throw new Error(dados?.erro || "A verificação de segurança recusou a solicitação. Recarregue a página e tente novamente.");
    }
    throw new Error(dados?.erro || "Não foi possível gerar a sugestão. Tente novamente.");
  }

  const textoReformulado = dados?.textoReformulado;
  if (typeof textoReformulado !== "string" || !textoReformulado.trim()) {
    throw new Error("O servidor não retornou uma reformulação utilizável.");
  }

  return textoReformulado;
}

export async function registrarReclamacao(formData) {
  const resposta = await postComCsrf("/api/reclamacao", formData);
  const tipo = resposta.headers.get("content-type") ?? "";

  if (resposta.status === 409) {
    throw new Error("Esta reclamação já foi registrada.");
  }
  if (resposta.status === 401 || resposta.status === 403) {
    throw new Error("Seu acesso ao registro foi recusado. Verifique sua sessão e tente novamente.");
  }
  if (resposta.status === 413) {
    throw new Error("O arquivo anexado excede o tamanho máximo permitido (10 MB).");
  }
  if (resposta.status === 415) {
    throw new Error("Tipo de arquivo não permitido. Envie um arquivo com extensão válida (pdf, doc, docx, txt, png, jpg, jpeg, webp, mp3, wav ou mp4).");
  }
  if (resposta.status !== 201) {
    let detalhe = "";
    if (tipo.includes("application/json")) {
      const erroJson = await resposta.json().catch(() => null);
      detalhe = (erroJson?.mensagem || erroJson?.erro || erroJson?.message || "").trim();
    } else if (tipo.startsWith("text/plain")) {
      detalhe = (await resposta.text()).trim();
    }
    throw new Error(detalhe || "Não foi possível registrar a reclamação. Tente novamente.");
  }

  const dados = tipo.includes("application/json") ? await resposta.json().catch(() => null) : null;
  const mensagem = dados?.mensagem || (tipo.startsWith("text/plain") ? (await resposta.text()).trim() : "");

  return {
    mensagem: mensagem || "Reclamação registrada com sucesso.",
    protocolo: typeof dados?.protocolo === "string" && /^[1-9][0-9]{8}$/.test(dados.protocolo)
      ? dados.protocolo
      : null,
  };
}

export async function enviarAvaliacaoWho5(respostas) {
  const resposta = await postComCsrf("/api/who5/avaliacoes", {
    avaliacao: {
      respostas,
      preenchidaEm: new Date().toISOString(),
    },
  });
  const dados = await resposta.json().catch(() => null);

  if (resposta.status === 401) {
    throw new Error(dados?.erros?.[0] || "Sua sessão expirou. Faça login novamente.");
  }
  if (resposta.status === 403) {
    throw new Error(dados?.erros?.[0] || "Sua conta não tem permissão para enviar esta avaliação.");
  }
  if (resposta.status === 400) {
    throw new Error(dados?.erros?.[0] || "Confira se todas as 5 afirmações foram respondidas.");
  }
  if (resposta.status !== 201) {
    throw new Error(dados?.erros?.[0] || "Não foi possível registrar a avaliação. Tente novamente.");
  }

  return {
    mensagem: dados?.mensagem || "Avaliação registrada com sucesso.",
  };
}
