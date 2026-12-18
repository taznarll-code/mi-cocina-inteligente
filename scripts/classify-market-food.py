"""Conservative food taxonomy and unit-rate review on the unified evidence artifact."""
import argparse
import importlib.util
import json
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, date, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("unifier",ROOT/"scripts/unify-market-review.py")
unifier=importlib.util.module_from_spec(spec)
spec.loader.exec_module(unifier)
extractor=unifier.extractor

# Exact, versioned lexical rules, not nutrition facts, ingredient or allergen claims.
# A generic name cannot imply a more specific variety, preparation or grade.
RULES=[
 ("fruit.banana","fruit","banana|bananas"),
 ("fruit.plantain","fruit","platano|platanos"),
 ("fruit.mandarin","fruit","mandarina|mandarinas"),
 ("fruit.orange.table","fruit","naranja de mesa|naranjas de mesa"),
 ("fruit.orange.juice","fruit","naranja de zumo|naranjas de zumo|naranja para zumo|naranjas para zumo"),
 ("fruit.orange.unspecified","fruit","naranja|naranjas"),
 ("fruit.cherry","fruit","cereza|cerezas"),
 ("fruit.persimmon","fruit","caqui|caquis"),
 ("fruit.pineapple","fruit","pina|pinas"),
 ("fruit.passionfruit","fruit","fruta de la pasion|maracuya"),
 ("fruit.blueberry","fruit","arandano|arandanos"),
 ("fruit.kiwi","fruit","kiwi|kiwis"),
 ("fruit.pomegranate","fruit","granada|granadas"),
 ("fruit.lime","fruit","lima|limas"),
 ("fruit.lemon","fruit","limon|limones"),
 ("fruit.avocado","fruit","aguacate|aguacates"),
 ("fruit.strawberry","fruit","fresa|fresas"),
 ("fruit.apple.golden","fruit","manzana golden|manzanas golden"),
 ("fruit.apple.fuji","fruit","manzana fuji|manzanas fuji"),
 ("fruit.apple.unspecified","fruit","manzana|manzanas"),
 ("fruit.pear.conference","fruit","pera conferencia|peras conferencia"),
 ("fruit.pear.unspecified","fruit","pera|peras"),
 ("vegetable.tomato.plum","vegetables","tomate pera|tomates pera"),
 ("vegetable.tomato.cherry","vegetables","tomate cherry|tomates cherry"),
 ("vegetable.tomato.unspecified","vegetables","tomate|tomates"),
 ("vegetable.mushroom","vegetables","champinon|champinones"),
 ("vegetable.potato.frying","vegetables","patata especial para freir|patatas especiales para freir|patata para freir|patatas para freir"),
 ("vegetable.potato.unspecified","vegetables","patata|patatas"),
 ("vegetable.artichoke","vegetables","alcachofa|alcachofas"),
 ("vegetable.broccoli","vegetables","brocoli"),
 ("vegetable.carrot","vegetables","zanahoria|zanahorias"),
 ("vegetable.onion.white","vegetables","cebolla blanca|cebollas blancas"),
 ("vegetable.onion.red","vegetables","cebolla roja|cebollas rojas|cebolla morada|cebollas moradas"),
 ("vegetable.onion.unspecified","vegetables","cebolla|cebollas"),
 ("vegetable.cucumber","vegetables","pepino|pepinos"),
 ("vegetable.zucchini","vegetables","calabacin|calabacines"),
 ("vegetable.pepper.red","vegetables","pimiento rojo|pimientos rojos"),
 ("vegetable.pepper.green","vegetables","pimiento verde|pimientos verdes"),
 ("oil.olive.extra_virgin","oil","aceite de oliva virgen extra|aove"),
 ("oil.olive.virgin","oil","aceite de oliva virgen"),
 ("oil.olive.unspecified","oil","aceite de oliva"),
 ("oil.sunflower","oil","aceite de girasol"),
 ("oil.sunflower.high_oleic","oil","aceite de girasol alto oleico"),
 ("milk.unspecified.whole","dairy","leche entera"),
 ("milk.cow.whole","dairy","leche de vaca entera"),
 ("milk.unspecified.semi","dairy","leche semidesnatada"),
 ("milk.cow.semi","dairy","leche de vaca semidesnatada"),
 ("milk.unspecified.skim","dairy","leche desnatada"),
 ("milk.cow.skim","dairy","leche de vaca desnatada"),
 ("milk.unspecified.whole.lactose_free","dairy","leche entera sin lactosa"),
 ("milk.cow.whole.lactose_free","dairy","leche de vaca entera sin lactosa"),
 ("milk.unspecified.semi.lactose_free","dairy","leche semidesnatada sin lactosa"),
 ("milk.cow.semi.lactose_free","dairy","leche de vaca semidesnatada sin lactosa"),
 ("milk.unspecified.skim.lactose_free","dairy","leche desnatada sin lactosa"),
 ("milk.cow.skim.lactose_free","dairy","leche de vaca desnatada sin lactosa"),
 ("rice.round","pantry","arroz redondo"),
 ("rice.long","pantry","arroz largo"),
 ("rice.basmati","pantry","arroz basmati"),
 ("rice.brown","pantry","arroz integral"),
 ("rice.bomba","pantry","arroz bomba"),
 ("rice.unspecified","pantry","arroz"),
 ("pasta.spaghetti","pantry","espaguetis|espagueti|spaghetti"),
 ("pasta.macaroni","pantry","macarrones"),
 ("legume.lentil.dry","pantry","lentejas secas"),
 ("legume.lentil.cooked","pantry","lentejas cocidas"),
 ("legume.chickpea.dry","pantry","garbanzos secos"),
 ("legume.chickpea.cooked","pantry","garbanzos cocidos"),
 ("meat.pork.tenderloin","meat","solomillo de cerdo|solomillos de cerdo"),
 ("meat.pork.loin","meat","cinta de lomo de cerdo"),
 ("meat.pork.loin_head","meat","cabeza de lomo de cerdo"),
 ("meat.turkey.tenderloin","meat","solomillo de pavo|solomillos de pavo"),
 ("meat.chicken.drumstick","meat","jamoncitos de pollo"),
 ("meat.chicken.breast","meat","pechuga de pollo|pechugas de pollo"),
 ("fish.salmon.fillet","fish","filete de salmon|filetes de salmon"),
 ("fish.cod.fillet","fish","filete de bacalao|filetes de bacalao"),
 ("fish.hake.fillet","fish","filete de merluza|filetes de merluza"),
 ("fruit.kiwi.green","fruit","kiwi verde|kiwis verdes"),
 ("fruit.kiwi.gold","fruit","kiwi gold|kiwis gold|kiwi amarillo|kiwis amarillos"),
 ("vegetable.garlic","vegetables","ajo|ajos"),
 ("vegetable.cauliflower","vegetables","coliflor|coliflores"),
 ("vegetable.green_bean.flat","vegetables","judia verde plana|judias verdes planas"),
 ("vegetable.green_bean.round","vegetables","judia verde redonda|judias verdes redondas"),
 ("vegetable.eggplant","vegetables","berenjena|berenjenas"),
 ("vegetable.lettuce.iceberg","vegetables","lechuga iceberg|lechugas iceberg"),
 ("vegetable.lettuce.romaine","vegetables","lechuga romana|lechugas romanas"),
 ("fruit.melon.piel_de_sapo","fruit","melon piel de sapo|melones piel de sapo"),
 ("fruit.grape.red","fruit","uva roja|uvas rojas"),
 ("fruit.grape.white","fruit","uva blanca|uvas blancas"),
 ("pantry.tomato.crushed","pantry","tomate triturado|tomate natural triturado"),
 ("pantry.tomato.fried","pantry","tomate frito"),
 ("pantry.tomato.whole_peeled","pantry","tomate entero pelado|tomates enteros pelados"),
 ("pantry.flour.wheat","pantry","harina de trigo"),
 ("pantry.flour.wheat_whole","pantry","harina integral de trigo|harina de trigo integral"),
 ("pantry.sugar.white","pantry","azucar blanco"),
 ("pantry.sugar.brown","pantry","azucar moreno"),
 ("pantry.salt.fine","pantry","sal fina"),
 ("pantry.salt.coarse","pantry","sal gruesa"),
 ("pasta.noodles","pantry","fideos"),
 ("dairy.yogurt.plain","dairy","yogur natural|yogures naturales"),
 ("dairy.yogurt.plain.unsweetened","dairy","yogur natural sin azucar|yogures naturales sin azucar"),
 ("drink.water.still","drinks","agua mineral sin gas"),
 ("drink.water.sparkling","drinks","agua mineral con gas"),
 ("drink.plant.oat","drinks","bebida de avena"),
 ("drink.plant.soy","drinks","bebida de soja"),
 ("egg.m.organic","eggs","huevos ecologicos talla m|huevos ecologicos m"),
 ("egg.l.organic","eggs","huevos ecologicos talla l|huevos ecologicos l"),
 ("egg.m.free_range","eggs","huevos camperos talla m|huevos camperos m"),
 ("egg.l.free_range","eggs","huevos camperos talla l|huevos camperos l"),
]
# Descriptive categories never propose substitution. Match whole word boundaries.
FAMILIES=[
 ("nonfood",r"champu|crema facial|mascarilla capilar|desodorante|enjuague bucal|servilletas|discos activos wc|vela|velas|trebol|bulbo|flor de pascua|miniarbol|sansevieria|ramo|chaqueta|jeans|body|vestido|jersey|medias|articulos|orejeras|pantalon|camiseta|calcetines|zapatillas|camisa|calzoncillos|guantes|sillon|cesta|cojin|ropa de cama|pijama|sudadera|leggings|banco|masajeador|bolsa de agua|zuecos|mesita|lampara|tira led|vasos|mantel|cafetera|batidora|freidora|sandwichera|gofrera|sarten|fuente para horno|cacerola|fiambreras|utensilios|aceitera"),
 ("prepared",r"arreglo para caldo|pastillas de caldo|sofrito|caldo|salsa|aceitunas|pizza|hamburguesa|burger meat|albondigas|confit|fondue"),
 ("meat",r"chuleta|cabeza de lomo|solomillo|cinta de lomo|jamoncitos|pierna de pavo|pollo|pavo|cerdo|vacuno"),
 ("fish",r"escalopines de salmon|salmon|vieira|gambon|merluza|atun|bacalao"),
 ("bakery",r"barra|napolitana|bizcocho|delicias de coco|pan"),
 ("dairy",r"tabla de quesos|queso|yogur|yogures|leche|batido"),
 ("sweets",r"tableta de chocolate|turron|bolitas|maiz frito|bombones|chocolate|galletas"),
 ("nuts_snacks",r"nueces|almendras|avellanas|pistachos|manzana con canela deshidratada|melon deshidratado|pina morada deshidratada"),
 ("drinks",r"cava|vino|cerveza|sidra|vermouth|espumoso|bebida energetica|tonica|agua|zumo"),
 ("coffee",r"capsulas de cafe|cafe"),
 ("pantry",r"fusilloni|pasta|arroz|lentejas|garbanzos|alubias|azucar|harina"),
 ("fruit",r"manzana|manzanas|pina|pinas|kiwi|kiwis|mandarina|mandarinas|naranja|naranjas|pera|peras|platano|platanos|banana|bananas|fresa|fresas|melon|melones"),
 ("vegetables",r"tomate|tomates|patata|patatas|cebolla|cebollas|pimiento|pimientos|zanahoria|zanahorias|brocoli"),
]

