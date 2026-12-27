import type { Locale } from '../../i18n/locale'
import type { ModelStoryConfig, Source, StoryCopy } from '../../ui/model/story'
import { french } from './french'
import { product } from './model'
import { trying } from './try'
import { free, views } from './views'

const beatIds = ['card', 'layers', 'compute', 'memory', 'power', 'contact', 'heatpipes', 'airflow', 'display'] as const

const copy: Record<Locale, StoryCopy> = {
  en: {
    title: 'One Frame — How a graphics card works',
    description: 'Open a GeForce RTX 5090, find its processor and memory, and follow the heat out. A guided exploration in 3D.',
    reading: 'One Frame: inside a graphics card', stage: 'GeForce RTX 5090 Founders Edition, 3D model',
    note: 'This is an unofficial illustration of the GeForce RTX 5090 Founders Edition, not an NVIDIA model. Overall size, memory, processor and sockets follow published figures. The shape and place of many small parts, the pipe routes and the fin spacing are estimates. Moving dots and arrows show the principle; they are not a simulation.',
    beats: [
      { label: 'The complete card', title: 'What’s inside a graphics card?', action: 'Open the card',
        body: 'A graphics card builds the images on your screen. The two fans are easy to spot, but the chip doing the calculations is hidden between them. Let’s open the card and find it.',
        look: 'Move the slider to walk around the card. Behind both fans you can see straight through the fins to the other side.',
        detail: 'The Founders Edition is 304 mm long, 137 mm tall and two slots thick. It is drawn upright here; in most computers it sits on its long edge, plugged into the motherboard.' },
      { label: 'Under the cover', title: 'Most of this card is here to cool it.', action: 'Find the processor',
        body: 'The fans push air through two blocks of thin metal fins. The electronics fit on a small board between those blocks. That leaves both ends of the card open, so air can pass all the way through.',
        look: 'Move the slider to put the card together. From front to back: fans, frame, cooler, boards and backplate.',
        detail: 'Two flexible ribbons connect the main board to separate boards for the motherboard slot and the display sockets. Without them, one large board would block the air behind a fan.' },
      { label: 'The processor', title: 'This small chip calculates the image.', action: 'Find its memory',
        body: 'Imagine turning the camera in a game. The graphics processor, or GPU, works out where every object appears and which colour each point should have. It handles thousands of pieces of that work at once.',
        look: 'Move the slider to build an image tile by tile on the chip. The bright tiles are being worked on; many are active at the same time.',
        detail: 'This GPU has 21,760 cores and about 92 billion transistors on roughly 750 mm² of silicon. The picture on the chip is a teaching aid: nothing is visible on a real one, and the order of the tiles is invented.' },
      { label: 'The memory', title: 'The chip needs data close by.', action: 'Follow the power',
        body: 'A brick wall in a game needs a texture: the data that describes its surface. Video memory holds those textures, the shapes of objects and the images being built. The processor constantly reads from it and writes back to it.',
        look: 'Switch between reading and writing. The green dots change direction between the sixteen memory packages and the processor.',
        detail: 'Sixteen GDDR7 packages of 2 GB make 32 GB. Each has its own 32 connections, which gives a 512-bit path and about 1.8 terabytes per second. The real connections run through the layers of the board, not above it.' },
      { label: 'The power circuits', title: 'Stable power for a hungry chip.', action: 'Look under the cooler',
        body: 'Power arrives at 12 volts through the cable socket. The processor needs only about one volt, but hundreds of amperes. Rows of small power stages make that change and share the current between them.',
        look: 'Raise the load. More charge flows from the socket at the top, through the rows of grey blocks, to the processor.',
        detail: 'The card is rated at 575 watts. This model has 34 power stages; published counts differ. The grey blocks are inductors, which smooth the current. Capacitors on the back of the board cover sudden jumps in demand.' },
      { label: 'The thermal contact', title: 'Heat needs a way out of the chip.', action: 'Follow the heatpipes',
        body: 'The processor gets hot as it works. A flat copper box, called a vapor chamber, presses against it. Even polished surfaces leave tiny gaps, so a thin layer of liquid metal fills them and lets the heat through.',
        look: 'Press the cooler on. The liquid metal touches the chip, while soft pads bridge the small gap above each memory package.',
        detail: 'Liquid metal conducts heat much better than ordinary thermal paste, but it also conducts electricity. A seal around the chip keeps it in place. The gaps are enlarged here so that you can see each layer.' },
      { label: 'The heatpipes', title: 'Five pipes spread the heat.', action: 'See how the fans help',
        body: 'The chip heats a small area. Five heatpipes carry that heat out to both blocks of fins. A little fluid inside each sealed pipe evaporates at the hot centre and condenses towards the cooler ends.',
        look: 'Slide the fins off to uncover the pipes. The orange arrows show heat travelling from the centre to both ends.',
        detail: 'A porous lining called a wick draws the condensed fluid back to the middle, so the cycle needs no pump. Each pipe is about 8 mm thick and passes through the fins.' },
      { label: 'The moving air', title: 'The fans carry the heat away.', action: 'Find the display sockets',
        body: 'The fins warm the air that touches them. The fans keep replacing it with cooler air from the computer case, so the fins can keep taking heat from the chip.',
        look: 'Change the fan speed. Cool air enters from the front in blue, and warm air leaves through the open back in red.',
        detail: 'The fans turn far more slowly here than in reality, where the blades would blur. Colours show only which side is warmer. A computer case needs its own airflow to take the warm air outside.' },
      { label: 'To the screen', title: 'The finished image leaves through here.', action: 'Put the card back together',
        body: 'The finished image travels along a ribbon to the sockets at the end of the card, and through a cable to your monitor. Then the whole process starts again, often more than a hundred times each second.',
        look: 'Turn towards the sockets. The blue dots leave the processor, follow the ribbon and come out through the connectors.',
        detail: 'There are three DisplayPort 2.1b sockets and one HDMI 2.1b socket. Building images and refreshing the screen have separate rhythms: a 60 Hz screen refreshes about every 16.7 ms, whether or not a new image is ready.' },
    ],
  },
  fr: {
    title: 'Une image — Comment fonctionne une carte graphique',
    description: 'Ouvrez une GeForce RTX 5090, repérez son processeur et sa mémoire, puis suivez la chaleur vers l’extérieur. Une exploration guidée en 3D.',
    reading: 'Une image : dans une carte graphique', stage: 'GeForce RTX 5090 Founders Edition, modèle 3D',
    note: 'Ceci est une illustration non officielle de la GeForce RTX 5090 Founders Edition, et non un modèle de NVIDIA. Les dimensions générales, la mémoire, le processeur et les prises suivent les données publiées. La forme et la place de nombreuses petites pièces, le trajet des caloducs et l’écart entre les ailettes sont estimés. Les points et les flèches mobiles montrent le principe ; ce n’est pas une simulation.',
    beats: [
      { label: 'La carte complète', title: 'Que contient une carte graphique ?', action: 'Ouvrir la carte',
        body: 'Une carte graphique construit les images de votre écran. Les deux ventilateurs sont bien visibles, mais la puce qui fait les calculs se cache entre eux. Ouvrons la carte pour la trouver.',
        look: 'Déplacez le curseur pour faire le tour de la carte. Derrière chaque ventilateur, on voit l’autre côté à travers les ailettes.',
        detail: 'La Founders Edition mesure 304 mm de long, 137 mm de haut et occupe deux emplacements. Elle est dessinée debout ; dans la plupart des ordinateurs, elle est branchée à la carte mère par son long côté.' },
      { label: 'Sous la coque', title: 'Une grande partie sert à refroidir.', action: 'Trouver le processeur',
        body: 'Les ventilateurs poussent l’air à travers deux blocs de fines ailettes métalliques. L’électronique tient sur une petite carte entre ces blocs. Les deux extrémités restent ainsi ouvertes, et l’air les traverse de part en part.',
        look: 'Déplacez le curseur pour assembler la carte. D’avant en arrière : ventilateurs, cadre, refroidisseur, circuits et plaque arrière.',
        detail: 'Deux nappes souples relient le circuit principal à des circuits séparés pour le port de la carte mère et les prises vidéo. Sans elles, un grand circuit bloquerait l’air derrière un ventilateur.' },
      { label: 'Le processeur', title: 'Cette petite puce calcule l’image.', action: 'Trouver sa mémoire',
        body: 'Imaginez que vous tournez la caméra dans un jeu. Le processeur graphique, ou GPU, calcule où apparaît chaque objet et la couleur de chaque point. Il traite des milliers de ces opérations à la fois.',
        look: 'Déplacez le curseur pour construire une image, carreau par carreau, sur la puce. Les carreaux clairs sont en cours ; beaucoup sont actifs en même temps.',
        detail: 'Ce GPU compte 21 760 cœurs et environ 92 milliards de transistors sur près de 750 mm² de silicium. L’image sur la puce est une aide visuelle : rien n’est visible sur une vraie puce, et l’ordre des carreaux est inventé.' },
      { label: 'La mémoire', title: 'Il faut des données à portée de la puce.', action: 'Suivre l’alimentation',
        body: 'Dans un jeu, un mur de briques a besoin d’une texture : les données qui décrivent sa surface. La mémoire vidéo conserve ces textures, la forme des objets et les images en construction. Le processeur y lit et y écrit sans cesse.',
        look: 'Passez de la lecture à l’écriture. Les points verts changent de sens entre les seize boîtiers mémoire et le processeur.',
        detail: 'Seize boîtiers GDDR7 de 2 Go forment 32 Go. Chacun a ses 32 connexions, soit un bus de 512 bits et environ 1,8 téraoctet par seconde. Les vraies connexions passent dans les couches du circuit, et non au-dessus.' },
      { label: 'L’alimentation', title: 'Une tension stable pour une puce gourmande.', action: 'Regarder sous le refroidisseur',
        body: 'L’énergie arrive en 12 volts par la prise du câble. Le processeur ne demande qu’un volt environ, mais des centaines d’ampères. Des rangées de petits étages de puissance font la conversion et se partagent le courant.',
        look: 'Augmentez la charge. Davantage de courant passe de la prise, en haut, aux rangées de blocs gris, puis au processeur.',
        detail: 'La carte est donnée pour 575 watts. Ce modèle compte 34 étages de puissance ; les chiffres publiés varient. Les blocs gris sont des bobines qui lissent le courant. Au dos, des condensateurs couvrent les hausses soudaines.' },
      { label: 'Le contact thermique', title: 'La chaleur doit pouvoir sortir de la puce.', action: 'Suivre les caloducs',
        body: 'Le processeur chauffe en travaillant. Une boîte de cuivre plate, la chambre à vapeur, est pressée contre lui. Même polies, les surfaces laissent de minuscules vides : une fine couche de métal liquide les remplit et laisse passer la chaleur.',
        look: 'Appuyez le refroidisseur. Le métal liquide touche la puce, et des coussinets souples comblent l’écart au-dessus de chaque boîtier mémoire.',
        detail: 'Le métal liquide conduit bien mieux la chaleur qu’une pâte thermique, mais il conduit aussi l’électricité. Un joint autour de la puce le retient. Les écarts sont agrandis ici pour montrer chaque couche.' },
      { label: 'Les caloducs', title: 'Cinq tubes répartissent la chaleur.', action: 'Voir le rôle des ventilateurs',
        body: 'La puce chauffe une petite surface. Cinq caloducs portent cette chaleur vers les deux blocs d’ailettes. Un peu de fluide, dans chaque tube scellé, s’évapore au centre chaud et se condense vers les extrémités plus froides.',
        look: 'Faites glisser les ailettes pour découvrir les tubes. Les flèches orange montrent la chaleur qui va du centre vers les deux extrémités.',
        detail: 'Un revêtement poreux, la mèche, ramène le fluide condensé vers le centre : le cycle se passe de pompe. Chaque tube mesure environ 8 mm d’épaisseur et traverse les ailettes.' },
      { label: 'L’air en mouvement', title: 'Les ventilateurs emportent la chaleur.', action: 'Trouver les prises vidéo',
        body: 'Les ailettes réchauffent l’air qui les touche. Les ventilateurs le remplacent sans cesse par l’air plus frais du boîtier de l’ordinateur : les ailettes continuent ainsi de prendre la chaleur de la puce.',
        look: 'Changez la vitesse des ventilateurs. L’air frais entre par l’avant, en bleu ; l’air chaud sort par l’arrière ouvert, en rouge.',
        detail: 'Les ventilateurs tournent ici bien plus lentement qu’en réalité, où les pales seraient floues. Les couleurs indiquent seulement le côté le plus chaud. Le boîtier de l’ordinateur doit aussi être ventilé pour évacuer l’air chaud.' },
      { label: 'Vers l’écran', title: 'L’image terminée sort par ici.', action: 'Réassembler la carte',
        body: 'L’image terminée suit une nappe jusqu’aux prises, au bout de la carte, puis un câble jusqu’à votre écran. Puis tout recommence, souvent plus de cent fois par seconde.',
        look: 'Tournez vers les prises. Les points bleus quittent le processeur, suivent la nappe et sortent par les connecteurs.',
        detail: 'Il y a trois prises DisplayPort 2.1b et une prise HDMI 2.1b. Le calcul des images et le rafraîchissement de l’écran ont chacun leur rythme : un écran à 60 Hz se rafraîchit environ toutes les 16,7 ms, qu’une nouvelle image soit prête ou non.' },
    ],
  },
}

