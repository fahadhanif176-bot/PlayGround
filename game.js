// Ultimate Street Racing 3D — procedural Three.js city racer.
import * as THREE from './vendor/three.module.js';
const $=id=>document.getElementById(id),scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(63,innerWidth/innerHeight,.1,1500);
const renderer=new THREE.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.outputColorSpace=THREE.SRGBColorSpace;
const CARS=[['VORTEX GT','URBAN HYPERSPORT',212,91,88],['SOLARIS R','ITALIAN GRAND TOURER',205,94,83],['NOCTURNE X','MIDNIGHT HYPERCOUPE',224,88,80],['APEX RS','TRACK-BRED COUPE',198,85,96],['MONARCH S','LUXURY SPORT GT',190,88,84],['TEMPEST 9','TWIN-TURBO ROCKET',218,96,79],['RADIANT GT','ELECTRIC VELOCITY',202,99,93],['PHANTOM V','CARBON NIGHTRUNNER',216,90,86],['STRATOS R','WIDE-BODY ICON',194,84,89],['FALCON XR','AERO SPORT COUPE',205,87,94],['TITAN GT','GRAND TOURING V12',207,91,82],['SPECTRE 8','STEALTH HYPERSPORT',228,93,85],['EMBER RS','RALLY STREET SPEC',188,86,97],['ZENITH X','FUTURE CLASSIC',214,95,90],['ECLIPSE GT','ULTIMATE NIGHT DRIVE',220,89,92]];
const PAINTS=[0xc6f13c,0xe5443e,0x2868e8,0xf3f2e8,0x202a35,0xf2a92b,0x9b54cf,0x22bdb5];
const ROUTES=[{name:'DOWNTOWN SPRINT',points:[[0,-165],[120,-165],[120,-330],[0,-330],[-120,-330],[-120,-165]]},{name:'HARBOR RUN',points:[[0,-175],[-120,-175],[-120,0],[-240,0],[-240,-175],[0,-175]]},{name:'NEON LOOP',points:[[0,-180],[120,-180],[240,-180],[240,0],[120,0],[0,0]]}];
const M=(color,roughness=.7,metalness=0,extra={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
const mat={road:M(0x293238,.95),ground:M(0x65746d,1),lane:M(0xc8d1c9),dark:M(0x121921,.5),tire:M(0x111418,.9),tree:M(0x34634a),trunk:M(0x57443a),pole:M(0x3c4748,.6,.35)};
scene.background=new THREE.Color(0x9dbbc3);scene.fog=new THREE.Fog(0x9dbbc3,250,900);
const hemi=new THREE.HemisphereLight(0xdceeff,0x657364,1.8);scene.add(hemi);const sun=new THREE.DirectionalLight(0xffedcf,2.4);sun.position.set(-110,180,90);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-230;sun.shadow.camera.right=230;sun.shadow.camera.top=230;sun.shadow.camera.bottom=-230;sun.shadow.bias=-.0002;scene.add(sun);
let selectedCar=0,selectedPaint=0,routeIndex=0,checkIndex=0,running=false,paused=false,night=false,speed=0,yaw=0,nitro=100,drift=0,elapsed=0,last=performance.now(),player,traffic=[],marker,headL,headR,targetL,targetR,audio,engineOsc,engineGain,musicGain,toastTimer;
const pos=new THREE.Vector3(),controls={left:false,right:false,gas:false,brake:false,nitro:false,drift:false},lamps=[];
function mesh(parent,geo,material,x,y,z,sx=1,sy=1,sz=1,shadow=true){const o=new THREE.Mesh(geo,material);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}
function city(){
 mesh(scene,new THREE.PlaneGeometry(1800,1800),mat.ground,0,-.12,0,1,1,1,false).rotation.x=-Math.PI/2;
 const roadGeo=new THREE.PlaneGeometry(26,1500),dZgeo=new THREE.BoxGeometry(.22,.025,7),dXgeo=new THREE.BoxGeometry(7,.025,.22),dZ=new THREE.InstancedMesh(dZgeo,mat.lane,2200),dX=new THREE.InstancedMesh(dXgeo,mat.lane,2200),dummy=new THREE.Object3D();let iz=0,ix=0;
 for(let n=-6;n<=6;n++){const line=n*120;const rz=mesh(scene,roadGeo,mat.road,line,0,0);rz.rotation.x=-Math.PI/2;rz.receiveShadow=true;const rx=mesh(scene,roadGeo,mat.road,0,.005,line);rx.rotation.set(-Math.PI/2,0,Math.PI/2);rx.receiveShadow=true;for(let d=-720;d<720;d+=18){dummy.position.set(line,.025,d);dummy.updateMatrix();dZ.setMatrixAt(iz++,dummy.matrix);dummy.position.set(d,.027,line);dummy.updateMatrix();dX.setMatrixAt(ix++,dummy.matrix)}}dZ.count=iz;dX.count=ix;scene.add(dZ,dX);
 const facades=[0x697b83,0x8c8173,0x69706f,0x7f8882,0x68717d,0x918979,0x52636c,0x827b76].map(c=>M(c,.82)),shops=[0x1d4c55,0x894944,0x6a6436,0x324d6d,0x57624a].map(c=>M(c,.65)),winMat=M(0x9ebdba,.25,.1,{emissive:0x263936,emissiveIntensity:.3});
 const winGeo=new THREE.BoxGeometry(1,.75,.06),wins=new THREE.InstancedMesh(winGeo,winMat,1700);wins.castShadow=false;const wdummy=new THREE.Object3D();let wi=0;
 for(let gx=-6;gx<6;gx++)for(let gz=-6;gz<6;gz++){const cx=gx*120+60,cz=gz*120+60,count=1+((gx*13+gz*19+50)%3+3)%3;for(let b=0;b<count;b++){const x=cx+(b-(count-1)/2)*27,z=cz+(((gx+gz+b)%2)*20-10),w=19+((gx*7+gz*3+b*5)%9+9)%9,h=16+((gx*11+gz*5+b*7)%46+46)%46,d=18+((gx*3+gz*9+b*4)%10+10)%10;mesh(scene,new THREE.BoxGeometry(w,h,d),facades[Math.abs(gx*7+gz*13+b*3)%facades.length],x,h/2,z);mesh(scene,new THREE.BoxGeometry(w*.96,3,d*1.03),shops[Math.abs(gx+gz+b)%shops.length],x,1.55,z,false);for(let row=1.5;row<h-2;row+=4.2)for(let col=-w/2+2;col<w/2-1;col+=4.6){if(wi>=1700)break;wdummy.position.set(x+col,row,z+d/2+.035);wdummy.updateMatrix();wins.setMatrixAt(wi++,wdummy.matrix)}if(h>35)mesh(scene,new THREE.BoxGeometry(w*.35,1,d*.32),mat.dark,x,h+.5,z)}}wins.count=wi;scene.add(wins);
 // Efficient instancing keeps the street trees and avenue lights mobile-friendly.
 const trunkGeo=new THREE.CylinderGeometry(.65,.8,4,6),treeGeo=new THREE.ConeGeometry(3.2,9,7),trunks=new THREE.InstancedMesh(trunkGeo,mat.trunk,288),trees=new THREE.InstancedMesh(treeGeo,mat.tree,288);let ti=0;for(let gx=-6;gx<6;gx++)for(let gz=-6;gz<6;gz++)for(let k=0;k<2;k++){const x=gx*120+21+k*78,z=gz*120+25+((gx+gz+k)&1)*68;dummy.position.set(x,2,z);dummy.updateMatrix();trunks.setMatrixAt(ti,dummy.matrix);dummy.position.set(x,7,z);dummy.updateMatrix();trees.setMatrixAt(ti++,dummy.matrix)}scene.add(trunks,trees);
 const bulb=M(0xffe6a8,.3,0,{emissive:0x000000,emissiveIntensity:0}),poleGeo=new THREE.CylinderGeometry(.13,.2,7,6),armGeo=new THREE.BoxGeometry(3,.13,.13),lampGeo=new THREE.BoxGeometry(1.3,.22,.55),poles=new THREE.InstancedMesh(poleGeo,mat.pole,352),arms=new THREE.InstancedMesh(armGeo,mat.pole,352),bulbs=new THREE.InstancedMesh(lampGeo,bulb,352);let li=0;for(let n=-5;n<=5;n++)for(let z=-700;z<=700;z+=90)for(const side of [-1,1]){const x=n*120+side*17;dummy.position.set(x,3.5,z);dummy.updateMatrix();poles.setMatrixAt(li,dummy.matrix);dummy.position.set(x-side*1.1,6.8,z);dummy.updateMatrix();arms.setMatrixAt(li,dummy.matrix);dummy.position.set(x-side*2.35,6.7,z);dummy.updateMatrix();bulbs.setMatrixAt(li++,dummy.matrix);lamps.push(bulb)}poles.count=arms.count=bulbs.count=li;scene.add(poles,arms,bulbs);
}
function makeCar(color,showWing=false){const g=new THREE.Group(),paint=M(color,.3,.68),glass=M(0x233d48,.2,.3,{transparent:true,opacity:.87}),trim=M(0x10161b,.32,.5),head=M(0xe5f8ff,.2,.05,{emissive:0x9bdcff,emissiveIntensity:.75}),tail=M(0xff372a,.3,0,{emissive:0x7d0802,emissiveIntensity:.8});
 mesh(g,new THREE.BoxGeometry(2.15,.62,4.35),paint,0,.68,0);mesh(g,new THREE.BoxGeometry(2.24,.23,1.32),paint,0,.65,-1.42);mesh(g,new THREE.BoxGeometry(2,.22,.85),paint,0,.66,1.55);mesh(g,new THREE.BoxGeometry(1.55,.68,1.78),glass,0,1.23,.02);mesh(g,new THREE.BoxGeometry(1.62,.08,.2),paint,0,1.58,-.52);mesh(g,new THREE.BoxGeometry(1.63,.08,.18),paint,0,1.58,.55);mesh(g,new THREE.BoxGeometry(2.18,.18,.16),trim,0,.4,-2.16);mesh(g,new THREE.BoxGeometry(2.18,.22,.16),trim,0,.4,2.13);
 const tireGeo=new THREE.CylinderGeometry(.42,.42,.3,12),rimGeo=new THREE.CylinderGeometry(.23,.23,.315,10),rim=M(0xa6b2b4,.25,.85);for(const x of [-1.12,1.12])for(const z of [-1.36,1.42]){const w=mesh(g,tireGeo,mat.tire,x,.43,z);w.rotation.z=Math.PI/2;const r=mesh(g,rimGeo,rim,x*1.02,.43,z);r.rotation.z=Math.PI/2}
 for(const s of [-1,1]){mesh(g,new THREE.BoxGeometry(.52,.12,.08),head,s*.68,.82,-2.2,false);mesh(g,new THREE.BoxGeometry(.56,.12,.08),tail,s*.66,.74,2.18,false);mesh(g,new THREE.BoxGeometry(.13,.04,1.05),trim,s*1.04,.67,0,false)}mesh(g,new THREE.BoxGeometry(1.75,.11,.34),paint,0,1.2,1.93,1,1,1).visible=showWing;g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});scene.add(g);return g}