def text_key(value):
    return " ".join("".join(c for c in unicodedata.normalize("NFD",value.casefold())
                  if unicodedata.category(c)!="Mn").split())

def package_title(name,p):
    """Strip only an explicit trailing physical quantity agreeing with exact pack data."""
    t=text_key(name)
    m=re.fullmatch(r"(.+?)\s+(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml)",t)
    if m and p.get("quantity_basis")=="exact" and p.get("kind")=="single":
        parsed=extractor.package_preview(m[2]+" "+m[3]+" unidad")
        if (parsed["quantity_basis"]=="exact" and parsed["dimension"]==p["dimension"]
            and parsed["total"]==p["total"]):
            t=m[1]
    return t

def classification(identity):
    t=package_title(identity["name"],identity["package"])
    for key,family,pattern in RULES:
        # Only known fresh-produce names may ignore explicitly named outer packaging.
        subject=re.sub(r"\s+(?:en )?(?:malla|bandeja)$","",t) if family in {"fruit","vegetables"} else t
        if re.fullmatch(pattern,subject):
            return {"family":family,"food_key":key,"classification":"exact_named_type",
                    "title_used":subject,"substitution_hint_only":True}
    for family,pattern in FAMILIES:
        if re.match(r"(?:"+pattern+r")(?=\W|$)",t):
            return {"family":family,"food_key":None,"classification":"category_only","title_used":t,
                    "substitution_hint_only":False}
    return {"family":"unclassified","food_key":None,"classification":"unclassified",
            "title_used":t,"substitution_hint_only":False}

