/* A wooden sailing ship, broken in two, lying on one of the far hills: only its outline in the haze. It belongs to the
   hill layer, drifts as slowly as the hills do, and comes round about every four minutes. */
'use strict';
const SHIP = {
  drift: .012,          // the hills' drift, picture heights per metre she walks (about .009 a second)
  span: 2.25,           // picture heights before it comes round again: a little over four minutes
  at0: .66,             // where it is when she sets out (picture heights from the left)
  w: .16,               // its length on the picture; the drawing is twice as wide as tall
};
const shipAt = travel => (((SHIP.at0 - travel * SHIP.drift + .25) % SHIP.span) + SHIP.span) % SHIP.span - .25;

/* the outline, drawn once: keel near row 214 of 256 */
function shipPicture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
  const shape = pts => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.closePath(); x.fill(); };
  const line = (w, ...pts) => { x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); x.stroke(); };
  x.translate(256, 180); x.rotate(.14); x.scale(.95, .95); x.translate(-256, -188);      // lying tilted down the slope
  /* the after half, heeled, with its raised stern */
  x.save(); x.translate(140, 190); x.rotate(.13); x.translate(-140, -190);
  shape([[30, 112], [46, 106], [92, 110], [98, 138], [168, 142], [176, 134], [186, 146], [236, 144], [224, 160], [244, 168], [222, 180], [232, 196], [214, 212], [120, 214], [74, 204], [46, 172]]);
  for (let i = 0; i < 5; i++) line(4, [100 + i * 27, 143], [100 + i * 27, 132]);        // what is left of the rail
  line(9, [142, 145], [196, 22]);                                                       // the mast that leans
  line(5, [146, 66], [214, 94]); line(4, [172, 40], [210, 54]);
  line(2, [196, 24], [44, 108]); line(2, [196, 24], [236, 146]); line(2, [214, 94], [226, 144]);
  x.beginPath(); x.moveTo(150, 69); x.lineTo(204, 91); x.lineTo(196, 112); x.lineTo(188, 99); x.lineTo(176, 122); x.lineTo(170, 96); x.lineTo(156, 108); x.closePath();
  x.globalAlpha = .7; x.fill(); x.globalAlpha = 1;                                      // a scrap still hanging
  x.restore();
  /* the gap: the keel and the bare ribs standing out of it */
  line(9, [214, 214], [318, 218]);
  [[242, 150], [262, 164], [281, 156], [299, 172]].forEach(([px, top], i) => { x.lineWidth = 5.5; x.beginPath(); x.moveTo(px + 6, 215); x.quadraticCurveTo(px - 16 + i * 2, 190, px - 2, top); x.stroke(); });
  /* the forward half, settled the other way */
  x.save(); x.translate(390, 200); x.rotate(-.10); x.translate(-390, -200);
  shape([[308, 158], [326, 166], [318, 148], [344, 146], [430, 142], [478, 126], [468, 156], [446, 190], [414, 210], [330, 214], [314, 198], [332, 190], [306, 178]]);
  line(10, [368, 148], [364, 92]); shape([[359, 96], [360, 80], [365, 90], [370, 76], [370, 96]]);      // the snapped mast
  line(5, [470, 130], [508, 100]);                                                      // bowsprit
  line(2, [508, 100], [368, 112]);
  x.restore();
  return c;
}
