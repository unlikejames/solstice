/* ---------- Grainient "Temporal 22" — 5x5 cell means measured from grainient.supply preview (325x238). Top row first. ---------- */
const GRID=[
 '21224b','161141','0c072f','030212','000002',
 '625a77','624a74','261f5b','100d3f','020110',
 '756579','bf7674','88587b','36307d','0f0c32',
 '423956','da7c5e','bc4f45','915e87','533d71',
 '101026','aa6c63','b33c21','8b3d3b','b3717b'];
/* k-means (k=5) of the same image: 070419 261d4d 574a7a a36d83 cb634b; most vivid pixel e35226; brightest e48a62 */
const rgb=h=>[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];
const PAL={colors:['e35226','e48a62','cb634b','a36d83','da7c5e','574a7a','b3717b'].map(rgb),ahead:rgb('e48a62'),behind:rgb('261d4d')};

/* ---------- Background: the measured grid, smooth-interpolated, slowly drifting, with grain ---------- */
