/**
 * Luna — NOVA★BLADE leader & main vocal.
 * Twin space buns with star pins, cropped bomber jacket over a corset top,
 * pleated mini skirt, thigh-high boots, crescent-blade mic staff raised.
 * Pose: staff up in her right hand (viewer's left), left hand on hip. Expression: wink.
 */
(function () {
  'use strict';
  const { region, circle, ellipse, star, inkGroup, lines } = PG.Art;
  const R = (part, name, d) => region('luna', part, name, d);

  const art = [
    // —— back hair ——
    R('hair', 'bun-l', circle(222, 80, 40)),
    R('hair', 'bun-r', circle(378, 80, 40)),
    R('accessory', 'pin-l', star(244, 50, 15, 5, 0.45, -15)),
    R('accessory', 'pin-r', star(356, 50, 15, 5, 0.45, 15)),
    R('hair', 'back', 'M206 205C190 110 240 62 300 62C360 62 410 110 394 205C398 240 392 270 380 292L220 292C208 270 202 240 206 205Z'),

    // —— staff (behind the arm) ——
    R('weapon', 'pole', 'M168 116L181 118L149 604L135 602Z'),
    R('weapon', 'crescent', 'M128 58C128 132 230 136 232 62C216 110 146 108 128 58Z'),
    R('weapon', 'mic', circle(178, 66, 22)),

    // —— skin ——
    R('skin', 'neck', 'M280 258L280 306L320 306L320 258Z'),
    R('skin', 'chest', 'M268 296L332 296L352 338C330 322 312 328 300 344C288 328 270 322 248 338Z'),
    R('skin', 'thigh-l', 'M260 596L296 600L294 662L258 662Z'),
    R('skin', 'thigh-r', 'M304 600L340 596L346 662L308 662Z'),

    // —— boots ——
    R('shoes', 'boot-l', 'M256 652L296 652C298 720 294 782 292 842L262 846C258 782 252 720 256 652Z'),
    R('shoes', 'boot-r', 'M304 652L344 652C348 720 344 782 340 842L308 842C306 782 302 720 304 652Z'),
    R('shoes', 'foot-l', 'M262 836L293 834C298 856 288 874 262 874L222 874C212 874 214 856 234 850Z'),
    R('shoes', 'foot-r', 'M308 834L340 836L368 850C386 856 388 874 378 874L338 874C312 874 302 856 308 834Z'),

    // —— corset & skirt ——
    R('top', 'corset', 'M252 336C270 322 290 330 300 344C310 330 330 322 348 336L344 456C322 464 278 464 256 456Z'),
    R('bottom', 'skirt', 'M254 474C285 482 315 482 346 474L394 598C340 614 260 614 206 598Z'),
    R('bottom', 'waistband', 'M256 452C285 460 315 460 344 452L346 476C315 484 285 484 254 476Z'),

    // —— bomber jacket ——
    R('top', 'jacket-l', 'M284 298C262 300 240 306 228 316C222 352 226 396 232 430L264 430C258 396 254 362 256 336C262 320 272 308 284 298Z'),
    R('top', 'jacket-r', 'M316 298C338 300 360 306 372 316C378 352 374 396 368 430L336 430C342 396 346 362 344 336C338 320 328 308 316 298Z'),
    R('top', 'collar', 'M274 296C290 286 310 286 326 296L334 308C314 298 286 298 266 308Z'),
    R('accessory', 'badge', star(356, 366, 13, 5)),

    // —— sleeves, cuffs, hands ——
    R('sleeves', 'sleeve-l', 'M238 312C210 318 190 338 172 368C162 386 148 380 148 360L146 292L178 288L182 338C184 350 192 352 200 344C212 334 228 342 240 362Z'),
    R('sleeves', 'cuff-l', 'M144 292L180 288L180 268L142 272Z'),
    R('skin', 'hand-l', 'M142 272C136 256 142 236 160 232C178 228 188 246 182 270Z'),
    R('sleeves', 'sleeve-r', 'M362 312C392 318 414 350 426 392C430 412 414 424 400 418L372 444L358 424L394 392C386 370 374 360 360 362Z'),
    R('sleeves', 'cuff-r', 'M358 424L372 444L362 456L346 436Z'),
    R('skin', 'hand-r', 'M346 436L362 456C356 472 338 474 330 464C324 454 334 440 346 436Z'),

    // —— jewelry ——
    R('jewelry', 'choker', 'M278 286C292 292 308 292 322 286L322 296C308 302 292 302 278 296Z'),
    R('jewelry', 'pendant', star(300, 310, 9, 4, 0.4)),

    // —— face ——
    R('skin', 'face', 'M220 185C220 120 255 98 300 98C345 98 380 120 380 185C380 235 345 280 300 282C255 280 220 235 220 185Z'),
    R('eyewhite', 'eye-l', 'M238 198C246 176 282 176 290 194C290 222 246 228 238 198Z'),
    R('eyes', 'iris-l', ellipse(266, 203, 13, 16)),
    R('eyebrows', 'brow-l', 'M236 168C248 157 270 155 287 161L286 167C270 162 250 164 238 174Z'),
    R('eyebrows', 'brow-r', 'M313 158C330 151 350 153 363 163L360 169C348 160 332 158 315 164Z'),
    R('lips', 'mouth', 'M282 246C292 253 310 252 322 241C318 259 296 264 282 246Z'),
    R('blush', 'cheek-l', ellipse(246, 232, 14, 7)),
    R('blush', 'cheek-r', ellipse(356, 230, 14, 7)),

    // —— front hair ——
    R('hair', 'lock-l', 'M214 168C192 230 186 300 198 372C202 394 226 394 222 368C218 320 224 250 238 192Z'),
    R('hair', 'lock-r', 'M386 168C408 230 414 300 402 372C396 394 372 392 376 366C382 320 376 250 362 192Z'),
    R('hair', 'fringe-l', 'M218 176C212 122 250 98 294 100C280 122 270 140 264 154C250 146 232 154 218 176Z'),
    R('hair', 'fringe-m', 'M292 100C306 104 318 122 326 148C314 140 300 140 288 150C284 134 286 118 292 100Z'),
    R('hair', 'fringe-r', 'M300 98C352 96 388 130 382 178C370 158 352 150 338 156C332 132 320 114 300 98Z'),
    R('jewelry', 'earring-l', star(240, 262, 9, 5)),
    R('jewelry', 'earring-r', star(360, 262, 9, 5)),
  ].join('');

  const detail = lines([
    // hair strands
    '<path d="M206 70C214 64 230 62 240 70M362 70C372 62 388 64 396 72M214 96C222 104 232 106 242 102M358 102C368 106 380 104 388 96"/>',
    '<path d="M208 250C204 300 206 340 210 366M392 250C396 300 394 340 390 366M248 120C260 112 276 108 290 108M318 110C336 112 352 124 362 140"/>',
    // crescent & mic
    '<path d="M164 54L192 54M162 64L194 64M164 74L192 74M168 84L188 84"/><path d="M158 132L166 128M152 230L158 226"/>',
    // jacket ribbing, zip edge, sleeve folds
    '<path d="M232 420L264 420M336 420L368 420M240 430L240 420M252 430L252 420M348 430L348 420M360 430L360 420"/>',
    '<path d="M196 356C186 350 180 340 180 330M410 380C404 370 396 364 388 362M150 286L178 282"/>',
    // corset lacing
    '<path d="M292 360L308 372M308 360L292 372M292 384L308 396M308 384L292 396M292 408L308 420M308 408L292 420M292 432L308 444M308 432L292 444"/>',
    // skirt pleats
    '<path d="M270 482L246 604M290 484L282 610M310 484L318 610M330 482L354 604"/>',
    // boot cuffs & laces & soles
    '<path d="M258 676L296 676M304 676L344 676M268 740L284 748M268 760L284 768M268 780L284 788M314 740L330 748M314 760L330 768M314 780L330 788"/><path d="M226 866L292 866M310 866L376 866"/>',
    // fingers
    '<path d="M150 244L178 242M148 254L180 252M146 264L182 262M334 456L352 446M338 464L356 454"/>',
    // eyes: lash line, pupil, highlights, wink
    '<path d="M234 196C244 172 284 172 294 192" stroke-width="5"/><path d="M294 192L302 186M234 196L228 190"/>',
    '<ellipse cx="266" cy="205" rx="6" ry="8" fill="#2a1f3d"/><circle cx="261" cy="197" r="4" fill="#ffffff"/><circle cx="272" cy="211" r="2" fill="#ffffff"/>',
    '<path d="M312 204C322 190 344 190 354 204" stroke-width="5"/><path d="M354 204L362 200M352 210L360 212"/>',
    // nose & mouth
    '<path d="M300 222L297 232L303 233"/><path d="M290 251C300 256 310 254 316 248"/>',
    // collarbone
    '<path d="M276 320C284 318 292 320 296 324M324 320C316 318 308 320 304 324"/>',
  ].join(''));

  PG.Registry.register({
    id: 'luna',
    name: 'Luna',
    category: 'nova',
    role: 'Leader · Main Vocal',
    bio: 'Fearless leader of NOVA★BLADE whose crescent mic-staff turns high notes into shields of light.',
    signature: { hair: '#8b5cf6', skin: '#ffe9dc', eyes: '#ff4f9a', eyewhite: '#ffffff', eyebrows: '#4c1d95', lips: '#ff7eb6', blush: '#ffb3d1', top: '#1f1b2e', sleeves: '#ff7eb6', bottom: '#e6d5ff', shoes: '#1f1b2e', jewelry: '#facc15', accessory: '#fde68a', weapon: { type: 'gradient', from: '#e6d5ff', to: '#8b5cf6', angle: 90 } },
    svg: inkGroup(art) + detail,
  });
})();
