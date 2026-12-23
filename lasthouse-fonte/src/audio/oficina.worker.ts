import { GERADORES } from './sintese';

// Fabrica os sons fora da linha principal: a página não trava enquanto isso.
const eu = self as unknown as { onmessage: (e: MessageEvent<{ sr: number; nomes: string[] }>) => void; postMessage(m: unknown, passa: Transferable[]): void };
eu.onmessage = (e) => {
  for (const n of e.data.nomes) {
    const canais = GERADORES[n](e.data.sr);
    eu.postMessage([n, canais], canais.map((c) => c.buffer as ArrayBuffer));
  }
};