def rate_review(candidate,today):
    """Only ordinary, date-confirmed, exact physical rates may enter comparison review."""
    economic=candidate.get("economic_preview") or {}
    price=candidate.get("structured_price_preview") or {}
    p=(candidate.get("identity_preview") or {}).get("package") or {}
    reasons=[]
    raw=economic.get("displayed_reference_rate")
    if economic.get("condition")!="ordinary" or price.get("conditional_or_footnoted") is not False:
        reasons.append("conditional_or_unresolved")
    basis=p.get("quantity_basis")
    if basis not in ("exact","per_kg"):
        reasons.append("unknown_approximate_or_drained_quantity")
    if basis=="per_kg" and price.get("price_basis")!="kg_bulk":
        reasons.append("unconfirmed_bulk_price_basis")
    if basis=="exact" and price.get("price_basis")!="selling_unit":
        reasons.append("unexpected_price_basis")
    dt=candidate.get("date_preview") or {}
    try:
        valid=date.fromisoformat(dt["start"])<=today<=date.fromisoformat(dt["end"])
    except (ValueError,TypeError,KeyError):
        valid=False
    if not valid or candidate.get("temporal_status")!="within_advertised_period":
        reasons.append("validity_unknown_or_expired")
    if not economic.get("rate_comparable_for_review"):
        reasons.append("source_rate_not_comparable")
    scenarios=economic.get("scenarios") or []
    normalized=None
    if len(scenarios)==1 and scenarios[0].get("kind")=="ordinary":
        normalized=scenarios[0].get("normalized_rate")
    if not normalized or normalized.get("unit") not in {"kg","l","unit"}:
        reasons.append("unsupported_rate_unit")
    else:
        cents=price.get("offer_price_cents")
        if type(cents) is not int or cents<=0 or price.get("currency")!="EUR":
            reasons.append("invalid_price")
        else:
            expected=extractor.purchase_scenario("ordinary",cents,1,p)["normalized_rate"]
            if normalized!=expected:
                reasons.append("normalization_conflict")
    return {"eligible_for_unverified_comparison":not reasons,"normalized_rate":normalized if not reasons else None,
            "displayed_reference_rate":raw,"reasons":reasons,"publication_authorized":False}

