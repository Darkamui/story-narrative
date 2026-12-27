import type { Locale } from '../../i18n/locale'
import type { ModelStoryConfig, Source, StoryCopy } from '../../ui/model/story'
import { french } from './french'
import { product } from './model'
import { trying } from './try'
import { free, views } from './views'

const beatIds = ['begin', 'inside', 'energy', 'train', 'beat', 'balance', 'hands', 'case'] as const

const copy: Record<Locale, StoryCopy> = {
  en: {
    title: 'Six Beats a Second — How a mechanical watch works',
    description: 'Take an automatic watch apart, follow its energy from the wrist to the hands, and slow down the beat that keeps the time. A guided exploration in 3D.',
    reading: 'Six Beats a Second: inside a mechanical watch', stage: 'Automatic watch, 3D model',
    note: 'This is an original watch drawn for this story, not a copy of a watch on the market. Its wheels have true numbers of teeth and turn at the right speeds. The shapes, the sizes and the materials follow common practice and are estimates. It is a visualization, not a plan to build from.',
    beats: [
      { label: 'The watch', title: 'How does a spring tell the time?', action: 'Take it apart',
        body: 'There is no battery in this watch, and nothing electric. A coiled spring drives the hands, and a small wheel swinging to and fro decides how fast they may go. Let’s see how one keeps the other in check.',
        look: 'Move the slider to turn the watch over. The movement shows through the open face and through a window in the back, where the rotor lies over it.',
        detail: 'Watchmakers call the working part the movement. This one winds itself when its wearer moves, which makes it an automatic watch. Its plate and dial are cut away to show the parts at work, and a watch opened up like this is called a skeleton watch. It has 21 jewels and beats 21,600 times an hour, or six times a second.' },
      { label: 'Taken apart', title: 'A machine in thin layers.', action: 'Follow the energy',
        body: 'Everything here fits in a case about 39 millimetres across. The dial ring and the hands lie on one side of the main plate. The spring, the wheels and the balance lie on the other, held by small bridges.',
        look: 'Move the slider to put the watch together. The main plate stays in the middle, and every other layer finds its place on one side of it or the other.',
        detail: 'The stem is drawn out of the side first, as it is at a watchmaker’s bench: while it is in place, the movement cannot leave the case. The strap is left out of this view.' },
      { label: 'Energy', title: 'The wrist winds the spring.', action: 'See the wheels',
        body: 'A half disc with a heavy rim turns freely behind the movement. When the wrist moves, the weight swings round. A chain of small wheels slows that motion down and uses it to tighten the mainspring.',
        look: 'Play the movement of the wrist. When the rotor turns back, two small pawls slip, and the wheels after them stand still. They catch again as soon as it turns the right way.',
        detail: 'This watch winds in one direction only. Many others wind in both, and watchmakers still debate how much is gained by it. In an automatic watch the outer end of the mainspring is usually held by friction, so that it slips when the spring is full. The parts are lifted apart here, and some are left out.' },
      { label: 'The gear train', title: 'From seven hours to one minute.', action: 'Find the beat',
        body: 'The spring turns its barrel very slowly: once in seven hours in this watch. Each wheel then drives a smaller pinion on the next, and the motion speeds up. The centre wheel turns once an hour, the fourth wheel once a minute.',
        look: 'Let twenty seconds pass, played four times faster than they are. The barrel hardly moves. The fourth wheel makes a third of a turn, and the small escape wheel makes four turns.',
        detail: 'Speed is gained and strength is lost at each step, so the last wheel turns with very little force. Left to itself, the whole train would run down in moments. Something has to hold it back. The bridge that covers the wheels is left out here.' },
      { label: 'One beat', title: 'Stop, let go, push. Again.', action: 'See what sets the pace',
        body: 'The escape wheel is stopped by a ruby stone on the pallet fork. The swinging balance knocks the fork aside, and one tooth slips past. As it leaves, the tooth pushes the stone, and the fork passes that push to the balance.',
        look: 'Play one full swing, slowed down most where the parts touch. The escape wheel moves on by half a tooth at the tick, and by the other half at the tock.',
        detail: 'This is a lever escapement. Its invention is credited to the English clockmaker Thomas Mudge, in the 1750s, and almost all mechanical watches use it today. For most of its swing the balance touches nothing here, and that freedom is what keeps its time steady. The sound of a watch comes from these small blows. The balance wheel itself is left out of this view.' },
      { label: 'The balance', title: 'A fine spring keeps the time.', action: 'Go to the hands',
        body: 'The balance turns one way until its hairspring stops it and pulls it back. It passes the middle, winds the spring the other way, and returns. Each swing takes almost the same time, whether it is wide or narrow.',
        look: 'Choose the speed. At its real speed, the balance makes three full swings a second, which is six beats. Look at the fine spiral as it closes and opens.',
        detail: 'The balance spring dates from the 1670s. Christiaan Huygens and Robert Hooke both claimed the idea. It took watches from errors of perhaps several hours a day to about ten minutes. Today, a Swiss chronometer certificate asks for an average between 4 seconds slow and 6 seconds fast a day. The bridge over the balance is left out here.' },
      { label: 'The hands', title: 'One crown, two jobs.', action: 'Close the case',
        body: 'Pushed in, the crown winds the spring. Pulled out, it sets the hands. A small pinion slides along the stem from one set of wheels to the other. Two more wheels make the hour hand follow the minute hand, twelve times more slowly.',
        look: 'Play it once. The crown comes out, the sliding pinion moves inward, and the hands go three hours forward.',
        detail: 'The cannon pinion, which carries the minute hand, is held on its wheel by friction. It slips while the hands are being set, so the movement goes on undisturbed. The dial ring and the seconds hand are left out here, and the two hands are lifted off their wheels.' },
      { label: 'The case', title: 'Closed against dust and water.', action: 'Put the watch back on',
        body: 'Oil and polished steel do not get on with dust or water. So the case closes with a soft gasket at each opening: under the crystal, round the back, and on the stem behind the crown.',
        look: 'Open and close the case, which is cut in half here. The thin black rings are the gaskets. They are squeezed when the case is closed.',
        detail: 'The crystals are synthetic sapphire, which scores 9 on the Mohs scale of hardness: it is hard to scratch, but it can break. A watch sold as water-resistant has to meet the standard ISO 22810. Gaskets age, so its resistance does not last for ever. This model has not been tested and claims no rating.' },
    ],
  },
  fr: {
    title: 'Six battements par seconde — Comment fonctionne une montre mécanique',
    description: 'Démontez une montre automatique, suivez son énergie du poignet jusqu’aux aiguilles et ralentissez le battement qui donne l’heure. Une exploration guidée en 3D.',
    reading: 'Six battements par seconde : dans une montre mécanique', stage: 'Montre automatique, modèle 3D',
    note: 'Cette montre originale a été dessinée pour ce récit ; elle ne copie aucune montre du commerce. Ses roues ont de vrais nombres de dents et tournent aux bonnes vitesses. Les formes, les dimensions et les matériaux suivent l’usage courant et sont des estimations. C’est une visualisation, pas un plan de fabrication.',
    beats: [
      { label: 'La montre', title: 'Comment un ressort donne-t-il l’heure ?', action: 'La démonter',
        body: 'Cette montre n’a pas de pile, ni rien d’électrique. Un ressort enroulé entraîne les aiguilles, et une petite roue qui va et vient décide de leur vitesse. Voyons comment l’une retient l’autre.',
        look: 'Déplacez le curseur pour retourner la montre. Le mouvement apparaît par la face ouverte, et par une fenêtre au dos, sous le rotor.',
        detail: 'Les horlogers appellent « mouvement » la partie qui travaille. Celui-ci se remonte quand la personne qui porte la montre bouge : c’est une montre automatique. Sa platine et son cadran sont ajourés pour montrer les pièces au travail : on appelle cela une montre squelette. Il compte 21 rubis et bat 21 600 fois par heure, soit six fois par seconde.' },
      { label: 'Démontée', title: 'Une machine en couches minces.', action: 'Suivre l’énergie',
        body: 'Tout ceci tient dans un boîtier d’environ 39 millimètres. L’anneau du cadran et les aiguilles sont d’un côté de la platine. Le ressort, les roues et le balancier sont de l’autre, tenus par de petits ponts.',
        look: 'Déplacez le curseur pour remonter la montre. La platine reste au milieu, et chaque couche prend sa place d’un côté ou de l’autre.',
        detail: 'La tige sort d’abord par le côté, comme à l’établi : tant qu’elle est en place, le mouvement ne peut pas quitter le boîtier. Le bracelet est retiré de cette vue.' },
      { label: 'L’énergie', title: 'Le poignet remonte le ressort.', action: 'Voir les roues',
        body: 'Un demi-disque au bord lourd tourne librement derrière le mouvement. Quand le poignet bouge, la masse pivote. Une suite de petites roues ralentit ce mouvement et s’en sert pour tendre le ressort de barillet.',
        look: 'Lancez le mouvement du poignet. Quand le rotor revient en arrière, deux petits cliquets glissent et les roues suivantes s’arrêtent. Ils s’accrochent de nouveau dès qu’il tourne dans le bon sens.',
        detail: 'Cette montre se remonte dans un seul sens. Beaucoup d’autres se remontent dans les deux, et les horlogers débattent encore du gain obtenu. Dans une montre automatique, le bout extérieur du ressort est en général tenu par frottement : il glisse quand le ressort est tendu à fond. Les pièces sont écartées ici, et certaines sont retirées.' },
      { label: 'Le rouage', title: 'De sept heures à une minute.', action: 'Trouver le battement',
        body: 'Le ressort fait tourner son barillet très lentement : un tour en sept heures dans cette montre. Chaque roue entraîne ensuite un pignon plus petit sur la suivante, et le mouvement s’accélère. La roue de centre fait un tour par heure, la roue de seconde un tour par minute.',
        look: 'Laissez passer vingt secondes, jouées quatre fois plus vite. Le barillet bouge à peine. La roue de seconde fait un tiers de tour, et la petite roue d’échappement quatre tours.',
        detail: 'À chaque étape, on gagne en vitesse et on perd en force : la dernière roue tourne avec très peu d’effort. Laissé à lui-même, le rouage se viderait en quelques instants. Il faut quelque chose pour le retenir. Le pont qui couvre les roues est retiré ici.' },
      { label: 'Un battement', title: 'Arrêter, lâcher, pousser. Encore.', action: 'Voir ce qui donne le rythme',
        body: 'La roue d’échappement est arrêtée par une levée en rubis de l’ancre. Le balancier, en passant, bascule l’ancre, et une dent s’échappe. En partant, la dent pousse la levée, et l’ancre transmet cette poussée au balancier.',
        look: 'Lancez une oscillation complète, ralentie surtout là où les pièces se touchent. La roue d’échappement avance d’une demi-dent au tic, et de l’autre moitié au tac.',
        detail: 'C’est un échappement à ancre. On attribue son invention à l’horloger anglais Thomas Mudge, dans les années 1750, et presque toutes les montres mécaniques l’utilisent aujourd’hui. Pendant presque toute sa course, le balancier ne touche rien ici, et cette liberté rend sa marche régulière. Le bruit d’une montre vient de ces petits chocs. La roue du balancier est retirée de cette vue.' },
      { label: 'Le balancier', title: 'Un ressort très fin garde l’heure.', action: 'Passer aux aiguilles',
        body: 'Le balancier tourne dans un sens jusqu’à ce que son spiral l’arrête et le ramène. Il dépasse le milieu, tend le spiral dans l’autre sens, puis revient. Chaque oscillation dure presque le même temps, qu’elle soit ample ou courte.',
        look: 'Choisissez la vitesse. À sa vitesse réelle, le balancier fait trois oscillations complètes par seconde, soit six battements. Regardez la fine spirale se fermer et s’ouvrir.',
        detail: 'Le ressort spiral date des années 1670. Christiaan Huygens et Robert Hooke en ont tous deux revendiqué l’idée. Il a ramené l’erreur des montres de plusieurs heures par jour, peut-être, à une dizaine de minutes. Aujourd’hui, un certificat suisse de chronomètre demande une moyenne entre 4 secondes de retard et 6 secondes d’avance par jour. Le pont du balancier est retiré ici.' },
      { label: 'Les aiguilles', title: 'Une couronne, deux tâches.', action: 'Fermer le boîtier',
        body: 'Poussée, la couronne remonte le ressort. Tirée, elle met les aiguilles à l’heure. Un petit pignon glisse le long de la tige, d’un groupe de roues à l’autre. Deux autres roues font suivre l’aiguille des heures, douze fois plus lentement que celle des minutes.',
        look: 'Lancez l’animation. La couronne sort, le pignon coulant va vers l’intérieur, et les aiguilles avancent de trois heures.',
        detail: 'La chaussée, qui porte l’aiguille des minutes, est tenue sur sa roue par frottement. Elle glisse pendant la mise à l’heure, et le mouvement continue sans être dérangé. L’anneau du cadran et l’aiguille des secondes sont retirés ici, et les deux aiguilles sont soulevées au-dessus de leurs roues.' },
      { label: 'Le boîtier', title: 'Fermé à la poussière et à l’eau.', action: 'Remettre la montre',
        body: 'L’huile et l’acier poli supportent mal la poussière et l’eau. Le boîtier se ferme donc avec un joint souple à chaque ouverture : sous la glace, autour du fond et sur la tige, derrière la couronne.',
        look: 'Ouvrez et fermez le boîtier, ici coupé en deux. Les fins anneaux noirs sont les joints. Ils sont écrasés quand le boîtier est fermé.',
        detail: 'Les glaces sont en saphir synthétique, de dureté 9 sur l’échelle de Mohs : il se raye difficilement, mais il peut casser. Une montre vendue comme étanche doit satisfaire à la norme ISO 22810. Les joints vieillissent, et l’étanchéité ne dure donc pas toujours. Ce modèle n’a pas été testé et n’affiche aucune étanchéité.' },
    ],
  },
}

