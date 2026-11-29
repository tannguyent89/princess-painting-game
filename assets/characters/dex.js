/**
 * Dex — Midnight Fang rapper.
 * Spiky textured hair with a headband, varsity jacket over a tank top with a dog tag,
 * ripped jeans, high-top sneakers, ear cuffs, chain wallet, band-aid on his cheek.
 * Pose: arms crossed, wide stance. Expression: smug grin, one eyebrow raised.
 */
(function () {
  'use strict';
  const { region, ellipse, inkGroup, lines } = PG.Art;
  const R = (part, name, d) => region('dex', part, name, d);

  const art = [
    // —— back hair, ears, neck ——
    R('hair', 'back', 'M226 176C216 120 240 78 300 76C360 78 384 120 374 176L368 196L232 196Z'),
    R('skin', 'ear-l', 'M238 160C224 154 220 176 228 190C232 198 238 196 240 192Z'),
    R('skin', 'ear-r', 'M362 160C376 154 380 176 372 190C368 198 362 196 360 192Z'),
    R('skin', 'neck', 'M282 236L282 292L318 292L318 236Z'),

    // —— jeans & high-tops ——
    R('bottom', 'jeans-l', 'M240 496L300 496L294 580C286 670 276 760 268 830L222 830C224 760 230 670 236 580Z'),
    R('bottom', 'jeans-r', 'M300 496L360 496L364 580C370 670 376 760 378 830L332 830C324 760 314 670 306 580Z'),
    R('skin', 'rip-l', ellipse(254, 680, 14, 7)),
    R('skin', 'rip-r', ellipse(344, 690, 14, 7)),
    R('accessory', 'belt', 'M240 488L360 488L360 506L240 506Z'),
    R('accessory', 'wallet-chain', 'M340 506C350 560 380 572 386 540L380 536C374 560 354 554 346 506Z'),
    R('shoes', 'shoe-l', 'M222 822L270 822C272 840 272 852 268 860L210 862C196 862 196 846 210 842L220 836Z'),
    R('shoes', 'sole-l', 'M200 860L272 858L272 874L198 876Z'),
    R('shoes', 'shoe-r', 'M332 822L380 822L382 838L394 844C406 848 406 862 392 862L332 860C328 852 328 842 332 822Z'),
    R('shoes', 'sole-r', 'M330 858L404 860L404 876L330 874Z'),

    // —— tank top & varsity jacket ——
    R('top', 'tank', 'M262 290C280 300 320 300 338 290L346 476L254 476Z'),
    R('jewelry', 'chain', 'M272 300C288 330 312 330 328 300L332 304C314 340 286 340 268 304Z'),
    R('jewelry', 'tag', 'M292 336L308 336L308 358L292 358Z'),
    R('top', 'jacket-l', 'M276 288C252 290 228 298 214 312C206 380 208 440 214 486L268 486C266 420 264 360 266 300Z'),
    R('top', 'jacket-r', 'M324 288C348 290 372 298 386 312C394 380 392 440 386 486L332 486C334 420 336 360 334 300Z'),
    R('top', 'collar', 'M268 284C284 276 316 276 332 284L340 300C316 292 284 292 260 300Z'),
    R('top', 'hem-l', 'M214 486L268 486L268 504L214 504Z'),
    R('top', 'hem-r', 'M332 486L386 486L386 504L332 504Z'),
    R('accessory', 'patch', 'M228 452L256 452L256 474L242 482L228 474Z'),

    // —— crossed arms ——
    R('sleeves', 'upper-l', 'M214 312C200 330 194 370 196 410C198 430 222 436 236 424L240 330Z'),
    R('sleeves', 'upper-r', 'M386 312C400 330 406 370 404 410C402 430 378 436 364 424L360 330Z'),
    R('sleeves', 'forearm-l', 'M210 400L370 378L378 408L222 432Z'),
    R('sleeves', 'cuff-l', 'M356 380L370 378L378 408L362 410Z'),
    R('skin', 'hand-l', 'M368 376C384 368 398 376 398 390C398 402 388 410 376 410Z'),
    R('sleeves', 'forearm-r', 'M390 404L230 388L222 418L380 436Z'),
    R('sleeves', 'cuff-r', 'M244 390L230 388L222 418L238 420Z'),
    R('skin', 'hand-r', 'M232 386C216 382 206 392 208 404C210 414 222 420 232 418Z'),

    // —— face ——
    R('skin', 'face', 'M236 170C236 112 266 90 300 90C334 90 364 112 364 170C364 214 338 252 300 256C262 252 236 214 236 170Z'),
    R('eyewhite', 'eye-l', 'M252 186C260 174 282 174 290 186C284 196 258 198 252 186Z'),
    R('eyewhite', 'eye-r', 'M310 186C318 174 340 174 348 186C342 198 316 196 310 186Z'),
    R('eyes', 'iris-l', ellipse(272, 187, 8, 8)),
    R('eyes', 'iris-r', ellipse(330, 187, 8, 8)),
    R('eyebrows', 'brow-l', 'M248 160C260 150 278 150 290 158L288 164C278 158 262 158 250 166Z'),
    R('eyebrows', 'brow-r', 'M310 166C324 162 340 162 352 166L351 172C338 168 324 168 311 171Z'),
    R('lips', 'mouth', 'M280 226C296 234 316 232 326 218C324 238 300 246 280 226Z'),
    R('blush', 'cheek-l', ellipse(262, 210, 10, 4)),
    R('blush', 'cheek-r', ellipse(344, 224, 9, 4)),
    R('accessory', 'bandaid', 'M330 206L352 199L355 208L333 215Z'),

    // —— spiky front hair & headband ——
    R('hair', 'fringe', 'M240 160L256 176L266 162L280 178L292 162L304 178L312 162L326 176L336 162L350 174L360 160Z'),
    R('accessory', 'headband', 'M226 146C260 132 340 132 374 146L376 166C340 152 260 152 224 166Z'),
    R('hair', 'spike-l', 'M228 150L206 92L248 104L262 140C250 142 238 146 228 150Z'),
    R('hair', 'spike-ml', 'M248 104L250 52L284 88L292 136C280 136 270 138 262 140Z'),
    R('hair', 'spike-m', 'M284 88L300 36L318 86L310 136L292 136Z'),
    R('hair', 'spike-mr', 'M318 86L350 50L354 102L340 140C330 138 320 136 310 136Z'),
    R('hair', 'spike-r', 'M354 102L392 90L372 150C362 146 350 142 340 140Z'),

    // —— ear cuffs ——
    R('jewelry', 'cuff-l', 'M222 168L232 165L234 176L224 179Z'),
    R('jewelry', 'cuff-l2', 'M225 183L235 180L237 189L227 192Z'),
    R('jewelry', 'cuff-r', 'M368 165L378 168L376 179L366 176Z'),
  ].join('');

  const detail = lines([
    // hair texture
    '<path d="M226 104L240 122M262 76L274 108M300 54L302 96M336 70L326 106M378 100L360 124"/>',
    // headband stripe
    '<path d="M228 156C262 143 338 143 372 156" stroke-dasharray="6 6"/>',
    // jacket: snaps, rib stripes on hems/collar, sleeve stripes
    '<circle cx="262" cy="330" r="3"/><circle cx="262" cy="370" r="3"/><circle cx="338" cy="330" r="3"/><circle cx="338" cy="370" r="3"/>',
    '<path d="M214 494L268 494M332 494L386 494M266 292C288 286 312 286 334 292"/>',
    '<path d="M200 356L238 352M200 366L238 362M362 352L400 356M362 362L400 366"/>',
    // forearm folds
    '<path d="M280 386L286 404M320 398L314 418"/>',
    // belt buckle, jeans seams and rips threads, pocket stitching
    '<rect x="290" y="490" width="20" height="14" rx="2"/><path d="M300 506L300 560M244 676L264 674M244 684L266 686M334 686L354 684M334 694L356 696M252 520C262 532 276 534 288 530M348 520C338 532 324 534 312 530"/>',
    // shoe laces and toe caps
    '<path d="M226 832L262 832M226 842L264 842M336 832L374 832M336 842L376 842M204 852C214 846 224 846 230 852M384 852C392 848 400 850 402 856"/>',
    // band-aid cross
    '<path d="M338 207L346 205M339 211L347 209"/>',
    // eyes
    '<path d="M248 186C258 170 284 170 294 184" stroke-width="4.5"/><path d="M306 184C316 170 342 170 352 186" stroke-width="4.5"/>',
    '<circle cx="272" cy="188" r="4" fill="#2a1f3d"/><circle cx="330" cy="188" r="4" fill="#2a1f3d"/><circle cx="269" cy="184" r="2.2" fill="#ffffff"/><circle cx="327" cy="184" r="2.2" fill="#ffffff"/>',
    // nose, grin teeth
    '<path d="M300 198L296 212L303 213"/><path d="M286 230C298 234 312 232 322 224"/><path d="M296 232L297 238M308 231L309 237"/>',
  ].join(''));

  PG.Registry.register({
    id: 'dex',
    name: 'Dex',
    category: 'fang',
    role: 'Rapper',
    bio: 'Midnight Fang\'s cocky rapper whose rhymes hit hard and whose grin never quite fades.',
    signature: { hair: '#f97316', skin: '#d39b72', eyes: '#84cc16', eyewhite: '#ffffff', eyebrows: '#7f1d1d', lips: '#a3472a', blush: '#fdba74', top: '#b91c1c', sleeves: '#fff4cc', bottom: '#4ea8de', shoes: '#ffffff', jewelry: '#cbd5e1', accessory: '#1f1b2e' },
    svg: inkGroup(art) + detail,
  });
})();
