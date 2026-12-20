import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map(m=>m[2]);
assert.ok(scripts.length>0,'Inline scripts found');
for(const [i,script] of scripts.entries())new vm.Script(script,{filename:'index-inline-'+i+'.js'});
console.log('PASS: all inline scripts parse');
const main=scripts.find(x=>x.includes('function safeWebLink('));
assert.ok(main);
const helpers=main.slice(main.indexOf('function safeWebLink('),main.indexOf('function render(){'));
const context=vm.createContext({URL,window:{addEventListener(){}},esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))});
vm.runInContext(helpers,context);
const {safeWebLink,safeInlineId,validKitchenData}=context;
assert.equal(safeWebLink('javascript:alert(1)'),'https://www.themealdb.com/');
assert.equal(safeWebLink('data:text/html,test'),'https://www.themealdb.com/');
assert.equal(safeWebLink('https://example.com/recipe'),'https://example.com/recipe');
const maliciousId='" onclick="alert(1)" <script>';
const escaped=safeInlineId(maliciousId);
assert.ok(!escaped.includes('"')&&!escaped.includes('<'));
const decode=s=>s.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&gt;/g,'>').replace(/&lt;/g,'<').replace(/&amp;/g,'&');
assert.equal(vm.runInNewContext(decode(escaped)),maliciousId);
const valid={pantry:[{id:'one',name:'Leche'}],shopping:[],catalog:[],servings:3};
assert.equal(validKitchenData(valid),true);
assert.equal(validKitchenData({...valid,pantry:[null]}),false);
assert.equal(validKitchenData({...valid,servings:0}),false);
assert.equal(validKitchenData({...valid,catalog:{}}),false);
console.log('PASS: safe links, identifier escaping and data validation');
assert.ok(main.includes("if(cloud.household)return alert('Cierra primero la sesión del hogar"));
assert.ok(main.includes("if(cloud.household)throw Error('Cierra primero la sesión del hogar"));
assert.ok(scripts.some(x=>x.includes('if(!validKitchenData(incoming))throw Error(')));
console.log('PASS: shared-state guards present (static checks)');


const durationCode=main.slice(main.indexOf('const guideNumberWords='),main.indexOf('function guideIndicator'));
const durationContext=vm.createContext({});
vm.runInContext(durationCode,durationContext);
const parseDuration=durationContext.guideParseDuration;
for(const [command,expected] of [
 ['pon un temporizador de doce minutos',720],
 ['programa un temporizador de cuarenta segundos',40],
 ['pon un temporizador de 1,5 horas',5400],
 ['inicia un temporizador de treinta y cinco minutos',2100],
 ['pon un temporizador de 30 segundos',30],
 ['siguiente paso',null]
])assert.equal(parseDuration(command),expected,command);
assert.ok(Number.isNaN(parseDuration('pon un temporizador de muchos minutos')));
console.log('PASS: spoken timer duration parser');


const extraCode=main.slice(main.indexOf('function guideExtraKey('),main.indexOf('function guideExtraFormat('));
const extraContext=vm.createContext({});
vm.runInContext(extraCode,extraContext);
const {guideExtraCreate,guideExtraRemaining,guideExtraTransition,guideExtraExpire}=extraContext;
const rows=[],now=100000;
const oven=guideExtraCreate(rows,'Horno',120,now,1),pasta=guideExtraCreate(rows,'Pasta',60,now,2);
assert.ok(oven&&pasta);
assert.equal(guideExtraCreate(rows,' horno ',60,now,3),null);
assert.equal(guideExtraCreate(rows,'Corto',10,now,3),null);
assert.equal(guideExtraRemaining(oven,now+20000),100);
assert.equal(guideExtraTransition(pasta,'pause',now+20000),true);
assert.equal(guideExtraRemaining(pasta,now+50000),40);
assert.equal(guideExtraTransition(pasta,'resume',now+50000),true);
assert.equal(guideExtraRemaining(oven,now+50000),70);
assert.equal(JSON.stringify(guideExtraExpire(rows,now+90000)),JSON.stringify(['Pasta']));
assert.equal(JSON.stringify(guideExtraExpire(rows,now+120000)),JSON.stringify(['Horno']));
assert.equal(guideExtraExpire(rows,now+130000).length,0);
assert.ok(!main.slice(main.indexOf('function guideMove('),main.indexOf('function guideTick(')).includes('guideStop()'));
console.log('PASS: independent timers, pause/resume, expiry and step navigation guard');


assert.equal(extraContext.guideExtraError([], 'Salsa',120),'');
assert.match(extraContext.guideExtraError(rows,'PASTA',120),/Ya existe/);
assert.match(extraContext.guideExtraError(rows,'',120),/nombre/);
assert.match(extraContext.guideExtraError(rows,'Salsa',0),/duración/);
assert.ok(guideExtraCreate(rows,'Salsa',120,now,4));
console.log('PASS: second named timer and explicit validation reasons');


const alarmCode=main.slice(main.indexOf('function guideAlarmMerge('),main.indexOf('const guideAlarmOptions='));
const alarmContext=vm.createContext({});
vm.runInContext(alarmCode,alarmContext);
assert.equal(JSON.stringify(alarmContext.guideAlarmMerge(['Pasta'],['Pasta','Salsa'])),JSON.stringify(['Pasta','Salsa']));
assert.ok(main.includes("guideAlarmRaise(['Temporizador principal'])"));
assert.ok(main.includes('guideAlarmRaise(done)'));
assert.ok(main.includes('guideAlarmRender();guideDraftSave();d.scrollTop=0'));
assert.ok(main.includes('guideAlarmStopSound()'));
console.log('PASS: alarm aggregation, main and additional timer triggers');

const draftHelpers=main.slice(main.indexOf('function guideRecipeSignature('),main.indexOf('function guideDraftRead('));
const draftContext=vm.createContext({guideSteps:r=>r.steps.split('. ').filter(Boolean),guideExtraKey:n=>n.trim().toLowerCase()});
vm.runInContext(draftHelpers,draftContext);
const recipe={name:'Pasta',steps:'Hervir. Servir',ingredients:[['Pasta',100,'g']]};
const draft={v:1,saved:100000,recipe:draftContext.guideRecipeSignature(recipe),step:1,servings:3,checked:[0],main:{end:110000,left:60,finished:false},extras:[{id:1,name:'Salsa',end:0,left:45,finished:false}],alarms:[]};
assert.equal(draftContext.guideDraftValidate(draft,[recipe],120000).i,0);
assert.equal(draftContext.guideDraftValidate({...draft,step:3},[recipe],120000),null);
assert.equal(draftContext.guideDraftValidate({...draft,checked:[9]},[recipe],120000),null);
assert.equal(draftContext.guideDraftValidate(draft,[{...recipe,steps:'Otra receta'}],120000),null);
assert.equal(draftContext.guideDraftValidate({...draft,extras:[draft.extras[0],draft.extras[0]]},[recipe],120000),null);
assert.ok(main.includes("window.addEventListener('pagehide',guideDraftSave)"));
console.log('PASS: draft validation, recipe identity, paused and expired timer recovery inputs');

assert.ok(main.includes('guide-draft-highlight'));
assert.ok(main.includes('html=guideDraftCard()+html'));
assert.ok(main.includes('localStorage.getItem(guideSessionKey)!==serialized'));
console.log('PASS: visible recovery card and verified persistence');

const alarmPrefsCode=main.slice(main.indexOf('const guideAlarmOptions='),main.indexOf('function guideAlarmPrefs()'));
const patternCode=main.slice(main.indexOf('function guideAlarmPattern('),main.indexOf('function guideAlarmSettingsMarkup('));
const soundContext=vm.createContext({});
vm.runInContext(alarmPrefsCode+patternCode,soundContext);
assert.equal(soundContext.guideAlarmNormalize({sound:'bad',volume:500}).sound,'classic');
assert.equal(soundContext.guideAlarmNormalize({sound:'siren',volume:500}).volume,100);
assert.equal(soundContext.guideAlarmNormalize({sound:'bell',volume:-20}).volume,0);
assert.equal(soundContext.guideAlarmNormalize(null).volume,65);
for(const sound of ['classic','siren','bell'])for(const n of soundContext.guideAlarmPattern(sound)){assert.ok(n.at+n.duration<4);assert.ok(n.level<=1);assert.ok(n.from>0&&n.to>0)}
assert.equal(soundContext.guideAlarmPattern('siren')[0].to,1000);
console.log('PASS: alarm selection, volume boundaries and sound timing');

assert.ok(main.includes('html=settingsAlarmScreen()+html+backupScreen()+pwaScreen()'));
assert.ok(main.includes('onclick="settingsAlarmPreview()"'));
assert.ok(main.includes('onclick="settingsAlarmStopPreview()"'));
assert.ok(main.includes("['ajustes','alarmas'].includes(tab)"));
console.log('PASS: standalone alarm preview in settings');

assert.ok(html.includes('data-tab="alarmas"'));
assert.ok(main.includes("if(tab==='alarmas')html=settingsAlarmScreen()"));
console.log('PASS: dedicated alarm menu and route');

const gainContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function guideAlarmGain('),main.indexOf('function guideAlarmBeep(')),gainContext);
const gain=gainContext.guideAlarmGain;
assert.equal(gain(0),0);
assert.equal(gain(100),.55);
assert.equal(gain(150),.55);
assert.equal(gain(-10),0);
assert.ok(gain(25)<gain(50)/7.9);
assert.ok(gain(50)<gain(100)/7.9);
assert.ok(gain(75)>gain(50));
console.log('PASS: nonlinear alarm volume response and bounded gain');

const auditContext=vm.createContext({db:{}});
const recipeStart=main.indexOf('const recipes=['),recipeEnd=main.indexOf("const app=document.getElementById('app')",recipeStart);
vm.runInContext(main.slice(recipeStart,recipeEnd)+'\nthis.auditRecipes=recipes;',auditContext);
vm.runInContext(main.slice(main.indexOf('function recipeAuditReport('),main.indexOf('function recipeAuditScreen(')),auditContext);
const recipeAudit=auditContext.recipeAuditReport(auditContext.auditRecipes);
const requiredRecipes=JSON.parse(readFileSync(new URL('../data/recipe-baseline.json',import.meta.url),'utf8'));
const effectiveNames=new Set(auditContext.auditRecipes.map(r=>r.name));
assert.equal(effectiveNames.size,auditContext.auditRecipes.length,'Duplicate recipe names');
const missingRecipes=requiredRecipes.filter(n=>!effectiveNames.has(n));
assert.deepEqual(missingRecipes,[],'Previously published recipes missing');
assert.ok(recipeAudit.total>=requiredRecipes.length,'Catalog unexpectedly shrank');
assert.equal(recipeAudit.inventory.filter(r=>r.flags.includes('estructura')).length,0);
assert.equal(recipeAudit.similar.length,0);
assert.ok(recipeAudit.counts.categories.Postre>=17,'Dessert catalog unexpectedly shrank');
for(const name of ['Arroz con leche','Flan de huevo','Gató de almendra','Tiramisú sin huevo','Tarta de queso al horno'])assert.ok(effectiveNames.has(name),'Missing dessert: '+name);
assert.ok(main.includes("if(tab==='auditoria')html=recipeAuditScreen()"));
console.log('PASS: full effective recipe inventory',JSON.stringify({total:recipeAudit.total,origins:recipeAudit.counts.origins,categories:recipeAudit.counts.categories,brief:recipeAudit.inventory.filter(r=>r.flags.includes('instrucciones breves')).length,repeated:recipeAudit.inventory.filter(r=>r.flags.includes('ingrediente repetido')).length}));

const photoContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('const dishPhotos='),main.indexOf('function dishPhoto('))+'\nthis.photos=dishPhotos;this.verified=verifiedDishPhotoMetadata;',photoContext);
vm.runInContext(main.slice(main.indexOf('function photoFileKey('),main.indexOf('let photoBatchRunning=')),photoContext);
const photoRows=photoContext.photoAuditReport(auditContext.auditRecipes,photoContext.photos,photoContext.verified);
assert.equal(photoRows.length,recipeAudit.total);
assert.equal(photoRows.filter(r=>r.file).length,107);
assert.equal(photoRows.filter(r=>r.verified).length,9);
assert.equal(photoRows.filter(r=>r.shared).length,4);
assert.ok(photoRows.filter(r=>r.file).every(r=>r.author&&r.license));
console.log('PASS: photo inventory, attribution and reused images');

const candidateContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function photoFileKey('),main.indexOf('function photoReviewQueue(')),candidateContext);
vm.runInContext(main.slice(main.indexOf('function photoCandidateLicense('),main.indexOf('function photoBatchMarkup(')),candidateContext);
assert.equal(candidateContext.photoCandidateLicense('CC BY-SA 4.0'),'CC BY-SA 4.0');
assert.equal(candidateContext.photoCandidateLicense('CC BY-NC 4.0'),null);
assert.equal(candidateContext.photoCandidateLicense('All rights reserved'),null);
const sample={title:'File:Example.jpg',imageinfo:[{mime:'image/jpeg',thumburl:'https://upload.wikimedia.org/example.jpg',extmetadata:{Artist:{value:'<b>Author</b>'},LicenseShortName:{value:'CC BY 4.0'}}}]};
assert.equal(candidateContext.photoCandidateFromPage(sample,new Set(['Example.jpg'])).shared,true);
assert.equal(candidateContext.photoCandidateFromPage({...sample,imageinfo:[{...sample.imageinfo[0],thumburl:'https://other.invalid/example.jpg'}]},new Set()),null);
console.log('PASS: photo candidate licensing, attribution, duplicate and image host checks');

const missionContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('const missionRewards='),main.indexOf('function missionKey(')),missionContext);
const missions=missionContext.missionList(auditContext.auditRecipes,photoContext.photos,{});
assert.equal(missions.length,recipeAudit.total-photoRows.filter(r=>r.file).length);
assert.ok(missions.every(r=>r.points===100&&!photoContext.photos[r.name]));
assert.equal(missionContext.missionList([{name:'Example'}],{}, {Example:'local.jpg'}).length,0);
assert.ok(main.includes("if(tab==='misiones')html=missionScreen()"));
assert.ok(main.includes("const draft={id:"));
console.log('PASS: photo missions derived from missing photos and local draft route');

