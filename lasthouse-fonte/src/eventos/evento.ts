// Cada monstro da noite é um "evento" com o seu próprio diretor. O jogo chama atualizar() a cada
// quadro, passa as teclas primeiro para eles (respostas, minijogos) e usa descrever() no chat com IA.

export interface Evento {
  readonly nome: string;
  // nova noite: tudo volta ao começo, com sorteios novos
  reiniciar(): void;
  atualizar(dt: number): void;
  // devolve true se a tecla foi usada pelo evento
  tecla(k: string): boolean;
  // modo teste: chama o monstro agora (shift = pula para a parte perigosa)
  forcar(shift: boolean): void;
  // o que está acontecendo agora, para o chat com IA (null = nada)
  descrever(): string | null;
  // derrota ou amanhecer: para sons e esconde a interface do evento
  encerrar(): void;
  // linha do painel do modo teste
  estado(): string;
}
