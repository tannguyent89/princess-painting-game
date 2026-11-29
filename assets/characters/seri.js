/**
 * Seri — NOVA★BLADE main dancer.
 * Asymmetric wavy bob (long side with hair cuffs, short side tucked behind the ear),
 * halter crop top with layered chains, detached sleeves, wide-leg cargo pants with
 * strap belts, chunky sneakers. Twin fan blades: one open overhead, one folded low.
 * Pose: dance stance, weight on her left leg. Expression: calm smirk.
 */
(function () {
  'use strict';
  const { region, circle, ellipse, heart, inkGroup, lines } = PG.Art;
  const R = (part, name, d) => region('seri', part, name, d);

  const art = [
    // —— fans (behind everything) ——
    R('weapon', 'fan-l', 'M112 300L23 268A95 95 0 0 1 194 253Z'),
    R('weapon', 'fan-l-edge', 'M23 268A95 95 0 0 1 194 253L173 265A70 70 0 0 0 46 276Z'),
    R('weapon', 'fan-r', 'M410 486L472 598L452 610L398 496Z'),
    R('weapon', 'fan-r-tip', 'M472 598L482 630L452 610Z'),

    // —— back hair ——
    R('hair', 'back', 'M214 190C200 110 248 72 304 72C362 72 400 112 388 186C390 220 384 240 376 250L224 262C214 240 210 215 214 190Z'),

    // —— skin ——
    R('skin', 'neck', 'M284 250L284 300L316 300L316 250Z'),
    R('skin', 'shoulders', 'M238 312C258 296 282 292 300 292C318 292 342 296 362 312L362 344L238 344Z'),
    R('skin', 'midriff', 'M258 420L342 420L346 476L254 476Z'),
    R('skin', 'arm-l', 'M248 308C230 302 214 300 200 300L200 328C214 330 230 334 244 344Z'),
    R('skin', 'arm-r', 'M352 308C370 312 384 330 396 360L372 370C364 352 356 344 348 342Z'),

    // —— cargo pants ——
    R('bottom', 'pant-l', 'M252 490L302 490L296 620C290 700 284 760 282 830L196 830C200 760 214 690 236 620Z'),
    R('bottom', 'pant-r', 'M298 490L348 490C360 600 372 720 384 830L304 830C304 740 302 640 300 600Z'),
    R('bottom', 'waistband', 'M254 470L346 470L348 494L252 494Z'),
    R('bottom', 'pocket-l', 'M216 640L252 646L248 702L208 696Z'),
    R('bottom', 'pocket-r', 'M340 640L372 636L380 694L346 698Z'),
    R('accessory', 'strap-l', 'M232 586L298 594L297 608L228 600Z'),
    R('accessory', 'belt-strap', 'M330 494L344 494L352 566L338 568Z'),

    // —— chunky sneakers ——
    R('shoes', 'shoe-l', 'M196 826L282 826C292 846 288 866 278 872L176 872C162 872 162 852 178 846Z'),
    R('shoes', 'sole-l', 'M172 870L282 870L280 888L168 888Z'),
    R('shoes', 'shoe-r', 'M304 826L384 826C396 840 412 852 412 866C412 872 404 874 396 874L304 874C298 860 298 840 304 826Z'),
    R('shoes', 'sole-r', 'M302 872L414 872L412 890L302 890Z'),

    // —— halter top & chains ——
    R('top', 'halter', 'M288 276L312 276L350 334C354 370 348 402 342 426L258 426C252 402 246 370 250 334Z'),
    R('top', 'collar', 'M282 264C294 269 306 269 318 264L320 278C306 284 294 284 280 278Z'),
    R('jewelry', 'chain-1', 'M268 300C285 330 315 330 332 300L336 305C318 340 282 340 264 305Z'),
    R('jewelry', 'chain-2', 'M258 308C280 362 320 362 342 308L346 313C322 372 278 372 254 313Z'),
    R('jewelry', 'pendant', heart(300, 372, 9)),

    // —— detached sleeves & hands ——
    R('sleeves', 'sleeve-l', 'M200 298L144 294L142 326L200 330Z'),
    R('sleeves', 'cuff-l', 'M144 294L124 282L122 338L142 326Z'),
    R('skin', 'hand-l', 'M124 292C112 288 102 298 104 310C106 322 116 328 124 322Z'),
    R('sleeves', 'sleeve-r', 'M370 362L396 354L412 440L388 448Z'),
    R('sleeves', 'cuff-r', 'M388 446L412 438L428 466L384 474Z'),
    R('skin', 'hand-r', 'M390 472C386 488 398 500 412 496C424 492 426 478 422 466Z'),

    // —— face ——
    R('skin', 'face', 'M226 178C226 118 260 96 302 96C344 96 376 118 376 178C376 228 342 270 300 272C258 270 226 228 226 178Z'),
    R('eyewhite', 'eye-l', 'M244 196C252 182 280 182 290 194C286 210 252 212 244 196Z'),
    R('eyewhite', 'eye-r', 'M312 194C322 182 350 182 358 196C350 212 318 210 312 194Z'),
    R('eyes', 'iris-l', ellipse(272, 198, 10, 10)),
    R('eyes', 'iris-r', ellipse(340, 198, 10, 10)),
    R('eyebrows', 'brow-l', 'M244 172C256 166 274 166 288 170L287 176C274 172 258 172 245 178Z'),
    R('eyebrows', 'brow-r', 'M312 170C326 166 344 166 356 172L355 178C342 172 328 172 313 176Z'),
    R('lips', 'mouth', 'M286 238C296 242 310 240 320 231C318 244 305 251 292 246Z'),
    R('blush', 'cheek-l', ellipse(254, 222, 12, 5)),
    R('blush', 'cheek-r', ellipse(350, 222, 12, 5)),

    // —— front hair ——
    R('hair', 'tuck', 'M372 138C392 160 396 190 388 214C382 226 370 224 368 212C372 192 368 170 358 150Z'),
    R('skin', 'ear', 'M368 188C382 182 390 198 386 212C382 224 370 224 366 214Z'),
    R('hair', 'undercut', 'M366 226C378 230 386 240 382 254L366 254C362 244 362 234 366 226Z'),
    R('hair', 'side-l', 'M230 148C206 190 198 232 208 262C200 282 212 302 230 298C244 306 258 292 254 276C264 262 258 240 252 226C248 200 248 174 258 150Z'),
    R('hair', 'fringe', 'M250 160C250 112 290 92 330 96C364 100 384 124 386 160C372 140 352 130 332 132C310 134 290 150 276 172C268 168 258 164 250 160Z'),
    R('hair', 'fringe-tip', 'M256 150C240 160 232 182 236 206C246 192 258 182 276 172C270 160 264 154 256 150Z'),
    R('accessory', 'hair-cuff-1', 'M207 244L254 238L256 251L209 257Z'),
    R('accessory', 'hair-cuff-2', 'M206 266L254 262L253 275L209 280Z'),
    `<path class="r" id="seri-jewelry-hoop" data-part="jewelry" fill-rule="evenodd" d="${circle(380, 238, 12)}${circle(380, 238, 7.5)}"/>`,
  ].join('');

  const detail = lines([
    // fan ribs
    '<path d="M112 300L29.7 252.5M112 300L50.9 227.2M112 300L79.5 210.7M112 300L112 205M112 300L144.5 210.7M112 300L173.1 227.2"/>',
    '<path d="M404 494L464 604M410 490L470 598"/>',
    // hair waves & strands
    '<path d="M222 206C218 230 220 254 226 270M240 210C236 236 238 262 242 284M286 110C306 104 334 106 352 116M262 140C276 124 296 114 318 112"/>',
    '<path d="M370 234L380 232M370 244L380 242"/>',
    // halter seams, top hem
    '<path d="M300 280L300 330M262 412C288 418 312 418 338 412"/>',
    // pants folds & cargo flaps & strap buckle
    '<path d="M216 650L252 656M340 650L373 646M262 720C258 760 256 790 258 826M332 720C336 760 340 790 346 826M300 494L300 600"/>',
    '<rect x="258" y="588" width="14" height="16" rx="2"/><path d="M340 556L352 554"/>',
    // shoe laces & toe lines
    '<path d="M214 838L240 846M220 830L246 840M330 838L356 846M336 830L362 840M180 860L276 860M306 862L404 862"/>',
    // sleeve mesh detail
    '<path d="M160 296L158 326M176 297L174 328M188 298L187 329M376 380L400 374M380 400L404 394M384 420L408 414"/>',
    // fingers
    '<path d="M106 304L120 302M108 314L122 312M398 486L420 478M404 494L422 488"/>',
    // eyes: heavy lids, pupils, highlights
    '<path d="M240 194C250 178 284 178 294 192" stroke-width="5"/><path d="M308 192C318 178 352 178 362 194" stroke-width="5"/>',
    '<circle cx="273" cy="199" r="5" fill="#2a1f3d"/><circle cx="341" cy="199" r="5" fill="#2a1f3d"/><circle cx="268" cy="194" r="3" fill="#ffffff"/><circle cx="336" cy="194" r="3" fill="#ffffff"/>',
    // nose, smirk, beauty mark
    '<path d="M302 214L298 226L304 227"/><path d="M290 242C300 245 310 242 318 236"/><circle cx="330" cy="240" r="1.8" fill="#2a1f3d"/>',
    // collarbones
    '<path d="M262 318C272 314 284 316 290 320M338 318C328 314 316 316 310 320"/>',
  ].join(''));

  PG.Registry.register({
    id: 'seri',
    name: 'Seri',
    category: 'nova',
    role: 'Main Dancer',
    bio: 'Cool-headed dancer who slices through shadows with twin fan blades in perfect rhythm.',
    signature: { hair: '#1e3a8a', skin: '#f5c6a5', eyes: '#14b8a6', eyewhite: '#ffffff', eyebrows: '#172554', lips: '#c2185b', blush: '#ffcba4', top: '#14b8a6', sleeves: '#1f1b2e', bottom: '#94a3b8', shoes: '#ffffff', jewelry: '#cbd5e1', accessory: '#1f1b2e', weapon: { type: 'gradient', from: '#7ee8fa', to: '#2563eb', angle: 135 } },
    svg: inkGroup(art) + detail,
  });
})();