const missionServerTest=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function missionServerPoints('),main.indexOf('function missionServerPanel(')),missionServerTest);
assert.equal(missionServerTest.missionServerPoints([{user_id:'a',status:'approved',points:100},{user_id:'a',status:'pending',points:0},{user_id:'b',status:'approved',points:30}],'a'),100);
assert.ok(main.includes('/rest/v1/kitchen_photo_contributions'));
assert.ok(main.includes("missionServerOwner!==(personal.user||'')"));
console.log('PASS: contribution server integration and scoped points display');

const communityTest=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function communityValidImage('),main.indexOf('async function communityPublicRequest(')),communityTest);
assert.equal(communityTest.communityValidImage('data:image/jpeg;base64,/9j/AAAA'),true);
assert.equal(communityTest.communityValidImage('data:image/svg+xml;base64,AAAA'),false);
assert.equal(communityTest.communityValidImage('https://example.com/image.jpg'),false);
assert.equal(communityTest.communityValidImage('data:image/jpeg;base64,/9j/'+ 'A'.repeat(700000)),false);
assert.ok(main.includes('/rest/v1/kitchen_photo_publication_consent'));
assert.ok(main.includes("function missionPublish()"));
assert.ok(main.includes("communityHas(r.name))return communityPhotoMarkup(r)"));
console.log('PASS: public photo validation, consent and publication integration');

assert.ok(main.includes('r.id===communityPublishId'));
assert.ok(main.includes('communityObserver.observe(el.parentElement)'));

const leaderTest=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function leaderboardPeriods('),main.indexOf('function leaderboardScope(')),leaderTest);
const leaderDate=Date.UTC(2026,11,9),leaderRows=[{nickname:'Chef_A',week_start:'2026-12-07',month_start:'2026-12-01',weekly:100,monthly:200,total:300},{nickname:'Chef_B',week_start:'2026-11-30',month_start:'2026-12-01',weekly:500,monthly:500,total:500}];
assert.equal(leaderTest.leaderboardRank(leaderRows,'weekly',leaderDate).length,1);
assert.equal(leaderTest.leaderboardRank(leaderRows,'monthly',leaderDate)[0].nickname,'Chef_B');
assert.equal(leaderTest.leaderboardRank(leaderRows,'total',leaderDate)[0].score,500);
assert.ok(main.includes("if(tab==='clasificacion')html=leaderboardScreen()"));
console.log('PASS: leaderboard period boundaries and ranks');

const culinaryTest=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('const culinaryLevels='),main.indexOf('function culinaryProgressMarkup(')),culinaryTest);
for(const [n,level,next] of [[0,null,'Aprendiz'],[1,'Aprendiz','Cocinero'],[5,'Cocinero','Chef'],[25,'Chef','Chef experto'],[50,'Chef experto','Maestro culinario'],[100,'Maestro culinario',null]]){const p=culinaryTest.culinaryProgress(n);assert.equal(p.level?.name||null,level);assert.equal(p.next?.name||null,next)}
assert.equal(culinaryTest.culinaryProgress(3).progress,50);
assert.equal(culinaryTest.culinaryProgress(101).progress,100);
const badgeRows=[{user_id:'a',status:'pending',points:100,recipe:'X'},{user_id:'b',status:'approved',points:100,recipe:'Y'},{user_id:'a',status:'approved',points:30,recipe:'Z'}];
assert.equal(culinaryTest.culinaryBadges(badgeRows,'a').find(b=>b.name==='Pionero fotográfico').earned,false);
assert.equal(culinaryTest.culinaryBadges(badgeRows,'a').find(b=>b.name==='Ojo culinario').earned,true);
assert.ok(main.includes("if(tab==='insignias')html=culinaryScreen()"));
console.log('PASS: culinary levels, progress and approved-only badges');

const rewardTest=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function rewardBalance('),main.indexOf('function rewardScope(')),rewardTest);
assert.equal(rewardTest.rewardBalance(500,[{cost:150},{cost:300}]),50);
assert.equal(rewardTest.rewardBalance(10,[{cost:150}]),0);
assert.ok(main.includes("if(tab==='recompensas')html=rewardScreen()"));
assert.ok(main.includes("JSON.stringify({reward_code:item.code,cost:item.cost})"));
assert.equal(rewardTest.rewardBalance(500,[{cost:150}],100),250);
console.log('PASS: reward balance, route and server-controlled cost');

const familyPermissionContext=vm.createContext({personal:{user:'owner'},family:{invites:[]}});
vm.runInContext(main.slice(main.indexOf('function familyCanEdit('),main.indexOf('function familyScreen(')),familyPermissionContext);
const permissionHome={id:'house',owner_id:'owner'};
assert.equal(familyPermissionContext.familyCanEdit(permissionHome,'can_pantry'),true);
familyPermissionContext.personal.user='member';
familyPermissionContext.family.invites=[{household_id:'house',invitee_id:'member',accepted:true,can_pantry:true,can_budget:false}];
assert.equal(familyPermissionContext.familyCanEdit(permissionHome,'can_pantry'),true);
assert.equal(familyPermissionContext.familyCanEdit(permissionHome,'can_budget'),false);
familyPermissionContext.family.invites[0].accepted=false;
assert.equal(familyPermissionContext.familyCanEdit(permissionHome,'can_pantry'),false);
assert.equal(familyPermissionContext.familyCanEdit({id:'other',owner_id:'other'},'can_pantry'),false);
console.log('PASS: household permission UI guards');

const memberNameContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function familyMemberName('),main.indexOf('function familyPermissionForm(')),memberNameContext);
assert.equal(memberNameContext.familyMemberName({member_name:' Natalia '}),'Natalia');
assert.equal(memberNameContext.familyMemberName({member_name:''}),'Familiar sin nombre');
console.log('PASS: household member display names');

const profilesContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('const familyPermissionFields='),main.indexOf('function familyMemberName(')),profilesContext);
assert.equal(profilesContext.familyPermissionProfile({}),'invitado');
assert.equal(profilesContext.familyPermissionProfile({can_shopping:true}),'infantil');
assert.equal(profilesContext.familyPermissionProfile({can_pantry:true}),'personalizado');
assert.equal(profilesContext.familyPermissionProfile({can_pantry:true,can_shopping:true,can_budget:true,can_expenses:true,can_usage:true}),'adulto');
const controls=Object.fromEntries(['can_pantry','can_shopping','can_budget','can_expenses','can_usage'].map(k=>[k,{checked:true}]));
const select={value:'infantil',form:{elements:{namedItem:k=>controls[k]}}};
profilesContext.familyApplyPermissionProfile(select);
assert.equal(controls.can_shopping.checked,true);
assert.equal(controls.can_budget.checked,false);
select.value='personalizado';profilesContext.familyApplyPermissionProfile(select);assert.equal(controls.can_shopping.checked,true);
assert.ok(profilesContext.familyPermissionProfileMarkup({}).includes('Invitado'));
console.log('PASS: permission presets and preservation of custom permissions');

const activityContext=vm.createContext({personal:{user:'owner'},card:x=>x});
vm.runInContext(main.slice(main.indexOf('const familyActivityLabels='),main.indexOf('async function familyActivityLoad(')),activityContext);
assert.ok(activityContext.familyActivityScreen({owner_id:'other'}).includes('reservado'));
assert.ok(activityContext.familyActivityScreen({owner_id:'owner'}).includes('Consultar actividad'));
assert.ok(main.includes("familySection==='activity'"));
console.log('PASS: household activity administrator screen');

const notificationContext=vm.createContext({familyValidItems:x=>x||[],familyExpenseRows:h=>h.expenses||[],familyPermissionFields:[['can_pantry'],['can_shopping']],Date});
vm.runInContext(main.slice(main.indexOf('function familyNotificationRows('),main.indexOf('function familySmartNoticeRows(')),notificationContext);
const notificationDate=new Date(2026,11,11,12);
const notificationHome={id:'h',pantry:[{id:'p',name:'Leche',expiry:'2026-12-12'}],shopping:[{id:'s',name:'Pan',done:false}],expenses:[{date:'2026-12-10',cents:8500}],budget_cents:10000};
const alerts=notificationContext.familyNotificationRows(notificationHome,[],'u',notificationDate);
assert.equal(alerts.length,3);
assert.ok(alerts.some(x=>x.id==='budget:2026-12:near'));
assert.ok(alerts.some(x=>x.id==='shopping:s'));
assert.ok(alerts.some(x=>x.id==='expiry:p:2026-12-12:false'));
assert.equal(notificationContext.familyNotificationRows(null,[],'u',notificationDate).length,0);
assert.ok(main.includes("familySection==='notifications'"));
console.log('PASS: family notification date, shopping and budget boundaries');

const priorityContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('const familyNoticeTypes='),main.indexOf('function familyNoticeScope(')),priorityContext);
assert.equal(priorityContext.familyNoticePriority({id:'expiry:p:2026-12-10:true'}),3);
assert.equal(priorityContext.familyNoticePriority({id:'budget:2026-12:near'}),2);
assert.equal(priorityContext.familyNoticePriority({id:'shopping:s'}),1);
assert.ok(main.includes('resolution=ignore-duplicates'));
console.log('PASS: notification priorities and idempotent read synchronization');

const expiryContext=vm.createContext({Date});
vm.runInContext(main.slice(main.indexOf('function familyExpiryLevel('),main.indexOf('function familyExpiryChoices(')),expiryContext);
for(const [date,expected] of [['2026-12-10','past'],['2026-12-11','today'],['2026-12-14','soon'],['2026-12-15','later'],['','unknown']])assert.equal(expiryContext.familyExpiryLevel({expiry:date},'2026-12-11'),expected);
assert.equal(expiryContext.familyExpiryScore({alloc:[{i:0,qty:1},{i:0,qty:2},{i:1,qty:1}]},[{expiry:'2026-12-12'},{expiry:'2026-12-10'}],'2026-12-11'),1);
assert.ok(main.includes("familySection==='expiry'"));
console.log('PASS: expiry date boundaries and unique priority lots');

const restockContext=vm.createContext({Date,familyValidItems:x=>x||[],familyUsageRows:h=>h.food_usage||[],ingredientKey:x=>x.toLowerCase(),unitFactor:(a,b)=>a===b?1:a==='kg'&&b==='g'?1000:0});
vm.runInContext(main.slice(main.indexOf('function familyPlanGroup('),main.indexOf('function familyPlanGroup('))+main.slice(main.indexOf('function familyPlanGroup('),main.indexOf('function familyPlanGroup('))+main.slice(main.indexOf('function familyRestockRows('),main.indexOf('function familyRestockKey(')),restockContext);
vm.runInContext('function familyPlanGroup(items){const m=new Map();for(const x of items){const unit=x.unit==="kg"?"g":x.unit,key=ingredientKey(x.name)+"|"+unit;if(!m.has(key))m.set(key,{name:x.name,unit,qty:0});m.get(key).qty+=x.qty*unitFactor(x.unit,unit)}return [...m.values()]} function familyFoodQty(items,name,unit){return items.filter(x=>ingredientKey(x.name)===ingredientKey(name)).reduce((a,x)=>a+x.qty*unitFactor(x.unit,unit),0)}',restockContext);
const restockHome={pantry:[{name:'Arroz',unit:'g',qty:100}],shopping:[{name:'Arroz',unit:'g',qty:50,done:false}],food_usage:[{name:'Arroz',unit:'g',qty:300,kind:'used',date:'2026-12-01'},{name:'Arroz',unit:'g',qty:300,kind:'used',date:'2026-12-02'},{name:'Arroz',unit:'g',qty:300,kind:'used',date:'2026-12-03'}]};
const restock=restockContext.familyRestockRows(restockHome,{},new Date(2026,11,11,12))[0];
assert.equal(restock.rate,30);assert.equal(restock.suggested,60);
assert.equal(restockContext.familyRestockRows({...restockHome,food_usage:[]},{},new Date(2026,11,11,12))[0].rate,null);
assert.ok(main.includes("familySection==='restock'"));
console.log('PASS: recorded consumption, pending purchase subtraction and insufficient history');

const expiryHome={pantry:[{name:'Yogur',unit:'ud',qty:4,expiry:'2026-12-12',expiryType:'Caducidad'},{name:'Yogur',unit:'ud',qty:2,expiry:'2026-12-30',expiryType:'Caducidad'}],shopping:[],food_usage:[1,2,3].map(d=>({name:'Yogur',unit:'ud',qty:10,kind:'used',date:'2026-12-0'+d}))};
const expiryNow=new Date(2026,11,11,12);
const expiryForecast=restockContext.familyRestockRows(expiryHome,{},expiryNow,7)[0];
assert.equal(expiryForecast.loss,2);assert.equal(expiryForecast.effective,4);assert.equal(expiryForecast.suggested,3);
assert.equal(restockContext.familyRestockRows(expiryHome,{},expiryNow,3)[0].suggested,0);
assert.equal(restockContext.familyRestockRows(expiryHome,{},expiryNow,14)[0].suggested,10);
const bestBefore={...expiryHome,pantry:expiryHome.pantry.map(p=>({...p,expiryType:'Consumo preferente'}))};
assert.equal(restockContext.familyRestockRows(bestBefore,{},expiryNow,7)[0].loss,0);
assert.equal(restockContext.familyRestockRows({...expiryHome,food_usage:[]},{},expiryNow,7)[0].loss,0);
console.log('PASS: FEFO forecast, horizons and best-before distinction');


const bubbleContext=vm.createContext({ingredientKey:x=>x.toLowerCase(),Date});
const bubbleDateStart=main.indexOf('function marketValidDate('),bubbleDateEnd=main.indexOf('\n',bubbleDateStart);
assert.ok(bubbleDateStart>=0&&bubbleDateEnd>bubbleDateStart);
vm.runInContext(main.slice(bubbleDateStart,bubbleDateEnd),bubbleContext);
vm.runInContext(main.slice(main.indexOf('function marketIngredientKey('),main.indexOf('function publishedMarketOffer(')),bubbleContext);
vm.runInContext(main.slice(main.indexOf('function marketBubbleReferences('),main.indexOf('function marketBubbleMarkup(')),bubbleContext);
assert.equal(bubbleContext.marketIngredientKey('AOVE'),'aceite de oliva virgen extra');
assert.notEqual(bubbleContext.marketIngredientKey('AOVE'),bubbleContext.marketIngredientKey('Aceite de oliva suave'));
assert.equal(bubbleContext.marketIngredientMatches('Aceite de oliva suave','Aceite de oliva'),true);
assert.equal(bubbleContext.marketIngredientMatches('AOVE','Aceite de oliva'),true);
assert.equal(bubbleContext.marketIngredientMatches('Aceite de oliva suave','AOVE'),false);
assert.equal(bubbleContext.marketIngredientMatches('Aceite de girasol','Aceite de oliva'),false);
assert.equal(bubbleContext.marketIngredientMatches('Aceite de oliva','Aceite de oliva suave'),false);
assert.notEqual(bubbleContext.marketIngredientKey('Atún al natural'),bubbleContext.marketIngredientKey('Atún en aceite'));
assert.equal(bubbleContext.marketIngredientKey('Manzanas'),'manzana');
const bubbleRows=bubbleContext.marketBubbleReferences('Tomate',1,'kg',['Aldi','Lidl','Eroski'],[['Tomate','Aldi','Tomate',2,1,'2026-12-13','https://aldi.es','2026-12-09'],['Tomate','Lidl','Tomate',1,1,'2026-12-09','https://lidl.es','2026-12-09']],'2026-12-11',()=>null);
assert.equal(bubbleRows.length,3);assert.equal(bubbleRows[0].state,'current');assert.equal(bubbleRows[1].state,'old');assert.equal(bubbleRows[2].state,'missing');
console.log('PASS: all stores retained, expired references distinguished');

const geoBubbleContext=vm.createContext({marketGeoChain:(n,b)=>b||n,marketGeoDistance:(a,b,c,d)=>Math.abs(a-c)+Math.abs(b-d)});
vm.runInContext(main.slice(main.indexOf('function marketNearestChain('),main.indexOf('function marketBubbleDistances(')),geoBubbleContext);
const geoBubblePlaces=[{name:'Sucursal A',brand:'Lidl',lat:2,lon:0},{name:'Sucursal B',brand:'Lidl',lat:1,lon:0},{name:'Sucursal C',brand:'Aldi',lat:7,lon:0}];
assert.equal(geoBubbleContext.marketNearestChain(geoBubblePlaces,{lat:0,lon:0},'Lidl').name,'Sucursal B');
assert.equal(geoBubbleContext.marketNearestChain(geoBubblePlaces,{lat:0,lon:0},'Aldi'),null);
assert.equal(geoBubbleContext.marketNearestChain(geoBubblePlaces,null,'Lidl'),null);
console.log('PASS: nearest supermarket per chain, missing location and radius');

const bubbleSortContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function marketBubbleOrderValue('),main.indexOf('function marketBubbleControls(')),bubbleSortContext);
assert.equal(bubbleSortContext.marketBubbleOrderValue('net',10,3,0.25),11.5);
assert.equal(bubbleSortContext.marketBubbleOrderValue('net',10,undefined,0.25),Infinity);
assert.equal(bubbleSortContext.marketBubbleOrderValue('distance',NaN,2,0.25),2);
console.log('PASS: supermarket ordering and explicitly approximate round-trip cost');

const coverageContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function familyBasketCoverage('),main.indexOf('function familyBasketMarkup(')),coverageContext);
const coverageRows=coverageContext.familyBasketCoverage([{offers:[{store:'A',cost:2},{store:'B',cost:1}]},{offers:[{store:'A',cost:3}]}],['A','B','C']);
assert.equal(coverageRows[0].complete,true);assert.equal(coverageRows[0].cents,500);assert.equal(coverageRows[1].complete,false);assert.equal(coverageRows[1].covered,1);assert.equal(coverageRows[2].covered,0);
console.log('PASS: complete basket coverage, partial subtotal and missing stores');

const historicalContext=vm.createContext({ingredientKey:x=>x.toLowerCase()});
vm.runInContext(main.slice(main.indexOf('function marketIngredientKey('),main.indexOf('function publishedMarketOffer(')),historicalContext);
vm.runInContext(main.slice(main.indexOf('function marketHistoricalReference('),main.indexOf('function marketBubbleMarkup(')),historicalContext);
assert.equal(historicalContext.marketHistoricalReference([{store:'Alcampo',ingredient:'Arroz',price:1,kg:1,retrieved:'2026-12-01'}],'Arroz','Alcampo','kg','2026-12-12').price,1);
assert.equal(historicalContext.marketHistoricalReference([{store:'Alcampo',ingredient:'Arroz',price:1,kg:1,retrieved:'2026-12-01'},{store:'Alcampo',ingredient:'Arroz',price:2,kg:1,retrieved:'2026-12-10'},{store:'Alcampo',ingredient:'Arroz',price:.5,kg:1,retrieved:'2026-12-13'}],'Arroz','Alcampo','kg','2026-12-12').price,2);
assert.equal(historicalContext.marketHistoricalReference([],'Arroz','Alcampo','kg'),null);
assert.ok(main.includes("state:'historical'"));
console.log('PASS: archived price fallback remains separate from current offers');

const quickContext=vm.createContext({ingredientKey:x=>String(x).toLowerCase()});
vm.runInContext(main.slice(main.indexOf('const quickFoodFormats='),main.indexOf('function quickFoodScope(')),quickContext);
assert.equal(quickContext.quickFoodFind('lech')[0][0],'Leche');assert.equal(quickContext.quickFoodFind('huevos')[0][2][0][0],6);assert.equal(quickContext.quickFoodFind('zzzz').length,0);
assert.ok(main.includes('app.innerHTML=html;quickFoodBind();'));
console.log('PASS: common food formats and autocomplete');

const commercialContext=vm.createContext({ingredientKey:x=>String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/^patatas$/,'patata')});
vm.runInContext(main.slice(main.indexOf('const quickCommercialFoods='),main.indexOf('function quickCommercialMarkup(')),commercialContext);
const potatoFormats=commercialContext.quickCommercialFind('patatas');
assert.ok(potatoFormats.some(x=>x.name==='Patatas fritas congeladas'&&x.qty===1&&x.unit==='kg'&&x.place==='Congelador'));
assert.ok(potatoFormats.some(x=>x.name==='Patatas frescas en malla'&&x.qty===5&&x.unit==='kg'));
assert.equal(commercialContext.quickCommercialFind('zzzz').length,0);
assert.ok(commercialContext.quickCommercialFind('plátano').some(x=>x.qty===1&&x.unit==='kg'));
assert.ok(commercialContext.quickCommercialFind('platano').some(x=>x.qty===1&&x.unit==='kg'));
assert.ok(commercialContext.quickCommercialFind('banana').some(x=>x.unit==='kg'));
console.log('PASS: commercial food variants and package formats');

assert.ok(main.includes('if(quickCommercialMarkup(form,out,input.value))return;'));
assert.ok(main.includes('Math.min(shown+6,entries.length)'));
assert.ok(html.includes('min-height:72px!important'));
assert.ok(main.includes("form.dataset.quickSelected=r.name"));
console.log('PASS: autocomplete pagination, selection collapse and scoped layout guards');

const quickPriceContext=vm.createContext({Date});
vm.runInContext(main.slice(main.indexOf('function quickProductPriceRows('),main.indexOf('function quickProductPriceMarkup(')),quickPriceContext);
const quickPriceRows=quickPriceContext.quickProductPriceRows({name:'Patatas frescas en malla',qty:5,unit:'kg'},['A','B','C'],[['Patata','A','Patatas frescas en malla',6,5,'2026-12-13','https://example.com','2026-12-12'],['Patata','B','Patatas fritas congeladas',2,5,'2026-12-13','https://example.com','2026-12-12'],['Patata','C','Patatas frescas en malla',1,1,'2026-12-13','https://example.com','2026-12-12']],'2026-12-12',()=>null);
assert.equal(quickPriceRows[0].price,6);assert.equal(quickPriceRows[1].state,'missing');assert.equal(quickPriceRows[2].state,'missing');
assert.ok(html.includes('quick-price-grid'));
console.log('PASS: shopping suggestion exact product and pack price matching');

const milkRows=quickPriceContext.quickProductPriceRows({name:'Leche entera UHT',qty:1,unit:'l'},['Alcampo'],[],'2026-12-12',()=>null,[{name:'Leche entera UHT',store:'Alcampo',basis:'l',amount:1,price:.96,checked:'2026-12-12',valid:'2026-12-14'}]);assert.equal(milkRows[0].price,.96);
const tomatoRows=quickPriceContext.quickProductPriceRows({name:'Tomates frescos en rama',qty:1,unit:'kg'},['Aldi'],[['Tomate','Aldi','Tomate en rama',1.85,1,'2026-12-13','https://example.com','2026-12-09']],'2026-12-12',()=>null);assert.equal(tomatoRows[0].price,1.85);
console.log('PASS: typed litre prices and explicit commercial aliases');


const typedFamilyContext=vm.createContext({ingredientKey:x=>x.toLowerCase(),unitFactor:(a,b)=>a===b?1:({ 'ml:l':0.001,'g:kg':0.001 })[a+':'+b]||0,marketValidDate:x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)});
vm.runInContext(main.slice(main.indexOf('function marketIngredientKey('),main.indexOf('function publishedMarketOffer(')),typedFamilyContext);
vm.runInContext(main.slice(main.indexOf('function familyCatalogCandidates('),main.indexOf('function marketBubbleReferences(')),typedFamilyContext);
const typedFamilyOffers=[{name:'Aceite',store:'A',description:'Botella',price:4,amount:1,basis:'l',checked:'2026-12-10',valid:'2026-12-15'},{name:'Aceite',store:'B',description:'Caducado',price:1,amount:1,basis:'l',checked:'2026-12-01',valid:'2026-12-09'},{name:'Huevo',store:'A',description:'Docena',price:3,amount:12,basis:'unidad',checked:'2026-12-10',valid:'2026-12-15'}];
const oilFamily=typedFamilyContext.familyCatalogCandidates({name:'Aceite',qty:1500,unit:'ml'},[],'2026-12-12',typedFamilyOffers);
assert.equal(oilFamily.length,1);assert.equal(oilFamily[0].packs,2);assert.equal(oilFamily[0].cost,8);
const eggFamily=typedFamilyContext.familyCatalogCandidates({name:'Huevo',qty:6,unit:'ud'},[],'2026-12-12',typedFamilyOffers);
assert.equal(eggFamily[0].cost,3);assert.equal(eggFamily[0].basis,'unidad');
assert.equal(typedFamilyContext.familyCatalogCandidates({name:'Aceite',qty:1,unit:'kg'},[],'2026-12-12',typedFamilyOffers).length,0);
console.log('PASS: family basket typed units, whole packs, expiry and incompatible units');

const nationalChainContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function marketGeoChain('),main.indexOf('let marketRadius=')),nationalChainContext);
for(const [name,brand,expected] of [
 ['Carrefour Express','','Carrefour'],['Eroski City','','Eroski'],['DIA Market','','DIA'],['Supermercado Dia','','DIA'],['Bonpreu','','Bonpreu / Esclat'],['Esclat','','Bonpreu / Esclat'],['Eurospar','','SPAR'],['SuperDino','','HiperDino'],['Hipercentro','','Hiper Centro'],['Ahorramás','','Ahorramás'],['Covirán','','Covirán'],['Supermercados MAS','','MAS'],['Sucursal 12','Family Cash','Family Cash'],['Tienda del día','',''],['Más que fruta','',''],['Charter','',''],['Tienda independiente','','']
])assert.equal(nationalChainContext.marketGeoChain(name,brand),expected,name);
console.log('PASS: Spanish supermarket brand recognition and independent store exclusions');

const marketPageContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function marketPageSlice('),main.indexOf('function marketPaginate(')),marketPageContext);
for(const [total,page,pages,current,start,end] of [[0,1,1,1,0,6],[6,1,1,1,0,6],[7,2,2,2,6,12],[25,5,5,5,24,30],[7,99,2,2,6,12],[12,-1,2,1,0,6]]){const p=marketPageContext.marketPageSlice(total,page);assert.deepEqual([p.pages,p.current,p.start,p.end],[pages,current,start,end]);}
console.log('PASS: supermarket pagination six per page and page bounds');

// Food recognition must recover after timeout and navigation.
assert.ok(main.includes('function foodVisionTimeout('));
assert.ok(main.includes('foodVisionGeneration++;foodVisionBusy=false;'));
assert.ok(main.includes('foodVisionTimeout(foodVisionModel.classify(crop,20)'));
assert.ok(main.includes('No se recibió ninguna fotografía'));
console.log('PASS: food photo recovery and bounded inference guards');

assert.ok(main.includes('function foodVisionCancel()'));
assert.ok(main.includes('loaded.dispose?.();return'));
assert.ok(main.includes('foodVisionModel=null;throw err'));
console.log('PASS: photo cancellation and model recovery guards');

// Explicitly regional offers must not enter the general shopping pool.
const regionContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function marketUnrestrictedRegion('),main.indexOf('function marketRegionalReferences(')),regionContext);
for(const value of [undefined,null,'No confirmada','Nacional','España',' national '])assert.equal(regionContext.marketUnrestrictedRegion(value),true,String(value));
for(const value of ['Galicia','Mallorca','Madrid','Península','Sucursal 123'])assert.equal(regionContext.marketUnrestrictedRegion(value),false,value);
assert.ok(main.includes('marketProductOffers=uniqueProducts.filter(x=>marketUnrestrictedRegion(x.region))'));
assert.ok(main.includes('[...marketProductOffers,...marketRegionalProductOffers]'));
console.log('PASS: regional price isolation from general shopping pool');

const regionalEvidenceContext=vm.createContext({marketValidDate:x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x),marketGeoChain:(n,b)=>b||n,marketGeoDistance:(a,b,c,d)=>Math.abs(a-c)+Math.abs(b-d)});
vm.runInContext(main.slice(main.indexOf('function marketIslandName('),main.indexOf('function marketScopeLabel(')),regionalEvidenceContext);
const regionalOffer={store:'Eroski',region:'Mallorca',checked:'2026-12-12',valid:'2026-12-15'};
const balearicOffer={...regionalOffer,region:'Illes Balears'};
const galicianOffer={...regionalOffer,region:'Galicia'};
const nearBranch={name:'Eroski',postal:'07001',lat:39.57,lon:2.65};
const nearPosition={lat:39.57,lon:2.65,accuracy:50};
const regionalCheck=(offers,places=[nearBranch],ready=true,position=nearPosition)=>regionalEvidenceContext.marketRegionalReferences(offers,places,'2026-12-12',ready,position,5);
assert.equal(regionalCheck([balearicOffer,galicianOffer]).length,1);
assert.equal(regionalCheck([galicianOffer]).length,0);
assert.equal(regionalCheck([regionalOffer]).length,0);
assert.equal(regionalCheck([balearicOffer],[{...nearBranch,postal:''}]).length,0);
assert.equal(regionalCheck([balearicOffer],[{...nearBranch,name:'Aldi'}]).length,0);
assert.equal(regionalCheck([balearicOffer],[],false).length,0);
assert.equal(regionalCheck([balearicOffer],[nearBranch],true,{...nearPosition,accuracy:2000}).length,0);
assert.equal(regionalCheck([{...balearicOffer,valid:'2026-12-11'}]).length,0);
assert.equal(regionalCheck([{...balearicOffer,validFrom:'2026-12-13'}]).length,0);
console.log('PASS: regional references require matching nearby branch postcode, date and adequate location evidence');

// National regional coverage: all autonomous communities and cities.
for(const [region,postal] of [['Andalucía','41001'],['Aragón','50001'],['Asturias','33001'],['Cantabria','39001'],['Castilla y León','47001'],['Castilla-La Mancha','45001'],['Cataluña','08001'],['Comunitat Valenciana','46001'],['Extremadura','06001'],['Galicia','15001'],['Illes Balears','07001'],['Canarias','35001'],['La Rioja','26001'],['Comunidad de Madrid','28001'],['Región de Murcia','30001'],['Navarra','31001'],['País Vasco','48001'],['Ceuta','51001'],['Melilla','52001']]){
 const o={...regionalOffer,region};
 assert.equal(regionalCheck([o],[{...nearBranch,postal}]).length,1,region);
 assert.equal(regionalCheck([o],[{...nearBranch,postal:'99001'}]).length,0,region);
}
for(const region of ['constructor','__proto__','Península','Mallorca',''])assert.equal(regionalCheck([{...regionalOffer,region}]).length,0,region);
assert.equal(regionalCheck([balearicOffer],[nearBranch],true,{...nearPosition,accuracy:-1}).length,0);
assert.equal(regionalCheck([balearicOffer],[{...nearBranch,lat:NaN}]).length,0);
assert.equal(regionalCheck([balearicOffer],[nearBranch],true,{...nearPosition,lat:NaN}).length,0);
console.log('PASS: 19 Spanish territories, unsupported scopes and invalid coordinates');

// Island and individual branch matching: never infer island from province alone.
for(const island of ['Mallorca','Menorca','Ibiza','Formentera']){
 const o={...regionalOffer,region:island};
 assert.equal(regionalCheck([o],[{...nearBranch,island}]).length,1,island);
 assert.equal(regionalCheck([o],[{...nearBranch,island:''}]).length,0,island);
 assert.equal(regionalCheck([o],[{...nearBranch,island:island==='Mallorca'?'Menorca':'Mallorca'}]).length,0,island);
}
assert.equal(regionalCheck([{...regionalOffer,region:'Ibiza'}],[{...nearBranch,island:'Eivissa'}]).length,1);
assert.equal(regionalCheck([{...balearicOffer,branchId:'osm:node:123'}],[{...nearBranch,branchId:'osm:node:123'}]).length,1);
assert.equal(regionalCheck([{...balearicOffer,branchId:'osm:node:123'}],[{...nearBranch,branchId:'osm:way:123'}]).length,0);
assert.equal(regionalEvidenceContext.marketBranchId('node',123),'osm:node:123');
assert.equal(regionalEvidenceContext.marketBranchId('way',123),'osm:way:123');
assert.equal(regionalEvidenceContext.marketBranchId('node',-1),'');
assert.equal(regionalEvidenceContext.marketBranchId('bad',123),'');
console.log('PASS: island evidence and exact OSM branch identity');

const directoryContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function marketDirectoryMatch('),main.indexOf('let marketBranchDirectory=')),directoryContext);
const branchFixture={id:'a',store:'Lidl',country:'ES',address:'Carrer Aragó 42',postal:'07001',osmId:null};
const placeFixture={branchId:'osm:node:12',streetAddress:'Carrer Arago 42',postal:'07001'};
const directoryMatch=(place=placeFixture,rows=[branchFixture],chain='Lidl')=>directoryContext.marketDirectoryMatch(place,rows,chain);
assert.equal(directoryMatch().id,'a');
assert.equal(directoryMatch({...placeFixture,postal:'07002'}),null);
assert.equal(directoryMatch({...placeFixture,streetAddress:'Carrer Arago 43'}),null);
assert.equal(directoryMatch(placeFixture,[branchFixture],'Aldi'),null);
assert.equal(directoryMatch(placeFixture,[branchFixture,{...branchFixture,id:'b'}]),null);
assert.equal(directoryMatch(placeFixture,[{...branchFixture,osmId:'osm:node:12'}]).id,'a');
assert.equal(directoryMatch(placeFixture,[{...branchFixture,osmId:'osm:way:12'}]),null);
console.log('PASS: official directory exact identity, postal address and ambiguity rejection');

// Branch basket: no substitution across branches, no complete total for partial baskets.
const branchBasketContext=vm.createContext({URL,marketIngredientKey:x=>String(x).toLowerCase()});
vm.runInContext(main.slice(main.indexOf('function branchBasketCosts('),main.indexOf('let marketBranchPriceRows=')),branchBasketContext);
const branchBasketFixture={id:'a',store:'Eroski'};
const branchPriceFixture={branchId:'a',store:'Eroski',scope:'branch',status:'reviewed',stockConfirmed:false,currency:'EUR',scopeEvidence:'Fixture branch evidence',source:'https://www.eroski.es/folleto.pdf',checked:'2026-12-12',validFrom:'2026-12-10',validUntil:'2026-12-15',basis:'kg',ingredient:'Patata',amount:1,price:1.99,description:'Patatas 1 kg'};
const branchItems=[{name:'Patata',qty:1500,unit:'g'}];
const branchCalc=(items=branchItems,prices=[branchPriceFixture],distance=2,cost=.25)=>branchBasketContext.branchBasketCosts(items,branchBasketFixture,prices,'2026-12-12',distance,cost);
assert.equal(branchCalc().subtotal,398);assert.equal(branchCalc().travel,100);assert.equal(branchCalc().total,498);
assert.equal(branchCalc([...branchItems,{name:'Leche',qty:1,unit:'l'}]).total,null);
assert.equal(branchCalc(branchItems,[{...branchPriceFixture,branchId:'b'}]).covered,0);
assert.equal(branchCalc(branchItems,[{...branchPriceFixture,validUntil:'2026-12-11'}]).covered,0);
assert.equal(branchCalc(branchItems,[{...branchPriceFixture,basis:'l'}]).covered,0);
assert.equal(branchCalc(branchItems,[{...branchPriceFixture,scope:'regional'}]).covered,0);
assert.equal(branchCalc(branchItems,[{...branchPriceFixture,validFrom:'2026-12-13'}]).covered,0);
assert.equal(branchCalc(branchItems,[branchPriceFixture],NaN).total,null);
assert.equal(branchCalc([]).complete,false);
assert.equal(branchCalc(branchItems,[branchPriceFixture,{...branchPriceFixture,amount:2,price:3}]).subtotal,300);
console.log('PASS: branch basket completeness, whole packs, date, exact branch and travel cost');
const packGroup={purchaseMode:'fixed_pack',formatGroup:'potatoes-plain',formatEvidence:'Fixture review same product in both sizes'};
const formats=[{...branchPriceFixture,...packGroup,amount:1,price:2,description:'Patatas 1 kg'},{...branchPriceFixture,...packGroup,amount:0.6,price:1.3,description:'Patatas 600 g'}];
let mix=branchCalc(branchItems,formats);assert.equal(mix.subtotal,330);assert.equal(mix.lines[0].offer.purchased,1600);assert.equal(mix.lines[0].offer.surplus,100);assert.equal(mix.lines[0].offer.components.length,2);
assert.equal(branchCalc(branchItems,formats.map(x=>({...x,formatEvidence:''}))).subtotal,390);
assert.equal(branchCalc(branchItems,formats.map((x,i)=>({...x,formatGroup:'different-'+i}))).subtotal,390);
assert.equal(branchCalc(branchItems,formats.map(x=>({...x,conditionalPrice:true}))).covered,0);
assert.equal(branchCalc(branchItems,formats.map(x=>({...x,purchaseMode:'bulk'}))).covered,0);
assert.equal(branchCalc(branchItems,formats.map(x=>({...x,source:'https://www.eroski.es.evil.example/a'}))).covered,0);
assert.equal(branchCalc([{...branchItems[0],store:'Lidl'}],formats).covered,0);
assert.equal(branchCalc([{name:'Aceite de oliva virgen extra',qty:1,unit:'l'}],[{...branchPriceFixture,basis:'l',ingredient:'Aceite de oliva suave'}]).covered,0);
assert.equal(branchCalc([{name:'Patata',qty:1500,unit:'g'}],[{...branchPriceFixture,amount:1,price:0.001}]).covered,0);
const tiedPack=branchCalc(branchItems,[{...branchPriceFixture,amount:1.6,price:3},{...branchPriceFixture,amount:1.5,price:3}]);assert.equal(tiedPack.lines[0].offer.surplus,0);
const consolidated=branchBasketContext.marketConsolidateBasketItems([{name:'Patata',qty:1,unit:'kg'},{name:'patata',qty:500,unit:'g'},{name:'Patata',qty:1,unit:'kg',store:'Lidl'},{name:'Patata',qty:2,unit:'ud'}]);assert.equal(consolidated.length,3);assert.equal(consolidated[0].qty,1500);assert.equal(consolidated[0].unit,'g');
const large=branchCalc([{name:'Patata',qty:50000,unit:'g'}],[{...branchPriceFixture,...packGroup,amount:.997,price:1.99},{...branchPriceFixture,...packGroup,amount:1.001,price:2.1}]);assert.equal(large.lines[0].offer.limited,true);assert.ok(large.lines[0].offer.purchased>=50000);
assert.equal(branchCalc(branchItems,[branchPriceFixture,{...branchPriceFixture,price:2.99}]).covered,0);
// Exhaustive reference of small synthetic 3-format combinations.
for(let seed=1;seed<=65;seed++){
 const need=1+seed%11,sizes=[1+seed%4,2+seed%5,3+seed%6],prices=[1+seed%7,2+seed%11,3+seed%8];
 const inputs=sizes.map((size,i)=>({...branchPriceFixture,...packGroup,basis:'unidad',amount:size,price:prices[i]/100,description:'Format '+i}));
 const got=branchCalc([{name:'Patata',qty:need,unit:'ud'}],inputs).lines[0].offer;
 let expected=null;
 for(let a=0;a<=need;a++)for(let b=0;b<=need;b++)for(let c=0;c<=need;c++){
  const n=a*sizes[0]+b*sizes[1]+c*sizes[2],cost=a*prices[0]+b*prices[1]+c*prices[2],packs=a+b+c;if(n<need)continue;
  if(!expected||cost<expected[0]||(cost===expected[0]&&(n<expected[1]||(n===expected[1]&&packs<expected[2]))))expected=[cost,n,packs];
 }
 assert.deepEqual([got.cents,got.purchased,got.packs],expected,'pack exhaustive seed '+seed);
}
console.log('PASS: mixed documented formats, surplus, exact purchase quantities, safe price evidence and store restrictions');

 // End-to-end logic fixture: actual shared consumption payload feeds actual replenishment functions.
 const integration=vm.createContext({Date,familyCanEdit:()=>true,ingredientKey:x=>x.toLowerCase()});
 const segment=(a,b)=>{const i=main.indexOf(a),j=main.indexOf(b,i);assert.ok(i>=0&&j>i,a);return main.slice(i,j)};
 vm.runInContext(segment('function pantryPackageTotal(','function pantryEdit(id)')+
 segment('function familyPantryFields(','function familyPantryConsume(id)')+
 segment('function familyValidItems(','function familyDateAllowed(')+
 segment('function familyUsageRows(','function familyUsageMonthSet(')+
 segment('function familyPlanGroup(','function familyPlanCost(')+
 segment('function familyFoodQty(','function familyAssist(')+
 segment('function familyRestockRows(','function familyRestockKey(')+
 'function unitFactor(a,b){return pantryQuantityFactor(a,b)}',integration);
 let integrated={pantry:[{id:'m',name:'Leche',qty:3.1,unit:'l'}],shopping:[{name:'Leche',qty:50,unit:'ml',done:false}],food_usage:[]};
 for(let day=1;day<=3;day++){
 const change=integration.familyPantryUsageChanges(integrated,'m',1000,'ml','used','',null,'evt-'+day,'2026-12-0'+day);
 assert.ok(change);integrated={...integrated,...change};
 }
 const prediction=integration.familyRestockRows(integrated,{},new Date(2026,11,12,12))[0];
 assert.equal(prediction.unit,'ml');assert.equal(prediction.days,3);assert.equal(prediction.rate,100);assert.equal(prediction.available,100);assert.equal(prediction.ordered,50);assert.equal(prediction.suggested,550);
 console.log('PASS: shared consumption feeds real restock calculation across units');

// Future campaigns are documented, but must not count as active.
historicalContext.marketValidDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value));
const campaignRecipe=[{ingredients:[['Arroz',100,'g']]}];
const futureCampaign=[{name:'Arroz',basis:'kg',price:2,amount:1,checked:'2026-12-13',validFrom:'2026-12-14',valid:'2026-12-20'}];
assert.equal(historicalContext.recipePriceCoverage(campaignRecipe,[],futureCampaign,[],[],'2026-12-13').known,1);
assert.equal(historicalContext.recipePriceCoverage(campaignRecipe,[],futureCampaign,[],[],'2026-12-13').live,0);
assert.equal(historicalContext.recipePriceCoverage(campaignRecipe,[],futureCampaign,[],[],'2026-12-14').live,1);
assert.equal(historicalContext.recipePriceCoverage(campaignRecipe,[],futureCampaign,[],[],'2026-12-21').live,0);
console.log('PASS: campaign start and expiry boundaries');

// A future campaign must not affect shopping recommendations or family budgets.
bubbleContext.marketValidDate=historicalContext.marketValidDate;
const futureOffer={...futureCampaign[0],store:'Aldi',description:'Arroz 1 kg',source:'https://www.aldi.es/ofertas.html'};
assert.equal(bubbleContext.marketBubbleReferences('Arroz',1,'kg',['Aldi'],[],'2026-12-13',()=>null,[futureOffer])[0].state,'missing');
assert.equal(bubbleContext.marketBubbleReferences('Arroz',1,'kg',['Aldi'],[],'2026-12-14',()=>null,[futureOffer])[0].state,'current');
assert.equal(typedFamilyContext.familyCatalogCandidates({name:'Arroz',qty:1,unit:'kg'},[],'2026-12-13',[futureOffer]).length,0);
assert.equal(typedFamilyContext.familyCatalogCandidates({name:'Arroz',qty:1,unit:'kg'},[],'2026-12-14',[futureOffer]).length,1);
console.log('PASS: future campaigns excluded from shopping and family plans');

const historyChartContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function marketHistorySeries('),main.indexOf('function marketHistoryChart(')),historyChartContext);
const chartSeries=historyChartContext.marketHistorySeries([{price:4,amount:2,date:3},{price:3,amount:1,date:1},{price:1,amount:0,date:2}]);
assert.equal(chartSeries.length,2);assert.equal(chartSeries[0].rate,3);assert.equal(chartSeries[1].rate,2);
assert.equal(historyChartContext.marketHistorySeries(Array.from({length:40},(_,i)=>({price:1,amount:1,date:i}))).length,30);
console.log('PASS: manual history chart normalized prices, sorting and bounded records');

const commercialSeriesContext=vm.createContext({marketIngredientMatches:(a,b)=>a===b,marketValidDate:x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))});
vm.runInContext(main.slice(main.indexOf('function marketCommercialSeries('),main.indexOf('function marketCommercialChart(')),commercialSeriesContext);
const chartBase={name:'Arroz',store:'Aldi',basis:'kg',description:'Arroz 1 kg',amount:1,region:'Mallorca',source:'https://example.org/arroz',retrieved:'2026-12-01',price:2};
const chartNext={...chartBase,retrieved:'2026-12-02',price:1.5};
const commercialSeries=rows=>commercialSeriesContext.marketCommercialSeries(rows,'Arroz','kg','Aldi','2026-12-13');
assert.equal(commercialSeries([chartBase,chartNext]).length,1);
assert.equal(commercialSeries([chartBase,chartNext])[0].points[1].rate,1.5);
for(const patch of [{amount:2},{region:'Madrid'},{store:'Lidl'},{description:'Arroz integral'},{source:'https://example.net/arroz'},{retrieved:'2026-12-14'}])assert.equal(commercialSeries([chartBase,{...chartNext,...patch}]).length,0);
assert.equal(commercialSeries([chartBase,chartNext,{...chartNext,price:3}]).length,0);
console.log('PASS: historical commercial charts reject incompatible and contradictory observations');

const opportunityContext=vm.createContext({marketValidDate:x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))});
vm.runInContext(main.slice(main.indexOf('function marketHistoricalOpportunity('),main.indexOf('function marketOpportunityMarkup(')),opportunityContext);
const opportunityPoints=[{date:'2026-12-01',rate:3},{date:'2026-12-02',rate:3},{date:'2026-12-03',rate:10},{date:'2026-12-04',rate:2}];
assert.equal(opportunityContext.marketHistoricalOpportunity(opportunityPoints,'2026-12-13').median,3);
assert.equal(opportunityContext.marketHistoricalOpportunity(opportunityPoints.slice(1),'2026-12-13'),null);
assert.equal(opportunityContext.marketHistoricalOpportunity(opportunityPoints,'2026-12-25'),null);
assert.equal(opportunityContext.marketHistoricalOpportunity([...opportunityPoints,{date:'2026-12-04',rate:4}],'2026-12-13'),null);
console.log('PASS: historical savings lead evidence, freshness and conflict rejection');


const bulkContext=vm.createContext({ingredientKey:x=>x.toLowerCase(),unitFactor:(a,b)=>a===b?1:a==='g'&&b==='kg'?.001:a==='kg'&&b==='g'?1000:0,uid:()=> 'new-id'});
vm.runInContext(main.slice(main.indexOf('function familyRestockShopping('),main.indexOf('function familyRestockScreen(')),bulkContext);
const bulkHome={shopping:[{id:'a',name:'Arroz',unit:'kg',qty:1,done:false},{id:'b',name:'Yogur',unit:'ud',qty:2,done:true}]};
const bulkRows=[{name:'Arroz',unit:'g',suggested:500},{name:'Yogur',unit:'ud',suggested:2.1},{name:'Arroz',unit:'g',suggested:500},{name:'Leche',unit:'ml',suggested:0}];
const bulk=bulkContext.familyRestockShopping(bulkHome,bulkRows);
assert.equal(bulk.count,2);assert.equal(bulk.shopping.length,3);assert.equal(bulk.shopping[0].qty,1.5);assert.equal(bulk.shopping[1].qty,2);assert.equal(bulk.shopping[2].qty,3);assert.equal(bulkHome.shopping[0].qty,1);
assert.equal(bulkContext.familyRestockShopping(bulkHome,[]).count,0);
let writes=0;Object.assign(bulkContext,{family:{rows:[{...bulkHome,id:'h'}],selected:'h',busy:false},familyCanEdit:()=>false,navigator:{onLine:true},familyBudgetPatch:()=>{writes++},familyRestockRows:()=>bulkRows,familyRestockMinimums:()=>({}),familyRestockHorizon:7,confirm:()=>true});
bulkContext.familyRestockAddAll();assert.equal(writes,0);
bulkContext.familyCanEdit=()=>true;bulkContext.familyRestockAddAll();assert.equal(writes,1);
bulkContext.family.busy=true;bulkContext.familyRestockAddAll();assert.equal(writes,1);
console.log('PASS: family bulk restock merges units, preserves completed items and checks permissions');


const wasteContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function familyWasteForecast('),main.indexOf('function familyWasteForecastScreen(')),wasteContext);
const wasteRows=wasteContext.familyWasteForecast([{name:'Yogur',rate:1,minimum:0,effective:4,ordered:0,loss:2},{name:'Arroz',rate:100,minimum:0,effective:800,ordered:300,loss:0},{name:'Leche',rate:null,minimum:0,effective:1000,ordered:500,loss:0},{name:'Huevos',rate:1,minimum:12,effective:10,ordered:2,loss:0}],7);
assert.equal(wasteRows.length,2);assert.equal(wasteRows[0].name,'Yogur');assert.equal(wasteRows[1].excess,400);assert.equal(wasteRows[1].avoidPurchase,300);
assert.equal(wasteContext.familyWasteForecast([{name:'Arroz',rate:100,minimum:0,effective:600,ordered:200,loss:0}],7)[0].avoidPurchase,100);
console.log('PASS: waste forecast respects consumption evidence and minimums');


const adviceContext=vm.createContext({unitFactor:(a,b)=>a===b?1:a==='g'&&b==='kg'?.001:0,familyCatalogCandidates:()=>[{store:'A',name:'Arroz',basis:'kg',rate:1.7,cost:3.4,packs:2},{store:'B',name:'Arroz',basis:'kg',rate:1.1,cost:5.5,packs:1}],marketCommercialSeries:()=>[],marketHistoricalOpportunity:()=>null});
vm.runInContext(main.slice(main.indexOf('function familyOfferAdvice('),main.indexOf('function familyOfferAdviceScreen(')),adviceContext);
const advice=adviceContext.familyOfferAdvice({name:'Arroz',unit:'g',suggested:1500,ordered:500,rate:200},[],{},'2026-12-13');
assert.equal(advice.length,2);assert.equal(advice[0].fit,'exact');assert.equal(advice[1].fit,'review');assert.equal(advice[1].extra,3);assert.equal(advice[1].extraDays,15);
assert.equal(adviceContext.familyOfferAdvice({name:'Arroz',unit:'g',suggested:2000,ordered:0,rate:null},[],{},'2026-12-13').length,0);
console.log('PASS: household offer fit, surplus and insufficient consumption evidence');


const chainNetContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function optimizeBranchBasket('),main.indexOf('function renderBranchBasketPanel('))+main.slice(main.indexOf('function familyChainNetPlan('),main.indexOf('function familyChainNetRefresh(')),chainNetContext);
const chainItems=[{name:'Arroz',offers:[{store:'A',cost:10},{store:'B',cost:1}]},{name:'Leche',offers:[{store:'A',cost:1},{store:'B',cost:10}]}];
const chainLocations=[{store:'A',distance:1},{store:'B',distance:2}];
const chainCheap=chainNetContext.familyChainNetPlan(chainItems,chainLocations,0.5,3,5);
assert.equal(chainCheap.best.stores.length,2);assert.equal(chainCheap.best.subtotal,200);assert.equal(chainCheap.best.travel,300);assert.equal(chainCheap.best.total,500);assert.equal(chainCheap.savings,700);
assert.equal(chainNetContext.familyChainNetPlan(chainItems,chainLocations,5,3,5).best.stores.length,1);
assert.equal(chainNetContext.familyChainNetPlan(chainItems,[],0.5).best,null);
assert.equal(chainNetContext.familyChainNetPlan([...chainItems,{name:'Huevos',offers:[]}],chainLocations,0.5).best,null);
console.log('PASS: family chain basket net costs and incomplete coverage');


const economyContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function marketEconomicPrefs('),main.indexOf('let marketEconomy=')),economyContext);
const defaults=economyContext.marketEconomicPrefs(null);
assert.equal(defaults.autoExpand,true);assert.equal(economyContext.marketEconomicPrefs({radius:50,autoExpand:false}).radius,50);assert.equal(economyContext.marketEconomicPrefs({radius:30,autoExpand:false}).autoExpand,false);
assert.equal(defaults.maxStores,3);assert.equal(defaults.minSavings,5);assert.equal(defaults.radius,5);
const car=economyContext.marketEconomicPrefs({mode:'car',consumption:7,fuel:1.6,maxStores:4,priority:'comfort'});
assert.ok(Math.abs(economyContext.marketEconomicKm(car)-.112)<1e-9);
assert.equal(economyContext.marketEconomicLimits(car).maxStores,1);
assert.equal(economyContext.marketEconomicKm({...car,mode:'walk'}),0);
assert.equal(economyContext.marketEconomicKm({...car,mode:'bike'}),0);
assert.equal(economyContext.marketEconomicLimits({...car,priority:'saving'}).minSavings,0);
assert.equal(economyContext.marketEconomicPrefs({radius:999,manual:-1,consumption:Infinity}).manual,.25);
assert.equal(economyContext.marketEconomicPrefs(JSON.parse(JSON.stringify(car))).maxStores,4);
console.log('PASS: economic preferences, fuel costs, priorities and validation');


const savingsContext=vm.createContext({Date});
vm.runInContext(main.slice(main.indexOf('function familySavingsReport('),main.indexOf('function familySavingsKey(')),savingsContext);
const savingsEntries=[{date:'2026-12-07',kind:'comparison',baseline:1500,actual:1000,reference:'Ticket A'},{date:'2026-12-07',kind:'comparison',baseline:1500,actual:1000,reference:' ticket a '},{date:'2026-12-01',kind:'waste',baseline:300,actual:0,reference:'Compra evitada'},{date:'2026-12-14',kind:'comparison',baseline:1000,actual:1,reference:'Futuro'},{date:'2026-11-31',kind:'comparison',baseline:1000,actual:0,reference:'Fecha invalida'}];
const savingsReport=savingsContext.familySavingsReport([{date:'2026-12-10',cents:2000,category:'Supermercado'},{date:'2026-12-10',cents:999,category:'Otros'}],[{date:'2026-12-10',kind:'waste',cost_cents:200},{date:'2026-12-10',kind:'waste'}],savingsEntries,'2026-12-13');
assert.equal(savingsReport.records.length,2);assert.equal(savingsReport.periods[0].savings,500);assert.equal(savingsReport.periods[1].savings,800);assert.equal(savingsReport.periods[2].savings,800);assert.equal(savingsReport.periods[1].spent,2000);assert.equal(savingsReport.periods[1].loss,200);assert.equal(savingsReport.periods[1].unpriced,1);assert.equal(savingsReport.months.length,6);assert.equal(savingsReport.months[5].spent,2000);
assert.equal(savingsContext.familySavingsReport([],[],[],'2026-12-13').periods[1].count,0);
console.log('PASS: savings periods, duplicate references, spending and declared waste');

// Release metadata must agree across the deployable shell and service worker.
const releaseFs=await import('node:fs/promises');
const releaseMeta=JSON.parse(await releaseFs.readFile(new URL('../version.json',import.meta.url),'utf8'));
const releaseWorker=await releaseFs.readFile(new URL('../sw.js',import.meta.url),'utf8');
assert.ok(main.includes("const diagnosticVersion='"+releaseMeta.version+"'"));
assert.ok(main.includes('Novedades · v'+releaseMeta.version));
assert.ok(releaseWorker.includes("mi-cocina-shell-"+releaseMeta.version));
console.log('PASS: synchronized release metadata');

const backupContext=vm.createContext({validKitchenData});
vm.runInContext(main.slice(main.indexOf('function backupChecksum('),main.indexOf('function backupRead(')),backupContext);
const backupFixture={pantry:[{id:'p',name:'Arroz'}],shopping:[],catalog:[],servings:2};
const checksum=backupContext.backupChecksum(backupFixture);
assert.equal(backupContext.backupEnvelopeData({version:2,data:backupFixture,checksum}).servings,2);
assert.throws(()=>backupContext.backupEnvelopeData({version:2,data:{...backupFixture,servings:3},checksum}));
assert.throws(()=>backupContext.backupEnvelopeData({version:3,data:backupFixture}));
assert.throws(()=>backupContext.backupEnvelopeData({version:1,data:{...backupFixture,pantry:[...backupFixture.pantry,...backupFixture.pantry]}}));
assert.equal(backupContext.backupEnvelopeData({version:1,data:backupFixture}).servings,2);
assert.equal(backupContext.backupLocalValid({id:'b',format:2,checksum,data:backupFixture}),true);
assert.equal(backupContext.backupLocalValid({id:'b',format:2,checksum:'bad',data:backupFixture}),false);
console.log('PASS: backup format compatibility and accidental corruption detection');

const syncFailureContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function familySyncFailure('),main.indexOf('async function familyAction(')),syncFailureContext);
assert.equal(syncFailureContext.familySyncFailure('read',403,true).clear,true);
assert.equal(syncFailureContext.familySyncFailure('write',500,true).clear,false);
assert.equal(syncFailureContext.familySyncFailure('readAfterWrite',500,true).state,'Escritura aceptada; lectura pendiente');
assert.equal(syncFailureContext.familySyncFailure('read',undefined,false).state,'Sin conexión');
assert.ok(main.includes('if(!reading&&familySyncBlocked)'));
assert.ok(main.includes('familyAction(async()=>{},automatic,true)'));
console.log('PASS: family synchronization failure classification and write guard');

const smartNoticeContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function familySmartNoticeRows('),main.indexOf('function familyAllNotificationRows(')),smartNoticeContext);
const smartNotices=smartNoticeContext.familySmartNoticeRows([{suggested:2},{suggested:0}],[{loss:2,avoidPurchase:1}],{goal:1000,savings:1000},'2026-12','2026-12-07');
assert.equal(smartNotices.length,4);assert.equal(new Set(smartNotices.map(x=>x.id)).size,4);
assert.ok(smartNotices.some(x=>x.id==='shopping:restock:2026-12-07'));
assert.equal(smartNoticeContext.familySmartNoticeRows([],[],{goal:0,savings:0},'2026-12','2026-12-07').length,0);
console.log('PASS: grouped smart notifications and declared savings goal');

const dashboardContext=vm.createContext({familyNoticePriority:n=>n.priority});
vm.runInContext(main.slice(main.indexOf('const familyDashboardSections='),main.indexOf('function familyDashboardKey('))+main.slice(main.indexOf('function familyDashboardSummary('),main.indexOf('function familyDashboardMarkup(')),dashboardContext);
assert.equal(dashboardContext.familyDashboardPrefs(null).alerts,true);
assert.equal(dashboardContext.familyDashboardPrefs({alerts:false}).alerts,false);
const dashboard=dashboardContext.familyDashboardSummary([{suggested:2}],[{loss:1,avoidPurchase:2}],[{id:'a',priority:3},{id:'b',priority:2}],new Set(['a']),1000,{periods:[{}, {savings:500,count:1}]});
assert.equal(dashboard.restock,1);assert.equal(dashboard.risk,1);assert.equal(dashboard.avoid,1);assert.equal(dashboard.unread,1);assert.equal(dashboard.priority[0].id,'b');assert.equal(dashboard.savings,500);
console.log('PASS: dashboard preferences and summary');

const scopeContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function marketLocalScopeAllowed('),main.indexOf('function marketComparableCatalog(')),scopeContext);
assert.equal(scopeContext.marketLocalScopeAllowed('peninsula',true),false);
assert.equal(scopeContext.marketLocalScopeAllowed('unknown',true),false);
assert.equal(scopeContext.marketLocalScopeAllowed('regional',true),false);
assert.equal(scopeContext.marketLocalScopeAllowed('national',true),true);
assert.equal(scopeContext.marketLocalScopeAllowed('unknown',false),true);
assert.ok(main.includes("o.dataset.familyMarketNational==='yes'"));
console.log('PASS: conservative local basket scope');

const prefsSnapshotContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function familyPrefsSnapshotValid('),main.indexOf('function familyPrefsSnapshot(')),prefsSnapshotContext);
const prefsFixture={format:1,dashboard:{alerts:true},minimums:{rice:{name:'Arroz',unit:'g',qty:100}},savings:{goal:5000,entries:[]},economy:{},horizon:7};
assert.equal(prefsSnapshotContext.familyPrefsSnapshotValid(prefsFixture),true);
assert.equal(prefsSnapshotContext.familyPrefsSnapshotValid({...prefsFixture,format:2}),false);
assert.equal(prefsSnapshotContext.familyPrefsSnapshotValid({...prefsFixture,horizon:90}),false);
assert.equal(prefsSnapshotContext.familyPrefsSnapshotValid({...prefsFixture,minimums:{rice:{name:'Arroz',unit:'g',qty:-1}}}),false);
console.log('PASS: personal family preference snapshot validation');

const renderMemoContext=vm.createContext({});
vm.runInContext(main.slice(main.indexOf('function familyMemoRead('),main.indexOf('function familyRenderForecast(')),renderMemoContext);
let memoCalls=0;const memoMap=new Map();const memoCompute=()=>++memoCalls;
assert.equal(renderMemoContext.familyMemoRead(memoMap,'a',memoCompute),1);
assert.equal(renderMemoContext.familyMemoRead(memoMap,'a',memoCompute),1);
assert.equal(renderMemoContext.familyMemoRead(memoMap,'b',memoCompute),2);
assert.equal(renderMemoContext.familyMemoRead(null,'a',memoCompute),3);
assert.equal(renderMemoContext.familyMemoRead(new Map(),'a',memoCompute),4);
assert.ok(main.includes('finally{recipeAvailabilityCache=null;familyRenderMemo=null}'));
console.log('PASS: render-scoped memo reuse and isolation');

await import('./test-security-14.25.mjs');

await import('./test-functional-14.26.mjs');


 // Private receipt territory filter: never treat unknown postcodes as Balearic.
 const receiptTerritoryTest=vm.createContext({});
 const receiptTerritoryStart=main.indexOf('function receiptHistoricalComparison(');
 const receiptTerritoryEnd=main.indexOf('function receiptPriceScreen(',receiptTerritoryStart);
 assert.ok(receiptTerritoryStart>=0&&receiptTerritoryEnd>receiptTerritoryStart);
 vm.runInContext(main.slice(receiptTerritoryStart,receiptTerritoryEnd),receiptTerritoryTest);
 const receiptTerritoryFixtures=[
 {name:'Leche',store:'A',date:'2026-12-15',basis:'l',amount:1,price:1,storePostal:'07001'},
 {name:'Leche',store:'B',date:'2026-12-15',basis:'l',amount:1,price:1.2,storePostal:'07800'},
 {name:'Leche',store:'C',date:'2026-12-15',basis:'l',amount:1,price:0.5,storePostal:'28001'},
 {name:'Leche',store:'D',date:'2026-12-15',basis:'l',amount:1,price:0.4},
 {name:'Leche',store:'E',date:'2026-12-15',basis:'l',amount:1,price:0.3,storePostal:'0700'}
 ];
 const localReceiptRows=receiptTerritoryTest.receiptTerritoryRows(receiptTerritoryFixtures,'balearic');
 assert.deepEqual(Array.from(localReceiptRows,x=>x.store),['A','B']);
 assert.equal(receiptTerritoryTest.receiptTerritoryRows(receiptTerritoryFixtures,'all').length,5);
 assert.equal(receiptTerritoryTest.receiptTerritoryRows([], 'balearic').length,0);
 const localReceiptComparison=receiptTerritoryTest.receiptHistoricalComparison(localReceiptRows,'2026-12-16');
 assert.equal(localReceiptComparison.length,1);
 assert.deepEqual(Array.from(localReceiptComparison[0].stores,x=>x.store),['A','B']);
 assert.ok(Math.abs(localReceiptComparison[0].spread-0.2)<1e-9);
 assert.equal(receiptTerritoryTest.receiptHistoricalComparison(localReceiptRows,'2027-02-01').length,0);
 assert.equal(receiptTerritoryFixtures.length,5);
 console.log('PASS: Balearic private receipt filter');

const recipeCostContext=vm.createContext({marketConsolidateBasketItems:items=>items,weeklyEstimate:items=>items[0].name==='Arroz'?{covered:1,total:1.75}:{covered:0,total:0}});
vm.runInContext(main.slice(main.indexOf('function recipeMissingCost('),main.indexOf('function recipeCostMarkup(')),recipeCostContext);
const recipeCost=(rows)=>JSON.parse(JSON.stringify(recipeCostContext.recipeMissingCost(rows)));
assert.deepEqual(recipeCost([]),{count:0,covered:0,total:0});
assert.deepEqual(recipeCost([{name:'Arroz',qty:500,unit:'g'}]),{count:1,covered:1,total:1.75});
assert.deepEqual(recipeCost([{name:'Arroz',qty:500,unit:'g'},{name:'Huevos',qty:2,unit:'ud'}]),{count:2,covered:1,total:null});
assert.deepEqual(recipeCost([{name:'Huevos',qty:2,unit:'ud'}]),{count:1,covered:0,total:null});
console.log('PASS: recipe missing-purchase estimate distinguishes complete, partial, missing and no additional shopping');
