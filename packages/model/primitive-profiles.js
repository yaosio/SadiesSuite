// Canonical lathe profiles shared by hull generation and actual rendering.
// Radius is concave as a function of height: the solids are convex.
const freeze=rows=>Object.freeze(rows.map(row=>Object.freeze(row)));
const cylinder=freeze([[0,-.5],[.40,-.5],[.449,-.49],[.483,-.465],[.5,-.427],[.5,.427],[.483,.465],[.449,.49],[.40,.5],[0,.5]]);
const cone=freeze([[0,-.5],[.42,-.5],[.47,-.49],[.5,-.46],[.05,.46],[.02,.49],[0,.5]]);
const dome=freeze([[0,-.5],[.44,-.5],[.487,-.48],[.5,-.45],...Array.from({length:12},(_,i)=>{
 const angle=(i+1)*Math.PI/24;return [i===11?0:.5*Math.cos(angle),-.45+.95*Math.sin(angle)];
})]);
export const PRIMITIVE_PROFILES=Object.freeze({cylinder,cone,dome});
