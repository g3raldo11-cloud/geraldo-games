// ============================================================
// Endereço dos modelos 3D (.glb). No site eles ficam na pasta assets/.
// No artefato do Claude os .glb vão como "assets" do artefato, e este
// arquivo é trocado por ferramentas/artefato/js/arquivos.js, que tem o
// endereço (/_blob/...) de cada um.
// ============================================================
export const urlArquivo = (caminho) => new URL(`../${caminho}`, import.meta.url).href;
