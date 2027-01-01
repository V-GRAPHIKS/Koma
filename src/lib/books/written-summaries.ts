import type { MediaSource } from '@/types/media';

/**
 * By Open Library work number. It has no summaries in Portuguese, so the books
 * that come back to the banner have one written here. The English one stays
 * theirs, unless it is not fit to show.
 */
const WRITTEN_SUMMARIES: Readonly<
  Record<string, { pt: string; en?: string } | undefined>
> = {
  '471565': {
    pt: 'Dez desconhecidos são convidados para uma ilha isolada. Um a um vão morrendo, como numa lengalenga infantil, e o assassino está entre eles.',
    // Theirs quotes the first title of 1939, which has a racial slur.
    en: 'Ten strangers are invited to a lonely island. One by one they die, as in a nursery rhyme, and the killer is among them.',
  },
  '17930368': {
    pt: 'Mudar 1% por dia parece pouco, mas soma-se. James Clear mostra como criar bons hábitos e largar os maus, um passo de cada vez.',
  },
  '1968368': {
    pt: 'Quarenta e oito regras sobre como o poder se ganha, se usa e se perde, contadas com episódios de reis, generais e burlões.',
  },
  '2010879': {
    pt: 'Dois pais, duas maneiras de olhar para o dinheiro. Kiyosaki conta o que aprendeu com cada um e porque prefere pôr o dinheiro a trabalhar.',
  },
  '21640039': {
    pt: 'Gerir bem o dinheiro tem menos a ver com contas do que com comportamento. Histórias curtas sobre ganância, paciência e sorte.',
  },
  '1063267': {
    pt: 'O clássico de 1936 sobre lidar com pessoas: ouvir, elogiar com sinceridade e convencer sem criar inimigos.',
  },
  '5735363': {
    pt: 'Katniss Everdeen oferece-se para ocupar o lugar da irmã num concurso transmitido em direto onde só um jovem sai vivo.',
  },
  '2629977': {
    pt: 'Sete princípios para organizar a vida e o trabalho, a começar por uma ideia simples: escolher o que fazemos com o que nos acontece.',
  },
  '796465': {
    pt: 'Santiago, um jovem pastor da Andaluzia, atravessa o deserto atrás de um tesouro com que sonhou e aprende a ler os sinais do caminho.',
  },
  '527464': {
    pt: 'Publicado em 1937, junta treze princípios para alcançar o sucesso, a partir de conversas que o autor diz ter tido com homens ricos do seu tempo.',
  },
  '17590212': {
    pt: 'Não dá para nos importarmos com tudo. Mark Manson defende que viver melhor é escolher bem os problemas que valem a pena.',
  },
  '15992072': {
    pt: 'A mente tem dois ritmos: um rápido e intuitivo, outro lento e ponderado. Kahneman explica quando confiar em cada um.',
  },
  '492658': {
    pt: 'Percy Jackson descobre que é filho de um deus grego e tem poucos dias para encontrar o raio de Zeus e impedir uma guerra.',
  },
  '25436364': {
    pt: 'Muitas vezes, o maior obstáculo somos nós. Um livro sobre perceber porque nos sabotamos e como deixar de o fazer.',
  },
  '19096402': {
    pt: 'Alicia matou o marido e nunca mais disse uma palavra. Um psicoterapeuta está decidido a descobrir porquê.',
  },
  '498556': {
    pt: 'Gregor Samsa acorda transformado num inseto enorme. A família tem de decidir o que fazer com ele.',
  },
  '34224558': {
    pt: 'Um casal fica preso pela neve na casa de uma psiquiatra desaparecida, onde há gravações das sessões que ela fazia com os pacientes.',
  },
  '55806': {
    pt: 'Joseph Murphy defende que aquilo em que acreditamos sem dar por isso molda a nossa vida, e propõe exercícios para o mudar.',
  },
  '18108064': {
    pt: 'De uma infância de pobreza e maus-tratos aos Navy SEAL e às ultramaratonas: David Goggins conta como treinou a cabeça para aguentar mais.',
  },
  '20646061': {
    pt: 'O caso está encerrado há cinco anos, mas Pip não acredita na versão oficial. Faz dele o seu trabalho da escola e começa a receber ameaças.',
  },
  '17356883': {
    pt: 'Num mundo dividido pela cor do sangue, Mare é uma Vermelha pobre com um poder que só os nobres Prateados deviam ter.',
  },
  '8483260': {
    pt: 'Greg Heffley conta num diário, com desenhos e muitas desculpas, como tenta sobreviver ao início do ensino básico.',
  },
  '1037811': {
    pt: 'A autobiografia de A. P. J. Abdul Kalam, do rapaz de uma ilha no sul da Índia ao engenheiro dos foguetões e mísseis do país.',
  },
  '39181496': {
    pt: 'Duas palavras, «deixa-os», para gastar menos energia a tentar controlar os outros e mais naquilo que depende de nós.',
  },
  '18020194': {
    pt: 'Lily apaixona-se por Ryle, um neurocirurgião. Quando o primeiro amor dela reaparece, começa a ver sinais que já conhecia de casa.',
  },
  '5781992': {
    pt: 'Em Cabul, Amir trai o melhor amigo, Hassan. Anos depois, já na América, recebe uma chamada que lhe dá a hipótese de se redimir.',
  },
  '17713267': {
    pt: 'Trabalhar sem distrações tornou-se raro e, por isso, valioso. Cal Newport explica como recuperar essa concentração.',
  },
  '29226517': {
    pt: 'Violet ia ser escriba, mas a mãe obriga-a a entrar na escola de cavaleiros de dragões, onde quem falha morre.',
  },
  '17076473': {
    pt: 'Darrow escava as minas de Marte convencido de que prepara o planeta para os outros. Quando descobre a mentira, infiltra-se entre quem manda.',
  },
  '8165007': {
    pt: 'Parábolas passadas na antiga Babilónia que ensinam o essencial sobre dinheiro: poupar primeiro, gastar com cabeça e investir com cuidado.',
  },
  '244537': {
    pt: 'O tratado militar chinês com cerca de 2500 anos que ainda hoje se lê para pensar em estratégia, dentro e fora da guerra.',
  },
  '1230613': {
    pt: 'Meursault não chora no funeral da mãe. Pouco depois mata um homem numa praia, e o tribunal julga-o pelas duas coisas.',
  },
  '5720023': {
    pt: 'Bella muda-se para uma vila chuvosa e apaixona-se por Edward, um colega de escola que é vampiro.',
  },
  '19714233': {
    pt: 'Os autores foram a Okinawa falar com alguns dos habitantes mais velhos do mundo sobre aquilo que os faz levantar todos os dias.',
  },
  '24542623': {
    pt: 'Liz vive à espera de um amor de filme. Para conquistar a paixão de infância, pede ajuda a Wes, o vizinho que a irrita desde sempre.',
  },
  '1268413': {
    pt: 'Viktor Frankl, psiquiatra, conta o que viveu nos campos de concentração nazis e porque acredita que ter um sentido ajuda a resistir.',
  },
  '28952677': {
    pt: 'Uma patinadora artística e o capitão da equipa de hóquei têm de partilhar o mesmo ringue, e nenhum dos dois quer ceder.',
  },
  '2917168': {
    pt: 'O livro de 1952 que popularizou o pensamento positivo, com conselhos ligados à fé para ganhar confiança e afastar a preocupação.',
  },
  '85892': {
    pt: 'Jonathan Harker viaja até à Transilvânia para tratar de negócios com um conde. Percebe tarde demais quem é o anfitrião.',
  },
  '17352669': {
    pt: 'Feyre mata um lobo na floresta e é levada para as terras das fadas como castigo. Aí descobre que o captor e o seu mundo escondem uma maldição.',
  },
  '273184': {
    pt: 'O clássico de Benjamin Graham sobre investir com calma: avaliar empresas, deixar margem para erros e ignorar os humores do mercado.',
  },
  '16014245': {
    pt: 'O toque de Juliette mata. Está fechada numa cela há quase um ano quando o regime decide usá-la como arma.',
  },
  '17370186': {
    pt: 'Quatro amigos da faculdade fazem a vida em Nova Iorque. No centro está Jude, que esconde um passado de que não consegue sair.',
  },
  '257943': {
    pt: 'Ned Stark aceita servir o rei e entra num jogo de traições pelo trono, enquanto algo antigo desperta para lá da Muralha.',
  },
  '17850410': {
    pt: 'Jude é humana e cresceu na corte das fadas, que a desprezam. Para ganhar lá um lugar, tem de enfrentar o príncipe Cardan.',
  },
  '166894': {
    pt: 'Raskólnikov, um estudante pobre, convence-se de que tem o direito de matar. Depois do crime, tem de viver com ele.',
  },
  '20965973': {
    pt: 'Entre a vida e a morte há uma biblioteca, e cada livro mostra a Nora uma vida que podia ter tido.',
  },
  '24593432': {
    pt: 'A Terra é destruída e transformada num concurso de masmorras para extraterrestres verem. Carl entra descalço, com a gata da ex-namorada.',
  },
  '29983': {
    pt: 'Meg, Jo, Beth e Amy crescem com pouco dinheiro durante a Guerra Civil Americana, cada uma à procura do seu caminho.',
  },
  '18203673': {
    pt: 'Uma lenda de Hollywood aceita contar tudo a uma jornalista desconhecida: a carreira, os sete casamentos e quem amou de verdade.',
  },
  '1874705': {
    pt: 'Dezenas de truques simples para começar uma conversa, causar boa impressão e sentir-se à vontade com qualquer pessoa.',
  },
  '25291486': {
    pt: 'Um guia para perceber o que as pessoas não dizem, a partir dos gestos, da cara, da voz e do contexto.',
  },
  '36196411': {
    pt: 'Em São Petersburgo, durante quatro noites, um sonhador solitário faz companhia a uma rapariga que espera por outro.',
  },
  '4461578': {
    pt: 'Nos mercados, a cabeça falha mais do que a análise. Mark Douglas explica como pensar em probabilidades e aceitar o risco.',
  },
  '1089297': {
    pt: 'Escrito em 1513, explica sem rodeios como um governante ganha o poder e o que tem de fazer para não o perder.',
  },
  '8193416': {
    pt: 'Dorian Gray deseja ficar jovem para sempre. O seu retrato passa a envelhecer por ele e a guardar as marcas do que faz.',
  },
  '468431': {
    pt: 'No verão de 1922, Nick Carraway conhece o vizinho milionário que dá festas enormes à espera de que uma única pessoa apareça.',
  },
  '3140822': {
    pt: 'No Alabama dos anos 30, Scout vê o pai, advogado, defender um homem negro acusado de um crime que não cometeu.',
  },
  '1317211': {
    pt: 'As notas que o imperador romano Marco Aurélio escrevia para si próprio sobre dever, calma e a brevidade da vida.',
  },
  '23166': {
    pt: 'Duas famílias num vale da Califórnia repetem, geração após geração, a história de Caim e Abel.',
  },
  '99079': {
    pt: 'Um cirurgião plástico notou que mudar a cara nem sempre mudava a pessoa. Escreveu este livro sobre a imagem que temos de nós próprios.',
  },
};

export function getWrittenSummary(
  externalId: string,
  source: MediaSource,
  locale: 'pt' | 'en',
): string | null {
  return source === 'openlibrary'
    ? (WRITTEN_SUMMARIES[externalId]?.[locale] ?? null)
    : null;
}
