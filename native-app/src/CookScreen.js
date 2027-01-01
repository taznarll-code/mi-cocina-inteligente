import React,{useEffect,useState} from 'react';
import {View,Text,Pressable,StyleSheet,ScrollView,Alert} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
const {preparationSteps,timerRemaining,timerText,cookingTimer,togglePrepared}=require('./cooking');
const {formatIngredient}=require('./catalog');
const C={ink:'#182C23',green:'#244D3B',muted:'#64766B',white:'#FFFDF8',light:'#DDE8D6',orange:'#B96543'};
function Action({label,icon,onPress,light=false,disabled=false}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.action,light&&s.light,disabled&&{opacity:.35},pressed&&{opacity:.8}]}><Ionicons name={icon} size={22} color={light?C.green:C.white}/><Text style={[s.actionText,light&&{color:C.green}]}>{label}</Text></Pressable>;
}
export default function CookScreen({recipe,onClose}){
 const steps=preparationSteps(recipe.preparation);
 const [step,setStep]=useState(0),[timer,setTimer]=useState({left:300,deadline:null}),[now,setNow]=useState(Date.now()),[completed,setCompleted]=useState(false),[prepared,setPrepared]=useState([]);
 const remaining=timer.deadline===null?timer.left:timerRemaining(timer.deadline,now);
 const running=timer.deadline!==null&&remaining>0;
 const done=timer.deadline!==null&&remaining===0;
 useEffect(()=>{if(!running)return;const tick=()=>setNow(Date.now());tick();const id=setInterval(tick,250);return()=>clearInterval(id);},[running,timer.deadline]);
 const leave=()=>!completed&&(running||prepared.length>0||step>0)?Alert.alert('Salir de la preparación','Se perderá el progreso de esta sesión.',[{text:'Seguir cocinando',style:'cancel'},{text:'Salir',style:'destructive',onPress:onClose}]):onClose();
 const change=action=>{const t=Date.now();setNow(t);setTimer(v=>cookingTimer(v,action,t));};
 const toggle=id=>setPrepared(v=>togglePrepared(v,id,recipe.ingredients.length));
 if(!steps.length)return <View style={s.page}><Text style={s.body}>No hay una preparación disponible.</Text><Action label="Volver a la receta" icon="arrow-back" onPress={onClose}/></View>;
 return <View style={s.page}>
  <View style={s.top}><Pressable accessibilityRole="button" accessibilityLabel="Salir del modo cocina" style={s.round} onPress={leave}><Ionicons name="close" size={25} color={C.green}/></Pressable><View style={{flex:1}}><Text style={s.kicker}>MODO COCINA</Text><Text style={s.recipe} numberOfLines={2}>{recipe.title}</Text></View><Text style={s.number}>{completed?steps.length:step+1}/{steps.length}</Text></View>
  <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:steps.length,now:completed?steps.length:step+1}} style={s.track}><View style={[s.fill,{width:((completed?steps.length:step+1)/steps.length*100)+'%'}]}/></View>
  <ScrollView key={String(step)+completed} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
   <View style={s.stepCard}><View style={s.stepDot}><Ionicons name={completed?'checkmark':'restaurant-outline'} color={C.white} size={30}/></View><Text style={s.stepTitle}>{completed?'¡Receta terminada!':'Paso '+(step+1)}</Text><Text style={s.instruction}>{completed?'Has llegado al final de las instrucciones. Buen provecho.':steps[step]}</Text></View>
   {!completed&&<>
    <View style={s.timer}><View style={s.timerTitle}><Ionicons name="timer-outline" color={C.green} size={23}/><Text style={s.timerHeading}>Temporizador</Text></View>
     <Text accessibilityLabel={done?'Tiempo terminado':undefined} style={[s.clock,{textAlign:'center'}]}>{timerText(remaining)}</Text>
     {done&&<Text accessibilityRole="alert" style={s.done}>Tiempo terminado</Text>}
     <View style={s.timerRow}>{[-300,-60,60,300].map(delta=><Pressable key={delta} accessibilityRole="button" accessibilityLabel={(delta<0?'Restar ':'Añadir ')+Math.abs(delta/60)+' minutos'} disabled={done} onPress={()=>change({type:'adjust',seconds:delta})} style={[s.adjust,done&&{opacity:.35}]}><Text style={s.adjustText}>{delta<0?'−':'+'}{Math.abs(delta/60)} min</Text></Pressable>)}</View>
     <View style={s.controls}><View style={{flex:1}}><Action label={running?'Pausar':done?'Tiempo terminado':'Iniciar temporizador'} icon={running?'pause':done?'checkmark':'play'} disabled={done} light onPress={()=>change({type:running?'pause':'start'})}/></View><Action label="Reiniciar" icon="refresh" light onPress={()=>change({type:'reset'})}/></View>
     <Text style={s.hint}>Ajusta el tiempo según las instrucciones. Sin alarma en segundo plano.</Text>
    </View>
    <View style={s.timer}><View style={s.timerTitle}><Ionicons name="list-outline" size={23} color={C.green}/><Text style={s.timerHeading}>Ingredientes preparados</Text></View><Text accessibilityLiveRegion="polite" style={s.hint}>{prepared.length} de {recipe.ingredients.length} preparados</Text>
     {recipe.ingredients.map((item,i)=>{const checked=prepared.includes(i);return <Pressable key={i} accessibilityRole="checkbox" accessibilityLabel={formatIngredient(item)} accessibilityState={{checked}} onPress={()=>toggle(i)} style={[s.ingredient,checked&&{backgroundColor:C.light}]}><Ionicons name={checked?'checkbox':'square-outline'} size={25} color={C.green}/><Text style={[s.ingredientText,checked&&{textDecorationLine:'line-through'}]}>{formatIngredient(item)}</Text></Pressable>})}
     <Text style={s.hint}>Marcar ingredientes no modifica tu despensa.</Text>
    </View>
   </>}
  </ScrollView>
  <View style={s.footer}>{completed?<Action label="Volver a la receta" icon="checkmark" onPress={leave}/>:<><View style={{flex:1}}><Action label="Anterior" icon="chevron-back" light disabled={step===0} onPress={()=>setStep(v=>v-1)}/></View><View style={{flex:1.35}}><Action label={step===steps.length-1?'Terminar':'Siguiente'} icon={step===steps.length-1?'checkmark':'chevron-forward'} onPress={()=>step===steps.length-1?(change({type:'reset'}),setCompleted(true)):setStep(v=>v+1)}/></View></>}</View>
 </View>;
}
const s=StyleSheet.create({page:{flex:1,paddingHorizontal:20,paddingTop:12,paddingBottom:12,gap:16},top:{flexDirection:'row',alignItems:'center',gap:12},round:{width:46,height:46,backgroundColor:C.light,borderRadius:23,justifyContent:'center',alignItems:'center'},kicker:{fontSize:11,fontWeight:'800',letterSpacing:1.2,color:C.muted},recipe:{fontSize:19,fontWeight:'800',color:C.ink},number:{fontSize:16,fontWeight:'800',color:C.green,fontVariant:['tabular-nums']},track:{height:7,backgroundColor:C.light,borderRadius:7,overflow:'hidden'},fill:{height:7,backgroundColor:C.green,borderRadius:7},scroll:{gap:18,paddingBottom:12,flexGrow:1},stepCard:{backgroundColor:C.green,borderRadius:30,padding:25,gap:18},stepDot:{width:58,height:58,borderRadius:29,backgroundColor:'#426A53',justifyContent:'center',alignItems:'center'},stepTitle:{fontSize:33,fontWeight:'800',color:C.white,letterSpacing:-1},instruction:{fontSize:24,lineHeight:34,color:C.white,fontWeight:'500'},timer:{backgroundColor:C.white,borderRadius:26,padding:18,gap:12},timerTitle:{flexDirection:'row',alignItems:'center',gap:8},timerHeading:{fontSize:19,fontWeight:'800',color:C.ink},timerRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},controls:{flexDirection:'row',gap:8},adjust:{padding:10,borderRadius:12,backgroundColor:C.light},adjustText:{color:C.green,fontWeight:'700'},ingredient:{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:12},ingredientText:{flex:1,color:C.ink,fontSize:16},clock:{fontSize:47,fontWeight:'700',fontVariant:['tabular-nums'],color:C.green,letterSpacing:-2},hint:{fontSize:12,lineHeight:17,color:C.muted},done:{fontSize:16,fontWeight:'800',color:C.green,textAlign:'center'},footer:{flexDirection:'row',gap:10},action:{minHeight:54,borderRadius:18,backgroundColor:C.green,alignItems:'center',justifyContent:'center',flexDirection:'row',padding:10,gap:7},light:{backgroundColor:C.light},actionText:{fontSize:15,fontWeight:'800',color:C.white,flexShrink:1},body:{fontSize:18,color:C.ink}});
