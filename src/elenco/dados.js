// Quem é quem: textos e números do documento do jogo. As recargas são em batidas da música.
export const STATUS = [ 'Vida', 'Força', 'Defesa', 'Velocidade', 'Ritmo', 'Hype' ];

// Grade de 2 linhas por 6 colunas, na ordem do documento. BENNET não tem lugar próprio: ele nasce do B3NNY
export const GRADE = [ 'stef', 'geraldo', 'ripduck', 'nexus', 'dollzita', 'souza', 'joseph', 'neex', 'cavalo', 'daviangel', 'omnimark', 'b3nny' ];

export const ELENCO = {

	stef: {
		nome: 'STEF', tipo: 'Moderação', classe: 'Controle de grupo. Arma: martelo de ban.', tinta: [ '#2fe08a', '#d8f23a', '#ffe500' ], escala: 1, quadro: [ 2.12, - .12 ],
		status: [ 6, 5, 6, 6, 7, 6 ],
		poderes: [
			[ 'Timeout', 12, 'Prende um hater em uma bolha com contagem regressiva por 8 batidas. Golpe pesado nele vale o dobro.' ],
			[ 'Modo Lento', 24, 'Cria uma área em que os haters andam e atacam na metade da velocidade por 16 batidas.' ],
			[ 'Apagar Mensagem', 8, 'Apaga os tiros inimigos à frente. Cada um apagado dá 5 de HYPE.' ],
			[ 'Só Seguidores', 32, 'Levanta uma cúpula por 12 batidas, e hater comum não entra.' ],
			[ 'Palavra Proibida', 16, 'Marca um hater. Se ele atacar nas próximas 8 batidas, o golpe falha e o dano volta para ele.' ]
		],
		especial: [ 'Ban Permanente', 'Um martelo gigante cai do céu no tempo forte. Haters comuns com menos de 40% da vida são banidos na hora.' ],
		falas: [ 'Regra número um: respeita o chat.', 'Timeout não é castigo, é carinho.', 'Quem foi que falou isso aí?' ], voz: [ 1.3, 1.04 ]
	},

	geraldo: {
		nome: 'GERALDO', tipo: 'Mogar e ser chad', classe: 'Tanque. Arma: os punhos e a mandíbula.', tinta: [ '#ffffff', '#9fdcff', '#3fb8ff' ], escala: 1,
		status: [ 8, 6, 8, 3, 4, 7 ],
		poderes: [
			[ 'Mogada', 20, 'Encara os haters em volta, e eles perdem 30% do dano por 16 batidas.' ],
			[ 'Queixo de Aço', 8, 'Bloqueia o golpe com a mandíbula. Na batida certa, devolve com o dobro da força.' ],
			[ 'Aura Farming', 24, 'Faz pose por até 4 batidas. Cada batida sem apanhar soma 10% de dano, até 40%, por 16 batidas.' ],
			[ 'Ombro Mogador', 12, 'Atravessa a rua de ombro e joga todo mundo para os lados.' ],
			[ 'Passo de Chad', 28, 'Anda em câmera lenta por 8 batidas sem poder ser derrubado. Cada passo solta uma onda de choque.' ]
		],
		especial: [ 'Gigachad', 'A tela fica em preto e branco e ele dobra de tamanho por 32 batidas. Todo golpe vira Pancada no Ritmo.' ],
		botao: 'Virar Gigachad', botaoVolta: 'Voltar ao normal',
		falas: [ 'Respeita a mandíbula.', 'Aura não se compra, se cultiva.', 'Cada passo meu é uma aula.' ], voz: [ .45, .86 ]
	},

	ripduck: {
		nome: 'RIP DUCK', tipo: 'Clipes', classe: 'Técnico. Arma: uma claquete de cinema.', tinta: [ '#ffe500', '#ffd000', '#2fe08a' ], escala: 1, quadro: [ 1.70, - .06 ], rosto: 1.55,
		status: [ 5, 5, 4, 8, 8, 6 ],
		poderes: [
			[ 'Clipar', 12, 'Grava os golpes dados nas próximas 8 batidas.' ],
			[ 'Repetir o Clipe', 12, 'Um clone de luz repete o clipe inteiro no alvo, com 60% do dano.' ],
			[ 'Corte Seco', 6, 'Corta a cena e reaparece atrás do hater.' ],
			[ 'Editar', 24, 'Muda a velocidade por 12 batidas: haters em 0,5x ou RIP DUCK em 1,5x.' ],
			[ 'Loop', 20, 'Prende um hater no último golpe que ele levou, repetido 4 vezes.' ]
		],
		especial: [ 'Clipe Viral', 'A luta vira uma linha do tempo de edição. Os 8 melhores golpes se repetem em todos na arena, um por batida.' ],
		falas: [ 'Esse vai virar clipe.', 'Corta! Ficou perfeito.', 'Grava de novo, que agora vai.' ], voz: [ 1.2, 1.14 ]
	},

	nexus: {
		nome: 'NEXUS', tipo: 'Explosão', classe: 'Dano em área. Arma: bombas em forma de caixinha de som.', tinta: [ '#ff8a1f', '#ff5c5c', '#ff4f93' ], escala: 1, quadro: [ 1.52, - .07 ], rosto: 1.15,
		status: [ 5, 9, 4, 5, 6, 7 ],
		poderes: [
			[ 'Bomba no Grave', 6, 'Gruda no alvo e explode no próximo tempo forte.' ],
			[ 'Minas no Compasso', 16, 'Planta 4 minas que explodem em sequência, uma por batida.' ],
			[ 'Salto Explosivo', 10, 'Explode o chão, voa para cima e levanta quem estiver perto.' ],
			[ 'Reação em Cadeia', 20, 'Marca um hater. Quando ele cai, explode e passa a marca para o mais próximo, até 6 vezes.' ],
			[ 'Implosão', 24, 'Puxa todos para o centro por 2 batidas e estoura.' ]
		],
		especial: [ 'Supernova', 'Quatro batidas de silêncio total e uma explosão que limpa a arena. Brasas caem do céu por 16 batidas.' ],
		falas: [ 'Aumenta esse grave.', 'Três, dois, um... bum!', 'Avisa o vizinho que é rapidinho.' ], voz: [ .6, 1 ]
	},

	dollzita: {
		nome: 'DOLLZITA', tipo: 'Sugestão de jogo', classe: 'Versátil. Arma: um controle de videogame gigante.', tinta: [ '#ff7ab3', '#d79bff', '#b48cff' ], escala: 1, quadro: [ 1.72, 0 ], rosto: 1.55,
		status: [ 5, 5, 5, 6, 7, 8 ],
		poderes: [
			[ 'Sugestão: Corrida', 12, 'Dois karts cruzam a arena no tempo forte e atropelam quem estiver na frente.' ],
			[ 'Sugestão: Quebra-cabeça', 20, 'Blocos coloridos caem do céu e prendem até 4 haters. Fechar uma linha explode tudo.' ],
			[ 'Sugestão: Terror', 28, 'As luzes apagam por 8 batidas. Os haters fogem de medo e levam o dobro de dano nas costas.' ],
			[ 'Sugestão: Fazendinha', 24, 'Planta batatas que brotam em 4 batidas. Cada uma cura 10% da vida.' ],
			[ 'Sugestão: Luta', 24, 'Puxa um hater para um duelo de 12 batidas, com câmera de lado e 50% a mais de dano.' ]
		],
		especial: [ 'Roleta do Chat', 'O chat gira uma roleta e a arena muda por 32 batidas: pinball, chuva de meteoros ou modo chefe.' ],
		falas: [ 'Tenho uma sugestão.', 'Quem vota na fazendinha?', 'Perdeu no meu jogo, hein?' ], voz: [ 1.6, 1.12 ]
	},

	souza: {
		nome: 'SOUZA', tipo: 'Xingamento no microfone', classe: 'Dano à distância. Arma: a própria voz.', tinta: [ '#ff5a4a', '#ff8a1f', '#ffd000' ], escala: 1,
		status: [ 7, 8, 5, 5, 5, 6 ],
		poderes: [
			[ 'Palavrão na Cara', 4, 'Dispara o xingamento em linha reta. Quanto mais alto o grito, maior o dano.' ],
			[ 'Sermão', 12, 'Cone curto que empurra e quebra escudo. Quanto mais alto o grito, mais largo.' ],
			[ 'Eco', 20, 'O último grito quica pelas paredes por 8 batidas.' ],
			[ 'Resposta na Lata', 8, 'Gritar na hora do ataque devolve o golpe para quem bateu.' ],
			[ 'Piii!', 24, 'O bipe da censura trava os haters em volta por 4 batidas.' ]
		],
		especial: [ 'Xingamento Supremo', 'São 8 batidas gritando sem parar. O volume vira uma parede de letras gigantes que desce a rua.' ],
		falas: [ 'Vou falar uma vez só.', 'Tira a criança da sala.', 'Tá me ouvindo aí no fundo?' ], voz: [ .5, 1.06 ]
	},

	joseph: {
		nome: 'JOSEPH', tipo: 'Parar o tempo', classe: 'Dano explosivo. Luta com um guardião dourado que para o tempo.', tinta: [ '#ffe500', '#ffc24a', '#b48cff' ], escala: 1, quadro: [ 2.44, .07 ],
		status: [ 6, 8, 5, 6, 5, 6 ],
		poderes: [
			[ 'Rajada de Socos', 12, 'O guardião acerta 2 socos por batida enquanto o botão estiver apertado, por até 8 batidas.' ],
			[ 'Facas', 10, 'Joga 6 facas em leque. Com o tempo parado, elas ficam suspensas no ar e voam todas juntas depois.' ],
			[ 'Tempo Pulado', 8, 'Para o tempo por 1 batida e aparece atrás do alvo.' ],
			[ 'Olhar Cortante', 16, 'Dois jatos finos saem dos olhos e atravessam todos em linha reta.' ],
			[ 'Sede de Vampiro', 24, 'Agarra um hater e recupera 20% da vida.' ]
		],
		especial: [ 'O Tempo Parou', 'Tudo congela por 9 segundos. Os golpes se acumulam e acertam todos de uma vez quando o tempo volta.' ],
		falas: [ 'Você está atrasado.', 'Meu relógio nunca para. O seu, sim.', 'Pisca de novo. Eu espero.' ], voz: [ .72, .92 ]
	},

	neex: {
		nome: 'NEEX', tipo: 'Carros', classe: 'Velocidade. Arma: uma chave de roda.', tinta: [ '#ffe500', '#ffb800', '#ff7a1a' ], escala: 1,
		status: [ 6, 6, 5, 10, 5, 4 ],
		poderes: [
			[ 'Drift', 8, 'Desliza e deixa um rastro de fumaça e fogo que machuca por 8 batidas.' ],
			[ 'Buzinaço', 12, 'Buzina na batida e atordoa quem estiver na frente por 3 batidas.' ],
			[ 'Olha o Carro!', 16, 'Um carro sem motorista atravessa a rua no tempo forte.' ],
			[ 'Nitro', 24, 'Velocidade dobrada por 8 batidas. Cada acerto no tempo soma mais 1 batida, até 16.' ],
			[ 'Pneu Solto', 10, 'Um pneu quica entre até 6 haters.' ]
		],
		especial: [ 'Racha na Avenida', 'Entra em um carro de visual próprio e a rua vira pista por 32 batidas. Termina com um círculo de fogo.' ],
		falas: [ 'Segura que eu vou de Nitro.', 'Sem buzina não tem graça.', 'Olha o carro!' ], voz: [ 1, 1.08 ]
	},

	cavalo: {
		nome: 'CAVALO', tipo: 'Rage bait', classe: 'Provocador. Arma: um celular na ponta de um pau de selfie.', tinta: [ '#ff8a1f', '#ffc24a', '#d8f23a' ], escala: 1, quadro: [ 2.52, - .08 ], rosto: 1.75,
		status: [ 8, 4, 6, 6, 5, 7 ],
		poderes: [
			[ 'Isca', 16, 'Solta um post absurdo no chão. Os haters correm até ele e batem uns nos outros por 6 batidas.' ],
			[ '“Discordo.”', 10, 'Deixa um hater cego de raiva por 12 batidas. Ele ataca mais rápido, mas leva 50% a mais de dano.' ],
			[ 'Engajamento', 24, 'Durante 12 batidas, cada hater com raiva por perto dá 2 de HYPE por batida.' ],
			[ 'Relincho', 14, 'Uma onda de som derruba e irrita todos em volta.' ],
			[ 'Coice', 8, 'Se um hater com raiva atacar pelas costas, leva um coice de dano triplo.' ]
		],
		especial: [ 'Assunto do Momento', 'Todos na arena entram em fúria e brigam entre si por 24 batidas. No final, a raiva somada explode.' ],
		falas: [ 'Discordo. Nem sei de quê.', 'Comenta aí, que eu leio tudo.', 'Ficou com raiva? Já ganhei.' ], voz: [ .82, 1.1 ]
	},

	daviangel: {
		nome: 'DAVI ANGEL', tipo: 'Viewer do bem', classe: 'Cura e apoio. Arma: um bastão de luz.', tinta: [ '#ffffff', '#fff07a', '#8fe3ff' ], escala: 1, quadro: [ 2.32, - .12 ],
		status: [ 6, 3, 6, 6, 7, 8 ],
		poderes: [
			[ 'Mensagem Positiva', 20, 'Cura 15% da vida de DAVI ANGEL e dos parceiros.' ],
			[ 'Seguidor Fiel', 24, 'Chama um viewer que luta junto por 16 batidas.' ],
			[ 'Escudo de Likes', 20, 'Corações giram em volta e bloqueiam 3 golpes.' ],
			[ 'Raid do Bem', 28, 'Uma multidão de viewers atravessa a arena e empurra os haters.' ],
			[ 'Conselho Sincero', 32, 'Um hater comum larga o ódio e luta do seu lado até o fim da luta.' ]
		],
		especial: [ 'Anjo da Live', 'Abre asas de luz por 32 batidas. Levanta parceiros caídos, e cada golpe solta um raio de sol.' ],
		falas: [ 'Bebe uma água, tá?', 'Tenho orgulho de você.', 'Hater também merece abraço.' ], voz: [ 1.08, .97 ]
	},

	omnimark: {
		nome: 'OMNI MARK', tipo: 'Voo e superforça', classe: 'Força bruta. Arma: nenhuma, só as mãos.', tinta: [ '#3fb8ff', '#8fe3ff', '#ff5a4a' ], escala: 1,
		status: [ 8, 9, 7, 7, 2, 3 ],
		poderes: [
			[ 'Voo', 24, 'Voa por 16 batidas. No ar, o golpe leve vira mergulho.' ],
			[ 'Soco Sônico', 12, 'Quebra a barreira do som e joga o alvo através dos objetos do cenário.' ],
			[ 'Arrastão', 14, 'Agarra o hater, arrasta pela rua e joga longe.' ],
			[ 'Corpo Blindado', 28, 'Leva 80% menos dano por 8 batidas.' ],
			[ 'Regeneração', 32, 'Recupera 4% da vida por batida durante 6 batidas. Levar dano cancela.' ]
		],
		especial: [ 'Queda Orbital', 'Sobe até ver Perdizes inteira do alto e cai como um meteoro no tempo forte.' ],
		falas: [ 'A calçada eu pago depois.', 'Segura aí que eu já desço.', 'Parede? Que parede?' ], voz: [ .55, .95 ]
	},

	b3nny: {
		nome: 'B3NNY', tipo: 'Fraco até virar BENNET', classe: 'Causa 40% do dano, mas o HYPE enche 2 vezes mais rápido.', tinta: [ '#8fe3ff', '#d8f23a', '#ffe500' ], escala: 1,
		status: [ 4, 2, 2, 4, 3, 5 ],
		poderes: [
			[ 'Soco 00 Foco', 2, 'Soco torto e fraco. Um em cada dez acerta em cheio, com dano normal.' ],
			[ 'Chute Merda', 6, 'Empurra o hater, e ele mesmo escorrega.' ],
			[ 'Cabeça de Rola', 8, 'Cabeçada que deixa os dois tontos por 1 batida, com penas de rolinha voando.' ],
			[ 'Rasteira de Caloteiro', 12, 'Derruba, rouba moedas e corre sem pagar por 4 batidas.' ],
			[ 'F Live', 20, 'Manda um F, a live cai e os haters travam por 4 batidas.' ]
		],
		especial: [ 'Virar BENNET', 'Com o HYPE cheio, a pele racha em luz vermelha e nasce o BENNET, um monstro de 3 metros. Ele dura 48 batidas.' ],
		botao: 'Virar BENNET',
		falas: [ 'Manda um F no chat aí.', 'Calma, hoje eu ganho.', 'Zero foco, cem por cento confiança.' ], voz: [ 1.35, 1.12 ]
	},

	bennet: {
		nome: 'BENNET', tipo: 'O monstro da live', classe: 'Causa 5 vezes o dano do B3NNY.', tinta: [ '#120000', '#3a0300', '#b01205' ], escuro: true, escala: 1.485, forma: 'b3nny',
		status: [ 10, 10, 8, 8, 6, 8 ],
		poderes: [
			[ 'Soco 100 Foco', 2, 'Nunca erra e quebra qualquer defesa.' ],
			[ 'Chute Demolidor', 6, 'Joga o hater para o outro lado da praça.' ],
			[ 'Cabeçada do Monstro', 8, 'Racha o chão e derruba todos em volta.' ],
			[ 'Cobrança', 12, 'Garras puxam todos para perto e roubam vida.' ],
			[ 'Live Caiu', 20, 'Apaga as luzes da arena. Só os olhos dele brilham, e o dano dobra por 8 batidas.' ]
		],
		especial: [ 'Dura 48 batidas', 'Ele troca os cinco golpes do B3NNY pelos seus. Quando acaba, volta a ser o mais fraco do jogo.' ],
		botao: 'Voltar a B3NNY',
		falas: [ 'A live caiu.', 'Agora é cem por cento foco.', 'Cadê os haters?' ], voz: [ .05, .72 ]
	}

};