function recolor(){if(player)scene.remove(player);player=makeCar(PAINTS[selectedPaint],true);player.position.copy(pos);player.rotation.y=yaw;$('menuCarName').textContent=CARS[selectedCar][0]}
function spawnTraffic(){for(const t of traffic)scene.remove(t.g);traffic=[];const colors=[0xff563e,0x3780d9,0xc0c7ca,0xd1a945,0x6ab18a,0x8e66cb,0xece7db,0x303b43];for(let i=0;i<18;i++){const lane=i%4,road=Math.floor(i/4)%7-3,dir=i%2? -1:1,t={g:makeCar(colors[i%colors.length]),x:road*120+(lane<2?-5:5),z:dir*(80+Math.floor(i/4)*205+(i%3)*37),dir,v:14+i*7%16};t.g.scale.setScalar(.78);t.g.position.set(t.x,0,t.z);t.g.rotation.y=dir===1?Math.PI:0;traffic.push(t)}}
city();recolor();spawnTraffic();
// Garage and menu UI
function paintSwatches(){
  const box=$('paintSwatches'); if(!box)return;
  box.innerHTML='';
  PAINTS.forEach((c,i)=>{const b=document.createElement('button');b.className='swatch'+(i===selectedPaint?' active':'');b.style.background='#'+c.toString(16).padStart(6,'0');b.addEventListener('click',()=>{selectedPaint=i;paintSwatches();recolor();updateGarage()});box.appendChild(b)});
}
function updateGarage(){
  const car=CARS[selectedCar];
  $('carIndex').textContent=String(selectedCar+1).padStart(2,'0')+' / 15';$('garageCarName').textContent=car[0];$('garageCarType').textContent=car[1];$('menuCarName').textContent=car[0];
  $('speedStat').textContent=car[2];$('accelStat').textContent=car[3];$('handleStat').textContent=car[4];
  $('statSpeed').style.width=(car[2]/240*100)+'%';$('statAccel').style.width=car[3]+'%';$('statHandle').style.width=car[4]+'%';recolor();
}
function showPanel(id,show=true){const el=$(id);if(el)el.classList.toggle('hidden',!show)}
function openGarage(){showPanel('garage',true);showPanel('pauseScreen',false);updateGarage();paintSwatches()}
function closeOverlays(){['garage','settings','pauseScreen'].forEach(id=>showPanel(id,false))}