def build(report,now=None):
    now=now or datetime.now(timezone.utc)
    unifier.validate_flags(report)
    if report["schema"]!=1 or not now-unifier.MAX_AGE<=unifier.timestamp(report["checked_at"])<=now:
        raise ValueError("Stale or invalid unified report")
    today=now.astimezone(ZoneInfo("Europe/Madrid")).date()
    groups={g["id"]:g for g in report["offer_groups"]}
    if len(groups)!=len(report["offer_groups"]):
        raise ValueError("Duplicate group identifier")
    classified=[]
    buckets=defaultdict(list)
    for r in report["retailer_references"]:
        descriptors=r["descriptors"]
        ambiguous=r["descriptor_conflict"] or len(descriptors)!=1
        identity=descriptors[0] if not ambiguous else None
        cat=classification(identity) if identity else {"family":"unclassified","food_key":None,
             "classification":"descriptor_conflict","title_used":None,"substitution_hint_only":False}
        row={"ref":r["ref"],"retailer":r["retailer"],"name":identity["name"] if identity else None,
             "brand":identity.get("brand") if identity else None,"package":identity["package"] if identity else None,
             **cat,"offers":[],"equivalence_verified":False,"publication_authorized":False}
        for gid in r["offer_groups"]:
            g=groups[gid]
            if g["retailer_ref"]!=r["ref"]:
                raise ValueError("Reference provenance mismatch")
            rates=[]
            for o in g["occurrences"]:
                c=report["pages"][o["page_index"]]["candidates"][o["candidate_index"]]
                if unifier.identity_ref(c)!=r["ref"]:
                    raise ValueError("Occurrence provenance mismatch")
                rates.append(rate_review(c,today))
            if not rates:
                raise ValueError("Offer has no observations")
            review=rates[0]
            reasons=set(x for rate in rates for x in rate["reasons"])
            if any(rate!=review for rate in rates):
                reasons.add("observations_disagree")
            if g["multiple_offer_observations_in_context"]:
                reasons.add("multiple_offers_in_same_context")
            if ambiguous:
                reasons.add("identity_descriptor_conflict")
            if cat["food_key"] is None:
                reasons.add("no_exact_food_type")
            offer={"offer_group_id":gid,"eligible_for_unverified_comparison":not reasons,
                   "normalized_rate":review["normalized_rate"] if not reasons else None,
                   "displayed_reference_rate":review["displayed_reference_rate"],
                   "reasons":sorted(reasons),"publication_authorized":False}
            row["offers"].append(offer)
        classified.append(row)
        if cat["food_key"]:
            buckets[cat["food_key"]].append(row)
    hints=[]
    for key,rows in sorted(buckets.items()):
        retailers=sorted({r["retailer"] for r in rows})
        # Same chain alone is not cross-retailer comparison.
        if len(retailers)<2:
            continue
        by_unit=defaultdict(list)
        for r in rows:
            for offer in r["offers"]:
                if offer["eligible_for_unverified_comparison"]:
                    by_unit[offer["normalized_rate"]["unit"]].append({"ref":r["ref"],"retailer":r["retailer"],
                        "offer_group_id":offer["offer_group_id"],"normalized_rate":offer["normalized_rate"]})
        comparable=[{"unit":unit,"observations":observations}
                    for unit,observations in sorted(by_unit.items()) if len({x["retailer"] for x in observations})>=2]
        hints.append({"food_key":key,"references":sorted(r["ref"] for r in rows),"retailers":retailers,
                      "rate_review_sets":comparable,"status":"potential_substitutes_only",
                      "equivalence_verified":False,"publication_authorized":False,"local_scope_verified":False})
    result={"schema":1,"taxonomy_version":2,"checked_at":now.isoformat(),
            "source_checked_at":report["checked_at"],"publication_authorized":False,
            "note":"Named-type hints only, not verified equivalents, ingredient/allergen claims, current local prices or basket recommendations. Rates require exact quantities and dates; no winner or savings is asserted.",
            "classified_references":classified,"cross_retailer_food_hints":hints,
            "summary":{"references":len(classified),"exact_named_types":sum(r["food_key"] is not None for r in classified),
                       "distinct_named_types":len(buckets),"families":dict(Counter(r["family"] for r in classified)),
                       "classification_counts":dict(Counter(r["classification"] for r in classified)),
                       "eligible_offer_groups":sum(o["eligible_for_unverified_comparison"] for r in classified for o in r["offers"]),
                       "cross_retailer_food_hints":len(hints),"rate_review_sets":sum(len(h["rate_review_sets"]) for h in hints)}}
    unifier.validate_flags(result)
    return result

