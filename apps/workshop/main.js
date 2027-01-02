import {initialView,viewCommand,cameraFrame} from '../../packages/camera/index.js?v=0.17.31';
import {createWorkbench} from '../../packages/view3d/index.js?v=0.17.31';
import {createEditor,emptyDocument,loadDocument,makePiece,PALETTE,halfExtents,snapPlacement,applyCommand,resizeFromFace,normalizeProjectName,encodeProjectFile,decodeProjectFile,groupAnchor,snapGroupPlacement,extractGroupDocument,objectAnchor,snapObjectPlacement,assistPlacement,minimumY,clampPositionToFloor,verticalMoveRange,verticalMoveDelta} from '../../packages/model/index.js?v=0.17.31';
import {buildProjectFile,downloadProjectFile,shareOrDownloadProject,readProjectFile,canShareProject} from './project-files.js?v=0.17.31';
import {createWorkshopCloud} from './cloud-controller.js?v=0.17.31';
import {layoutActions} from './action-layout.js?v=0.17.31';
import {createSnapEngagement,createSnapSound} from './snap-feedback.js?v=0.17.31';
const $=id=>document.getElementById(id),canvas=$('workbench');
let view=initialView(),adapter,pan=false,look=false,scheduled=false;
// Isolate v3 artwork from older cached Workshop versions, which cannot
// understand the new schema. Migrate once without deleting the older copy.
const legacyStorageKey='sadies-suite-workshop-document-v1',legacyNameKey='sadies-suite-workshop-name-v1',legacyPreviousKey='sadies-suite-workshop-previous-v1';
const storageKey='sadies-suite-workshop-document-v3',nameKey='sadies-suite-workshop-name-v3',previousKey='sadies-suite-workshop-previous-v3';
let saved=emptyDocument(),projectName='My creation',savedLocally=true,loadError=false,migratedLegacy=false;
try{
 const current=localStorage.getItem(storageKey),raw=current??localStorage.getItem(legacyStorageKey);
 if(raw)saved=loadDocument(JSON.parse(raw));
 const name=localStorage.getItem(nameKey)??(!current?localStorage.getItem(legacyNameKey):null);if(name)projectName=normalizeProjectName(name);
 if(!current&&raw){migratedLegacy=true;localStorage.setItem(storageKey,JSON.stringify(saved));localStorage.setItem(nameKey,projectName);const previous=localStorage.getItem(legacyPreviousKey);if(previous)localStorage.setItem(previousKey,previous)}
}catch{savedLocally=false;loadError=true}
let editor=createEditor(saved),cloud=null,cloudState=null,projectTab='files';
let objectExportModel=null,objectExportName='My object',placingObject=null;
const isPlacing=()=>!!(placing||placingObject);
let selected=null,placing=null,color='wood',material='timber',tint=null,snapping=true,ghost=null;
let groupDraft=null,editingGroupId=null,advancedActions=false,snapCue=null,proposedSnap=null,blockedCue=null,ghostValid=false,placementHit=null;
const snapEngagement=createSnapEngagement(),snapSound=createSnapSound();let pulseCue=null,pulseTimer=null;
document.addEventListener('pointerdown',()=>snapSound.prepare(),{capture:true,passive:true});
let brush=false,brushColor='coral',brushTint=null,brushWidth=112,textureOpen=false,feedbackTimer=null,stroke=null,strokePreview=null,editPreview=null,moveCandidate=null,resizeDrag=null,verticalDrag=null,slideDrag=null,verticalGeometry=null,menuOpen=false,lastPick=null;
try{adapter=createWorkbench(canvas,{invalidate:repaint})}catch(error){$('notice').hidden=false;console.error(error)}
let drawnDocument=null,drawnView=null;
function drawFrame(){
 if(!adapter)return;
 const doc=strokePreview??editPreview??editor.snapshot();
 const group=activeGroup(doc),ids=selected&&!brush&&!isPlacing()&&!groupDraft?(group?group.ids:[selected]):[];
 adapter.draw(view,doc,renderSelection(),ghost,{ids,active:!!verticalDrag||!!slideDrag||!!moveCandidate});drawnDocument=doc;drawnView=view;
 positionHandles();positionSnapCue()
}
function ensurePickGeometry(){
 const doc=strokePreview??editPreview??editor.snapshot();
 if(drawnDocument!==doc||drawnView!==view)drawFrame()
}
function repaint(){
 if(scheduled||!adapter)return;scheduled=true;
 requestAnimationFrame(()=>{scheduled=false;drawFrame()});
}
function refresh(){
 $('restricted').setAttribute('aria-pressed',String(view.mode==='restricted'));
 $('free').setAttribute('aria-pressed',String(view.mode==='free'));
 $('pan').setAttribute('aria-pressed',String(pan));
 $('look').hidden=view.mode!=='free';$('look').setAttribute('aria-pressed',String(look));$('look').setAttribute('aria-label',look?'Return to building':'Look around without moving pieces');$('look').querySelector('span').textContent=look?'Build':'Look';
 const label=view.mode==='restricted'?'Isometric':'Free view';
 const directions=['N','NE','E','SE','S','SW','W','NW'];
 $('heading').textContent=directions[(Math.round(view.yaw/(Math.PI/4))+8)%8];
 $('projection').textContent=label.toUpperCase();
 $('camera-status').textContent=label+' · '+Math.round(view.zoom*100)+'% zoom';
 canvas.style.cursor=pan?'move':look?'grab':isPlacing()||brush?'crosshair':'grab';repaint();
}
function apply(command,hideIntro=true){view=viewCommand(view,command);if(view.mode!=='free')look=false;if(hideIntro)$('intro').hidden=true;refresh();}
$('restricted').onclick=()=>apply({type:'mode',mode:'restricted'});
$('free').onclick=()=>apply({type:'mode',mode:'free'});
$('turn-left').onclick=()=>apply({type:'turn',steps:-1});$('turn-right').onclick=()=>apply({type:'turn',steps:1});
$('zoom-in').onclick=()=>apply({type:'zoom',factor:1.22});$('zoom-out').onclick=()=>apply({type:'zoom',factor:1/1.22});
$('home').onclick=()=>{pan=false;look=false;apply({type:'reset'});};
function toggleLook(){if(view.mode!=='free')return;look=!look;if(look){pan=false;clearGroupMode();setTray(false);setPaint(false);setCameraTools(false);choose(null)}else updateEditor();$('intro').hidden=true}
let lookTouch=null,lastLookTouch=-Infinity;
$('look').addEventListener('pointerdown',e=>{if(e.pointerType==='touch')lookTouch={id:e.pointerId,x:e.clientX,y:e.clientY}});
$('look').addEventListener('pointerup',e=>{
 if(e.pointerType!=='touch'||lookTouch?.id!==e.pointerId)return;
 const valid=Math.hypot(e.clientX-lookTouch.x,e.clientY-lookTouch.y)<12;lookTouch=null;
 if(valid){lastLookTouch=performance.now();toggleLook()}
});
$('look').addEventListener('pointercancel',()=>{lookTouch=null});
$('look').onclick=e=>{if(e.detail!==0&&performance.now()-lastLookTouch<650)return;toggleLook()};
$('pan').onclick=()=>{pan=!pan;if(pan){look=false;brush=false;cancelStroke();placing=null;placingObject=null;ghost=null;ghostValid=false;snapCue=null;blockedCue=null}$('intro').hidden=true;updateEditor()};
function help(open){$('help-card').hidden=!open;$('help').setAttribute('aria-expanded',String(open))}
$('help').onclick=()=>help($('help-card').hidden);$('close-help').onclick=()=>help(false);
const full=$('fullscreen');
function updateFullscreen(){
 const active=Boolean(document.fullscreenElement||document.webkitFullscreenElement);
 full.setAttribute('aria-pressed',String(active));
 full.setAttribute('aria-label',active?'Exit fullscreen':'Enter fullscreen');
 full.title=active?'Exit fullscreen':'Fullscreen';repaint();
}
full.onclick=async()=>{
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement){
   const exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)await exit.call(document);
  }else{
   const enter=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
   if(!enter)throw Error('Fullscreen is unavailable in this browser');
   await enter.call(document.documentElement);
  }
 }catch{
  const notice=$('notice');notice.textContent='Fullscreen is not available in this browser.';notice.hidden=false;
  setTimeout(()=>{if(notice.textContent.startsWith('Fullscreen'))notice.hidden=true},2500);
 }finally{updateFullscreen()}
};
document.addEventListener('fullscreenchange',updateFullscreen);
document.addEventListener('webkitfullscreenchange',updateFullscreen);
const drawSwatches={wood:'#392936',cream:'#ffffff',sage:'#43bf64',coral:'#ef4869',azure:'#449bea',plum:'#9856df',stone:'#8996ab',ochre:'#ffcc35'};
const swatches={wood:'#b37e50',cream:'#f0dbb7',sage:'#92a671',coral:'#d57f6b',azure:'#609caf',plum:'#9d7797',stone:'#aaa09c',ochre:'#e6b757'};
const selectedPiece=()=>editor.snapshot().pieces.find(p=>p.id===selected);
const projectedPiece=()=>((editPreview??editor.snapshot()).pieces.find(p=>p.id===selected));
function groupOf(id,doc=editor.snapshot()){return doc.groups?.find(g=>g.ids.includes(id))??null}
function activeGroup(doc=editor.snapshot()){const g=groupOf(selected,doc);return g&&g.id!==editingGroupId?g:null}
function renderSelection(){
 if(groupDraft)return {kind:'draft',ids:[...groupDraft]};
 const g=activeGroup();return g?{kind:'group',ids:g.ids}:selected
}
function clearGroupMode(){groupDraft=null;editingGroupId=null}
function beginGroupDraft(){
 if(!selected||groupOf(selected))return;
 groupDraft=new Set([selected]);menuOpen=false;setTray(false);setPaint(false);brush=false;placing=null;placingObject=null;ghost=null;ghostValid=false;snapCue=null;blockedCue=null;pan=false;lastPick=null;updateEditor()
}
function toggleDraftAt(x,y){
 ensurePickGeometry();const id=adapter?.pickStack(x,y)?.[0];if(!id)return;
 if(groupOf(id)){showFeedback('Ungroup that piece first');return}
 if(groupDraft.has(id))groupDraft.delete(id);else groupDraft.add(id);
 updateEditor();
}
$('confirm-group').onclick=()=>{
 if(!groupDraft||groupDraft.size<2)return;
 const ids=[...groupDraft],first=ids[0];
 if(edit({type:'create-group',ids})){groupDraft=null;lastPick=null;choose(first)}
};
$('cancel-group').onclick=()=>{groupDraft=null;updateEditor()};
$('group-action').onclick=()=>{
 const g=activeGroup();if(g){if(edit({type:'ungroup',id:g.id})){lastPick=null;updateEditor()}}
 else beginGroupDraft();
};
$('edit-group').onclick=()=>{const g=activeGroup();if(g){editingGroupId=g.id;menuOpen=false;lastPick=null;updateEditor()}};
$('finish-group-edit').onclick=()=>{const g=editor.snapshot().groups?.find(g=>g.id===editingGroupId);editingGroupId=null;lastPick=null;choose(g?.ids.includes(selected)?selected:g?.ids[0]??null)};