// Web Audio: generated engine and restrained night-drive synths.
function initAudio(){
  if(audio)return;
  try{audio=new (window.AudioContext||window.webkitAudioContext)();engineOsc=audio.createOscillator();engineGain=audio.createGain();musicGain=audio.createGain();const filter=audio.createBiquadFilter();engineOsc.type='sawtooth';engineOsc.frequency.value=55;engineGain.gain.value=0;filter.type='lowpass';filter.frequency.value=300;engineOsc.connect(filter).connect(engineGain).connect(audio.destination);engineOsc.start();musicGain.gain.value=$('musicToggle').checked?.025:0;musicGain.connect(audio.destination);
    const notes=[110,130.81,146.83,164.81,196,174.61,146.83,130.81];notes.forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.value=f;g.gain.value=.012;o.connect(g).connect(musicGain);o.start(audio.currentTime+i*.12)})
  }catch(e){audio=null}
}
function setNight(value){night=value;$('nightToggle').checked=value;$('nightBtn').querySelector('span').textContent=value?'NIGHT':'DAY';scene.background.set(value?0x07111d:0x9dbbc3);scene.fog.color.set(value?0x07111d:0x9dbbc3);hemi.intensity=value?.55:1.8;sun.intensity=value?.18:2.4;if(headL){headL.intensity=value?90:0;headR.intensity=value?90:0}lamps.forEach(m=>{m.emissive.set(value?0xffd27a:0x000000);m.emissiveIntensity=value?2.5:0})}

