/**
 * Kiki — NOVA★BLADE rapper & maknae.
 * High side ponytail with a big scrunchie, choppy bangs, cat-ear beanie,
 * off-shoulder oversized hoodie, bike shorts, striped knee socks, platform sneakers,
 * star throwing charms. Pose: mid-jump, peace sign up high. Expression: open grin.
 */
(function () {
  'use strict';
  const { region, circle, ellipse, star, heart, inkGroup, lines } = PG.Art;
  const R = (part, name, d) => region('kiki', part, name, d);

  const art = [
    // —— back hair & ponytail ——
    R('hair', 'back', 'M212 210C206 150 240 116 300 116C360 116 394 150 388 210C392 250 384 270 372 286L228 286C216 270 208 250 212 210Z'),
    R('hair', 'ponytail-2', 'M384 192C412 204 428 236 426 272C424 300 440 320 452 336C420 330 404 302 404 268C404 238 394 216 378 206Z'),
    R('hair', 'ponytail', 'M380 160C420 146 462 164 470 210C478 256 464 290 476 330C450 320 440 292 438 262C436 224 418 196 384 192Z'),

    // —— skin ——
    R('skin', 'neck', 'M284 268L284 302L316 302L316 268Z'),
    R('skin', 'shoulders', 'M240 304C262 294 284 290 300 290C318 290 340 294 360 304L360 332L240 332Z'),
    R('skin', 'arm-l', 'M246 306C232 310 222 324 214 350L236 362C240 344 246 332 252 326Z'),
    R('skin', 'leg-l', 'M228 594L290 598C288 620 278 640 262 652L222 646C218 628 220 610 228 594Z'),
    R('skin', 'leg-r', 'M310 598L372 594C374 630 366 660 360 690L326 690C320 660 314 630 310 598Z'),

    // —— socks & platform sneakers ——
    R('socks', 'sock-l', 'M222 644L262 650C262 690 260 720 258 744L228 744C226 716 222 680 222 644Z'),
    R('socks', 'sock-r', 'M326 688L360 688C364 730 366 770 368 790L336 794C334 766 330 730 326 688Z'),
    R('shoes', 'shoe-l', 'M226 740L260 740C276 748 290 760 290 774L222 778C218 766 220 750 226 740Z'),
    R('shoes', 'platform-l', 'M220 776L292 772L294 798L220 802Z'),
    R('shoes', 'shoe-r', 'M334 790L368 786C384 796 394 810 392 822L332 826C328 812 328 800 334 790Z'),
    R('shoes', 'platform-r', 'M330 824L394 820L396 846L330 850Z'),

    // —— bike shorts ——
    R('bottom', 'shorts-l', 'M220 528L300 528L292 602L226 596Z'),
    R('bottom', 'shorts-r', 'M300 528L380 528L374 596L308 602Z'),

    // —— oversized hoodie ——
    R('top', 'hoodie', 'M240 326C270 318 300 326 330 312C352 306 372 310 384 324C392 380 394 450 388 520C340 534 260 534 212 520C206 450 210 380 222 340Z'),
    R('top', 'hood', 'M330 312C352 290 384 292 396 312C400 330 392 340 384 338C372 320 352 314 330 318Z'),
    R('top', 'pocket', 'M248 440L352 440L366 500L234 500Z'),
    R('top', 'hem', 'M212 512C260 526 340 526 388 512L390 536C340 550 260 550 210 536Z'),
    R('accessory', 'logo', star(300, 400, 20)),
    R('accessory', 'cord-l', 'M287 328L285 384L291 384L293 328Z'),
    R('accessory', 'cord-r', 'M307 326L309 384L315 384L313 326Z'),

    // —— sleeves, hands, star charms ——
    R('sleeves', 'sleeve-l', 'M212 344L240 358C232 390 214 420 196 446L164 430C180 400 196 372 212 344Z'),
    R('sleeves', 'cuff-l', 'M164 430L196 446L188 462L154 446Z'),
    R('skin', 'hand-l', 'M154 446L188 462C186 478 172 486 160 480C150 474 148 458 154 446Z'),
    R('weapon', 'charm-1', star(140, 506, 21)),
    R('weapon', 'charm-2', star(186, 526, 16, 5, 0.45, 20)),
    R('weapon', 'charm-3', star(112, 552, 13, 5, 0.45, -15)),
    R('sleeves', 'sleeve-r', 'M378 318C404 316 432 300 446 270L462 232L428 220L414 258C404 276 390 288 372 296Z'),
    R('sleeves', 'cuff-r', 'M462 232L428 220L434 202L468 214Z'),
    R('skin', 'hand-r', 'M434 204C430 192 436 184 444 184L438 140C436 130 448 128 449 138L455 182L466 144C469 134 480 137 477 147L466 190C472 200 468 212 462 216Z'),

    // —— jewelry ——
    R('jewelry', 'necklace', 'M272 300C288 312 312 312 328 300L330 306C312 320 288 320 270 306Z'),
    R('jewelry', 'charm', heart(300, 322, 7)),

    // —— face ——
    R('skin', 'face', 'M224 196C224 136 258 112 300 112C342 112 376 136 376 196C376 244 342 284 300 286C258 284 224 244 224 196Z'),
    R('eyewhite', 'eye-l', 'M242 230C246 210 280 208 288 228C286 250 246 254 242 230Z'),
    R('eyewhite', 'eye-r', 'M312 228C320 208 354 210 358 230C354 254 314 250 312 228Z'),
    R('eyes', 'iris-l', ellipse(266, 232, 12, 14)),
    R('eyes', 'iris-r', ellipse(334, 232, 12, 14)),
    R('eyebrows', 'brow-l', 'M244 204C254 196 270 196 282 200L281 205C270 202 256 202 246 209Z'),
    R('eyebrows', 'brow-r', 'M318 200C330 196 346 196 356 204L354 209C344 202 330 202 319 205Z'),
    R('lips', 'mouth', 'M280 258C292 262 310 262 322 258C318 278 284 278 280 258Z'),
    R('blush', 'cheek-l', ellipse(248, 258, 12, 6)),
    R('blush', 'cheek-r', ellipse(352, 258, 12, 6)),

    // —— front hair ——
    R('hair', 'lock-l', 'M214 172C204 210 204 246 212 276C222 282 232 276 230 264C226 238 228 210 234 186Z'),
    R('hair', 'fringe-l', 'M212 164L300 160L296 190L284 176L272 198L258 178L246 200L234 180L222 196Z'),
    R('hair', 'fringe-r', 'M300 160L388 164L378 196L366 178L354 200L342 178L330 198L318 176L306 192Z'),

    // —— cat-ear beanie ——
    R('accessory', 'ear-l', 'M228 98L232 30L276 64Z'),
    R('accessory', 'ear-r', 'M372 98L368 30L324 64Z'),
    R('accessory', 'inner-l', 'M240 86L242 48L264 68Z'),
    R('accessory', 'inner-r', 'M360 86L358 48L336 68Z'),
    R('accessory', 'beanie', 'M216 146C216 82 260 48 300 48C340 48 384 82 384 146C350 134 250 134 216 146Z'),
    R('accessory', 'beanie-cuff', 'M212 146C250 130 350 130 388 146L390 170C350 154 250 154 210 170Z'),
    R('accessory', 'scrunchie', ellipse(388, 178, 16, 22)),
    R('jewelry', 'stud', circle(372, 262, 5)),
  ].join('');

  const detail = lines([
    // beanie knit ribs & ponytail strands
    '<path d="M240 140L240 162M260 136L260 158M280 134L280 156M300 134L300 156M320 134L320 156M340 136L340 158M360 140L360 162"/>',
    '<path d="M440 180C452 210 452 250 456 290M412 220C418 250 416 280 428 306M380 166C386 172 394 174 400 170"/>',
    // hoodie folds, pocket edge, sleeve folds, cord aglets
    '<path d="M252 340C262 350 268 366 266 380M360 330C350 344 346 362 350 380M300 440L300 500M220 470C226 490 230 504 236 512M378 470C372 490 368 504 364 512"/>',
    '<path d="M196 398C204 404 212 404 220 400M418 262C424 270 430 272 438 270"/><circle cx="288" cy="388" r="3.5"/><circle cx="312" cy="388" r="3.5"/>',
    // charm link line
    '<path d="M160 484L148 492M172 488L180 512M156 482L122 540"/>',
    // sock stripes
    '<path d="M223 664L262 668M223 684L262 688M224 704L261 708M225 724L260 728M327 708L361 708M328 728L362 728M330 748L364 748M332 768L366 768"/>',
    // shorts seam, platform lines, laces
    '<path d="M300 530L300 560M222 790L294 786M330 838L396 834M238 752L256 760M344 800L362 806"/>',
    // jump motion lines
    '<path d="M206 820L196 846M244 822L240 852M282 818L288 844M340 866L334 890M378 864L386 888"/>',
    // peace sign fingers, fist
    '<path d="M450 196L462 200M160 456L184 466M158 466L180 474"/>',
    // eyes: lashes, pupils, highlights
    '<path d="M238 228C244 204 284 202 292 226" stroke-width="5"/><path d="M308 226C316 202 356 204 362 228" stroke-width="5"/><path d="M238 228L230 222M362 228L370 222"/>',
    '<ellipse cx="266" cy="234" rx="6" ry="8" fill="#2a1f3d"/><ellipse cx="334" cy="234" rx="6" ry="8" fill="#2a1f3d"/><circle cx="261" cy="226" r="4" fill="#ffffff"/><circle cx="329" cy="226" r="4" fill="#ffffff"/>',
    // nose, teeth line, tongue, fang
    '<path d="M300 246L298 252"/><path d="M284 262C296 265 308 265 318 262"/><path d="M292 272C298 268 306 268 312 272"/><path d="M310 262L313 268L316 262"/>',
    // collarbones
    '<path d="M268 316C278 312 288 314 294 318M332 316C322 312 312 314 306 318"/>',
  ].join(''));

  PG.Registry.register({
    id: 'kiki',
    name: 'Kiki',
    category: 'nova',
    role: 'Rapper · Maknae',
    bio: 'The bubbly youngest member who raps at lightning speed and throws lucky star charms at shadow monsters.',
    signature: { hair: '#ff7eb6', skin: '#fbd9c2', eyes: '#f59e0b', eyewhite: '#ffffff', eyebrows: '#c2185b', lips: '#ff4f9a', blush: '#ffb3d1', top: '#fde68a', sleeves: '#fde68a', bottom: '#1f1b2e', socks: '#ffffff', shoes: '#ff4f9a', jewelry: '#e0a800', accessory: '#cdb4ff', weapon: '#facc15' },
    svg: inkGroup(art) + detail,
  });
})();
