/**
 * Boba — a fox spirit.
 * Three fluffy tails, bell collar, leaf on the head, paw pads, holding a boba tea cup.
 * Pose: sitting upright with a playful head tilt. Expression: curious and sweet.
 */
(function () {
  'use strict';
  const { region, circle, ellipse, heart, inkGroup, lines } = PG.Art;
  const R = (part, name, d) => region('boba', part, name, d);

  const head = [
    R('fur', 'ear-l', 'M214 300L200 190L276 244Z'),
    R('fur', 'ear-r', 'M386 300L400 190L324 244Z'),
    R('markings', 'inner-l', 'M222 282L212 212L262 246Z'),
    R('markings', 'inner-r', 'M378 282L388 212L338 246Z'),
    R('fur', 'head', 'M200 340C200 270 250 230 300 230C350 230 400 270 400 340C400 380 380 410 350 430L300 460L250 430C220 410 200 380 200 340Z'),
    R('markings', 'muzzle', 'M240 362C260 342 340 342 360 362C360 400 330 440 300 456C270 440 240 400 240 362Z'),
    R('markings', 'nose', ellipse(300, 388, 11, 8)),
    R('eyewhite', 'eye-l', ellipse(258, 320, 20, 22)),
    R('eyewhite', 'eye-r', ellipse(342, 320, 20, 22)),
    R('eyes', 'iris-l', ellipse(262, 324, 14, 17)),
    R('eyes', 'iris-r', ellipse(346, 324, 14, 17)),
    R('blush', 'cheek-l', ellipse(236, 364, 14, 7)),
    R('blush', 'cheek-r', ellipse(364, 364, 14, 7)),
    R('accessory', 'leaf', 'M300 236C280 200 300 170 330 160C334 190 324 220 300 236Z'),
  ].join('');

  const headLines = lines([
    '<ellipse cx="263" cy="327" rx="6" ry="9" fill="#2a1f3d"/><ellipse cx="347" cy="327" rx="6" ry="9" fill="#2a1f3d"/><circle cx="257" cy="316" r="4.5" fill="#ffffff"/><circle cx="341" cy="316" r="4.5" fill="#ffffff"/>',
    '<path d="M238 306L232 298M362 306L368 298" stroke-width="3"/>',
    '<path d="M300 396L300 408M300 408C294 416 286 416 282 410M300 408C306 416 314 416 318 410"/>',
    '<path d="M300 236C306 210 316 186 330 160M308 210L318 206M304 222L314 220"/>',
    '<path d="M208 336L196 330M206 348L194 348M392 336L404 330M394 348L406 348"/>',
  ].join(''));

  const art = [
    // —— three tails ——
    R('fur', 'tail-2', 'M300 650C280 560 300 470 360 430C390 410 420 430 400 460C360 500 340 570 340 650Z'),
    R('markings', 'tip-2', 'M360 430C390 410 420 430 400 460C388 452 372 444 360 430Z'),
    R('fur', 'tail-1', 'M250 700C160 700 90 620 100 520C104 480 140 470 150 500C160 560 200 620 260 640Z'),
    R('markings', 'tip-1', 'M102 530C100 496 122 474 146 488C150 510 130 530 102 530Z'),
    R('fur', 'tail-3', 'M350 700C440 700 510 620 500 520C496 480 460 470 450 500C440 560 400 620 340 640Z'),
    R('markings', 'tip-3', 'M498 530C500 496 478 474 454 488C450 510 470 530 498 530Z'),

    // —— body ——
    R('fur', 'body', 'M220 640C214 540 250 470 300 470C350 470 386 540 380 640C378 720 350 790 300 790C250 790 222 720 220 640Z'),
    R('markings', 'chest', 'M260 500C280 520 320 520 340 500C350 560 330 620 300 640C270 620 250 560 260 500Z'),
    R('fur', 'foot-l', ellipse(254, 784, 38, 20)),
    R('fur', 'foot-r', ellipse(346, 784, 38, 20)),
    R('markings', 'pad-l', ellipse(254, 786, 14, 9)),
    R('markings', 'pad-r', ellipse(346, 786, 14, 9)),
    R('fur', 'arm-l', 'M236 500C222 530 222 570 240 590L264 580C254 560 254 530 262 506Z'),
    R('fur', 'arm-r', 'M364 500C378 530 378 570 360 590L336 580C346 560 346 530 338 506Z'),

    // —— bell collar ——
    R('accessory', 'collar', 'M240 466C270 482 330 482 360 466L362 484C330 500 270 500 238 484Z'),
    R('jewelry', 'bell', circle(300, 502, 14)),

    // —— tilted head ——
    `<g transform="rotate(-8 300 350)">${head}${headLines}</g>`,

    // —— boba cup & paws ——
    R('accessory', 'straw', 'M316 534L340 456L350 460L326 536Z'),
    R('accessory', 'cup', 'M262 540L338 540L330 646L270 646Z'),
    R('accessory', 'lid', 'M254 528L346 528L346 546L254 546Z'),
    R('accessory', 'label', heart(300, 584, 14)),
    R('fur', 'paw-l', ellipse(258, 596, 22, 26)),
    R('fur', 'paw-r', ellipse(342, 596, 22, 26)),
  ].join('');

  const detail = lines([
    // tail fluff
    '<path d="M130 600C150 640 190 670 230 684M370 684C410 670 450 640 470 600M320 600C318 560 330 520 352 486"/>',
    // chest fluff zigzag
    '<path d="M280 600L290 612L300 600L310 612L320 600"/>',
    // bell slit
    '<path d="M300 506L300 514M290 498L310 498"/>',
    // boba pearls
    '<circle cx="284" cy="628" r="6" fill="#2a1f3d"/><circle cx="300" cy="634" r="6" fill="#2a1f3d"/><circle cx="316" cy="628" r="6" fill="#2a1f3d"/><circle cx="292" cy="616" r="6" fill="#2a1f3d"/><circle cx="308" cy="616" r="6" fill="#2a1f3d"/>',
    // paw toes
    '<path d="M248 584L250 576M258 582L258 574M352 584L350 576M342 582L342 574"/>',
    '<circle cx="240" cy="776" r="3"/><circle cx="254" cy="772" r="3"/><circle cx="268" cy="776" r="3"/><circle cx="332" cy="776" r="3"/><circle cx="346" cy="772" r="3"/><circle cx="360" cy="776" r="3"/>',
  ].join(''));

  PG.Registry.register({
    id: 'boba',
    name: 'Boba',
    category: 'cute',
    role: 'Fox Spirit',
    bio: 'A three-tailed fox spirit who trades good-luck charms for boba tea — extra pearls, please.',
    signature: { fur: '#fb923c', markings: '#fff4cc', eyes: '#10b981', eyewhite: '#ffffff', blush: '#ff8fa3', accessory: '#a7e8a0', jewelry: '#facc15' },
    svg: inkGroup(art) + detail,
  });
})();