// Race route and checkpoints
function setupRoute(index=routeIndex){
  routeIndex=index;checkIndex=0;const route=ROUTES[routeIndex];
  if(marker)scene.remove(marker);
  marker=new THREE.Group();const ring=new THREE.Mesh(new THREE.TorusGeometry(6,0.45,8,28),M(0xc8ff43,.25,0,{emissive:0x74a51a,emissiveIntensity:1.8}));ring.rotation.x=Math.PI/2;ring.position.y=5;marker.add(ring);const beam=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,10,8),M(0xc8ff43,.25,0,{emissive:0xa2df29,emissiveIntensity:2,transparent:true,opacity:.55}));beam.position.y=5;marker.add(beam);scene.add(marker);
  pos.set(route.points[0][0],0,route.points[0][1]);speed=0;yaw=0;player.position.copy(pos);player.rotation.y=yaw;elapsed=0;nitro=100;drift=0;placeMarker();$('routeName').textContent=route.name;$('checkpointText').innerHTML=String(checkIndex+1).padStart(2,'0')+' <i>/</i> '+String(route.points.length).padStart(2,'0');
}
function placeMarker(){const p=ROUTES[routeIndex].points[checkIndex];marker.position.set(p[0],0,p[1])}
function startDriving(){initAudio();closeOverlays();$('menu').classList.add('hide');$('hud').classList.remove('hidden');running=true;paused=false;setupRoute(routeIndex);spawnTraffic();last=performance.now();}
function mainMenu(){running=false;paused=false;closeOverlays();$('hud').classList.add('hidden');$('menu').classList.remove('hide')}
function pauseGame(value){if(!running)return;paused=value;$('pauseScreen').classList.toggle('hidden',!value)}

