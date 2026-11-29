/**
 * Mochi — NOVA★BLADE's mascot, a round bunny-cat.
 * Long floppy ears, big bow, star belly patch, tiny cape, heart-tipped tail.
 * Pose: sitting, waving one paw. Expression: sparkly-eyed and happy.
 */
(function () {
  'use strict';
  const { region, circle, ellipse, star, heart, inkGroup, lines } = PG.Art;
  const R = (part, name, d) => region('mochi', part, name, d);

  const art = [
    // —— tail & cape (behind) ——
    R('fur', 'tail', 'M410 700C470 700 500 660 496 610C494 600 504 596 508 606C516 670 480 720 414 724Z'),
    R('markings', 'tail-tip', heart(512, 588, 22)),
    R('accessory', 'cape', 'M200 470C160 560 150 680 170 760L430 760C450 680 440 560 400 470Z'),

    // —— floppy ears ——
    R('fur', 'ear-l', 'M220 230C190 180 150 160 120 180C90 200 80 260 100 320C110 340 130 338 134 318C140 280 160 250 210 262Z'),
    R('fur', 'ear-r', 'M380 230C410 180 450 160 480 180C510 200 520 260 500 320C490 340 470 338 466 318C460 280 440 250 390 262Z'),
    R('markings', 'inner-l', 'M200 248C176 214 146 206 128 222C110 240 106 280 116 310C130 284 150 262 196 266Z'),
    R('markings', 'inner-r', 'M400 248C424 214 454 206 472 222C490 240 494 280 484 310C470 284 450 262 404 266Z'),

    // —— body ——
    R('fur', 'body', 'M180 640C170 520 220 440 300 440C380 440 430 520 420 640C416 720 370 780 300 780C230 780 184 720 180 640Z'),
    R('markings', 'belly', star(300, 640, 72, 5, 0.55)),
    R('fur', 'arm-l', 'M200 540C176 580 186 630 214 636C232 638 236 612 228 590C222 572 218 556 220 540Z'),
    R('fur', 'foot-l', ellipse(240, 770, 52, 28)),
    R('fur', 'foot-r', ellipse(360, 770, 52, 28)),
    R('markings', 'pad-l', ellipse(240, 774, 18, 12)),
    R('markings', 'pad-r', ellipse(360, 774, 18, 12)),

    // —— head & face ——
    R('fur', 'head', 'M170 340C170 240 230 190 300 190C370 190 430 240 430 340C430 420 372 470 300 470C228 470 170 420 170 340Z'),
    R('eyewhite', 'eye-l', ellipse(248, 340, 30, 34)),
    R('eyewhite', 'eye-r', ellipse(352, 340, 30, 34)),
    R('eyes', 'iris-l', ellipse(252, 346, 22, 26)),
    R('eyes', 'iris-r', ellipse(348, 346, 22, 26)),
    R('blush', 'cheek-l', ellipse(218, 392, 20, 10)),
    R('blush', 'cheek-r', ellipse(382, 392, 20, 10)),
    R('markings', 'nose', heart(300, 384, 8)),

    // —— bow ——
    R('accessory', 'bow-l', 'M300 204C270 172 230 172 236 202C240 228 276 224 300 212Z'),
    R('accessory', 'bow-r', 'M300 204C330 172 370 172 364 202C360 228 324 224 300 212Z'),
    R('accessory', 'knot', circle(300, 207, 14)),

    // —— waving arm & clasp ——
    R('fur', 'arm-r', 'M390 520C420 490 450 450 460 420C468 400 492 404 490 426C484 470 450 520 412 552Z'),
    R('fur', 'paw-r', circle(476, 414, 22)),
    R('markings', 'pad-paw', ellipse(476, 418, 9, 7)),
    R('accessory', 'clasp', star(300, 464, 15)),
  ].join('');

  const detail = lines([
    // eye sparkle: pupils & highlights
    '<ellipse cx="252" cy="350" rx="11" ry="14" fill="#2a1f3d"/><ellipse cx="348" cy="350" rx="11" ry="14" fill="#2a1f3d"/>',
    '<circle cx="244" cy="336" r="7" fill="#ffffff"/><circle cx="340" cy="336" r="7" fill="#ffffff"/><circle cx="260" cy="360" r="3" fill="#ffffff"/><circle cx="356" cy="360" r="3" fill="#ffffff"/>',
    '<path d="M222 312L214 304M232 304L228 294M378 312L386 304M368 304L372 294" stroke-width="3"/>',
    // mouth & whiskers
    '<path d="M300 392C300 404 288 408 282 402M300 392C300 404 312 408 318 402"/>',
    '<path d="M196 380L150 372M196 392L148 396M404 380L450 372M404 392L452 396"/>',
    // head fluff & ear folds
    '<path d="M280 196C286 186 294 184 300 190C306 184 314 186 320 196M150 230C140 250 136 280 140 300M450 230C460 250 464 280 460 300"/>',
    // bow folds
    '<path d="M256 196C266 200 278 204 288 206M344 196C334 200 322 204 312 206"/>',
    // cape folds
    '<path d="M196 560C186 620 184 690 190 750M404 560C414 620 416 690 410 750"/>',
    // toe beans & wave marks
    '<circle cx="222" cy="760" r="4"/><circle cx="240" cy="756" r="4"/><circle cx="258" cy="760" r="4"/><circle cx="342" cy="760" r="4"/><circle cx="360" cy="756" r="4"/><circle cx="378" cy="760" r="4"/>',
    '<path d="M508 392C516 400 518 412 514 422M520 380C532 394 534 414 526 430"/>',
  ].join(''));

  PG.Registry.register({
    id: 'mochi',
    name: 'Mochi',
    category: 'cute',
    role: 'Group Mascot',
    bio: 'A squishy bunny-cat who cheers loudest at every concert and naps in the drum kit.',
    signature: { fur: '#ffffff', markings: '#ffb3d1', eyes: '#8b5cf6', eyewhite: '#ffffff', blush: '#ff7eb6', accessory: '#ff4f9a' },
    svg: inkGroup(art) + detail,
  });
})();
