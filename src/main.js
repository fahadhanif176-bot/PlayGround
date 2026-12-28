import * as THREE from 'three';

const canvas=document.querySelector('#game'), title=document.querySelector('#title'), play=document.querySelector('#play'), hud=document.querySelector('#hud'), mapEl=document.querySelector('#map');
const ammoEl=document.querySelector('#ammo'), healthEl=document.querySelector('#health'), areasEl=document.querySelector('#areas'), promptEl=document.querySelector('#prompt'), toast=document.querySelector('#toast');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.setClearColor(0x9aa184);
const scene=new THREE.Scene();scene.fog=new THREE.Fog(0x9aa184,18,80);
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.1,140);camera.position.set(0,1.7,24);
scene.add(new THREE.HemisphereLight(0xfff3c8,0x3b4432,2.2));const sun=new THREE.DirectionalLight(0xffefbd,2);sun.position.set(-20,35,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);

let started=false, inHouse=false, currentHouse=-1, yaw=0,pitch=0,health=100,ammo=24,completed=new Set(), keys=0;
const keysDown={}, player={x:0,z:24}, obstacles=[], enemies=[], doors=[], pickups=[], walls=[];

const mat=(c,rough=.8)=>new THREE.MeshStandardMaterial({color:c,roughness:rough});
function box(w,h,d,x,y,z,m,shadow=true){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;scene.add(o);return o}
function cylinder(r,h,x,y,z,m,segments=12){const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,segments),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o}

function clearDynamic(){obstacles.length=0;enemies.length=0;doors.length=0;pickups.length=0;walls.length=0;for(let i=scene.children.length-1;i>=0;i--)if(scene.children[i].userData.dynamic)scene.remove(scene.children[i]);}

function buildNeighborhood(){clearDynamic();scene.fog=new THREE.Fog(0x9aa184,18,80);renderer.setClearColor(0x9aa184);
  // ground and roads
  box(100,.12,100,0,-.08,0,mat(0x77775e),false).userData.dynamic=true;
  box(12,.14,100,0,.01,0,mat(0x34362f),false).userData.dynamic=true;
  box(100,.14,12,0,.02,0,mat(0x34362f),false).userData.dynamic=true;
  for(let i=-40;i<45;i+=8){box(.08,.02,100,i,.04,0,mat(0xb0a98c),false).userData.dynamic=true;box(100,.02,.08,i&&0,.04,i,mat(0xb0a98c),false).userData.dynamic=true}
  // street furniture
  for(const z of [-20,-5,10,28])for(const x of [-25,25]){box(.12,4,.12,x,2,z,mat(0x382d21)).userData.dynamic=true;cylinder(1.25,.18,x,4.1,z,mat(0xf3c55d),10).userData.dynamic=true}
  // houses
  const specs=[{x:-20,z:-18,c:0x879a76,a:'#8da0a3',n:'GREENVIEW'},{x:20,z:-18,c:0xb69b83,a:'#b98d64',n:'BRICK LOT'},{x:-20,z:-38,c:0x9b9b83,a:'#b7b099',n:'MAPLE #13'}];
  specs.forEach((s,i)=>buildHouse(s.x,s.z,s.c,s.a,s.n,i));
  // neighborhood signage
  const sign=box(7,3,.25,0,1.5,-29,mat(0xe6d8b3));sign.userData.dynamic=true;
  const signTop=box(8,1.1,.3,0,3.2,-29,mat(0x7e3a2d));signTop.userData.dynamic=true;
  // distant trees
  for(let i=0;i<18;i++){const x=-46+(i*7)%92,z=-46+(i*13)%92;if(Math.abs(x)<14&&Math.abs(z)<15)continue;cylinder(.45,3,x,1.5,z,mat(0x5d4b31),7).userData.dynamic=true;const leaves=cylinder(2.2,4,x,4,z,mat(i%2?0x52684b:0x697655),7);leaves.userData.dynamic=true}
  player.x=0;player.z=24;camera.position.set(0,1.7,24);yaw=0;pitch=0;inHouse=false;currentHouse=-1;mapEl.style.display='block';hud.style.display='block';
}
function buildHouse(x,z,color,accent,name,index){
  box(14,5,12,x,2.5,z,mat(color)).userData.dynamic=true;
  box(15,1.2,13,x,5.7,z,mat(accent)).userData.dynamic=true;
  // roof wedge impression
  const roof=new THREE.Mesh(new THREE.ConeGeometry(10.5,4,4),mat(accent));roof.position.set(x,8,z);roof.rotation.y=Math.PI/4;roof.scale.z=.72;roof.castShadow=true;roof.userData.dynamic=true;scene.add(roof);
  box(.12,3,.12,x-5,7.5,z+1,mat(0x5a4a38)).userData.dynamic=true;
  for(const dx of [-4.5,4.5]){box(2.2,2.2,.25,dx,3,z+6.12,mat(0x9fd0d1));box(2.5,.18,.3,dx,3,z+6.28,mat(0xeee2bd)).userData.dynamic=true}
  box(3.2,4,.25,x,2,z+6.12,mat(0x4d3428)).userData.dynamic=true;
  const doorMark=box(3.4,.12,.3,x,.12,z+6.35,mat(0x9d3427));doorMark.userData.dynamic=true;doors.push({x,z:z+7,index,name});
  box(.3,.3,.3,x,1.2,z+6.5,mat(0xf1c84f)).userData.dynamic=true;
}