// Headlights
headL=new THREE.SpotLight(0xbfe2ff,0,90,Math.PI/7,.42,1.4);headR=new THREE.SpotLight(0xbfe2ff,0,90,Math.PI/7,.42,1.4);headL.position.set(-.65,.9,-1.8);headR.position.set(.65,.9,-1.8);headL.target=targetL=new THREE.Object3D();headR.target=targetR=new THREE.Object3D();headL.target.position.set(-.65,.2,-40);headR.target.position.set(.65,.2,-40);scene.add(headL,headR,headL.target,headR.target);setNight(false);

// Input
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowleft','arrowright','arrowup','arrowdown',' ','w','a','s','d','n','escape'].includes(k))e.preventEvent?.();if(k==='arrowleft'||k==='a')controls.left=true;if(k==='arrowright'||k==='d')controls.right=true;if(k==='arrowup'||k==='w')controls.gas=true;if(k==='arrowdown'||k==='s')controls.brake=true;if(k===' '){controls.drift=true}if(k==='n')controls.nitro=!controls.nitro;if(k==='escape')pauseGame(!paused)});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k==='arrowleft'||k==='a')controls.left=false;if(k==='arrowright'||k==='d')controls.right=false;if(k==='arrowup'||k==='w')controls.gas=false;if(k==='arrowdown'||k==='s')controls.brake=false;if(k===' ')controls.drift=false});
document.querySelectorAll('[data-control]').forEach(btn=>{
  const key=btn.dataset.control;
  const set=v=>{controls[key]=v;if(v&&audio?.state==='suspended')audio.resume()};
  btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);set(true)});
  btn.addEventListener('pointerup',()=>set(false));
  btn.addEventListener('pointercancel',()=>set(false));
  btn.addEventListener('pointerleave',()=>set(false));
});

// UI events
$('playBtn').addEventListener('click',startDriving);$('garageBtn').addEventListener('click',openGarage);$('driveCarBtn').addEventListener('click',startDriving);$('menuSettings').addEventListener('click',()=>showPanel('settings',true));$('pauseBtn').addEventListener('click',()=>pauseGame(true));$('resumeBtn').addEventListener('click',()=>pauseGame(false));$('pauseGarageBtn').addEventListener('click',openGarage);$('mainMenuBtn').addEventListener('click',mainMenu);
$('prevCar').addEventListener('click',()=>{selectedCar=(selectedCar+14)%15;updateGarage()});$('nextCar').addEventListener('click',()=>{selectedCar=(selectedCar+1)%15;updateGarage()});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeOverlays()));$('routeSelect').addEventListener('change',e=>routeIndex=+e.target.value);$('nightToggle').addEventListener('change',e=>setNight(e.target.checked));$('nightBtn').addEventListener('click',()=>setNight(!night));
$('engineToggle').addEventListener('change',e=>{if(engineGain&&!e.target.checked)engineGain.gain.setTargetAtTime(0,audio?.currentTime||0,.05)});$('musicToggle').addEventListener('change',e=>{if(musicGain&&audio)musicGain.gain.setTargetAtTime(e.target.checked?.025:0,audio.currentTime,.1)});$('menuSound').addEventListener('click',e=>{initAudio();const muted=audio&&musicGain?.gain.value===0;if(musicGain&&audio){musicGain.gain.setTargetAtTime(muted?.025:0,audio.currentTime,.08)}e.currentTarget.textContent=muted?'♫':'♪'});$('exitBtn').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();else if(confirm('Exit Ultimate Street Racing 3D?'))location.reload()});