const movement: Source = { title: 'Horopedia · The mechanical movement', url: 'https://horopedia.org/movement/' }
const skeleton: Source = { title: 'Wikipedia · Skeleton watch', url: 'https://en.wikipedia.org/wiki/Skeleton_watch' }
const train: Source = { title: 'Wikipedia · Wheel train', url: 'https://en.wikipedia.org/wiki/Wheel_train' }
const automatic: Source = { title: 'Wikipedia · Automatic watch', url: 'https://en.wikipedia.org/wiki/Automatic_watch' }
const winding: Source = { title: 'SJX Watches · Bidirectional versus unidirectional winding', url: 'https://watchesbysjx.com/2026/07/automatic-winding-efficiency.html' }
const swiss: Source = { title: 'Horopedia · Swiss lever escapement', url: 'https://horopedia.org/swiss-lever-escapement/' }
const lever: Source = { title: 'Wikipedia · Lever escapement', url: 'https://en.wikipedia.org/wiki/Lever_escapement' }
const jewels: Source = { title: 'Wikipedia · Jewel bearing', url: 'https://en.wikipedia.org/wiki/Jewel_bearing' }
const spring: Source = { title: 'Wikipedia · Balance spring', url: 'https://en.wikipedia.org/wiki/Balance_spring' }
const wheel: Source = { title: 'Wikipedia · Balance wheel', url: 'https://en.wikipedia.org/wiki/Balance_wheel' }
const cosc: Source = { title: 'Wikipedia · COSC, the Swiss chronometer test', url: 'https://en.wikipedia.org/wiki/COSC' }
const keyless: Source = { title: 'Worn & Wound · Keyless works and hand setting', url: 'https://wornandwound.com/watchmakers-bench-what-makes-it-tick-part-3-keyless-works-and-the-hand-setting-mechanism/' }
const setting: Source = { title: 'Vintage Watch Straps · Keyless work', url: 'https://vintagewatchstraps.com/keylesswork.php' }
const minute: Source = { title: 'Horopedia · Minute wheel', url: 'https://horopedia.org/minute-wheel/' }
const hour: Source = { title: 'Horopedia · Hour wheel', url: 'https://horopedia.org/hour-wheel/' }
const sapphire: Source = { title: 'Wikipedia · Sapphire', url: 'https://en.wikipedia.org/wiki/Sapphire' }
const crystals: Source = { title: 'Monochrome Watches · The different crystals used in watches', url: 'https://monochrome-watches.com/abcs-of-time-guide-to-watch-crystals-sapphire-mineral-acrylic-pros-and-cons/' }
const water: Source = { title: 'Wikipedia · Water-resistant mark and ISO 22810', url: 'https://en.wikipedia.org/wiki/Water_Resistant_mark' }

export const story: ModelStoryConfig = {
  slug: 'mechanical-watch', ids: beatIds, copy, views, product, free, try: trying, french, unit: 'mm',
  sources: [[movement, skeleton, wheel, jewels], [movement, keyless], [automatic, winding], [movement, train], [swiss, lever], [spring, wheel, cosc], [keyless, setting, minute, hour], [sapphire, crystals, water]],
  separating: [1], motions: {},
  assorted: ['gaskets', 'casing-ring', 'strap', 'buckle', 'bearing', 'shock', 'small-bridges', 'screws', 'jewels', 'pins', 'pawls'],
  assumed: ['casing-ring', 'gaskets', 'setting-lever', 'yoke', 'click', 'regulator', 'shock', 'small-bridges', 'screws', 'pins', 'buckle', 'strap'],
}