function wall(x,z,w,d){const o=box(w,4,d,x,2,z,mat(0x77705e));o.userData.dynamic=true;obstacles.push({x,z,w,d});walls.push(o)}
function buildInterior(index){clearDynamic();scene.fog=new THREE.Fog(0x5d5d52,10,38);renderer.setClearColor(0x6a0e09);
  box(44,.12,44,0,-.06,0,mat(index===0?0x56564b:index===1?0x6d5f50:0x4e5146),false).userData.dynamic=true;
  // perimeter
  wall(0,-20,40,.8);wall(0,20,40,.8);wall(-20,0,.8,40);wall(20,0,.8,40);
  if(index===0){wall(-8,-8,20,.8);wall(8,4,14,.8);wall(-5,11,.8,14);wall(10,14,.8,12)}
  if(index===1){wall(-12,-10,.8,18);wall(-4,-4,16,.8);wall(8,8,.8,22);wall(1,12,18,.8)}
  if(index===2){wall(-10,-12,18,.8);wall(8,-6,.8,20);wall(-8,5,20,.8);wall(10,14,18,.8)}
  // crimson door at end
  box(4,5,.5,16,2.5,18,mat(0x9f241c)).userData.dynamic=true;doors.push({x:16,z:15,index:-1,name:'EXIT'});
  // key
  addPickup(index===0?[-14,14]:index===1?[14,-14]:[-14,-14],index);
  // enemies
  const spawns=index===0?[[-12,-12],[10,6],[12,-14]]:index===1?[[-14,12],[5,-12],[14,4]]:[[-12,12],[0,-14],[12,-10],[0,5]];
  spawns.forEach((p,i)=>addEnemy(p[0],p[1],i));
  // décor
  for(const p of [[-16,-16],[16,-16],[-16,16],[16,16]]){box(2.5,1.2,2.5,p[0],.6,p[1],mat(0x3c392f));box(1.8,.8,1.8,p[0],1.4,p[1],mat(0x5c3f32))}
  player.x=0;player.z=16;camera.position.set(0,1.7,16);yaw=Math.PI;pitch=0;inHouse=true;currentHouse=index;keys=0;ammo=24;updateHUD();toastMsg(index===0?'LEVEL 1 // LAWN OF THE DEAD':index===1?'LEVEL 2 // SUBURBAN SLAUGHTER':'LEVEL 3 // FINAL MORTGAGE');
}

function addEnemy(x,z,i){const g=new THREE.Group();g.userData.dynamic=true;g.position.set(x,0,z);g.userData.enemy=true;g.userData.health=3;
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.55,.8,1.5,7),mat(0x9e2c20));body.position.y=.75;body.castShadow=true;g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.5,8,6),mat(0x8fa05a));head.position.y=1.75;head.castShadow=true;g.add(head);
  const hornGeo=new THREE.ConeGeometry(.12,.7,5);for(const dx of [-.35,.35]){const h=new THREE.Mesh(hornGeo,mat(0xe1d0a1));h.position.set(dx,2.2,0);h.rotation.z=dx>0?-0.5:.5;g.add(h)}
  g.traverse(o=>o.userData.dynamic=true);scene.add(g);enemies.push(g)}
