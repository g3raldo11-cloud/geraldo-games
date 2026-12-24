// Cada monstro da noite é um "evento" com o seu próprio diretor. O jogo chama atualizar() a cada
// quadro, passa as teclas primeiro para eles (respostas, minijogos) e usa descrever() no chat com IA.

export type Guardado = Record<string, number | string | boolean>;

export interface Evento {
  readonly nome: string;
  // nova noite: tudo volta ao começo, com sorteios novos
  reiniciar(): void;
  atualizar(dt: number): void;
  // devolve true se a tecla foi usada pelo evento
  tecla(k: string): boolean;
  // true enquanto o F não pode sair do PC (é letra do minijogo, ou sair sem querer estragaria tudo)
  readonly prendeF?: boolean;
  // modo teste: chama o monstro agora (shift = pula para a parte perigosa)
  forcar(shift: boolean): void;
  // em que minuto da noite ele aparece, se já está decidido (a live adiantada mostra antes)
  previsao?(): number | null;
  // o que está acontecendo agora, para o chat com IA (null = nada)
  descrever(): string | null;
  // derrota ou amanhecer: para sons e esconde a interface do evento
  encerrar(): void;
  // linha do painel do modo teste
  estado(): string;
  // ponto salvo da hora cheia: o que guardar (null = agora não dá, tem coisa acontecendo)
  guardar(): Guardado | null;
  // volta para o que foi guardado (chamado logo depois de reiniciar)
  retomar(g: Guardado): void;
}
