import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/controls/OrbitControls.js';

const viewport = document.querySelector('#viewport');
const tree = document.querySelector('#objectTree');
const properties = document.querySelector('#properties');
const toastEl = document.querySelector('#toast');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9eb7ce);
scene.fog = new THREE.Fog(0x9eb7ce, 35, 100);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 300);
camera.position.set(10, 9, 13);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * .49;
scene.add(new THREE.HemisphereLight(0xffffff, 0x657080, 2));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(8,16,10); sun.castShadow=true; scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(200,200), new THREE.MeshStandardMaterial({color:0x647b60,roughness:1}));
ground.rotation.x=-Math.PI/2; ground.position.y=-.08; ground.receiveShadow=true; scene.add(ground);
const grid = new THREE.GridHelper(100,100,0x65758a,0x8392a3); grid.position.y=-.065; scene.add(grid);
const objects = [];
let selected = null, activeTool = 'select', playing = false;
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
const keys = new Set();

function toast(msg){toastEl.textContent=msg;toastEl.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>toastEl.classList.remove('show'),2100)}
function uniqueName(prefix){let n=1;while(objects.some(o=>o.name===`${prefix}${n}`))n++;return `${prefix}${n}`}
function addPart(type='Part', pos={x:0,y:1,z:0}, size={x:4,y:2,z:4}, color='#8b78d8'){
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x,size.y,size.z),new THREE.MeshStandardMaterial({color,roughness:.72}));
  mesh.position.set(pos.x,pos.y,pos.z);mesh.castShadow=true;mesh.receiveShadow=true;
  mesh.name=uniqueName(type);mesh.userData.kind=type;scene.add(mesh);objects.push(mesh);select(mesh);renderTree();return mesh;
}
function select(obj){selected=obj;renderTree();renderProperties()}
function renderTree(){
  tree.innerHTML='';
  const root=document.createElement('div');root.className='tree-row';root.innerHTML='<span class="tree-icon">▾</span><strong>Workspace</strong>';tree.append(root);
  for(const obj of objects){
    const row=document.createElement('div');row.className='tree-row'+(obj===selected?' selected':'');row.style.paddingLeft='25px';
    row.innerHTML=`<span class="tree-icon">${obj.userData.kind==='Spawn'?'◎':'◈'}</span><span></span>`;
    row.lastElementChild.textContent=obj.name;row.onclick=()=>select(obj);tree.append(row);
  }
}
function field(label,key,val,step='0.1',type='number'){
 const wrap=document.createElement('label');wrap.className='field';const l=document.createElement('span');l.textContent=label;
 const input=document.createElement('input');input.type=type;input.value=val;if(type==='number')input.step=step;
 input.addEventListener('change',()=>{if(!selected)return;const v=type==='color'?input.value:Number(input.value);if(key==='color')selected.material.color.set(v);else{const [group,axis]=key.split('.');selected[group][axis]=v;}});
 wrap.append(l,input);return wrap;
}
function renderProperties(){
 properties.innerHTML='';
 if(!selected){properties.innerHTML='<p class="empty">Sélectionne un objet dans la scène ou l’Explorer.</p>';return}
 const title=document.createElement('h3');title.className='prop-title';title.textContent=selected.name;properties.append(title);
 const p=document.createElement('div');p.className='prop-group';p.textContent='Transform';properties.append(p);
 for(const axis of ['x','y','z'])properties.append(field(`Position ${axis.toUpperCase()}`,`position.${axis}`,selected.position[axis]));
 for(const axis of ['x','y','z'])properties.append(field(`Size ${axis.toUpperCase()}`,`scale.${axis}`,selected.scale[axis]));
 const c=document.createElement('div');c.className='prop-group';c.textContent='Appearance';properties.append(c);
 properties.append(field('Color','color','#'+selected.material.color.getHexString(),'','color'));
}
function deleteSelected(){if(!selected)return;scene.remove(selected);objects.splice(objects.indexOf(selected),1);selected=null;renderTree();renderProperties();toast('Objet supprimé')}
function resize(){const w=viewport.clientWidth,h=viewport.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)}
new ResizeObserver(resize).observe(viewport);resize();

renderer.domElement.addEventListener('pointerdown',e=>{if(playing)return;const r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(objects);if(hits.length)select(hits[0].object)});
document.querySelector('#addPartBtn').onclick=()=>addPart();
document.querySelector('#addSpawnBtn').onclick=()=>{const s=addPart('Spawn',{x:0,y:.15,z:0},{x:5,y:.3,z:5},'#42b983');s.userData.kind='Spawn';renderTree()};
document.querySelector('#deleteBtn').onclick=deleteSelected;
document.querySelectorAll('.tool').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tool').forEach(x=>x.classList.remove('active'));b.classList.add('active');activeTool=b.dataset.tool;toast(`${b.textContent.trim()} : outil sélectionné`)});
function serialize(){return {format:'DemonStudio',version:1,objects:objects.map(o=>({name:o.name,kind:o.userData.kind,position:o.position.toArray(),scale:o.scale.toArray(),color:'#'+o.material.color.getHexString()}))}}
function save(){const blob=new Blob([JSON.stringify(serialize(),null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Experience.demonstudio';a.click();URL.revokeObjectURL(a.href);toast('Projet exporté')}
document.querySelector('#saveBtn').onclick=save;
document.querySelector('#openBtn').onclick=()=>document.querySelector('#fileInput').click();
document.querySelector('#fileInput').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(data.format!=='DemonStudio'||!Array.isArray(data.objects))throw Error('Format non reconnu');for(const o of [...objects])scene.remove(o);objects.length=0;selected=null;for(const o of data.objects){const v=addPart(o.kind||'Part',{x:o.position[0],y:o.position[1],z:o.position[2]},{x:4,y:2,z:4},o.color||'#8b78d8');v.name=o.name||v.name;v.scale.set(...o.scale); }renderTree();renderProperties();toast('Projet chargé')}catch(err){toast('Impossible de lire ce projet')}e.target.value=''};
const overlay=document.querySelector('#playOverlay');
function startPlay(){playing=true;controls.enabled=false;overlay.classList.remove('hidden');toast('Mode Play activé')}
function stopPlay(){playing=false;controls.enabled=true;overlay.classList.add('hidden');keys.clear();toast('Mode édition')}
document.querySelector('#playBtn').onclick=startPlay;document.querySelector('#stopPlayBtn').onclick=stopPlay;
window.addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(e.key==='Escape'&&playing)stopPlay()});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
document.querySelectorAll('[data-move]').forEach(b=>{let t;const start=()=>{keys.add(b.dataset.move);};const end=()=>keys.delete(b.dataset.move);b.addEventListener('pointerdown',start);['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,end))});
function animate(){requestAnimationFrame(animate);if(playing){const speed=.08;if(keys.has('w')||keys.has('arrowup')||keys.has('forward'))camera.position.z-=speed;if(keys.has('s')||keys.has('arrowdown')||keys.has('back'))camera.position.z+=speed;if(keys.has('a')||keys.has('arrowleft')||keys.has('left'))camera.position.x-=speed;if(keys.has('d')||keys.has('arrowright')||keys.has('right'))camera.position.x+=speed;}controls.update();renderer.render(scene,camera)}
addPart('Part',{x:0,y:1,z:0},{x:4,y:2,z:4},'#8b78d8');
addPart('Part',{x:5,y:1,z:0},{x:3,y:2,z:3},'#e1a34b');
renderTree();animate();