function updateSaveStatus(){
 const status=$('save-status');if(objectExportModel){status.dataset.error='false';status.textContent='Reusable object file — your creation stays open';return}status.dataset.error=String(!savedLocally);
 status.textContent=savedLocally?'Saved on this device':loadError?'Could not read previous autosave':'Not saved on this device — save a file';
}
function persist(){
 try{localStorage.setItem(storageKey,JSON.stringify(editor.snapshot()));localStorage.setItem(nameKey,projectName);savedLocally=true;loadError=false}
 catch{savedLocally=false}
 updateSaveStatus();try{cloud?.changed()}catch(error){projectMessage(error.message,true)}return savedLocally;
}
function projectMessage(message='',error=false){
 const box=$('project-message');box.textContent=message;box.hidden=!message;box.dataset.error=String(error);
}
function renderCloudState(state){
 cloudState=state;
 $('cloud-panel').hidden=!state.configured||!!objectExportModel||projectTab!=='cloud';
 $('project-cloud-tab').textContent=state.status==='saved'?'☁ Cloud ✓':'☁ Cloud';
 $('cloud-connect').hidden=state.signedIn;$('cloud-connect').disabled=!state.ready;
 $('cloud-list-toggle').hidden=!state.signedIn;$('cloud-disconnect').hidden=!state.signedIn;
 $('cloud-retry').hidden=!['offline','error'].includes(state.status);
 const labels={idle:state.signedIn?'Ready to save':'Cloud off',pending:'Waiting to sync',saving:'Saving to cloud…',saved:'Cloud saved',offline:'Offline · check local save status',error:'Cloud save needs attention'};
 $('cloud-status').textContent=state.message||labels[state.status]||'Cloud off';
 if(!state.signedIn)$('cloud-list').hidden=true;
}
async function cloudAction(action){try{await action()}catch(error){projectMessage(error.message||'Cloud action failed.',true)}}
async function refreshCloudList(){
 const list=$('cloud-list');list.hidden=false;list.textContent='Loading…';
 try{
  const items=await cloud.list();list.replaceChildren();
  if(!items.length){list.textContent='No cloud creations yet.';return}
  for(const item of items){
   const row=document.createElement('div');row.className='cloud-row';
   const open=document.createElement('button');open.className='cloud-open';open.textContent=item.name;open.onclick=()=>cloudAction(async()=>{await cloud.openRemote(item.id);list.hidden=true;projectMessage('Opened cloud creation. Changes autosave.')});
   const remove=document.createElement('button');remove.className='cloud-delete';remove.textContent='Delete';remove.title='Delete cloud copy';
   remove.onclick=()=>{if(remove.dataset.confirm==='yes'){cloudAction(async()=>{await cloud.remove(item.id,item.revision);await refreshCloudList()});return}remove.dataset.confirm='yes';remove.textContent='Confirm?';setTimeout(()=>{remove.dataset.confirm='no';remove.textContent='Delete'},3500)};
   row.append(open,remove);list.append(row)
  }
 }catch(error){list.textContent='Could not load cloud creations.';projectMessage(error.message,true)}
}
$('cloud-connect').onclick=()=>cloudAction(()=>cloud.connect());
$('cloud-disconnect').onclick=()=>cloudAction(()=>cloud.disconnect());
$('cloud-retry').onclick=()=>cloudAction(()=>cloud.retry());
$('cloud-list-toggle').onclick=()=>{if($('cloud-list').hidden)refreshCloudList();else $('cloud-list').hidden=true};
function readName(){
 try{const name=normalizeProjectName($('project-name').value);$('project-name').value=name;if(objectExportModel)objectExportName=name;else{projectName=name;persist()}return true}
 catch(error){projectMessage(error.message,true);return false}
}
function hasPrevious(){try{return !!localStorage.getItem(previousKey)}catch{return false}}
function setProjectTab(tab){
 projectTab=tab;
 $('project-files-tab').setAttribute('aria-pressed',String(tab==='files'));
 $('project-cloud-tab').setAttribute('aria-pressed',String(tab==='cloud'));
 $('project-file-panel').hidden=tab!=='files';
 $('cloud-panel').hidden=tab!=='cloud'||!!objectExportModel||!cloud?.configured;
 if(tab==='cloud'&&cloud?.configured)cloud.prepare().catch(error=>projectMessage(error.message,true));
}
$('project-files-tab').onclick=()=>setProjectTab('files');
$('project-cloud-tab').onclick=()=>setProjectTab('cloud');
function showProjects(open,objectModel=null){
 $('project-card').hidden=!open;$('projects-toggle').setAttribute('aria-expanded',String(open));
 objectExportModel=open?objectModel:null;if(!open)return;
 setTray(false);setPaint(false);setCameraTools(false);help(false);clearGroupMode();choose(null);clearFeedback();
 $('project-title').textContent=objectModel?'Save object':'My creation';
 objectExportName='My object';$('project-name').value=objectModel?objectExportName:projectName;updateSaveStatus();projectMessage();
 for(const id of ['open-project','new-project','add-object-file'])$(id).hidden=!!objectModel;
 $('restore-project').hidden=!!objectModel||!hasPrevious();document.querySelector('.project-tabs').hidden=!!objectModel||!cloud?.configured;setProjectTab('files');
 if(!objectModel&&cloud?.configured)cloud.prepare().catch(error=>projectMessage(error.message,true));
 try{$('share-project').hidden=!canShareProject(buildProjectFile(objectExportModel?objectExportName:projectName,objectExportModel??editor.snapshot()))}
 catch{$('share-project').hidden=true}
}
$('projects-toggle').onclick=()=>showProjects($('project-card').hidden);
$('close-projects').onclick=()=>showProjects(false);
$('project-name').addEventListener('change',()=>{readName()});
$('download-project').onclick=()=>{
 if(!readName())return;
 try{downloadProjectFile(buildProjectFile(objectExportModel?objectExportName:projectName,objectExportModel??editor.snapshot()));projectMessage('Download started. Keep the file to reopen later.')}
 catch(error){projectMessage(error.message,true)}
};
$('share-project').onclick=async()=>{
 if(!readName())return;
 try{const outcome=await shareOrDownloadProject(buildProjectFile(objectExportModel?objectExportName:projectName,objectExportModel??editor.snapshot()));projectMessage(outcome==='shared'?'Share completed — choose where to keep your file.':outcome==='downloaded'?'Download started.':'Share cancelled.')}
 catch(error){projectMessage(error.message,true)}
};
// Opening a validated file first stores the previous work as a reversible
// local recovery copy. If storage fails, do not replace the current editor.
function switchProject(project){
 const old=encodeProjectFile(projectName,editor.snapshot());
 try{
  localStorage.setItem(previousKey,old);
  cloud?.clearBinding();
  localStorage.setItem(nameKey,project.name);
  try{localStorage.setItem(storageKey,JSON.stringify(project.model))}
  catch(error){try{localStorage.setItem(nameKey,projectName)}catch{}throw error}
 }catch{throw Error('Could not keep a local recovery copy. Your current creation is still open.')}
 editor=createEditor(project.model);projectName=project.name;savedLocally=true;loadError=false;lastPick=null;clearGroupMode();view=initialView(view.mode);choose(null);
 $('project-name').value=projectName;updateSaveStatus();$('restore-project').hidden=false;
 projectMessage('Opened '+projectName+'. Previous creation can be restored.');cloud?.switched();
}
$('open-project').onclick=()=>$('project-file').click();
$('project-file').addEventListener('change',async()=>{
 const file=$('project-file').files[0];$('project-file').value='';if(!file)return;
 try{const project=await readProjectFile(file);await cloud?.beforeSwitch();switchProject(project)}catch(error){projectMessage(error.message,true)}
});
$('save-object').onclick=()=>{
 const g=activeGroup();if(!g)return;
 try{showProjects(true,extractGroupDocument(editor.snapshot(),g.id))}catch(error){showFeedback(error.message)}
};
$('add-object-file').onclick=()=>$('object-file-input').click();
$('object-file-input').addEventListener('change',async()=>{
 const file=$('object-file-input').files[0];$('object-file-input').value='';if(!file)return;
 try{const object=await readProjectFile(file);objectAnchor(object.model);showProjects(false);clearGroupMode();choose(null);look=false;placingObject=object;pan=false;brush=false;ghost=null;updateEditor()}
 catch(error){projectMessage(error.message,true)}
});
$('new-project').onclick=async()=>{try{await cloud?.beforeSwitch();switchProject({name:'My creation',model:emptyDocument()})}catch(error){projectMessage(error.message,true)}};
$('restore-project').onclick=async()=>{
 try{const raw=localStorage.getItem(previousKey);if(!raw)throw Error('No previous creation found.');await cloud?.beforeSwitch();switchProject(decodeProjectFile(raw))}
 catch(error){projectMessage(error.message,true)}
};
function updateEditor(){
 const piece=selectedPiece();if(!piece)selected=null;
 if(editingGroupId&&!editor.snapshot().groups?.some(g=>g.id===editingGroupId))editingGroupId=null;
 if(groupDraft){const live=new Set(editor.snapshot().pieces.filter(p=>!groupOf(p.id)).map(p=>p.id));groupDraft=new Set([...groupDraft].filter(id=>live.has(id)))}
 const g=activeGroup();
 if(lastPick){const ids=new Set(editor.snapshot().pieces.map(p=>p.id));if(!selected||!lastPick.ids.includes(selected)||lastPick.ids.some(id=>!ids.has(id)))lastPick=null}
 $('edit-panel').hidden=!piece||!menuOpen||!!groupDraft||!$('paint-panel').hidden;
 $('edit-panel').dataset.layout='strip';
 $('resize-handles').hidden=!piece||brush||isPlacing()||!!groupDraft;
 const paintOpen=!$('paint-panel').hidden;
 $('paint-tool').setAttribute('aria-expanded',String(paintOpen));
 $('paint-tool').setAttribute('aria-pressed',String(paintOpen));
 $('brush-mode').setAttribute('aria-pressed',String(brush));$('brush-mode').textContent=brush?'Finish':'Draw';
 $('brush-mode').hidden=isPlacing();
 $('brush-sizes').hidden=!brush;for(const button of document.querySelectorAll('[data-brush-width]'))button.setAttribute('aria-pressed',String(Number(button.dataset.brushWidth)===brushWidth));
 $('textures-toggle').hidden=brush||!!g||(!piece&&!placing);
 const showingTextures=textureOpen&&!brush&&!g&&(!!piece||!!placing);
 $('textures-toggle').setAttribute('aria-expanded',String(showingTextures));
 $('textures-toggle').textContent=showingTextures?'Colors':'Texture';
 $('material-tray').hidden=!showingTextures;$('colors').hidden=showingTextures;
 $('paint-heading').textContent=brush?'Draw with your finger':g?'Group finish':piece?'Finish '+piece.shape:placing?'Color '+placing:'Tap a piece for finish';
 updatePlacementHint();
 $('object-menu').hidden=!piece||brush||isPlacing()||!!groupDraft||paintOpen;
 $('cycle-piece').hidden=$('object-menu').hidden||(lastPick?.ids.length??0)<2;
 $('cycle-piece').textContent=String((lastPick?.i??0)+1)+'/'+String(lastPick?.ids.length??1);
 $('object-menu').setAttribute('aria-expanded',String(menuOpen));
 if(piece){
  $('piece-name').textContent=g?'Group · '+g.ids.length+' pieces':piece.shape[0].toUpperCase()+piece.shape.slice(1);

 }
 $('group-hint').hidden=!groupDraft;$('group-edit-hint').hidden=!editingGroupId;
 if(groupDraft){$('group-hint-text').textContent=groupDraft.size+' piece'+(groupDraft.size===1?'':'s')+' selected';$('confirm-group').disabled=groupDraft.size<2}
  $('group-action').querySelector('.action-label').textContent=g?'Split':'Join';$('group-action').setAttribute('aria-label',g?'Ungroup':'Join pieces');
 $('group-action').hidden=!!editingGroupId||advancedActions;$('edit-group').hidden=!g||advancedActions;$('save-object').hidden=!g||advancedActions;
 for(const id of ['rotate-piece','flip-piece','copy-piece','delete-piece'])$(id).hidden=!!g||advancedActions;
 for(const id of ['lift-piece','lower-piece'])$(id).hidden=!advancedActions;
 $('more-actions').querySelector('span').textContent=advancedActions?'Back':'More';
 $('more-actions').setAttribute('aria-label',advancedActions?'Back to object actions':'More object actions');
 $('undo').disabled=!editor.canUndo();$('redo').disabled=!editor.canRedo();
 $('snap').setAttribute('aria-pressed',String(snapping));
 for(const button of document.querySelectorAll('[data-shape]'))button.setAttribute('aria-pressed',String(button.dataset.shape===placing));
 for(const button of document.querySelectorAll('[data-color]')){button.style.setProperty('--swatch',(brush?drawSwatches:swatches)[button.dataset.color]);button.setAttribute('aria-pressed',String(brush?brushTint==null&&button.dataset.color===brushColor:(piece?piece.tint:tint)==null&&button.dataset.color===(piece?.color??color)))}
 for(const button of document.querySelectorAll('[data-material]'))button.setAttribute('aria-pressed',String(button.dataset.material===(piece?.material??material)));
 $('custom-color').value=brush?(brushTint??drawSwatches[brushColor]):((piece?piece.tint:tint)??swatches[piece?.color??color]);
 canvas.setAttribute('aria-label','3D workbench, '+editor.snapshot().pieces.length+' pieces');
 refresh();
}
function edit(command){
 try{editor.dispatch(command);persist();clearFeedback();updateEditor();return true}catch(error){showFeedback(error.message);return false}
}
function choose(id){if(selected!==id){menuOpen=false;advancedActions=false}if(editingGroupId&&groupOf(id)?.id!==editingGroupId)editingGroupId=null;selected=id;placing=null;placingObject=null;snapCue=null;proposedSnap=null;blockedCue=null;ghostValid=false;ghost=null;editPreview=null;moveCandidate=null;if(id){setTray(false);$('intro').hidden=true}updateEditor()}
function setTray(open){$('piece-tray').hidden=!open;$('pieces-toggle').setAttribute('aria-expanded',String(open))}
function setPaint(open){$('paint-panel').hidden=!open;if(!open){textureOpen=false;brush=false;cancelStroke()}}
function setCameraTools(open){$('camera-advanced').hidden=!open;$('camera-tools-toggle').setAttribute('aria-expanded',String(open))}
$('camera-tools-toggle').onclick=()=>{const open=$('camera-advanced').hidden;setCameraTools(open);if(open){setTray(false);setPaint(false);brush=false;cancelStroke();menuOpen=false;updateEditor()}};
function selectAt(x,y){
 ensurePickGeometry();const seen=new Set();const ids=(adapter?.pickStack(x,y)??[]).filter(id=>{const g=groupOf(id),key=g&&g.id!==editingGroupId?g.id:id;if(seen.has(key))return false;seen.add(key);return true});
 if(!ids.length){lastPick=null;choose(null);return}
 const same=lastPick&&Math.hypot(x-lastPick.x,y-lastPick.y)<14&&ids.length===lastPick.ids.length&&ids.every(id=>lastPick.ids.includes(id));
 // Keep the first tap's stable order if a slight fingertip shift changes ray depth ties.
 const order=same?lastPick.ids:ids,i=same?(lastPick.i+1)%order.length:0;
 lastPick={x,y,ids:order,i};choose(order[i]);
}
$('cycle-piece').onclick=()=>{if(lastPick?.ids.length>1){lastPick.i=(lastPick.i+1)%lastPick.ids.length;choose(lastPick.ids[lastPick.i])}};
$('object-menu').onclick=()=>{menuOpen=!menuOpen;advancedActions=false;setTray(false);setPaint(false);updateEditor()};
$('more-actions').onclick=()=>{advancedActions=!advancedActions;updateEditor()};

