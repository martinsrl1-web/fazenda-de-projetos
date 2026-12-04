/* Placar do Jogo de Metrologia (Fazenda de Projetos)
   Cole este código em Extensões > Apps Script da planilha e implante como App da Web.
   Aba "Resultados": uma linha por fase concluída. Aba "Config": B1 = pratica ou competicao.
   Os dados só são lidos com a CHAVE do professor (os alunos só enviam resultados). */
const CHAVE = 'TROQUE-POR-SUA-CHAVE';
function aba_(nome, cab) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nome);
  if (!sh) { sh = ss.insertSheet(nome); if (cab) { sh.appendRow(cab); sh.setFrozenRows(1); } }
  return sh;
}
function modo_() {
  const sh = aba_('Config');
  if (!sh.getRange('A1').getValue()) { sh.getRange('A1:B1').setValues([['modo', 'pratica']]); sh.getRange('A2').setValue('Troque B1 para "competicao" no dia da competição.'); }
  return String(sh.getRange('B1').getValue()).trim().toLowerCase() === 'competicao' ? 'competicao' : 'pratica';
}
const CAB = ['quando', 'modo', 'nome', 'fase', 'faseNome', 'pontos', 'estrelas', 'acertos', 'erros', 'tempo_s', 'aparelho'];
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return json_({ ok: false, erro: 'ocupado' });
  try {
    const sh = aba_('Resultados', CAB);
    if (sh.getRange(1, 12).getValue() !== 'id') sh.getRange(1, 12).setValue('id');
    const id = String(d.id || '');
    if (id) {
      const n = sh.getLastRow();
      if (n > 1) { const ids = sh.getRange(2, 12, n - 1, 1).getValues(); for (let i = 0; i < ids.length; i++) if (ids[i][0] === id) return json_({ ok: true, repetido: true }); }
    }
    sh.appendRow([new Date(d.quando || Date.now()), d.modo === 'competicao' ? 'competicao' : 'pratica',
      String(d.nome || '').slice(0, 60), d.fase, d.faseNome, d.pontos, d.estrelas, d.acertos, d.erros, d.tempo, d.aparelho, id]);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return json_({ ok: true });
}
function doGet(e) {
  const acao = (e.parameter.acao || '').toLowerCase();
  if (acao === 'config') return json_({ modo: modo_() });
  if (acao === 'dados') {
    if (String(e.parameter.chave || '').trim().toUpperCase() !== CHAVE) return json_({ erro: 'chave' });
    const v = aba_('Resultados', CAB).getDataRange().getValues(); v.shift();
    return json_({ modo: modo_(), linhas: v.map(r => ({ quando: r[0], modo: r[1], nome: r[2], fase: r[3], faseNome: r[4], pontos: r[5], estrelas: r[6], acertos: r[7], erros: r[8], tempo: r[9], aparelho: r[10] })) });
  }
  return json_({ ok: true, modo: modo_() });
}