function addPickup(p,index){const g=new THREE.Group();g.position.set(p[0],1,p[1]);g.userData.dynamic=true;g.userData.pickup=index;
  const key=new THREE.Mesh(new THREE.TorusGeometry(.35,.08,6,12),mat(0xf0c84b,.3));key.rotation.x=Math.PI/2;g.add(key);const stem=new THREE.Mesh(new THREE.BoxGeometry(.12,.9,.12),mat(0xf0c84b,.3));stem.position.y=-.5;g.add(stem);g.traverse(o=>o.userData.dynamic=true);scene.add(g);pickups.push(g)}

function updateHUD(){ammoEl.textContent=ammo;healthEl.textContent=Math.max(0,health)+'%';areasEl.textContent=completed.size+'/3'}
function toastMsg(text){toast.textContent=text;toast.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>toast.classList.remove('show'),2200)}

function clampPosition(){const r=.55;if(inHouse){if(player.x<-19+r)player.x=-19+r;if(player.x>19-r)player.x=19-r;if(player.z<-19+r)player.z=-19+r;if(player.z>19-r)player.z=19-r}else{if(player.x<-47)player.x=-47;if(player.x>47)player.x=47;if(player.z<-47)player.z=-47;if(player.z>47)player.z=47}for(const o of obstacles){if(Math.abs(player.x-o.x)<o.w/2+r&&Math.abs(player.z-o.z)<o.d/2+r){const dx=player.x-o.x,dz=player.z-o.z;if(Math.abs(dx/o.w)>Math.abs(dz/o.d))player.x=o.x+(dx<0?-1:1)*(o.w/2+r);else player.z=o.z+(dz<0?-1:1)*(o.d/2+r)}}}

function shoot(){if(!started||inHouse===false&&currentHouse>=0)return;if(ammo<=0){toastMsg('NO AMMO');return}ammo--;updateHUD();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),camera);const targets=[];for(const e of enemies) e.traverse(o=>{if(o.isMesh)targets.push(o)});const hits=ray.intersectObjects(targets,false);if(hits.length&&hits[0].distance<12){let g=hits[0].object;while(g.parent&&!g.userData.enemy)g=g.parent;g.userData.health--;if(g.userData.health<=0){scene.remove(g);const i=enemies.indexOf(g);if(i>=0)enemies.splice(i,1);ammo+=3;toastMsg('DEMON PURGED +3 AMMO')}}}

function use(){if(!started)return;if(!inHouse){for(const d of doors){if(Math.hypot(player.x-d.x,player.z-d.z)<3){buildInterior(d.index);return}}}else{for(const d of doors){if(d.index===-1&&Math.hypot(player.x-d.x,player.z-d.z)<3){completed.add(currentHouse);buildNeighborhood();toastMsg('AREA CLEARED');updateHUD();return}}}}

play.addEventListener('click',()=>{started=true;title.classList.add('hidden');document.body.requestPointerLock?.();buildNeighborhood();updateHUD()});
document.addEventListener('pointerlockchange',()=>{});document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas){yaw-=e.movementX*.0025;pitch-=e.movementY*.0025;pitch=Math.max(-1.35,Math.min(1.35,pitch))}});canvas.addEventListener('click',()=>{if(started&&document.pointerLockElement!==canvas)canvas.requestPointerLock?.();else shoot()});document.addEventListener('keydown',e=>{keysDown[e.code]=true;if(e.code==='KeyE')use()});document.addEventListener('keyup',e=>{keysDown[e.code]=false});

