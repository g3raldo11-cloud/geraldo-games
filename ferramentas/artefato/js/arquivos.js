// ============================================================
// Só para o artefato do Claude (publicado no lugar de js/arquivos.js):
// os modelos 3D (.glb) foram enviados como assets do artefato, e cada
// um tem um endereço /_blob/. Se trocar um .glb, envie de novo e
// atualize o endereço aqui.
// ============================================================
const ENDERECOS = {
  'assets/personagem/personagem.glb': '/_blob/2cee2a761c6ae062cc204ba94ae9a42b',
  'assets/barcos/barco_pirata.glb': '/_blob/a27aff81247f25e4e93c9ed23fab92ce',
  'assets/barcos/pinnace.glb': '/_blob/e7b6af8a48f7019b5f45eebae3fbbcac',
  'assets/barcos/dutch_medium.glb': '/_blob/632b40b39791af1768684bd02c35cb70',
  'assets/barcos/dutch_large.glb': '/_blob/93ae999cb2b89979f87b2481dce62350',
};
export const urlArquivo = (caminho) => ENDERECOS[caminho] || new URL(`../${caminho}`, import.meta.url).href;
