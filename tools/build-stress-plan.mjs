// Regenerate a deterministic test fixture after model budget/recipe changes.
import {makeToyStressPlan,buildToyTown} from '../packages/model/index.js';
import {writeFile} from 'node:fs/promises';
const cells=makeToyStressPlan(),built=buildToyTown(cells);
await writeFile(new URL('../content/examples/toy-stress-plan.json',import.meta.url),JSON.stringify({version:1,cells},null,2)+'\n');
console.log(cells.length+' plots, '+built.model.pieces.length+' validated pieces');