// minimap
const mini=document.querySelector('#minimap'),ctx=mini.getContext('2d');function drawMap(){ctx.fillStyle='#202018';ctx.fillRect(0,0,150,150);ctx.strokeStyle='#77785f';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(75,0);ctx.lineTo(75,150);ctx.moveTo(0,75);ctx.lineTo(150,75);ctx.stroke();if(inHouse){ctx.fillStyle='#3b392f';ctx.fillRect(5,5,140,140);ctx.strokeStyle='#d23a28';ctx.strokeRect(5,5,140,140)}else{ctx.fillStyle='#6d8066';for(const p of [[22,26],[128,26],[22,66]])ctx.fillRect(p[0]-8,p[1]-7,16,14)}ctx.fillStyle='#f4e6ba';ctx.beginPath();ctx.arc(75+player.x*1.35,75+player.z*1.35,4,0,Math.PI*2);ctx.fill()}

// mobile controls
let moveTouch={x:0,y:0},lookTouch=null;
const stick=document.querySelector('#stick'),nub=document.querySelector('#nub');stick.addEventListener('pointerdown',e=>{stick.setPointerCapture(e.pointerId)});stick.addEventListener('pointermove',e=>{if(!e.buttons&&e.pointerType!=='touch')return;const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy)||1,scale=Math.min(34,len)/len;moveTouch={x:dx*scale/34,y:dy*scale/34};nub.style.transform=`translate(${dx*scale/len}px,${dy*scale/len}px)`});stick.addEventListener('pointerup',()=>{moveTouch={x:0,y:0};nub.style.transform=''});
const lookpad=document.querySelector('#lookpad');lookpad.addEventListener('pointerdown',e=>{lookTouch={x:e.clientX,y:e.clientY};lookpad.setPointerCapture(e.pointerId)});lookpad.addEventListener('pointermove',e=>{if(!lookTouch)return;yaw-=(e.clientX-lookTouch.x)*.006;pitch-=(e.clientY-lookTouch.y)*.006;pitch=Math.max(-1.35,Math.min(1.35,pitch));lookTouch={x:e.clientX,y:e.clientY}});lookpad.addEventListener('pointerup',()=>lookTouch=null);document.querySelector('#shoot').addEventListener('pointerdown',e=>{e.prevent();shoot()});document.querySelector('#use').addEventListener('pointerdown',e=>{e.prevent();use()});

const clock=new THREE.Clock();function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);if(started){const forward=(keysDown.KeyW||keysDown.ArrowUp?1:0)-(keysDown.KeyS||keysDown.ArrowDown?1:0)-moveTouch.y;const side=(keysDown.KeyD||keysDown.ArrowRight?1:0)-(keysDown.KeyA||keysDown.ArrowLeft?1:0)+moveTouch.x;const speed=5.5*dt;if(Math.abs(forward)+Math.abs(side)>0){const len=Math.hypot(forward,side),f=forward/len,s=side/len;player.x+=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed;player.z+=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed;clampPosition()}camera.position.set(player.x,1.7,player.z);camera.rotation.set(pitch,yaw,0,'YXZ');
  let nearest=null,dist=999;for(const d of doors){const dd=Math.hypot(player.x-d.x,player.z-d.z);if(dd<dist&&dd<3){dist=dd;nearest=d}}promptEl.textContent=nearest?(inHouse?'[ E ] EXIT HOUSE':'[ E ] ENTER '+nearest.name):'';
  for(const e of enemies){const dx=player.x-e.position.x,dz=player.z-e.position.z,dd=Math.hypot(dx,dz);if(dd<9){e.position.x+=dx/dd*dt*(.7+currentHouse*.15);e.position.z+=dz/dd*dt*(.7+currentHouse*.15);e.lookAt(player.x,e.position.y,player.z)}if(dd<.9&&Math.random()<.035){health-=4;updateHUD();if(health<=0){health=100;ammo=24;buildNeighborhood();updateHUD();toastMsg('YOU WERE REPOSSESSED')}}}
  for(let i=pickups.length-1;i>=0;i--){const p=pickups[i];p.rotation.y+=dt*2;if(Math.hypot(player.x-p.position.x,player.z-p.position.z)<1.2){scene.remove(p);pickups.splice(i,1);ammo+=8;toastMsg('KEY + 8 AMMO');keys++;if(keys>=1){toastMsg('KEY ACQUIRED // FIND THE RED EXIT')}}}drawMap()}
  renderer.render(scene,camera)}
buildNeighborhood();hud.style.display='none';mapEl.style.display='none';animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
