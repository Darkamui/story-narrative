import type { Locale } from '../../i18n/locale'
import type { ModelStoryConfig, Source, StoryCopy } from '../../ui/model/story'
import { french } from './french'
import { product } from './model'
import { free, views } from './views'

export const beatIds = ['begin', 'inside', 'light', 'mask', 'rhythm', 'form'] as const

export const copy: Record<Locale, StoryCopy> = {
  en: {
    title: 'Exposure — How a resin printer works',
    description: 'Open a resin 3D printer, follow ultraviolet light through its mask, and watch an object form one layer at a time. A guided exploration in 3D.',
    reading: 'Exposure: inside a resin printer', stage: 'MSLA / 10 resin printer, 3D model',
    note: 'MSLA / 10 is an original machine drawn for this story. Its proportions follow common desktop resin printers, while the circuit boards and cable routes are estimated. It is a visualization, not an operating guide or a plan to build from.',
    beats: [
      { label: 'The printer', title: 'How does light become an object?', action: 'Open the machine',
        body: 'A resin printer turns liquid into solid parts. Nothing is melted or pushed through a nozzle: light hardens a thin film of resin, one layer at a time. Let’s open the machine and see how.',
        look: 'Move the slider to walk around the printer. The amber cover filters the light of the room, so the resin inside does not harden by accident.',
        detail: 'This kind of printer is called MSLA: masked stereolithography. A screen masks an ultraviolet light source, so a whole layer cures at once.' },
      { label: 'Under the cover', title: 'Everything happens around one vat.', action: 'Find the light',
        body: 'Lifting the cover reveals the working parts. A shallow vat holds liquid resin, and a build platform dips into it from above. Below the vat, a screen and a light source prepare each layer.',
        look: 'Move the slider to put the machine together. From top to bottom: the platform on its Z axis, the vat, the screen, the light source and the base.',
        detail: 'The Z axis is the tall column at the back. A motor turns its long screw, which moves the platform by a few hundredths of a millimetre for each layer.' },
      { label: 'The light source', title: 'Ultraviolet light starts below.', action: 'See the mask',
        body: 'Rows of LEDs in the base produce ultraviolet light at about 405 nanometres. Lenses spread and straighten it, so that every point of the print area receives nearly the same exposure.',
        look: 'Turn the light up and down. It leaves the LEDs, passes the lenses and the frosted diffuser, and rises straight through the clear top.',
        detail: 'Even light matters: a dimmer corner would cure more slowly, and its layer could fail to stick. The violet dots are a visual guide; 405 nm light sits at the edge of what eyes can see. The parts are lifted apart and the box is cut open here.' },
      { label: 'The mask', title: 'A screen decides the shape.', action: 'Watch one layer',
        body: 'Above the light sits an LCD screen. Each pixel can block the light or let it pass. The screen shows one slice of the object: where its pixels are clear, light reaches the resin and hardens it.',
        look: 'Move through the slices. The bright shape on the screen always matches the lower end of the object hanging above it.',
        detail: 'The screen never shows the whole object, only one cross-section at a time. Print time therefore depends on height more than on how many parts share the platform. The vat and film are left out of this view.' },
      { label: 'One layer', title: 'Expose, lift, return. Repeat.', action: 'See the finished object',
        body: 'The platform comes close to the vat film, leaving one layer of resin between them. The light cures that layer. The platform then lifts to peel it free and returns, letting fresh resin flow in.',
        look: 'Play one cycle. The vat is cut open: watch the light arrive, the object peel away from the film, and fresh resin fill the gap.',
        detail: 'Layers are typically a few hundredths of a millimetre thick. Peeling puts the most strain on the object, which is why the film is flexible and the lift is slow. Travel is exaggerated here, and the cycle is shortened.' },
      { label: 'The object', title: 'Thousands of layers become one part.', action: 'Put the printer back together',
        body: 'The object grows upside down, hanging from the platform. Each new layer bonds to the one before. When printing ends, the part is washed and post-cured before it reaches its final strength.',
        look: 'Move the slider to grow the lattice from the plate down. The newest layer is always the one closest to the film.',
        detail: 'Liquid resin is an irritant: handle it with gloves and ventilation. Washing removes uncured resin, and post-curing under UV light completes the reaction. The slider shows 48 thick steps; a real print of this height has well over a thousand layers.' },
    ],
  },
  fr: {
    title: 'Exposition — Comment fonctionne une imprimante résine',
    description: 'Ouvrez une imprimante 3D résine, suivez la lumière ultraviolette à travers son masque et regardez un objet se former couche après couche. Une exploration guidée en 3D.',
    reading: 'Exposition : dans une imprimante résine', stage: 'Imprimante résine MSLA / 10, modèle 3D',
    note: 'MSLA / 10 est une machine originale dessinée pour ce récit. Ses proportions suivent les imprimantes résine de bureau courantes ; les circuits et le trajet des câbles sont estimés. C’est une visualisation, pas un guide d’utilisation ni un plan de fabrication.',
    beats: [
      { label: 'L’imprimante', title: 'Comment la lumière devient-elle un objet ?', action: 'Ouvrir la machine',
        body: 'Une imprimante résine transforme un liquide en pièce solide. Rien n’est fondu ni extrudé : la lumière durcit un mince film de résine, une couche à la fois. Ouvrons la machine pour comprendre.',
        look: 'Déplacez le curseur pour faire le tour de l’imprimante. Le capot ambré filtre la lumière de la pièce, pour que la résine ne durcisse pas par accident.',
        detail: 'Ce type d’imprimante s’appelle MSLA : stéréolithographie à masque. Un écran masque une source ultraviolette, si bien qu’une couche entière durcit d’un coup.' },
      { label: 'Sous le capot', title: 'Tout se joue autour d’un bac.', action: 'Trouver la lumière',
        body: 'Sous le capot apparaissent les pièces utiles. Un bac peu profond contient la résine liquide, et un plateau y plonge par le haut. Sous le bac, un écran et une source de lumière préparent chaque couche.',
        look: 'Déplacez le curseur pour remonter la machine. De haut en bas : le plateau sur son axe Z, le bac, l’écran, la source de lumière et le socle.',
        detail: 'L’axe Z est la haute colonne à l’arrière. Un moteur fait tourner sa longue vis, qui déplace le plateau de quelques centièmes de millimètre à chaque couche.' },
      { label: 'La source', title: 'La lumière UV vient d’en bas.', action: 'Voir le masque',
        body: 'Des rangées de LED dans le socle produisent une lumière ultraviolette d’environ 405 nanomètres. Des lentilles la répartissent et la redressent, pour que chaque point de la zone d’impression reçoive presque la même exposition.',
        look: 'Faites varier la lumière. Elle quitte les LED, traverse les lentilles et le diffuseur dépoli, puis monte tout droit par le dessus transparent.',
        detail: 'Une lumière homogène compte : un coin moins éclairé durcirait plus lentement et sa couche pourrait mal adhérer. Les points violets sont un repère visuel ; la lumière à 405 nm est à la limite du visible. Ici, les pièces sont écartées et le caisson est coupé.' },
      { label: 'Le masque', title: 'Un écran décide de la forme.', action: 'Voir une couche',
        body: 'Au-dessus de la lumière se trouve un écran LCD. Chaque pixel bloque la lumière ou la laisse passer. L’écran affiche une tranche de l’objet : là où ses pixels sont clairs, la lumière atteint la résine et la durcit.',
        look: 'Parcourez les tranches. La forme claire sur l’écran correspond toujours au bas de l’objet suspendu au-dessus.',
        detail: 'L’écran ne montre jamais l’objet entier, seulement une section à la fois. La durée d’impression dépend donc surtout de la hauteur, plus que du nombre de pièces sur le plateau. Le bac et son film sont retirés de cette vue.' },
      { label: 'Une couche', title: 'Exposer, lever, revenir. Recommencer.', action: 'Voir l’objet fini',
        body: 'Le plateau s’approche du film du bac et n’en laisse qu’une couche de résine. La lumière durcit cette couche. Le plateau monte ensuite pour la décoller, puis redescend, tandis que de la résine fraîche s’écoule.',
        look: 'Lancez un cycle. Le bac est ouvert en coupe : la lumière arrive, l’objet se décolle du film et la résine fraîche remplit l’espace.',
        detail: 'Une couche mesure généralement quelques centièmes de millimètre. Le décollement est le moment le plus éprouvant pour l’objet : le film est donc souple et la montée lente. Les déplacements sont ici amplifiés et le cycle raccourci.' },
      { label: 'L’objet', title: 'Des milliers de couches forment une pièce.', action: 'Remonter l’imprimante',
        body: 'L’objet grandit tête en bas, suspendu au plateau. Chaque nouvelle couche se lie à la précédente. Une fois l’impression terminée, la pièce est lavée puis durcie aux UV avant d’atteindre sa solidité finale.',
        look: 'Déplacez le curseur pour faire grandir la structure depuis la plaque vers le bas. La couche la plus récente est toujours la plus proche du film.',
        detail: 'La résine liquide est irritante : manipulez-la avec des gants et une bonne ventilation. Le lavage retire la résine non durcie, le durcissement UV achève la réaction. Le curseur montre 48 étapes épaisses ; une vraie pièce de cette hauteur compte bien plus de mille couches.' },
    ],
  },
}

const msla: Source = { title: 'Prusa Research · MSLA explained', url: 'https://help.prusa3d.com/article/types-of-printers-and-their-differences_112464' }
const resins: Source = { title: 'Prusa Research · Photosensitive resins', url: 'https://help.prusa3d.com/article/resins_1977' }
const curing: Source = { title: 'Formlabs · Washing & post-curing', url: 'https://formlabs.com/global/post-processing/wash-cure/' }

export const story: ModelStoryConfig = {
  slug: 'resin-printer', ids: beatIds, copy, views, product, free, french,
  sources: [[msla], [msla], [resins], [msla], [msla], [curing, resins]],
  separating: [1],
  motions: { uv: { name: 'Ultraviolet light', color: '#a06bff' }, fresh: { name: 'Fresh resin', color: '#2fc4b4' } },
  assorted: ['screw', 'cables'],
  assumed: ['main-board', 'driver-board', 'usb', 'touchscreen', 'cables', 'screen-ribbon', 'supply', 'fans', 'exhaust', 'end-stop', 'nut', 'screw'],
}