function clearFeedback(){clearTimeout(feedbackTimer);$('edit-feedback').hidden=true}
function showFeedback(message){
 const box=$('edit-feedback');box.textContent=/enclose|overlap|intersect|collision/i.test(message)?'Pieces need a clear space beside or on top':/floor|ground/i.test(message)?'Keep pieces above the floor':message;box.hidden=false;
 clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>box.hidden=true,1800);
}
function updatePlacementHint(reason){
 const chip=$('placement-hint');chip.hidden=!isPlacing();if(!isPlacing())return;
 const name=placingObject?placingObject.name:placing[0].toUpperCase()+placing.slice(1),valid=ghostValid;
 if(placing==='door'){$('placement-text').textContent=valid?'Release to make a room':'Tap a solid block’s side for a room';chip.dataset.ready=String(valid);return}
 $('placement-text').textContent=valid?(snapCue?(pointers.size?'Snapped · Release to place ':'Snapped · Tap to place '):(pointers.size?'Release to place ':'Tap to place '))+name:reason==='blocked'?'Choose a clear spot':reason==='outside'?'Move to a surface':'Tap to place '+name;
 chip.dataset.ready=String(valid);
}
$('cancel-placement').onclick=()=>{clearFeedback();choose(null)};
function positionFrom(piece,x,y,exclude=null){
 const hit=adapter?.hitTest(x,y,exclude);
 return hit?snapPlacement(piece,hit,snapping):null;
}
function announceSnap(cue){
 if(!snapEngagement.update(cue,performance.now()))return;
 pulseCue=cue;clearTimeout(pulseTimer);
 const mark=$('snap-cue');mark.classList.remove('snap-burst');void mark.offsetWidth;mark.classList.add('snap-burst');
 snapSound.click(!!cue.assisted);
 pulseTimer=setTimeout(()=>{pulseCue=null;mark.classList.remove('snap-burst');repaint()},650);
}
function positionSnapCue(){
 if(!snapCue)snapEngagement.update(null,performance.now());
 const cue=$('snap-cue'),active=blockedCue??pulseCue??snapCue,point=active&&adapter?adapter.projectPoint(active.point):null;
 cue.hidden=!point;cue.dataset.blocked=String(!!blockedCue);cue.dataset.magnet=String(!!active?.assisted&&!blockedCue);
 cue.textContent=blockedCue?'×':active?.assisted?'✦':'✓';$('snap').dataset.contact=String(!!snapCue&&!blockedCue);
 if(point){cue.style.left=point.x+'px';cue.style.top=point.y+'px'}
}
function assistedPosition(doc,piece,hit,excludeId=null){
 const result=assistPlacement(doc,piece,hit,snapping,excludeId);
 proposedSnap=(result.contact||result.assisted)?{point:result.contactPoint??hit.point,targetId:result.targetId,kind:result.kind,normal:result.contactNormal??hit.normal,assisted:result.assisted}:null;
 return result.position
}
function placementCommand(x,y){
 ensurePickGeometry();proposedSnap=null;const hit=adapter?.hitTest(x,y);placementHit=hit;if(!hit)return null;
 if(placingObject)return {type:'insert-object',model:placingObject.model,position:snapObjectPlacement(placingObject.model,hit,snapping)};
 if(placing==='door'){
  const axis=Math.abs(hit.normal[0])>Math.abs(hit.normal[2])?0:2;
  if(!hit.id||Math.abs(hit.normal[axis])<.92)return null;
  proposedSnap={point:hit.point,targetId:hit.id,kind:'door',normal:hit.normal,assisted:true};
  return {type:'hollow-room',id:hit.id,axis,sign:Math.sign(hit.normal[axis])};
 }
 if(placing){const piece=makePiece(placing,color,material,tint);return {type:'add',...piece,position:assistedPosition(editor.snapshot(),piece,hit)}}
 return null
}
function previewPlacement(x,y){
 const command=placementCommand(x,y);ghost=null;ghostValid=false;snapCue=null;blockedCue=null;
 if(command){
  try{
   const original=editor.snapshot(),proposed=applyCommand(original,command);
   const additions=proposed.pieces.slice(original.pieces.length);ghost=command.type==='hollow-room'?null:placingObject?additions:additions[0];ghostValid=true;snapCue=proposedSnap;announceSnap(snapCue);
   clearFeedback();
  }catch(error){
   showFeedback(error.message);blockedCue=placementHit?{point:placementHit.point}:null;
   if(command.type==='add')ghost={...command,invalid:true};
   else if(command.type==='insert-object'){
    const anchor=objectAnchor(command.model);
    ghost=command.model.pieces.map(p=>({...p,position:p.position.map((v,i)=>v-anchor[i]+command.position[i]),invalid:true}))
   }
  }
 }
 updatePlacementHint(command?'blocked':'outside');repaint()
}
$('pieces-toggle').onclick=()=>{
 const open=$('piece-tray').hidden;setTray(open);if(open){look=false;clearGroupMode();setPaint(false);setCameraTools(false);menuOpen=false;brush=false;cancelStroke();selected=null;placing=null;placingObject=null;ghost=null;ghostValid=false;snapCue=null;blockedCue=null}
 $('intro').hidden=true;updateEditor();
};
// A shape can be tapped as before, or picked up from the tray and dropped
// onto the workbench. Both use the same real placement preview and command.
let trayDrag=null,suppressShapeClick=false;
function beginShapePlacement(shape,toggle=true){
 look=false;clearGroupMode();placingObject=null;placing=toggle&&placing===shape?null:shape;selected=null;ghost=null;ghostValid=false;snapCue=null;blockedCue=null;pan=false;brush=false;cancelStroke();menuOpen=false;setTray(false);setPaint(false);
 if(placing)$('intro').hidden=true;updateEditor();
}
function stageDrop(x,y){return document.elementFromPoint(x,y)===canvas}
for(const b of document.querySelectorAll('[data-shape]')){
 b.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointers.size>0)return;
  suppressShapeClick=false;trayDrag={id:e.pointerId,x:e.clientX,y:e.clientY,shape:b.dataset.shape};
  b.setPointerCapture(e.pointerId);
 });
 b.addEventListener('pointermove',e=>{
  if(trayDrag?.id!==e.pointerId||pointers.size>0||Math.hypot(e.clientX-trayDrag.x,e.clientY-trayDrag.y)<10)return;
  const {shape}=trayDrag;trayDrag=null;suppressShapeClick=true;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,button:0,hitId:null,move:false,fromTray:true});
  multi=false;beginShapePlacement(shape,false);previewPlacement(e.clientX,e.clientY);
 });
 const stop=e=>{if(trayDrag?.id===e.pointerId)trayDrag=null};
 b.addEventListener('pointerup',stop);b.addEventListener('pointercancel',stop);b.addEventListener('lostpointercapture',stop);
 b.onclick=()=>{if(suppressShapeClick){suppressShapeClick=false;return}beginShapePlacement(b.dataset.shape)};
}
for(const key of PALETTE){
 const b=document.createElement('button');b.dataset.color=key;b.title=key[0].toUpperCase()+key.slice(1);
 b.setAttribute('aria-label','Paint '+key);b.style.setProperty('--swatch',swatches[key]);$('colors').appendChild(b);
 b.onclick=()=>{if(brush){brushColor=key;brushTint=null;updateEditor();return}color=key;tint=null;if(activeGroup())edit({type:'paint-many',ids:activeGroup().ids,color:key});else if(selectedPiece())edit({type:'paint',id:selected,color:key});else{if(ghost)ghost={...ghost,color,tint};updateEditor()}};
}
$('textures-toggle').onclick=()=>{textureOpen=!textureOpen;updateEditor()};
for(const b of document.querySelectorAll('[data-material]'))b.onclick=()=>{
 material=b.dataset.material;if(selectedPiece())edit({type:'finish',id:selected,material});else{if(ghost)ghost={...ghost,material};updateEditor()}
};
$('custom-color').addEventListener('change',()=>{
 if(brush){brushTint=$('custom-color').value;updateEditor();return}tint=$('custom-color').value;if(activeGroup())edit({type:'paint-many',ids:activeGroup().ids,tint});else if(selectedPiece())edit({type:'paint',id:selected,tint});else{if(ghost)ghost={...ghost,tint};updateEditor()}
});
$('snap').onclick=()=>{snapping=!snapping;ghost=null;ghostValid=false;snapCue=null;blockedCue=null;updateEditor()};
$('undo').onclick=()=>{editor.undo();persist();ghost=null;ghostValid=false;snapCue=null;blockedCue=null;updateEditor()};
$('redo').onclick=()=>{editor.redo();persist();ghost=null;ghostValid=false;snapCue=null;blockedCue=null;updateEditor()};
$('deselect').onclick=()=>choose(null);
$('rotate-piece').onclick=()=>{const p=selectedPiece();if(p)edit({type:'rotate',id:p.id,rotation:p.rotation+1})};
$('flip-piece').onclick=()=>{const p=selectedPiece();if(p){const tilt=(p.tilt+1)%4,position=[...p.position];position[1]+=halfExtents({...p,tilt})[1]-halfExtents(p)[1];edit({type:'rotate',id:p.id,tilt,position:clampPositionToFloor({...p,tilt},position)})}};
for(const [id,dy] of [['lift-piece',.25],['lower-piece',-.25]])$(id).onclick=()=>{const g=activeGroup(),p=selectedPiece();if(g){
 const members=editor.snapshot().pieces.filter(q=>g.ids.includes(q.id)),bottom=Math.min(...members.map(minimumY)),step=Math.max(dy,-bottom);
 if(Math.abs(step)>1e-8)edit({type:'move-group',id:g.id,delta:[0,step,0]});else showFeedback('Already on the floor')
 }else if(p){let position=[...p.position];position[1]+=dy;position=clampPositionToFloor(p,position);
 if(Math.abs(position[1]-p.position[1])>1e-8)edit({type:'move',id:p.id,position});else showFeedback('Already on the floor')
 }};
