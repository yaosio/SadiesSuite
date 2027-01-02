// One precomposed sprite for the entire chaotic herd, not 12 actors.
import * as THREE from '../../vendor/three.module.min.js';
const url=new URL('../../content/character-sprites/sadie-herd-atlas.webp',import.meta.url);
export function createHerdSprite(scene,{invalidate=()=>{}}={}){
 const material=new THREE.SpriteMaterial({map:null,transparent:true,alphaTest:.08,depthTest:true,depthWrite:true,toneMapped:false,opacity:1});
 const sprite=new THREE.Sprite(material);sprite.center.set(.5,.10);sprite.scale.set(3.3,3.3,1);sprite.visible=false;sprite.name='Sadie herd';sprite.castShadow=false;sprite.receiveShadow=false;scene.add(sprite);
 let texture=null,ready=false,requested=false,disposed=false,frame=-1,active=false;
 function load(){if(requested)return;requested=true;texture=new THREE.TextureLoader().load(url.href,t=>{if(disposed){t.dispose();return}t.colorSpace=THREE.SRGBColorSpace;t.repeat.set(.25,.5);t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;material.map=t;material.needsUpdate=true;ready=true;invalidate()},undefined,()=>{ready=false;invalidate()})}
 function hide(){sprite.visible=false;active=false}
 function update(pose,enabled){if(!enabled||!pose||pose.alpha<=.005){hide();return false}load();if(!ready){hide();return false}
  const n=Math.floor(pose.spin*8)%8;if(n!==frame){frame=n;texture.offset.set((n%4)/4,1-(Math.floor(n/4)+1)/2)}
  sprite.position.set(pose.x,.04,pose.z);material.opacity=pose.alpha;sprite.visible=true;active=true;return true
 }
 return Object.freeze({root:sprite,update,hide,active:()=>active,stats:()=>({herdVisible:Number(active),herdReady:ready,herdDraws:active?1:0,herdFrame:frame}),dispose(){disposed=true;hide();scene.remove(sprite);material.dispose();texture?.dispose()}})
}