def self_test():
    from copy import deepcopy
    p=extractor.package_preview("1 kg unidad")
    def classify(name,package=p):
        return classification({"name":name,"package":package})
    assert classify("Mandarina malla 1 kg")["food_key"]=="fruit.mandarin"
    assert classify("Mandarina malla 2 kg")["food_key"] is None
    assert classify("Mandarinas en almíbar")["food_key"] is None
    assert classify("Piña deshidratada")["food_key"] is None
    assert classify("Tomates pera")["food_key"]!=classify("Tomate")["food_key"]
    assert classify("Banana")["food_key"]!=classify("Plátano")["food_key"]
    assert classify("Leche entera sin lactosa")["food_key"]!=classify("Leche entera")["food_key"]
    assert classify("Aceite de oliva virgen extra")["food_key"]!=classify("Aceite de oliva")["food_key"]
    assert classify("Leche entera")["food_key"]!=classify("Leche de vaca entera")["food_key"]
    assert classify("Solomillo de cerdo marinado")["food_key"] is None
    assert classify("Solomillo de cerdo")["food_key"]!=classify("Solomillo de pavo")["food_key"]
    assert classify("Tomate triturado")["food_key"]!=classify("Tomate frito")["food_key"]
    assert classify("Tomate triturado")["food_key"]!=classify("Tomate")["food_key"]
    assert classify("Agua mineral con gas")["food_key"]!=classify("Agua mineral sin gas")["food_key"]
    assert classify("Huevos ecológicos talla M")["food_key"]!=classify("Huevos camperos talla M")["food_key"]
    assert classify("Cafetera de cápsulas")["family"]=="nonfood"
    assert classify("Patata especial para freír")["food_key"]!=classify("Patatas")["food_key"]
    now=datetime(2026,12,18,12,tzinfo=timezone.utc)
    def candidate(retailer,ref,name,package,cents):
        i={"retailer":retailer,"retailer_product_id":ref,"name":name,"name_key":name.casefold(),
           "brand":None,"brand_key":None,"package":package,"publication_authorized":False,"equivalence_verified":False}
        return {"identity_preview":i,"structured_price_preview":{"currency":"EUR","offer_price_cents":cents,
                "displayed_cents":cents,"conditional_or_footnoted":False,"price_basis":"selling_unit","raw_fields":{}},
                "scope":"unknown","status":"needs_review","valid_from":None,"valid_until":None,"evidence":name,
                "date_preview":{"start":"2026-12-17","end":"2026-12-20"},"temporal_status":"within_advertised_period"}
    a=candidate("aldi","10001","Mandarina",p,200)
    b=candidate("lidl","20002","Mandarinas",extractor.package_preview("500 g unidad"),120)
    for c in (a,b):
        c["structured_price_preview"].update(crossed_out_cents=None,base_price_cents=None,base_price_unit=None,sales_unit=c["identity_preview"]["package"]["raw"])
        c["economic_preview"]=extractor.economic_preview(c)
    def page(c,url):
        return {"store_source":c["identity_preview"]["retailer"],"url":url,"resolved_url":url,"status":"review_candidates",
                "sha256":"a"*64,"captured_at":now.isoformat(),"candidates":[c]}
    def run(a,b):
        h={"schema":2,"checked_at":now.isoformat(),"pages":[page(a,"https://www.aldi.es/ofertas.html")]}
        g={"schema":1,"checked_at":now.isoformat(),"pages":[page(b,"https://www.lidl.es/c/store/ofertas-semanales/a10089449")]}
        return build(unifier.unify(h,g,now),now)
    z=run(a,b)
    assert z["summary"]["cross_retailer_food_hints"]==1 and z["summary"]["rate_review_sets"]==1
    assert [o["normalized_rate"]["rounded_cents"] for o in z["cross_retailer_food_hints"][0]["rate_review_sets"][0]["observations"]]==[200,240]
    for change in ("date","promo","rate","weight","mixed_unit","drained","bulk"):
        c=deepcopy(b)
        if change=="date": c["date_preview"]["end"]="2026-12-17"
        elif change=="promo": c["structured_price_preview"]["conditional_or_footnoted"]=True
        elif change=="rate": c["economic_preview"]["scenarios"][0]["normalized_rate"]["rounded_cents"]=1
        elif change=="weight": c["identity_preview"]["package"]["quantity_basis"]="approximate"
        elif change=="drained": c["identity_preview"]["package"]["quantity_basis"]="drained"
        elif change=="bulk": c["identity_preview"]["package"].update(kind="bulk",quantity_basis="per_kg")
        else:
            c["identity_preview"]["package"]=extractor.package_preview("pack de 3 unidades")
            c["economic_preview"]=extractor.economic_preview(c)
        assert not run(a,c)["cross_retailer_food_hints"][0]["rate_review_sets"],change
    print("PASS: named food types, variant boundaries, weight/unit normalization and conditional/date exclusions")

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--self-test",action="store_true")
    parser.add_argument("--input",type=Path,default=ROOT/"data/market-unified-review.json")
    args=parser.parse_args()
    if args.self_test:
        self_test()
        return
    result=build(unifier.read(args.input))
    output=ROOT/"data/market-food-review.json"
    if output.is_symlink() or output.resolve()==args.input.resolve():
        raise ValueError("Unsafe output path")
    output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(result["summary"],ensure_ascii=False))

if __name__=="__main__":
    main()