$('copy-piece').onclick=()=>{const p=selectedPiece();if(p){
 const position=[p.position[0]+2*halfExtents(p)[0],p.position[1],p.position[2]];
 if(edit({type:'add',shape:p.shape,color:p.color,material:p.material,tint:p.tint,art:p.art,size:p.size,rotation:p.rotation,tilt:p.tilt,position})){lastPick=null;choose(editor.snapshot().pieces.at(-1).id)}
}};
$('delete-piece').onclick=()=>{if(selected&&edit({type:'delete',id:selected})){lastPick=null;choose(null)}};
const handleGeometry=new Map(),ns='http://www.w3.org/2000/svg';
const axisColors=['#d05b64','#549968','#448fcb'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function placeButton(button,x,y){button.style.left=x+'px';button.style.top=y+'px'}
function positionHandles(){
 const piece=projectedPiece(),overlay=$('resize-handles'),lines=$('handle-lines'),doc=editPreview??editor.snapshot(),g=activeGroup(doc);
 if(!piece||brush||isPlacing()||groupDraft||!$('paint-panel').hidden||!adapter){overlay.hidden=true;$('edit-panel').hidden=true;lines.replaceChildren();return}
 const data=g?[]:adapter.projectHandles(piece);if(!g&&data.length!==3){overlay.hidden=true;return}
 const center=g?adapter.projectPoint(groupAnchor(doc,g.id)):data[0].origin;if(!center){overlay.hidden=true;return}
 if(center.x<-25||center.x>innerWidth+25||center.y<22||center.y>innerHeight-22){overlay.hidden=true;return}
 overlay.hidden=false;lines.replaceChildren();handleGeometry.clear();
 for(const b of overlay.querySelectorAll('[data-axis]'))b.hidden=!!g;
 const placed=[];
 for(const h of data){
  const b=overlay.querySelector('[data-axis="'+h.axis+'"]');
  let distance=Math.hypot(h.face.x-center.x,h.face.y-center.y);
  let offset=Math.max(52,distance+24);
  let dir=h.direction,x=center.x+dir.x*offset,y=center.y+dir.y*offset;
  // Spread coincident projected handles, especially during free-view end-on angles.
  for(let attempt=0;attempt<4&&placed.some(q=>Math.hypot(q.x-x,q.y-y)<43);attempt++){offset+=24;x=center.x+dir.x*offset;y=center.y+dir.y*offset}
  x=clamp(x,25,innerWidth-25);y=clamp(y,100,innerHeight-75);
  placed.push({x,y});placeButton(b,x,y);b.style.setProperty('--angle',Math.atan2(dir.y,dir.x)+'rad');b.hidden=menuOpen;
  handleGeometry.set(h.axis,h);
  const line=document.createElementNS(ns,'line');line.setAttribute('x1',String(h.face.x));line.setAttribute('y1',String(h.face.y));line.setAttribute('x2',String(x));line.setAttribute('y2',String(y));line.setAttribute('stroke',axisColors[h.axis]);line.setAttribute('opacity','.8');if(!menuOpen)lines.appendChild(line);
 }
 const bounds=adapter.projectBounds(g?g.ids:piece.id)??{left:center.x-8,right:center.x+8,top:center.y-8,bottom:center.y+8};
 const arrow=$('vertical-move'),anchor=g?groupAnchor(doc,g.id):piece.position;
 const next=adapter.projectPoint([anchor[0],anchor[1]+1,anchor[2]]),pixelsPerUnit=Math.max(12,Math.abs((next?.y??center.y-24)-center.y));
 verticalGeometry={pixelsPerUnit};
 // The arrow is a direct manipulation handle, not a floating action menu.
 // Keep its visible linkage to the object and avoid the resize hit targets.
 const face={x:center.x,y:bounds.top};
 const viewport={left:5,top:88,right:innerWidth-5,bottom:innerHeight-65};
 const chrome=[...document.querySelectorAll('.top,.orientation,footer,.piece-row,.toolbar,.piece-tray,.camera-advanced,#edit-panel')].filter(el=>!el.hidden&&el.getClientRects().length).map(el=>el.getBoundingClientRect());
 const layout=layoutActions({object:bounds,viewport,count:1,occupied:[...chrome,...placed]});
 let spot={x:clamp(center.x,25,innerWidth-25),y:bounds.top-29};
 if(spot.y<112||placed.some(q=>Math.hypot(q.x-spot.x,q.y-spot.y)<47))spot=layout.positions[0]??{x:clamp(bounds.right+27,25,innerWidth-25),y:clamp(center.y,112,innerHeight-72)};
 if(verticalDrag)spot=verticalDrag.spot; // captured finger stays attached to its initial handle
 placeButton(arrow,spot.x,spot.y);arrow.hidden=menuOpen;
 if(!menuOpen){const line=document.createElementNS(ns,'line');line.setAttribute('x1',String(face.x));line.setAttribute('y1',String(face.y));line.setAttribute('x2',String(spot.x));line.setAttribute('y2',String(spot.y));line.setAttribute('stroke','#3678ad');line.setAttribute('stroke-dasharray','3 4');line.setAttribute('opacity','.75');lines.appendChild(line)}
 // A second direct manipulation handle slides the selected object on
 // its original horizontal plane even through an occupied camera view.
 const slide=$('horizontal-move');
 const floor=adapter.projectPoint([anchor[0],0,anchor[2]])??center;
 let slideSpot={x:clamp(floor.x,25,innerWidth-25),y:clamp(Math.max(floor.y,bounds.bottom+29),112,innerHeight-75)};
 if(placed.some(q=>Math.hypot(q.x-slideSpot.x,q.y-slideSpot.y)<47)||Math.hypot(spot.x-slideSpot.x,spot.y-slideSpot.y)<47||chrome.some(r=>r.left-22<slideSpot.x&&r.right+22>slideSpot.x&&r.top-22<slideSpot.y&&r.bottom+22>slideSpot.y)){
  const slideLayout=layoutActions({object:bounds,viewport,count:1,occupied:[...chrome,...placed,{x:spot.x,y:spot.y}]});
  slideSpot=slideLayout.positions[0]??{x:clamp(bounds.left-28,25,innerWidth-25),y:clamp(center.y,112,innerHeight-75)};
 }
 if(slideDrag)slideSpot=slideDrag.spot;
 placeButton(slide,slideSpot.x,slideSpot.y);slide.hidden=menuOpen;
 if(!menuOpen){const line=document.createElementNS(ns,'line');line.setAttribute('x1',String(floor.x));line.setAttribute('y1',String(floor.y));line.setAttribute('x2',String(slideSpot.x));line.setAttribute('y2',String(slideSpot.y));line.setAttribute('stroke','#49798a');line.setAttribute('stroke-dasharray','3 4');line.setAttribute('opacity','.7');lines.appendChild(line)}
 if(menuOpen){$('edit-panel').hidden=false;$('edit-panel').dataset.layout='strip'}

}
const liftHandle=$('vertical-move');
liftHandle.addEventListener('pointerdown',e=>{
 const piece=selectedPiece(),group=activeGroup();if(!piece||!verticalGeometry)return;
 const doc=editor.snapshot(),ids=group?group.ids:[piece.id],rect=liftHandle.getBoundingClientRect();
 e.stopPropagation();liftHandle.setPointerCapture(e.pointerId);
 verticalDrag={id:e.pointerId,doc,piece,group,range:verticalMoveRange(doc,ids),y:e.clientY,pixelsPerUnit:verticalGeometry.pixelsPerUnit,delta:0,command:null,spot:{x:rect.x+rect.width/2,y:rect.y+rect.height/2}};
 liftHandle.dataset.dragging='true';clearFeedback();repaint();
});
liftHandle.addEventListener('pointermove',e=>{
 const drag=verticalDrag;if(!drag||drag.id!==e.pointerId)return;
 const desired=(drag.y-e.clientY)/drag.pixelsPerUnit,dy=verticalMoveDelta(drag.range,desired,snapping);
 const cmd=drag.group?{type:'move-group',id:drag.group.id,delta:[0,dy,0]}:{type:'move',id:drag.piece.id,position:[drag.piece.position[0],drag.piece.position[1]+dy,drag.piece.position[2]]};
 try{const proposed=Math.abs(dy)<1e-8?drag.doc:applyCommand(drag.doc,cmd);drag.delta=dy;drag.command=cmd;editPreview=proposed;repaint()}catch(error){showFeedback(error.message)}
});
function finishLift(e,commit){
 const drag=verticalDrag;if(!drag||drag.id!==e.pointerId)return;
 verticalDrag=null;editPreview=null;delete liftHandle.dataset.dragging;
 if(commit&&Math.abs(drag.delta)>1e-8&&drag.command)edit(drag.command);else updateEditor();
}
liftHandle.addEventListener('pointerup',e=>finishLift(e,true));
liftHandle.addEventListener('pointercancel',e=>finishLift(e,false));
liftHandle.addEventListener('lostpointercapture',e=>finishLift(e,false));
liftHandle.addEventListener('keydown',e=>{
 if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();
 const piece=selectedPiece(),g=activeGroup();if(!piece)return;
 const dy=verticalMoveDelta(verticalMoveRange(editor.snapshot(),g?g.ids:[piece.id]),e.key==='ArrowUp'?.25:-.25,snapping);
 if(Math.abs(dy)<1e-8)return;
 edit(g?{type:'move-group',id:g.id,delta:[0,dy,0]}:{type:'move',id:piece.id,position:[piece.position[0],piece.position[1]+dy,piece.position[2]]})
});

const slideHandle=$('horizontal-move');
slideHandle.addEventListener('pointerdown',e=>{
 const piece=selectedPiece(),group=activeGroup();if(!piece||!adapter)return;
 ensurePickGeometry();const doc=editor.snapshot(),anchor=group?groupAnchor(doc,group.id):piece.position;
 const start=adapter.planePoint(e.clientX,e.clientY,anchor[1]);if(!start)return;
 const rect=slideHandle.getBoundingClientRect();
 e.stopPropagation();slideHandle.setPointerCapture(e.pointerId);
 slideDrag={id:e.pointerId,doc,piece,group,anchor,start,command:null,spot:{x:rect.x+rect.width/2,y:rect.y+rect.height/2}};
 slideHandle.dataset.dragging='true';clearFeedback();repaint();
});
slideHandle.addEventListener('pointermove',e=>{
 const d=slideDrag;if(!d||d.id!==e.pointerId)return;
 const point=adapter.planePoint(e.clientX,e.clientY,d.anchor[1]);if(!point)return;
 const x=d.anchor[0]+point[0]-d.start[0],z=d.anchor[2]+point[2]-d.start[2],grid=v=>snapping?Math.round(v/.25)*.25:v;
 let command;
 if(d.group){proposedSnap=null;command={type:'move-group',id:d.group.id,position:[grid(x),d.anchor[1],grid(z)]}}
 else{
  proposedSnap=null;const p=d.piece;
  const pos=assistedPosition(d.doc,p,{id:null,point:[x,minimumY(p),z],normal:[0,1,0]},p.id);
  command={type:'move',id:p.id,position:[pos[0],p.position[1],pos[2]]};
 }
 try{editPreview=applyCommand(d.doc,command);d.command=command;clearFeedback();snapCue=proposedSnap;announceSnap(snapCue);repaint()}catch(error){snapCue=null;showFeedback(error.message)}
});
function finishSlide(e,commit){
 const d=slideDrag;if(!d||d.id!==e.pointerId)return;
 slideDrag=null;editPreview=null;snapCue=null;proposedSnap=null;delete slideHandle.dataset.dragging;
 if(commit&&d.command&&d.command.position.some((v,i)=>Math.abs(v-d.anchor[i])>1e-8))edit(d.command);else updateEditor();
}
slideHandle.addEventListener('pointerup',e=>finishSlide(e,true));
slideHandle.addEventListener('pointercancel',e=>finishSlide(e,false));
slideHandle.addEventListener('lostpointercapture',e=>finishSlide(e,false));

for(const button of document.querySelectorAll('[data-axis]')){
 button.addEventListener('pointerdown',e=>{
  const piece=selectedPiece(),axis=Number(button.dataset.axis),h=handleGeometry.get(axis);if(!piece||!h)return;
  e.stopPropagation();button.setPointerCapture(e.pointerId);resizeDrag={id:e.pointerId,piece,axis,h,x:e.clientX,y:e.clientY,target:null};menuOpen=false;updateEditor();
 });
 button.addEventListener('pointermove',e=>{
  if(resizeDrag?.id!==e.pointerId)return;
  const {piece,axis,h,x,y}=resizeDrag,delta=((e.clientX-x)*h.direction.x+(e.clientY-y)*h.direction.y)/h.pixelsPerUnit;
  const next=resizeFromFace(piece,axis,delta,snapping);
  try{const proposed=applyCommand(editor.snapshot(),{type:'resize',id:piece.id,...next});resizeDrag.target=next;editPreview=proposed;clearFeedback();repaint()}catch(error){showFeedback(error.message)}
 });
 function finishResize(e,commit){
  if(resizeDrag?.id!==e.pointerId)return;
  const {piece,target}=resizeDrag;resizeDrag=null;editPreview=null;
  if(commit&&target&&target.size.some((v,i)=>v!==piece.size[i]))edit({type:'resize',id:piece.id,...target});else updateEditor();
 }
 button.addEventListener('pointerup',e=>finishResize(e,true));
 button.addEventListener('pointercancel',e=>finishResize(e,false));
 button.addEventListener('lostpointercapture',e=>finishResize(e,false));
 button.addEventListener('keydown',e=>{
  const piece=selectedPiece();if(!piece||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();const axis=Number(button.dataset.axis),delta=['ArrowRight','ArrowUp'].includes(e.key)?.125:-.125;
  edit({type:'resize',id:piece.id,...resizeFromFace(piece,axis,delta,true)});
 });
}
$('paint-tool').onclick=()=>{
 if(placing==='door'){showFeedback('Make the room before painting it.');return}
 if(placingObject){showFeedback('Place your object before painting it');return}
 const opening=$('paint-panel').hidden;setPaint(opening);
 if(opening){
  look=false;groupDraft=null;
  const piece=selectedPiece();if(piece){color=piece.color;tint=piece.tint;material=piece.material}
  brush=!piece&&!placing;pan=false;setTray(false);setCameraTools(false);menuOpen=false;cancelStroke();
 }
 $('intro').hidden=true;updateEditor();
};
$('brush-mode').onclick=()=>{
 brush=!brush;textureOpen=false;cancelStroke();if(brush){clearGroupMode();selected=null;lastPick=null;menuOpen=false}
 pan=false;updateEditor();
};
function cancelStroke(){stroke=null;strokePreview=null;repaint()}
for(const button of document.querySelectorAll('[data-brush-width]'))button.onclick=()=>{brushWidth=Number(button.dataset.brushWidth);updateEditor()};
function beginStroke(x,y){
 stroke={base:editor.snapshot(),segments:[],last:null,color:brushTint??drawSwatches[brushColor],width:brushWidth};
 addStroke(x,y)
}
function addStroke(x,y){
 if(!stroke)return;
 const hit=adapter?.hitTest(x,y),sample=hit?.surface;
 if(!hit?.id||!sample){stroke.last=null;return}
 let segment=stroke.last,created=false;
 if(!segment||segment.id!==hit.id||segment.face!==sample.face||segment.points.length>=2048){
  segment={id:hit.id,face:sample.face,color:stroke.color,width:stroke.width,points:[]};stroke.segments.push(segment);created=true
 }
 const point=[sample.u,sample.v],last=segment.points.at(-1);
 if(last&&Math.hypot(point[0]-last[0],point[1]-last[1])<3)return;
 segment.points.push(point);stroke.last=segment;
 try{strokePreview=applyCommand(stroke.base,{type:'draw-stroke',segments:stroke.segments});repaint()}
 catch(error){segment.points.pop();if(created){stroke.segments.pop();stroke.last=null}showFeedback(error.message)}
}
function strokeSegment(x0,y0,x1,y1){
 if(!stroke)return;
 const n=Math.max(1,Math.min(32,Math.ceil(Math.hypot(x1-x0,y1-y0)/5)));
 for(let i=1;i<=n;i++)addStroke(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n)
}
function endStroke(x,y){
 if(!stroke)return;addStroke(x,y);
 const segments=stroke.segments.filter(s=>s.points.length),command={type:'draw-stroke',segments};cancelStroke();
 if(segments.length)edit(command);else updateEditor()
}
const pointers=new Map();let multi=false;
function dimensions(){return {w:Math.max(1,canvas.clientWidth),h:Math.max(1,canvas.clientHeight)}}
function translate(dx,dy){const {w,h}=dimensions();let u=cameraFrame(view,w/h).verticalSpan/h;apply({type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))})}
function measure(){const [a,b]=pointers.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}}
canvas.addEventListener('pointerdown',e=>{
 if(!$('project-card').hidden)showProjects(false);ensurePickGeometry();
 if(e.pointerType==='mouse'&&e.button!==0&&e.button!==1&&e.button!==2)return;
 canvas.setPointerCapture(e.pointerId);
 let hit=isPlacing()||pan||look||brush||e.shiftKey||e.button!==0?null:adapter?.hitTest(e.clientX,e.clientY);
 const stack=hit?.id?adapter.pickStack(e.clientX,e.clientY):[];const hitId=stack.includes(selected)?selected:hit?.id??null;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,button:e.button,hitId,move:false});
 if(pointers.size===1){multi=false;
  if(brush&&!pan&&e.button===0)beginStroke(e.clientX,e.clientY);
  else if(isPlacing())previewPlacement(e.clientX,e.clientY);
  else if(hitId&&selected!==hitId&&!groupDraft)choose(hitId);
 }else{multi=true;ghost=null;ghostValid=false;snapCue=null;blockedCue=null;editPreview=null;moveCandidate=null;cancelStroke();repaint()}
});
canvas.addEventListener('pointermove',e=>{
 let old=pointers.get(e.pointerId);
 if(!old){if(isPlacing()&&e.pointerType==='mouse')previewPlacement(e.clientX,e.clientY);return}
 const pt={...old,x:e.clientX,y:e.clientY},dx=pt.x-old.x,dy=pt.y-old.y;
 if(pointers.size===2){const before=measure();pointers.set(e.pointerId,pt);const after=measure();translate(after.x-before.x,after.y-before.y);if(before.d>2&&after.d>2)apply({type:'zoom',factor:after.d/before.d});return}
 pointers.set(e.pointerId,pt);if(pointers.size!==1||multi||(groupDraft&&!pan))return;
 if(look&&view.mode==='free'&&!pan){apply({type:'orbit',yaw:-dx*.008,pitch:dy*.006});return}
 if(brush&&!pan){strokeSegment(old.x,old.y,pt.x,pt.y);return}
 if(isPlacing()&&!pan){previewPlacement(e.clientX,e.clientY);return}
 if(old.hitId&&!pan&&!e.shiftKey&&old.button===0){
  if(Math.hypot(pt.x-pt.startX,pt.y-pt.startY)>5||old.move){pt.move=true;const p=selectedPiece(),g=activeGroup();if(p){
   const doc=editor.snapshot(),hit=adapter?.hitTest(pt.x,pt.y,g?new Set(g.ids):p.id);
   if(hit){
    proposedSnap=null;const command=g?{type:'move-group',id:g.id,position:snapGroupPlacement(doc,g.id,hit,snapping)}:{type:'move',id:p.id,position:assistedPosition(doc,p,hit,p.id)};
    try{const proposed=applyCommand(doc,command);moveCandidate=command;editPreview=proposed;snapCue=proposedSnap;blockedCue=null;announceSnap(snapCue);clearFeedback();menuOpen=false;$('edit-panel').hidden=true;repaint()}catch(error){snapCue=null;blockedCue={point:hit.point};showFeedback(error.message);repaint()}
   }
  }}
  return;
 }
 if(pan||e.shiftKey||old.button!==0)translate(dx,dy);
 else if(view.mode==='free')apply({type:'orbit',yaw:-dx*.008,pitch:dy*.006});

});
function end(e,cancelled=false){
 if(!pointers.has(e.pointerId))return;
 const p=pointers.get(e.pointerId);
 if(!cancelled&&pointers.size===1&&!multi&&!pan&&!look&&p.button===0){
  if(groupDraft){if(Math.hypot(p.x-p.startX,p.y-p.startY)<8)toggleDraftAt(e.clientX,e.clientY)}
  else if(brush){endStroke(e.clientX,e.clientY);}
  else if(isPlacing()){
   const command=stageDrop(e.clientX,e.clientY)?placementCommand(e.clientX,e.clientY):null,before=editor.snapshot().pieces.length,firstId='p'+editor.snapshot().nextId;
   ghost=null;ghostValid=false;blockedCue=null;if(command&&edit(command)){announceSnap(proposedSnap);lastPick=null;choose(command.type==='hollow-room'?firstId:editor.snapshot().pieces[before].id)}else if(p.fromTray&&!stageDrop(e.clientX,e.clientY)){choose(null);setTray(true);updateEditor()}else{updatePlacementHint(command?'blocked':'outside');repaint()};
  }else if(p.hitId&&p.move){const command=moveCandidate;moveCandidate=null;editPreview=null;snapCue=null;blockedCue=null;lastPick=null;if(command)edit(command);else updateEditor();}
  else if(p.hitId)selectAt(e.clientX,e.clientY);

  else if(!p.hitId&&Math.hypot(p.x-p.startX,p.y-p.startY)<6)choose(null);
 }
 pointers.delete(e.pointerId);
 if(!pointers.size){multi=false;if(cancelled){ghost=null;editPreview=null;moveCandidate=null;snapCue=null;blockedCue=null;ghostValid=false;cancelStroke();if(p.fromTray){choose(null);setTray(true);updateEditor()}else{updatePlacementHint();repaint()}}}
}
canvas.addEventListener('pointerup',e=>end(e));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
canvas.addEventListener('pointerleave',()=>{if(isPlacing()&&!pointers.size){ghost=null;snapCue=null;blockedCue=null;ghostValid=false;updatePlacementHint();repaint()}});
canvas.addEventListener('wheel',e=>{e.preventDefault();apply({type:'zoom',factor:Math.exp(-e.deltaY*.0015)})},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{
 if(e.target instanceof HTMLButtonElement)return;
 const commands={ArrowLeft:{type:'turn',steps:-1},ArrowRight:{type:'turn',steps:1},ArrowUp:{type:'pan',right:0,back:-.5},ArrowDown:{type:'pan',right:0,back:.5},'+':{type:'zoom',factor:1.22},'=':{type:'zoom',factor:1.22},'-':{type:'zoom',factor:1/1.22},Home:{type:'reset'}};
 let c=commands[e.key];if(c){e.preventDefault();apply(c)}
 if(e.key==='Escape'){showProjects(false);help(false);clearGroupMode();setPaint(false);brush=false;cancelStroke();lastPick=null;choose(null)}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)editor.redo();else editor.undo();persist();ghost=null;ghostValid=false;snapCue=null;blockedCue=null;updateEditor()}
});
new ResizeObserver(repaint).observe(canvas);
updateSaveStatus();updateEditor();
cloud=createWorkshopCloud({readBody:()=>encodeProjectFile(projectName,editor.snapshot()),hasLocalPieces:()=>editor.snapshot().pieces.length>0,
 applyRemote:project=>switchProject(project),legacyMetaMigration:migratedLegacy,onState:renderCloudState,onNotice:message=>projectMessage(message)});
cloud.init();
