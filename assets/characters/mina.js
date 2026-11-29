/**
 * Mina — the group's manager.
 * Neat low bun with a pencil through it, blazer over a turtleneck, pencil skirt, heels,
 * lanyard badge, wristwatch. Pose: writing notes on a clipboard. Expression: focused.
 */
(function () {
  'use strict';
  const { region, circle, ellipse, inkGroup, lines } = PG.Art;
  const R = (part, name, d) => region('mina', part, name, d);

  const art = [
    // —— bun, pencil, back hair ——
    R('hair', 'bun', circle(372, 222, 30)),
    R('accessory', 'pencil', 'M338 196L412 246L406 254L332 204Z'),
    R('accessory', 'pencil-tip', 'M412 246L426 260L406 254Z'),
    R('hair', 'back', 'M228 170C216 104 252 66 300 66C348 66 384 104 372 170C370 190 364 206 356 214L244 214C236 206 230 190 228 170Z'),
    R('skin', 'neck', 'M284 236L284 280L316 280L316 236Z'),

    // —— legs & heels ——
    R('skin', 'leg-l', 'M262 598L294 602L290 800L268 800Z'),
    R('skin', 'leg-r', 'M306 602L338 598L334 800L310 800Z'),
    R('shoes', 'shoe-l', 'M266 796L292 796C292 820 284 838 270 842L246 844C238 844 240 832 250 828Z'),
    R('shoes', 'heel-l', 'M268 840L277 840L275 872L270 872Z'),
    R('shoes', 'shoe-r', 'M310 796L336 796L350 828C360 832 362 844 354 844L330 842C316 838 308 820 310 796Z'),
    R('shoes', 'heel-r', 'M325 840L334 840L332 872L327 872Z'),

    // —— skirt, turtleneck, blazer ——
    R('bottom', 'skirt', 'M262 474L338 474L346 600C320 610 280 610 254 600Z'),
    R('bottom', 'band', 'M260 464L340 464L340 480L260 480Z'),
    R('top', 'turtleneck', 'M268 288L332 288L340 470L260 470Z'),
    R('top', 'collar', 'M278 252L322 252L326 292L274 292Z'),
    R('top', 'blazer-l', 'M280 288C254 290 230 298 218 312C210 380 212 440 220 480L276 480C274 420 272 360 274 320Z'),
    R('top', 'blazer-r', 'M320 288C346 290 370 298 382 312C390 380 388 440 380 480L324 480C326 420 328 360 326 320Z'),
    R('top', 'lapel-l', 'M282 290L270 360L254 330L264 296Z'),
    R('top', 'lapel-r', 'M318 290L330 360L346 330L336 296Z'),
    R('accessory', 'pocket-square', 'M346 350L362 346L364 358L348 362Z'),
    R('accessory', 'lanyard', 'M284 292L292 292L302 396L310 292L318 292L306 406L296 406Z'),
    R('accessory', 'badge', 'M284 404L318 404L318 446L284 446Z'),

    // —— clipboard arm ——
    R('sleeves', 'sleeve-r', 'M380 310C398 330 404 370 400 400L360 420L352 396L376 384C376 360 372 340 366 326Z'),
    R('sleeves', 'cuff-r', 'M352 396L360 420L346 426L338 402Z'),
    R('accessory', 'board', 'M326 330L414 344L398 466L310 452Z'),
    R('accessory', 'paper', 'M334 348L404 359L392 454L320 444Z'),
    R('accessory', 'clip', 'M352 326L384 331L382 346L350 341Z'),
    R('skin', 'hand-r', 'M338 402L346 426C336 434 322 430 320 420C320 410 328 402 338 402Z'),

    // —— writing arm ——
    R('sleeves', 'sleeve-l', 'M220 312C204 332 198 372 204 410L254 430L262 404L232 392C230 360 232 336 236 322Z'),
    R('sleeves', 'cuff-l', 'M254 430L262 404L276 410L268 436Z'),
    R('accessory', 'watch', circle(250, 414, 8)),
    R('skin', 'hand-l', 'M268 436L276 410C290 408 300 418 298 430C296 440 280 444 268 436Z'),
    R('accessory', 'pen', 'M292 420L346 392L350 399L296 428Z'),

    // —— face ——
    R('skin', 'face', 'M238 166C238 110 266 88 300 88C334 88 362 110 362 166C362 212 336 248 300 252C264 248 238 212 238 166Z'),
    R('eyewhite', 'eye-l', 'M254 176C262 168 282 168 290 176C284 186 260 186 254 176Z'),
    R('eyewhite', 'eye-r', 'M310 176C318 168 338 168 346 176C340 186 316 186 310 176Z'),
    R('eyes', 'iris-l', ellipse(276, 179, 8, 7)),
    R('eyes', 'iris-r', ellipse(334, 179, 8, 7)),
    R('eyebrows', 'brow-l', 'M252 156C262 150 278 152 290 158L288 163C278 158 264 156 253 161Z'),
    R('eyebrows', 'brow-r', 'M310 158C322 152 338 150 348 156L347 161C336 156 322 158 312 163Z'),
    R('lips', 'mouth', 'M288 222C296 219 306 219 314 222C308 229 294 229 288 222Z'),
    R('blush', 'cheek-l', ellipse(262, 202, 11, 4)),
    R('blush', 'cheek-r', ellipse(338, 202, 11, 4)),

    // —— front hair & earrings ——
    R('hair', 'top-l', 'M240 130C244 92 272 72 304 70C296 90 290 110 290 130C272 126 256 126 240 130Z'),
    R('hair', 'top-r', 'M304 70C338 72 360 96 362 132C340 124 318 124 290 130C290 110 296 90 304 70Z'),
    R('hair', 'strand-l', 'M240 130C230 160 232 196 242 220L250 216C244 190 244 160 252 134Z'),
    R('hair', 'strand-r', 'M360 132C368 162 366 196 358 220L350 216C356 190 356 162 350 136Z'),
    R('jewelry', 'pearl-l', circle(240, 208, 5)),
    R('jewelry', 'pearl-r', circle(360, 208, 5)),
  ].join('');

  const detail = lines([
    // hair comb lines and bun wrap
    '<path d="M256 110C268 96 284 88 298 86M316 88C334 92 348 104 354 118M352 206C366 210 384 222 392 238M350 230C364 226 380 232 394 244"/>',
    // pencil wood line
    '<path d="M400 238L406 254"/>',
    // turtleneck ribs, blazer buttons, skirt slit
    '<path d="M286 254L286 290M300 254L300 292M314 254L314 290"/><circle cx="262" cy="452" r="3.5"/><circle cx="338" cy="452" r="3.5"/><path d="M300 560L300 606M262 520C270 524 280 526 290 526"/>',
    // badge photo and lines
    '<rect x="290" y="412" width="10" height="12" rx="2"/><path d="M304 414L314 414M304 420L314 420M290 432L314 432M290 438L310 438"/>',
    // clipboard writing lines
    '<path d="M342 372L398 381M340 386L396 395M338 400L380 407M336 414L392 423M334 428L370 434"/>',
    // watch strap & hands
    '<path d="M244 406L240 402M256 422L260 426M250 410L250 414L253 416"/>',
    // shoe details & knees
    '<path d="M250 830L268 826M332 826L350 830M272 700C276 702 282 702 286 700M314 700C318 702 324 702 328 700"/>',
    // eyes (looking down), nose, mouth
    '<path d="M250 176C260 164 284 164 294 174" stroke-width="4.5"/><path d="M306 174C316 164 340 164 350 176" stroke-width="4.5"/>',
    '<circle cx="277" cy="181" r="4" fill="#2a1f3d"/><circle cx="335" cy="181" r="4" fill="#2a1f3d"/><circle cx="274" cy="178" r="2" fill="#ffffff"/><circle cx="332" cy="178" r="2" fill="#ffffff"/>',
    '<path d="M300 192L297 206L303 207"/><path d="M292 224C298 225 304 225 310 224"/>',
  ].join(''));

  PG.Registry.register({
    id: 'mina',
    name: 'Mina',
    category: 'support',
    role: 'Group Manager',
    bio: 'NOVA★BLADE\'s ever-prepared manager — her clipboard holds the tour schedule and the monster-hunting map.',
    signature: { hair: '#3b2416', skin: '#fbd9c2', eyes: '#6b3e26', eyewhite: '#ffffff', eyebrows: '#3b2416', lips: '#b91c1c', blush: '#ffcba4', top: '#334155', sleeves: '#334155', bottom: '#1f1b2e', shoes: '#b91c1c', jewelry: '#f4f4f8', accessory: '#fde68a' },
    svg: inkGroup(art) + detail,
  });
})();