const specifications: Source = { title: 'NVIDIA · GeForce RTX 5090', url: 'https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/' }
const architecture: Source = { title: 'NVIDIA · RTX Blackwell GPU architecture', url: 'https://images.nvidia.com/aem-dam/Solutions/geforce/blackwell/nvidia-rtx-blackwell-gpu-architecture.pdf' }
const pipeline: Source = { title: 'NVIDIA · Graphics pipeline performance', url: 'https://developer.nvidia.com/gpugems/gpugems/part-v-performance-and-practicalities/chapter-28-graphics-pipeline-performance' }
const pacing: Source = { title: 'Intel · Frame pacing and display refresh', url: 'https://www.intel.com/content/www/us/en/developer/articles/technical/xess2-whitepaper.html' }
const multiphase: Source = { title: 'Texas Instruments · Multiphase processor power', url: 'https://www.ti.com/product-category/power-management/multiphase.html' }
const stages: Source = { title: 'TechPowerUp · RTX 5090 Founders Edition circuit board', url: 'https://www.techpowerup.com/review/nvidia-geforce-rtx-5090-founders-edition/6.html' }
const boardBack: Source = { title: 'Tom’s Hardware · The back of the RTX 5090 board', url: 'https://www.yahoo.com/tech/more-geforce-rtx-5090-founders-154755385.html' }
const socket: Source = { title: 'Intel · ATX 3 power supply design guide', url: 'https://cdrdv2-public.intel.com/336521/336521_Rev2p1a.pdf' }
const contact: Source = { title: 'Gamers Nexus · RTX 5090 Founders Edition cooling', url: 'https://gamersnexus.net/gpus/nvidia-geforce-rtx-5090-founders-edition-review-benchmarks-gaming-thermals-power' }
const liquidMetal: Source = { title: 'Thermal Grizzly · Conductonaut Extreme liquid metal', url: 'https://www.thermal-grizzly.com/media/64/9e/cc/1708697406/TG_Datasheet_Conductonaut_Extreme_EN_TGU20231106.pdf' }
const cooler: Source = { title: 'TechPowerUp · RTX 5090 Founders Edition cooler', url: 'https://www.techpowerup.com/review/nvidia-geforce-rtx-5090-founders-edition-unboxing/3.html' }
const heatpipes: Source = { title: 'Boyd · Heat pipe technology', url: 'https://info.boydcorp.com/hubfs/Thermal/Two-Phase-Cooling/Boyd-Heat-Pipes-Brochure.pdf' }

export const story: ModelStoryConfig = {
  slug: 'graphics-card', ids: beatIds, legacy: { deadline: 0, cooling: 6 }, copy, views, product, free, try: trying, french,
  sources: [[specifications], [specifications], [architecture, pipeline], [specifications, architecture], [specifications, multiphase, stages, boardBack, socket], [cooler, contact, liquidMetal], [cooler, heatpipes], [specifications, cooler], [specifications, pacing]],
  separating: [1],
  motions: {
    data: { name: 'Data', color: '#2ef29e' }, charge: { name: 'Electric charge', color: '#ffa31f' }, heat: { name: 'Heat', color: '#ff5a1a' },
    cool: { name: 'Cool air', color: '#4d8dff' }, warm: { name: 'Warm air', color: '#ff6a33' }, image: { name: 'The finished image', color: '#4d8dff' },
  },
  assorted: ['screw'],
  assumed: ['fans', 'fan-mount', 'fins', 'pipes', 'plate', 'paste', 'pad', 'main', 'regulator', 'capacitors', 'slot-ribbon', 'port-board', 'display-ribbon', 'spring', 'cooler-screw', 'screw'],
}