// HUD and map
function updateHUD(){
  const mph=Math.round(Math.abs(speed)*2.24);$('speedValue').textContent=mph;$('gearValue').textContent=mph<2?'N':Math.min(6,Math.max(1,Math.ceil(mph/42)));$('nitroPercent').textContent=Math.round(nitro)+'%';$('nitroFill').style.width=Math.max(0,nitro)+'%';$('speedArc').style.strokeDashoffset=314*(1-Math.min(1,mph/220));
  const mins=Math.floor(elapsed/60),secs=Math.floor(elapsed%60);$('raceClock').textContent=String(mins).padStart(2,'0')+':'+String(secs).padStart(2,'0');
  const p=ROUTES[routeIndex].points[checkIndex],distance=player.position.distanceTo(new THREE.Vector3(p[0],0,p[1]));$('checkpointDistance').textContent=Math.round(distance)+' m';
}
function drawMinimap(){
  const c=$('minimap'),ctx=c.getContext('2d'),w=c.width,h=c.height,scale=.115,cx=w/2,cy=h/2;ctx.clearRect(0,0,w,h);ctx.fillStyle=night?'#07111d':'#8fa2a2';ctx.fillRect(0,0,w,h);ctx.strokeStyle=night?'#26363e':'#c0c9c5';ctx.lineWidth=7;
  for(let n=-2;n<=2;n++){const x=cx+n*120*scale;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let n=-2;n<=2;n++){const y=cy+n*120*scale;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
  ctx.strokeStyle='#c8ff43';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.beginPath();ROUTES[routeIndex].points.forEach((p,i)=>{const x=cx+p[0]*scale,y=cy+p[1]*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.stroke();ctx.setLineDash([]);
  traffic.forEach(t=>{ctx.fillStyle='#f1a23b';ctx.fillRect(cx+t.g.position.x*scale-2,cy+t.g.position.z*scale-2,4,4)});
  ctx.save();ctx.translate(cx+player.position.x*scale,cy+player.position.z*scale);ctx.rotate(-player.rotation.y);ctx.fillStyle='#c8ff43';ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(4,5);ctx.lineTo(-4,5);ctx.closePath();ctx.fill();ctx.restore();
}

// Driving and camera loop
function updateDriving(dt){
  if(!running||paused)return;
  elapsed+=dt;const car=CARS[selectedCar],top=car[2]*.27*(controls.nitro&&nitro>0?1.28:1),accel=1.8+car[3]*.022;
  if(controls.gas)speed+=accel*dt*(1-Math.min(.55,Math.abs(speed)/top));else speed*=Math.pow(.985,dt*60);
  if(controls.brake)speed-=speed>2?10*dt:4*dt;
  speed=Math.max(-12,Math.min(top,speed));
  if(controls.nitro&&nitro>0&&speed>8){nitro=Math.max(0,nitro-24*dt)}else nitro=Math.min(100,nitro+5*dt);
  drift=controls.drift&&Math.abs(speed)>18?Math.min(1,drift+dt*3):Math.max(0,drift-dt*4);
  const steer=(controls.left?-1:0)+(controls.right?1:0),steerLimit=Math.min(1,Math.abs(speed)/12);yaw+=(steer*steerLimit*(.75+car[4]/260)*dt*(speed>=0?1:-.8));
  const fwd=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));pos.addScaledVector(fwd,speed*dt);pos.x=Math.max(-720,Math.min(720,pos.x));pos.z=Math.max(-720,Math.min(720,pos.z));
  player.position.copy(pos);player.position.y=drift*.12*Math.sin(elapsed*18);player.rotation.y=yaw+(steer*drift*.08);player.rotation.z*=.88;player.rotation.z+=(steer*drift*-0.09-player.rotation.z)*Math.min(1,dt*8);
  for(const t of traffic){t.z+=t.dir*t.v*dt;if(t.z>700)t.z=-700;if(t.z<-700)t.z=700;t.g.position.set(t.x,0,t.z);t.g.rotation.y=t.dir===1?Math.PI:0;if(t.g.position.distanceTo(pos)<3.2){speed*=-.18;pos.sub(fwd.clone().multiplyScalar(.5));showToast('TRAFFIC TAP')} }
  const cp=ROUTES[routeIndex].points[checkIndex];if(player.position.distanceTo(new THREE.Vector3(cp[0],0,cp[1]))<9){checkIndex++;if(checkIndex>=ROUTES[routeIndex].points.length){checkIndex=0;showToast('ROUTE COMPLETE');$('completion').classList.remove('hidden');setTimeout(()=>$('completion').classList.add('hidden'),2200)}else showToast('CHECKPOINT '+String(checkIndex+1).padStart(2,'0'));placeMarker()}
  if(engineOsc&&engineGain&&$('engineToggle').checked&&audio){engineOsc.frequency.setTargetAtTime(45+Math.abs(speed)*3,audio.currentTime,.06);engineGain.gain.setTargetAtTime(running&&!paused?.012+Math.abs(speed)*.0012:0,audio.currentTime,.08)}
}
function showToast(text){const t=$('toast');t.textContent=text;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1400)}

