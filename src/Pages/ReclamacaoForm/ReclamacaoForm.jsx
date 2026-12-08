import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { reformularReclamacao, registrarReclamacao } from '../../api.js';
import './ReclamacaoForm.css';

const LIMITE_TEXTO_IA = 5000;

function ReclamacaoForm() {
    const navigate = useNavigate();
    const location = useLocation();
    const [isAnonimo, setIsAnonimo] = useState('');
    const [reclamacao, setReclamacao] = useState('');
    const [resultadoIA, setResultadoIA] = useState(null);
    const [gerandoSugestao, setGerandoSugestao] = useState(false);
    const [usarSugestao, setUsarSugestao] = useState(false);
    const revisao = resultadoIA?.original === reclamacao ? resultadoIA : null;
    const sugestao = revisao?.textoReformulado;
    const excedeuLimiteIA = reclamacao.length > LIMITE_TEXTO_IA;
    const [querSolucao, setQuerSolucao] = useState('');
    const [solucao, setSolucao] = useState('');
    const [querAcordo, setQuerAcordo] = useState('');
    const [arquivo, setArquivo] = useState(null);
    const [empresas, setEmpresas] = useState([]);
    const [buscandoEmpresas, setBuscandoEmpresas] = useState(true);
    const [erroEmpresas, setErroEmpresas] = useState('');
    const [unidades, setUnidades] = useState([]);
    const [buscandoUnidades, setBuscandoUnidades] = useState(false);
    const [empresaSelecionada, setEmpresaSelecionada] = useState('');
    const [unidadeSelecionada, setUnidadeSelecionada] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [erroRegistro, setErroRegistro] = useState('');
    const [confirmacao, setConfirmacao] = useState(null);
    const [feedbackCopia, setFeedbackCopia] = useState('');
    const tituloConfirmacao = useRef(null);

    useEffect(() => {
        if (confirmacao) tituloConfirmacao.current?.focus();
    }, [confirmacao]);

    useEffect(() => {
        const controller = new AbortController();

        async function carregarEmpresas() {
            try {
                const resposta = await fetch('/api/empresas/publicas', {
                    credentials: 'include',
                    signal: controller.signal,
                });

                if (!resposta.ok) {
                    throw new Error('Não foi possível carregar as empresas.');
                }

                const dados = await resposta.json();
                if (!Array.isArray(dados)) {
                    throw new Error('A lista de empresas está em formato inválido.');
                }

                setEmpresas(dados);
            } catch (error) {
                if (controller.signal.aborted) return;
                setErroEmpresas(error.message || 'Não foi possível carregar as empresas.');
            } finally {
                if (!controller.signal.aborted) {
                    setBuscandoEmpresas(false);
                }
            }
        }

        carregarEmpresas();
        return () => controller.abort();
    }, []);

    useEffect(() => {
        const idEmpresa = Number(empresaSelecionada);
        if (isAnonimo !== 'true' || !Number.isSafeInteger(idEmpresa) || idEmpresa <= 0) {
            return;
        }

        const controller = new AbortController();

        async function carregarUnidades() {
            try {
                const resposta = await fetch(`/api/empresas/${idEmpresa}/unidades`, {
                    credentials: 'include',
                    signal: controller.signal,
                });
                if (!resposta.ok) {
                    setUnidades([]);
                    return;
                }
                const dados = await resposta.json();
                setUnidades(Array.isArray(dados) ? dados : []);
            } catch {
                if (!controller.signal.aborted) setUnidades([]);
            } finally {
                if (!controller.signal.aborted) setBuscandoUnidades(false);
            }
        }

        carregarUnidades();
        return () => controller.abort();
    }, [isAnonimo, empresaSelecionada]);

    const handleVoltar = () => {
        if (window.history.state?.idx > 0) {
            navigate(-1);
            return;
        }
        const rotaFallback = location.pathname.startsWith('/cliente')
            ? '/cliente'
            : '/';
        navigate(rotaFallback);
    };

    const gerarSugestao = async () => {
        if (gerandoSugestao || !reclamacao.trim() || excedeuLimiteIA) return;

        const original = reclamacao;
        setResultadoIA(null);
        setUsarSugestao(false);
        setGerandoSugestao(true);

        try {
            const textoReformulado = await reformularReclamacao(original);
            setResultadoIA({ original, textoReformulado });
        } catch (error) {
            setResultadoIA({
                original,
                erro: error instanceof TypeError
                    ? 'Não foi possível conectar ao servidor para gerar a sugestão.'
                    : error.message,
            });
        } finally {
            setGerandoSugestao(false);
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (enviando) return;

        const anonimo = isAnonimo === 'true';
        const temSolucao = querSolucao === 'true';
        const formData = new FormData();

        formData.append('isAnonimo', String(anonimo));
        formData.append('reclamacao', usarSugestao && sugestao ? sugestao : reclamacao);
        formData.append('hasSolucao', String(temSolucao));
        formData.append('solucao', temSolucao ? solucao : '');
        formData.append('hasAcordo', String(!anonimo && querAcordo === 'true'));

        if (anonimo) {
            formData.append('idEmpresa', empresaSelecionada);

            if (unidadeSelecionada) {
                formData.append('idUnidade', unidadeSelecionada);
            }
        }

        if (arquivo) {
            formData.append('arquivo', arquivo);
        }

        setEnviando(true);
        setErroRegistro('');

        try {
            setConfirmacao(await registrarReclamacao(formData));
        } catch (error) {
            setErroRegistro(error instanceof TypeError
                ? 'Não foi possível conectar ao servidor. Verifique sua conexão.'
                : error.message);
        } finally {
            setEnviando(false);
        }
    };

    const copiarProtocolo = async () => {
        try {
            await navigator.clipboard.writeText(confirmacao.protocolo);
            setFeedbackCopia('Protocolo copiado.');
        } catch {
            setFeedbackCopia('Não foi possível copiar. Selecione o número e copie manualmente.');
        }
    };

    if (confirmacao) {
        return (
            <main className="reclamacao-confirmacao-page">
                <section className="reclamacao-confirmacao" aria-label="Confirmação do registro">
                    <h1
                        ref={tituloConfirmacao}
                        tabIndex={-1}
                        aria-describedby="reclamacao-confirmacao-detalhes"
                    >
                        {confirmacao.mensagem}
                    </h1>
                    <div id="reclamacao-confirmacao-detalhes">
                        {confirmacao.protocolo ? (
                            <>
                                <div className="reclamacao-protocolo">
                                    <span>Protocolo</span>
                                    <strong>{confirmacao.protocolo}</strong>
                                </div>
                                <p>Guarde este número para acompanhar sua manifestação.</p>
                            </>
                        ) : (
                            <p>O servidor confirmou o registro, mas não retornou um protocolo válido.</p>
                        )}
                    </div>
                    <div className="reclamacao-confirmacao-acoes">
                        {confirmacao.protocolo && (
                            <button
                                type="button"
                                className="reclamacao-btn-copiar"
                                onClick={copiarProtocolo}
                            >
                                Copiar protocolo
                            </button>
                        )}
                        <button type="button" className="reclamacao-confirmacao-voltar" onClick={handleVoltar}>
                            Voltar
                        </button>
                    </div>
                    <p className="reclamacao-copia-feedback" role="status">{feedbackCopia}</p>
                </section>
            </main>
        );
    }

    return (
        <form onSubmit={handleSubmit}>
            <button
                id="btn-voltar-reclamacao"
                type="button"
                className="reclamacao-btn-voltar"
                onClick={handleVoltar}
            >
                ← Voltar
            </button>
            <span>Anônimo?</span><br />
            <label>
                <input
                    type="radio"
                    name="is_anonimo"
                    value="true"
                    checked={isAnonimo === 'true'}
                    onChange={(event) => {
                        setIsAnonimo(event.target.value);
                        setQuerAcordo('false');
                    }}
                    required
                /> Sim
            </label>
            <label>
                <input
                    type="radio"
                    name="is_anonimo"
                    value="false"
                    checked={isAnonimo === 'false'}
                    onChange={(event) => {
                        setIsAnonimo(event.target.value);
                        setUnidades([]);
                        setBuscandoUnidades(false);
                    }}
                    required
                /> Não
            </label>
            <br />

            {isAnonimo === 'true' && (
                <>
                    <label htmlFor="reclamacao-empresa">Empresa</label><br />
                    <select
                        id="reclamacao-empresa"
                        value={empresaSelecionada}
                        onChange={(event) => {
                            const valor = event.target.value;
                            setEmpresaSelecionada(valor);
                            setUnidadeSelecionada('');
                            setUnidades([]);
                            setBuscandoUnidades(Boolean(valor));
                        }}
                        disabled={buscandoEmpresas || Boolean(erroEmpresas) || empresas.length === 0}
                        required
                    >
                        <option value="">
                            {buscandoEmpresas
                                ? 'Carregando empresas...'
                                : 'Selecione a empresa...'}
                        </option>
                        {empresas.map((item) => (
                            <option key={item.idEmpresa} value={item.idEmpresa}>
                                {item.nomeEmpresa}
                            </option>
                        ))}
                    </select><br />
                    {erroEmpresas && <p role="alert">{erroEmpresas}</p>}

                    <label htmlFor="reclamacao-unidade">Unidade (opcional)</label><br />
                    <select
                        id="reclamacao-unidade"
                        value={unidadeSelecionada}
                        onChange={(event) => setUnidadeSelecionada(event.target.value)}
                        disabled={!empresaSelecionada || buscandoUnidades || unidades.length === 0}
                    >
                        <option value="">
                            {buscandoUnidades
                                ? 'Carregando unidades...'
                                : 'Nenhuma unidade'}
                        </option>
                        {unidades.map((u) => (
                            <option key={u.idUnidade} value={u.idUnidade}>
                                {u.nomeUnidade}
                            </option>
                        ))}
                    </select><br />
                </>
            )}

            <label htmlFor="reclamacao-descricao">Reclamação</label><br />
            <textarea
                id="reclamacao-descricao"
                value={reclamacao}
                onChange={(event) => {
                    setReclamacao(event.target.value);
                    setResultadoIA(null);
                    setUsarSugestao(false);
                }}
                required
            /><br />

            <fieldset className="reclamacao-ia" disabled={enviando}>
                <legend>Reformulação por IA (opcional)</legend>
                <p>Ao pedir uma sugestão, o relato é processado pelo Gemini. Evite incluir dados pessoais desnecessários.</p>
                <button
                    type="button"
                    onClick={gerarSugestao}
                    disabled={gerandoSugestao || !reclamacao.trim() || excedeuLimiteIA}
                >
                    Sugerir reformulação
                </button>
                {excedeuLimiteIA && <p>A reformulação aceita até 5.000 caracteres.</p>}
                {revisao?.erro && (
                    <p role="alert">{revisao.erro} Você pode enviar o relato original.</p>
                )}
                {sugestao && (
                    <>
                        <p>Confira datas, valores, protocolos e pedidos antes de usar a sugestão.</p>
                        <label htmlFor="reclamacao-sugestao">Sugestão da IA</label>
                        <textarea id="reclamacao-sugestao" value={sugestao} readOnly />
                        <div className="reclamacao-ia-acoes">
                            <button type="button" onClick={() => setUsarSugestao(true)} disabled={usarSugestao}>
                                Usar sugestão no envio
                            </button>
                            <button type="button" onClick={() => setUsarSugestao(false)} disabled={!usarSugestao}>
                                Manter original
                            </button>
                        </div>
                    </>
                )}
                <p className="reclamacao-ia-status" role="status">
                    {gerandoSugestao && 'Reformulando…'}
                    {sugestao && (usarSugestao ? 'Sugestão selecionada para envio.' : 'Original selecionado para envio.')}
                </p>
            </fieldset>

            <label htmlFor="reclamacao-arquivo">Suba um arquivo</label><br />
            <input
                id="reclamacao-arquivo"
                type="file"
                onChange={(event) => setArquivo(event.target.files[0] ?? null)}
            /><br />

            <span>Deseja propor solução?</span><br />
            <label>
                <input
                    type="radio"
                    name="quer_solucao"
                    value="true"
                    checked={querSolucao === 'true'}
                    onChange={(event) => setQuerSolucao(event.target.value)}
                    required
                /> Sim
            </label>
            <label>
                <input
                    type="radio"
                    name="quer_solucao"
                    value="false"
                    checked={querSolucao === 'false'}
                    onChange={(event) => setQuerSolucao(event.target.value)}
                    required
                /> Não
            </label>
            <br />

            {querSolucao === 'true' && (
                <>
                    <label htmlFor="reclamacao-solucao">Solução proposta</label><br />
                    <textarea
                        id="reclamacao-solucao"
                        placeholder="Descreva a solução..."
                        value={solucao}
                        onChange={(event) => setSolucao(event.target.value)}
                        required
                    /><br />
                </>
            )}

            {isAnonimo === 'true' ? (
                <p role="note">
                    Manifestações anônimas não podem gerar termo de acordo formal.
                </p>
            ) : (
                <>
                    <span>Deseja formalizar o acordo?</span><br />
                    <label>
                        <input
                            type="radio"
                            name="quer_acordo"
                            value="true"
                            checked={querAcordo === 'true'}
                            onChange={(event) => setQuerAcordo(event.target.value)}
                            required
                        /> Sim
                    </label>
                    <label>
                        <input
                            type="radio"
                            name="quer_acordo"
                            value="false"
                            checked={querAcordo === 'false'}
                            onChange={(event) => setQuerAcordo(event.target.value)}
                            required
                        /> Não
                    </label>
                    <br />
                </>
            )}

            {erroRegistro && <p role="alert">{erroRegistro}</p>}
            <button type="submit" disabled={enviando}>
                {enviando ? 'Enviando...' : 'Enviar formulário'}
            </button>
        </form>
    );
}

export default ReclamacaoForm;
