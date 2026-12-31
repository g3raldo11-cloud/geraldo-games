// As camadas de material da cidade, na ordem em que entram na pilha de texturas.
// tam = metros de um lado da textura; relevo = força do relevo; mascara = a parte que recebe a tinta vem da textura
// (tinta descascada mostra o reboco ou o tijolo de baixo). O gerador e o jogo leem esta mesma lista.
export const CAMADAS = [
	{ id: 'reboco', de: 'plastered_wall_04', tam: 2.4, relevo: .55 },
	{ id: 'gasto', de: 'blue_plaster_weathered', tam: 2.6, relevo: .8, mascara: true },
	{ id: 'descascado', de: 'white_rough_plaster', tam: 2.6, relevo: 1, mascara: true },
	{ id: 'tijolo', de: 'damaged_plaster', tam: 1.9, relevo: 1.1, mascara: true },
	{ id: 'bloco', de: 'concrete_block_wall', tam: 2, relevo: 1.1 },
	{ id: 'telha', de: 'clay_roof_tiles_02', tam: 2.5, relevo: 1.5 },
	{ id: 'fibro', de: 'asbestos_sheet_02', tam: 1.8, relevo: 1.3 },
	{ id: 'cimento', de: 'concrete_pavement', tam: 2.4, relevo: 1 },
	{ id: 'trincado', de: 'cracked_concrete', tam: 2.2, relevo: 1 },
	{ id: 'bloquete', de: 'concrete_pavers_03', tam: 2, relevo: 1.2 },
	{ id: 'asfalto', de: 'asphalt_02', tam: 3, relevo: 1 },
	{ id: 'terra', de: 'red_laterite_soil_stones', tam: 2.4, relevo: 1.1 },
	{ id: 'grama', de: 'leafy_grass', tam: 2, relevo: 1.2 },
	{ id: 'madeira', de: 'blue_painted_planks', tam: 1, relevo: 1, mascara: true },
	{ id: 'porta', de: 'painted_metal_shutter', tam: 1.5, relevo: 1.2 },
	{ id: 'metal', de: 'green_metal_rust', tam: 1.4, relevo: .5, mascara: true },
	{ id: 'concreto', de: 'concrete_wall_006', tam: 2.4, relevo: .9 },
	{ id: 'caquinho', tam: 1.6, relevo: 1 },
	{ id: 'portuguesa', tam: 3.2, relevo: 1 },
	{ id: 'azulejo', tam: 1.2, relevo: 1, mascara: true },
	{ id: 'ladrilho', tam: 1.6, relevo: 1 },
	{ id: 'lona', de: 'rough_linen', tam: .5, relevo: .7 },
	{ id: 'casca', de: 'bark_brown_02', tam: 1, relevo: 1.3 },
	{ id: 'paralelo', de: 'cobblestone_floor_04', tam: 1.5, relevo: 1.3 },
];
export const N = Object.fromEntries( CAMADAS.map( ( c, i ) => [ c.id, i ] ) );

// páginas de arte (placas, murais, cartazes) entram depois das camadas de material
export const ARTE = 64;

// jeito de cada ponto se mexer na batida (só o gerador escolhe; o jogo anima)
export const JEITO = { parado: 0, galho: 1, balanca: 2, pula: 3, cone: 4, onda: 5, bate: 6, respira: 7 };

// o que acende: 0 nada, 1 placa, 2 janela, 3 lâmpada, 4 semáforo, 5 neon, 6 caixa de som, 7 vidro
export const LUZ = { nada: 0, placa: 1, janela: 2, lampada: 3, semaforo: 4, neon: 5, som: 6, vidro: 7 };
