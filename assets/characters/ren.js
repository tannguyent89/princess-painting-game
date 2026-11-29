/**
 * Ren — Midnight Fang sub vocal.
 * Soft curtain bangs with a cowlick, round glasses, knit cardigan with a heart patch,
 * collared shirt with a ribbon bow, straight trousers, loafers, paper lantern.
 * Pose: shy wave with his right hand (viewer's left), lantern in the other. Expression: gentle smile.
 */
(function () {
  'use strict';
  const { region, circle, ellipse, star, heart, inkGroup, lines } = PG.Art;
  const R = (part, name, d) => region('ren', part, name, d);
  const ring = (name, cx, cy) => `<path class="r" id="ren-accessory-${name}" data-part="accessory" fill-rule="evenodd" d="${circle(cx, cy, 21)}${circle(cx, cy, 16)}"/>`;

  const art = [
    // —— back hair & neck ——
    R('hair', 'back', 'M224 180C210 110 246 64 300 64C354 64 390 110 376 180C380 210 374 236 364 250L236 250C226 236 220 210 224 180Z'),
    R('skin', 'neck', 'M284 240L284 290L316 290L316 240Z'),

    // —— trousers & loafers ——
    R('bottom', 'pant-l', 'M262 500L300 500L298 560L294 826L258 826L256 560Z'),
    R('bottom', 'pant-r', 'M300 500L338 500L344 560L342 826L306 826L302 560Z'),
    R('shoes', 'shoe-l', 'M256 820L296 820C298 838 296 852 290 858L240 858C228 858 228 842 240 838Z'),
    R('shoes', 'sole-l', 'M236 856L292 856L292 868L234 868Z'),
    R('shoes', 'shoe-r', 'M304 820L344 820L360 838C372 842 372 858 360 858L310 858C304 852 302 838 304 820Z'),
    R('shoes', 'sole-r', 'M308 856L364 856L366 868L308 868Z'),

    // —— shirt, ribbon, cardigan ——
    R('top', 'shirt', 'M276 290L324 290L322 500L278 500Z'),
    R('top', 'collar-l', 'M284 280L300 300L280 312L270 288Z'),
    R('top', 'collar-r', 'M316 280L300 300L320 312L330 288Z'),
    R('accessory', 'tail', 'M296 306L286 348L298 342L302 308Z'),
    R('accessory', 'bow-l', 'M300 304L278 292L280 318Z'),
    R('accessory', 'bow-r', 'M300 304L322 292L320 318Z'),
    R('accessory', 'knot', circle(300, 304, 6)),
    R('top', 'card-l', 'M282 288C256 290 232 298 220 312C212 380 214 450 222 500L280 500C278 440 276 380 278 320Z'),
    R('top', 'card-r', 'M318 288C344 290 368 298 380 312C388 380 386 450 378 500L320 500C322 440 324 380 322 320Z'),
    R('top', 'hem-l', 'M222 492L280 492L280 512L222 512Z'),
    R('top', 'hem-r', 'M320 492L378 492L378 512L320 512Z'),
    R('accessory', 'heart', heart(350, 440, 14)),
    R('jewelry', 'pin', star(250, 340, 9, 5)),

    // —— lantern arm ——
    R('sleeves', 'sleeve-r', 'M374 312C392 330 398 370 400 420L402 470L372 474L370 420C368 380 364 350 358 330Z'),
    R('sleeves', 'cuff-r', 'M372 474L402 470L404 488L372 492Z'),
    R('skin', 'hand-r', 'M372 492L404 488C408 506 400 520 388 520C376 520 370 506 372 492Z'),
    R('accessory', 'lantern-top', 'M396 580L424 580L428 592L392 592Z'),
    R('accessory', 'lantern-body', ellipse(410, 640, 38, 48)),
    R('accessory', 'lantern-bottom', 'M396 688L424 688L428 698L392 698Z'),
    R('accessory', 'tassel', 'M406 698L414 698L420 734L400 734Z'),

    // —— waving arm ——
    R('sleeves', 'upper-l', 'M226 312C206 324 194 350 190 380C188 400 210 410 224 396C224 370 226 330 226 312Z'),
    R('sleeves', 'fore-l', 'M192 392C182 360 182 326 188 300L216 300C214 330 216 362 222 394Z'),
    R('sleeves', 'cuff-l', 'M186 300L218 300L218 284L186 284Z'),
    R('skin', 'hand-l', 'M186 286C180 270 180 252 186 240L190 230C192 224 200 226 198 232L196 246L198 222C198 216 206 216 206 222L206 244L210 224C212 218 220 220 218 226L214 248L220 236C224 230 230 234 228 240L218 270C216 280 214 286 218 286Z'),
    R('jewelry', 'ring', circle(203, 252, 3.5)),

    // —— face ——
    R('skin', 'face', 'M236 168C236 110 266 88 300 88C334 88 364 110 364 168C364 214 336 250 300 254C264 250 236 214 236 168Z'),
    R('eyewhite', 'eye-l', 'M256 178C260 166 280 166 284 178C280 188 260 188 256 178Z'),
    R('eyewhite', 'eye-r', 'M316 178C320 166 340 166 344 178C340 188 320 188 316 178Z'),
    R('eyes', 'iris-l', ellipse(270, 179, 8, 9)),
    R('eyes', 'iris-r', ellipse(330, 179, 8, 9)),
    ring('glasses-l', 270, 176),
    ring('glasses-r', 330, 176),
    R('eyebrows', 'brow-l', 'M254 148C262 144 274 144 282 148L281 152C274 149 263 149 255 152Z'),
    R('eyebrows', 'brow-r', 'M318 148C326 144 338 144 346 148L345 152C337 149 326 149 319 152Z'),
    R('lips', 'mouth', 'M288 222C296 228 306 228 314 222C310 232 292 232 288 222Z'),
    R('blush', 'cheek-l', ellipse(256, 206, 14, 6)),
    R('blush', 'cheek-r', ellipse(344, 206, 14, 6)),

    // —— front hair ——
    R('hair', 'side-l', 'M226 170C214 200 216 232 228 252C236 256 244 250 242 240C238 220 238 196 242 176Z'),
    R('hair', 'side-r', 'M374 170C386 200 384 232 372 252C364 256 356 250 358 240C362 220 362 196 358 176Z'),
    R('hair', 'crown', 'M244 112C256 76 290 66 318 70C344 74 362 92 360 118C340 98 318 92 300 94C280 94 260 100 244 112Z'),
    R('hair', 'bang-l', 'M300 92C270 92 244 110 236 150C234 172 240 190 246 200C248 176 256 150 276 130C286 118 294 106 300 92Z'),
    R('hair', 'bang-r', 'M300 92C330 92 356 110 364 150C366 172 360 190 354 200C352 176 344 150 324 130C314 118 306 106 300 92Z'),
    R('hair', 'ahoge', 'M300 68C292 46 304 34 318 38C308 42 304 52 310 68Z'),
  ].join('');

  const detail = lines([
    // hair strands
    '<path d="M262 120C272 108 286 100 300 98M338 120C328 108 314 100 300 98M244 160C246 150 250 140 256 132M356 160C354 150 350 140 344 132M230 210L232 236M370 210L368 236"/>',
    // glasses bridge & arms
    '<path d="M291 174C296 170 304 170 309 174M249 172L238 168M351 172L362 168"/>',
    // cardigan knit ribs and buttons
    '<circle cx="270" cy="360" r="4"/><circle cx="270" cy="400" r="4"/><circle cx="270" cy="440" r="4"/>',
    '<path d="M232 500L232 510M244 500L244 510M256 500L256 510M268 500L268 510M332 500L332 510M344 500L344 510M356 500L356 510M368 500L368 510M190 292L214 292"/>',
    '<path d="M230 330C236 360 236 400 232 440M370 330C364 360 364 400 368 440"/>',
    // shirt buttons, trouser creases, loafer straps
    '<circle cx="300" cy="370" r="2.5"/><circle cx="300" cy="410" r="2.5"/><circle cx="300" cy="450" r="2.5"/><path d="M278 540L276 816M322 540L324 816M248 840L284 836M316 836L352 840"/>',
    // lantern string, ribs, glow
    '<path d="M390 520L410 580M380 616C400 610 420 610 440 616M374 640L446 640M380 664C400 670 420 670 440 664M410 592L410 688"/><path d="M450 612L462 604M456 640L470 640M450 668L462 676" stroke="#facc15" stroke-width="3"/>',
    // wave motion marks
    '<path d="M168 236C162 246 162 258 168 268M156 230C148 244 148 262 156 276"/>',
    // eyes, nose, smile
    '<path d="M254 178C258 164 282 164 286 176" stroke-width="4"/><path d="M314 176C318 164 342 164 346 178" stroke-width="4"/>',
    '<circle cx="270" cy="180" r="4" fill="#2a1f3d"/><circle cx="330" cy="180" r="4" fill="#2a1f3d"/><circle cx="267" cy="176" r="2.2" fill="#ffffff"/><circle cx="327" cy="176" r="2.2" fill="#ffffff"/>',
    '<path d="M300 196L298 206L302 207"/><path d="M292 224C298 228 304 228 310 224"/><path d="M250 206L254 202M258 208L262 204M338 206L342 202M346 208L350 204"/>',
  ].join(''));

  PG.Registry.register({
    id: 'ren',
    name: 'Ren',
    category: 'fang',
    role: 'Sub Vocal',
    bio: 'Soft-spoken and shy, Ren lights the way home with his paper lantern after every late-night show.',
    signature: { hair: '#9caf88', skin: '#ffe9dc', eyes: '#6b3e26', eyewhite: '#ffffff', eyebrows: '#6b3e26', lips: '#f8a5c2', blush: '#ffb3d1', top: '#fff4cc', sleeves: '#fff4cc', bottom: '#6b3e26', shoes: '#3b2416', jewelry: '#e0a800', accessory: '#ef4444' },
    svg: inkGroup(art) + detail,
  });
})();
