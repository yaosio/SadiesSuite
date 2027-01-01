// One small curated garden assembled from independently editable assets.
// The same catalog items can be used by later contextual recipes.
const asset=(id,name,description)=>Object.freeze({id,name,description});
export const GARDEN_ART_ASSETS=Object.freeze([
 asset('orchard-apple','Apple tree','Red and golden apples, sculpted individual leaves, branches and roots.'),
 asset('garden-cypress','Cypress','A tall narrow evergreen with layered foliage and tiny leaves.'),
 asset('daisy-meadow','Daisies','Curved ivory petals, tiny pollen grains and tapered stems.'),
 asset('cosmos-border','Cosmos border','A row of pink and cream flowers with sculpted petals.'),
 asset('lavender-bunch','Lavender','Four stems with tiered purple flower spikes.'),
 asset('hydrangea-shrub','Hydrangea','Pale blue and lavender flowers with individually sculpted florets.'),
 asset('clipped-hedge','Clipped hedge','Soft dense green foliage with fresh growth along the top.'),
 asset('rose-hedge','Rose hedge','Pink roses and golden centres on rounded foliage.'),
 asset('garden-stone-wall','Stone wall','Individual staggered stones and limestone coping.'),
 asset('garden-trellis','Trellis','An arched diamond lattice with climbing roses and carved finials.'),
 asset('lily-pond','Lily pond','A shallow basin, stone rim, lily pads and delicate flowers.'),
 asset('woodland-fern','Woodland fern','Seven curved fronds with many individual leaflets.'),
 asset('creeping-thyme','Creeping thyme','A low flowering carpet, ideal for filling a garden bed.'),
 asset('garden-stepping-stones','Stepping stones','Three gently irregular stone treads with little mossy leaves.'),
 asset('garden-birdhouse','Birdhouse','A tiny timber birdhouse with an open round entrance, shingled gable and perch.')
]);
const p=(id,x,z,scale=1,yaw=0)=>Object.freeze({id,x,z,scale,yaw});
const layout=[
 // Orchard, underplanting, and nesting at one end of the garden.
 p('orchard-apple',-3.35,-3.14,1.15,.32),p('orchard-apple',-.91,-3.93,.95,-.25),p('orchard-apple',3.18,-3.52,1.02,.25),
 p('garden-birdhouse',4.18,-1.98,.85,.2),p('garden-cypress',-5.02,-2.45,1.05),p('garden-cypress',5.18,-3.47,1.12),
 p('garden-cypress',-5.1,1.1,.82),p('garden-cypress',5.1,1.28,.80),
 p('hydrangea-shrub',-3.8,-1.2,.78,.15),p('hydrangea-shrub',-1.82,-2.45,.65,.4),p('hydrangea-shrub',2.9,-1.62,.8,-.25),
 p('daisy-meadow',-3.5,-4.48,.66),p('daisy-meadow',-1.8,-4.65,.63,.75),p('daisy-meadow',2.03,-4.50,.64,.6),
 p('lavender-bunch',-.75,-2.18,.68),p('lavender-bunch',1.38,-2.55,.72,.7),p('lavender-bunch',4.3,-4.43,.7,-.35),
 // Connected living edges and an entrance into the formal garden.
 p('garden-stone-wall',-3.93,-5,1),p('garden-stone-wall',-1.85,-5,1),p('garden-stone-wall',.23,-5,1),p('garden-stone-wall',2.31,-5,1),p('garden-stone-wall',4.39,-5,1),
 p('garden-stone-wall',-5.45,-3.87,1,Math.PI/2),p('garden-stone-wall',-5.45,-1.79,1,Math.PI/2),p('garden-stone-wall',5.45,-3.87,1,Math.PI/2),p('garden-stone-wall',5.45,-1.79,1,Math.PI/2),
 p('clipped-hedge',-4.3,3.93,1),p('clipped-hedge',-2.30,3.93,1),p('clipped-hedge',2.3,3.93,1),p('clipped-hedge',4.3,3.93,1),
 p('garden-trellis',0,3.88,1.16),
 p('rose-hedge',-4.58,2.12,.95,Math.PI/2),p('rose-hedge',4.58,2.12,.95,Math.PI/2),
 p('cosmos-border',-2.6,2.52,.89),p('cosmos-border',2.6,2.52,.89),
 p('cosmos-border',-3.7,.69,.65,Math.PI/2),p('cosmos-border',3.7,.69,.65,Math.PI/2),
 // A single water-garden centre, facing seating and two complementary beds.
 p('lily-pond',0,-.12,1.32),p('garden-bench',-2.0,.87,1.05,Math.PI/2),p('garden-bench',2.0,.87,1.05,-Math.PI/2),
 p('lavender-bunch',-1.72,-.77,.66),p('lavender-bunch',1.72,-.77,.66,.15),
 p('daisy-meadow',-3.0,1.4,.68,.25),p('daisy-meadow',3.0,1.4,.68,-.25),
 p('woodland-fern',-4.35,-3.92,.85),p('woodland-fern',-2.66,-3.12,.80,.5),p('woodland-fern',2.10,-3.70,.78,-.3),p('woodland-fern',4.47,-3.13,.84,.9),
 p('creeping-thyme',-3.2,-2.53,.73),p('creeping-thyme',-4.1,-4.46,.79),p('creeping-thyme',-1.56,-3.68,.76),p('creeping-thyme',2.04,-4.46,.76),p('creeping-thyme',3.97,-3.91,.74),p('creeping-thyme',3.52,-2.57,.73),
 p('garden-stepping-stones',.08,-3.11,.84),p('garden-stepping-stones',.13,-4.14,.84,.1),
 p('garden-lantern',-1.08,3.06,1.1),p('garden-lantern',1.08,3.06,1.1)
];
export const GARDEN_ART_LAYOUT=Object.freeze(layout);
