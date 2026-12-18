const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
import {officialUrl} from './market-branch-flyers.mjs';
export function validateBranchPrice(o,branches,today){
 if(!o||!date(today))return false;
 if(o.conditionalPrice!==undefined&&o.conditionalPrice!==false)return false;
 if(o.purchaseMode!==undefined&&o.purchaseMode!=='fixed_pack')return false;
 if(o.formatGroup!==undefined||o.formatEvidence!==undefined){if(o.purchaseMode!=='fixed_pack'||typeof o.formatGroup!=='string'||!/^[a-zA-Z0-9._:-]{1,100}$/.test(o.formatGroup)||typeof o.formatEvidence!=='string'||o.formatEvidence.trim().length<10)return false;}
 const b=branches.find(b=>b.id===o.branchId);
 return !!b&&o.store===b.store&&o.status==='reviewed'&&o.scope==='branch'&&typeof o.scopeEvidence==='string'&&o.scopeEvidence.trim().length>=10&&!!officialUrl(o.source,o.store)&&typeof o.ingredient==='string'&&o.ingredient.trim().length>0&&typeof o.description==='string'&&o.description.trim().length>0&&o.currency==='EUR'&&['kg','l','unidad'].includes(o.basis)&&Number.isFinite(o.amount)&&o.amount>0&&(o.basis!=='unidad'||Number.isInteger(o.amount))&&Number.isFinite(o.price)&&o.price>0&&date(o.checked)&&date(o.validFrom)&&date(o.validUntil)&&o.checked<=today&&o.validFrom<=o.validUntil&&o.checked<=o.validUntil&&o.stockConfirmed===false;
}
export function currentBranchPrices(rows,branches,today){
 return rows.filter(o=>validateBranchPrice(o,branches,today)&&o.validFrom<=today&&o.validUntil>=today);
}
