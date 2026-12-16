// ============================================================
// Endereço dos arquivos grandes (modelos 3D .glb e os personagens
// da turma). No site eles ficam na pasta assets/ do jogo.
// (No artefato do Claude este arquivo é trocado por um que aponta
// para os endereços /_blob/ dos assets enviados.)
// ============================================================
export const urlArquivo = (caminho) => new URL(`../${caminho}`, import.meta.url).href;
