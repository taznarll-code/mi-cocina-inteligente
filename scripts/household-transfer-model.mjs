// Pure simulation only: no database, network or authentication integration.
export function transfer(state, action, actor, now) {
 if(!Number.isSafeInteger(now)||!actor?.id||actor.verified!==true||actor.anonymous!==false||actor.recent!==true)throw Error('authentication_required');
 const s=structuredClone(state),h=s.household,q=s.proposal;
 const member=id=>s.members.some(m=>m.id===id&&m.accepted===true);
 if(action.type==='propose'){
  if(actor.id!==h.owner)throw Error('owner_required');
  if(!action.id||action.recipient===h.owner||!member(action.recipient))throw Error('invalid_recipient');
  if(q?.status==='pending'&&q.expires>now)throw Error('pending_exists');
  if(s.usedIds.includes(action.id))throw Error('replay');
  s.usedIds.push(action.id);
  s.proposal={id:action.id,household:h.id,owner:h.owner,recipient:action.recipient,status:'pending',expires:now+86400000};
  return s;
 }
 if(!q||q.status!=='pending'||q.id!==action.id||q.household!==h.id||q.owner!==h.owner||q.expires<=now)throw Error('invalid_proposal');
 if(action.type==='cancel'){
  if(actor.id!==q.owner&&actor.id!==q.recipient)throw Error('forbidden');
  q.status='cancelled';return s;
 }
 if(action.type!=='accept'||actor.id!==q.recipient||!member(actor.id))throw Error('forbidden');
 // Former owner leaves by default; alternative disposition requires separate design.
 h.owner=actor.id;h.version++;
 s.members=s.members.filter(m=>m.accepted===true&&m.id!==actor.id&&m.id!==q.owner).map(m=>({...m,owner:actor.id}));
 q.status='accepted';
 return s;
}
