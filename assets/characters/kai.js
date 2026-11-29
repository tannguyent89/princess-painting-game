/**
 * Kai — Midnight Fang leader & vocal.
 * Swept-back hair with one loose strand, long tailcoat with epaulettes, high-collar
 * shirt, choker, slim trousers, chelsea boots, gloves.
 * Pose: right hand (viewer's left) reaching toward the viewer. Expression: mysterious half-smile.
 */
(function () {
  'use strict';
  const { region, ellipse, star, inkGroup, lines } = PG.Art;
  const R = (part, name, d) => region('kai', part, name, d);

  const art = [
    // —— back hair, ears, neck ——
    R('hair', 'back', 'M228 168C214 100 252 54 302 54C356 54 390 98 374 170C372 190 366 204 360 212L240 212C232 200 228 186 228 168Z'),
    R('skin', 'ear-l', 'M240 150C228 146 224 164 230 178C234 186 240 186 242 182Z'),
    R('skin', 'ear-r', 'M360 150C372 146 376 164 370 178C366 186 360 186 358 182Z'),
    R('skin', 'neck', 'M282 232L282 282L318 282L318 232Z'),

    // —— trousers & boots ——
    R('bottom', 'pant-l', 'M264 460L300 464L298 540C296 640 294 740 292 822L262 822C260 740 258 640 258 540Z'),
    R('bottom', 'pant-r', 'M300 464L336 460L342 540C342 640 340 740 338 822L308 822C306 740 304 640 302 540Z'),
    R('shoes', 'boot-l', 'M260 816L294 816C296 836 296 852 292 862L240 864C230 864 230 850 244 846L258 840Z'),
    R('shoes', 'sole-l', 'M236 862L294 860L294 872L234 874Z'),
    R('shoes', 'boot-r', 'M306 816L340 816L342 840L356 846C370 850 370 864 360 864L308 862C304 852 304 836 306 816Z'),
    R('shoes', 'sole-r', 'M306 860L364 862L366 874L306 872Z'),

    // —— shirt & tailcoat ——
    R('top', 'shirt', 'M272 286L328 286L336 470L264 470Z'),
    R('top', 'coat-l', 'M276 286C250 290 226 296 214 308C208 380 212 450 222 520L250 760L290 700L284 520C280 470 272 420 268 380L282 300Z'),
    R('top', 'coat-r', 'M324 286C350 290 374 296 386 308C392 380 388 450 378 520L350 760L310 700L316 520C320 470 328 420 332 380L318 300Z'),
    R('top', 'lapel-l', 'M282 300L268 382L248 340L262 298Z'),
    R('top', 'lapel-r', 'M318 300L332 382L352 340L338 298Z'),
    R('top', 'collar', 'M276 262L324 262L330 292L270 292Z'),
    R('jewelry', 'choker', 'M282 244L318 244L318 255L282 255Z'),
    R('jewelry', 'pendant', star(300, 276, 8, 4, 0.35)),
    R('accessory', 'ep-l', 'M206 300C214 286 244 284 254 296L248 316C234 310 220 312 206 320Z'),
    R('accessory', 'ep-r', 'M394 300C386 286 356 284 346 296L352 316C366 310 380 312 394 320Z'),
    R('accessory', 'brooch', star(300, 330, 10, 6, 0.5)),

    // —— sleeves & gloves ——
    R('sleeves', 'sleeve-r', 'M384 304C400 320 408 360 410 410L414 480L384 484L380 420C378 380 372 350 366 330Z'),
    R('sleeves', 'cuff-r', 'M384 484L414 480L416 494L384 498Z'),
    R('accessory', 'glove-r', 'M384 498L416 494C420 514 414 530 400 532C388 532 382 516 384 498Z'),
    R('sleeves', 'sleeve-l', 'M216 304C196 312 182 330 176 352L170 376L214 388L222 360C230 340 236 326 240 316Z'),
    R('sleeves', 'cuff-l', 'M170 376L214 388L210 402L166 390Z'),
    R('accessory', 'glove-l', 'M166 390L210 402C222 406 228 420 222 434L214 470C212 478 202 478 202 470L204 444L196 474C194 482 184 482 184 474L188 444L178 470C176 478 166 476 168 468L174 438L162 454C158 462 148 458 150 450L160 418C158 404 160 396 166 390Z'),

    // —— face ——
    R('skin', 'face', 'M238 160C238 104 268 82 300 82C332 82 362 104 362 160C362 206 336 244 300 250C264 244 238 206 238 160Z'),
    R('eyewhite', 'eye-l', 'M252 168C260 158 282 158 290 168C284 178 258 180 252 168Z'),
    R('eyewhite', 'eye-r', 'M310 168C318 158 340 158 348 168C342 180 316 178 310 168Z'),
    R('eyes', 'iris-l', ellipse(272, 169, 8, 8)),
    R('eyes', 'iris-r', ellipse(328, 169, 8, 8)),
    R('eyebrows', 'brow-l', 'M248 150C260 142 276 142 290 148L289 153C276 150 262 150 250 156Z'),
    R('eyebrows', 'brow-r', 'M310 148C324 142 340 142 352 150L350 156C338 150 324 150 311 153Z'),
    R('lips', 'mouth', 'M284 216C294 220 306 220 318 210C314 222 300 226 286 222Z'),
    R('blush', 'cheek-l', ellipse(262, 196, 10, 4)),
    R('blush', 'cheek-r', ellipse(338, 196, 10, 4)),

    // —— front hair ——
    R('hair', 'top', 'M236 132C236 84 270 58 306 58C346 58 372 88 368 136C356 110 330 100 306 104C278 108 254 118 236 132Z'),
    R('hair', 'sweep', 'M262 112C280 88 320 80 350 96C334 98 316 104 300 116C288 112 276 110 262 112Z'),
    R('hair', 'strand', 'M286 108C276 128 274 150 282 172C286 160 290 140 300 116Z'),
    R('hair', 'side-l', 'M238 140C234 156 236 178 242 192L248 190C246 172 246 154 250 138Z'),
    R('hair', 'side-r', 'M362 140C366 156 364 178 358 192L352 190C354 172 354 154 350 138Z'),
    R('jewelry', 'earring-l', star(232, 196, 7, 4, 0.35)),
  ].join('');

  const detail = lines([
    // hair strands
    '<path d="M254 96C276 78 310 70 340 78M246 116C262 100 284 92 306 90M318 96C336 98 352 108 362 122"/>',
    '<path d="M232 186L232 190"/>',
    // coat buttons, tail split, pocket square, epaulette fringe
    '<circle cx="262" cy="420" r="4"/><circle cx="262" cy="452" r="4"/><circle cx="338" cy="420" r="4"/><circle cx="338" cy="452" r="4"/>',
    '<path d="M222 520L270 520M330 520L378 520M236 600L248 700M364 600L352 700"/>',
    '<path d="M210 320L208 334M218 316L216 332M226 314L225 330M390 320L392 334M382 316L384 332M374 314L375 330"/>',
    // shirt placket & ruffle
    '<path d="M300 292L300 470M290 350C300 356 310 356 314 350M290 368C300 374 310 374 314 368"/>',
    // trouser crease, boot elastic panels
    '<path d="M278 520L276 812M322 520L324 812M264 828L276 846M336 828L324 846"/>',
    // glove fingers & seams
    '<path d="M176 410C186 414 198 416 208 416M396 510L406 512"/>',
    // sleeve folds
    '<path d="M196 330C204 336 210 344 212 352M392 380C398 390 400 400 400 410"/>',
    // eyes: sharp lash lines, slit pupils, highlights
    '<path d="M248 168C258 154 284 154 294 166" stroke-width="4.5"/><path d="M306 166C316 154 342 154 352 168" stroke-width="4.5"/><path d="M294 166L300 162M248 168L242 164M306 166L300 162M352 168L358 164"/>',
    '<ellipse cx="272" cy="170" rx="3" ry="6" fill="#2a1f3d"/><ellipse cx="328" cy="170" rx="3" ry="6" fill="#2a1f3d"/><circle cx="268" cy="166" r="2.5" fill="#ffffff"/><circle cx="324" cy="166" r="2.5" fill="#ffffff"/>',
    // nose & half-smile
    '<path d="M300 182L296 198L303 199"/><path d="M286 219C296 222 308 220 316 213"/>',
  ].join(''));

  PG.Registry.register({
    id: 'kai',
    name: 'Kai',
    category: 'fang',
    role: 'Leader · Vocal',
    bio: 'Charming frontman of Midnight Fang, whose velvet voice hides more secrets than he lets on.',
    signature: { hair: '#1f1b2e', skin: '#f5c6a5', eyes: '#ef4444', eyewhite: '#ffffff', eyebrows: '#1f1b2e', lips: '#c08497', blush: '#f8a5c2', top: '#4c1d95', sleeves: '#4c1d95', bottom: '#1f1b2e', shoes: '#3b2416', jewelry: '#cbd5e1', accessory: '#e0a800' },
    svg: inkGroup(art) + detail,
  });
})();