function updateCamera(dt){
  if(!player)return;
  const behind=new THREE.Vector3(Math.sin(yaw)*-1,0,Math.cos(yaw)*-1),desired=pos.clone().addScaledVector(behind,11).add(new THREE.Vector3(0,5.2,0));camera.position.lerp(desired,1-Math.pow(.001,dt));const look=pos.clone().add(new THREE.Vector3(-Math.sin(yaw)*5,1.25,-Math.cos(yaw)*5));camera.lookAt(look);headL.position.copy(pos).add(new THREE.Vector3(-.65,.9,-1.8).applyAxisAngle(new THREE.Vector3(0,1,0),yaw));headR.position.copy(pos).add(new THREE.Vector3(.65,.9,-1.8).applyAxisAngle(new THREE.Vector3(0,1,0),yaw));headL.target.position.copy(pos).add(new THREE.Vector3(-.65,.2,-40).applyAxisAngle(new THREE.Vector3(0,1,0),yaw));headR.target.position.copy(pos).add(new THREE.Vector3(.65,.2,-40).applyAxisAngle(new THREE.Vector3(0,1,0),yaw));
}

function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));}
window.addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)pauseGame(true)});

function animate(now){requestAnimationFrame(animate);const dt=Math.min(.033,(now-last)/1000||.016);last=now;if(running&&!paused)updateDriving(dt);updateCamera(dt);updateHUD();drawMinimap();marker&&(marker.rotation.y+=dt*.8);renderer.render(scene,camera)}

paintSwatches();updateGarage();pos.set(0,0,-165);setupRoute(0);camera.position.set(12,7,-155);camera.lookAt(pos);setNight(false);
window.addEventListener('load',()=>setTimeout(()=>{$('loading').classList.add('done')},450));
if(document.readyState==='complete')setTimeout(()=>{$('loading').classList.add('done')},450);
requestAnimationFrame(animate);
