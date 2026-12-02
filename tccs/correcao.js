/* Correção do TCC (professor) – Assistentes do TCC (CEEP FRG)
   Ativado com ?correcao no endereço do assistente. Usa as mesmas verificações automáticas do assistente,
   acrescenta comentário do professor em cada parte, critérios com nota e gera o parecer em Word. */
(function () {
  const L = s => String(s == null ? '' : s).trim();
  const tem = s => L(s) !== '';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = v => (Math.round(v * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  const lerNum = v => { const x = parseFloat(String(v).replace(',', '.')); return isNaN(x) ? null : x; };

  const CRITERIOS = {
    mec: [
      { id: 'intro', nome: 'Introdução: contexto, problema, justificativa e objetivos', peso: 1.5, secs: ['contexto', 'problema', 'justificativa', 'objetivos'] },
      { id: 'fund', nome: 'Fundamentação teórica (autores e citações)', peso: 1.0, secs: ['fund'] },
      { id: 'metodo', nome: 'Metodologia', peso: 0.5, secs: ['metodo'] },
      { id: 'projeto', nome: 'Projeto: produtos semelhantes, evolução, funcionamento, desenho e materiais', peso: 1.5, secs: ['produtos', 'evolucao', 'funcionamento', 'cad', 'materiais'] },
      { id: 'calc', nome: 'Dimensionamento (cálculos corretos e explicados)', peso: 1.5, secs: ['calculos'] },
      { id: 'constr', nome: 'Construção, custos e segurança', peso: 1.0, secs: ['construcao', 'dificuldades', 'custos', 'seguranca'] },
      { id: 'testes', nome: 'Testes, resultados e discussão', peso: 1.0, secs: ['testes', 'discussao'] },
      { id: 'concl', nome: 'Conclusão coerente com os objetivos', peso: 1.0, secs: ['conclusao'] },
      { id: 'forma', nome: 'Apresentação escrita: resumo, normas ABNT, referências e português', peso: 1.0, secs: ['resumo', 'referencias', 'apendices'] },
    ],
    pcp: [
      { id: 'intro', nome: 'Introdução: tema, problema, justificativa e objetivos', peso: 1.0, secs: ['tema', 'problema', 'justificativa', 'objetivos'] },
      { id: 'org', nome: 'Caracterização da organização', peso: 0.5, secs: ['historico', 'estrutura'] },
      { id: 'fund', nome: 'Fundamentação teórica (autores e citações)', peso: 1.0, secs: ['fund'] },
      { id: 'metodo', nome: 'Metodologia', peso: 0.5, secs: ['metodo'] },
      { id: 'diag', nome: 'Diagnóstico: processo atual e dados do problema', peso: 1.0, secs: ['procAtual', 'dados'] },
      { id: 'causas', nome: 'Análise e priorização das causas', peso: 1.0, secs: ['causas', 'gut'] },
      { id: 'proposta', nome: 'Proposta de melhoria, plano de ação e indicadores', peso: 1.0, secs: ['proposta', 'indicadores'] },
      { id: 'ferr', nome: 'Aplicação das ferramentas (cálculos corretos e explicados)', peso: 1.0, secs: ['ferramentas'] },
      { id: 'result', nome: 'Resultados, análise financeira e discussão', peso: 1.5, secs: ['resultados', 'financeiro', 'discussao'] },
      { id: 'concl', nome: 'Conclusão coerente com os objetivos', peso: 0.5, secs: ['conclusao'] },
      { id: 'forma', nome: 'Apresentação escrita: resumo, normas ABNT, referências e português', peso: 1.0, secs: ['resumo', 'referencias', 'apendices'] },
    ],
  };
  const NIVEIS = [['ins', 'Insuficiente', 0.25], ['reg', 'Regular', 0.5], ['bom', 'Bom', 0.75], ['oti', 'Ótimo', 1]];

  let o = null;
  const ativo = new URLSearchParams(location.search).has('correcao');
  const CH = () => 'tcc-' + o.curso + '-correcoes';

  /* ---------- armazenamento das correções (uma por TCC) ---------- */
  function todas() { try { return JSON.parse(localStorage.getItem(CH()) || '{}'); } catch (e) { return {}; } }
  function gravarTodas(t) { try { localStorage.setItem(CH(), JSON.stringify(t)); } catch (e) { o.toast('Não consegui salvar a correção neste navegador.'); } }
  function idTCC() {
    const S = o.S();
    const base = (L(S.titulo) + '|' + L((S.integrantes || []).filter(tem)[0])).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9|]+/g, '-');
    return base === '|' ? '' : base;
  }
  function atual() {
    const id = idTCC(); if (!id) return null;
    const t = todas();
    if (!t[id]) t[id] = { criterios: {}, secoes: {}, geral: '', situacao: '', valor: 10, professor: L(o.S().orientador) };
    return { id, t, c: t[id] };
  }
  function salvarC(cur) {
    const S = o.S();
    cur.c.titulo = L(S.titulo); cur.c.integrantes = (S.integrantes || []).filter(tem); cur.c.atualizado = new Date().toISOString();
    cur.c.nota = notaFinal(cur.c).nota;
    cur.t[cur.id] = cur.c; gravarTodas(cur.t);
  }

  /* ---------- notas ---------- */
  const secao = id => o.SEC.find(s => s.id === id);
  function sugestao(cr) {
    let soma = 0, n = 0, erros = 0;
    cr.secs.forEach(id => {
      const s = secao(id); if (!s) return;
      const st = o.status(s); if (!st) return;
      if (s.opc && st.c === 'nada') return;
      n++; erros += st.erros || 0;
      soma += st.c === 'ok' ? 1 : st.c === 'mid' ? 0.85 : st.c === 'bad' ? 0.5 : 0;
    });
    const f = n ? soma / n : 0;
    const nivel = f >= 0.95 ? 'oti' : f >= 0.75 ? 'bom' : f >= 0.4 ? 'reg' : 'ins';
    return { f, nivel, erros };
  }
  const crits = () => CRITERIOS[o.curso];
  const somaPesos = () => crits().reduce((a, c) => a + c.peso, 0);
  function valorCrit(c, cr) { return cr.peso * (lerNum(c.valor) || 10) / somaPesos(); }
  function notaCrit(c, cr) {
    const r = c.criterios[cr.id] || {};
    const max = valorCrit(c, cr);
    if (r.nota != null && r.nota !== '') { const v = lerNum(r.nota); if (v != null) return Math.max(0, Math.min(max, v)); }
    if (r.nivel) { const nv = NIVEIS.find(x => x[0] === r.nivel); return nv ? max * nv[2] : null; }
    return null;
  }
  function notaFinal(c) {
    let soma = 0, faltam = 0;
    crits().forEach(cr => { const v = notaCrit(c, cr); if (v == null) faltam++; else soma += v; });
    return { nota: Math.round(soma * 100) / 100, faltam, max: lerNum(c.valor) || 10 };
  }

  /* ---------- correções por parte (automáticas + professor) ---------- */
  function correcoesDe(c, s) {
    const st = o.status(s); const reg = c.secoes[s.id] || {};
    const auto = (st && st.itens || []).filter(i => i.n !== 'ok');
    const incl = reg.incluir || {};
    const usar = auto.filter(i => incl[i.m] != null ? incl[i.m] : i.n === 'erro');
    if (st && st.c === 'nada' && !s.opc) usar.unshift({ n: 'erro', m: 'Parte em branco: precisa ser escrita.' });
    return { auto, usar, com: L(reg.com), st };
  }

  /* ---------- caixa do professor em cada parte ---------- */
  function caixa(s, st, box) {
    if (!ativo || !box || s.entrega) return;
    const cur = atual();
    if (!cur) { box.insertAdjacentHTML('beforeend', '<div class="cor-box"><h3>Correção do professor</h3><p class="small muted">Abram primeiro o TCC da equipe (botão “Abrir TCC da equipe”, lá em cima).</p></div>'); return; }
    const reg = cur.c.secoes[s.id] || {}; const incl = reg.incluir || {};
    const auto = (st && st.itens || []).filter(i => i.n !== 'ok');
    const h = `<div class="cor-box"><h3>Correção do professor</h3>
      ${auto.length ? `<p class="small" style="margin:0 0 4px">Levar para o parecer:</p>` + auto.map((i, k) => `<label class="cor-inc"><input type="checkbox" data-cor-inc="${k}" ${(incl[i.m] != null ? incl[i.m] : i.n === 'erro') ? 'checked' : ''}> <span>${i.n === 'erro' ? '✗' : '!'} ${esc(i.m)}</span></label>`).join('')
        : (st && st.c === 'nada' && !s.opc ? '<p class="small">Parte em branco: vai para o parecer como correção obrigatória.</p>' : '')}
      <label class="small" for="corCom" style="display:block;margin-top:8px"><b>Comentário para a equipe</b></label>
      <textarea id="corCom" class="short" placeholder="O que corrigir ou melhorar nesta parte…">${esc(reg.com || '')}</textarea></div>`;
    box.insertAdjacentHTML('beforeend', h);
    box.querySelectorAll('[data-cor-inc]').forEach(cb => cb.onchange = () => {
      const c2 = atual(); const r = c2.c.secoes[s.id] = c2.c.secoes[s.id] || {}; r.incluir = r.incluir || {};
      r.incluir[auto[+cb.dataset.corInc].m] = cb.checked; salvarC(c2);
    });
    const ta = box.querySelector('#corCom');
    ta.oninput = () => { const c2 = atual(); const r = c2.c.secoes[s.id] = c2.c.secoes[s.id] || {}; r.com = ta.value; salvarC(c2); marcarNav(); };
  }
  function marcarNav() {
    const cur = atual(); if (!cur) return;
    document.querySelectorAll('#nav [data-s]').forEach(a => {
      const r = cur.c.secoes[a.dataset.s];
      a.classList.toggle('cor-comentada', !!(r && tem(r.com)));
    });
  }

  /* ---------- página de avaliação ---------- */
  function htmlAvaliacao() {
    const cur = atual();
    if (!cur) return `<div class="panel"><div class="eyebrow">Correção</div><h2>Avaliação e parecer</h2>
      <div class="note"><p>Abram primeiro o TCC da equipe pelo botão <b>Abrir TCC da equipe</b>, lá em cima.</p></div>${listaHTML()}</div>`;
    const c = cur.c, S = o.S(), nf = notaFinal(c);
    const linhas = crits().map(cr => {
      const r = c.criterios[cr.id] || {}, sg = sugestao(cr), max = valorCrit(c, cr), v = notaCrit(c, cr);
      const nomeSug = NIVEIS.find(x => x[0] === sg.nivel)[1];
      return `<div class="cor-crit" data-crit="${cr.id}">
        <div class="cor-crit-top"><div><b>${esc(cr.nome)}</b><div class="small muted">Vale ${fmt(max)} · partes: ${cr.secs.map(id => { const s = secao(id); return s ? `<a href="#" data-ir="${id}">${esc(s.nome)}</a>` : ''; }).filter(Boolean).join(', ')}</div></div>
          <div class="cor-nota"><input type="text" inputmode="decimal" data-cor-nota="${cr.id}" value="${r.nota != null && r.nota !== '' ? esc(r.nota) : v != null ? fmt(v) : ''}" placeholder="–"><span>/ ${fmt(max)}</span></div></div>
        <div class="cor-niveis">${NIVEIS.map(([k, n, f]) => `<button type="button" class="${r.nivel === k ? 'on' : ''}" data-cor-nivel="${cr.id}" data-n="${k}">${n} <small>${fmt(max * f)}</small></button>`).join('')}
          <span class="small muted cor-sug">Sistema sugere: <b>${nomeSug}</b>${sg.erros ? ` (${sg.erros} ${sg.erros === 1 ? 'correção obrigatória' : 'correções obrigatórias'})` : ''}</span></div>
        <input type="text" class="cor-comcrit" data-cor-comcrit="${cr.id}" value="${esc(r.com || '')}" placeholder="Comentário sobre este critério (opcional)">
      </div>`;
    }).join('');
    const tot = o.SEC.filter(s => !s.entrega).reduce((a, s) => a + correcoesDe(c, s).usar.length + (tem((c.secoes[s.id] || {}).com) ? 1 : 0), 0);
    const pct = nf.max ? nf.nota / nf.max : 0;
    const sugSit = pct >= 0.6 ? (tot ? 'Aprovado com correções' : 'Aprovado') : 'Precisa refazer';
    return `<div class="panel">
      <div class="eyebrow">Correção</div><h2 style="margin:4px 0 6px">Avaliação e parecer</h2>
      <p class="small muted" style="margin:0 0 12px">${esc(L(S.titulo) || 'TCC sem título')} · ${esc((S.integrantes || []).filter(tem).join(', '))}</p>
      <div class="cor-topo">
        <label class="small">Valor do trabalho escrito <input type="text" inputmode="decimal" id="corValor" value="${esc(c.valor)}" style="width:70px"> pontos</label>
        <div class="cor-final"><span>Nota</span><b id="corNotaFinal">${fmt(nf.nota)}</b><span>/ ${fmt(nf.max)}</span></div>
      </div>
      ${nf.faltam ? `<p class="small" style="color:#a06800">Faltam ${nf.faltam} ${nf.faltam === 1 ? 'critério' : 'critérios'} sem nota.</p>` : ''}
      <div class="note small">A sugestão do sistema vem das verificações automáticas de cada parte (texto em branco, correções obrigatórias e avisos). Ela não lê o conteúdo como um professor: a nota é sua.</div>
      ${linhas}
      <h3 style="margin-top:18px">Parecer</h3>
      <label class="f" for="corGeral">Comentário geral para a equipe</label>
      <textarea id="corGeral" placeholder="Pontos fortes do trabalho e o que precisa melhorar…">${esc(c.geral || '')}</textarea>
      <div class="row" style="gap:16px;flex-wrap:wrap;align-items:flex-end">
        <label class="small">Situação<br><select id="corSit">${['', 'Aprovado', 'Aprovado com correções', 'Precisa refazer'].map(x => `<option ${c.situacao === x ? 'selected' : ''} value="${x}">${x || 'Escolher…'}</option>`).join('')}</select></label>
        <span class="small muted">Sugestão: ${sugSit} (${tot} ${tot === 1 ? 'correção' : 'correções'} no parecer)</span>
        <label class="small">Professor(a)<br><input type="text" id="corProf" value="${esc(c.professor || '')}" style="width:260px"></label>
      </div>
      <div class="row" style="margin-top:14px;gap:10px;flex-wrap:wrap">
        <button class="primary" id="corWord">Baixar o parecer (Word)</button>
        <button id="corVer">Ver o parecer na tela</button>
      </div>
      <div id="corPrevia"></div>
      ${listaHTML()}
    </div>`;
  }
  function listaHTML() {
    const t = todas(); const ks = Object.keys(t).sort((a, b) => (t[b].atualizado || '').localeCompare(t[a].atualizado || ''));
    if (!ks.length) return '';
    return `<h3 style="margin-top:22px">Correções salvas neste computador</h3>
      <p class="small muted">Para voltar a corrigir um TCC, abram de novo o arquivo da equipe: os comentários e as notas voltam sozinhos.</p>
      <table class="cor-lista"><thead><tr><th>TCC</th><th>Equipe</th><th>Nota</th><th>Situação</th><th>Atualizado</th></tr></thead><tbody>
      ${ks.map(k => { const c = t[k]; return `<tr><td>${esc(c.titulo || '')}</td><td>${esc((c.integrantes || []).join(', '))}</td><td>${c.nota != null ? fmt(c.nota) + ' / ' + fmt(lerNum(c.valor) || 10) : '–'}</td><td>${esc(c.situacao || '')}</td><td>${c.atualizado ? new Date(c.atualizado).toLocaleDateString('pt-BR') : ''}</td></tr>`; }).join('')}
      </tbody></table>
      <button class="mini" id="corCSV" style="margin-top:8px">Baixar a lista (planilha .csv)</button>`;
  }

  function ligarAvaliacao(alvo) {
    const at = () => atual();
    const redesenha = () => desenharAvaliacao(alvo, alvo._navb);
    alvo.querySelectorAll('[data-cor-nivel]').forEach(b => b.onclick = () => {
      const cur = at(); const r = cur.c.criterios[b.dataset.corNivel] = cur.c.criterios[b.dataset.corNivel] || {};
      r.nivel = r.nivel === b.dataset.n ? '' : b.dataset.n; r.nota = ''; salvarC(cur); redesenha();
    });
    alvo.querySelectorAll('[data-cor-nota]').forEach(i => i.onchange = () => {
      const cur = at(); const r = cur.c.criterios[i.dataset.corNota] = cur.c.criterios[i.dataset.corNota] || {};
      r.nota = L(i.value); if (r.nota) r.nivel = ''; salvarC(cur); redesenha();
    });
    alvo.querySelectorAll('[data-cor-comcrit]').forEach(i => i.oninput = () => {
      const cur = at(); const r = cur.c.criterios[i.dataset.corComcrit] = cur.c.criterios[i.dataset.corComcrit] || {}; r.com = i.value; salvarC(cur);
    });
    const v = alvo.querySelector('#corValor'); if (v) v.onchange = () => { const cur = at(); cur.c.valor = lerNum(v.value) || 10; salvarC(cur); redesenha(); };
    const g = alvo.querySelector('#corGeral'); if (g) g.oninput = () => { const cur = at(); cur.c.geral = g.value; salvarC(cur); };
    const si = alvo.querySelector('#corSit'); if (si) si.onchange = () => { const cur = at(); cur.c.situacao = si.value; salvarC(cur); };
    const pr = alvo.querySelector('#corProf'); if (pr) pr.oninput = () => { const cur = at(); cur.c.professor = pr.value; salvarC(cur); };
    const w = alvo.querySelector('#corWord'); if (w) w.onclick = () => baixarWord().catch(e => { console.error(e); o.toast('Não consegui gerar o parecer.'); });
    const ver = alvo.querySelector('#corVer'); if (ver) ver.onclick = () => { alvo.querySelector('#corPrevia').innerHTML = previaHTML(); alvo.querySelector('#corPrevia').scrollIntoView({ behavior: 'smooth' }); };
    const csv = alvo.querySelector('#corCSV'); if (csv) csv.onclick = baixarCSV;
  }
  function desenharAvaliacao(alvo, navb) {
    alvo._navb = navb;
    alvo.innerHTML = htmlAvaliacao() + navb;
    ligarAvaliacao(alvo);
  }

  /* ---------- parecer ---------- */
  function dadosParecer() {
    const cur = atual(); const c = cur.c, S = o.S(), nf = notaFinal(c);
    const partes = o.SEC.filter(s => !s.entrega).map(s => ({ s, ...correcoesDe(c, s) })).filter(p => p.usar.length || tem(p.com));
    return { c, S, nf, partes };
  }
  function previaHTML() {
    const { c, S, nf, partes } = dadosParecer();
    return `<div class="cor-previa"><h3>Parecer de correção do TCC</h3>
      <p><b>${esc(L(S.titulo))}</b><br>${esc((S.integrantes || []).filter(tem).join(', '))}</p>
      <table class="cor-lista"><thead><tr><th>Critério</th><th>Vale</th><th>Nota</th></tr></thead><tbody>
      ${crits().map(cr => { const v = notaCrit(c, cr); return `<tr><td>${esc(cr.nome)}${tem((c.criterios[cr.id] || {}).com) ? `<div class="small muted">${esc(c.criterios[cr.id].com)}</div>` : ''}</td><td>${fmt(valorCrit(c, cr))}</td><td>${v == null ? '–' : fmt(v)}</td></tr>`; }).join('')}
      <tr><td><b>Nota do trabalho escrito</b></td><td><b>${fmt(nf.max)}</b></td><td><b>${fmt(nf.nota)}</b></td></tr></tbody></table>
      ${c.situacao ? `<p><b>Situação:</b> ${esc(c.situacao)}</p>` : ''}
      ${tem(c.geral) ? `<p><b>Comentário geral:</b> ${esc(c.geral)}</p>` : ''}
      <h4>Correções por parte</h4>
      ${partes.length ? partes.map(p => `<p style="margin:8px 0 2px"><b>${esc(p.s.nome)}</b></p><ul>${p.usar.map(i => `<li>${esc(i.m)}${i.t ? ` <i>(“${esc(i.t)}”)</i>` : ''}</li>`).join('')}${tem(p.com) ? `<li><b>Professor:</b> ${esc(p.com)}</li>` : ''}</ul>`).join('') : '<p>Nenhuma correção marcada.</p>'}
    </div>`;
  }
  async function baixarWord() {
    if (!window.docx) { o.toast('Aguarde: a ferramenta ainda está carregando.'); return; }
    const D = window.docx;
    const { Document, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, ShadingType, BorderStyle, Packer } = D;
    const { c, S, nf, partes } = dadosParecer();
    const F = 'Arial', AZ = '312B50', VM = '913032';
    const P = (txt, op = {}) => new Paragraph({ spacing: { after: op.after != null ? op.after : 120 }, alignment: op.align, children: [].concat(txt).map(t => typeof t === 'string' ? new TextRun({ text: t, font: F, size: op.size || 22, bold: op.bold, color: op.color }) : t) });
    const R = (t, op = {}) => new TextRun(Object.assign({ text: t, font: F, size: 22 }, op));
    const borda = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFD0' };
    const cel = (t, op = {}) => new TableCell({ width: { size: op.w, type: WidthType.PERCENTAGE }, shading: op.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: op.fill } : undefined,
      borders: { top: borda, bottom: borda, left: borda, right: borda }, margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [].concat(t).map(x => x instanceof Paragraph ? x : new Paragraph({ alignment: op.align, children: [R(String(x), { bold: op.bold, color: op.color, size: op.size || 20 })] })) });
    const linhas = [new TableRow({ tableHeader: true, children: [cel('Critério', { w: 70, bold: true, color: 'FFFFFF', fill: AZ }), cel('Vale', { w: 15, bold: true, color: 'FFFFFF', fill: AZ, align: AlignmentType.CENTER }), cel('Nota', { w: 15, bold: true, color: 'FFFFFF', fill: AZ, align: AlignmentType.CENTER })] })];
    crits().forEach(cr => {
      const v = notaCrit(c, cr), com = L((c.criterios[cr.id] || {}).com);
      linhas.push(new TableRow({ children: [cel([new Paragraph({ children: [R(cr.nome, { size: 20 })] })].concat(com ? [new Paragraph({ children: [R(com, { size: 18, italics: true, color: '595959' })] })] : []), { w: 70 }),
        cel(fmt(valorCrit(c, cr)), { w: 15, align: AlignmentType.CENTER }), cel(v == null ? '–' : fmt(v), { w: 15, align: AlignmentType.CENTER })] }));
    });
    linhas.push(new TableRow({ children: [cel('Nota do trabalho escrito', { w: 70, bold: true, fill: 'F2F1F7' }), cel(fmt(nf.max), { w: 15, bold: true, fill: 'F2F1F7', align: AlignmentType.CENTER }), cel(fmt(nf.nota), { w: 15, bold: true, fill: 'F2F1F7', align: AlignmentType.CENTER })] }));
    const corpo = [
      P('CEEP EROTIDES ÂNGELO NICHELE – FAZENDA RIO GRANDE', { bold: true, color: AZ, size: 20, after: 0, align: AlignmentType.CENTER }),
      P(L(S.curso) || (o.curso === 'pcp' ? 'Curso Técnico em Planejamento e Controle da Produção' : 'Curso Técnico em Mecânica'), { size: 20, color: AZ, align: AlignmentType.CENTER, after: 240 }),
      P('PARECER DE CORREÇÃO DO TCC', { bold: true, size: 30, color: VM, align: AlignmentType.CENTER, after: 240 }),
      P([R('Título: ', { bold: true }), R(L(S.titulo) + (tem(S.subtitulo) ? ': ' + L(S.subtitulo) : ''))]),
      P([R('Integrantes: ', { bold: true }), R((S.integrantes || []).filter(tem).join(', '))]),
      ...(o.curso === 'pcp' && tem(S.organizacao) ? [P([R('Organização: ', { bold: true }), R(L(S.organizacao))])] : []),
      P([R('Data: ', { bold: true }), R(new Date().toLocaleDateString('pt-BR'))], { after: 240 }),
      P('1. Notas por critério', { bold: true, color: AZ, size: 24 }),
      new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: linhas }),
      P('', { after: 120 }),
    ];
    if (c.situacao) corpo.push(P([R('Situação: ', { bold: true }), R(c.situacao, { bold: true, color: c.situacao === 'Precisa refazer' ? VM : AZ })]));
    if (tem(c.geral)) { corpo.push(P('2. Comentário geral', { bold: true, color: AZ, size: 24 })); L(c.geral).split(/\n+/).forEach(x => corpo.push(P(x))); }
    corpo.push(P((tem(c.geral) ? '3' : '2') + '. Correções a fazer, parte por parte', { bold: true, color: AZ, size: 24 }));
    if (!partes.length) corpo.push(P('Nenhuma correção marcada.'));
    partes.forEach(p => {
      corpo.push(P(p.s.nome, { bold: true, after: 60 }));
      p.usar.forEach(i => corpo.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 60 }, children: [R(i.m)].concat(i.t ? [R(` (“${i.t}”)`, { italics: true, color: '595959' })] : []) })));
      if (tem(p.com)) corpo.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 60 }, children: [R('Professor: ', { bold: true }), R(p.com)] }));
      corpo.push(P('', { after: 60 }));
    });
    corpo.push(P('', { after: 480 }));
    corpo.push(P('_________________________________________', { align: AlignmentType.CENTER, after: 0 }));
    corpo.push(P(L(c.professor) || 'Professor(a) orientador(a)', { align: AlignmentType.CENTER }));
    const doc = new Document({ styles: { default: { document: { run: { font: F, size: 22 } } } },
      sections: [{ properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: corpo }] });
    const blob = await Packer.toBlob(doc);
    const nome = 'Parecer_TCC_' + (L(S.titulo) || 'equipe').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').slice(0, 40).replace(/_+$/, '') + '.docx';
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    o.toast('Parecer baixado ✓');
  }
  function baixarCSV() {
    const t = todas();
    const q = x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
    const linhas = [['TCC', 'Integrantes', 'Nota', 'Valor', 'Situação', 'Atualizado'].map(q).join(';')];
    Object.values(t).forEach(c => linhas.push([c.titulo, (c.integrantes || []).join(', '), c.nota != null ? String(c.nota).replace('.', ',') : '', String(lerNum(c.valor) || 10).replace('.', ','), c.situacao, c.atualizado ? new Date(c.atualizado).toLocaleString('pt-BR') : ''].map(q).join(';')));
    const blob = new Blob(['﻿' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Correcoes_TCC_${o.curso === 'pcp' ? 'PCP' : 'Mecanica'}.csv`; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  /* ---------- cabeçalho do modo correção ---------- */
  const CSS = `
body.modo-correcao .marca-topo{background:linear-gradient(90deg,#913032 0 100%)!important}
.cor-faixa{background:#913032;color:#fff;padding:8px 16px;font-size:.9rem;display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:center}
.cor-faixa b{letter-spacing:.06em}
.cor-box{margin-top:16px;padding-top:12px;border-top:2px solid #913032}
.cor-box h3{color:#913032}
.cor-inc{display:flex;gap:6px;align-items:flex-start;font-size:.85rem;margin:3px 0;cursor:pointer}
.cor-inc input{margin-top:3px}
.cor-crit{border:1px solid var(--line,#ddd);border-radius:12px;padding:12px 14px;margin:10px 0;background:#fff}
.cor-crit-top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
.cor-nota{display:flex;align-items:center;gap:6px;white-space:nowrap}
.cor-nota input{width:64px;text-align:center;font-weight:700;font-size:1.05rem}
.cor-niveis{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0}
.cor-niveis button{font-size:.82rem;padding:5px 10px;border-radius:8px;border:1px solid var(--line,#ccc);background:#fff;cursor:pointer}
.cor-niveis button small{color:#777;margin-left:2px}
.cor-niveis button.on{background:#312B50;border-color:#312B50;color:#fff}.cor-niveis button.on small{color:#d9d7e8}
.cor-sug{margin-left:6px}
.cor-comcrit{width:100%;font-size:.88rem}
.cor-topo{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px}
.cor-final{display:flex;align-items:baseline;gap:6px;background:#312B50;color:#fff;padding:8px 16px;border-radius:12px}
.cor-final b{font-size:2rem}
.cor-lista{width:100%;border-collapse:collapse;font-size:.88rem;margin-top:6px}
.cor-lista th,.cor-lista td{border:1px solid #e2e1ea;padding:6px 8px;text-align:left;vertical-align:top}
.cor-lista th{background:#312B50;color:#fff}
.cor-previa{margin-top:16px;border:1px solid var(--line,#ddd);border-radius:12px;padding:16px;background:#fff}
#nav [data-s].cor-comentada span:first-child::after{content:' ✎';color:#913032;font-size:.85rem}
body.modo-correcao #bEnviar{display:none}
`;
  function cabecalho() {
    document.body.classList.add('modo-correcao');
    const h1 = document.querySelector('header.top h1'); if (h1) h1.textContent = 'Correção do TCC';
    document.title = 'Correção do TCC – ' + (o.curso === 'pcp' ? 'Técnico em PCP' : 'Técnico em Mecânica');
    ['bNuvem', 'nuvemSt', 'bSalvar', 'bNovo', 'progresso'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; });
    const ab = document.getElementById('bAbrir');
    if (ab) {
      ab.textContent = 'Abrir TCC da equipe'; ab.title = 'Abrir a cópia (.json) ou o Word/PDF que a equipe enviou';
      ab.classList.add('primary');
      const novo = ab.cloneNode(true); ab.replaceWith(novo);
      const inp = document.createElement('input'); inp.type = 'file'; inp.hidden = true; inp.accept = '.json,.docx,.pdf,.txt,application/json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      novo.after(inp);
      novo.onclick = () => inp.click();
      inp.onchange = async () => { const f = inp.files[0]; inp.value = ''; if (f) await abrirArquivo(f); };
    }
    const faixa = document.createElement('div'); faixa.className = 'cor-faixa';
    faixa.innerHTML = '<b>MODO CORREÇÃO DO PROFESSOR</b><span>O TCC aberto aqui fica separado do trabalho dos alunos neste computador. Comentários e notas ficam salvos neste navegador.</span>';
    document.body.prepend(faixa);
    const sv = document.getElementById('salvo'); if (sv) sv.style.display = 'none';
  }
  async function abrirArquivo(f) {
    const S = o.S();
    const ocupado = tem(S.titulo) || (S.integrantes || []).some(tem);
    if (ocupado) {
      const ok = await o.dialogo(`<p><b>Abrir outro TCC?</b></p><p class="small">O TCC aberto agora (“${esc(L(S.titulo) || 'sem título')}”) sai da tela. A correção dele continua salva: é só abrir o arquivo de novo depois.</p>`,
        [['Cancelar', false], ['Abrir', true, 'primary']]);
      if (!ok) return;
    }
    await o.limpar();
    if (/\.json$/i.test(f.name)) {
      let d; try { d = JSON.parse(await f.text()); } catch (e) { o.toast('Esse arquivo não é uma cópia do assistente.'); return; }
      if (!d || !d.trabalho) { o.toast('Esse arquivo não é uma cópia do assistente.'); return; }
      await o.aplicarCopia(d.trabalho, d.imagens);
    } else {
      await o.importar(f);
    }
    o.ir(o.SEC.find(s => s.id === 'grupo') ? 'grupo' : o.SEC[0].id);
    o.toast('TCC aberto ✓ Vejam as sugestões de cada parte e comentem.');
  }

  window.CorrecaoTCC = {
    ativo,
    iniciar(opcoes) {
      o = opcoes; if (!ativo) return;
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      cabecalho();
    },
    caixa(s, st, box) { if (ativo) { caixa(s, st, box); marcarNav(); } },
    desenhar(alvo, navb) { desenharAvaliacao(alvo, navb); },
    marcarNav,
  };
})();
