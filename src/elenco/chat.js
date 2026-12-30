// Chat da live: os fiéis torcem, os haters reclamam. Nicks inventados.
const FIEIS = [ [ 'pao_de_queijo_gamer', '#ffe500' ], [ 'zefa_no_wifi', '#8fe3ff' ], [ 'tiao_da_praca', '#2fe08a' ], [ 'caldo_de_cana22', '#d8f23a' ], [ 'ventilador_ligado', '#ff9ac6' ], [ 'chinelo_no_pe', '#ffc24a' ] ];
const HATERS = [ [ 'CriticoDeSofa99', '#ff6a5a' ], [ 'xX_Odio_Xx', '#ff6a5a' ], [ 'EuFariaMelhor', '#ff6a5a' ], [ 'NotaZero_Oficial', '#ff6a5a' ] ];

// + fiel, - hater
const FALAS = {
	stef: [ '+o ban vai comer solto', '-não fiz nada e já tô com medo', '+Modo Lento neles', '-moderador é tudo igual', '+guarda esse martelo aí perto' ],
	geraldo: [ '+olha essa mandíbula', '+a aura chegou antes dele', '-esse aí nem treina', '+o poste ficou com vergonha', '-tá, mas ele corre?', '+corre não, a rua que anda' ],
	ripduck: [ '+CLIPA CLIPA CLIPA', '-corte mal feito', '+esse vai pro canal de cortes', '-já vi esse clipe', '+corte seco é arte' ],
	nexus: [ '+põe o grave no talo', '-o vizinho vai reclamar', '+a janela já tá tremendo', '-barulho não é talento', '+explode no refrão' ],
	dollzita: [ '+joga o da fazendinha', '-esse jogo é ruim', '+a batata cura, gente', '-ninguém pediu sugestão', '+roda a roleta' ],
	souza: [ '+abaixa o volume do fone, pessoal', '-que falta de educação', '+PIIII', '-vou denunciar o grito', '+a cidade inteira ouviu' ],
	joseph: [ '+parou tudo, até minha net', '-isso é lag', '+que horas são? nenhuma', '-relógio quebrado', '+as facas ainda tão no ar' ],
	neex: [ '+segura o portão, lá vem ele', '+nem precisa de carro pra correr', '-roupa de festa pra trocar pneu?', '+buzina uma vez pra mim', '-dirige mal e se veste bem' ],
	cavalo: [ '-não vou responder', '-tá bom, vou responder sim', '+ele já ganhou, você comentou', '-isso é errado em tudo', '+12 pessoas digitando' ],
	daviangel: [ '+tamo junto', '-gente boa demais, suspeito', '+manda uma mensagem positiva pra mim', '-não me abraça', '+curou até minha segunda-feira' ],
	omnimark: [ '+olha o buraco na calçada', '-quem vai pagar o piso?', '+subiu e não desceu ainda', '-voar é fácil', '+a prefeitura tá sabendo?' ],
	b3nny: [ '+hoje ele ganha', '-hoje ele perde', '+o soco pegou de raspão no vento', '-até eu venço esse', '+não enche o HYPE dele não...', '+Tamo junto, B3NNY.' ],
	bennet: [ '+EU AVISEI', '-retiro tudo que eu disse', '-apaga meu comentário por favor', '+alguém tira a senhora da janela', '-F', '-F', '+F' ]
};
const sorteia = a => a[ Math.floor( Math.random() * a.length ) ];

export class Chat {

	constructor( ul ) { this.ul = ul; this.fila = []; this.em = 3; }

	/** Mudou o assunto: a próxima mensagem já é sobre ele */
	assunto( id ) { this.id = id; this.fila = [ ...FALAS[ id ] ]; this.em = 2; }

	batida() {

		if ( ! this.id || -- this.em > 0 || document.hidden ) return; this.em = 4 + Math.floor( Math.random() * 5 );
		if ( ! this.fila.length ) { this.fila = [ ...FALAS[ this.id ] ].sort( () => Math.random() - .5 ); this.em += 8; }
		this.manda( this.fila.shift() );

	}

	manda( t ) {

		const hater = t[ 0 ] === '-'; let [ nick, cor ] = sorteia( hater ? HATERS : FIEIS ); if ( t.startsWith( '+Tamo junto, B3' ) ) { nick = 'DAVI ANGEL'; cor = '#ffffff'; }
		const li = document.createElement( 'li' ), b = document.createElement( 'b' ); b.textContent = nick; b.style.color = cor; li.append( b, ' ' + t.slice( 1 ) ); this.ul.append( li );
		while ( this.ul.children.length > 5 ) this.ul.firstChild.remove();

	}

}
