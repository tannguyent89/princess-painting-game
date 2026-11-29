/**
 * Grandma Bo — noodle shop owner and retired hunter.
 * Curly grey perm with a flower pin, round cheeks, short wrap jacket with a ribbon bow,
 * apron with a bowl pocket, long full skirt, slippers with pom-poms, jade bracelet.
 * Pose: holding out a steaming noodle bowl with a ladle in it. Expression: warm laugh.
 */
(function () {
  'use strict';
  const { region, circle, ellipse, star, inkGroup, lines } = PG.Art;
  const R = (part, name, d) => region('bo', part, name, d);

  const art = [
    // —— back curls & neck ——
    R('hair', 'back', 'M214 210C196 190 200 160 218 150C212 120 236 96 262 102C272 80 300 74 320 86C344 78 370 96 370 120C394 128 402 158 388 178C400 198 392 222 376 230L224 230C208 228 204 220 214 210Z'),
    R('skin', 'neck', 'M284 266L284 294L316 294L316 266Z'),

    // —— skirt & slippers ——
    R('bottom', 'skirt', 'M218 398C200 520 190 680 186 820L414 820C410 680 400 520 382 398Z'),
    R('bottom', 'hem', 'M186 806L414 806L416 830L184 830Z'),
    R('shoes', 'slipper-l', 'M234 826L292 826C296 844 286 860 266 862L220 862C208 862 210 846 224 842Z'),
    R('shoes', 'slipper-r', 'M308 826L366 826L380 842C392 846 394 862 380 862L334 862C314 860 304 844 308 826Z'),
    R('shoes', 'pom-l', circle(246, 840, 8)),
    R('shoes', 'pom-r', circle(356, 840, 8)),

    // —— jacket, apron, bow ——
    R('top', 'jacket', 'M232 300C256 290 280 288 300 288C320 288 344 290 368 300L382 404L218 404Z'),
    R('top', 'collar', 'M280 290L300 330L320 290L330 296L300 344L270 296Z'),
    R('bottom', 'apron', 'M246 404L354 404C362 480 366 560 370 640L230 640C234 560 238 480 246 404Z'),
    R('accessory', 'apron-band', 'M220 396L380 396L380 412L220 412Z'),
    R('accessory', 'pocket', 'M266 560C266 604 334 604 334 560Z'),
    R('accessory', 'bow-loop', 'M310 350C330 336 352 342 346 360C340 372 322 366 310 356Z'),
    R('accessory', 'bow-tail-1', 'M312 356L332 420L320 424L304 360Z'),
    R('accessory', 'bow-tail-2', 'M306 358L310 430L298 430L300 360Z'),

    // —— sleeves, bracelet, hands ——
    R('sleeves', 'sleeve-l', 'M234 300C214 318 202 350 200 390L208 440L262 446L262 410L240 404C238 370 240 340 246 320Z'),
    R('sleeves', 'cuff-l', 'M208 440L262 446L262 462L206 456Z'),
    R('sleeves', 'sleeve-r', 'M366 300C386 318 398 350 400 390L392 440L338 446L338 410L360 404C362 370 360 340 354 320Z'),
    R('sleeves', 'cuff-r', 'M392 440L338 446L338 462L394 456Z'),
    R('jewelry', 'bracelet', 'M210 456L258 462L256 474L208 468Z'),
    R('skin', 'hand-l', 'M232 470C222 486 230 506 246 508C252 500 252 484 246 472Z'),
    R('skin', 'hand-r', 'M368 470C378 486 370 506 354 508C348 500 348 484 354 472Z'),

    // —— noodle bowl & ladle ——
    R('weapon', 'ladle-handle', 'M330 460L396 382L404 388L340 466Z'),
    R('weapon', 'ladle-end', circle(402, 378, 9)),
    R('accessory', 'bowl', 'M238 466C238 532 362 532 362 466Z'),
    R('accessory', 'noodles', ellipse(300, 466, 62, 14)),
    R('accessory', 'bowl-base', 'M280 524L320 524L316 538L284 538Z'),

    // —— face ——
    R('skin', 'face', 'M232 196C232 140 264 114 300 114C336 114 368 140 368 196C368 244 338 278 300 280C262 278 232 244 232 196Z'),
    R('eyewhite', 'eye-l', 'M258 196C264 188 280 188 286 196C280 204 264 204 258 196Z'),
    R('eyewhite', 'eye-r', 'M314 196C320 188 336 188 342 196C336 204 320 204 314 196Z'),
    R('eyes', 'iris-l', circle(272, 197, 6)),
    R('eyes', 'iris-r', circle(328, 197, 6)),
    R('eyebrows', 'brow-l', 'M254 176C262 170 276 170 286 174L285 178C276 175 264 175 256 180Z'),
    R('eyebrows', 'brow-r', 'M314 174C324 170 338 170 346 176L344 180C336 175 324 175 315 178Z'),
    R('lips', 'mouth', 'M276 230C290 238 310 238 324 230C320 254 280 254 276 230Z'),
    R('blush', 'cheek-l', ellipse(252, 224, 16, 10)),
    R('blush', 'cheek-r', ellipse(348, 224, 16, 10)),

    // —— front curls, flower pin, earrings ——
    R('hair', 'curl-1', circle(250, 134, 22)),
    R('hair', 'curl-2', circle(286, 118, 24)),
    R('hair', 'curl-3', circle(324, 120, 23)),
    R('hair', 'curl-4', circle(356, 142, 21)),
    R('hair', 'curl-5', circle(236, 170, 16)),
    R('hair', 'curl-6', circle(366, 174, 16)),
    R('accessory', 'flower', star(378, 112, 16, 5, 0.62)),
    R('jewelry', 'earring-l', circle(236, 238, 6)),
    R('jewelry', 'earring-r', circle(364, 238, 6)),
  ].join('');

  const detail = lines([
    // curl swirls
    '<path d="M244 134C244 126 256 126 256 134C256 140 248 142 246 138M280 118C280 108 294 108 294 118C294 126 284 128 282 122M318 120C318 110 332 110 332 120C332 128 322 130 320 124M350 142C350 134 362 134 362 142"/>',
    '<circle cx="378" cy="112" r="4"/>',
    // jacket seam, apron strings, skirt pleats
    '<path d="M240 390C270 384 330 384 360 390M224 412L210 452M376 412L390 452M228 660C224 720 220 770 218 806M372 660C376 720 380 770 382 806M300 640L300 806"/>',
    // pocket bowl motif chopsticks
    '<path d="M284 548L312 528M292 552L320 532"/>',
    // noodle squiggles and steam
    '<path d="M260 466C268 460 276 472 284 466C292 460 300 472 308 466C316 460 324 472 332 466"/>',
    '<path d="M270 440C262 426 278 418 270 404M300 436C292 420 308 412 300 396M330 440C322 426 338 418 330 404" stroke="#94a3b8" stroke-width="3"/>',
    // slipper stitches, fingers
    '<path d="M228 852L286 852M314 852L376 852M236 484L246 486M240 494L248 496M364 484L354 486M360 494L352 496"/>',
    // laugh-crinkled eyes
    '<path d="M254 196C262 184 282 184 290 194" stroke-width="4"/><path d="M310 194C318 184 338 184 346 196" stroke-width="4"/><path d="M250 200L244 204M350 200L356 204M252 206L246 212M348 206L354 212"/>',
    '<circle cx="272" cy="198" r="3" fill="#2a1f3d"/><circle cx="328" cy="198" r="3" fill="#2a1f3d"/>',
    // nose, smile lines, teeth, tongue
    '<path d="M300 208C296 214 298 218 304 218"/><path d="M282 234C294 238 306 238 318 234"/><path d="M290 246C296 242 304 242 310 246"/><path d="M268 220C266 230 270 238 276 242M332 220C334 230 330 238 324 242"/>',
  ].join(''));

  PG.Registry.register({
    id: 'bo',
    name: 'Grandma Bo',
    category: 'support',
    role: 'Noodle Shop Owner · Retired Hunter',
    bio: 'Runs the cosiest noodle shop in town — and still swings a mean ladle when a monster wanders in.',
    signature: { hair: '#cbd5e1', skin: '#f5c6a5', eyes: '#3b2416', eyewhite: '#ffffff', eyebrows: '#94a3b8', lips: '#e0307a', blush: '#ff8fa3', top: '#ffd6e7', sleeves: '#c7f9cc', bottom: '#8b5cf6', shoes: '#ff7eb6', jewelry: '#10b981', accessory: '#fff4cc', weapon: '#b5651d' },
    svg: inkGroup(art) + detail,
  });
})();
