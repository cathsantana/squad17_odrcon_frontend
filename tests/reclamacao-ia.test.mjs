import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';

test('oferece a reformulação por IA e envia a versão escolhida no formulário', { timeout: 30_000 }, async (t) => {
    const caminhoPlaywright = process.env.ODRCON_PLAYWRIGHT_MODULE;
    const { chromium } = await import(caminhoPlaywright
        ? pathToFileURL(resolve(caminhoPlaywright)).href
        : 'playwright');
    const vite = await preview({ configFile: false, preview: { host: '127.0.0.1', port: 0 } });
    t.after(() => vite.close());

    const navegador = await chromium.launch({ channel: 'chrome' });
    t.after(() => navegador.close());
    const pagina = await navegador.newPage();
    const baseUrl = vite.resolvedUrls.local[0];
    const original = 'Meu pedido ainda não chegou.';
    const originalEditado = 'Meu pedido ainda não chegou. Solicito a entrega.';
    const textoReformulado = 'Relato o atraso do meu pedido e solicito a entrega.';
    const pedidosIA = [];
    const envios = [];
    const respostaPendente = Promise.withResolvers();

    await pagina.route('**/api/empresas/publicas', rota => rota.fulfill({
        json: [{ idEmpresa: 3, nomeEmpresa: 'Empresa Teste' }],
    }));
    await pagina.route('**/api/empresas/3/unidades', rota => rota.fulfill({ json: [] }));
    await pagina.route('**/api/auth/csrf', rota => rota.fulfill({
        json: { headerName: 'X-CSRF-TOKEN', token: 'token-teste' },
    }));
    await pagina.route('**/api/ia/reformular', async rota => {
        const requisicao = rota.request();
        pedidosIA.push([requisicao.headers()['x-csrf-token'], requisicao.postDataJSON()]);
        if (pedidosIA.length === 1) {
            await rota.fulfill({ status: 503, json: { erro: 'Gemini indisponível.' } });
            return;
        }
        if (pedidosIA.length === 2) await respostaPendente.promise;
        await rota.fulfill({ json: { textoReformulado } });
    });
    await pagina.route('**/api/reclamacao', async rota => {
        const requisicao = rota.request();
        const dados = await new Response(requisicao.postDataBuffer(), {
            headers: { 'Content-Type': requisicao.headers()['content-type'] },
        }).formData();
        envios.push(dados.get('reclamacao'));
        if (envios.length === 1) {
            await rota.fulfill({ status: 503 });
            return;
        }
        await rota.fulfill({ status: 201, json: { protocolo: '738194205' } });
    });

    const grupoIA = pagina.getByRole('group', { name: 'Reformulação por IA (opcional)' });
    await pagina.goto(new URL('/cliente/nova', baseUrl).href);
    await grupoIA.waitFor();
    await pagina.goto(new URL('/reclamacao', baseUrl).href);
    await grupoIA.waitFor();
    await pagina.locator('input[name="is_anonimo"][value="true"]').check();
    await pagina.getByLabel('Empresa', { exact: true }).selectOption('3');
    await pagina.locator('input[name="quer_solucao"][value="false"]').check();

    const relato = pagina.getByLabel('Reclamação', { exact: true });
    const gerar = grupoIA.getByRole('button', { name: 'Sugerir reformulação' });
    const sugestao = grupoIA.getByLabel('Sugestão da IA');
    assert.equal(await gerar.isDisabled(), true);
    await relato.fill('a'.repeat(5001));
    await grupoIA.getByText('A reformulação aceita até 5.000 caracteres.').waitFor();
    assert.equal(await gerar.isDisabled(), true);

    await relato.fill(original);
    await gerar.click();
    await grupoIA.getByRole('alert').getByText('Gemini indisponível.', { exact: false }).waitFor();
    assert.equal(await pagina.getByRole('button', { name: 'Enviar formulário' }).isEnabled(), true);

    await gerar.click();
    await grupoIA.getByRole('status').getByText('Reformulando…').waitFor();
    await relato.fill(originalEditado);
    respostaPendente.resolve();
    await grupoIA.getByText('Reformulando…').waitFor({ state: 'hidden' });
    assert.equal(await sugestao.count(), 0);

    await gerar.click();
    await sugestao.waitFor();
    assert.equal(await sugestao.inputValue(), textoReformulado);
    assert.equal(await relato.inputValue(), originalEditado);
    await grupoIA.getByRole('button', { name: 'Usar sugestão no envio' }).click();
    await grupoIA.getByText('Sugestão selecionada para envio.').waitFor();

    const enviar = pagina.getByRole('button', { name: 'Enviar formulário' });
    await enviar.click();
    await pagina.getByText('Não foi possível registrar a manifestação. Tente novamente.').waitFor();
    await grupoIA.getByRole('button', { name: 'Manter original' }).click();
    await enviar.click();
    await pagina.getByRole('region', { name: 'Confirmação do registro' }).getByText('738194205').waitFor();
    assert.deepEqual(envios, [textoReformulado, originalEditado]);
    assert.deepEqual(pedidosIA, [original, original, originalEditado].map(textoOriginal => [
        'token-teste', { textoOriginal },
    ]));
});
