/* TCP MedRec rule engine (Signal).
   Drug dictionary, list parsing, PTA/hospital/discharge comparison, analyze(),
   guideline rules, note and message formatting, and suggestion cards.
   Pure functions: nothing here touches the page at load time.
   Loaded by medrec-b.html before the page script, and by tests/run-tests.js in Node.
   Original B (medrec-d.html) is frozen and keeps its own copy. */
/**
 * Discharge-drug dictionary for the TCP med-rec aid.
 * Brand names are aliases only. Classes drive the rules engine.
 */

function loose(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/×/g, "x")
    .replace(/[–—]/g, "-")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function D(id, label, aliases, classes, extra = {}) {
  const names = [...new Set([label, ...aliases].map(loose).filter((n) => n.length >= 3))];
  return { id, label, names, classes, ...extra };
}

const DRUGS = [
  // Oral anticoagulants (same-class swap)
  D("apixaban", "Apixaban", ["eliquis"], ["anticoagulant", "doac"], { switch: "oral_anticoagulant" }),
  D("rivaroxaban", "Rivaroxaban", ["xarelto"], ["anticoagulant", "doac"], { switch: "oral_anticoagulant" }),
  D("dabigatran", "Dabigatran", ["pradaxa"], ["anticoagulant", "doac"], { switch: "oral_anticoagulant" }),
  D("edoxaban", "Edoxaban", ["savaysa"], ["anticoagulant", "doac"], { switch: "oral_anticoagulant" }),
  D("warfarin", "Warfarin", ["coumadin", "jantoven"], ["anticoagulant"], { switch: "oral_anticoagulant" }),
  D("enoxaparin", "Enoxaparin", ["lovenox"], ["anticoagulant", "parenteral_anticoagulant"]),
  D("dalteparin", "Dalteparin", ["fragmin"], ["anticoagulant", "parenteral_anticoagulant"]),
  D("fondaparinux", "Fondaparinux", ["arixtra"], ["anticoagulant", "parenteral_anticoagulant"]),
  D("heparin", "Heparin", ["unfractionated heparin"], ["anticoagulant", "parenteral_anticoagulant"]),

  D("aspirin", "Aspirin", ["asa", "ecotrin", "baby aspirin"], ["antiplatelet"]),
  D("aspirin-dipyridamole", "Aspirin/dipyridamole", ["aggrenox"], ["antiplatelet"]),
  D("clopidogrel", "Clopidogrel", ["plavix"], ["antiplatelet"], { switch: "p2y12" }),
  D("ticagrelor", "Ticagrelor", ["brilinta"], ["antiplatelet"], { switch: "p2y12" }),
  D("prasugrel", "Prasugrel", ["effient"], ["antiplatelet"], { switch: "p2y12" }),

  // RAS
  D("lisinopril", "Lisinopril", ["zestril", "prinivil"], ["acei", "ras"], { switch: "ras" }),
  D("enalapril", "Enalapril", ["vasotec"], ["acei", "ras"], { switch: "ras" }),
  D("ramipril", "Ramipril", ["altace"], ["acei", "ras"], { switch: "ras" }),
  D("benazepril", "Benazepril", ["lotensin"], ["acei", "ras"], { switch: "ras" }),
  D("captopril", "Captopril", ["capoten"], ["acei", "ras"], { switch: "ras" }),
  D("quinapril", "Quinapril", ["accupril"], ["acei", "ras"], { switch: "ras" }),
  D("fosinopril", "Fosinopril", ["monopril"], ["acei", "ras"], { switch: "ras" }),
  D("perindopril", "Perindopril", ["aceon"], ["acei", "ras"], { switch: "ras" }),
  D("trandolapril", "Trandolapril", ["mavik"], ["acei", "ras"], { switch: "ras" }),
  D("losartan", "Losartan", ["cozaar"], ["arb", "ras"], { switch: "ras" }),
  D("valsartan", "Valsartan", ["diovan"], ["arb", "ras"], { switch: "ras" }),
  D("irbesartan", "Irbesartan", ["avapro"], ["arb", "ras"], { switch: "ras" }),
  D("olmesartan", "Olmesartan", ["benicar"], ["arb", "ras"], { switch: "ras" }),
  D("telmisartan", "Telmisartan", ["micardis"], ["arb", "ras"], { switch: "ras" }),
  D("candesartan", "Candesartan", ["atacand"], ["arb", "ras"], { switch: "ras" }),
  D("sacubitril-valsartan", "Sacubitril/valsartan", [
    "sacubitril valsartan", "entresto", "sacubitril/valsartan",
  ], ["arni", "ras"], { switch: "ras" }),
  D("lisinopril-hctz", "Lisinopril/HCTZ", ["zestoretic", "lisinopril hydrochlorothiazide"], ["acei", "thiazide", "ras"], { switch: "ras" }),
  D("losartan-hctz", "Losartan/HCTZ", ["hyzaar", "losartan hydrochlorothiazide"], ["arb", "thiazide", "ras"], { switch: "ras" }),
  D("valsartan-hctz", "Valsartan/HCTZ", ["diovan hct", "valsartan hydrochlorothiazide"], ["arb", "thiazide", "ras"], { switch: "ras" }),
  D("olmesartan-hctz", "Olmesartan/HCTZ", ["benicar hct", "olmesartan hydrochlorothiazide"], ["arb", "thiazide", "ras"], { switch: "ras" }),
  D("irbesartan-hctz", "Irbesartan/HCTZ", ["avalide", "irbesartan hydrochlorothiazide"], ["arb", "thiazide", "ras"], { switch: "ras" }),
  D("telmisartan-hctz", "Telmisartan/HCTZ", ["micardis hct", "telmisartan hydrochlorothiazide"], ["arb", "thiazide", "ras"], { switch: "ras" }),
  D("candesartan-hctz", "Candesartan/HCTZ", ["atacand hct", "candesartan hydrochlorothiazide"], ["arb", "thiazide", "ras"], { switch: "ras" }),
  D("benazepril-hctz", "Benazepril/HCTZ", ["lotensin hct", "benazepril hydrochlorothiazide"], ["acei", "thiazide", "ras"], { switch: "ras" }),
  D("enalapril-hctz", "Enalapril/HCTZ", ["vaseretic", "enalapril hydrochlorothiazide"], ["acei", "thiazide", "ras"], { switch: "ras" }),
  D("quinapril-hctz", "Quinapril/HCTZ", ["accuretic", "quinapril hydrochlorothiazide"], ["acei", "thiazide", "ras"], { switch: "ras" }),
  D("amlodipine-benazepril", "Amlodipine/benazepril", ["lotrel"], ["ccb", "dihydropyridine", "acei", "ras"], { switch: "ras" }),
  D("amlodipine-valsartan", "Amlodipine/valsartan", ["exforge"], ["ccb", "dihydropyridine", "arb", "ras"], { switch: "ras" }),
  D("amlodipine-valsartan-hctz", "Amlodipine/valsartan/HCTZ", ["exforge hct"], ["ccb", "dihydropyridine", "arb", "thiazide", "ras"], { switch: "ras" }),
  D("amlodipine-atorvastatin", "Amlodipine/atorvastatin", ["caduet"], ["ccb", "dihydropyridine", "statin"], { switch: "statin" }),

  // Beta blockers
  D("metoprolol-succinate", "Metoprolol succinate", [
    "metoprolol er", "metoprolol xl", "toprol", "toprol xl", "metoprolol extended release",
  ], ["beta_blocker", "evidence_bb"], { switch: "beta_blocker" }),
  D("metoprolol-tartrate", "Metoprolol tartrate", [
    "lopressor", "metoprolol ir", "metoprolol immediate release",
  ], ["beta_blocker"], { switch: "beta_blocker" }),
  D("metoprolol", "Metoprolol", [], ["beta_blocker"], { switch: "beta_blocker" }),
  D("carvedilol", "Carvedilol", ["coreg", "coreg cr"], ["beta_blocker", "nonselective_bb", "evidence_bb"], { switch: "beta_blocker" }),
  D("bisoprolol", "Bisoprolol", ["zebeta"], ["beta_blocker", "evidence_bb"], { switch: "beta_blocker" }),
  D("atenolol", "Atenolol", ["tenormin"], ["beta_blocker"], { switch: "beta_blocker" }),
  D("propranolol", "Propranolol", ["inderal"], ["beta_blocker", "nonselective_bb"], { switch: "beta_blocker" }),
  D("labetalol", "Labetalol", ["trandate"], ["beta_blocker", "nonselective_bb"], { switch: "beta_blocker" }),
  D("nadolol", "Nadolol", ["corgard"], ["beta_blocker", "nonselective_bb"], { switch: "beta_blocker" }),
  D("sotalol", "Sotalol", ["betapace", "sotylize"], ["beta_blocker", "nonselective_bb", "antiarrhythmic", "qt", "qt_high_risk"], { switch: "beta_blocker" }),

  D("spironolactone", "Spironolactone", ["aldactone"], ["mra", "diuretic", "potassium_sparing"]),
  D("eplerenone", "Eplerenone", ["inspra"], ["mra", "diuretic", "potassium_sparing"]),

  D("dapagliflozin", "Dapagliflozin", ["farxiga"], ["sglt2", "diabetes_noninsulin"], { switch: "sglt2" }),
  D("empagliflozin", "Empagliflozin", ["jardiance"], ["sglt2", "diabetes_noninsulin"], { switch: "sglt2" }),
  D("empagliflozin-metformin", "Empagliflozin/metformin", ["synjardy", "empagliflozin metformin", "empagliflozin/metformin"], ["sglt2", "diabetes_noninsulin", "metformin"], { switch: "sglt2" }),
  D("empagliflozin-linagliptin", "Empagliflozin/linagliptin", ["glyxambi"], ["sglt2", "dpp4", "diabetes_noninsulin"], { switch: "sglt2" }),
  D("dapagliflozin-metformin", "Dapagliflozin/metformin", ["xigduo", "xigduo xr"], ["sglt2", "diabetes_noninsulin", "metformin"], { switch: "sglt2" }),
  D("dapagliflozin-saxagliptin", "Dapagliflozin/saxagliptin", ["qtern"], ["sglt2", "dpp4", "diabetes_noninsulin"], { switch: "sglt2" }),
  D("empagliflozin-linagliptin-metformin", "Empagliflozin/linagliptin/metformin", ["trijardy"], ["sglt2", "dpp4", "diabetes_noninsulin", "metformin"], { switch: "sglt2" }),
  D("canagliflozin", "Canagliflozin", ["invokana"], ["sglt2", "diabetes_noninsulin"], { switch: "sglt2" }),
  D("ertugliflozin", "Ertugliflozin", ["steglatro"], ["sglt2", "diabetes_noninsulin"], { switch: "sglt2" }),
  D("ertugliflozin-metformin", "Ertugliflozin/metformin", ["segluromet", "ertugliflozin metformin"], ["sglt2", "diabetes_noninsulin", "metformin"], { switch: "sglt2" }),
  D("bexagliflozin", "Bexagliflozin", ["brenzavvy"], ["sglt2", "diabetes_noninsulin"], { switch: "sglt2" }),
  D("sotagliflozin", "Sotagliflozin", ["inpefa"], ["sglt2", "diabetes_noninsulin"], { switch: "sglt2" }),

  D("furosemide", "Furosemide", ["lasix"], ["loop", "diuretic"], { switch: "loop" }),
  D("bumetanide", "Bumetanide", ["bumex"], ["loop", "diuretic"], { switch: "loop" }),
  D("torsemide", "Torsemide", ["demadex"], ["loop", "diuretic"], { switch: "loop" }),
  D("hydrochlorothiazide", "Hydrochlorothiazide", ["hctz", "microzide"], ["thiazide", "diuretic"], { switch: "thiazide" }),
  D("chlorthalidone", "Chlorthalidone", ["thalitone"], ["thiazide", "diuretic"], { switch: "thiazide" }),
  D("metolazone", "Metolazone", ["zaroxolyn"], ["thiazide", "diuretic"], { switch: "thiazide" }),
  D("potassium-chloride", "Potassium chloride", ["kcl", "klor con", "k dur", "klor-con", "micro k", "potassium"], ["potassium"]),
  D("amiloride", "Amiloride", ["midamor"], ["potassium_sparing", "diuretic"]),
  D("triamterene", "Triamterene", ["dyrenium"], ["potassium_sparing", "diuretic"]),
  D("triamterene-hctz", "Triamterene/HCTZ", ["dyazide", "maxzide", "triamterene hydrochlorothiazide"], ["potassium_sparing", "thiazide", "diuretic"]),

  D("metformin", "Metformin", ["glucophage", "riomet", "metformin oral solution"], ["diabetes_noninsulin", "metformin"]),
  D("sitagliptin-metformin", "Sitagliptin/metformin", ["janumet", "janumet xr", "sitagliptin metformin"], ["diabetes_noninsulin", "dpp4", "metformin"]),
  D("linagliptin-metformin", "Linagliptin/metformin", ["jentadueto", "linagliptin metformin"], ["diabetes_noninsulin", "dpp4", "metformin"]),
  D("saxagliptin-metformin", "Saxagliptin/metformin", ["kombiglyze", "saxagliptin metformin"], ["diabetes_noninsulin", "dpp4", "metformin"]),
  D("canagliflozin-metformin", "Canagliflozin/metformin", ["invokamet", "canagliflozin metformin"], ["sglt2", "diabetes_noninsulin", "metformin"], { switch: "sglt2" }),
  D("glipizide-metformin", "Glipizide/metformin", ["glipizide metformin"], ["diabetes_noninsulin", "sulfonylurea", "metformin"]),
  D("glyburide-metformin", "Glyburide/metformin", ["glucovance", "glyburide metformin"], ["diabetes_noninsulin", "sulfonylurea", "metformin", "beers"]),
  D("pioglitazone-metformin", "Pioglitazone/metformin", ["actoplus met", "pioglitazone metformin"], ["diabetes_noninsulin", "tzd", "metformin"]),
  D("alogliptin-metformin", "Alogliptin/metformin", ["kazano", "alogliptin metformin"], ["diabetes_noninsulin", "dpp4", "metformin"]),
  D("repaglinide-metformin", "Repaglinide/metformin", ["prandimet", "repaglinide metformin"], ["diabetes_noninsulin", "metformin"]),
  D("sitagliptin", "Sitagliptin", ["januvia"], ["diabetes_noninsulin", "dpp4"]),
  D("saxagliptin", "Saxagliptin", ["onglyza"], ["diabetes_noninsulin", "dpp4"]),
  D("alogliptin", "Alogliptin", ["nesina"], ["diabetes_noninsulin", "dpp4"]),
  D("alogliptin-pioglitazone", "Alogliptin/pioglitazone", ["oseni", "alogliptin pioglitazone"], ["diabetes_noninsulin", "dpp4", "tzd"]),
  D("linagliptin", "Linagliptin", ["tradjenta"], ["diabetes_noninsulin", "dpp4"]),
  D("glipizide", "Glipizide", ["glucotrol"], ["diabetes_noninsulin", "sulfonylurea"]),
  D("glimepiride", "Glimepiride", ["amaryl"], ["diabetes_noninsulin", "sulfonylurea"]),
  D("glyburide", "Glyburide", ["diabeta", "micronase", "glynase"], ["diabetes_noninsulin", "sulfonylurea", "beers"]),
  D("semaglutide", "Semaglutide", ["ozempic", "rybelsus", "wegovy"], ["diabetes_noninsulin", "glp1"]),
  D("dulaglutide", "Dulaglutide", ["trulicity"], ["diabetes_noninsulin", "glp1"]),
  D("liraglutide", "Liraglutide", ["victoza", "saxenda"], ["diabetes_noninsulin", "glp1"]),
  D("tirzepatide", "Tirzepatide", ["mounjaro", "zepbound"], ["diabetes_noninsulin", "glp1"]),

  D("insulin-glargine", "Insulin glargine", ["lantus", "basaglar", "semglee", "toujeo"], ["insulin", "basal_insulin"], { switch: "basal_insulin" }),
  D("insulin-detemir", "Insulin detemir", ["levemir"], ["insulin", "basal_insulin"], { switch: "basal_insulin" }),
  D("insulin-degludec", "Insulin degludec", ["tresiba"], ["insulin", "basal_insulin"], { switch: "basal_insulin" }),
  D("insulin-nph", "Insulin NPH", ["humulin n", "novolin n", "nph", "nph insulin"], ["insulin", "basal_insulin"], { switch: "basal_insulin" }),
  D("insulin-lispro", "Insulin lispro", ["humalog", "admelog"], ["insulin", "bolus_insulin"], { switch: "bolus_insulin" }),
  D("insulin-aspart", "Insulin aspart", ["novolog", "fiasp"], ["insulin", "bolus_insulin"], { switch: "bolus_insulin" }),
  D("insulin-glulisine", "Insulin glulisine", ["apidra"], ["insulin", "bolus_insulin"], { switch: "bolus_insulin" }),
  D("insulin-regular", "Insulin regular", ["humulin r", "novolin r"], ["insulin", "bolus_insulin"], { switch: "bolus_insulin" }),
  D("insulin", "Insulin", [], ["insulin"]),

  D("atorvastatin", "Atorvastatin", ["lipitor"], ["statin", "cyp3a_statin"], { switch: "statin" }),
  D("rosuvastatin", "Rosuvastatin", ["crestor", "ezallor"], ["statin"], { switch: "statin" }),
  D("rosuvastatin-ezetimibe", "Rosuvastatin/ezetimibe", ["roszet", "rosuvastatin ezetimibe"], ["statin", "lipid"], { switch: "statin" }),
  D("simvastatin", "Simvastatin", ["zocor"], ["statin", "cyp3a_statin"], { switch: "statin" }),
  D("pravastatin", "Pravastatin", ["pravachol"], ["statin"], { switch: "statin" }),
  D("lovastatin", "Lovastatin", ["mevacor"], ["statin", "cyp3a_statin"], { switch: "statin" }),
  D("pitavastatin", "Pitavastatin", ["livalo"], ["statin"], { switch: "statin" }),
  D("ezetimibe", "Ezetimibe", ["zetia"], ["lipid"]),
  D("evolocumab", "Evolocumab", ["repatha"], ["pcsk9", "lipid"]),
  D("alirocumab", "Alirocumab", ["praluent"], ["pcsk9", "lipid"]),
  D("inclisiran", "Inclisiran", ["leqvio"], ["pcsk9", "lipid"]),
  D("bempedoic-acid", "Bempedoic acid", ["nexletol"], ["bempedoic", "lipid"]),
  D("bempedoic-ezetimibe", "Bempedoic acid/ezetimibe", ["nexlizet"], ["bempedoic", "lipid"]),
  D("niacin", "Niacin", ["niaspan"], ["lipid"]),
  D("cholestyramine", "Cholestyramine", ["questran"], ["bile_acid", "lipid"]),
  D("colesevelam", "Colesevelam", ["welchol"], ["bile_acid", "lipid"]),
  D("colestipol", "Colestipol", ["colestid"], ["bile_acid", "lipid"]),
  D("epoetin", "Epoetin", ["epogen", "procrit", "retacrit", "epoetin alfa"], ["esa"]),
  D("darbepoetin", "Darbepoetin", ["aranesp", "darbepoetin alfa"], ["esa"]),
  D("sodium-bicarbonate", "Sodium bicarbonate", ["sodium bicarb"], ["electrolyte"]),
  D("ezetimibe-simvastatin", "Ezetimibe/simvastatin", ["vytorin"], ["statin", "lipid"], { switch: "statin" }),

  D("amlodipine", "Amlodipine", ["norvasc"], ["ccb", "dihydropyridine"]),
  D("nifedipine", "Nifedipine", ["procardia", "adalat"], ["ccb", "dihydropyridine"]),
  D("diltiazem", "Diltiazem", ["cardizem", "tiazac"], ["ccb", "nondhp_ccb"]),
  D("verapamil", "Verapamil", ["calan", "verelan", "verelan pm"], ["ccb", "nondhp_ccb"]),
  D("hydralazine", "Hydralazine", ["apresoline"], ["vasodilator"]),
  D("isosorbide-mononitrate", "Isosorbide mononitrate", ["imdur"], ["nitrate"]),
  D("nitroglycerin", "Nitroglycerin", ["ntg", "nitrostat"], ["nitrate"]),
  D("ranolazine", "Ranolazine", ["ranexa"], ["antianginal"]),
  D("sevelamer", "Sevelamer", ["renagel", "renvela"], ["phosphate_binder"]),
  D("calcitriol", "Calcitriol", ["rocaltrol"], ["vitamin_d"]),
  D("digoxin", "Digoxin", ["lanoxin"], ["antiarrhythmic"]),
  D("amiodarone", "Amiodarone", ["pacerone", "cordarone", "nexterone"], ["antiarrhythmic", "qt", "qt_high_risk"]),
  D("dofetilide", "Dofetilide", ["tikosyn"], ["antiarrhythmic", "qt", "qt_high_risk"]),
  D("dronedarone", "Dronedarone", ["multaq"], ["antiarrhythmic", "qt", "qt_high_risk"]),

  D("ibuprofen", "Ibuprofen", ["motrin", "advil"], ["nsaid", "analgesic"]),
  D("naproxen", "Naproxen", ["aleve", "naprosyn"], ["nsaid", "analgesic"]),
  D("meloxicam", "Meloxicam", ["mobic"], ["nsaid", "analgesic"]),
  D("diclofenac", "Diclofenac", ["voltaren"], ["nsaid", "analgesic"]),
  D("ketorolac", "Ketorolac", ["toradol"], ["nsaid", "analgesic", "beers"]),
  D("salsalate", "Salsalate", ["disalcid"], ["nsaid", "analgesic"]),
  D("diflunisal", "Diflunisal", ["dolobid"], ["nsaid", "analgesic"]),
  D("sumatriptan-naproxen", "Sumatriptan/naproxen", ["treximet", "sumatriptan naproxen"], ["nsaid", "analgesic", "migraine"]),
  D("indomethacin", "Indomethacin", ["indocin"], ["nsaid", "analgesic", "beers"]),
  D("celecoxib", "Celecoxib", ["celebrex"], ["nsaid", "analgesic", "sulfonamide_nonabx"]),
  D("etodolac", "Etodolac", ["lodine"], ["nsaid", "analgesic"]),
  D("nabumetone", "Nabumetone", ["relafen"], ["nsaid", "analgesic"]),
  D("piroxicam", "Piroxicam", ["feldene"], ["nsaid", "analgesic"]),
  D("ketoprofen", "Ketoprofen", [], ["nsaid", "analgesic"]),
  D("sulindac", "Sulindac", ["clinoril"], ["nsaid", "analgesic"]),

  D("omeprazole", "Omeprazole", ["prilosec"], ["ppi", "acid"], { switch: "ppi" }),
  D("pantoprazole", "Pantoprazole", ["protonix"], ["ppi", "acid"], { switch: "ppi" }),
  D("esomeprazole", "Esomeprazole", ["nexium"], ["ppi", "acid"], { switch: "ppi" }),
  D("lansoprazole", "Lansoprazole", ["prevacid"], ["ppi", "acid"], { switch: "ppi" }),
  D("rabeprazole", "Rabeprazole", ["aciphex"], ["ppi", "acid"], { switch: "ppi" }),
  D("dexlansoprazole", "Dexlansoprazole", ["dexilant"], ["ppi", "acid"], { switch: "ppi" }),
  D("famotidine", "Famotidine", ["pepcid"], ["h2", "acid"], { switch: "h2" }),
  D("cimetidine", "Cimetidine", ["tagamet"], ["h2", "acid"], { switch: "h2" }),

  D("docusate", "Docusate", ["colace", "docusate sodium"], ["bowel"]),
  D("senna", "Senna", ["senokot", "sennosides"], ["bowel"]),
  D("bisacodyl", "Bisacodyl", ["dulcolax"], ["bowel"]),
  D("lactulose", "Lactulose", [], ["bowel"]),
  D("polyethylene-glycol", "Polyethylene glycol", ["miralax", "peg 3350", "peg3350"], ["bowel"]),
  D("magnesium-hydroxide", "Magnesium hydroxide", ["milk of magnesia", "mom"], ["bowel", "magnesium"]),
  D("psyllium", "Psyllium", ["metamucil"], ["bowel"]),
  D("linaclotide", "Linaclotide", ["linzess"], ["bowel"]),
  D("lubiprostone", "Lubiprostone", ["amitiza"], ["bowel"]),

  D("melatonin", "Melatonin", [], ["sleep", "herbal"], { switch: "sleep", cms: "cns" }),
  D("trazodone", "Trazodone", ["desyrel"], ["antidepressant", "serotonin", "sleep_capable"], { cms: "antidepressant" }),
  D("temazepam", "Temazepam", ["restoril"], ["hypnotic", "benzo", "beers"], { switch: "sleep", cms: "hypnotic" }),
  D("zolpidem", "Zolpidem", ["ambien"], ["hypnotic", "zdrug", "beers"], { switch: "sleep", cms: "hypnotic" }),
  D("zaleplon", "Zaleplon", ["sonata"], ["hypnotic", "zdrug", "beers"], { switch: "sleep", cms: "hypnotic" }),
  D("eszopiclone", "Eszopiclone", ["lunesta"], ["hypnotic", "zdrug", "beers"], { switch: "sleep", cms: "hypnotic" }),
  D("ramelteon", "Ramelteon", ["rozerem"], ["hypnotic"], { switch: "sleep", cms: "hypnotic" }),
  D("suvorexant", "Suvorexant", ["belsomra"], ["hypnotic"], { switch: "sleep", cms: "hypnotic" }),
  D("lemborexant", "Lemborexant", ["dayvigo"], ["hypnotic"], { switch: "sleep", cms: "hypnotic" }),
  D("diphenhydramine", "Diphenhydramine", ["benadryl"], ["antihistamine", "beers", "sleep_capable"], { cms: "cns" }),
  D("doxylamine", "Doxylamine", ["unisom"], ["antihistamine", "beers", "sleep_capable"], { cms: "cns" }),
  D("hydroxyzine", "Hydroxyzine", ["atarax", "vistaril"], ["antihistamine", "beers", "sleep_capable", "anxiolytic"], { cms: "hypnotic" }),
  D("lorazepam", "Lorazepam", ["ativan"], ["anxiolytic", "benzo", "beers"], { cms: "anti-anxiety" }),
  D("diazepam", "Diazepam", ["valium"], ["anxiolytic", "benzo", "beers"], { cms: "anti-anxiety" }),
  D("alprazolam", "Alprazolam", ["xanax"], ["anxiolytic", "benzo", "beers"], { cms: "anti-anxiety" }),
  D("clonazepam", "Clonazepam", ["klonopin"], ["anxiolytic", "benzo", "beers"], { cms: "anti-anxiety" }),
  D("oxazepam", "Oxazepam", ["serax"], ["anxiolytic", "benzo", "beers"], { cms: "anti-anxiety" }),
  D("chlordiazepoxide", "Chlordiazepoxide", ["librium"], ["anxiolytic", "benzo", "beers"], { cms: "anti-anxiety" }),
  D("buspirone", "Buspirone", ["buspar"], ["anxiolytic"], { cms: "anti-anxiety" }),
  D("quetiapine", "Quetiapine", ["seroquel"], ["antipsychotic", "beers", "qt"], { cms: "antipsychotic" }),
  D("aripiprazole", "Aripiprazole", ["abilify"], ["antipsychotic"], { cms: "antipsychotic" }),
  D("clozapine", "Clozapine", ["clozaril"], ["antipsychotic"], { cms: "antipsychotic" }),
  D("ziprasidone", "Ziprasidone", ["geodon"], ["antipsychotic", "qt"], { cms: "antipsychotic" }),
  D("haloperidol", "Haloperidol", ["haldol"], ["antipsychotic", "beers", "qt", "qt_high_risk"], { cms: "antipsychotic" }),
  D("risperidone", "Risperidone", ["risperdal"], ["antipsychotic", "beers"], { cms: "antipsychotic" }),
  D("olanzapine", "Olanzapine", ["zyprexa"], ["antipsychotic", "beers"], { cms: "antipsychotic" }),
  D("lurasidone", "Lurasidone", ["latuda"], ["antipsychotic"], { cms: "antipsychotic" }),
  D("paliperidone", "Paliperidone", ["invega"], ["antipsychotic"], { cms: "antipsychotic" }),
  D("brexpiprazole", "Brexpiprazole", ["rexulti"], ["antipsychotic"], { cms: "antipsychotic" }),
  D("chlorpromazine", "Chlorpromazine", ["thorazine"], ["antipsychotic", "qt", "qt_high_risk"], { cms: "antipsychotic" }),
  D("loxapine", "Loxapine", ["loxitane"], ["antipsychotic"], { cms: "antipsychotic" }),
  D("asenapine", "Asenapine", ["saphris"], ["antipsychotic"], { cms: "antipsychotic" }),
  D("cariprazine", "Cariprazine", ["vraylar"], ["antipsychotic"], { cms: "antipsychotic" }),
  D("pimozide", "Pimozide", ["orap"], ["antipsychotic", "qt", "qt_high_risk"], { cms: "antipsychotic" }),
  D("lumateperone", "Lumateperone", ["caplyta"], ["antipsychotic"], { cms: "antipsychotic" }),
  D("citalopram", "Citalopram", ["celexa"], ["antidepressant", "ssri", "serotonin", "qt", "qt_high_risk"], { cms: "antidepressant" }),
  D("escitalopram", "Escitalopram", ["lexapro"], ["antidepressant", "ssri", "serotonin", "qt", "qt_high_risk"], { cms: "antidepressant" }),
  D("sertraline", "Sertraline", ["zoloft"], ["antidepressant", "ssri", "serotonin"], { cms: "antidepressant" }),
  D("fluoxetine", "Fluoxetine", ["prozac"], ["antidepressant", "ssri", "serotonin"], { cms: "antidepressant" }),
  D("paroxetine", "Paroxetine", ["paxil"], ["antidepressant", "ssri", "serotonin", "beers"], { cms: "antidepressant" }),
  D("venlafaxine", "Venlafaxine", ["effexor"], ["antidepressant", "snri", "serotonin"], { cms: "antidepressant" }),
  D("duloxetine", "Duloxetine", ["cymbalta"], ["antidepressant", "snri", "serotonin"], { cms: "antidepressant" }),
  D("mirtazapine", "Mirtazapine", ["remeron"], ["antidepressant", "sleep_capable"], { cms: "antidepressant" }),
  D("bupropion", "Bupropion", ["wellbutrin"], ["antidepressant"], { cms: "antidepressant" }),
  D("nortriptyline", "Nortriptyline", ["pamelor"], ["antidepressant", "tca"], { cms: "antidepressant" }),
  D("amitriptyline", "Amitriptyline", ["elavil"], ["antidepressant", "tca", "beers"], { cms: "antidepressant" }),
  D("imipramine", "Imipramine", ["tofranil"], ["antidepressant", "tca", "beers"], { cms: "antidepressant" }),
  D("doxepin", "Doxepin", ["silenor"], ["antidepressant", "tca", "sleep_capable"], { cms: "antidepressant" }),
  D("desvenlafaxine", "Desvenlafaxine", ["pristiq"], ["antidepressant", "snri", "serotonin"], { cms: "antidepressant" }),
  D("vortioxetine", "Vortioxetine", ["trintellix"], ["antidepressant", "serotonin"], { cms: "antidepressant" }),
  D("fluvoxamine", "Fluvoxamine", ["luvox"], ["antidepressant", "ssri", "serotonin"], { cms: "antidepressant" }),
  D("valproate", "Valproate", ["depakote", "divalproex", "valproic acid"], ["anticonvulsant"], { cms: "cns" }),
  D("lamotrigine", "Lamotrigine", ["lamictal"], ["anticonvulsant"], { cms: "cns" }),
  D("carbamazepine", "Carbamazepine", ["tegretol"], ["anticonvulsant"], { cms: "cns" }),
  D("lithium", "Lithium", ["lithobid"], ["mood_stabilizer"], { cms: "cns" }),
  D("levetiracetam", "Levetiracetam", ["keppra"], ["anticonvulsant"], { cms: "cns" }),
  D("phenytoin", "Phenytoin", ["dilantin"], ["anticonvulsant"], { cms: "cns" }),
  D("gabapentin", "Gabapentin", ["neurontin"], ["anticonvulsant", "neuropathic", "gabapentinoid"], { cms: "cns" }),
  D("pregabalin", "Pregabalin", ["lyrica"], ["anticonvulsant", "neuropathic", "gabapentinoid"], { cms: "cns" }),
  D("phenobarbital", "Phenobarbital", ["luminal"], ["anticonvulsant"], { cms: "cns" }),
  D("lacosamide", "Lacosamide", ["vimpat"], ["anticonvulsant"], { cms: "cns" }),
  D("oxcarbazepine", "Oxcarbazepine", ["trileptal"], ["anticonvulsant"], { cms: "cns" }),
  D("clobazam", "Clobazam", ["onfi"], ["anticonvulsant"], { cms: "cns" }),
  D("cyclobenzaprine", "Cyclobenzaprine", ["flexeril"], ["muscle_relaxant", "beers"], { cms: "cns" }),
  D("methocarbamol", "Methocarbamol", ["robaxin"], ["muscle_relaxant", "beers"], { cms: "cns" }),
  D("carisoprodol", "Carisoprodol", ["soma"], ["muscle_relaxant", "beers"], { cms: "cns" }),
  D("tizanidine", "Tizanidine", ["zanaflex"], ["muscle_relaxant"], { cms: "cns" }),
  D("baclofen", "Baclofen", ["lioresal"], ["muscle_relaxant"], { cms: "cns" }),
  D("metaxalone", "Metaxalone", ["skelaxin"], ["muscle_relaxant", "beers"], { cms: "cns" }),
  D("orphenadrine", "Orphenadrine", ["norflex"], ["muscle_relaxant", "beers"], { cms: "cns" }),

  // Anti-infectives
  D("cephalexin", "Cephalexin", ["keflex"], ["antibiotic", "cephalosporin"]),
  // v118: drugs added for kidney dosing
  D("cefadroxil", "Cefadroxil", ["duricef"], ["antibiotic", "cephalosporin"]),
  D("famciclovir", "Famciclovir", ["famvir"], ["antiviral"]),
  D("ethambutol", "Ethambutol", ["myambutol"], ["antibiotic", "antituberculosis"]),
  D("tapentadol", "Tapentadol", ["nucynta", "nucynta er"], ["opioid", "analgesic"]),
  D("fesoterodine", "Fesoterodine", ["toviaz"], ["anticholinergic"]),
  D("gemfibrozil", "Gemfibrozil", ["lopid"], ["lipid"]),
  D("levocetirizine", "Levocetirizine", ["xyzal"], ["antihistamine"]),
  D("cefuroxime", "Cefuroxime", ["ceftin"], ["antibiotic", "cephalosporin"]),
  D("cefdinir", "Cefdinir", ["omnicef"], ["antibiotic", "cephalosporin"]),
  D("cefpodoxime", "Cefpodoxime", ["vantin"], ["antibiotic", "cephalosporin"]),
  D("ceftriaxone", "Ceftriaxone", ["rocephin"], ["antibiotic", "cephalosporin"]),
  D("cefazolin", "Cefazolin", ["ancef", "kefzol"], ["antibiotic", "cephalosporin"]),
  D("cefepime", "Cefepime", ["maxipime"], ["antibiotic", "cephalosporin"]),
  D("amoxicillin", "Amoxicillin", ["amoxil"], ["antibiotic", "penicillin"]),
  D("amoxicillin-clavulanate", "Amoxicillin/clavulanate", ["augmentin", "amoxicillin clavulanate"], ["antibiotic", "penicillin"]),
  D("ampicillin", "Ampicillin", [], ["antibiotic", "penicillin"]),
  D("penicillin", "Penicillin", ["penicillin v", "pen vk", "penicillin vk", "penicillin g"], ["antibiotic", "penicillin"]),
  D("piperacillin-tazobactam", "Piperacillin/tazobactam", ["zosyn", "piperacillin tazobactam"], ["antibiotic", "penicillin"]),
  D("trimethoprim", "Trimethoprim", ["primsol", "trimpex"], ["antibiotic"]),
  D("smx-tmp", "Sulfamethoxazole/trimethoprim", [
    "tmp smx", "smx tmp", "tmp smz", "smz tmp", "bactrim", "bactrim ds", "septra", "septra ds",
    "co trimoxazole", "cotrimoxazole",
    "sulfamethoxazole trimethoprim", "trimethoprim sulfamethoxazole",
    "sulfamethoxazole tmp", "tmp sulfamethoxazole",
  ], ["antibiotic", "sulfonamide_abx"]),
  D("nitrofurantoin", "Nitrofurantoin", ["macrobid", "macrodantin", "furadantin"], ["antibiotic"]),
  D("levofloxacin", "Levofloxacin", ["levaquin"], ["antibiotic", "quinolone", "qt", "qt_high_risk"]),
  D("ciprofloxacin", "Ciprofloxacin", ["cipro"], ["antibiotic", "quinolone", "qt", "qt_high_risk"]),
  D("moxifloxacin", "Moxifloxacin", ["avelox"], ["antibiotic", "quinolone", "qt", "qt_high_risk"]),
  D("azithromycin", "Azithromycin", ["zithromax", "zpak", "z pak"], ["antibiotic", "macrolide", "qt", "qt_high_risk"]),
  D("erythromycin", "Erythromycin", [], ["antibiotic", "macrolide", "qt", "qt_high_risk"]),
  D("clarithromycin", "Clarithromycin", ["biaxin"], ["antibiotic", "macrolide", "qt", "qt_high_risk"]),
  D("doxycycline", "Doxycycline", ["vibramycin"], ["antibiotic", "tetracycline"]),
  D("tetracycline", "Tetracycline", ["sumycin"], ["antibiotic", "tetracycline"]),
  D("metronidazole", "Metronidazole", ["flagyl"], ["antibiotic"]),
  D("vancomycin", "Vancomycin", ["vancocin"], ["antibiotic", "vanco"]),
  // v119: oral vancomycin is not absorbed: no levels and no kidney dosing. parseLine switches to this entry for oral orders.
  D("vancomycin-oral", "Vancomycin (oral)", ["firvanq", "vancomycin oral", "oral vancomycin"], ["antibiotic"]),
  D("fidaxomicin", "Fidaxomicin", ["dificid"], ["antibiotic"]),
  D("ampicillin-sulbactam", "Ampicillin/sulbactam", ["unasyn", "ampicillin sulbactam", "ampicillin and sulbactam"], ["antibiotic", "penicillin"]),
  D("gentamicin", "Gentamicin", ["garamycin"], ["antibiotic", "aminoglycoside"]),
  D("tobramycin", "Tobramycin", [], ["antibiotic", "aminoglycoside"]),
  D("amikacin", "Amikacin", [], ["antibiotic", "aminoglycoside"]),
  D("clindamycin", "Clindamycin", ["cleocin"], ["antibiotic"]),
  D("linezolid", "Linezolid", ["zyvox"], ["antibiotic", "serotonin"]),
  D("fluconazole", "Fluconazole", ["diflucan"], ["antifungal", "azole", "qt", "qt_high_risk"]),
  D("voriconazole", "Voriconazole", ["vfend"], ["antifungal", "azole", "qt"]),
  D("itraconazole", "Itraconazole", ["sporanox"], ["antifungal", "azole", "qt"]),
  D("posaconazole", "Posaconazole", ["noxafil"], ["antifungal", "azole", "qt"]),
  D("ketoconazole", "Ketoconazole", ["nizoral"], ["antifungal", "azole", "qt"]),
  D("dolutegravir", "Dolutegravir", ["tivicay"], ["antiretroviral", "art_insti"]),
  D("bictegravir", "Bictegravir", [], ["antiretroviral", "art_insti"]),
  D("raltegravir", "Raltegravir", ["isentress"], ["antiretroviral", "art_insti"]),
  D("elvitegravir", "Elvitegravir", ["vitekta"], ["antiretroviral", "art_insti"]),
  D("cabotegravir", "Cabotegravir", ["vocabria"], ["antiretroviral", "art_insti"]),
  D("cabotegravir-prep", "Cabotegravir (PrEP injection)", ["apretude", "cabotegravir er", "cabotegravir extended release"], ["antiretroviral", "art_prep", "art_lai"]),
  D("lenacapavir", "Lenacapavir", ["sunlenca"], ["antiretroviral", "art_capsid"]),
  D("lenacapavir-prep", "Lenacapavir (PrEP injection)", ["yeztugo"], ["antiretroviral", "art_prep", "art_lai"]),
  D("zidovudine", "Zidovudine", ["retrovir", "azt"], ["antiretroviral", "art_nrti"]),
  D("etravirine", "Etravirine", ["intelence"], ["antiretroviral", "art_nnrti"]),
  D("nevirapine", "Nevirapine", ["viramune", "viramune xr"], ["antiretroviral", "art_nnrti"]),
  D("maraviroc", "Maraviroc", ["selzentry"], ["antiretroviral", "art_entry"]),
  D("fostemsavir", "Fostemsavir", ["rukobia"], ["antiretroviral", "art_entry"]),
  D("lopinavir-ritonavir", "Lopinavir/ritonavir", ["kaletra", "lopinavir ritonavir"], ["antiretroviral", "art_pi", "art_booster"]),
  D("abacavir-lamivudine", "Abacavir/lamivudine", ["epzicom", "abacavir lamivudine"], ["antiretroviral", "art_nrti", "art_dual_nrti"]),
  D("zidovudine-lamivudine", "Zidovudine/lamivudine", ["combivir", "zidovudine lamivudine"], ["antiretroviral", "art_nrti", "art_dual_nrti"]),
  D("lamivudine-tenofovir-df", "Lamivudine/tenofovir DF", ["cimduo", "temixys", "lamivudine tenofovir df", "lamivudine tenofovir disoproxil"], ["antiretroviral", "art_nrti", "art_dual_nrti", "art_tdf"]),
  D("abacavir-lamivudine-zidovudine", "Abacavir/lamivudine/zidovudine", ["trizivir"], ["antiretroviral", "art_nrti", "art_triple_nrti"]),
  D("doravirine-3tc-tdf", "Doravirine/lamivudine/tenofovir DF", ["delstrigo", "doravirine lamivudine tenofovir"], ["antiretroviral", "art_nnrti", "art_nrti", "art_tdf", "art_complete"]),
  D("efavirenz-3tc-tdf", "Efavirenz/lamivudine/tenofovir DF", ["symfi", "symfi lo", "efavirenz lamivudine tenofovir"], ["antiretroviral", "art_nnrti", "art_nrti", "art_tdf", "art_complete"]),
  D("lamivudine-hbv", "Lamivudine (Epivir-HBV)", ["epivir hbv"], ["antiretroviral", "art_nrti", "art_hbv"]),
  D("tenofovir-af-hbv", "Tenofovir alafenamide (Vemlidy)", ["vemlidy"], ["antiretroviral", "art_nrti", "art_taf", "art_hbv"]),
  D("entecavir", "Entecavir", ["baraclude"], ["antiviral", "antiviral_hbv"]),
  D("pentamidine", "Pentamidine", ["nebupent", "pentam", "pentamidine inhaled"], ["antiprotozoal", "qt", "qt_high_risk"]),
  D("ritonavir", "Ritonavir", ["norvir"], ["antiretroviral", "art_booster"]),
  D("cobicistat", "Cobicistat", ["tybost"], ["antiretroviral", "art_booster"]),
  D("emtricitabine", "Emtricitabine", ["emtriva"], ["antiretroviral", "art_nrti"]),
  D("lamivudine", "Lamivudine", ["epivir"], ["antiretroviral", "art_nrti"]),
  D("abacavir", "Abacavir", ["ziagen"], ["antiretroviral", "art_nrti"]),
  D("tenofovir-df", "Tenofovir disoproxil", ["tenofovir df", "viread", "tenofovir disoproxil fumarate"], ["antiretroviral", "art_nrti", "art_tdf"]),
  D("tenofovir-af", "Tenofovir alafenamide", ["tenofovir af"], ["antiretroviral", "art_nrti", "art_taf"]),
  D("rilpivirine", "Rilpivirine", ["edurant"], ["antiretroviral", "art_nnrti"]),
  D("efavirenz", "Efavirenz", ["sustiva"], ["antiretroviral", "art_nnrti"]),
  D("doravirine", "Doravirine", ["pifeltro"], ["antiretroviral", "art_nnrti"]),
  D("atazanavir", "Atazanavir", ["reyataz"], ["antiretroviral", "art_pi"]),
  D("darunavir", "Darunavir", ["prezista"], ["antiretroviral", "art_pi"]),
  D("emtricitabine-tenofovir-df", "Emtricitabine/tenofovir DF", ["truvada", "emtricitabine tenofovir df", "emtricitabine tenofovir disoproxil"], ["antiretroviral", "art_nrti", "art_dual_nrti", "art_tdf", "art_prep"]),
  D("emtricitabine-tenofovir-af", "Emtricitabine/tenofovir AF", ["descovy", "emtricitabine tenofovir af", "emtricitabine tenofovir alafenamide"], ["antiretroviral", "art_nrti", "art_dual_nrti", "art_taf", "art_prep"]),
  D("bictegravir-ftc-taf", "Bictegravir/emtricitabine/tenofovir AF", ["biktarvy"], ["antiretroviral", "art_insti", "art_nrti", "art_taf", "art_complete"]),
  D("dolutegravir-abacavir-lamivudine", "Dolutegravir/abacavir/lamivudine", ["triumeq"], ["antiretroviral", "art_insti", "art_nrti", "art_complete"]),
  D("dolutegravir-lamivudine", "Dolutegravir/lamivudine", ["dovato"], ["antiretroviral", "art_insti", "art_nrti", "art_complete"]),
  D("dolutegravir-rilpivirine", "Dolutegravir/rilpivirine", ["juluca"], ["antiretroviral", "art_insti", "art_nnrti", "art_complete"]),
  D("cabotegravir-rilpivirine", "Cabotegravir/rilpivirine", ["cabenuva"], ["antiretroviral", "art_insti", "art_nnrti", "art_complete", "art_lai"]),
  D("darunavir-cobicistat", "Darunavir/cobicistat", ["prezcobix"], ["antiretroviral", "art_pi", "art_booster"]),
  D("atazanavir-cobicistat", "Atazanavir/cobicistat", ["evotaz"], ["antiretroviral", "art_pi", "art_booster"]),
  D("darunavir-cobicistat-ftc-taf", "Darunavir/cobicistat/emtricitabine/tenofovir AF", ["symtuza"], ["antiretroviral", "art_pi", "art_booster", "art_nrti", "art_taf", "art_complete"]),
  D("elvitegravir-cobi-ftc-taf", "Elvitegravir/cobicistat/emtricitabine/tenofovir AF", ["genvoya"], ["antiretroviral", "art_insti", "art_booster", "art_nrti", "art_taf", "art_complete"]),
  D("elvitegravir-cobi-ftc-tdf", "Elvitegravir/cobicistat/emtricitabine/tenofovir DF", ["stribild"], ["antiretroviral", "art_insti", "art_booster", "art_nrti", "art_tdf", "art_complete"]),
  D("rilpivirine-ftc-taf", "Rilpivirine/emtricitabine/tenofovir AF", ["odefsey"], ["antiretroviral", "art_nnrti", "art_nrti", "art_taf", "art_complete"]),
  D("rilpivirine-ftc-tdf", "Rilpivirine/emtricitabine/tenofovir DF", ["complera"], ["antiretroviral", "art_nnrti", "art_nrti", "art_tdf", "art_complete"]),
  D("efavirenz-ftc-tdf", "Efavirenz/emtricitabine/tenofovir DF", ["atripla"], ["antiretroviral", "art_nnrti", "art_nrti", "art_tdf", "art_complete"]),
  D("dapsone", "Dapsone", [], ["antibiotic"]),
  D("atovaquone", "Atovaquone", ["mepron"], ["antiprotozoal"]),
  D("acyclovir", "Acyclovir", ["zovirax"], ["antiviral"]),
  D("valacyclovir", "Valacyclovir", ["valtrex"], ["antiviral"]),
  D("oseltamivir", "Oseltamivir", ["tamiflu"], ["antiviral"]),

  D("acetaminophen", "Acetaminophen", ["tylenol", "apap"], ["analgesic"]),
  D("oxycodone", "Oxycodone", ["oxycontin", "roxicodone"], ["opioid", "analgesic"]),
  D("oxycodone-apap", "Oxycodone/acetaminophen", ["percocet", "endocet", "oxycodone acetaminophen"], ["opioid", "analgesic"], { apapSecond: true }),
  D("hydrocodone", "Hydrocodone", [], ["opioid", "analgesic"]),
  D("hydrocodone-apap", "Hydrocodone/acetaminophen", ["norco", "vicodin", "lortab", "hydrocodone acetaminophen"], ["opioid", "analgesic"], { apapSecond: true }),
  D("morphine", "Morphine", ["ms contin", "roxanol"], ["opioid", "analgesic"]),
  D("hydromorphone", "Hydromorphone", ["dilaudid"], ["opioid", "analgesic"]),
  D("tramadol", "Tramadol", ["ultram", "conzip", "ultram er"], ["opioid", "analgesic", "serotonin"]),
  D("codeine", "Codeine", [], ["opioid", "analgesic"]),
  D("fentanyl", "Fentanyl", ["duragesic"], ["opioid", "analgesic"]),
  D("meperidine", "Meperidine", ["demerol"], ["opioid", "analgesic", "beers"]),
  D("methadone", "Methadone", ["dolophine", "methadose"], ["opioid", "analgesic", "qt", "moud", "qt_high_risk"]),
  D("buprenorphine", "Buprenorphine", ["subutex", "sublocade", "brixadi", "buprenorphine er", "buprenorphine extended release"], ["opioid", "moud"]),
  D("buprenorphine-naloxone", "Buprenorphine/naloxone", ["suboxone", "zubsolv", "bunavail", "buprenorphine naloxone"], ["opioid", "moud"]),
  D("buprenorphine-pain", "Buprenorphine (pain patch or film)", ["butrans", "belbuca"], ["opioid", "analgesic"]),
  D("naltrexone", "Naltrexone", ["vivitrol", "revia", "depade"], ["moud", "aud"]),
  D("acamprosate", "Acamprosate", ["campral"], ["aud"]),
  D("disulfiram", "Disulfiram", ["antabuse"], ["aud"]),

  D("prednisone", "Prednisone", ["deltasone"], ["steroid"]),
  D("prednisolone", "Prednisolone", ["orapred"], ["steroid"]),
  D("methylprednisolone", "Methylprednisolone", ["medrol", "solu medrol", "medrol dosepak", "dosepak"], ["steroid"]),
  D("iohexol", "Iohexol", ["omnipaque", "iodinated contrast", "contrast dye"], ["contrast_media"]),
  D("dexamethasone", "Dexamethasone", ["decadron"], ["steroid"]),

  D("methotrexate", "Methotrexate", ["trexall", "rheumatrex"], ["immunosuppressant"]),
  D("tacrolimus", "Tacrolimus", ["prograf"], ["immunosuppressant"]),
  D("mycophenolate", "Mycophenolate", ["cellcept", "myfortic"], ["immunosuppressant"]),
  D("cyclosporine", "Cyclosporine", ["neoral", "gengraf"], ["immunosuppressant"]),
  D("sirolimus", "Sirolimus", ["rapamune"], ["immunosuppressant"]),
  D("everolimus", "Everolimus", ["zortress", "afinitor"], ["immunosuppressant"]),
  D("misoprostol", "Misoprostol", ["cytotec"], []),

  D("albuterol", "Albuterol", ["ventolin", "proair", "proventil"], ["respiratory", "saba"]),
  D("levalbuterol", "Levalbuterol", ["xopenex"], ["respiratory", "saba"]),
  D("tiotropium", "Tiotropium", ["spiriva"], ["respiratory"]),
  D("fluticasone", "Fluticasone", ["flovent", "flonase", "armonair", "armonair digihaler", "flovent hfa", "flovent diskus"], ["respiratory", "steroid_inhaled"]),
  D("fluticasone-furoate", "Fluticasone furoate", ["arnuity", "arnuity ellipta"], ["respiratory", "steroid_inhaled"]),
  D("beclomethasone", "Beclomethasone", ["qvar", "qvar redihaler", "beclomethasone dipropionate"], ["respiratory", "steroid_inhaled"]),
  D("mometasone-inhaled", "Mometasone inhaler", ["asmanex", "asmanex twisthaler", "asmanex hfa"], ["respiratory", "steroid_inhaled"]),
  D("ciclesonide", "Ciclesonide inhaler", ["alvesco"], ["respiratory", "steroid_inhaled"]),
  D("albuterol-budesonide", "Albuterol/budesonide", ["airsupra", "albuterol budesonide"], ["respiratory", "saba", "steroid_inhaled"]),
  D("budesonide-formoterol", "Budesonide/formoterol", ["symbicort", "breyna"], ["respiratory", "steroid_inhaled", "laba"]),
  D("montelukast", "Montelukast", ["singulair"], ["respiratory"]),

  D("tamsulosin", "Tamsulosin", ["flomax"], ["bph"]),
  D("finasteride", "Finasteride", ["proscar", "propecia"], ["bph"]),
  D("levothyroxine", "Levothyroxine", ["synthroid", "levoxyl"], ["thyroid"]),
  D("allopurinol", "Allopurinol", ["zyloprim"], ["gout"]),
  D("colchicine", "Colchicine", ["colcrys"], ["gout"]),
  D("ondansetron", "Ondansetron", ["zofran"], ["antiemetic", "qt", "qt_high_risk"]),
  D("donepezil", "Donepezil", ["aricept"], ["cognitive", "qt", "qt_high_risk"]),
  D("hydroxychloroquine", "Hydroxychloroquine", ["plaquenil"], ["dmard", "qt", "qt_high_risk"]),
  D("propafenone", "Propafenone", ["rythmol"], ["antiarrhythmic", "qt"]),
  D("flecainide", "Flecainide", ["tambocor"], ["antiarrhythmic", "qt", "qt_high_risk"]),
  D("disopyramide", "Disopyramide", ["norpace", "norpace cr"], ["antiarrhythmic", "qt", "qt_high_risk"]),
  D("ferrous-sulfate", "Ferrous sulfate", ["iron sulfate", "ferrous", "iron"], ["supplement"]),
  D("calcium-vitamin-d", "Calcium/vitamin D", ["calcium vitamin d", "oscal", "calcium with vitamin d"], ["supplement"]),
  D("coenzyme-q10", "Coenzyme Q10", ["coq10", "co q10", "co-q10", "coq-10", "coenzyme q-10", "ubiquinone", "ubiquinol"], ["supplement"]),
  D("vitamin-d", "Vitamin D", ["cholecalciferol", "ergocalciferol", "vitamin d3", "vitamin d2"], ["supplement"]),
  D("folic-acid", "Folic acid", ["folate"], ["supplement"]),
  D("thiamine", "Thiamine", ["vitamin b1", "vit b1"], ["supplement"]),
  D("multivitamin", "Multivitamin", ["mvi", "multivitamins", "multiple vitamins", "centrum"], ["supplement"]),
  D("omega-3", "Omega-3 fatty acids (fish oil)", ["fish oil", "omega 3", "omega-3", "lovaza"], ["supplement"]),
  D("valganciclovir", "Valganciclovir", ["valcyte"], ["antiviral"]),
  D("dicyclomine", "Dicyclomine", ["bentyl"], ["anticholinergic", "beers"]),
  D("hyoscyamine", "Hyoscyamine", ["levsin"], ["anticholinergic", "beers"]),
  D("trihexyphenidyl", "Trihexyphenidyl", ["artane"], ["anticholinergic", "beers"]),
  D("cyanocobalamin", "Cyanocobalamin", ["vitamin b12", "b12", "vitamin b-12", "vitamin b 12"], ["supplement"]),
  D("magnesium-oxide", "Magnesium oxide", ["mag oxide"], ["supplement", "magnesium"]),
  D("magnesium-citrate", "Magnesium citrate", ["mag citrate"], ["supplement", "magnesium"]),
  D("magnesium-sulfate", "Magnesium sulfate", ["mag sulfate"], ["supplement", "magnesium"]),
  D("meclizine", "Meclizine", ["antivert"], ["antiemetic", "beers", "antihistamine"]),
  D("dimenhydrinate", "Dimenhydrinate", ["dramamine"], ["antiemetic", "beers", "antihistamine"]),
  D("chlorpheniramine", "Chlorpheniramine", ["chlor trimeton"], ["antihistamine"]),
  D("benztropine", "Benztropine", ["cogentin"], ["anticholinergic"]),
  D("solifenacin", "Solifenacin", ["vesicare"], ["anticholinergic"]),
  D("darifenacin", "Darifenacin", ["enablex"], ["anticholinergic"]),
  D("trospium", "Trospium", ["sanctura"], ["anticholinergic"]),
  D("droperidol", "Droperidol", ["inapsine"], ["antipsychotic", "qt", "qt_high_risk"]),
  D("perphenazine", "Perphenazine", ["trilafon"], ["antipsychotic"]),
  D("fluphenazine", "Fluphenazine", ["prolixin"], ["antipsychotic"]),
  D("pramipexole", "Pramipexole", ["mirapex"], ["dopamine_agonist"]),
  D("ropinirole", "Ropinirole", ["requip"], ["dopamine_agonist"]),
  D("rasagiline", "Rasagiline", ["azilect"], ["mao_b"]),
  D("selegiline", "Selegiline", ["eldepryl"], ["mao_b"]),
  D("entacapone", "Entacapone", ["comtan"], ["comt_inhibitor"]),
  D("amantadine", "Amantadine", ["symmetrel"], ["parkinson_adjunct"]),
  D("nicotine", "Nicotine", ["nicotine patch", "nicotine gum", "nicotine lozenge", "nicoderm", "nicorette"], ["nrt"]),
  D("varenicline", "Varenicline", ["chantix"], ["smoking_cessation"]),
  D("promethazine", "Promethazine", ["phenergan"], ["antiemetic", "beers", "antihistamine"]),
  D("megestrol", "Megestrol", ["megace"], ["beers"]),
  D("glycopyrrolate", "Glycopyrrolate", ["robinul"], ["anticholinergic"]),
  D("oxybutynin", "Oxybutynin", ["ditropan"], ["anticholinergic", "beers"]),
  D("tolterodine", "Tolterodine", ["detrol"], ["anticholinergic", "beers"]),
  D("nebivolol", "Nebivolol", ["bystolic"], ["beta_blocker"], { switch: "beta_blocker" }),
  D("finerenone", "Finerenone", ["kerendia"], ["mra"]),
  D("isosorbide-dinitrate", "Isosorbide dinitrate", ["isordil"], ["nitrate"]),
  D("sildenafil", "Sildenafil", ["viagra", "revatio"], ["pde5"]),
  D("tadalafil", "Tadalafil", ["cialis", "adcirca"], ["pde5"]),
  D("vardenafil", "Vardenafil", ["levitra", "staxyn"], ["pde5"]),
  D("riociguat", "Riociguat", ["adempas"], ["sogc"]),
  D("ivabradine", "Ivabradine", ["corlanor"], ["hf-adjunct", "qt", "qt_high_risk"]),
  D("vericiguat", "Vericiguat", ["verquvo"], ["sgc", "hf-adjunct"]),
  D("midodrine", "Midodrine", ["proamatine"], ["vasopressor"]),
  D("fludrocortisone", "Fludrocortisone", ["florinef"], ["steroid"]),
  D("ipratropium", "Ipratropium", ["atrovent"], ["respiratory"]),
  D("albuterol-ipratropium", "Albuterol/ipratropium", ["combivent", "duoneb", "albuterol ipratropium"], ["respiratory"]),
  D("fluticasone-salmeterol", "Fluticasone/salmeterol", ["advair", "wixela", "airduo"], ["respiratory", "steroid_inhaled", "laba"]),
  D("umeclidinium", "Umeclidinium", ["incruse"], ["respiratory"]),
  D("umeclidinium-vilanterol", "Umeclidinium/vilanterol", ["anoro"], ["respiratory", "laba"]),
  D("fluticasone-umeclidinium-vilanterol", "Fluticasone/umeclidinium/vilanterol", ["trelegy"], ["respiratory", "steroid_inhaled", "laba"]),
  D("fluticasone-vilanterol", "Fluticasone/vilanterol", ["breo"], ["respiratory", "steroid_inhaled", "laba"]),
  D("tiotropium-olodaterol", "Tiotropium/olodaterol", ["stiolto"], ["respiratory", "laba"]),
  D("budesonide-glycopyrrolate-formoterol", "Budesonide/glycopyrrolate/formoterol", ["breztri"], ["respiratory", "steroid_inhaled", "laba"]),
  D("mometasone-formoterol", "Mometasone/formoterol", ["dulera"], ["respiratory", "steroid_inhaled", "laba"]),
  D("formoterol", "Formoterol", ["perforomist"], ["respiratory", "laba"]),
  D("arformoterol", "Arformoterol", ["brovana"], ["respiratory", "laba"]),
  D("salmeterol", "Salmeterol", ["serevent"], ["respiratory", "laba"]),
  D("indacaterol", "Indacaterol", ["arcapta"], ["respiratory", "laba"]),
  D("revefenacin", "Revefenacin", ["yupelri"], ["respiratory"]),
  D("budesonide", "Budesonide", ["pulmicort", "pulmicort flexhaler", "pulmicort respules"], ["respiratory", "steroid_inhaled"]),
  D("theophylline", "Theophylline", ["theodur", "theo dur", "uniphyl"], ["respiratory"]),
  D("nystatin", "Nystatin", ["mycostatin"], ["antifungal"]),
  D("clotrimazole", "Clotrimazole", ["lotrimin"], ["antifungal"]),
  D("mupirocin", "Mupirocin", ["bactroban"], ["antibiotic"]),
  D("hydrocortisone", "Hydrocortisone", ["cortisone cream"], ["steroid"]),
  D("triamcinolone", "Triamcinolone", ["kenalog"], ["steroid"]),
  D("sucralfate", "Sucralfate", ["carafate"], ["gi_protect"]),
  D("naloxone", "Naloxone", ["narcan", "kloxxado", "zimhi", "rextovy"], ["opioid-reversal"]),
  D("nalmefene", "Nalmefene", ["opvee", "zurnai"], ["opioid-reversal"]),
  D("naloxegol", "Naloxegol", ["movantik"], ["bowel"]),
  D("methylnaltrexone", "Methylnaltrexone", ["relistor"], ["bowel"]),
  D("cilostazol", "Cilostazol", ["pletal"], ["pad_symptom", "qt", "qt_high_risk"]),
  D("iron-sucrose", "Iron sucrose", ["venofer", "iron sucrose"], ["iron_iv"]),
  D("ferric-carboxymaltose", "Ferric carboxymaltose", ["injectafer"], ["iron_iv"]),
  D("ferumoxytol", "Ferumoxytol", ["feraheme"], ["iron_iv"]),
  D("iron-dextran", "Iron dextran", ["infed", "iron dextran"], ["iron_iv"]),
  D("ferric-derisomaltose", "Ferric derisomaltose", ["monoferric"], ["iron_iv"]),
  D("sodium-ferric-gluconate", "Sodium ferric gluconate", ["ferrlecit", "ferric gluconate"], ["iron_iv"]),
  D("lidocaine", "Lidocaine", ["lidoderm", "xylocaine"], ["analgesic", "topical_anesthetic"]),
  D("icosapent", "Icosapent ethyl", ["vascepa"], ["lipid"]),
  D("calcium-carbonate", "Calcium carbonate", ["tums"], ["antacid"]),
  D("cetirizine", "Cetirizine", ["zyrtec"], ["antihistamine"]),
  D("loratadine", "Loratadine", ["claritin"], ["antihistamine"]),
  D("fexofenadine", "Fexofenadine", ["allegra"], ["antihistamine"]),
  D("clonidine", "Clonidine", ["catapres"], ["antihypertensive"]),
  D("doxazosin", "Doxazosin", ["cardura"], ["antihypertensive"]),
  D("mirabegron", "Mirabegron", ["myrbetriq"], ["bladder"]),
  D("memantine", "Memantine", ["namenda"], ["cognitive"]),
  D("rivastigmine", "Rivastigmine", ["exelon", "rivastigmine patch"], ["cognitive"]),
  D("galantamine", "Galantamine", ["razadyne", "reminyl"], ["cognitive"]),
  D("pimavanserin", "Pimavanserin", ["nuplazid"], ["antipsychotic"]),
  D("miconazole", "Miconazole", ["monistat"], ["antifungal", "azole"]),
  D("topiramate", "Topiramate", ["topamax"], ["anticonvulsant"], { cms: "cns" }),
  D("alendronate", "Alendronate", ["fosamax"], ["bone"]),
  D("risedronate", "Risedronate", ["actonel"], ["bone"]),
  D("ibandronate", "Ibandronate", ["boniva"], ["bone"]),
  D("zoledronic-acid", "Zoledronic acid", ["reclast", "zometa"], ["bone"]),
  D("denosumab", "Denosumab", ["prolia"], ["bone"]),
  D("medroxyprogesterone", "Medroxyprogesterone", ["depo-provera", "provera"], ["hormone"]),
  D("raloxifene", "Raloxifene", ["evista"], ["bone"]),
  D("teriparatide", "Teriparatide", ["forteo"], ["bone"]),
  D("abaloparatide", "Abaloparatide", ["tymlos"], ["bone"]),
  D("romosozumab", "Romosozumab", ["evenity"], ["bone"]),
  D("latanoprost", "Latanoprost", ["xalatan"], ["ophthalmic"]),
  D("timolol", "Timolol", ["timoptic"], ["beta_blocker", "nonselective_bb", "ophthalmic"], { switch: "beta_blocker" }),
  D("pindolol", "Pindolol", ["visken"], ["beta_blocker", "nonselective_bb"], { switch: "beta_blocker" }),
  D("pioglitazone", "Pioglitazone", ["actos"], ["diabetes_noninsulin", "tzd"]),
  D("rosiglitazone", "Rosiglitazone", ["avandia"], ["diabetes_noninsulin", "tzd"]),
  D("metoclopramide", "Metoclopramide", ["reglan"], ["antiemetic", "dopamine_blocker", "beers"]),
  D("prochlorperazine", "Prochlorperazine", ["compazine"], ["antiemetic", "antipsychotic", "typical_antipsychotic"]),
  D("carbidopa-levodopa", "Carbidopa/levodopa", ["sinemet", "carbidopa levodopa"], ["antiparkinson"]),
  D("rifaximin", "Rifaximin", ["xifaxan"], ["antibiotic"]),
  D("rifampin", "Rifampin", ["rifadin"], ["antibiotic", "rifamycin"]),
  D("isotretinoin", "Isotretinoin", ["accutane"], ["retinoid"]),
  D("meropenem", "Meropenem", ["merrem"], ["antibiotic", "carbapenem"]),
  D("ertapenem", "Ertapenem", ["invanz"], ["antibiotic", "carbapenem"]),
  D("imipenem", "Imipenem", ["primaxin", "imipenem cilastatin"], ["antibiotic", "carbapenem"]),
  D("pseudoephedrine", "Pseudoephedrine", ["sudafed"], ["decongestant"]),
  D("phenylephrine", "Phenylephrine", ["sudafed pe"], ["decongestant"]),
  D("minocycline", "Minocycline", ["minocin"], ["antibiotic", "tetracycline"]),
  D("azathioprine", "Azathioprine", ["imuran"], ["immunosuppressant"]),
  D("fenofibrate", "Fenofibrate", ["tricor", "lipofen"], ["lipid"]),
  D("sumatriptan", "Sumatriptan", ["imitrex"], ["migraine"]),
  D("rizatriptan", "Rizatriptan", ["maxalt"], ["migraine"]),
  // v73 (Signal only). qt_high_risk = CredibleMeds "Known Risk of TdP" exactly: the Dec 12, 2023 list
  // ("Drugs to be avoided by congenital long QT patients"), plus the Apr 2024 (ivabradine, quizartinib) and
  // Aug 2024 (osimertinib) KR changes. qt alone = conditional or possible risk. Re-check against the live
  // CredibleMeds list when a registered account is available.
  D("quinidine", "Quinidine", ["quinidine sulfate", "quinidine gluconate", "quinidine polygalacturonate", "quinidex", "quinaglute"], ["antiarrhythmic", "qt", "qt_high_risk"]),
  D("procainamide", "Procainamide", ["pronestyl", "procanbid"], ["antiarrhythmic", "qt", "qt_high_risk"]),
  D("mexiletine", "Mexiletine", ["mexitil"], ["antiarrhythmic"]),
  D("ibutilide", "Ibutilide", ["corvert"], ["antiarrhythmic", "qt", "qt_high_risk"]),
  D("adenosine", "Adenosine", ["adenocard", "adenoscan"], ["antiarrhythmic"]),
  D("esmolol", "Esmolol", ["brevibloc"], ["beta_blocker", "antiarrhythmic"]),
  D("thioridazine", "Thioridazine", ["mellaril"], ["antipsychotic", "beers", "qt", "qt_high_risk"], { cms: "antipsychotic" }),
  D("chloroquine", "Chloroquine", ["aralen"], ["antimalarial", "qt", "qt_high_risk"]),
  D("anagrelide", "Anagrelide", ["agrylin"], ["platelet_reducing", "qt", "qt_high_risk"]),
  D("vandetanib", "Vandetanib", ["caprelsa"], ["antineoplastic", "qt", "qt_high_risk"]),
  D("osimertinib", "Osimertinib", ["tagrisso"], ["antineoplastic", "qt", "qt_high_risk"]),
  D("quizartinib", "Quizartinib", ["vanflyta"], ["antineoplastic", "qt", "qt_high_risk"]),
  D("mobocertinib", "Mobocertinib", ["exkivity"], ["antineoplastic", "qt", "qt_high_risk"]),
  D("oxaliplatin", "Oxaliplatin", ["eloxatin"], ["antineoplastic", "qt", "qt_high_risk"]),
  D("arsenic-trioxide", "Arsenic trioxide", ["trisenox"], ["antineoplastic", "qt", "qt_high_risk"]),
  D("propofol", "Propofol", ["diprivan"], ["anesthetic", "qt", "qt_high_risk"]),
  // v73 (Signal only): CKD-SPEC section 6 additions.
  D("fosfomycin", "Fosfomycin", ["monurol", "fosfomycin tromethamine"], ["antibiotic"]),
  D("sodium-phosphate-enema", "Sodium phosphate enema", ["fleet enema", "fleet sodium phosphate enema", "fleet sodium phosphates enema", "fleet saline enema", "sodium phosphates enema", "sodium phosphate enema"], ["bowel", "phosphate"]),
  D("aluminum-hydroxide", "Aluminum hydroxide", ["amphojel", "alternagel"], ["antacid", "aluminum"]),
  D("aluminum-magnesium-hydroxide", "Aluminum hydroxide/magnesium hydroxide", ["aluminum hydroxide magnesium hydroxide", "aluminum hydroxide/magnesium hydroxide", "aluminum magnesium hydroxide", "maalox", "mylanta"], ["antacid", "aluminum", "magnesium"]),
  D("aluminum-magnesium-carbonate", "Aluminum hydroxide/magnesium carbonate", ["gaviscon", "aluminum hydroxide magnesium carbonate"], ["antacid", "aluminum", "magnesium"]),
  D("exenatide", "Exenatide", ["byetta", "bydureon", "bydureon bcise"], ["diabetes_noninsulin", "glp1"]),
  D("probenecid", "Probenecid", ["probalan"], ["uricosuric"]),
  // v88: drugs that were not recognized in a 280-drug discharge-list test, plus allergy cross-reactivity partners.
  D("anastrozole", "Anastrozole", ["arimidex"], ["antineoplastic", "aromatase_inhibitor"]),
  D("letrozole", "Letrozole", ["femara"], ["antineoplastic", "aromatase_inhibitor"]),
  D("benzonatate", "Benzonatate", ["tessalon", "tessalon perles"], ["antitussive"]),
  D("guaifenesin", "Guaifenesin", ["mucinex", "robitussin"], ["expectorant"]),
  D("loperamide", "Loperamide", ["imodium"], ["antidiarrheal"]),
  D("methimazole", "Methimazole", ["tapazole"], ["antithyroid"]),
  D("terazosin", "Terazosin", ["hytrin"], ["antihypertensive", "bph", "beers"]),
  D("pentoxifylline", "Pentoxifylline", ["trental"], ["hemorheologic"]),
  D("febuxostat", "Febuxostat", ["uloric"], ["gout"]),
  D("isoniazid", "Isoniazid", ["inh", "nydrazid"], ["antibiotic", "antituberculosis"]),
  D("daptomycin", "Daptomycin", ["cubicin"], ["antibiotic"]),
  D("clobetasol", "Clobetasol", ["temovate", "clobex"], ["steroid_topical", "topical"]),
  D("mometasone", "Mometasone cream", ["mometasone", "elocon", "mometasone cream", "mometasone ointment"], ["steroid_topical", "topical"]),
  D("terbinafine", "Terbinafine", ["lamisil"], ["antifungal"]),
  D("permethrin", "Permethrin", ["elimite", "nix"], ["topical", "antiparasitic"]),
  D("bacitracin", "Bacitracin", ["bacitracin ointment"], ["topical", "antibiotic_topical"]),
  D("cinacalcet", "Cinacalcet", ["sensipar"], ["calcimimetic"]),
  D("sodium-chloride-tab", "Sodium chloride tablets", ["sodium chloride tab", "sodium chloride tablet", "sodium chloride tablets", "salt tablet", "salt tablets", "salt tabs", "nacl tab", "nacl tablet", "nacl tablets", "sodium chloride 1 g", "sodium chloride 1 gram", "sodium chloride 1 gm"], ["supplement", "electrolyte"]),
  D("desmopressin", "Desmopressin", ["ddavp", "noctiva", "nocdurna"], ["antidiuretic"]),
  D("tolvaptan", "Tolvaptan", ["samsca", "jynarque"], ["vaptan"]),
  D("bethanechol", "Bethanechol", ["urecholine"], ["cholinergic"]),
  D("phenazopyridine", "Phenazopyridine", ["pyridium", "azo", "azo urinary pain relief"], ["urinary_analgesic"]),
  D("scopolamine", "Scopolamine", ["transderm scop", "scopolamine patch"], ["anticholinergic", "antiemetic", "beers"]),
  D("apremilast", "Apremilast", ["otezla"], ["immunomodulator"]),
  D("adalimumab", "Adalimumab", ["humira", "amjevita", "hadlima", "hyrimoz", "cyltezo", "yusimry", "idacio", "hulio", "yuflyma", "simlandi"], ["immunosuppressant", "tnf_inhibitor"]),
  D("molnupiravir", "Molnupiravir", ["lagevrio"], ["antiviral"]),
  D("chlorhexidine", "Chlorhexidine", ["peridex", "chlorhexidine gluconate", "hibiclens"], ["topical", "antiseptic"]),
  D("artificial-tears", "Artificial tears", ["artificial tear", "refresh tears", "systane", "carboxymethylcellulose eye drops", "lubricant eye drops"], ["ophthalmic"]),
  D("brimonidine", "Brimonidine", ["alphagan", "alphagan p"], ["ophthalmic"]),
  D("dorzolamide", "Dorzolamide", ["trusopt", "cosopt", "dorzolamide timolol"], ["ophthalmic"]),
  D("pyridoxine", "Pyridoxine (vitamin B6)", ["vitamin b6", "b6"], ["supplement"]),
  D("ceftazidime", "Ceftazidime", ["fortaz", "tazicef"], ["antibiotic", "cephalosporin"]),
  // v120: combination products are dosed differently from their parent drug.
  D("ceftazidime-avibactam", "Ceftazidime/avibactam", ["avycaz", "ceftazidime avibactam", "ceftazidime and avibactam"], ["antibiotic", "cephalosporin"]),
  D("ceftolozane-tazobactam", "Ceftolozane/tazobactam", ["zerbaxa", "ceftolozane tazobactam", "ceftolozane"], ["antibiotic", "cephalosporin"]),
  D("meropenem-vaborbactam", "Meropenem/vaborbactam", ["vabomere", "meropenem vaborbactam"], ["antibiotic", "carbapenem"]),
  D("imipenem-relebactam", "Imipenem/relebactam", ["recarbrio", "imipenem cilastatin relebactam", "imipenem relebactam"], ["antibiotic", "carbapenem"]),
  D("nirmatrelvir-ritonavir", "Nirmatrelvir/ritonavir (Paxlovid)", ["paxlovid", "nirmatrelvir", "nirmatrelvir ritonavir", "nirmatrelvir and ritonavir"], ["antiviral"]),
  D("ceftaroline", "Ceftaroline", ["teflaro"], ["antibiotic", "cephalosporin"]),
  D("cefoxitin", "Cefoxitin", ["mefoxin"], ["antibiotic", "cephalosporin"]),
  D("cefotaxime", "Cefotaxime", ["claforan"], ["antibiotic", "cephalosporin"]),
  D("cefprozil", "Cefprozil", ["cefzil"], ["antibiotic", "cephalosporin"]),
  D("cefixime", "Cefixime", ["suprax"], ["antibiotic", "cephalosporin"]),
  D("cefaclor", "Cefaclor", ["ceclor"], ["antibiotic", "cephalosporin"]),
  D("ganciclovir", "Ganciclovir", ["cytovene"], ["antiviral"]),
  D("pyrazinamide", "Pyrazinamide", ["pza"], ["antibiotic"]),
  D("dalbavancin", "Dalbavancin", ["dalvance"], ["antibiotic"]),
  D("telavancin", "Telavancin", ["vibativ"], ["antibiotic"]),
  D("flucytosine", "Flucytosine", ["ancobon", "5-fc", "5fc"], ["antifungal"]),
  D("foscarnet", "Foscarnet", ["foscavir"], ["antiviral"]),
  D("cidofovir", "Cidofovir", ["vistide"], ["antiviral"]),
  D("colistimethate", "Colistimethate (colistin)", ["colistin", "coly-mycin m", "colymycin"], ["antibiotic"]),
  D("ofloxacin", "Ofloxacin", ["floxin"], ["antibiotic", "quinolone", "qt"]),
  D("methenamine", "Methenamine", ["hiprex", "urex", "methenamine hippurate", "methenamine mandelate"], ["antibiotic"]),
  D("aztreonam", "Aztreonam", ["azactam"], ["antibiotic"]),
  D("primidone", "Primidone", ["mysoline"], ["anticonvulsant"], { cms: "cns" }),
  D("oxymorphone", "Oxymorphone", ["opana"], ["opioid", "analgesic"]),
  // v96: controlled substances and a side-chain partner named by the audit.
  D("methylphenidate", "Methylphenidate", ["ritalin", "concerta", "methylin", "metadate", "focalin", "dexmethylphenidate"], ["stimulant"]),
  D("amphetamine", "Amphetamine", ["adderall", "dextroamphetamine", "dexedrine", "vyvanse", "lisdexamfetamine", "mydayis"], ["stimulant"]),
  D("modafinil", "Modafinil", ["provigil", "armodafinil", "nuvigil"], ["stimulant"]),
  D("dronabinol", "Dronabinol", ["marinol", "syndros"], ["antiemetic", "appetite"]),
  D("testosterone", "Testosterone", ["androgel", "testim", "depo testosterone", "testosterone cypionate", "testosterone enanthate", "xyosted"], ["hormone"]),
  D("diphenoxylate-atropine", "Diphenoxylate/atropine", ["lomotil", "diphenoxylate"], ["antidiarrheal", "anticholinergic"]),
  D("cefiderocol", "Cefiderocol", ["fetroja"], ["antibiotic", "cephalosporin"]),
  // v98: hospice comfort-kit items seen on a real AVS.
  D("atropine", "Atropine drops", ["isopto atropine", "atropine drops", "atropine 1%", "atropine ophthalmic"], ["anticholinergic"]),
  D("lubricant-jelly", "Lubricant jelly", ["surgilube", "surgical lubricant", "lubricant surgical jelly", "lubricating jelly", "k-y jelly"], ["topical"]),
];

const ALIASES = [];
for (const drug of DRUGS) {
  for (const name of drug.names) {
    ALIASES.push({ text: name, drug });
  }
}
ALIASES.sort((a, b) => b.text.length - a.text.length || a.text.localeCompare(b.text));

function escapeReg(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Longest alias at the earliest position in a free-text line.
 * Multi-word names beat a shorter name that starts at the same spot
 * ("metoprolol succinate" before "metoprolol").
 */
function lookupInText(line) {
  const hay = loose(line);
  if (!hay) return null;
  const matches = [];
  for (const alias of ALIASES) {
    const re = new RegExp(`(?:^| )${escapeReg(alias.text)}(?: |$)`);
    const m = re.exec(hay);
    if (!m) continue;
    const index = m.index + (hay[m.index] === " " ? 1 : 0);
    matches.push({ drug: alias.drug, index, length: alias.text.length });
  }
  if (!matches.length) return null;
  matches.sort((a, b) => a.index - b.index || b.length - a.length);
  return matches[0].drug;
}

/** True when a table name or brand is the first word of the line. */
function startsWithDrug(line) {
  const hay = loose(line);
  if (!hay) return false;
  for (const alias of ALIASES) {
    if (hay === alias.text || hay.startsWith(`${alias.text} `)) return true;
  }
  return false;
}

function hasClass(med, name) {
  return !!(med && med.classes && med.classes.includes(name));
}

function cmsBucket(med) {
  if (!med) return null;
  if (med.cms) return med.cms;
  if (hasClass(med, "antipsychotic")) return "antipsychotic";
  if (hasClass(med, "antidepressant")) return "antidepressant";
  if (hasClass(med, "anxiolytic")) return "anti-anxiety";
  if (hasClass(med, "hypnotic") || hasClass(med, "zdrug")) return "hypnotic";
  if (hasClass(med, "anticonvulsant") || hasClass(med, "mood_stabilizer") || hasClass(med, "muscle_relaxant")) {
    return "cns";
  }
  return null;
}

/** CMS long-term-care psychotropic buckets used by the SNF reference. */
function cmsLabel(bucket) {
  switch (bucket) {
    case "antipsychotic": return "anti-psychotic";
    case "antidepressant": return "anti-depressant";
    case "anti-anxiety": return "anti-anxiety";
    case "hypnotic": return "hypnotic";
    case "cns": return "CNS-active (mood stabilizer, anticonvulsant, muscle relaxant, antihistamine, or herbal)";
    default: return bucket || "";
  }
}

/**
 * Sleep / hypnotic use. Standing antidepressants are not treated as sleep
 * meds unless the sig says sleep or insomnia, or the dose is a low bedtime dose.
 */
function isSleepUse(med) {
  if (!med || med.unparsed) return false;
  if (hasClass(med, "hypnotic") || hasClass(med, "zdrug") || hasClass(med, "sleep")) return true;
  const text = `${med.indication || ""} ${med.raw || ""}`.toLowerCase();
  const saysSleep = /sleep|insomnia|bedtime/.test(text);
  if (saysSleep && (hasClass(med, "sleep_capable") || hasClass(med, "antipsychotic") || hasClass(med, "antidepressant") || hasClass(med, "antihistamine"))) {
    return true;
  }
  if (!hasClass(med, "sleep_capable")) return false;
  if (med.prn && (med.frequencyCode === "nightly" || saysSleep)) return true;
  if (med.frequencyCode === "nightly" && (med.strengthValue == null || med.strengthValue <= 100)) return true;
  return false;
}

function switchKey(med) {
  if (!med || med.unparsed) return null;
  if (med.switch) return med.switch;
  if (isSleepUse(med)) return "sleep";
  return null;
}

function allergyIdsFromText(text) {
  const lines = String(text || "").split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const kept = lines
    .map((line) => line.replace(/^(?:nkda|nka|no known drug allergies?|no known allergies?)\b[:\s,.-]*/i, "").trim())
    .filter((line) => line && !/^(?:nkda|nka|no known drug allergies?|no known allergies?)\.?$/i.test(line));
  const t = kept.join("\n").toLowerCase();
  const ids = new Set();
  if (!t) return ids;
  for (const line of kept) {
    const bare = line.toLowerCase().replace(/[.\s]+$/g, "");
    if (/^(?:ace inhibitors?|ace-?i)$/.test(bare)) ids.add("acei");
    if (/^statin(?:s|\(s\))?$/.test(bare)) ids.add("statin");
    if (/^(?:iodinated\s+)?contrast$/.test(bare)) ids.add("contrast");
  }
  if (/sulfonamide\s+antibiotic|sulfa\s+antibiotic|allergic to (bactrim|septra)|bactrim|septra/.test(t)) {
    ids.add("sulfonamide_abx");
  } else if (/\bsulfa\b|sulfonamide/.test(t)) {
    ids.add("sulfa_vague");
  }
  if (/penicillin|\bpcn\b|amoxicillin|ampicillin/.test(t)) ids.add("penicillin");
  if (/cephalosporin|keflex|ceftriaxone|cephalexin/.test(t)) ids.add("cephalosporin");
  if (/\bnsaids?\b|non-?steroidal|ibuprofen|naproxen|meloxicam|diclofenac|motrin|advil|aleve/.test(t)) ids.add("nsaid");
  if (/\baspirin\b|\basa\b/.test(t)) ids.add("aspirin");
  if (/opioid|codeine|morphine|hydrocodone|oxycodone|tramadol/.test(t)) ids.add("opioid");
  if (/\bace-i\b/.test(t) || (/ace inhibitor|\bacei\b|lisinopril|enalapril|ramipril/.test(t) && /allerg|angioedema|reaction|rash|swelling|hives|intoleran|cough/.test(t))) {
    ids.add("acei");
  }
  if (/quinolone|fluoroquinolone|levofloxacin|ciprofloxacin|levaquin|cipro/.test(t)) ids.add("quinolone");
  if (/macrolide|azithromycin|clarithromycin|erythromycin/.test(t)) ids.add("macrolide");
  if (/tetracycline|doxycycline|minocycline/.test(t)) ids.add("tetracycline");
  if (/vancomycin/.test(t)) ids.add("vancomycin");
  if (/clindamycin/.test(t)) ids.add("clindamycin");
  if (/codeine/.test(t)) ids.add("codeine");
  if (/\bmorphine\b/.test(t)) ids.add("morphine");
  if (/iodinated contrast|\bcontrast dye\b|\biohexol\b|\bcontrast\b/.test(t)) ids.add("contrast");
  if (/\blatex\b/.test(t)) ids.add("latex");
  if (/anticonvulsant|carbamazepine|oxcarbazepine|phenytoin|lamotrigine|phenobarbital|tegretol|dilantin|lamictal/.test(t)) ids.add("anticonvulsant");
  if (/\bstatins?\b|\bstatin\(s\)\b|atorvastatin|rosuvastatin|simvastatin|pravastatin/.test(t)) ids.add("statin");
  if (/heparin|enoxaparin/.test(t)) ids.add("heparin");
  if (/local anesthetic|lidocaine|bupivacaine/.test(t)) ids.add("anesthetic");
  if (/trimethoprim|bactrim|septra/.test(t)) ids.add("trimethoprim");
  if (/\bdose\s*packs?\b|\bmedrol\s*dosepak\b|\bdosepak\b/.test(t)) ids.add("steroid");
  return ids;
}

/** A free-text line that documents an allergy, not a phone number or a family note. */
function documentedAllergyLine(line) {
  const stripped = String(line || "").replace(/^(?:nkda|nka|no known drug allergies?|no known allergies?)\b[:\s,.-]*/i, "").trim();
  if (!stripped || /^(?:nkda|nka|no known drug allergies?|no known allergies?)\.?$/i.test(stripped)) return false;
  if (allergyIdsFromText(stripped).size > 0) return true;
  if (/\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/.test(stripped)) return false;
  if (/\b(?:sister|brother|mother|father|wife|husband|daughter|son)\b/i.test(stripped) && !/\b(?:allerg|intoleran|hives|rash|anaphylax|angioedema)\b/i.test(stripped)) return false;
  return /\b(?:intoleran\w*|allerg(?:y|ic|ies)?|hives|rash|reaction|anaphylax\w*|angioedema|swelling)\b/i.test(stripped);
}

function reactionIsSevere(text) {
  return /anaphylaxis|anaphylactic|shortness of breath|\bsob\b|throat|angioedema|swelling|hives|bronchospasm|wheez|hypotension|stridor/.test(String(text || "").toLowerCase());
}

/** Attached to each renally cleared drug as drug.renal. rule: true means a full dose check exists. */
const RENAL_NOTES = {
  cephalexin: { rule: true, note: "CrCl 15–29 mL/min: usually 250 mg every 8–12 hours. CrCl under 15: 250 mg every 12–24 hours. Per labeling." },
  metformin: { rule: true, note: "Contraindicated at eGFR under 30. Do not start at eGFR 30–45. This aid’s CrCl is not an eGFR. Per labeling." },
  enoxaparin: { rule: true, note: "CrCl under 30: treatment 1 mg/kg once daily; prophylaxis 30 mg once daily. Per labeling." },
  apixaban: { rule: true, note: "For nonvalvular AFib, 2.5 mg BID only when at least two of age ≥ 80, weight ≤ 60 kg, SCr ≥ 1.5 are true. Per labeling." },
  rivaroxaban: { rule: true, daily: 30, note: "30 mg/day only for the first 21 days of VTE treatment, then 20 mg. AF: 15 mg at CrCl 50 or under. VTE: avoid at CrCl under 15." },
  dabigatran: { rule: true, note: "AFib: 75 mg BID when CrCl is 15–30; avoid under 15. VTE treatment: avoid at CrCl ≤ 30. Per labeling." },
  edoxaban: { rule: true, note: "AFib dose depends on CrCl (usual 60 mg, 30 mg if CrCl 15–50). Confirm the labeled band." },
  gabapentin: { rule: true, note: "CrCl 30–59: 200–700 mg BID. CrCl 15–29: 200–700 mg once daily. CrCl 15: 100–300 mg once daily. Per labeling." },
  pregabalin: { rule: true, note: "About half the daily dose at CrCl 30–60, about a quarter at CrCl 15–30, lower below that. Per labeling." },
  levofloxacin: { daily: 750, renal: [{ below: 50, daily: 375 }, { below: 20, daily: 250 }], note: "Figures shown are daily averages. CrCl 20–49: 750 mg every 48 hours (or 250 mg daily after a 500 mg load). Under 20: 500 mg every 48 hours after a 750 mg load." },
  ciprofloxacin: { rule: true, note: "CrCl 5–29: 250–500 mg every 18 hours. 750 mg every 12 hours is reduced when CrCl is ≤ 50. Per labeling." },
  nitrofurantoin: { daily: 400, renal: [{ below: 30, daily: 0 }], note: "Macrobid 100 mg twice daily; 400 mg/day applies to macrocrystals only. Avoid at CrCl under 30 (Beers 2023; the label contraindicates under 60). Avoid long-term use." },
  "smx-tmp": { rule: true, note: "CrCl 15–30: about half the usual dose. CrCl under 15: not recommended. Per labeling." },
  famotidine: { daily: 80, renal: [{ below: 60, daily: 20 }, { below: 30, daily: 10 }] },
  oseltamivir: { rule: true, note: "Treatment: 30 mg BID if CrCl 31–60; 30 mg daily if CrCl 11–30. Per labeling." },
  sitagliptin: { rule: true, note: "100 mg if eGFR ≥ 45, 50 mg if 30–44, 25 mg if under 30. Per labeling." },
  atenolol: { rule: true, note: "Max 50 mg daily at CrCl 15–35, and 25 mg daily under 15. Per labeling." },
  morphine: { rule: true, note: "Avoid or lengthen the interval when CrCl is under 30. Per labeling and Beers." },
  tramadol: { rule: true, note: "CrCl under 30: every 12 hours, maximum 200 mg/day. Per labeling." },
  digoxin: { rule: true, note: "Avoid doses above 0.125 mg/day when CrCl is under 50 or age is 65 or older. Beers." },
  spironolactone: { rule: true, note: "Avoid when K is above 5.0 or kidney function is very low (often CrCl ≤ 30). Per labeling." },
  eplerenone: { rule: true, note: "Contraindicated at CrCl 30 or under for every patient, when potassium is above 5.5 at initiation, and with a strong CYP3A inhibitor. Per labeling." },
  finerenone: { rule: true, note: "Do not start when K is above 5.0. Labeled eGFR floor is about 25. Per labeling." },
  dalteparin: { rule: false, note: "Anti-Xa exposure rises when CrCl is low." },
  fondaparinux: { rule: true, note: "Contraindicated at CrCl under 30 for every indication. Prophylaxis is contraindicated under 50 kg. Treatment: 5 mg under 50 kg, 7.5 mg at 50–100 kg, 10 mg above 100 kg. Per labeling." },
  allopurinol: { rule: true, daily: 800, note: "Start 100 mg daily or less; 50 mg daily at eGFR 30–60 and 50 mg every other day at eGFR 15–30, then titrate to urate (no fixed kidney maximum)." },
  colchicine: { daily: 1.8, note: "Flare: 1.2 mg, then 0.6 mg 1 hour later (1.8 mg max). Prophylaxis: max 1.2 mg/day; CrCl under 30: start 0.3 mg/day and do not repeat a flare course within 14 days; dialysis: flare 0.6 mg once. Contraindicated with P-gp or strong CYP3A4 inhibitors in renal or hepatic impairment." },
  acyclovir: { rule: false, note: "Oral and IV doses are reduced when CrCl is low. Per labeling." },
  valacyclovir: { daily: 4000, renal: [{ below: 50, daily: 2000 }, { below: 30, daily: 1000 }, { below: 10, daily: 500 }], note: "Cold sores: 2 g twice in 1 day (4 g) is labeled. Kidney tiers shown are for zoster (1 g three times daily)." },
  vancomycin: { rule: false, note: "Cleared by the kidney. Dose by level (trough or AUC), not a fixed oral-style table." },
  gentamicin: { rule: false, note: "Cleared by the kidney. Dose by level and extended interval when CrCl is low." },
  tobramycin: { rule: false, note: "Cleared by the kidney. Dose by level and extended interval when CrCl is low." },
  amikacin: { rule: false, note: "Cleared by the kidney. Dose by level and extended interval when CrCl is low." },
  sotalol: { rule: true, note: "No CrCl under 40 contraindication on the current Betapace label. Contraindicated when baseline QTc is over 450 ms for atrial fibrillation, potassium is under 4 mEq/L, or the patient has asthma. Intervals: above 60 every 12 hours, 30–59 every 24 hours, 10–29 every 36–48 hours, under 10 individualize." },
  nadolol: { rule: true, note: "Interval lengthens as CrCl falls (often every 24–48 hours under 50). Per labeling." },
  bisoprolol: { rule: true, note: "Start low when CrCl is under 40. Per labeling." },
  memantine: { daily: 20, renal: [{ below: 30, daily: 10 }], note: "ER: max 28 mg once daily; 14 mg at CrCl under 30." },
  topiramate: { rule: true, note: "Half the usual dose when CrCl is under 70. Per labeling." },
  levetiracetam: { rule: false, note: "CrCl 50–80 about 500–1000 mg every 12 hours; lower bands are reduced further. Per labeling." },
  baclofen: { daily: 80, renal: [{ below: 60, daily: 0 }], note: "Beers 2023: avoid at eGFR under 60; if used, lowest dose and watch for confusion." },
  hydromorphone: { rule: false, note: "Start lower and watch sedation when CrCl is low." },
  codeine: { rule: true, note: "Avoid when CrCl is under 30. Active metabolites accumulate." },
  meperidine: { rule: true, note: "Avoid, especially when CrCl is low. Normeperidine accumulates." },
  cefdinir: { rule: false, note: "CrCl under 30: 300 mg once daily. Per labeling." },
  cefpodoxime: { rule: false, note: "CrCl under 30: give every 24 hours instead of every 12. Per labeling." },
  cefuroxime: { rule: false, note: "CrCl 10–30: usual dose every 24 hours. Per labeling." },
  cefepime: { rule: true, note: "Interval lengthens as CrCl falls. Per labeling." },
  amoxicillin: { daily: 3000, renal: [{ below: 30, daily: 1000 }, { below: 10, daily: 500 }], note: "No 875 mg tablets at CrCl under 30." },
  "amoxicillin-clavulanate": { rule: true, note: "Follow the amoxicillin renal interval. Do not use 875 mg tablets when CrCl is under 30. Per labeling." },
  fluconazole: { rule: false, note: "After the loading dose, give about half when CrCl is ≤ 50. Per labeling." },
  dofetilide: { rule: true, note: "Cockcroft-Gault uses actual body weight, not ideal or adjusted weight. Contraindicated under CrCl 20, and with verapamil, cimetidine, trimethoprim, ketoconazole, hydrochlorothiazide, megestrol, prochlorperazine, or dolutegravir. Per labeling." },
  lithium: { rule: false, note: "Cleared by the kidney. Hold and check a level if CrCl falls." },
  lisinopril: { rule: true, daily: 80, renal: [{ below: 31, daily: 40 }], note: "Heart failure max 40 mg/day. CrCl 30 or under: start 5 mg; under 10 or dialysis: start 2.5 mg." },
  enalapril: { rule: true, note: "Renally cleared. Start lower when CrCl is ≤ 30. Per labeling." },
  ramipril: { rule: true, note: "Renally cleared. Start 1.25 mg when CrCl is under 40. Per labeling." },
  benazepril: { rule: true, note: "Renally cleared. Lower the dose when CrCl is under 30. Per labeling." },
  captopril: { rule: true, note: "Renally cleared. Lengthen the interval when CrCl is low. Per labeling." },
  quinapril: { rule: true, note: "Renally cleared. Lower the dose when CrCl is under 30. Per labeling." },
  dapagliflozin: { rule: true, note: "Glycemic use is limited under eGFR 45. Heart-failure initiation is not recommended under eGFR 25. Per labeling." },
  empagliflozin: { rule: true, note: "Do not start for glucose control under eGFR 30. Heart-failure use has a lower labeled floor. Per labeling." },
  canagliflozin: { rule: true, note: "Do not start under eGFR 30. 100 mg is the limit when eGFR is 30–59. Per labeling." },
  saxagliptin: { rule: true, note: "2.5 mg daily when eGFR is under 45. Per labeling." },
};

for (const drug of DRUGS) {
  if (RENAL_NOTES[drug.id]) drug.renal = { cleared: true, ...RENAL_NOTES[drug.id] };
}

const HEPATIC_IDS = new Set([
  "metronidazole", "acetaminophen", "atorvastatin", "simvastatin", "rosuvastatin",
  "lovastatin", "pravastatin", "pitavastatin", "duloxetine",
]);
const WEIGHT_IDS = new Set(["enoxaparin", "dalteparin", "fondaparinux", "citalopram", "digoxin"]);
const LEVEL_IDS = new Set(["vancomycin", "gentamicin", "tobramycin", "amikacin"]);
const DURATION_CLASSES = new Set(["antibiotic", "antifungal", "antiviral", "steroid", "ppi", "parenteral_anticoagulant"]);

for (const drug of DRUGS) {
  const tags = new Set();
  if (drug.renal) tags.add("renal");
  if (HEPATIC_IDS.has(drug.id)) tags.add("hepatic");
  if (WEIGHT_IDS.has(drug.id) || drug.classes.includes("beers")) tags.add("weight");
  if (drug.id === "warfarin") tags.add("inr");
  if (LEVEL_IDS.has(drug.id)) tags.add("level");
  if (drug.cms || ["antipsychotic", "antidepressant", "anxiolytic", "hypnotic", "zdrug", "mood_stabilizer", "anticonvulsant", "muscle_relaxant", "sleep"].some((name) => drug.classes.includes(name)) || ["diphenhydramine", "doxylamine", "hydroxyzine", "melatonin"].includes(drug.id)) {
    tags.add("psych");
  }
  if (drug.classes.some((name) => DURATION_CLASSES.has(name)) && drug.id !== "warfarin") tags.add("duration");
  drug.tags = [...tags];
}

const CHECKLIST = [
  "Allergy",
  "Dose adjustment",
  "Duplication",
  "Duration",
  "DDI",
  "Omission",
  "Commission",
  "Unclear sig",
  "Adherence",
];

/**
 * Cockcroft-Gault and inclusive course dates.
 * Dates are YYYY-MM-DD interpreted as UTC so a timezone cannot shift the day.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function num(v) {
  if (v == null) return null;
  const s = String(v).trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Accept YYYY-MM-DD or M/D/YYYY (or M/D/YY) and return YYYY-MM-DD, or "". */
function toIsoDate(text) {
  const s = String(text || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return utcDate(s) ? s : "";
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return "";
  let year = Number(m[3]);
  if (year < 100) year += 2000;
  const iso = `${year}-${String(m[1]).padStart(2, "0")}-${String(m[2]).padStart(2, "0")}`;
  return utcDate(iso) ? iso : "";
}

function utcDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "").trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) {
    return null;
  }
  return d;
}

function isoFromUtc(d) {
  if (!d) return null;
  return d.toISOString().slice(0, 10);
}

function addDays(iso, n) {
  const d = utcDate(iso);
  if (!d || !Number.isFinite(n)) return null;
  d.setUTCDate(d.getUTCDate() + n);
  return isoFromUtc(d);
}

function diffDays(fromIso, toIso) {
  const a = utcDate(fromIso);
  const b = utcDate(toIso);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function formatLong(iso) {
  const d = utcDate(iso);
  if (!d) return "";
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/**
 * Cockcroft-Gault, mL/min.
 * CrCl = (140 − age) × weight(kg) × (0.85 if female) / (72 × SCr)
 * Uses the weight as entered (actual, unless the pharmacist types ideal or adjusted).
 * Returns null when age, sex, weight, or SCr is missing. This is not an eGFR.
 */
function bodyWeights(heightCm, actualKg, sex) {
  const height = Number(heightCm);
  const actual = Number(actualKg);
  if (!(height >= 120) || height > 230 || !(actual > 0)) return null;
  const inches = height / 2.54;
  const ibw = (sex === "f" ? 45.5 : 50) + 2.3 * Math.max(0, inches - 60);
  const adj = ibw + 0.4 * (actual - ibw);
  return {
    ibw: Math.round(ibw * 10) / 10,
    adj: Math.round(adj * 10) / 10,
    obese: actual > ibw * 1.2,
  };
}

function cockcroftGault(patient) {
  const age = num(patient && patient.age);
  const weightKg = num(patient && patient.weightKg);
  const scr = num(patient && patient.scr);
  const sex = patient && patient.sex;
  if (!(age > 0) || !(weightKg > 0) || !(scr > 0)) return null;
  if (sex !== "m" && sex !== "f") return null;
  const sexFactor = sex === "f" ? 0.85 : 1;
  const exact = ((140 - age) * weightKg * sexFactor) / (72 * scr);
  if (!Number.isFinite(exact) || exact <= 0) return null;
  const rounded = Math.round(exact);
  const formula = `[(140−${age})×${weightKg}×${sexFactor}]/(72×${scr})`;
  return { exact, rounded, formula, sexFactor };
}

/** Note under the CrCl box. A creatinine over 20 is not reported as a clearance. */
function crclNoteParts({ calc, sex, typed, manual, weightKg, heightCm, age, scr, weightLabel, underIbw } = {}) {
  const scrHigh = Number(scr) > 20;
  const bits = [];
  if (scrHigh) bits.push("SCr over 20 looks like µmol/L, not mg/dL. It was not used for the renal checks.");
  else if (calc) bits.push(`Cockcroft-Gault is ${calc.rounded} mL/min (${calc.formula} = ${calc.exact.toFixed(1)}).`);
  else if (!sex) bits.push("Choose female or male to calculate Cockcroft-Gault, or type a CrCl.");
  else bits.push("Need age, weight in kilograms, and SCr to calculate Cockcroft-Gault, or type a CrCl.");
  if (!scrHigh && manual && typed) bits.push(`Checks are using ${typed} mL/min because that box was edited.`);
  else if (!scrHigh && typed && calc) bits.push("Checks use that calculated value until you edit the box.");
  if (Number(weightKg) > 140) bits.push("If the weight is in pounds, convert it (pounds ÷ 2.2).");
  const weightUsed = weightLabel || "actual";
  if (underIbw) bits.push("This is not an eGFR. IBW was chosen, but actual weight is under IBW, so checks use actual weight.");
  else bits.push(`This is not an eGFR. Checks use ${weightUsed} weight.`);
  if (weightUsed === "actual" && !underIbw) bits.push("The weight is used as you typed it.");
  const cm = Number(heightCm);
  if (heightCm !== "" && heightCm != null && !Number.isNaN(cm) && cm > 0 && (cm < 120 || cm > 230)) bits.push("Height is outside about 120–230 cm. Check the entry before using ideal body weight.");
  const built = bodyWeights(heightCm, weightKg, sex);
  if (built) bits.push(`IBW ${built.ibw} kg. AdjBW ${built.adj} kg.`);
  if (built && built.obese) bits.push("Actual weight is over 120% of IBW. AdjBW is the usual choice for Cockcroft-Gault in obesity.");
  else if (!built && !(cm > 0) && Number(weightKg) > 100) bits.push("Add a height to check ideal and adjusted body weight. That check turns on when weight is over about 100 kg.");
  if (!scrHigh && calc && calc.rounded > 150) bits.push("CrCl over about 150 is unusually high. Confirm the inputs.");
  const years = Number(age);
  if (years > 0 && years < 18) bits.push("Cockcroft-Gault is not validated under age 18. Use a pediatric method.");
  return bits;
}

/**
 * Inclusive course. Day 1 is the start date.
 * A 5-day course that starts Dec 8 ends Dec 12.
 * Remaining days count the discharge date through the end date, inclusive.
 * Pass either durationDays, or doses + dosesPerDay (days = ceil(doses / doses per day)).
 */
function computeCourse({ start, durationDays, doses, dosesPerDay, discharge } = {}) {
  const startIso = String(start || "").trim();
  if (!utcDate(startIso)) {
    return { ok: false, error: "Enter a start date." };
  }
  let days = num(durationDays);
  let daySource = "days";
  const doseCount = num(doses);
  const perDay = num(dosesPerDay);
  if (doseCount != null) {
    if (!(perDay > 0)) {
      return { ok: false, error: "Choose how often the medicine is given so the dose count can be turned into days." };
    }
    days = Math.ceil(doseCount / perDay);
    daySource = "doses";
  }
  if (!(days > 0) || !Number.isFinite(days)) {
    return { ok: false, error: "Enter a duration in days or a number of doses." };
  }
  days = Math.round(days);
  const end = addDays(startIso, days - 1);
  let remaining = null;
  let note = `Day 1 is ${formatLong(startIso)}. The last day of a ${days}-day course is ${formatLong(end)}.`;
  const dischargeIso = String(discharge || "").trim();
  if (dischargeIso) {
    if (!utcDate(dischargeIso)) {
      return { ok: false, error: "The discharge date is not a valid date." };
    }
    if (diffDays(end, dischargeIso) > 0) {
      remaining = 0;
      note += " Discharge is after the last day, so no doses remain.";
    } else if (diffDays(dischargeIso, startIso) > 0) {
      remaining = days;
      note += " Discharge is on or before the start date, so the full course remains.";
    } else {
      remaining = diffDays(dischargeIso, end) + 1;
      note += ` From discharge (${formatLong(dischargeIso)}) through the last day, ${remaining} day${remaining === 1 ? "" : "s"} remain.`;
    }
  }
  return {
    ok: true,
    error: null,
    days,
    daySource,
    doseCount,
    dosesPerDay: perDay,
    start: startIso,
    end,
    endDisplay: formatLong(end),
    startDisplay: formatLong(startIso),
    remaining,
    note,
  };
}

/**
 * Tolerant one-medication-per-line parser.
 * Pulls drug, strength, route, frequency, PRN plus indication, and duration
 * out of lines like "Apixaban 5 mg PO BID" or "Prednisone taper: take as directed".
 */

const FREQ_RULES = [
  {
    re: /\bq\s*12\s*h(?:ou?rs?)?\s*x\s*3\b[\s\S]{0,48}\b(?:once\s+)?weekly\b|\b(?:once\s+)?weekly\b[\s\S]{0,48}\bq\s*12\s*h(?:ou?rs?)?\s*x\s*3\b/i,
    map: () => ({ code: "weekly", range: false, text: "q12h x 3 once weekly", perDay: 1 / 7 }),
  },
  {
    re: /\b(?:q\s*)?(?:(?:m|tu|th|w|f|sa|su)\s*\/\s*){1,6}(?:m|tu|th|w|f|sa|su)\b/i,
    map: (m) => {
      const days = m[0].replace(/^q\s*/i, "").split(/\s*\/\s*/);
      const n = days.length;
      return { code: n <= 1 ? "weekly" : "weekdays", range: false, text: days.join("/").toUpperCase(), perDay: n / 7 };
    },
  },
  {
    re: /\b(\d+)\s*x\s*\/\s*days?\b/i,
    map: (m) => ({ code: "times", range: false, text: `${m[1]}x/day`, perDay: Number(m[1]) }),
  },
  {
    re: /\bevery\s+fortnight\b|\bfortnightly\b/i,
    map: () => ({ code: "weeks", range: false, text: "every fortnight", perDay: 1 / 14 }),
  },
  {
    re: /\bq\s*mo\b/,
    map: () => ({ code: "monthly", range: false, text: "monthly", perDay: 1 / 30 }),
  },
  {
    re: /\bevery\s+24\s*hours?\b|\bq\s*24\s*h(?:ou?rs?|rs?)?\b/i,
    map: () => ({ code: "daily", range: false, text: "daily", perDay: 1 }),
  },
  {
    re: /\bevery\s+48\s*hours?\b/i,
    map: () => ({ code: "q48h", range: false, text: "every 48 hours", perDay: 0.5 }),
  },
  {
    re: /\b(?:q\s*)?(\d+)\s*(?:-|–|—|to)\s*(\d+)\s*h(?:ou?rs?|rs?)?\b/i,
    map: (m) => ({ code: "range", range: true, text: `every ${m[1]}–${m[2]} h`, perDay: null }),
  },
  {
    re: /\bevery\s+(\d+)\s*(?:-|–|—|to)\s*(\d+)\s*hours?\b/i,
    map: (m) => ({ code: "range", range: true, text: `every ${m[1]}–${m[2]} h`, perDay: null }),
  },
  {
    // v105: "every morning AND every evening" / "in the morning and at bedtime" is twice a day.
    re: /\b(?:every|each|in the)\s+morning\b.{0,60}?\band\b.{0,40}?\b(?:every|each|in the|at)\s+(?:evening|night|bedtime)\b/i,
    map: () => ({ code: "bid", range: false, text: "BID", perDay: 2 }),
  },
  {
    re: /\b(?:q\s*12\s*h(?:ou?rs?|rs?)?|q12h|every\s+12\s*hours?|bid|b\.i\.d\.?|twice\s+(?:a\s+)?(?:day|daily)|2\s*times\s+(?:a\s+|per\s+)?day|2\s*times\s+daily|two\s+times\s+(?:a\s+)?(?:day|daily))\b/i,
    map: () => ({ code: "bid", range: false, text: "BID", perDay: 2 }),
  },
  {
    re: /\b(?:q\s*8\s*h(?:ou?rs?|rs?)?|q8h|every\s+8\s*hours?|tid|t\.i\.d\.?|three\s+times\s+(?:a\s+)?(?:day|daily)|3\s*times\s+(?:a\s+|per\s+)?day|3\s*times\s+daily)\b/i,
    map: () => ({ code: "tid", range: false, text: "TID", perDay: 3 }),
  },
  {
    re: /\b(?:qid|q\.i\.d\.?|four\s+times\s+(?:a\s+)?(?:day|daily)|4\s*times\s+(?:a\s+)?(?:day|daily)|4\s*times\s+(?:a\s+|per\s+)?day)\b/i,
    map: () => ({ code: "qid", range: false, text: "QID", perDay: 4 }),
  },
  {
    re: /\b(?:q\s*6\s*h(?:ou?rs?|rs?)?|q6h|every\s+6\s*hours?)\b/i,
    map: () => ({ code: "q6h", range: false, text: "q6h", perDay: 4 }),
  },
  {
    re: /\b(?:achs|ac\s*(?:&|and)\s*hs)\b/i,
    map: () => ({ code: "achs", range: false, text: "AC and HS", perDay: 4 }),
  },
  {
    re: /\b(?:q\s*4\s*h(?:ou?rs?|rs?)?|q4h|every\s+4\s*hours?)\b/i,
    map: () => ({ code: "q4h", range: false, text: "q4h", perDay: 6 }),
  },
  {
    re: /\b(?:q\s*3\s*h(?:ou?rs?|rs?)?|q3h|every\s+3\s*hours?)\b/i,
    map: () => ({ code: "q3h", range: false, text: "q3h", perDay: 8 }),
  },
  {
    re: /\b(?:q\s*2\s*h(?:ou?rs?|rs?)?|q2h|every\s+2\s*hours?)\b/i,
    map: () => ({ code: "q2h", range: false, text: "q2h", perDay: 12 }),
  },
  {
    re: /\b(?:q\s*1\s*h(?:ou?rs?|rs?)?|q1h|every\s+hour|every\s+1\s*hours?)\b/i,
    map: () => ({ code: "q1h", range: false, text: "q1h", perDay: 24 }),
  },
  {
    re: /\b(?:q\s*72\s*h(?:ou?rs?)?|q72h|every\s+72\s*hours?)\b/i,
    map: () => ({ code: "q72h", range: false, text: "q72h", perDay: 1 / 3 }),
  },
  {
    re: /\b(?:q\s*48\s*h(?:ou?rs?)?|q48h|qod|every\s+other\s+day)\b/i,
    map: () => ({ code: "q48h", range: false, text: "every other day", perDay: 0.5 }),
  },
  {
    re: /\bbiw\b/i,
    map: () => ({ code: "biw", range: false, text: "BIW", perDay: 2 / 7 }),
  },
  {
    re: /\btiw\b/i,
    map: () => ({ code: "tiw", range: false, text: "TIW", perDay: 3 / 7 }),
  },
  {
    re: /\b(?:q\s*)?(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b(?:\s*(?:\/|,|&|and)\s*|\s+)(?:mon|tue|wed|thu|fri|sat|sun)/i,
    map: (m) => {
      const found = new Set();
      const re = /\b(mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/ig;
      let hit;
      while ((hit = re.exec(m.input || ""))) found.add(hit[1].slice(0, 3).toLowerCase());
      const n = Math.max(1, found.size);
      return { code: "weekdays", range: false, text: `${n} days a week`, perDay: n / 7 };
    },
  },
  {
    re: /\b(?:nightly|q\.?h\.?s\.?|qhs|\bhs\b|at\s+bedtime|every\s+night|every\s+bedtime)\b/i,
    map: () => ({ code: "nightly", range: false, text: "nightly", perDay: 1 }),
  },
  {
    re: /\b(?:q\.?a\.?m\.?|qam|every\s+morning|in\s+the\s+morning|each\s+morning)\b/i,
    map: () => ({ code: "qam", range: false, text: "every morning", perDay: 1 }),
  },
  {
    re: /\b(?:q\.?p\.?m\.?|qpm|every\s+evening|in\s+the\s+evening)\b/i,
    map: () => ({ code: "qpm", range: false, text: "every evening", perDay: 1 }),
  },
  {
    re: /\bac\b/i,
    map: () => ({ code: "ac", range: false, text: "AC", perDay: 3 }),
  },
  {
    re: /\bpc\b/i,
    map: () => ({ code: "pc", range: false, text: "PC", perDay: 3 }),
  },
  {
    re: /\b(?:three|3)\s+times\s+(?:a\s+)?week(?:ly)?\b/i,
    map: () => ({ code: "tiw", range: false, text: "3 times weekly", perDay: 3 / 7 }),
  },
  {
    re: /\b(?:twice|two|2)\s+(?:times\s+)?(?:a\s+)?week(?:ly)?\b/i,
    map: () => ({ code: "biw", range: false, text: "twice weekly", perDay: 2 / 7 }),
  },
  {
    re: /\b(?:q\s*(\d+)\s*(?:months?|mos?)|every\s+(\d+)\s+months?)\b/i,
    map: (m) => {
      const n = Number(m[1] || m[2]);
      return { code: "months", range: false, text: `every ${n} months`, perDay: 1 / (n * 30) };
    },
  },
  {
    re: /\b(?:q\s*(\d+)\s*(?:weeks?|wks?)|every\s+(\d+)\s+weeks?)\b/i,
    map: (m) => {
      const n = Number(m[1] || m[2]);
      return { code: "weeks", range: false, text: `every ${n} weeks`, perDay: 1 / (n * 7) };
    },
  },
  {
    re: /\bevery\s+(\d+)\s+days?\b/i,
    map: (m) => ({ code: "days", range: false, text: `every ${m[1]} days`, perDay: 1 / Number(m[1]) }),
  },
  {
    re: /\b(?:yearly|annually)\b/i,
    map: () => ({ code: "yearly", range: false, text: "yearly", perDay: 1 / 365 }),
  },
  {
    re: /\b(?:q\s*)?(mwf|tth)\b/i,
    map: (m) => {
      const n = m[1].toLowerCase() === "tth" ? 2 : 3;
      return { code: "weekdays", range: false, text: m[1].toUpperCase(), perDay: n / 7 };
    },
  },
  {
    re: /\b(\d+)\s*x\s*\/\s*weeks?\b/i,
    map: (m) => {
      const n = Number(m[1]);
      return { code: n <= 1 ? "weekly" : "weekdays", range: false, text: `${n}x/week`, perDay: n / 7 };
    },
  },
  {
    re: /\b(?:every|q)\s+(mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i,
    map: (m) => ({ code: "weekly", range: false, text: `every ${m[1]}`, perDay: 1 / 7 }),
  },
  {
    re: /\b(?:once\s+weekly|q\s*week|weekly|every\s+week)\b/i,
    map: () => ({ code: "weekly", range: false, text: "weekly", perDay: 1 / 7 }),
  },
  {
    re: /\b(?:once\s+daily|q\.?d\.?|qday|q\s*day|q\s*24\s*h(?:ou?rs?)?|q24h|daily|every\s+day|each\s+day|a\s+day)\b/i,
    map: () => ({ code: "daily", range: false, text: "daily", perDay: 1 }),
  },
  {
    re: /\b(?:monthly|q\s*months?)\b/i,
    map: () => ({ code: "monthly", range: false, text: "monthly", perDay: 1 / 30 }),
  },
  {
    re: /\b(?:stat|now)\b|\bonce\b(?!\s+daily)/i,
    map: (m) => ({ code: "once", range: false, text: m[0].toLowerCase(), perDay: null }),
  },
  {
    re: /\bbefore\s+breakfast\b/i,
    map: () => ({ code: "qam", range: false, text: "before breakfast", perDay: 1 }),
  },
  {
    re: /\bwith\s+meals\b/i,
    map: () => ({ code: "meals", range: false, text: "with meals", perDay: 3 }),
  },
];

function cleanQuotes(s) {
  return String(s || "")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/×/g, "x")
    .replace(/[–—]/g, "-");
}

function findFrequency(line) {
  // v104: dictated notes write intervals with periods ("q.6h.", "q.4h. p.r.n.", "q.h.s.").
  line = String(line || "").replace(/\bq\.\s*(\d+)\s*h(?:rs?|ours?)?\b\.?/gi, "q$1h").replace(/\bq\.h\.s\.?(?![a-z])/gi, "qhs").replace(/\bq\.a\.m\.?(?![a-z])/gi, "qam");
  for (const rule of FREQ_RULES) {
    const m = rule.re.exec(line);
    if (m) return rule.map(m);
  }
  return { code: "", range: false, text: "", perDay: null };
}

function findRoute(line) {
  const rules = [
    [/\b(subcutaneous|subcut|subq|sub-q)\b/i, "subcut"],
    [/\bsq\b/i, "subcut"],
    [/\b(by mouth|orally|oral|po)\b/i, "po"],
    [/\b(intravenous|iv)\b/i, "iv"],
    [/\b(intramuscular|im)\b/i, "im"],
    [/\b(inhalation|inhaled|nebulized|nebs?|inh)\b/i, "inh"],
    [/\b(ophthalmic|eye drops?|both eyes)\b/i, "ophth"],
    [/\b(otic|ear drops?)\b/i, "otic"],
    [/\b(nasal|nostril)\b/i, "nasal"],
    [/\b(transdermal|patch)\b/i, "td"],
    [/\b(topical|topically|apply)\b/i, "topical"],
    [/\b(rectal|rectally|pr)\b/i, "pr"],
    [/\b(sublingual|sl)\b/i, "sl"],
    [/\b(peg|ng tube|feeding tube)\b/i, "enteral"],
  ];
  for (const [re, code] of rules) {
    if (re.test(line)) return code;
  }
  if (/\b(cream|ointment|lotion|gel)\b/i.test(line)) return "topical";
  return "";
}

function findStrength(line, drug) {
  // v104: ".05 mg" is 0.05 mg, never 5 mg.
  line = String(line || "").replace(/(^|[^\d.])\.(\d+)(?=\s*(?:mg|mcg|g|units?|unit|meq|iu|ml|%))/gi, (all, lead, digits) => lead + "0." + digits);
  const out = {
    strengthValue: null,
    strengthUnit: "",
    strengthText: "",
    strengthHigh: null,
    strengthRange: false,
    apapMg: null,
    pairText: "",
  };
  // v114: a combination product written "5-325 mg" is a pair, not a range.
  const combo = drug && (drug.apapSecond || /-/.test(drug.id || ""));
  const pair = line.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*(mg|mcg|g|units?|meq)\b/i)
    || (combo ? line.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*(mg|mcg|g|units?|meq)\b/i) : null);
  if (pair) {
    const a = Number(pair[1]);
    const b = Number(pair[2]);
    const unit = pair[3].toLowerCase().replace(/units?/, "units");
    out.strengthText = `${pair[1]}/${pair[2]} ${unit}`;
    out.pairText = `${pair[1]}/${pair[2]}`;
    out.strengthUnit = unit;
    if (drug && drug.apapSecond) {
      out.strengthValue = a;
      out.apapMg = b;
    } else {
      out.strengthValue = a;
      out.strengthHigh = b;
    }
    return out;
  }
  const range = line.match(/(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(mg|mcg|g|units?|meq|iu)\b/i);
  if (range) {
    out.strengthRange = true;
    out.strengthValue = Number(range[1]);
    out.strengthHigh = Number(range[2]);
    out.strengthUnit = range[3].toLowerCase();
    out.strengthText = `${range[1]}–${range[2]} ${out.strengthUnit}`;
    return out;
  }
  // v103: "1%" and "1 %" are strengths too (a word boundary never follows "%", so it needs its own branch).
  const simple = line.match(/(\d+(?:\.\d+)?)\s*(?:(mg|mcg|g|units?|unit|meq|iu)\b|(%))/i);
  if (simple) {
    out.strengthValue = Number(simple[1]);
    out.strengthUnit = (simple[2] || simple[3]).toLowerCase().replace(/^unit$/, "units").replace(/^units$/, "units");
    out.strengthText = `${simple[1]} ${out.strengthUnit}`;
    return out;
  }
  if (/\b(double[\s-]*strength|\bds)\b/i.test(line)) {
    out.strengthText = "DS";
    out.strengthUnit = "DS";
  } else if (/\b(single[\s-]*strength|\bss)\b/i.test(line)) {
    out.strengthText = "SS";
    out.strengthUnit = "SS";
  }
  return out;
}

const RANGE_WORDS = { one: 1, two: 2, three: 3, four: 4, half: 0.5, "one-half": 0.5 };
function findFormRange(line) {
  const n = "(\\d+(?:\\.\\d+)?|one-half|half|one|two|three|four)";
  const re = new RegExp(`(?:^|[^\\w.])${n}\\s*(?:-|–|to|or)\\s*${n}\\s*(tabs?|tablets?|caps?|capsules?|puffs?|sprays?|drops?|ml|units?|patch(?:es)?|suppositor(?:y|ies)|packets?|scoops?)\\b`, "i");
  const m = String(line || "").match(re);
  if (!m) return null;
  const value = (text) => (RANGE_WORDS[text.toLowerCase()] != null ? RANGE_WORDS[text.toLowerCase()] : Number(text));
  const min = value(m[1]);
  const max = value(m[2]);
  if (!(max > min)) return null;
  const raw = m[3].toLowerCase();
  const unit = /^patch/.test(raw) ? "patch" : /^suppositor/.test(raw) ? "suppository" : raw.replace(/s$/, "");
  return { min, max, unit };
}

/* v99: "5 mg tab, take 2 tablets" is a 10 mg dose. Returns how many tablets, capsules,
   suppositories, or patches make one dose, or null when the line gives no single count. */
const COUNT_WORDS = { one: 1, two: 2, three: 3, four: 4, half: 0.5, "one-half": 0.5, "1/2": 0.5, "½": 0.5, "one and a half": 1.5, "1 1/2": 1.5, "1.5": 1.5 };
function findUnitCount(line) {
  const text = String(line || "");
  const n = "(1 1\\/2|one and a half|one-half|half|1\\/2|½|one|two|three|four|\\d+(?:\\.\\d+)?)";
  // v114: also "1/2 of 0.05 mg tablet" / "half of a 25 mg tab".
  const re = new RegExp(`(?:^|[^\\w./-])${n}\\s*(?:of\\s+(?:an?\\s+|the\\s+|one\\s+)?(?:\\d+(?:\\.\\d+)?\\s*(?:mg|mcg|g)\\s+)?|an?\\s+)?(tabs?|tablets?|caps?|capsules?|suppositor(?:y|ies)|patch(?:es)?)\\b`, "gi");
  const counts = [];
  let m;
  while ((m = re.exec(text))) {
    const before = text.slice(Math.max(0, m.index - 12), m.index + 1);
    if (/(?:-|–|to|or)\s*$/i.test(before.replace(/\d+(?:\.\d+)?\s*$/, ""))) continue;
    const word = m[1].toLowerCase();
    const value = COUNT_WORDS[word] != null ? COUNT_WORDS[word] : Number(word);
    if (value > 0 && value <= 10) counts.push(value);
  }
  const distinct = [...new Set(counts)];
  return distinct.length === 1 ? distinct[0] : null;
}

/** v111: "2 capsules every morning and 3 capsules every evening": the tablet counts of each dose, or null. */
function findSplitUnitCounts(line) {
  const text = String(line || "");
  if (/\b(?:if|hold|taper|then|for \d+ days|week|alternat|every other|mon|tue|wed|thu|fri|sat|sun)\b|[<>]/i.test(text)) return null;
  const counts = [];
  const re = /(?:^|[^\w./-])(1\/2|½|\d+(?:\.\d+)?|one|two|three|four|half)\s*(?:tabs?|tablets?|caps?|capsules?)\b/gi;
  let m;
  while ((m = re.exec(text))) counts.push(COUNT_WORDS[m[1].toLowerCase()] != null ? COUNT_WORDS[m[1].toLowerCase()] : Number(m[1]));
  const times = (text.match(/\b(?:morning|noon|afternoon|evening|bedtime|night|breakfast|lunch|dinner|supper|q\.?am|q\.?pm|q\.?hs|hs|am|pm)\b/gi) || []).length;
  if (counts.length < 2 || new Set(counts).size < 2 || times < counts.length || !/\band\b|\+|,/i.test(text)) return null;
  return counts;
}

function findDuration(line) {
  const out = { durationDays: null, durationDoses: null, durationText: "", untilText: "" };
  let timed = line.match(/\b(\d+)\s+more\s+(day|days|week|weeks)\b/i)
    || line.match(/\b(?:for|x)\s*(\d+)\s+(?:more\s+)?(day|days|week|weeks|dose|doses|d)\b/i)
    || line.match(/\b(?:for|x)\s*(\d+)\s*(day|days|week|weeks|dose|doses|d)\b/i)
    || line.match(/\bx\s*(\d+)\s*d\b/i)
    || line.match(/(?<!every\s)\b(\d+)\s*(day|days|d)\b/i)
    || line.match(/\b(\d+)\s*-?\s*(day|days|week|weeks)\s*(?:course|supply|total)\b/i)
    || line.match(/\bx\s*(\d+)\b(?!\s*(?:h|hr|hrs|hour|hours|mg|mcg|g|tab|tablet|cap|ml))/i);
  if (timed && !timed[2] && Number(timed[1]) <= 1) timed = null;
  if (timed) {
    let n = Number(timed[1]);
    const unit = String(timed[2] || "days").toLowerCase();
    if (unit.startsWith("week")) {
      out.durationDays = n * 7;
      out.durationText = `${n} week${n === 1 ? "" : "s"}`;
    } else if (unit.startsWith("dose")) {
      out.durationDoses = n;
      out.durationText = `${n} doses`;
    } else {
      out.durationDays = n;
      out.durationText = `${n} day${n === 1 ? "" : "s"}`;
    }
  }
  const ofTotal = line.match(/\bday\s+\d+\s+of\s+(\d+)\b/i);
  if (ofTotal) {
    out.durationDays = Number(ofTotal[1]);
    out.durationText = `day of ${ofTotal[1]}`;
  }
  const until = line.match(/\buntil\s+([^.;\n]{3,80})/i);
  if (until) out.untilText = until[1].replace(/["']+$/g, "").trim();
  if (!out.durationDays && (/\bx\s*1\b(?!\s*d)/i.test(line) || /\bsingle dose\b/i.test(line) || /\bonce\b(?!\s+daily)/i.test(line))) {
    out.durationDoses = 1;
    out.durationText = out.durationText || "1 dose";
  }
  return out;
}

function findPrn(line) {
  const m = line.match(/\b(?:prn|p\.r\.n\.?|as\s+needed)(?:\s+(?:for|to))?\s*([^.;\n]{0,60})/i);
  if (!m) return { prn: false, indication: "" };
  let indication = (m[1] || "").trim();
  indication = indication.replace(/^(for|to)\s+/i, "");
  indication = indication.split(/\b(?:for|x)\s+\d+\s*(?:day|days|week|weeks)\b/i)[0];
  indication = indication.replace(/\b(?:po|iv|im|subq|daily|bid|tid|qid|q\d+h|nightly)\b/ig, "").trim();
  indication = indication.replace(/^[\s,:.-]+|[\s,:.-]+$/g, "");
  indication = indication.replace(/\s+/g, " ");
  return { prn: true, indication };
}

function findCalendar(line) {
  const start = line.match(/\b(?:start(?:ing)?|begin(?:ning)?)\s*(?:on|date)?\s*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|today|tomorrow)\b/i);
  const end = line.match(/\b(?:stop|end|ends|through|until|last\s+dose)\s*(?:on|date)?\s*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\b/i);
  return {
    calendarStart: start ? start[1] : "",
    calendarEnd: end ? end[1] : "",
  };
}

function looksLikeHeader(line, drug, strengthText) {
  if (drug || strengthText) return false;
  if (/medication list|prior to admission|^pta\b|^discharge\b|home med|^allergies\b|^pertinent\b|^scenario\b|^case\s*#/i.test(line.trim())) {
    return true;
  }
  return false;
}

function guessName(line) {
  const cleaned = line.replace(/^[\s>*•\-–—\d.)]+/, "").trim();
  const m = cleaned.match(/^([A-Za-z][A-Za-z0-9'+./-]{2,}(?:\s+[A-Za-z][A-Za-z'+./-]{2,}){0,2})/);
  if (!m) return "";
  const stop = new Set(["take", "uses", "using", "apply", "inhale", "inject", "give", "start", "continue", "hold", "with", "then"]);
  const parts = m[1].split(/\s+/).filter((w) => !stop.has(w.toLowerCase()));
  return parts.slice(0, 3).join(" ");
}

function lineLabel(med) {
  if (!med) return "";
  if (med.unparsed) return med.raw;
  const parts = [med.label || med.name || "Medication"];
  if (med.strengthText) parts.push(med.strengthText);
  if (med.formRange) parts.push(`${med.formRange.min}–${med.formRange.max} ${med.formRange.max > 1 ? ({ patch: "patches", suppository: "suppositories" }[med.formRange.unit] || `${med.formRange.unit}s`) : med.formRange.unit}`);
  if (med.route) parts.push(med.route.toUpperCase() === "PO" ? "PO" : med.route);
  if (med.frequencyText) parts.push(med.frequencyText);
  if (med.prn) parts.push(med.indication ? `PRN ${med.indication}` : "PRN");
  if (med.durationText) parts.push(med.durationText.startsWith("for") ? med.durationText : `for ${med.durationText}`);
  else if (med.untilText) parts.push(`until ${med.untilText}`);
  if (med.asDirected) parts.push("as directed");
  return parts.join(" ");
}

function strengthKey(med) {
  if (!med) return "";
  if (med.pairText) return `${med.pairText}|${med.strengthUnit}`;
  if (med.strengthText === "DS" || med.strengthText === "SS") return med.strengthText;
  if (med.strengthValue == null && !med.formRange) return "";
  const range = med.formRange ? `${med.formRange.min}-${med.formRange.max}` : "";
  const srange = med.strengthRange ? `${med.strengthValue}-${med.strengthHigh}` : String(med.strengthValue ?? "");
  return `${srange}|${med.strengthUnit || ""}|${range}`;
}

function parseLine(rawLine) {
  const raw = cleanQuotes(String(rawLine || "").slice(0, 600)).replace(/\s+/g, " ").trim();
  if (!raw) return null;
  // v98: "1,000 mcg" is one thousand, not 1 and 000.
  const stripped = raw.replace(/^[\s>*•\-–—]+/, "").replace(/^\d+[.)]\s+/, "").replace(/(\d),(\d{3})(?!\d)/g, "$1$2")
    // v114: "x2 daily" / "2x a day" is twice a day, not once.
    .replace(/\b(?:x\s*([234])|([234])\s*x)\s*(?:daily|a day|per day|\/day)\b/gi, (all, a, b) => ({ 2: "twice daily", 3: "three times daily", 4: "four times daily" })[a || b])
    .trim();
  if (!stripped) return null;

  let drug = lookupInText(stripped);
  if (!drug && /\b(?:dose\s*packs?|dosepaks?)\b/i.test(stripped)) drug = lookupInText("methylprednisolone");
  if (!drug && /\b(?:iohexol|omnipaque|iodinated contrast|contrast dye|contrast)\b/i.test(stripped)) drug = lookupInText("iohexol");
  const strength = findStrength(stripped, drug);
  if (looksLikeHeader(stripped, drug, strength.strengthText)) return null;

  const frequency = findFrequency(stripped);
  const route = findRoute(stripped);
  const formRange = findFormRange(stripped);
  // v107: levothyroxine is written in mcg. "0.05 mg" is shown and compared as 50 mcg.
  if (drug && drug.id === "levothyroxine" && strength.strengthUnit === "mg" && strength.strengthValue != null && strength.strengthValue < 1) {
    const toMcg = (v) => (v == null ? v : Math.round(v * 1000 * 1000) / 1000);
    strength.strengthValue = toMcg(strength.strengthValue);
    if (strength.unitStrength != null) strength.unitStrength = toMcg(strength.unitStrength);
    if (strength.strengthHigh != null) strength.strengthHigh = toMcg(strength.strengthHigh);
    strength.strengthUnit = "mcg";
    strength.strengthText = strength.strengthText.replace(/(\d*\.\d+|\d+)\s*mg\b/g, (all, n) => `${toMcg(Number(n))} mcg`);
  }
  // v99: scale a per-tablet strength by the number taken per dose.
  if (!formRange && strength.strengthValue != null && !strength.strengthRange && /^(?:mg|mcg|g|meq|units)$/.test(strength.strengthUnit)) {
    const count = findUnitCount(stripped);
    const unitRe = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${strength.strengthUnit === "units" ? "units?" : strength.strengthUnit}\\b`, "gi");
    const amounts = new Set((stripped.match(unitRe) || []).map((t) => parseFloat(t)));
    const stated = /\btotal\b/i.test(stripped) || amounts.size > (strength.pairText ? 2 : 1);
    // When the line also states the dose ("take 10 mg (2 tabs)", "(10 mg total)"), use it only if it matches the count.
    const product = count ? Math.round(strength.strengthValue * count * 1000) / 1000 : null;
    if (count && count !== 1 && (!stated || amounts.has(product))) {
      const r = (v) => Math.round(v * 1000) / 1000;
      const each = strength.pairText || `${strength.strengthValue} ${strength.strengthUnit}`;
      strength.unitStrength = strength.strengthValue;
      strength.unitsPerDose = count;
      strength.strengthValue = r(strength.strengthValue * count);
      if (strength.strengthHigh != null) strength.strengthHigh = r(strength.strengthHigh * count);
      if (strength.apapMg != null) strength.apapMg = r(strength.apapMg * count);
      if (strength.pairText) strength.pairText = `${strength.strengthValue}/${strength.strengthHigh != null ? strength.strengthHigh : strength.apapMg}`;
      const shown = strength.pairText ? `${strength.pairText} ${strength.strengthUnit}` : `${strength.strengthValue} ${strength.strengthUnit}`;
      strength.strengthText = `${shown} (${count === 0.5 ? "½" : count} × ${strength.pairText ? each.replace(/ .*/, "") + " " + strength.strengthUnit : each})`;
    }
  }
  // v114: "Acetaminophen 500 mg tablet, take 1,000 mg": a single different amount after the verb is the dose.
  if (!formRange && !strength.unitsPerDose && !strength.pairText && strength.strengthValue != null && /^(?:mg|mcg|g|meq|units)$/.test(strength.strengthUnit) && !findUnitCount(stripped)) {
    let verbAt = stripped.search(/\b(?:take|give|inject|administer)\b/i);
    // v119: "50 mg/mL oral solution, 125 mg by mouth": with no verb, a dose followed by a route reads the same way.
    if (verbAt <= 0 && /\d\s*(?:mg|mcg|g)\s*\/\s*\d*\s*ml\b/i.test(stripped)) {
      const routed = /(?:^|[\s,;(])(\d+(?:\.\d+)?\s*(?:mg|mcg|g)\b(?!\s*\/)\s*,?\s*(?:by mouth|orally|po|per tube|via))/i.exec(stripped);
      if (routed) verbAt = routed.index + routed[0].indexOf(routed[1]);
    }
    if (verbAt > 0) {
      const unitWord = strength.strengthUnit === "units" ? "units?" : strength.strengthUnit;
      const after = [...stripped.slice(verbAt).matchAll(new RegExp(`(?:^|[^\\d/.-])(\\d+(?:\\.\\d+)?)\\s*${unitWord}\\b(?!\\s*\\/)`, "gi"))].map((m) => Number(m[1]));
      const distinct = [...new Set(after)];
      if (distinct.length === 1 && distinct[0] !== strength.strengthValue && !/\b(?:max|maximum|not to exceed|up to)\b/i.test(stripped.slice(verbAt))) {
        strength.unitStrength = strength.strengthValue;
        strength.strengthValue = distinct[0];
        strength.strengthText = `${distinct[0]} ${strength.strengthUnit}`;
      }
    }
  }
  // v114: a liquid measured in mL ("160 mg/5 mL, take 30 mL") is dosed by volume: 30 mL is 960 mg.
  const conc = stripped.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|meq)\s*\/\s*(\d+(?:\.\d+)?)?\s*ml\b/i);
  if (conc && !formRange && !strength.unitsPerDose && !(drug && (drug.classes || []).includes("insulin"))) {
    const rest = stripped.slice(0, conc.index) + " ".repeat(conc[0].length) + stripped.slice(conc.index + conc[0].length);
    const vol = rest.match(/(?:^|[^\d./-])(\d+(?:\.\d+)?)\s*ml\b(?!\s*\/)/i);
    const rangeVol = /\d\s*(?:-|to)\s*\d+(?:\.\d+)?\s*ml\b/i.test(rest);
    if (vol && !rangeVol && Number(conc[1]) === strength.strengthValue) {
      const per = Number(conc[3] || 1);
      const dose = Math.round((Number(conc[1]) * Number(vol[1]) / per) * 1000) / 1000;
      strength.unitStrength = strength.strengthValue;
      strength.strengthValue = dose;
      strength.strengthUnit = conc[2].toLowerCase();
      strength.strengthText = `${dose} ${strength.strengthUnit} (${vol[1]} mL of ${conc[1]} ${strength.strengthUnit}/${conc[3] || ""}${conc[3] ? " " : ""}mL)`;
      strength.volumeMl = Number(vol[1]);
    }
  }
  // Different amounts at different times of day add up to a daily total: tablet counts (v111: "2 caps every morning
  // and 3 caps every evening"), insulin units (v107), or milligrams (v114: "40 mg every morning and 20 mg every evening").
  // v114: the frequency is the number of doses (2 = BID, 3 = TID) and the per-dose value is the day's average,
  // so a switch from a split BID regimen to one daily dose still shows as a change.
  let daySplit = null;
  const TIME_RE = /\b(?:breakfast|lunch|lun[a-z]{1,3}|dinn?er|supp?er|meals?|morning|noon|afternoon|evening|bedtime|night|am|pm|q\.?am|q\.?pm|q\.?hs|hs)\b/gi;
  const insulin = !!(drug && (drug.classes || []).includes("insulin"));
  const conditional = /sliding scale|\bssi\b|correction|per scale|\bif\b|\bextra\b|\bsugars?\b|\bglucose\b|\b(?:bg|bs|cbg|fsbs)\b|[<>≥≤]|\bover \d|\bincrease\b|\bdecrease\b|\bper \d|\btaper\b|\bthen\b|\bhold\b|\bweek|\balternat|\bevery other\b|\b(?:mon|tue|wed|thu|fri|sat|sun)\w*\b/i;
  // v114: insulin dosed by weight, carbohydrate, or titration has no fixed dose to count.
  const notFixed = insulin && /units?\s*\/\s*kg|\/\s*kg\b|per\s+kg|per\s+\d+\s*(?:g|grams?)\b|\bcarbs?\b|carbohydrate|\bratio\b|titrat|increase by|decrease by/i.test(stripped);
  const weightOf = (segment) => {
    if (/\b(?:with|before|after)\s+(?:each\s+)?meals\b|\bac\b|\bwith meals\b/i.test(segment)) return 3;
    const words = new Set((segment.match(TIME_RE) || []).map((w) => w.toLowerCase().replace(/^q\.?/, "")));
    return Math.max(1, words.size);
  };
  const splitBy = (re, unitOk) => {
    const hits = [...stripped.matchAll(re)].filter(unitOk);
    if (hits.length < 2) return null;
    const parts = hits.map((m, k) => ({ amount: Number(m[1]), segment: stripped.slice(m.index, k + 1 < hits.length ? hits[k + 1].index : stripped.length) }));
    const times = (stripped.match(TIME_RE) || []).length;
    if (!/\band\b|\+|,/i.test(stripped) || times < Math.max(1, parts.length - 1)) return null;
    const weights = parts.map((p) => weightOf(p.segment));
    return { amounts: parts.map((p) => p.amount), weights, doses: weights.reduce((a, b) => a + b, 0), total: Math.round(parts.reduce((sum, p, k) => sum + p.amount * weights[k], 0) * 1000) / 1000 };
  };
  if (notFixed) {
    strength.strengthValue = null;
    strength.strengthText = "";
  } else if (insulin && !conditional.test(stripped)) {
    const unitHits = /(?:^|[^\d/.-])(\d+(?:\.\d+)?)\s*units?\b(?!\s*\/\s*ml)/gi;
    const doses = [...stripped.matchAll(unitHits)].map((m) => Number(m[1]));
    // A pen or vial line gives the concentration ("100 unit/mL") before the dose ("Inject 16 units"): the dose is the strength.
    const fromConcentration = strength.strengthValue != null && new RegExp(`\\b${strength.strengthValue}\\s*units?\\s*\\/\\s*ml`, "i").test(stripped);
    if (fromConcentration && !doses.length) { strength.strengthValue = null; strength.strengthText = ""; }
    else if (doses.length === 1 && fromConcentration) {
      strength.strengthValue = doses[0];
      strength.strengthUnit = "units";
      strength.strengthText = `${doses[0]} units`;
    }
    const split = doses.length >= 2 ? splitBy(unitHits, () => true) : null;
    if (split) daySplit = { ...split, unit: "units", text: `${split.total} units/day (${split.amounts.map((a, k) => (split.weights[k] > 1 ? `${a}×${split.weights[k]}` : a)).join(" + ")})` };
  } else if (!formRange && strength.strengthValue != null && !strength.strengthRange && !strength.unitsPerDose && /^(?:mg|mcg|g|meq|units)$/.test(strength.strengthUnit)) {
    const counts = findSplitUnitCounts(stripped);
    if (counts) {
      const each = strength.strengthValue;
      const sum = counts.reduce((a, c) => a + c, 0);
      const total = Math.round(sum * each * 1000) / 1000;
      daySplit = { total, doses: counts.length, unit: strength.strengthUnit, text: `${total} ${strength.strengthUnit}/day ((${counts.map((c) => (c === 0.5 ? "½" : c)).join(" + ")}) × ${each} ${strength.strengthUnit})`, scale: sum };
      strength.unitStrength = each;
    } else if (!conditional.test(stripped)) {
      // Milligram amounts given at named times, after the product's own strength.
      const verb = stripped.search(/\b(?:take|give|inject|administer)\b/i);
      const unitWord = strength.strengthUnit === "units" ? "units?" : strength.strengthUnit;
      const re = new RegExp(`(?:^|[^\\d/.-])(\\d+(?:\\.\\d+)?)\\s*${unitWord}\\b(?!\\s*\\/)`, "gi");
      const split = splitBy(re, (m) => verb < 0 || m.index >= verb);
      if (split && new Set(split.amounts).size > 1) daySplit = { ...split, unit: strength.strengthUnit, text: `${split.total} ${strength.strengthUnit}/day (${split.amounts.join(" + ")} ${strength.strengthUnit})` };
    }
  }
  if (daySplit) {
    const n = daySplit.doses;
    // Combination tablets scale both parts by the day's tablet count.
    if (daySplit.scale) {
      if (strength.apapMg != null) strength.apapMg = Math.round((strength.apapMg * daySplit.scale / n) * 1000) / 1000;
      if (strength.strengthHigh != null) strength.strengthHigh = Math.round((strength.strengthHigh * daySplit.scale / n) * 1000) / 1000;
    }
    strength.strengthValue = Math.round((daySplit.total / n) * 1000) / 1000;
    strength.strengthUnit = daySplit.unit;
    strength.strengthText = daySplit.text;
    strength.dayTotal = daySplit.total;
    if (strength.pairText) strength.pairText = `${strength.strengthValue}/${strength.strengthHigh != null ? strength.strengthHigh : strength.apapMg}`;
  }
  const duration = findDuration(stripped);
  const prn = findPrn(stripped);
  const calendar = findCalendar(stripped);
  const asDirected = /\b(as directed|use as directed|per (?:md|physician|provider)|u\.?d\.?)\b/i.test(stripped);
  const held = /\b(on hold|held|hold)\b/i.test(stripped);
  const stepTaper = (stripped.match(/\d+(?:\.\d+)?\s*mg\s*x\s*\d+\s*d\b/gi) || []).length >= 2;
  const dosePack = /\b(?:medrol\s*)?dose\s*paks?\b|\bdose\s*packs?\b|\bmedrol\s*(?:pak|pack)\b|\bmedrol\s+dose\s+pack\b/i.test(stripped);
  const taper = /\b(taper|dose pack|medrol pack|burst)\b/i.test(stripped) || stepTaper || dosePack;
  const affectedArea = /affected area/i.test(stripped);
  const slidingScale = /\b(sliding scale|ssi|correctional insulin|per scale)\b/i.test(stripped);
  const topical = route === "topical" || /\b(cream|ointment|lotion|gel|topical)\b/i.test(stripped);
  const hasSite = /\b(arm|leg|face|foot|feet|back|abdomen|chest|wound|rash|scalp|hand|hands|neck|groin|buttock|sacrum|heel|ulcer|ear|eye|nares|nostril|skin|thigh|knee|hip|shoulder|axilla)\b/i.test(stripped);
  // v119: vancomycin by mouth (capsule, oral solution, Firvanq) is the C. difficile drug, not the IV drug.
  if (drug && drug.id === "vancomycin" && route !== "iv" && !/\b(?:infus\w*|ivpb|piggyback|mg\s*\/\s*kg)\b/i.test(stripped)
    && (route === "po" || route === "enteral" || /\b(?:caps?(?:ules?)?|oral|solution|suspension|firvanq)\b/i.test(stripped))) {
    drug = DRUGS.find((d) => d.id === "vancomycin-oral") || drug;
  }
  const name = drug ? drug.label : guessName(stripped);
  const hasContent = !!(drug || strength.strengthText || frequency.code || prn.prn || asDirected || name);
  if (!hasContent) return null;

  const med = {
    raw: stripped,
    name: name || stripped.slice(0, 80),
    label: drug ? drug.label : (name || "Unrecognized line"),
    drugId: drug ? drug.id : null,
    drug: drug || null,
    classes: drug ? drug.classes.slice() : [],
    extendedRelease: !!(drug && drug.id === "tramadol" && /\b(?:er|xr|xl|sr|extended[\s-]*release|ext\.?\s*rel\w*|conzip)\b/i.test(stripped)),
    switch: drug ? (drug.switch || null) : null,
    cms: drug ? (drug.cms || null) : null,
    unparsed: !drug && !strength.strengthText,
    unlisted: !drug,
    ...strength,
    formRange,
    route,
    frequencyCode: daySplit ? ({ 1: "daily", 2: "bid", 3: "tid", 4: "qid" })[daySplit.doses] || "daily" : dosePack && !frequency.code ? "pack" : frequency.code,
    frequencyText: daySplit ? `${daySplit.doses} doses a day` : dosePack && !frequency.code ? "dose pack" : frequency.text,
    frequencyRange: !!frequency.range,
    dosesPerDay: daySplit ? daySplit.doses : dosePack && !frequency.code ? null : frequency.perDay,
    insulinDoses: daySplit && daySplit.unit === "units" ? daySplit.amounts : null,
    dayTotal: daySplit ? daySplit.total : null,
    prn: prn.prn,
    indication: String(prn.indication || "").replace(/\[[^\]]*\]/g, "").replace(/["'\u201c\u201d]+/g, "").trim(),
    notTaking: /\[patient not taking\]|\bpatient not taking\b|\b(?:pt|patient)\s+(?:stopped|quit|no longer tak\w*)\b|\bno longer taking\b|\bstopped taking\b/i.test(stripped),
    takingDifferently: /\[patient taking differently\]|\btaking differently\b/i.test(stripped),
    ...duration,
    ...calendar,
    asDirected,
    held,
    taper,
    affectedArea,
    slidingScale,
    topical,
    hasSite,
    startToday: /\bstart(?:ing)?\s+today\b/i.test(stripped),
  };

  if (drug && drug.id === "aspirin") {
    const pain = med.prn && /pain/i.test(med.indication || med.raw);
    if ((med.strengthValue != null && med.strengthValue >= 325) || pain) med.classes = med.classes.concat(["nsaid"]);
  }
  if (/\bnifedipine\b/i.test(stripped) && !/\b(xl|er|extended|cc)\b/i.test(stripped)) {
    med.classes = med.classes.concat(["beers"]);
  }
  if (med.classes.includes("opioid") && (med.drugId === "methadone" || /\b(er|xr|xl|extended|sustained|ms contin|oxycontin|patch|duragesic)\b/i.test(stripped))) {
    med.classes = med.classes.concat(["opioid_long"]);
  }
  return med;
}

function stripEntryPrefix(line) {
  return String(line || "").trim()
    .replace(/^[•·]\s*/, "")
    .replace(/^[-*]\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .trim();
}

const NOT_A_NEW_DRUG = /^(?:tartrate|succinate|er|xl|sr|xr|cr|dr|hcl|hydrochloride|sodium|potassium|maleate|mesylate|besylate|fumarate|acetate|phosphate|sulfate|citrate|bitartrate|gluconate|lactate|oxide|immediate|extended|sustained|release|tablets?|tabs?|capsules?|caps?|po|by|mouth|iv|im|subq|subcut|subcutaneous|sq|sc|topical|inh|pr|sl|daily|bid|tid|qid|qhs|qam|qpm|prn|q\d+\s*h|two|one|three|four|half|once|twice|nightly|weekly|monthly|hours?|every|with|food|meals|hold|then|and|or|take|takes|give|as|at|per)\b/i;

function looksLikeNewDrug(segment) {
  const text = String(segment || "").trim();
  if (!text || /^\d/.test(text) || NOT_A_NEW_DRUG.test(text)) return false;
  if (startsWithDrug(text)) return true;
  const word = text.split(/\s+/)[0] || "";
  if (!/^[A-Z][A-Za-z][A-Za-z'-]*$/.test(word)) return false;
  return /\d+(?:\.\d+)?\s*(?:mg|mcg|g|units?|ml|%)\b/i.test(text);
}

/* v104: a numbered list written on one line, as in a dictated discharge summary
   ("DISCHARGE MEDICATIONS: 1. Metoprolol 25 mg p.o. b.i.d. 2. Simvastatin 20 mg p.o. daily.").
   Splits at "2.", "3.", ... only when the numbers run in order (a new list may restart at 1),
   drops a leading or trailing header that ends in a colon and names no medicine, and returns
   the line unchanged when it holds fewer than two numbered items. */
function splitNumberedInline(line) {
  const text = String(line || "");
  const found = [];
  const re = /(^|[\s.;:,])(\d{1,2})[.)]\s+(?=[A-Za-z])/g;
  let m;
  while ((m = re.exec(text))) found.push({ num: Number(m[2]), at: m.index + m[1].length, end: m.index + m[0].length });
  const marks = [];
  found.forEach((mark, i) => {
    const prev = marks.length ? marks[marks.length - 1].num : null;
    const runsOn = found[i + 1] && found[i + 1].num === mark.num + 1;
    if (prev === null ? mark.num <= 2 || mark.at === 0 || runsOn : mark.num === prev + 1 || (mark.num === 1 && runsOn)) marks.push(mark);
  });
  // Only numbers that start a medicine split the line, so a numbered taper or set of steps stays with its medicine.
  const startsMed = (mark, i) => !!lookupInText(text.slice(mark.end, i + 1 < marks.length ? marks[i + 1].at : text.length));
  const keep = marks.filter(startsMed);
  marks.length = 0;
  marks.push(...keep);
  if (marks.length < 2) return [text];
  const header = /[.;,]?\s*(?:[A-Za-z][A-Za-z ,/&-]{0,40}\s)?(?:medications?|medicines?|meds)\b[A-Za-z ,/&-]{0,30}:\s*$/i;
  const pieces = [];
  const prefix = text.slice(0, marks[0].at).trim();
  if (prefix && (lookupInText(prefix) || !/:\s*$|\b(?:medications?|medicines?|meds)\b/i.test(prefix))) pieces.push(prefix);
  marks.forEach((mark, i) => {
    const piece = text.slice(mark.end, i + 1 < marks.length ? marks[i + 1].at : text.length).replace(header, "").trim();
    if (piece) pieces.push(piece);
  });
  return pieces;
}

/* v104: lines in a pasted list that are not medicines: an allergy line, a column header row,
   or a short heading ending in a colon ("Home meds:", "Current Medications"). */
function isMedListHeading(line) {
  const text = String(line || "").trim();
  if (!text) return false;
  if (/^(?:allerg(?:y|ies)|drug allerg(?:y|ies)|nkda\b|no known (?:drug )?allerg)/i.test(text)) return true;
  if (/^(?:medications?|medicines?|drugs?)(?: name)?\b.*\b(?:dose|how much|how often|frequency|directions|instructions|sig|reason|indication)\b/i.test(text) && !lookupInText(text.replace(/^\S+/, ""))) return true;
  if (lookupInText(text)) return false;
  return /^(?:(?:current|home|outpatient|active|discharge|your|daily)\s+)*(?:medications?|meds|medicines?)(?:\s+list)?:?$/i.test(text)
    || (/:$/.test(text) && text.split(/\s+/).length <= 6);
}

/* v104: fax and OCR misreads in a pasted line: "1O MG" -> "10 MG", "DAlLY" -> "DAILY" (an "l" between capitals; "KCl" stays), "TAKE l TAB" -> "TAKE 1 TAB", "P0" -> "PO". */
function repairPasteOcr(line) {
  return String(line || "")
    .replace(/\b[\dO]*\d[\dO]*(?=\s*(?:mg|mcg|meq|units?|ml)\b)/gi, (num) => num.replace(/O/gi, "0"))
    .replace(/(?<=[A-Z])l(?=[A-Z])/g, "I")
    .replace(/\b(TAKE|GIVE|INHALE|APPLY|INSTILL)\s+l\s+(?=TAB|CAP|PUFF|PATCH|DROP|SPRAY)/gi, "$1 1 ")
    .replace(/\bP0\b/g, "PO");
}

/* v104: several medicines run together on one line with no separators
   ("lisinopril 10mg daily amlodipine 5mg daily", or a copied table whose columns collapsed).
   Splits before a medicine name that has its own dose with a unit, and only once the text before it
   already names a medicine and a dose. Never splits after "-", "/", "+", "and", "with". */
function splitRunOnDrugs(line) {
  const text = String(line || "");
  const unitDose = /\d\s*(?:mg|mcg|g|units?|meq|ml|%)(?![A-Za-z])/i;
  const startsWithDose = /^\S+(?:\s+\(?[A-Za-z][\w-]*\)?){0,3}?\s+\.?\d[\d.,]*\s*(?:mg|mcg|g|units?|meq|ml|%)(?![A-Za-z])/i;
  const joiner = /(?:[-/+&]|\b(?:and|with|plus|w\/|or|of|on|for|in|then|after|before|via|per))$/i;
  const cuts = [];
  let from = 0;
  const gap = /\s+(?=[A-Za-z])/g;
  let m;
  while ((m = gap.exec(text))) {
    const at = m.index + m[0].length;
    const before = text.slice(from, m.index);
    const rest = text.slice(at);
    if (!unitDose.test(before) || joiner.test(before) || !startsWithDose.test(rest)) continue;
    if (!startsWithDrug(rest) || !lookupInText(before)) continue;
    cuts.push(at);
    from = at;
  }
  if (!cuts.length) return [text];
  return [0, ...cuts].map((start, i) => text.slice(start, i + 1 < cuts.length + 1 ? cuts[i] : text.length).trim()).filter(Boolean);
}

/* v104: the paste preview's "lines left out" row. Reasons come from the rule that dropped each line. */
const LEFT_OUT_ORDER = ["Allergy", "Vitals", "History", "Lab", "Rx detail", "Pharmacy", "Header"];
function leftOutReason(line, rule) {
  const text = String(line || "").trim();
  if (/\ballerg|\bnkda\b|\bnka\b/i.test(text)) return "Allergy";
  if (/^(?:vitals?\b|bp\s*\d)/i.test(text)) return "Vitals";
  if (/^(?:pmh\b|past medical|problem|dx\s*:|diagnos|hx\s*:|history\s*:)/i.test(text)) return "History";
  if (/^labs?\b/i.test(text)) return "Lab";
  if (/\bpharmacy\b|^(?:phone|fax)\b/i.test(text)) return "Pharmacy";
  if (/^(?:disp(?:ense)?\b|qty\b|quantity\b|refills?\b|rf\s*:|ndc\b|prescri|ordered by|provider\s*:|npi\b|dea\b|last (?:filled|fill|dispensed|dose)|started by|stopped by|changed by|authorized by|rfl:)/i.test(text)) return "Rx detail";
  return "Header";
}
// Put the left-out lines back in the order they were pasted.
function orderLeftOut(text, leftOut) {
  const hay = String(text || "").replace(/\s+/g, " ").toLowerCase();
  let from = 0;
  return leftOut.map((item, i) => {
    const key = item.text.replace(/\s+/g, " ").toLowerCase();
    let at = hay.indexOf(key, from);
    if (at < 0) at = hay.indexOf(key);
    if (at >= 0) from = at + key.length;
    return { item, i, at: at < 0 ? Infinity : at };
  }).sort((a, b) => a.at - b.at || a.i - b.i).map((x) => x.item);
}

function leftOutCategories(leftOut) {
  const have = new Set((leftOut || []).map((item) => item.reason));
  const plural = { Allergy: "allergies", Vitals: "vitals", History: "history", Lab: "labs", "Rx detail": "Rx details", Pharmacy: "pharmacy", Header: "headers" };
  return LEFT_OUT_ORDER.filter((reason) => have.has(reason)).map((reason) => plural[reason]);
}

/* v104: pasted lines that are not medicines. Clinical context is left out even when it names a drug
   ("PMH: ... hx warfarin bleed", "Labs: INR 2.3"); prescription and pharmacy details only when no drug is named. */
const PASTE_CONTEXT_RE = /^(?:allerg|pmh\b|past medical|problem list|problems?\s*:|dx\s*:|diagnos[ie]s\s*:|hx\s*:|history\s*:|labs?\s*:|vitals?\s*:|bp\s*\d{2,3}\/\d{2,3})/i;
const PASTE_DETAIL_RE = /^(?:disp(?:ense)?\b|qty\b|quantity\b|refills?\b|rf\s*:|ndc\b|prescriber\b|prescribed by\b|ordered by\b|provider\s*:|pharmacy\s*:|phone\b|fax\b|npi\b|dea\b|page \d+|#{2,}|[-=_*]{3,}|end of (?:list|report)|reviewed by\b|last (?:filled|fill|dispensed)\b|printed\b)/i;
// Rows that belong to the medicine above them: "Sig: ...", a sliding-scale row, a taper day.
const PASTE_SIG_ROW_RE = /^(?:sig\s*:|(?:bg|bs|cbg|fsbs|glucose|blood sugar)\b|[<>≥≤]\s*\d|\d{2,3}\s*[-–]\s*\d{2,3}\s*:|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?\s|day\s*\d+\s*[-:]|\d{1,2}\/\d{1,2}\s*:)/i;
const PASTE_SIG_WORD_RE = /^(?:by|po|p\.o\.|daily|twice|once|at|with|for|as|every|q\.?\d|take|then|tabs?|tablets?|caps?|capsules?|before|after|nightly|bedtime|prn|until|x\s*\d)\b|^\d+(?:\.\d+)?\s*(?:tabs?|tablets?|caps?|capsules?|puffs?|drops?|units?)\b/i;
const PASTE_WHOLE_WORD_RE = /^(?:mg|mcg|g|ml|units?|meq|tabs?|tablets?|caps?|capsules?|daily|po|bid|tid|qid|prn|qhs|nightly|bedtime|day|week|hours?)$/i;

/** v104: tidy the lines of a plain (non-Epic) paste: drop non-medicine lines, put broken lines back together. */
function tidyPasteParts(parts, leftOut) {
  const out = [];
  const drop = (text, rule) => { if (leftOut && String(text).trim()) leftOut.push({ text: String(text).trim(), reason: leftOutReason(text, rule) }); };
  const score = (t) => { const m = parseLine(t) || {}; return (m.drugId ? 4 : 0) + (m.strengthValue != null ? 2 : 0) + (m.frequencyCode ? 2 : 0); };
  for (const raw of parts) {
    const part = repairPasteOcr(raw).replace(/\s+/g, " ").trim();
    if (!part) continue;
    if (PASTE_CONTEXT_RE.test(part)) { drop(raw, "context"); continue; }
    const named = !!lookupInText(part);
    if (!named && PASTE_DETAIL_RE.test(part)) { drop(raw, "detail"); continue; }
    const prev = out.length ? out[out.length - 1] : null;
    if (!named && prev) {
      const open = !(parseLine(prev) || {}).frequencyCode;
      const lastWord = (prev.match(/(\S+)$/) || ["", ""])[1];
      const midWord = (/[A-Za-z]$/.test(prev) && /^[a-z]/.test(part) && !PASTE_WHOLE_WORD_RE.test(lastWord)) || (/\d$/.test(prev) && /^\d/.test(part));
      const joined = midWord ? prev + part : "";
      if (open && joined && score(joined) > score(prev)) { out[out.length - 1] = joined; continue; }
      if (PASTE_SIG_ROW_RE.test(part) || (open && PASTE_SIG_WORD_RE.test(part))) { out[out.length - 1] = prev + " " + part; continue; }
    }
    out.push(part);
  }
  return out;
}

/** Split a comma list of drugs without breaking 1,000 or 5,325. */
function splitCommaDrugs(line) {
  const numbered = splitNumberedInline(line);
  if (numbered.length > 1) return numbered.flatMap((piece) => splitCommaDrugs(piece));
  const runOn = splitRunOnDrugs(line);
  if (runOn.length > 1) return runOn.flatMap((piece) => splitCommaDrugs(piece));
  const parts = [];
  let start = 0;
  const text = String(line || "");
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== ",") continue;
    const prev = text[i - 1] || "";
    const next = text[i + 1] || "";
    if (/\d/.test(prev) && /\d/.test(next)) continue;
    const immediate = text.slice(i + 1).trim().split(",")[0];
    if (!looksLikeNewDrug(immediate)) continue;
    const piece = text.slice(start, i).trim();
    if (piece) parts.push(piece);
    start = i + 1;
  }
  const tail = text.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function splitMedText(text) {
  const normalized = cleanQuotes(text).replace(/\r\n?/g, "\n");
  const lines = [];
  const push = (piece) => {
    const clean = stripEntryPrefix(piece);
    if (clean) lines.push(clean);
  };
  for (let line of normalized.split(/\n|\t/)) {
    line = line.trim();
    if (!line) continue;
    const bullets = line.includes("•") || line.includes("·") ? line.split(/\s*[•·]\s*/) : [line];
    for (const bullet of bullets) {
      const trimmed = bullet.trim();
      if (!trimmed) continue;
      const pieces = trimmed.split(/\s*;\s*/);
      const chunks = pieces.length > 1 && pieces.filter((part) => lookupInText(part)).length >= 2 ? pieces : [trimmed];
      for (const chunk of chunks) splitCommaDrugs(chunk).forEach(push);
    }
  }
  return lines;
}

function parseMedList(text) {
  const meds = [];
  for (const line of splitMedText(text || "")) {
    const med = parseLine(line);
    if (med) meds.push(med);
  }
  return meds;
}

function hasStepLanguage(meds) {
  return meds.some((m) => /1st|2nd|3rd|first line|second line|third line|if (?:no|not) (?:relief|effective|bm|bowel movement)|if ineffective|stepwise|breakthrough|if (?:the )?first/i.test(m.raw || ""));
}

function explicitInsulinScale(med) {
  const text = med.raw || "";
  if (/\d{2,3}\s*[-–]\s*\d{2,3}[^\n]{0,40}\d+\s*units?/i.test(text)) return true;
  if (/\d+\s*units?\s*(?:if|when|for)\s*(?:bg|bs|fs|glucose|sugar)/i.test(text)) return true;
  return false;
}

/** v111: the same drug on one list more than once. Sum the day; null when any line cannot be summed or units differ. */
function listDailyTotal(meds, drugId) {
  const lines = (meds || []).filter((m) => m && !m.unparsed && !m.held && !m.prn && m.drugId === drugId);
  if (!lines.length) return null;
  const units = new Set(lines.map((m) => m.strengthUnit || ""));
  if (units.size !== 1) return null;
  let sum = 0;
  for (const m of lines) {
    const amount = totalDailyAmount(m);
    if (amount == null) return null;
    sum += amount;
  }
  return { total: Math.round(sum * 1000) / 1000, unit: [...units][0], count: lines.length };
}

function totalDailyAmount(med) {
  if (med.strengthValue == null || med.dosesPerDay == null) return null;
  // v114: grams are counted in mg, so "0.3 g daily" meets the same mg limits as "300 mg daily".
  return med.strengthValue * med.dosesPerDay * (med.strengthUnit === "g" ? 1000 : 1);
}

/**
 * Pair prior-to-admission, optional hospital, and discharge lists.
 * Same ingredient matches first. A same-class replacement
 * (apixaban to warfarin, melatonin to a new sleep medicine,
 * losartan to valsartan) is "switched".
 * An empty hospital list keeps the two-list comparison.
 */


function listLabel(meds) {
  return meds.map(lineLabel).join("; ");
}

function diffMeds(a, b) {
  if (!a || !b) return [];
  const diffs = [];
  const sa = strengthKey(a);
  const sb = strengthKey(b);
  if (sa && sb && sa !== sb) diffs.push("dose");
  else if ((sa && !sb) || (!sa && sb)) diffs.push("dose");
  if ((a.frequencyCode || "") !== (b.frequencyCode || "")) {
    if (a.frequencyCode || b.frequencyCode) diffs.push("frequency");
  }
  if (a.route && b.route && a.route !== b.route) diffs.push("route");
  if (!!a.prn !== !!b.prn) diffs.push("PRN");
  if (!!a.asDirected !== !!b.asDirected) diffs.push("directions");
  if (a.durationDays && b.durationDays && a.durationDays !== b.durationDays) diffs.push("duration");
  return diffs;
}

function drugKey(med) {
  if (!med || med.unparsed) return null;
  if (med.drugId) return `id:${med.drugId}`;
  if (med.name) return `name:${med.name.toLowerCase()}`;
  return null;
}

function withHosp(row) {
  return { hospList: [], ...row };
}

function compareTwo(pta, dc) {
  const ptaLeft = (pta || []).map((m, i) => ({ m, i, used: false }));
  const dcLeft = (dc || []).map((m, i) => ({ m, i, used: false }));
  const rows = [];

  for (const p of ptaLeft) {
    if (!p.m.drugId || p.m.unparsed) continue;
    // v111: one drug can be on a list more than once (tacrolimus 1 mg + 0.5 mg). Pair each line with its own strength first.
    const open = dcLeft.filter((x) => !x.used && x.m.drugId === p.m.drugId);
    const d = open.find((x) => strengthKey(x.m) === strengthKey(p.m) && (x.m.frequencyCode || "") === (p.m.frequencyCode || ""))
      || open.find((x) => strengthKey(x.m) === strengthKey(p.m))
      || open[0];
    if (!d) continue;
    p.used = true;
    d.used = true;
    const diffs = diffMeds(p.m, d.m);
    const status = diffs.length ? "changed" : "continued";
    rows.push(withHosp({
      status,
      ptaList: [p.m],
      dcList: [d.m],
      summary: status === "continued" || lineLabel(p.m) === lineLabel(d.m) ? lineLabel(d.m) : `${lineLabel(p.m)} → ${lineLabel(d.m)}`,
      diffs,
    }));
  }

  for (const p of ptaLeft) {
    if (p.used || p.m.drugId || p.m.unparsed || !p.m.name) continue;
    const d = dcLeft.find((x) => !x.used && !x.m.drugId && !x.m.unparsed && x.m.name && x.m.name.toLowerCase() === p.m.name.toLowerCase());
    if (!d) continue;
    p.used = true;
    d.used = true;
    const diffs = diffMeds(p.m, d.m);
    const status = diffs.length ? "changed" : "continued";
    rows.push(withHosp({
      status,
      ptaList: [p.m],
      dcList: [d.m],
      summary: status === "continued" || lineLabel(p.m) === lineLabel(d.m) ? lineLabel(d.m) : `${lineLabel(p.m)} → ${lineLabel(d.m)}`,
      diffs,
    }));
  }

  const groups = new Map();
  function bucket(item, side) {
    const key = switchKey(item.m);
    if (!key) return;
    if (!groups.has(key)) groups.set(key, { pta: [], dc: [] });
    groups.get(key)[side].push(item);
  }
  for (const p of ptaLeft) if (!p.used) bucket(p, "pta");
  for (const d of dcLeft) if (!d.used) bucket(d, "dc");

  // v77: a same-class swap is NOT one row. Each drug keeps its own row (stopped / new); the rows share a switchGroup tag.
  let swN = 0;
  for (const group of groups.values()) {
    if (!group.pta.length || !group.dc.length) continue;
    swN += 1;
    for (const p of group.pta) p.sw = { id: `sw${swN}`, seq: p.i };
    for (const d of group.dc) d.sw = { id: `sw${swN}`, seq: 1000 + d.i };
  }
  const swInfo = (x) => (x.sw ? { switchGroup: x.sw.id, switchSeq: x.sw.seq } : {});

  for (const p of ptaLeft) {
    if (p.used) continue;
    rows.push(withHosp({
      status: p.m.unparsed ? "unparsed" : "omitted",
      ptaList: [p.m],
      dcList: [],
      summary: p.m.raw,
      diffs: [],
      ...swInfo(p),
    }));
  }
  for (const d of dcLeft) {
    if (d.used) continue;
    rows.push(withHosp({
      status: d.m.unparsed ? "unparsed" : "new",
      ptaList: [],
      dcList: [d.m],
      summary: d.m.raw,
      diffs: [],
      ...swInfo(d),
    }));
  }

  const rank = { switched: 0, changed: 1, omitted: 2, new: 3, unparsed: 4, continued: 5 };
  rows.sort((a, b) => {
    const d = (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
    if (d) return d;
    const ai = a.ptaList[0] ? pta.indexOf(a.ptaList[0]) : 1000 + dc.indexOf(a.dcList[0]);
    const bi = b.ptaList[0] ? pta.indexOf(b.ptaList[0]) : 1000 + dc.indexOf(b.dcList[0]);
    return ai - bi;
  });
  return rows;
}

function blankRow() {
  return { ptaList: [], hospList: [], dcList: [], diffs: [], status: "", summary: "" };
}

function sidesOf(row) {
  let n = 0;
  if (row.ptaList.length) n += 1;
  if (row.hospList.length) n += 1;
  if (row.dcList.length) n += 1;
  return n;
}

function stableRow(row) {
  const p = row.ptaList.find((m) => drugKey(m));
  const d = row.dcList.find((m) => drugKey(m));
  return !!(p && d && drugKey(p) === drugKey(d));
}

function summarize(row) {
  if (row.status === "continued") {
    const meds = row.dcList.length ? row.dcList : row.hospList;
    return listLabel(meds);
  }
  if (row.status === "inpatient") return listLabel(row.hospList);
  if (row.status === "omitted") return row.ptaList[0] ? row.ptaList[0].raw : listLabel(row.ptaList);
  if (row.status === "new" && !row.hospList.length) return row.dcList[0] ? row.dcList[0].raw : listLabel(row.dcList);
  if (row.status === "unparsed") {
    const med = row.ptaList[0] || row.hospList[0] || row.dcList[0];
    return med ? med.raw : "";
  }
  const parts = [];
  if (row.ptaList.length) parts.push(listLabel(row.ptaList));
  if (row.hospList.length) parts.push(listLabel(row.hospList));
  if (row.dcList.length) parts.push(listLabel(row.dcList));
  return parts.join(" → ");
}

function finalize(row) {
  const all = row.ptaList.concat(row.hospList, row.dcList);
  if (all.length && all.every((m) => m.unparsed)) {
    row.status = "unparsed";
    row.diffs = [];
    row.summary = summarize(row);
    return row;
  }
  const ids = new Set(all.map(drugKey).filter(Boolean));
  const p = row.ptaList.find((m) => !m.unparsed);
  const d = row.dcList.find((m) => !m.unparsed);
  const h = row.hospList.find((m) => !m.unparsed && !m.held) || row.hospList.find((m) => !m.unparsed);
  let diffs = [];
  if (ids.size === 1 && p && d) diffs = diffMeds(p, d);
  else if (ids.size === 1 && !p && h && d) diffs = diffMeds(h, d);
  else if (ids.size === 1 && p && h && !d) diffs = diffMeds(p, h);
  else if (ids.size > 1) diffs = ["class"];
  row.diffs = diffs;
  if (ids.size > 1) row.status = "switched";
  else if (row.dcList.length && row.ptaList.length) row.status = diffs.length ? "changed" : "continued";
  else if (row.dcList.length && row.hospList.length && diffs.length) row.status = "changed";
  else if (row.dcList.length) row.status = "new";
  else if (row.ptaList.length) row.status = "omitted";
  else row.status = "inpatient";
  row.summary = summarize(row);
  return row;
}

function compareThree(pta, dc, hosp) {
  const buckets = new Map();
  const loose = [];
  function place(med, side) {
    if (med.unparsed) {
      const row = blankRow();
      row[side].push(med);
      loose.push(finalize(row));
      return;
    }
    const key = drugKey(med);
    if (!key) {
      const row = blankRow();
      row[side].push(med);
      loose.push(finalize(row));
      return;
    }
    if (!buckets.has(key)) buckets.set(key, blankRow());
    buckets.get(key)[side].push(med);
  }
  for (const med of pta || []) place(med, "ptaList");
  for (const med of hosp || []) place(med, "hospList");
  for (const med of dc || []) place(med, "dcList");

  let rows = [...buckets.values()].map((row) => finalize({ ...row }));

  const groups = new Map();
  const kept = [];
  let swN = 0;
  for (const row of rows) {
    const med = row.ptaList.concat(row.hospList, row.dcList).find((item) => switchKey(item));
    const key = med ? switchKey(med) : null;
    if (!key || stableRow(row)) {
      kept.push(row);
      continue;
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  for (const group of groups.values()) {
    const span = group.reduce((n, row) => Math.max(n, sidesOf(row)), 0);
    const multiSide = new Set();
    for (const row of group) {
      if (row.ptaList.length) multiSide.add("p");
      if (row.hospList.length) multiSide.add("h");
      if (row.dcList.length) multiSide.add("d");
    }
    if (group.length > 1 && multiSide.size >= 2) {
      // v77: keep one row per drug; tag them as a same-class swap instead of merging them into one "continued" row.
      swN += 1;
      for (const row of group) {
        row.switchGroup = `sw${swN}`;
        row.switchSeq = rows.indexOf(row);
      }
      kept.push(...group);
    } else if (group.length > 1 && span < 2) {
      kept.push(...group);
    } else {
      kept.push(...group);
    }
  }
  rows = kept.concat(loose);

  const rank = { switched: 0, changed: 1, omitted: 2, new: 3, inpatient: 4, unparsed: 5, continued: 6 };
  function indexOf(row) {
    const med = row.ptaList[0] || row.hospList[0] || row.dcList[0];
    if (!med) return 9999;
    const pi = (pta || []).indexOf(med);
    if (pi >= 0) return pi;
    const hi = (hosp || []).indexOf(med);
    if (hi >= 0) return 1000 + hi;
    const di = (dc || []).indexOf(med);
    return 2000 + (di < 0 ? 999 : di);
  }
  rows.sort((a, b) => {
    const d = (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
    if (d) return d;
    return indexOf(a) - indexOf(b);
  });
  return rows;
}

/**
 * @param {object[]} pta
 * @param {object[]} dc
 * @param {object[]} [hosp] inpatient orders. Omit or pass [] for two-list mode.
 */
function compareLists(pta, dc, hosp) {
  if (!hosp || !hosp.length) return compareTwo(pta, dc);
  return compareThree(pta, dc, hosp);
}

// v77: rows that belong to a same-class swap carry a switchGroup tag.
function isSwitchIn(row) {
  return !!(row && row.switchGroup && (row.dcList || []).length);
}

// The merged "switched" pseudo-row for each swap group. Used only by rules/notes that reason about the swap as a whole.
function switchedRows(rows) {
  const groups = new Map();
  for (const row of rows || []) {
    if (!row.switchGroup) continue;
    if (!groups.has(row.switchGroup)) groups.set(row.switchGroup, []);
    groups.get(row.switchGroup).push(row);
  }
  const out = [];
  for (const [id, members] of groups) {
    members.sort((a, b) => (a.switchSeq || 0) - (b.switchSeq || 0));
    const merged = blankRow();
    for (const row of members) {
      merged.ptaList.push(...row.ptaList);
      merged.hospList.push(...(row.hospList || []));
      merged.dcList.push(...row.dcList);
    }
    merged.switchGroup = id;
    out.push(finalize(merged));
  }
  return out;
}

// The pre-v77 row list (same-class swaps merged into one "switched" row). Rules written against that shape read this;
// the Review list and the cards read the per-drug rows.
function legacyRows(rows, pta, hosp, dc) {
  if (!(rows || []).some((r) => r.switchGroup)) return rows;
  const rank = { switched: 0, changed: 1, omitted: 2, new: 3, inpatient: 4, unparsed: 5, continued: 6 };
  const idx = (row) => {
    const med = row.ptaList[0] || (row.hospList || [])[0] || row.dcList[0];
    if (!med) return 9999;
    const pi = (pta || []).indexOf(med);
    if (pi >= 0) return pi;
    const hi = (hosp || []).indexOf(med);
    if (hi >= 0) return 1000 + hi;
    const di = (dc || []).indexOf(med);
    return 2000 + (di < 0 ? 999 : di);
  };
  const out = rows.filter((r) => !r.switchGroup).concat(switchedRows(rows));
  out.sort((a, b) => {
    const d = (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
    if (d) return d;
    return idx(a) - idx(b);
  });
  return out;
}

/**
 * Structured problem checklist. Each phrase is the same text a typed problem
 * list would contain, so the existing disease checks see one merged string.
 */

const PROBLEM_GROUPS = [
  {
    id: "cardiac",
    label: "Cardiac",
    items: [
      { id: "hf", label: "HF/CHF (HFrEF/HFpEF)", text: "heart failure" },
      { id: "htn", label: "Hypertension", text: "hypertension" },
      { id: "cad", label: "CAD (chronic / stable)", text: "CAD" },
      { id: "acs", label: "ACS / MI / PCI / stent within 12 months", text: "coronary event within 12 months", signalOnly: true },
      { id: "afib", label: "Atrial fibrillation / flutter", text: "atrial fibrillation" },
      { id: "vte", label: "VTE / DVT / PE", text: "VTE" },
      { id: "stroke", label: "Stroke / TIA", text: "stroke" },
      { id: "pad", label: "Peripheral artery disease", text: "PAD" },
      { id: "lipid", label: "Hyperlipidemia", text: "hyperlipidemia" },
      { id: "valve", label: "Mechanical heart valve", text: "mechanical heart valve" },
    ],
  },
  {
    id: "renal",
    label: "Renal",
    items: [
      { id: "ckd", label: "CKD", text: "CKD" },
      { id: "ckd3a", label: "CKD stage 3a", text: "CKD stage 3a" },
      { id: "ckd3b", label: "CKD stage 3b", text: "CKD stage 3b" },
      { id: "ckd4", label: "CKD stage 4", text: "CKD stage 4" },
      { id: "ckd5", label: "CKD stage 5", text: "CKD stage 5" },
      { id: "aki", label: "AKI", text: "acute kidney injury" },
      { id: "esrd", label: "ESRD / dialysis", text: "ESRD" },
      { id: "hyperk", label: "Hyperkalemia", text: "hyperkalemia" },
      { id: "hypona", label: "Hyponatremia", text: "hyponatremia" },
      { id: "hypomg", label: "Hypomagnesemia", text: "hypomagnesemia" },
    ],
  },
  {
    id: "endo",
    label: "Endocrine",
    items: [
      { id: "dm2", label: "Type 2 diabetes", text: "type 2 diabetes" },
      { id: "dm1", label: "Type 1 diabetes", text: "type 1 diabetes" },
      { id: "hypothyroid", label: "Hypothyroidism", text: "hypothyroidism" },
      { id: "hyperthyroid", label: "Hyperthyroidism", text: "hyperthyroidism" },
      { id: "osteoporosis", label: "Osteoporosis", text: "osteoporosis" },
    ],
  },
  {
    id: "pulm",
    label: "Pulmonary",
    items: [
      { id: "copd", label: "COPD", text: "COPD" },
      { id: "asthma", label: "Asthma", text: "asthma" },
      { id: "pneumonia", label: "Pneumonia", text: "pneumonia" },
      { id: "osa", label: "OSA", text: "OSA" },
      { id: "pah", label: "Pulmonary hypertension", text: "pulmonary hypertension" },
    ],
  },
  {
    id: "gi",
    label: "GI and liver",
    items: [
      { id: "cirrhosis", label: "Cirrhosis", text: "cirrhosis" },
      { id: "gerd", label: "GERD", text: "GERD" },
      { id: "gib", label: "PUD / GI bleed history", text: "GI bleed" },
      { id: "cdiff", label: "C. diff history", text: "C. diff" },
      { id: "he", label: "Hepatic encephalopathy", text: "hepatic encephalopathy" },
    ],
  },
  {
    id: "neuro",
    label: "Neuro and psych",
    items: [
      { id: "dementia", label: "Dementia", text: "dementia" },
      { id: "delirium", label: "Delirium", text: "delirium" },
      { id: "parkinson", label: "Parkinson disease", text: "Parkinson disease" },
      { id: "seizure", label: "Seizure disorder", text: "seizure disorder" },
      { id: "depression", label: "Depression", text: "depression" },
      { id: "anxiety", label: "Anxiety", text: "anxiety" },
      { id: "bipolar", label: "Bipolar disorder", text: "bipolar disorder" },
      { id: "schizophrenia", label: "Schizophrenia", text: "schizophrenia" },
      { id: "insomnia", label: "Insomnia", text: "insomnia" },
      { id: "aud", label: "Alcohol use disorder", text: "alcohol use disorder" },
      { id: "oud", label: "Opioid use disorder", text: "opioid use disorder" },
    ],
  },
  {
    id: "infection",
    label: "Infection and course length",
    items: [
      { id: "uti", label: "UTI / pyelonephritis", text: "UTI or pyelonephritis" },
      { id: "cellulitis", label: "Cellulitis / skin infection", text: "cellulitis" },
      { id: "deepinf", label: "Bacteremia / osteomyelitis / endocarditis / abscess (long course)", text: "deep or bloodstream infection" },
    ],
  },
  {
    id: "typed",
    label: "Recognized when typed",
    typedOnly: true,
    items: [
      { id: "hypoglycemia", label: "Hypoglycemia history", text: "hypoglycemia" },
      { id: "obesity", label: "Obesity / bariatric surgery", text: "obesity" },
      { id: "bariatric", label: "Bariatric surgery", text: "bariatric surgery" },
      { id: "neuropathy", label: "Peripheral neuropathy", text: "neuropathy" },
      { id: "constipation", label: "Constipation", text: "constipation" },
      { id: "barrett", label: "Barrett's / severe esophagitis", text: "Barrett's esophagus" },
      { id: "rheum", label: "PMR / lupus / vasculitis", text: "rheumatologic disease on steroids" },
      { id: "hbv", label: "Hepatitis B", text: "hepatitis B" },
      { id: "hcv", label: "Hepatitis C", text: "hepatitis C" },
      { id: "neutropenia", label: "Neutropenia", text: "neutropenia" },
      { id: "breastfeeding", label: "Breastfeeding", text: "breastfeeding" },
      { id: "frailty", label: "Frailty", text: "frailty" },
      { id: "rhabdo", label: "Rhabdomyolysis", text: "rhabdomyolysis" },
      { id: "hypokalemia", label: "Hypokalemia", text: "hypokalemia" },
      { id: "comfort", label: "Hospice / comfort care", text: "comfort care" },
    ],
  },
  {
    id: "other",
    label: "Other",
    items: [
      { id: "dysphagia", label: "Dysphagia / tube feeding", text: "dysphagia or tube feeding" },
      { id: "orthostasis", label: "Orthostatic hypotension / syncope / bradycardia", text: "orthostatic hypotension, syncope, or bradycardia" },
      { id: "adrenal", label: "Adrenal insufficiency", text: "adrenal insufficiency" },
      { id: "falls", label: "Falls risk", text: "falls" },
      { id: "bph", label: "BPH / urinary retention", text: "urinary retention" },
      { id: "gout", label: "Gout", text: "gout" },
      { id: "ra", label: "Rheumatoid arthritis", text: "rheumatoid arthritis" },
      { id: "pain", label: "Chronic pain", text: "chronic pain" },
      { id: "cancer", label: "Cancer / active chemotherapy", text: "cancer" },
      { id: "hiv", label: "HIV", text: "HIV" },
      { id: "anemia", label: "Anemia", text: "anemia" },
      { id: "thrombocytopenia", label: "Thrombocytopenia", text: "thrombocytopenia" },
      { id: "qt", label: "QT prolongation history", text: "QT prolongation" },
      { id: "pregnancy", label: "Pregnancy", text: "pregnancy" },
      { id: "transplant", label: "Transplant / immunosuppressed", text: "transplant" },
      { id: "myasthenia", label: "Myasthenia gravis", text: "myasthenia gravis" },
      { id: "tobacco", label: "Tobacco use", text: "tobacco use" },
      { id: "substance", label: "Other substance use", text: "other substance use" },
      { id: "incontinence", label: "Urinary incontinence", text: "urinary incontinence" },
      { id: "sensory", label: "Hearing or vision impairment", text: "hearing or vision impairment" },
    ],
  },
];

const BY_ID = new Map();
for (const group of PROBLEM_GROUPS) {
  for (const item of group.items) BY_ID.set(item.id, item);
}

function problemList() {
  return PROBLEM_GROUPS.flatMap((group) => group.items);
}

function problemPhrase(id) {
  const item = BY_ID.get(id);
  return item ? item.text : "";
}

const SYNONYMS = {
  hf: ["chf", "hf", "hfref", "hfpef", "hfrecef", "hfimpef", "heart failure", "congestive heart failure"],
  htn: ["htn", "hypertension", "high blood pressure"],
  cad: ["nstemi", "stemi", "coronary stent", "s/p pci", "ischemic heart disease", "cad", "mi", "myocardial infarction", "coronary artery disease"],
  afib: ["af", "afib", "a-fib", "a fib", "atrial fibrillation", "atrial flutter"],
  vte: ["vte", "dvt", "pe", "pulmonary embolism", "deep vein thrombosis"],
  stroke: ["stroke", "tia", "cva"],
  pad: ["pad", "peripheral artery disease"],
  lipid: ["hyperlipidemia", "dyslipidemia", "high cholesterol"],
  ckd: ["ckd", "kidney", "chronic kidney", "chronic kidney disease"],
  ckd3a: ["ckd stage 3a", "stage 3a", "ckd 3a"],
  ckd3b: ["ckd stage 3b", "stage 3b", "ckd 3b"],
  ckd4: ["ckd stage 4", "stage 4 ckd", "ckd 4"],
  ckd5: ["ckd stage 5", "stage 5 ckd", "ckd 5"],
  valve: ["mechanical heart valve", "mechanical valve", "prosthetic valve"],
  osa: ["osa", "obstructive sleep apnea", "sleep apnea"],
  pah: ["pulmonary hypertension", "pah"],
  he: ["hepatic encephalopathy", "hep encephalopathy"],
  tobacco: ["tobacco", "tobacco use", "smoking", "smoker", "cigarettes"],
  substance: ["other substance use", "substance use"],
  incontinence: ["urinary incontinence", "incontinence"],
  sensory: ["hearing loss", "deaf", "blindness", "legally blind", "macular degeneration", "hearing impairment", "vision impairment", "hearing or vision impairment", "low vision", "hard of hearing"],
  aki: ["aki", "acute kidney injury", "acute renal failure", "acute on chronic kidney injury"],
  esrd: ["eskd", "peritoneal dialysis", "end-stage renal disease", "esrd", "dialysis", "hemodialysis", "hd"],
  hyperk: ["elevated potassium", "hyperkalemia", "high potassium"],
  hypona: ["low sodium", "siadh", "hyponatremia"],
  hypomg: ["hypomagnesemia", "low magnesium"],
  dm2: ["t2dm", "niddm", "diabetes mellitus type 2", "dm", "dm2", "t2dm", "type 2 diabetes", "diabetes"],
  dm1: ["dm1", "t1dm", "type 1 diabetes"],
  hypothyroid: ["hypothyroid", "hypothyroidism"],
  hyperthyroid: ["hyperthyroid", "hyperthyroidism"],
  osteoporosis: ["fragility fracture", "osteoporotic fracture", "vertebral compression fracture", "osteoporosis"],
  copd: ["emphysema", "chronic bronchitis", "copd exacerbation", "copd"],
  asthma: ["asthma"],
  pneumonia: ["community-acquired pneumonia", "aspiration pneumonia", "hospital-acquired pneumonia", "pneumonia", "cap"],
  cirrhosis: ["cirrhosis"],
  gerd: ["gerd", "reflux"],
  gib: ["upper gi bleed", "lower gi bleed", "ugib", "lgib", "duodenal ulcer", "gastric ulcer", "bleeding ulcer", "gi bleed", "pud", "peptic ulcer"],
  cdiff: ["clostridioides difficile", "clostridium difficile", "c difficile", "c. difficile", "cdi", "c diff", "c. diff", "cdiff"],
  dementia: ["major neurocognitive disorder", "vascular dementia", "lewy body", "dementia", "alzheimer", "alzheimer disease", "alzheimers"],
  delirium: ["delirium"],
  parkinson: ["parkinson", "parkinson's", "parkinson disease"],
  seizure: ["seizures", "seizure", "seizure disorder", "epilepsy"],
  depression: ["depression"],
  anxiety: ["anxiety"],
  bipolar: ["bipolar", "bipolar disorder"],
  schizophrenia: ["schizophrenia"],
  insomnia: ["insomnia"],
  aud: ["alcohol withdrawal", "alcohol abuse", "alcohol dependence", "alcoholism", "etoh abuse", "etoh use disorder", "etoh withdrawal", "delirium tremens", "alcohol use disorder", "aud"],
  oud: ["oud", "opioid use disorder"],
  falls: ["hip fracture", "fragility fracture", "mechanical fall", "frequent falls", "fall", "falls", "fall risk", "falls risk"],
  bph: ["benign prostatic hyperplasia", "enlarged prostate", "bph", "urinary retention"],
  gout: ["gout"],
  ra: ["ra", "rheumatoid arthritis"],
  pain: ["chronic back pain", "fibromyalgia", "chronic pain"],
  cancer: ["malignancy", "metastatic", "carcinoma", "lymphoma", "leukemia", "myeloma", "cancer", "chemotherapy", "chemo"],
  hiv: ["hiv", "aids"],
  anemia: ["iron deficiency", "iron deficiency anemia", "anemia"],
  thrombocytopenia: ["thrombocytopenia"],
  qt: ["prolonged qt", "prolonged qtc", "qtc prolongation", "long qtc", "torsades", "qt prolongation", "long qt"],
  pregnancy: ["pregnancy", "pregnant"],
  transplant: ["kidney transplant", "renal transplant", "liver transplant", "heart transplant", "lung transplant", "s/p transplant", "transplant", "immunosuppressed"],
  myasthenia: ["myasthenia", "myasthenia gravis"],
  uti: ["uti", "urinary tract infection", "pyelonephritis", "pyelo", "cystitis", "urosepsis", "cauti", "complicated uti"],
  cellulitis: ["cellulitis", "ssti", "skin and soft tissue infection", "erysipelas", "wound infection"],
  deepinf: ["bacteremia", "osteomyelitis", "endocarditis", "septic arthritis", "abscess", "empyema", "diabetic foot infection", "prosthetic joint infection", "meningitis"],
  dysphagia: ["dysphagia", "tube feeding", "tube feeds", "enteral feeding", "g-tube", "g tube", "peg tube", "peg", "ng tube", "j-tube", "dobhoff", "npo", "pureed diet", "aspiration risk"],
  orthostasis: ["orthostatic hypotension", "orthostasis", "orthostatic", "syncope", "presyncope", "bradycardia", "sick sinus", "symptomatic hypotension"],
  adrenal: ["adrenal insufficiency", "addison", "addison's", "secondary adrenal insufficiency", "hpa axis suppression"],
  hypoglycemia: ["hypoglycemia", "hypoglycemic episode", "low blood sugar"],
  obesity: ["obesity", "morbid obesity", "severe obesity", "class 3 obesity", "bmi 40", "bmi 41", "bmi 42", "bmi 43", "bmi 44", "bmi 45", "bmi 50"],
  bariatric: ["bariatric", "gastric bypass", "roux-en-y", "rygb", "sleeve gastrectomy", "gastric sleeve", "lap band"],
  neuropathy: ["peripheral neuropathy", "diabetic neuropathy", "neuropathic pain", "postherpetic neuralgia", "neuropathy"],
  constipation: ["constipation", "opioid-induced constipation", "chronic constipation"],
  barrett: ["barrett", "barrett's", "barrett esophagus", "erosive esophagitis", "severe esophagitis", "esophageal stricture"],
  rheum: ["polymyalgia rheumatica", "pmr", "lupus", "sle", "vasculitis", "giant cell arteritis", "sarcoidosis", "inflammatory arthritis"],
  hbv: ["hepatitis b", "hbv", "chronic hepatitis b", "hbsag positive"],
  hcv: ["hepatitis c", "hcv"],
  neutropenia: ["neutropenia", "neutropenic", "low anc"],
  breastfeeding: ["breastfeeding", "breast-feeding", "lactating", "lactation", "nursing mother"],
  frailty: ["frailty", "frail"],
  rhabdo: ["rhabdomyolysis", "rhabdo"],
  hypokalemia: ["hypokalemia", "low potassium"],
  comfort: ["hospice", "comfort care", "comfort measures", "end of life", "end-of-life"],
};

function escapeReg(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeKey(line) {
  return String(line || "").trim().toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
}

function phrasesFor(id) {
  const item = BY_ID.get(id);
  if (!item) return [];
  const all = [item.text, item.label, ...(SYNONYMS[id] || [])];
  return [...new Set(all.map((phrase) => String(phrase).trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
}

function negationSource() {
  const phrases = [];
  for (const item of problemList()) phrases.push(...phrasesFor(item.id).map((phrase) => ({ id: item.id, phrase })));
  phrases.sort((a, b) => b.phrase.length - a.phrase.length);
  return phrases;
}

const EXTRA_NEGATION = [
  { id: "pregnancy", source: "\\b(?:not\\s+pregnant|negative\\s+pregnancy\\s+test)\\b", display: "no pregnancy" },
  { id: "tobacco", source: "\\b(?:never\\s+smoker|quit\\s+smoking|former\\s+smoker)\\b", display: "no tobacco use" },
];

function absentPattern(phrase, flags) {
  const body = escapeReg(phrase);
  const cue = "no(?:\\s+(?:known|evidence of|history of|acute))?|not|denies|without|w\\/o|r\\/o|ruled out|negative for";
  return new RegExp(`\\b(?:${cue})(?:\\s+(?:have|has|had))?\\s+(${body})\\b`, flags);
}

function resolvedHistoryPattern(phrase, flags) {
  const body = escapeReg(phrase);
  return new RegExp(`\\b(?:h\\/o\\s+|history of\\s+)?(${body})\\s+resolved\\b`, flags);
}

function ruledOutAfterPattern(phrase, flags) {
  const body = escapeReg(phrase);
  return new RegExp(`\\b(${body})\\s+ruled out\\b`, flags);
}

function isHeartFailurePhrase(phrase) {
  return /^(?:chf|hf|hfref|hfpef|hfmref|hfrecef|hfimpef|heart failure|congestive heart failure)$/i.test(String(phrase || "").trim());
}

function idsMatching(text, patternFor) {
  const found = new Set();
  const src = String(text || "");
  for (const extra of EXTRA_NEGATION) {
    if (new RegExp(extra.source, "i").test(src)) found.add(extra.id);
  }
  for (const item of problemList()) {
    for (const phrase of phrasesFor(item.id)) {
      if (patternFor(phrase).test(src)) {
        found.add(item.id);
        break;
      }
    }
  }
  return found;
}

function absentProblemIds(text) {
  return idsMatching(text, (phrase) => absentPattern(phrase, "i"));
}

function negatedProblemIds(text) {
  const found = absentProblemIds(text);
  const src = String(text || "");
  for (const item of problemList()) {
    if (item.id === "hf") continue;
    for (const phrase of phrasesFor(item.id)) {
      if (resolvedHistoryPattern(phrase, "i").test(src) || ruledOutAfterPattern(phrase, "i").test(src)) {
        found.add(item.id);
        break;
      }
    }
  }
  for (const phrase of phrasesFor("hf")) {
    if (ruledOutAfterPattern(phrase, "i").test(src)) {
      found.add("hf");
      break;
    }
  }
  return found;
}

function neutralizeNegations(text) {
  let s = String(text || "");
  for (const extra of EXTRA_NEGATION) s = s.replace(new RegExp(extra.source, "gi"), "");
  for (const { phrase } of negationSource()) {
    const body = escapeReg(phrase);
    if (!isHeartFailurePhrase(phrase)) s = s.replace(resolvedHistoryPattern(phrase, "gi"), "");
    s = s.replace(ruledOutAfterPattern(phrase, "gi"), "");
    s = s.replace(new RegExp(`\\bh\\/o\\s+${body}\\s+\\((?:resolved|ruled out)\\)`, "gi"), "");
    s = s.replace(absentPattern(phrase, "gi"), "");
  }
  return s;
}

function presentProblems(text) {
  let s = String(text || "");
  for (const extra of EXTRA_NEGATION) s = s.replace(new RegExp(extra.source, "gi"), extra.display);
  for (const { phrase } of negationSource()) {
    s = s.replace(absentPattern(phrase, "gi"), (match, found) => `${match.slice(0, match.length - found.length)}${found}`);
  }
  return displayProblems(s);
}

function displayProblems(text) {
  return String(text || "")
    .replace(/\[negated\]/gi, "")
    .split(/\n+/)
    .map((line) => line.replace(/\s{2,}/g, " ").replace(/^[\s,;]+|[\s,;]+$/g, "").trim())
    .filter(Boolean)
    .join("\n");
}

function contradictionIds(ids, otherText) {
  const negated = absentProblemIds(otherText);
  const out = [];
  const seen = new Set();
  for (const id of ids || []) {
    if (seen.has(id) || !negated.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function foldSearch(text) {
  return String(text || "").toLowerCase().replace(/[’‘ʼ]/g, "'").replace(/'/g, "");
}

function problemMatches(item, query) {
  const q = foldSearch(query).trim();
  if (!q || !item) return !q;
  const blob = foldSearch([item.label, item.text, ...(SYNONYMS[item.id] || [])].join(" "));
  const re = new RegExp(`(?:^|[^a-z0-9])${escapeReg(q)}`);
  return re.test(` ${blob}`);
}

function problemOn(patient, id) {
  if (!patient || !id) return false;
  if (negatedProblemIds(patient.problemOther || "").has(id)) return false;
  if ((patient.problemIds || []).includes(id)) return true;
  const text = String(patient.problems || "");
  return phrasesFor(id).some((phrase) => new RegExp(`\\b${escapeReg(phrase)}\\b`, "i").test(text));
}

const CKD_STAGES = [
  ["ckd5", { id: "ckd5", egfr: 10, label: "CKD stage 5", range: "under 15", max: 15 }],
  ["ckd4", { id: "ckd4", egfr: 22, label: "CKD stage 4", range: "15–29", max: 29 }],
  ["ckd3b", { id: "ckd3b", egfr: 37, label: "CKD stage 3b", range: "30–44", max: 44 }],
  ["ckd3a", { id: "ckd3a", egfr: 52, label: "CKD stage 3a", range: "45–59", max: 59 }],
];

function ckdStage(patient) {
  for (const [id, info] of CKD_STAGES) {
    if (problemOn(patient, id)) return info;
  }
  return null;
}

function mergeProblems(ids, otherText) {
  const negated = negatedProblemIds(otherText);
  const selected = [];
  const seenIds = new Set();
  for (const id of ids || []) {
    if (seenIds.has(id) || !BY_ID.has(id)) continue;
    seenIds.add(id);
    selected.push(id);
  }
  const synonymKeys = new Set();
  for (const id of selected) {
    for (const phrase of phrasesFor(id)) synonymKeys.add(normalizeKey(phrase));
  }
  const otherLines = String(otherText || "").split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const out = [];
  const seen = new Set();
  function add(line) {
    const key = normalizeKey(line);
    if (!key || key === "negated" || seen.has(key)) return;
    seen.add(key);
    out.push(line.trim());
  }
  const folded = new Set(selected);
  for (const line of otherLines) {
    const exact = problemList().find((item) => phrasesFor(item.id).some((phrase) => normalizeKey(phrase) === normalizeKey(line)));
    if (exact) {
      if (negated.has(exact.id) || folded.has(exact.id)) continue;
      folded.add(exact.id);
      add(line);
      continue;
    }
    if (synonymKeys.has(normalizeKey(line))) continue;
    const cleaned = presentProblems(line);
    if (!cleaned || /\[negated\]/i.test(cleaned)) continue;
    add(cleaned);
  }
  for (const id of selected) {
    if (negated.has(id)) continue;
    const phrase = BY_ID.get(id).text;
    const present = out.some((line) => new RegExp(`\\b${escapeReg(phrase)}\\b`, "i").test(line));
    if (!present) add(phrase);
  }
  return out.join("\n");
}

/**
 * Problems a medicine implies. The app suggests a chip. It never adds the problem.
 */


const IMPLIED = [
  { id: "dm2", label: "Type 2 diabetes", test: (med) => hasClass(med, "insulin") || hasClass(med, "sglt2") || hasClass(med, "glp1") || med.drugId === "metformin" },
  { id: "parkinson", label: "Parkinson disease", test: (med) => med.drugId === "carbidopa-levodopa" },
  { id: "dementia", label: "Dementia", test: (med) => ["donepezil", "rivastigmine", "galantamine", "memantine"].includes(med.drugId) },
  { id: "transplant", label: "Transplant / immunosuppressed", test: (med) => ["tacrolimus", "cyclosporine", "mycophenolate"].includes(med.drugId) },
  { id: "hypothyroid", label: "Hypothyroidism", test: (med) => med.drugId === "levothyroxine" },
];

function impliedProblems(meds, patient = {}) {
  const out = [];
  const seen = new Set();
  for (const item of IMPLIED) {
    if (seen.has(item.id) || problemOn(patient, item.id)) continue;
    const hit = (meds || []).find((med) => med && !med.unparsed && item.test(med));
    if (!hit) continue;
    seen.add(item.id);
    out.push({ id: item.id, label: item.label, because: hit.label || hit.drugId });
  }
  return out;
}

/**
 * Additional deterministic discharge checks.
 * Doses are labeled maxima or contraindications. Anything indication-specific is CLARIFY, not a made-up milligram.
 */


const WARFARIN_STRONG = ["smx-tmp", "metronidazole", "fluconazole", "amiodarone", "clarithromycin", "voriconazole", "miconazole"];
const WARFARIN_MODERATE = ["ciprofloxacin", "levofloxacin", "moxifloxacin", "erythromycin", "doxycycline", "azithromycin"];
const PPI_CLOPIDOGREL = new Set(["omeprazole", "esomeprazole"]);

function names(meds) {
  return meds.map((med) => lineLabel(med)).join("; ");
}

function kBand(k) {
  if (k == null) return "";
  if (k >= 6) return "severe";
  if (k >= 5.5) return "marked";
  if (k > 5) return "above 5";
  if (k < 3.5) return "low";
  return "";
}

function mcgDose(med) {
  if (med.strengthValue == null) return null;
  const unit = String(med.strengthUnit || "").toLowerCase();
  if (unit.startsWith("mcg") || unit === "ug") return med.strengthValue;
  if (unit === "mg" && med.strengthValue > 0 && med.strengthValue <= 2) return Math.round(med.strengthValue * 1000);
  return null;
}

function applyExtraRules({ add, patient, dcMeds, crcl, rows }) {
  const k = patient.k;
  const band = kBand(k);
  addV8Clinical({ add, patient, dcMeds, crcl, rows });

  if (k != null && k > 5) {
    const tier = k >= 6
      ? "Potassium is 6.0 mEq/L or higher. Treat this as severe hyperkalemia, not a routine dose change."
      : k >= 5.5
        ? "Potassium is 5.5 mEq/L or higher. This is a same-day hold, not a watch-and-wait."
        : "Potassium is above 5.0 mEq/L.";
    for (const med of dcMeds.filter((item) => hasClass(item, "potassium"))) {
      add({
        ruleId: "k-high-supplement",
        key: med.drugId || med.label,
        category: "DDI",
        severity: "high",
        drug: lineLabel(med),
        title: `Stop or hold ${med.label} at potassium ${k}`,
        why: `${lineLabel(med)} is on the discharge list. ${tier}`,
        recommendation: "STOP the potassium supplement or write an explicit hold. Do not send a standing KCl dose while potassium is above 5.0.",
        basis: "Per labeling and TCP labs step — potassium chloride is held when serum potassium is above 5.0 mEq/L. A value of 5.5 or 6.0 is a stronger hold, not a different rule.",
        rank: k >= 5.5 ? 0 : 1,
      });
    }
    for (const med of dcMeds.filter((item) => hasClass(item, "acei") || hasClass(item, "arb") || hasClass(item, "arni"))) {
      add({
        ruleId: "k-high-ras",
        key: med.drugId || med.label,
        category: "Dose adjustment",
        severity: k >= 5.5 ? "high" : "moderate",
        drug: lineLabel(med),
        title: `Clarify hold or dose reduction of ${med.label} at potassium ${k}`,
        why: `${lineLabel(med)} can raise potassium. ${tier} This aid does not choose a new milligram dose.${dcMeds.some((item) => (item.drugId === "tacrolimus" || item.drugId === "cyclosporine") && item.route !== "topical" && item.route !== "ophth" && !item.topical) ? ` ${names(dcMeds.filter((item) => (item.drugId === "tacrolimus" || item.drugId === "cyclosporine") && item.route !== "topical" && item.route !== "ophth" && !item.topical))} can also raise potassium.` : ""}`,
        recommendation: "CLARIFY with the prescriber: hold, reduce, or continue with a same-day potassium plan. Do not invent a lower dose.",
        basis: "Per labeling — ACE inhibitors, ARBs, and ARNIs can cause hyperkalemia. TCP labs step: potassium is checked before a RAS agent is continued. Above 5.0 mEq/L the decision is a hold or a reduction, confirmed by the prescriber.",
      });
    }
    for (const med of dcMeds.filter((item) => hasClass(item, "potassium_sparing") && !hasClass(item, "mra"))) {
      add({
        ruleId: "k-high-ksparing",
        key: med.drugId || med.label,
        category: "DDI",
        severity: k >= 5.5 ? "high" : "moderate",
        drug: lineLabel(med),
        title: k >= 5.5 ? `Hold ${med.label}: potassium ${k}` : `Clarify ${med.label} at potassium ${k}`,
        why: `${lineLabel(med)} spares potassium. ${tier}`,
        recommendation: k >= 5.5
          ? "HOLD amiloride or triamterene. Amiloride labeling contraindicates use when potassium is greater than 5.5 mEq/L."
          : "CLARIFY a hold. Do not start or continue a potassium-sparing diuretic while potassium is above 5.0 without a prescriber decision.",
        basis: "Per labeling — amiloride is contraindicated in hyperkalemia (potassium greater than 5.5 mEq/L). Triamterene labeling says not to use it in hyperkalemia. TCP labs step covers potassium-sparing diuretics.",
      });
    }
    for (const med of dcMeds.filter((item) => item.drugId === "smx-tmp")) {
      add({
        ruleId: "k-high-tmp",
        key: med.drugId,
        category: "DDI",
        severity: k >= 5.5 ? "high" : "moderate",
        drug: lineLabel(med),
        title: `Trimethoprim can raise potassium further (${k})`,
        why: `${lineLabel(med)} reduces potassium excretion. ${tier} Whether to stop it depends on the infection, so this is not an automatic stop.`,
        recommendation: "CLARIFY. If the antibiotic must stay, check potassium again and name the date. If another antibiotic covers the infection, prefer that.",
        basis: "Per labeling — trimethoprim can cause hyperkalemia, including in sulfamethoxazole/trimethoprim. Standard guidance is to recheck potassium rather than to invent a renal dose from this interaction alone.",
      });
    }
  }

  if (k != null && k < 3.5) {
    const diuretics = dcMeds.filter((med) => hasClass(med, "loop") || hasClass(med, "thiazide"));
    const supplements = dcMeds.filter((med) => hasClass(med, "potassium"));
    if (diuretics.length && !supplements.length) {
      add({
        ruleId: "k-low-diuretic",
        key: "k-low",
        category: "Omission",
        severity: "moderate",
        drug: "Potassium chloride",
        title: `Potassium is ${k} and a loop or thiazide has no KCl`,
        why: `${names(diuretics)} is ordered and potassium is ${k} mEq/L, below 3.5. No potassium supplement is on the discharge list. A replacement dose is not chosen here.`,
        recommendation: "CLARIFY starting potassium chloride, or START it once the prescriber picks the milliequivalents and the follow-up lab. Do not copy a dose from this aid.",
        basis: "Standard guidance and TCP labs step — loop and thiazide diuretics lower potassium. Serum potassium under 3.5 mEq/L with no replacement needs a prescriber decision. No labeled default milliequivalent dose applies to every patient.",
      });
    }
    for (const med of dcMeds.filter((item) => item.drugId === "digoxin")) {
      add({
        ruleId: "k-low-digoxin",
        key: med.drugId,
        category: "DDI",
        severity: "high",
        drug: lineLabel(med),
        title: `Digoxin with potassium ${k}`,
        why: `${lineLabel(med)} and potassium ${k} mEq/L. Low potassium increases digoxin effect and toxicity. This rule does not change the digoxin dose.`,
        recommendation: "CLARIFY. Replete potassium and ask whether the digoxin dose should be held. Check a level if toxicity is a concern.",
        basis: "Per labeling — digoxin toxicity is more likely with hypokalemia. TCP labs step: potassium matters for digoxin. The dose change, if any, is the prescriber's.",
      });
    }
    const qt = dcMeds.filter((med) => hasClass(med, "qt") || hasClass(med, "qt_high_risk"));
    if (qt.length) {
      add({
        ruleId: "ddi-qt-lowk",
        key: qt.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: qt.map((med) => med.label).join(" + "),
        title: qt.length > 1 ? `${qt.length} QT-prolonging medicines with potassium ${k}` : `QT-prolonging medicine with potassium ${k}`,
        why: `${names(qt)} can prolong QT, and potassium is ${k} mEq/L. Low potassium adds torsades risk.`,
        recommendation: `CLARIFY. Replete potassium${patient.mg == null ? " and check magnesium" : patient.mg < 1.7 ? " and magnesium" : ""}, and ask for a QTc if one is not recent. Do not add a second QT medicine.`,
        basis: "TCP labs step: QT-prolonging drugs need potassium, magnesium, and an ECG. Hypokalemia below 3.5 mEq/L is the usual action threshold.",
      });
    }
  }

  const warfarin = dcMeds.filter((med) => med.drugId === "warfarin");
  if (warfarin.length) {
    const strong = dcMeds.filter((med) => WARFARIN_STRONG.includes(med.drugId));
    const moderate = dcMeds.filter((med) => WARFARIN_MODERATE.includes(med.drugId));
    const hits = strong.concat(moderate);
    if (hits.length) {
      add({
        ruleId: "ddi-warfarin-interact",
        key: hits.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: strong.length ? "high" : "moderate",
        drug: `${warfarin.map((med) => med.label).join(", ")} + ${hits.map((med) => med.label).join(", ")}`,
        title: "Warfarin with an interacting antibiotic or amiodarone or fluconazole",
        why: `${names(warfarin)} is combined with ${names(hits)}. These raise the INR. A new weekly dose is not calculated here.`,
        recommendation: "CLARIFY an INR check within a few days and who will change the warfarin dose. Do not pick a new milligram dose from this aid.",
        basis: "Per labeling — warfarin INR rises with sulfamethoxazole/trimethoprim, metronidazole, fluconazole, amiodarone, clarithromycin, and several other antibiotics. TCP anticoagulation step: name the next INR and who manages the dose.",
      });
    }
  }

  const serotonergic = dcMeds.filter((med) => hasClass(med, "serotonin"));
  const uniqueSero = new Set(serotonergic.map((med) => med.drugId));
  if (uniqueSero.size >= 2) {
    add({
      ruleId: "ddi-serotonin",
      key: [...uniqueSero].sort().join("+"),
      category: "DDI",
      severity: "moderate",
      drug: serotonergic.map((med) => med.label).join(" + "),
      title: "More than one serotonergic medicine",
      why: `${names(serotonergic)} can add serotonin effect (syndrome: agitation, fever, clonus, diarrhea). Two SSRIs are also duplicate therapy.`,
      recommendation: "CLARIFY which agent should remain. Do not discharge two standing serotonergic drugs without a reason.",
      basis: "Per labeling — SSRIs, SNRIs, tramadol, trazodone, and linezolid carry serotonin-syndrome warnings when combined. This is a clarify, not an automatic stop, because one of the drugs may be the intended one.",
    });
  }

  const ace = dcMeds.filter((med) => hasClass(med, "acei"));
  const arb = dcMeds.filter((med) => hasClass(med, "arb"));
  if (ace.length && arb.length) {
    add({
      ruleId: "ddi-ace-arb",
      key: "ace-arb",
      category: "DDI",
      severity: "high",
      drug: `${ace.map((med) => med.label).join(", ")} + ${arb.map((med) => med.label).join(", ")}`,
      title: "ACE inhibitor and ARB are both ordered",
      why: `${names(ace)} plus ${names(arb)} is dual RAS blockade. The combination raises potassium, kidney injury, and hypotension without a routine outcome benefit.`,
      recommendation: "CLARIFY which single RAS agent should remain, then stop the other. Do not discharge both.",
      basis: "Standard guidance — do not combine an ACE inhibitor with an ARB for hypertension or heart failure. ARNI plus ACE inhibitor or ARB is a separate labeled contraindication.",
    });
  }

  const clopi = dcMeds.filter((med) => med.drugId === "clopidogrel");
  const badPpi = dcMeds.filter((med) => PPI_CLOPIDOGREL.has(med.drugId));
  if (clopi.length && badPpi.length) {
    add({
      ruleId: "ddi-clopidogrel-ppi",
      key: badPpi.map((med) => med.drugId).join("+"),
      category: "DDI",
      severity: "high",
      drug: `${clopi[0].label} + ${badPpi.map((med) => med.label).join(", ")}`,
      title: "Clopidogrel with omeprazole or esomeprazole",
      why: `${names(clopi)} and ${names(badPpi)}. Those PPIs reduce clopidogrel activation.`,
      recommendation: "CLARIFY. If a PPI is still needed, labeling points away from omeprazole and esomeprazole. Pantoprazole is the usual alternative. This aid does not switch it automatically.",
      basis: "Per labeling — clopidogrel says to avoid omeprazole and esomeprazole (CYP2C19). The choice of another acid medicine is the prescriber's.",
    });
  }

  const clarith = dcMeds.filter((med) => med.drugId === "clarithromycin");
  if (clarith.length) {
    for (const med of dcMeds.filter((item) => item.drugId === "simvastatin" || item.drugId === "lovastatin")) {
      add({
        ruleId: "ddi-statin-cyp",
        key: med.drugId,
        category: "DDI",
        severity: "high",
        drug: `${med.label} + Clarithromycin`,
        title: `${med.label} is contraindicated with clarithromycin`,
        why: `${lineLabel(med)} with ${lineLabel(clarith[0])}. Strong CYP3A4 inhibition raises statin exposure and rhabdomyolysis risk.`,
        recommendation: "CLARIFY which drug stops. Do not discharge simvastatin or lovastatin together with clarithromycin.",
        basis: "Per labeling — simvastatin and lovastatin are contraindicated with clarithromycin, a strong CYP3A4 inhibitor.",
      });
    }
    for (const med of dcMeds.filter((item) => item.drugId === "atorvastatin")) {
      const over = med.strengthValue != null && med.strengthValue > 20;
      add({
        ruleId: "ddi-statin-cyp",
        key: med.drugId,
        category: "DDI",
        severity: over ? "high" : "moderate",
        drug: `${med.label} + Clarithromycin`,
        title: over ? "Atorvastatin is above 20 mg with clarithromycin" : "Atorvastatin with clarithromycin",
        why: `${lineLabel(med)} with ${lineLabel(clarith[0])}. Atorvastatin labeling caps the dose at 20 mg daily with clarithromycin.`,
        recommendation: over
          ? "CHANGE to 20 mg once daily while clarithromycin is on the list, or stop one of the two."
          : "CLARIFY that the atorvastatin dose is not above 20 mg daily during clarithromycin.",
        suggestedSig: over ? "20 mg once daily" : "",
        basis: "Per labeling — do not exceed atorvastatin 20 mg daily with clarithromycin.",
      });
    }
  }

  const opioids = dcMeds.filter((med) => hasClass(med, "opioid"));
  const benzos = dcMeds.filter((med) => hasClass(med, "benzo"));
  if (opioids.length && benzos.length) {
    add({
      ruleId: "ddi-opioid-benzo",
      key: benzos.map((med) => med.drugId).sort().join("+"),
      category: "DDI",
      severity: "high",
      drug: `${opioids.map((med) => med.label).join(", ")} + ${benzos.map((med) => med.label).join(", ")}`,
      title: "Opioid plus benzodiazepine",
      why: `${names(opioids)} with ${names(benzos)}. The combination raises sedation, respiratory depression, and death.`,
      recommendation: "CLARIFY which one can stop or be limited to the shortest course. Do not add a new benzodiazepine for sleep.",
      basis: "Per labeling — opioid and benzodiazepine labels carry a boxed warning against using them together. Beers Criteria also flag benzodiazepines in older adults.",
    });
  }

  const lithium = dcMeds.filter((med) => med.drugId === "lithium");
  if (lithium.length) {
    const partners = dcMeds.filter((med) => hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "nsaid") || hasClass(med, "thiazide"));
    if (partners.length) {
      add({
        ruleId: "ddi-lithium",
        key: partners.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: `${lithium[0].label} + ${partners.map((med) => med.label).join(", ")}`,
        title: "Lithium with a drug that can raise the level",
        why: `${names(lithium)} with ${names(partners)}. ACE inhibitors, ARBs, NSAIDs, and thiazides reduce lithium clearance.`,
        recommendation: "CLARIFY a lithium level and who checks the next one. Do not change the lithium milligrams from this rule.",
        basis: "Per labeling — lithium levels rise with ACE inhibitors, ARBs, NSAIDs, and thiazide diuretics. The new dose, if any, depends on the level.",
      });
    }
  }

  const mtx = dcMeds.filter((med) => med.drugId === "methotrexate");
  const tmp = dcMeds.filter((med) => med.drugId === "smx-tmp");
  if (mtx.length && tmp.length) {
    add({
      ruleId: "ddi-mtx-tmp",
      key: "mtx-tmp",
      category: "DDI",
      severity: "high",
      drug: `${mtx[0].label} + ${tmp[0].label}`,
      title: "Methotrexate with trimethoprim/sulfamethoxazole",
      why: `${names(mtx)} plus ${names(tmp)} can cause bone-marrow suppression.`,
      recommendation: "CLARIFY. Avoid the combination unless counts are being followed and no alternative antibiotic exists.",
      basis: "Per labeling — methotrexate and trimethoprim (including sulfamethoxazole/trimethoprim) are a marrow-toxicity interaction. This aid does not calculate a methotrexate dose.",
    });
  }

  const nsaids = dcMeds.filter((med) => hasClass(med, "nsaid"));
  const orals = dcMeds.filter((med) => hasClass(med, "anticoagulant") && !hasClass(med, "parenteral_anticoagulant"));
  if (nsaids.length && orals.length) {
    add({
      ruleId: "ddi-nsaid-ac",
      key: nsaids.map((med) => med.drugId).sort().join("+"),
      category: "DDI",
      severity: "high",
      drug: nsaids.map((med) => med.label).join(", "),
      title: "NSAID plus anticoagulant",
      why: `${names(nsaids)} with ${names(orals)} raises bleeding risk.`,
      recommendation: "Stop the NSAID unless a prescriber documents a short, necessary course. Prefer acetaminophen for pain.",
      basis: "Per labeling — NSAIDs increase bleeding with anticoagulants. TCP optimize step: drop a no-longer-needed bleeding risk.",
    });
  }

  const classPairs = [
    ["ppi", "Two PPIs"],
    ["statin", "Two statins"],
    ["ssri", "Two SSRIs"],
    ["benzo", "Two benzodiazepines"],
    ["opioid_long", "Two long-acting opioids"],
  ];
  for (const [className, title] of classPairs) {
    const meds = dcMeds.filter((med) => hasClass(med, className));
    const ids = [...new Set(meds.map((med) => med.drugId).filter(Boolean))];
    if (ids.length < 2) continue;
    add({
      ruleId: "duplicate-class",
      key: `${className}:${ids.sort().join("+")}`,
      category: "Duplication",
      severity: "high",
      drug: meds.map((med) => med.label).join(" + "),
      title,
      why: `${names(meds)} are the same therapeutic class.`,
      recommendation: "Keep one agent unless the prescriber has written why both are required.",
      basis: "TCP checklist: same class twice (two PPIs, two statins, two SSRIs, two benzodiazepines, or two long-acting opioids).",
    });
  }

  if (crcl == null) return;

  for (const med of dcMeds) {
    if (med.drugId === "cefazolin" && med.dosesPerDay != null) {
      if (crcl <= 10 && med.dosesPerDay > 1) {
        add(renalClarify("renal-cefazolin", med, `Cefazolin at CrCl ${crcl}: half the usual dose every 18–24 hours`,
          "Per labeling — cefazolin when creatinine clearance is 10 mL/min or less: half the usual dose every 18 to 24 hours. The aid does not halve a dose it cannot confirm is the usual dose."));
      } else if (crcl >= 11 && crcl <= 34 && med.dosesPerDay > 2) {
        add(renalClarify("renal-cefazolin", med, `Cefazolin at CrCl ${crcl}: half the usual dose every 12 hours`,
          "Per labeling — cefazolin when creatinine clearance is 11–34 mL/min: half the usual dose every 12 hours. CrCl 35–54 uses the usual dose no more often than every 8 hours."));
      }
    }
    if (med.drugId === "valacyclovir" && crcl < 50 && !med.prn) {
      add(renalClarify("renal-valacyclovir", med, `Valacyclovir at CrCl ${crcl} needs the indication-specific table`,
        "Per labeling — valacyclovir renal dosing depends on the indication (zoster, recurrent genital herpes, or labialis) and the CrCl band. No single discharge dose is encoded. Confirm the labeled row before changing the sig."));
    }
    if (med.drugId === "acyclovir" && crcl <= 25 && !med.prn) {
      add(renalClarify("renal-acyclovir", med, `Acyclovir at CrCl ${crcl} needs a longer interval`,
        "Per labeling — oral acyclovir for zoster (800 mg five times daily) becomes 800 mg every 8 hours at CrCl 10–25 and 800 mg every 12 hours below 10. Other indications use their own table. CLARIFY rather than assuming the zoster dose."));
    }
    // v114: allopurinol is checked once, as a starting dose (applyV112Renal). A continued home dose is titrated to urate.
    // v110: Beers 2023 says avoid baclofen at eGFR under 60 (encephalopathy).
    if (med.drugId === "baclofen" && !med.held && crcl != null && crcl >= 30 && crcl < 60) {
      add({
        ruleId: "renal-baclofen",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "moderate",
        drug: lineLabel(med),
        title: `Baclofen at CrCl ${crcl}: Beers says avoid under 60`,
        why: `${lineLabel(med)} is cleared by the kidney and CrCl is ${crcl} mL/min. Baclofen builds up and can cause confusion, sedation, or encephalopathy.`,
        recommendation: "CLARIFY whether baclofen is still needed. If it is, use the lowest dose and a longer interval, and tell the facility to watch for confusion or sleepiness.",
        basis: "AGS Beers Criteria 2023 — avoid baclofen at eGFR under 60; if used, lowest effective dose and monitor for encephalopathy. Per labeling, reduce the dose in renal impairment.",
      });
    }
    if (med.drugId === "baclofen" && !med.held && crcl < 30) {
      add({
        ruleId: "renal-baclofen",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "high",
        drug: lineLabel(med),
        title: `Baclofen at CrCl ${crcl} is a high-risk renal order`,
        why: `${lineLabel(med)} is excreted unchanged by the kidney and CrCl is under 30.`,
        recommendation: "CLARIFY a lower dose or a longer interval, or stop it. No single labeled discharge dose is encoded.",
        basis: "Per labeling — baclofen needs a lower dose or longer interval in severe renal impairment. CLARIFY the dose. No single labeled discharge dose is encoded.",
      });
    }
    if (med.drugId === "duloxetine" && crcl < 30) {
      add({
        ruleId: "renal-duloxetine",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "high",
        drug: lineLabel(med),
        title: `Duloxetine is avoided at CrCl ${crcl}`,
        why: `${lineLabel(med)} and CrCl ${crcl} mL/min, under 30.`,
        recommendation: "Stop duloxetine. Labeling says to avoid it when creatinine clearance is under 30 mL/min.",
        basis: "Per labeling — duloxetine is avoided in severe renal impairment (CrCl < 30 mL/min).",
        rank: 1,
      });
    }
    if (med.drugId === "fluconazole" && crcl <= 50 && med.frequencyCode === "daily" && med.durationDays !== 1 && med.strengthValue !== 150 && !med.prn) {
      add(renalClarify("renal-fluconazole", med, `Fluconazole at CrCl ${crcl}: half the usual dose after the loading dose`,
        "Per labeling — for multiple-dose fluconazole when creatinine clearance is 50 mL/min or less, give the usual loading dose, then 50% of the usual dose. A one-time 150 mg dose is not halved. This aid does not compute the milligrams."));
    }
    if (med.drugId === "sotalol") {
      const asthma = /\basthma\b/i.test(`${patient.problems || ""} ${patient.monitoringNotes || ""}`);
      if (patient.k != null && patient.k < 4) {
        add({
          ruleId: "renal-sotalol",
          key: "k",
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `Sotalol with potassium ${patient.k}`,
          why: `${lineLabel(med)} and potassium ${patient.k} mEq/L, under 4.`,
          recommendation: "CLARIFY holding sotalol until potassium is at least 4 mEq/L. Do not invent a new milligram dose.",
          basis: "Per labeling — current Betapace contraindicates sotalol when serum potassium is under 4 mEq/L, when baseline QTc is over 450 ms for atrial fibrillation, and in bronchial asthma. There is no CrCl under 40 contraindication. Intervals: above 60 every 12 hours, 30–59 every 24 hours, 10–29 every 36–48 hours, under 10 individualize.",
        });
      }
      if (asthma) {
        add({
          ruleId: "renal-sotalol",
          key: "asthma",
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: "Sotalol with asthma",
          why: `${lineLabel(med)} and asthma is listed.`,
          recommendation: "CLARIFY. Betapace labeling contraindicates sotalol in bronchial asthma.",
          basis: "Per labeling — Betapace is contraindicated in bronchial asthma. Baseline QTc over 450 ms for atrial fibrillation and potassium under 4 mEq/L are also contraindications.",
        });
      }
      if (crcl < 10) {
        add(renalClarify("renal-sotalol", med, `Sotalol at CrCl ${crcl}: individualize the interval`,
          "Per labeling — when CrCl is under 10 mL/min, individualize the sotalol interval. There is no CrCl under 40 contraindication on the current Betapace label."));
      } else if (crcl < 30) {
        add(renalClarify("renal-sotalol", med, `Sotalol at CrCl ${crcl}: confirm the interval`,
          "Per labeling — sotalol is every 36–48 hours when CrCl is 10–29. Above 60 it is every 12 hours, and 30–59 is every 24 hours. CLARIFY the interval. Do not invent a new milligram dose."));
      } else if (crcl < 60) {
        add(renalClarify("renal-sotalol", med, `Sotalol at CrCl ${crcl}: confirm the interval`,
          "Per labeling — sotalol moves to every 24 hours when CrCl is 30–59. Above 60 it is every 12 hours. CLARIFY the interval before changing the sig."));
      }
    }
    if (med.drugId === "fondaparinux" && crcl < 30) {
      add({
        ruleId: "renal-fondaparinux",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "high",
        drug: lineLabel(med),
        title: `Fondaparinux is contraindicated at CrCl ${crcl}`,
        why: `${lineLabel(med)} and CrCl ${crcl} mL/min, under 30. This applies to prophylaxis and to treatment.`,
        recommendation: "Stop fondaparinux. Labeling contraindicates it at CrCl under 30 for every indication.",
        basis: "Per labeling — fondaparinux is contraindicated when CrCl is under 30 mL/min for all indications. Prophylaxis is also contraindicated under 50 kg. Treatment is 5 mg under 50 kg, 7.5 mg at 50–100 kg, and 10 mg above 100 kg.",
      });
    } else if (med.drugId === "fondaparinux" && patient.weightKg != null && patient.weightKg < 50 && med.strengthValue === 2.5) {
      add({
        ruleId: "renal-fondaparinux",
        key: "weight",
        category: "Dose adjustment",
        severity: "high",
        drug: lineLabel(med),
        title: `Fondaparinux prophylaxis under ${patient.weightKg} kg`,
        why: `${lineLabel(med)} at ${patient.weightKg} kg. Prophylaxis is contraindicated under 50 kg.`,
        recommendation: "Stop prophylactic fondaparinux under 50 kg. Treatment doses, if that is the intent, are 5 mg under 50 kg, 7.5 mg at 50–100 kg, and 10 mg above 100 kg.",
        basis: "Per labeling — fondaparinux prophylaxis is contraindicated below 50 kg. Treatment is weight-banded: 5 mg, 7.5 mg, or 10 mg.",
      });
    }
    if (med.drugId === "dofetilide") {
      const blocked = dcMeds.filter((item) => ["verapamil", "cimetidine", "smx-tmp", "ketoconazole", "hydrochlorothiazide", "megestrol", "prochlorperazine", "dolutegravir"].includes(item.drugId));
      if (blocked.length) {
        add({
          ruleId: "ddi-dofetilide",
          key: blocked.map((item) => item.drugId).sort().join("+"),
          category: "DDI",
          severity: "high",
          drug: lineLabel(med),
          title: "Dofetilide is contraindicated with a listed interacting drug",
          why: `${lineLabel(med)} is on the list with ${blocked.map((item) => lineLabel(item)).join("; ")}. Labeling contraindicates these combinations.`,
          recommendation: "CLARIFY stopping one of the pair. Do not discharge dofetilide with verapamil, cimetidine, trimethoprim, ketoconazole, hydrochlorothiazide, megestrol, prochlorperazine, or dolutegravir.",
          basis: "Per labeling — dofetilide is contraindicated with verapamil, cimetidine, trimethoprim (including TMP-SMX), ketoconazole, hydrochlorothiazide, megestrol, prochlorperazine, and dolutegravir. CrCl for the dose uses actual body weight.",
        });
      }
      const mcg = mcgDose(med);
      let cap = null;
      if (crcl < 20) {
        add({
          ruleId: "renal-dofetilide",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `Dofetilide is contraindicated at CrCl ${crcl}`,
          why: `${lineLabel(med)} and CrCl ${crcl} mL/min, under 20.`,
          recommendation: "Stop dofetilide. Labeling contraindicates it when creatinine clearance is under 20 mL/min.",
          basis: "Per labeling — dofetilide (Tikosyn) is contraindicated when CrCl is < 20 mL/min. The CrCl bands are 20–39: 125 mcg twice daily; 40–60: 250 mcg twice daily; above 60: 500 mcg twice daily.",
        });
      } else if (crcl <= 39) cap = 125;
      else if (crcl <= 60) cap = 250;
      if (cap && mcg != null && mcg > cap) {
        add({
          ruleId: "renal-dofetilide",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `Dofetilide ${mcg} mcg exceeds the CrCl ${crcl} cap`,
          why: `${lineLabel(med)} is above the labeled maximum of ${cap} mcg twice daily for this creatinine clearance.`,
          recommendation: `Change to ${cap} mcg twice daily, which is the labeled maximum for CrCl ${crcl <= 39 ? "20–39" : "40–60"} mL/min. Initiation still requires the labeled monitoring.`,
          suggestedSig: `${cap} mcg PO BID`,
          basis: "Per labeling — dofetilide dose is 500 mcg BID only when CrCl is above 60; 250 mcg BID for CrCl 40–60; 125 mcg BID for CrCl 20–39; contraindicated below 20.",
        });
      } else if (cap && mcg == null) {
        add(renalClarify("renal-dofetilide", med, `Dofetilide at CrCl ${crcl}: confirm the microgram dose`,
          "Per labeling — dofetilide maximum is 250 mcg twice daily at CrCl 40–60 and 125 mcg twice daily at CrCl 20–39. The ordered strength was not read as micrograms, so this is CLARIFY."));
      }
    }
  }
}

function addV8Clinical({ add, patient, dcMeds, crcl, rows }) {
  for (const med of dcMeds.filter((item) => item.drugId === "methotrexate")) {
    const onceDaily = ["daily", "qam", "qpm"].includes(med.frequencyCode);
    const weeklySplit = /\bq\s*12\s*h/i.test(med.raw || "") && /\bx\s*3\b/i.test(med.raw || "") && /\bweekly\b/i.test(med.raw || "");
    const tooOften = med.dosesPerDay != null && med.dosesPerDay > 1 / 7 && med.frequencyCode !== "weekly" && med.frequencyCode !== "months" && med.frequencyCode !== "weeks" && med.frequencyCode !== "monthly" && med.frequencyCode !== "yearly";
    if (!weeklySplit && (onceDaily || tooOften)) {
      const folate = dcMeds.some((item) => item.drugId === "folic-acid");
      add({
        ruleId: "mtx-daily",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "high",
        drug: lineLabel(med),
        title: onceDaily ? "Oral methotrexate is written daily" : "Oral methotrexate more than once weekly: verify (usually once weekly)",
        why: `${lineLabel(med)} is scheduled ${med.frequencyText || med.frequencyCode || "more often than weekly"}. Oral methotrexate for rheumatology or dermatology is usually once weekly. ${folate ? "Folic acid is on the list." : "Folic acid is not on the list."}`,
        recommendation: "CLARIFY that the dose is weekly, name the weekday, and add folic acid unless this is a protocol that omits it. Do not invent the weekly milligrams.",
        basis: "Per labeling — oral methotrexate for non-oncology use is once weekly. Daily dosing causes serious toxicity. Folic acid is usual supplementation. Oncology protocols are the exception and must be explicit.",
      });
    }
  }

  const nsaids = dcMeds.filter((med) => hasClass(med, "nsaid"));
  const ras = dcMeds.filter((med) => hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "arni"));
  const diuretics = dcMeds.filter((med) => hasClass(med, "loop") || hasClass(med, "thiazide") || hasClass(med, "diuretic"));
  if (nsaids.length && ras.length && diuretics.length) {
    add({
      ruleId: "ddi-triple-whammy",
      key: nsaids.map((med) => med.drugId).sort().join("+"),
      category: "DDI",
      severity: "high",
      drug: nsaids.map((med) => med.label).join(", "),
      title: "Triple whammy: NSAID, RAS agent, and diuretic",
      why: `${names(nsaids)} with ${names(ras)} and ${names(diuretics)}. The combination raises acute kidney injury risk whether or not heart failure is checked.`,
      recommendation: "Stop the NSAID unless a prescriber documents a short, monitored course.",
      basis: "Standard guidance — an NSAID plus an ACE inhibitor, ARB, or ARNI plus a diuretic is the triple whammy. It does not require a heart-failure checkbox.",
    });
  }

  for (const med of dcMeds.filter((item) => item.drugId === "lithium")) {
    add({
      ruleId: "lithium-monitor",
      key: med.drugId,
      category: "Dose adjustment",
      severity: "moderate",
      drug: lineLabel(med),
      title: "Lithium needs a level and organ monitoring",
      why: `${lineLabel(med)} is on the discharge list. A level, sodium, kidney function, and thyroid status are part of routine monitoring, even when no interacting drug is listed.`,
      recommendation: "CLARIFY the latest lithium level, sodium, creatinine, and thyroid test, and when each is due. Do not change the milligrams from this rule.",
      basis: "Per labeling — lithium monitoring includes the serum level, renal function, electrolytes, and thyroid function.",
    });
  }

  const linezolid = dcMeds.filter((med) => med.drugId === "linezolid");
  const seroPartners = dcMeds.filter((med) => med.drugId === "tramadol" || hasClass(med, "ssri") || hasClass(med, "snri"));
  if (linezolid.length && seroPartners.length) {
    add({
      ruleId: "ddi-linezolid-serotonin",
      key: seroPartners.map((med) => med.drugId).sort().join("+"),
      category: "DDI",
      severity: "high",
      drug: `Linezolid + ${seroPartners.map((med) => med.label).join(", ")}`,
      title: "Linezolid with an SSRI, SNRI, or tramadol",
      why: `${names(linezolid)} with ${names(seroPartners)}. Linezolid is a weak MAOI. This pair is a high serotonin-syndrome risk.`,
      recommendation: "CLARIFY which serotonergic drug can be held for the antibiotic course. Do not discharge both without a prescriber decision.",
      basis: "Per labeling — linezolid is contraindicated or warned with SSRIs, SNRIs, and other serotonergic drugs including tramadol because of serotonin syndrome.",
    });
  }

  for (const med of dcMeds.filter((item) => item.drugId === "meperidine")) {
    if ((patient.age != null && patient.age >= 65) || (crcl != null && crcl < 30)) {
      add({
        ruleId: "meperidine-avoid",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "high",
        drug: lineLabel(med),
        title: "Meperidine is a poor choice at this age or clearance",
        why: `${lineLabel(med)}. ${patient.age != null && patient.age >= 65 ? `Age is ${patient.age}. ` : ""}${crcl != null && crcl < 30 ? `CrCl is ${crcl}. ` : ""}Normeperidine can accumulate and cause neurotoxicity.`,
        recommendation: "Stop meperidine and use another opioid if pain treatment is still needed. Do not pick the replacement dose here.",
        basis: "AGS Beers Criteria — avoid meperidine in older adults. Per labeling — the metabolite accumulates when kidney function is low, including CrCl under 30.",
      });
    }
  }

  const su = dcMeds.filter((med) => hasClass(med, "sulfonylurea"));
  if (patient.age != null && patient.age >= 65 && su.length) {
    const ckd = (crcl != null && crcl < 30) || /\bckd\b|chronic kidney/i.test(patient.problems || "");
    for (const med of su) {
      const avoid = med.drugId === "glyburide" || med.drugId === "glimepiride";
      add({
        ruleId: "su-older",
        key: med.drugId,
        category: "Optimization",
        severity: avoid || ckd ? "high" : "moderate",
        drug: lineLabel(med),
        title: avoid ? `${med.label} is a higher-risk sulfonylurea after 65` : `${med.label} and hypoglycemia risk after 65`,
        why: `${lineLabel(med)} in an adult ${patient.age} years old.${ckd ? " Kidney function is low, which prolongs sulfonylurea effect." : ""}`,
        recommendation: avoid
          ? "CLARIFY stopping glyburide or glimepiride. Beers lists them as drugs to avoid in older adults."
          : "CLARIFY hypoglycemia risk. Glipizide is the sulfonylurea Beers prefers, and it still needs caution when kidneys are impaired.",
        basis: "AGS Beers Criteria — avoid glyburide and glimepiride in older adults. Glipizide is preferred but hypoglycemia risk rises with age and low kidney function. No dose is assigned here.",
      });
    }
  }

  const opioids = dcMeds.filter((med) => hasClass(med, "opioid"));
  const benzos = dcMeds.filter((med) => hasClass(med, "benzo"));
  const naloxone = dcMeds.some((med) => med.drugId === "naloxone");
  if (opioids.length && !naloxone && (benzos.length || highMme(opioids))) {
    add({
      ruleId: "naloxone-coprescribe",
      key: "naloxone",
      category: "Omission",
      severity: "high",
      drug: "Naloxone",
      title: benzos.length ? "Offer naloxone with an opioid plus a benzodiazepine" : "Offer naloxone with a high-dose opioid",
      why: `${names(opioids)}${benzos.length ? ` with ${names(benzos)}` : ""}. ${highMme(opioids) ? "The estimated morphine-milligram equivalent is at least 50 per day." : "A milligram equivalent was not required because a benzodiazepine is also ordered."} Naloxone is not on the list.`,
      recommendation: "CLARIFY co-prescribing naloxone and how the patient will get it. Do not invent the naloxone dose or device.",
      basis: "CDC opioid guidance — offer naloxone when an opioid is combined with a benzodiazepine or when the daily dose is about 50 morphine milligram equivalents or higher. Methadone is treated as high-risk without a calculated equivalent.",
    });
  }

  const homeIds = new Set((rows || []).flatMap((row) => (row.ptaList || []).map((med) => med.drugId).filter(Boolean)));
  for (const med of dcMeds) {
    const starter = (hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "arni") || hasClass(med, "mra")) && !homeIds.has(med.drugId);
    if (!starter) continue;
    add({
      ruleId: "ras-recheck",
      key: med.drugId,
      category: "Monitor",
      actionType: "MONITOR",
      severity: "moderate",
      drug: lineLabel(med),
      title: `Recheck potassium and creatinine after starting ${med.label}`,
      why: `${lineLabel(med)} was not on the home list. A new ACE inhibitor, ARB, ARNI, or MRA needs a potassium and creatinine check even when today's potassium is normal.`,
      recommendation: "CLARIFY a potassium and creatinine in 3 to 7 days, and write who will look at the result.",
      basis: "Standard monitoring — recheck potassium and creatinine 3 to 7 days after a new ACE inhibitor, ARB, ARNI, or MRA. This does not depend on the potassium already being high.",
    });
  }

  const k = patient.k;
  const warfarin = dcMeds.filter((med) => med.drugId === "warfarin");
  const calcineurin = dcMeds.filter((med) => (med.drugId === "tacrolimus" || med.drugId === "cyclosporine") && med.route !== "topical" && med.route !== "ophth" && med.route !== "td" && !med.topical && !/ointment|protopic|restasis|cequa|ophthalmic/i.test(med.raw || ""));
  if (k != null && k > 5 && calcineurin.length && !dcMeds.some((med) => hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "arni"))) {
    add({
      ruleId: "k-high-cni",
      key: calcineurin.map((med) => med.drugId).sort().join("+"),
      category: "DDI",
      severity: k >= 5.5 ? "high" : "moderate",
      drug: names(calcineurin),
      title: `Calcineurin inhibitor can raise potassium (${k})`,
      why: `${names(calcineurin)} can raise potassium. ${kBand(k) === "severe" ? "Potassium is 6.0 or higher." : `Potassium is ${k}.`}`,
      recommendation: "CLARIFY the potassium plan and name tacrolimus or cyclosporine in it. Do not invent a dose change.",
      basis: "Per labeling — tacrolimus and cyclosporine can cause hyperkalemia.",
    });
  }

  if (warfarin.length) {
    const ptaIds = new Set((rows || []).flatMap((row) => (row.ptaList || []).map((med) => med.drugId).filter(Boolean)));
    const inrWatch = new Set(["voriconazole", "fluconazole", "metronidazole", "smx-tmp", "miconazole", "ketoconazole", "itraconazole", "posaconazole"]);
    const fresh = dcMeds.filter((med) => (inrWatch.has(med.drugId) || (hasClass(med, "antibiotic") && !ptaIds.has(med.drugId) && !WARFARIN_STRONG.includes(med.drugId))) && med.route !== "topical" && !med.topical);
    if (fresh.length) {
      const azole = fresh.every((med) => hasClass(med, "azole"));
      const antibiotic = fresh.every((med) => hasClass(med, "antibiotic"));
      const kind = azole ? "azole antifungal" : antibiotic ? "antibiotic" : "interacting drug";
      add({
        ruleId: "ddi-warfarin-inr",
        key: fresh.map((med) => med.drugId).sort().join("+"),
        category: "Monitor",
        actionType: "MONITOR",
        severity: "moderate",
        drug: `${warfarin.map((med) => med.label).join(", ")} + ${fresh.map((med) => med.label).join(", ")}`,
        title: `Check the INR after a new interacting drug (${kind})`,
        why: `${names(warfarin)} is combined with ${names(fresh)}. ${kind === "azole antifungal" ? "An azole antifungal can move the INR." : kind === "antibiotic" ? "A new antibiotic can move the INR." : "This interacting drug can move the INR."} Sulfamethoxazole/trimethoprim, metronidazole, fluconazole, amiodarone, and clarithromycin stay on the stronger interaction check.`,
        recommendation: `MONITOR the INR within a few days of the new ${kind}. Do not pick a new warfarin dose from this aid.`,
        basis: "A new interacting drug can move the INR. The named strong interactors remain a separate, higher-severity check.",
      });
    }
  }

  for (const row of rows || []) {
    const fromDoac = (row.ptaList || []).some((med) => hasClass(med, "doac"));
    const toWarfarin = (row.dcList || []).some((med) => med.drugId === "warfarin");
    if (row.status === "switched" && fromDoac && toWarfarin && crcl != null && crcl >= 15 && crcl < 50) {
      const valve = (patient.problemIds || []).includes("valve") || /mechanical\s+heart\s+valve|mechanical\s+valve/i.test(patient.problems || "");
      const aps = /antiphospholipid|\baps\b/i.test(`${patient.problems || ""} ${(patient.problemIds || []).join(" ")}`);
      if (!valve && !aps) {
        add({
          ruleId: "switch-doac-crcl",
          key: "doac-warfarin",
          category: "Reconciliation",
          severity: "moderate",
          drug: names((row.ptaList || []).filter((med) => hasClass(med, "doac")).concat((row.dcList || []).filter((med) => med.drugId === "warfarin"))),
          title: "DOAC was switched to warfarin at a CrCl that still allows a DOAC",
          why: `CrCl is ${crcl} mL/min, at least 15, and the list does not show a mechanical valve or antiphospholipid syndrome. Low CrCl alone may not be the reason to switch.`,
          recommendation: "CLARIFY why the DOAC was changed to warfarin. Do not invent a warfarin dose.",
          basis: "DOAC labeling still allows use at CrCl 15 and above for several indications. A switch needs a reason other than a CrCl that remains at least 15.",
        });
      }
    }
  }

  for (const med of dcMeds.filter((item) => item.drugId === "sacubitril-valsartan")) {
    const dose = med.strengthValue;
    if (patient.sbp != null && patient.sbp <= 100 && dose != null && dose >= 49) {
      add({
        ruleId: "arni-sbp",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "moderate",
        drug: lineLabel(med),
        title: "ARNI dose is high for this blood pressure",
        why: `${lineLabel(med)} is at least the 49/51 mg strength and systolic blood pressure is ${patient.sbp}.`,
        recommendation: "CLARIFY a lower starting strength. Do not invent the milligram change.",
        basis: "Sacubitril/valsartan labeling uses a lower start when systolic pressure is low. 49/51 mg and 97/103 mg are above that start.",
      });
    }
  }

  if ((patient.problemIds || []).includes("valve") || /mechanical\s+(heart\s+)?valve/i.test(patient.problems || "")) {
    const aspirin = dcMeds.filter((med) => med.drugId === "aspirin");
    if (warfarin.length && aspirin.length) {
      add({
        ruleId: "valve-aspirin",
        key: "aspirin",
        category: "Reconciliation",
        severity: "moderate",
        drug: names(aspirin.concat(warfarin)),
        title: "Aspirin plus warfarin with a mechanical valve",
        why: `${names(aspirin)} is combined with warfarin and a mechanical valve is listed.`,
        recommendation: "CLARIFY whether aspirin should continue. Current valve guidance is specific about who gets aspirin with warfarin. Do not stop it from this aid alone.",
        basis: "AHA/ACC valve guidance — aspirin added to warfarin is not automatic for every mechanical valve.",
      });
    }
  }

  for (const med of dcMeds) {
    const systemic = !/topical|ophth|otic|inh/i.test(`${med.route || ""} ${med.raw || ""}`);
    const taper = !!(med.taper || /\btaper\b/i.test(med.raw || ""));
    const closed = !!(med.calendarEnd || med.untilText || med.durationDays || med.durationDoses === 1 || taper);
    const ptaSame = (rows || []).flatMap((row) => row.ptaList || []).find((item) => item.drugId && item.drugId === med.drugId && item.strengthValue != null && item.strengthValue === med.strengthValue);
    const onceADay = ["daily", "qam", "qpm"].includes(med.frequencyCode) || med.dosesPerDay === 1;
    const splitMg = String(med.raw || "").match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    const listedMg = [...String(med.raw || "").matchAll(/(\d+(?:\.\d+)?)\s*mg/gi)].map((hit) => Number(hit[1]));
    const hydroDaily = splitMg ? Number(splitMg[1]) + Number(splitMg[2])
      : listedMg.length >= 2 ? listedMg.reduce((sum, value) => sum + value, 0)
      : med.strengthValue == null ? null
      : med.strengthValue * (med.dosesPerDay > 0 ? med.dosesPerDay : 1);
    const maintenanceDose = (med.drugId === "prednisone" && med.strengthValue != null && med.strengthValue <= 10 && onceADay)
      || (med.drugId === "hydrocortisone" && hydroDaily != null && hydroDaily <= 30)
      || med.drugId === "fludrocortisone"
      || (med.drugId === "dexamethasone" && med.strengthValue != null && med.strengthValue <= 2 && onceADay)
      || (med.drugId === "methylprednisolone" && med.strengthValue != null && med.strengthValue <= 8 && onceADay);
    const chronicSteroid = hasClass(med, "steroid") && (maintenanceDose || !!ptaSame || /adrenal|chronic|long-?term|maintenance|physiologic/i.test(`${med.raw} ${med.indication}`));
    const prophylaxis = /prophylax|\bppx\b/i.test(`${med.raw} ${med.indication}`) || (!!ptaSame && !ptaSame.durationDays && !(ptaSame.durationDoses > 1));
    const openSteroid = systemic && hasClass(med, "steroid") && !closed && !chronicSteroid;
    const openAbx = systemic && (hasClass(med, "antibiotic") || hasClass(med, "antifungal")) && !closed && !prophylaxis;
    if (!openSteroid && !openAbx) continue;
    add({
      ruleId: "course-open",
      key: med.drugId || med.label,
      category: "Duration",
      severity: "moderate",
      drug: lineLabel(med),
      title: `${med.label} has no end date`,
      why: `${lineLabel(med)} is a systemic ${openSteroid ? "steroid" : "anti-infective"} and the order has no stop date or day count.`,
      recommendation: "CLARIFY the end date before discharge. Do not leave an open-ended systemic antibiotic or steroid.",
      basis: "A finite systemic antibiotic or steroid needs an end date on the discharge order.",
    });
  }

  if (patient.age != null && patient.age >= 65) {
    for (const med of dcMeds.filter((item) => item.drugId === "metoclopramide")) {
      const daily = med.strengthValue != null && med.dosesPerDay ? med.strengthValue * med.dosesPerDay : null;
      if ((med.strengthValue != null && med.strengthValue > 5) || (daily != null && daily > 15)) {
        add({
          ruleId: "dose-metoclopramide",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: "Metoclopramide is above the older-adult ceiling",
          why: `${lineLabel(med)} is above 5 mg a dose or about 15 mg a day. ${/gastroparesis/i.test(patient.problems || "") ? "Gastroparesis is listed, so the drug may stay, but the dose is still high for an older adult." : "Gastroparesis is not listed."}`,
          recommendation: "CLARIFY. Older-adult use is usually kept to 5 mg three times daily, about 15 mg/day, and only when gastroparesis is documented. Confirm the current label before changing the milligrams.",
          basis: "AGS Beers Criteria — avoid metoclopramide in older adults unless gastroparesis is documented. Geriatric regimens are commonly capped near 5 mg three times daily (15 mg/day).",
        });
      }
    }
  }

  if (patient.mg != null && patient.mg < 1.7) {
    add({
      ruleId: "mg-low",
      key: "mg",
      category: "Dose adjustment",
      severity: "moderate",
      drug: "Magnesium",
      title: `Magnesium is ${patient.mg} mg/dL`,
      why: "A magnesium under 1.7 mg/dL matters for QT risk and for replacing potassium. No replacement dose is encoded.",
      recommendation: "CLARIFY repletion and a follow-up level. Do not invent a magnesium dose.",
      basis: "Usual adult reference ranges start near 1.7 mg/dL. Low magnesium worsens QT prolongation and makes potassium replacement less effective.",
    });
  }
}

// v90: CDC 2022 opioid guideline conversion factors (tramadol 0.2, hydromorphone 5, methadone 4.7; fentanyl patch 2.4 per mcg/h).
const MME_FACTOR = { morphine: 1, oxycodone: 1.5, hydrocodone: 1, hydromorphone: 5, codeine: 0.15, tramadol: 0.2, tapentadol: 0.4, oxymorphone: 3, methadone: 4.7, "oxycodone-apap": 1.5, "hydrocodone-apap": 1, "apap-codeine": 0.15 };

function highMme(opioids) {
  if (opioids.some((med) => med.drugId === "methadone")) return true;
  let total = 0;
  let any = false;
  for (const med of opioids) {
    if (med.drugId === "fentanyl" && /\bpatch\b/i.test(med.raw) && med.strengthValue != null) {
      total += med.strengthValue * 2.4;
      any = true;
      continue;
    }
    const factor = MME_FACTOR[med.drugId];
    // v114: "1-2 tabs" counts at the top of the range.
    const daily = med.strengthValue != null && med.dosesPerDay ? med.strengthValue * med.dosesPerDay * (med.formRange && med.formRange.max ? med.formRange.max : 1) : null;
    if (factor && daily != null) {
      total += daily * factor;
      any = true;
    }
  }
  return any && total >= 50;
}

function renalClarify(ruleId, med, title, basis) {
  return {
    ruleId,
    key: med.drugId || med.label,
    category: "Dose adjustment",
    severity: "moderate",
    drug: lineLabel(med),
    title,
    why: `${lineLabel(med)}. ${title}`,
    recommendation: "CLARIFY the labeled dose for this indication and this creatinine clearance. Do not apply a dose this aid did not encode.",
    basis,
    rank: 2,
  };
}

/**
 * Problem-driven checks. A chip or non-negated typed text can start a rule.
 * Negated text does not. No dose is invented.
 */



function names(meds) {
  return meds.map((med) => lineLabel(med)).join("; ");
}

function on(list, pred) {
  return (list || []).filter((med) => med && !med.unparsed && pred(med));
}

function missing(pta, dc, pred) {
  const home = on(pta, pred);
  return home.filter((med) => !on(dc, (item) => item.drugId === med.drugId).length);
}

function dailyMg(med) {
  return totalDailyAmount(med);
}

const IMMUNOSUPPRESSANTS = new Set(["tacrolimus", "cyclosporine", "mycophenolate", "azathioprine", "sirolimus", "everolimus", "prednisone"]);
const STRONG_ANTICHOLINERGIC = new Set(["diphenhydramine", "hydroxyzine", "oxybutynin", "tolterodine", "promethazine"]);
const URINARY_ANTICHOLINERGIC = new Set(["diphenhydramine", "hydroxyzine", "oxybutynin", "tolterodine", "promethazine", "benztropine", "solifenacin", "darifenacin", "trospium", "meclizine", "dimenhydrinate", "cyclobenzaprine", "chlorpheniramine"]);
const HIGH_DOPAMINE_BLOCK = new Set(["metoclopramide", "promethazine", "haloperidol", "chlorpromazine", "prochlorperazine", "droperidol", "risperidone", "olanzapine", "perphenazine", "fluphenazine", "ziprasidone", "lurasidone"]);
const AED_IDS = new Set(["levetiracetam", "lamotrigine", "carbamazepine", "phenytoin", "valproate", "topiramate", "phenobarbital", "lacosamide", "oxcarbazepine", "clobazam", "gabapentin"]);
const PARKINSON_OTHER = new Set(["pramipexole", "ropinirole", "rasagiline", "selegiline", "entacapone", "amantadine", "benztropine"]);
const QT_MODERATE = new Set(["olanzapine", "risperidone"]);
const QT_HIGH = new Set(["ondansetron", "haloperidol", "quetiapine", "methadone", "amiodarone", "sotalol", "dofetilide", "escitalopram", "hydroxyzine", "trazodone", "donepezil", "mirtazapine", "venlafaxine", "hydroxychloroquine", "propafenone"]);

function lineMentions(med, pattern) {
  return pattern.test(`${med.indication || ""} ${med.raw || ""}`);
}

function mechanicalValve(patient = {}) {
  const text = `${patient.problems || ""} ${patient.problemOther || ""}`;
  const denied = /(?:\bno\b|\bdenies\b|\bwithout\b|\bh\/o\b)[^.\n]{0,50}mechanical|mechanical[^.\n]{0,40}\bresolved\b/i.test(text);
  const removed = /mechanical[^.\n]{0,60}\b(?:replaced|removed|explanted?)\b|\b(?:replaced|removed|explanted)\b[^.\n]{0,60}mechanical/i.test(text);
  if ((denied || removed) && !((patient.problemIds || []).includes("valve"))) return false;
  const bio = /bioprosth|tissue valve|\bporcine\b|\btavr\b|\btavi\b/i.test(text);
  const mechanical = /mechanical\s+(?:(?:aortic|mitral|heart)\s+)?valve|\bon-?\s*x\b|st\.?\s*jude|carbomedics|bileaflet|mechanical[^.\n]{0,48}\b(?:mvr|avr)\b|\b(?:mvr|avr)\b[^.\n]{0,48}mechanical/i.test(text);
  if (bio && !mechanical) return false;
  if (mechanical) return true;
  return problemOn(patient, "valve") && !bio;
}

function applyProblemRules({ add, patient, pta, dc }) {
  const home = pta || [];
  const list = dc || [];
  const oralAc = on(list, (med) => hasClass(med, "anticoagulant") && !hasClass(med, "parenteral_anticoagulant"));
  const doacs = oralAc.filter((med) => hasClass(med, "doac"));
  const warfarin = oralAc.filter((med) => med.drugId === "warfarin");
  const antiplatelets = on(list, (med) => hasClass(med, "antiplatelet"));
  const nsaids = on(list, (med) => hasClass(med, "nsaid"));
  const ppis = on(list, (med) => hasClass(med, "ppi"));
  const quinolones = on(list, (med) => hasClass(med, "quinolone"));
  const macrolides = on(list, (med) => hasClass(med, "macrolide"));
  const benzos = on(list, (med) => hasClass(med, "benzo"));
  const opioids = on(list, (med) => hasClass(med, "opioid"));

  if (problemOn(patient, "afib") && !oralAc.length) {
    const aspirinOnly = antiplatelets.some((med) => med.drugId === "aspirin") && antiplatelets.length === 1;
    const valve = mechanicalValve(patient);
    const female = patient.sex === "f";
    const parts = [];
    if (patient.age != null && patient.age >= 75) parts.push("age 75 or older (2)");
    else if (patient.age != null && patient.age >= 65) parts.push("age 65 to 74 (1)");
    if (female) parts.push("female (1)");
    if (hasHf(patient) || (patient.ef != null && patient.ef <= 40)) parts.push("heart failure or EF 40% or less (1)");
    if (problemOn(patient, "htn")) parts.push("hypertension (1)");
    if (hasT1(patient) || hasT2(patient)) parts.push("diabetes (1)");
    const strokeTia = problemOn(patient, "stroke") || guideMention(patient, "\\btia\\b|transient ischemic");
    if (strokeTia) parts.push("stroke or TIA (2)");
    if (guideCad(patient) || problemOn(patient, "pad")) parts.push("vascular disease (1)");
    const score = parts.reduce((sum, part) => sum + Number(part.match(/\((\d)\)$/)[1]), 0);
    const nonSex = score - (female ? 1 : 0);
    const ciPattern = "anticoagula\\w*\\s+(?:is\\s+)?contraindicated|contraindicat\\w*\\s+(?:to|for)\\s+anticoag\\w*|\\bich\\b|intracranial hemorrhage|intracerebral hemorrhage|\\blaao\\b|watchman|left atrial appendage (?:occlusion|closure)|declin\\w*\\s+(?:\\w+\\s+)?anticoag\\w*|refus\\w*\\s+(?:\\w+\\s+)?anticoag\\w*|\\bgi bleed\\w*|\\bgib\\b|gastrointestinal (?:bleed\\w*|hemorrhage)|major bleed\\w*|\\bbrbpr\\b|bright red blood per rectum|\\bhematemesis\\b|coffee[- ]ground (?:emesis|vomit\\w*)|\\b(?:gi|upper gi|lower gi|gastrointestinal|upper gastrointestinal|lower gastrointestinal) (?:bleed\\w*|hemorrhage)|\\b(?:d/?c(?:\\'?d)?|dc(?:\\'?d)?)\\s+(?:the\\s+)?(?:anticoag\\w*|apixaban|eliquis|rivaroxaban|xarelto|dabigatran|pradaxa|edoxaban|savaysa|warfarin|coumadin|jantoven)\\b|\\b(?:anticoag\\w*|apixaban|eliquis|rivaroxaban|xarelto|dabigatran|pradaxa|edoxaban|savaysa|warfarin|coumadin|jantoven)\\s+(?:is\\s+|was\\s+|being\\s+|currently\\s+)?(?:d/?c(?:\\'?d)?|dc\\'?d)\\b|\\bmelena\\b|h(?:a)?ematochezia|\\brectal bleed\\w*|\\b[ul]gib\\b|(?:upper|lower) gastrointestinal bleed\\w*|\\b(?:off|taken off|came off|coming off)\\s+(?:the\\s+)?(?:anticoag\\w*|apixaban|eliquis|rivaroxaban|xarelto|dabigatran|pradaxa|edoxaban|savaysa|warfarin|coumadin|jantoven)\\b|\\bno longer (?:on|taking)\\s+(?:the\\s+)?(?:anticoag\\w*|apixaban|eliquis|rivaroxaban|xarelto|dabigatran|pradaxa|edoxaban|savaysa|warfarin|coumadin|jantoven)\\b|\\b(?:dc|d/c|stopped|held|discontinued|withdrawn)\\s+(?:the\\s+)?(?:anticoag\\w*|apixaban|eliquis|rivaroxaban|xarelto|dabigatran|pradaxa|edoxaban|savaysa|warfarin|coumadin|jantoven)\\b|\\b(?:anticoag\\w*|apixaban|eliquis|rivaroxaban|xarelto|warfarin|dabigatran|pradaxa|edoxaban|savaysa|coumadin|jantoven)\\s+(?:is\\s+|was\\s+|being\\s+|currently\\s+)?(?:held|on hold|stopped|discontinued)|\\bheld by (?:cardiology|gi|gastroenterology|hematology|the team|neurology)\\b";
    const ciText = guideMention(patient, ciPattern);
    const scoreText = `CHA2DS2-VASc from the entered fields is ${score}${parts.length ? ` (${parts.join(", ")})` : ""}.`;
    const drug = aspirinOnly ? names(antiplatelets) : (names(on(list, (med) => !hasClass(med, "anticoagulant")).slice(0, 2)) || "Atrial fibrillation");
    const basis = "AHA/ACC atrial fibrillation guideline: anticoagulation is guided by CHA2DS2-VASc, not by aspirin monotherapy.";
    const afText = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;
    const acDrug = "(?:anticoag\\w*|apixaban|eliquis|rivaroxaban|xarelto|dabigatran|pradaxa|edoxaban|savaysa|warfarin|coumadin|jantoven)";
    const procWord = "(?:procedure|surgery|operation|colonoscopy|endoscopy|egd|dental|extraction|biopsy|ablation|cardioversion|cath\\w*|pci|pre-?op\\w*|peri-?op\\w*|peri-?procedural)";
    const stopWord = "(?:held|hold|on hold|stopped|discontinued|d/?c'?d?|dc'?d|off|paused|interrupt\\w*)";
    const afClauses = afText.split(/[.;\n]+/);
    const hasAcIn = (clause) => new RegExp(acDrug, "i").test(clause) || /\bAC\b/.test(clause);
    const stopRe = new RegExp(`\\b${stopWord}\\b`, "i");
    const procRe = new RegExp(`\\b${procWord}\\b`, "i");
    // a hold or restart only counts when an anticoagulant is named in the same clause ("restart home meds" does not)
    const periHold = afClauses.some((clause) => hasAcIn(clause) && ((stopRe.test(clause) && procRe.test(clause)) || /\b(?:restart|resum)\w*\b/i.test(clause)));
    const reasonGiven = /\b(?:per|by)\s+(?:gi|gastroenterology|cardiology|hematology|neurology|the team)\b|\b(?:bleed\w*|hemorrhage|melena|contraindicat\w*|watchman|laao|due to|secondary to|because|d\/t)\b/i.test(afText);
    const bareStop = "(?:held|hold|d/?c(?:'?d)?|dc(?:'?d)?|discontinued|stopped|off|taken off|withdrawn)";
    const bareHold = new RegExp(`\\b${bareStop}\\s+(?:the\\s+)?${acDrug}\\b|\\b${acDrug}\\s+(?:is\\s+|was\\s+|being\\s+|currently\\s+)?(?:held|on hold|stopped|discontinued|d/?c(?:'?d)?|dc(?:'?d)?|off)\\b`, "i").test(afText) && !reasonGiven && !/\bheld by\b/i.test(afText);
    const bareNoLonger = new RegExp(`\\bno longer (?:on|taking)\\s+(?:the\\s+)?${acDrug}\\b`, "i").test(afText) && !reasonGiven;
    // a dated, resolved remote bleed is history, not a contraindication, unless another active bleed or reason remains
    const remoteBleedWord = /\b(?:rectal bleed\w*|melena|h(?:a)?ematochezia|gi bleed\w*|gib|brbpr|[ul]gib|gi hemorrhage|gastrointestinal (?:bleed\w*|hemorrhage)|hematemesis|bright red blood per rectum)\b/i;
    const isRemoteResolved = (clause) => {
      if (!remoteBleedWord.test(clause) || !/\bresolved\b/i.test(clause)) return false;
      const years = clause.match(/\b(?:19|20)\d{2}\b/g) || [];
      return years.length > 0 && years.every((year) => Number(year) < new Date().getFullYear());
    };
    const dropRemote = (text) => String(text || "").split(/(?<=[.;\n])/).filter((clause) => !isRemoteResolved(clause)).join("");
    const remoteResolvedBleed = afClauses.some(isRemoteResolved)
      && !guideMention({ problems: dropRemote(patient.problems), problemOther: dropRemote(patient.problemOther), monitoringNotes: dropRemote(patient.monitoringNotes) }, ciPattern);
    const holdKind = periHold ? "procedure" : (bareHold || bareNoLonger) ? "reason" : "";
    const ciEffective = (ciText && !remoteResolvedBleed && !holdKind) || (problemOn(patient, "gib") && ((patient.problemIds || []).includes("gib") || (!remoteResolvedBleed && guideMention(patient, phrasesFor("gib").map(escapeReg).join("|")))));
    if (holdKind && !valve && !problemOn(patient, "gib")) {
      add({
        ruleId: "problem-af-anticoag-hold",
        key: "af-hold",
        category: "Optimization",
        severity: score >= (female ? 3 : 2) ? "high" : "moderate",
        drug,
        title: holdKind === "procedure" ? "Atrial fibrillation: anticoagulant hold documented; confirm the restart plan" : "Atrial fibrillation: anticoagulant stopped or not listed; confirm the reason",
        why: `No oral anticoagulant is on the discharge list, and the chart notes a hold or stop ${holdKind === "procedure" ? "around a procedure" : "without a stated reason"}. This is not treated as a contraindication. ${scoreText}`,
        recommendation: holdKind === "procedure" ? "CLARIFY the restart plan and timing for anticoagulation. Do not choose the drug or the dose here." : "CLARIFY why anticoagulation is not on the list and whether it should be restarted. Do not choose the drug or the dose here.",
        basis,
      });
    } else if (ciEffective && !valve) {
      add({
        ruleId: "problem-af-anticoag-ci",
        key: "af",
        category: "Optimization",
        severity: "moderate",
        drug,
        title: "Atrial fibrillation without an anticoagulant: a contraindication or decision is documented",
        why: `No oral anticoagulant is on the discharge list, and the chart documents a contraindication, a major GI or other bleed, anticoagulation held by a specialist, left atrial appendage occlusion, or a declined anticoagulant. ${scoreText}`,
        recommendation: "CLARIFY that the documented reason still applies. Do not choose the drug or the dose here.",
        basis,
      });
    } else if (valve || patient.age == null || score >= (female ? 3 : 2) || nonSex >= 1) {
      const high = valve || score >= (female ? 3 : 2);
      add({
        ruleId: "problem-af-anticoag",
        key: "af",
        category: "Optimization",
        severity: high ? "high" : "moderate",
        drug,
        title: aspirinOnly ? "Aspirin is not anticoagulation for atrial fibrillation" : "Atrial fibrillation without an anticoagulant",
        why: `${aspirinOnly ? `${names(antiplatelets)} is the only antithrombotic. ` : "No oral anticoagulant is on the discharge list. "}${scoreText} ${patient.age == null ? "Age was not entered, so the score may be low. " : ""}${!high && patient.age != null ? "At this score anticoagulation is reasonable to consider, not required. " : ""}Ask for any documented contraindication to anticoagulation.`,
        recommendation: valve
          ? "CLARIFY warfarin. Do not start apixaban or another DOAC for a mechanical valve."
          : patient.age == null
            ? "CLARIFY age and the CHA2DS2-VASc score before judging anticoagulation. Do not choose the drug or the dose here."
            : high
              ? "CLARIFY anticoagulation. Do not choose the drug or the dose here. Aspirin alone is not stroke prevention for AF."
              : "Consider anticoagulation after a shared decision. This is a suggestion, not an order.",
        basis,
      });
    }
  }

  if (problemOn(patient, "pregnancy")) {
    const hits = on(list, (med) => hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "arni") || hasClass(med, "statin") || hasClass(med, "quinolone") || hasClass(med, "tetracycline") || med.drugId === "warfarin" || med.drugId === "methotrexate" || med.drugId === "valproate" || med.drugId === "isotretinoin" || med.drugId === "mycophenolate" || med.drugId === "misoprostol" || med.drugId === "topiramate" || med.drugId === "phenytoin" || med.drugId === "carbamazepine" || med.drugId === "lithium");
    if (hits.length) {
      add({
        ruleId: "problem-pregnancy-risk",
        key: hits.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: names(hits),
        title: "Teratogenic or fetotoxic medicine in pregnancy",
        why: `${names(hits)} with pregnancy on the problem list. These drugs are avoided in pregnancy.`,
        recommendation: "Stop or replace only with an obstetric and prescriber decision. Do not invent the alternative dose.",
        basis: "Per labeling — ACE inhibitors, ARBs, ARNIs, warfarin, statins, methotrexate, valproate, isotretinoin, tetracyclines, fluoroquinolones, mycophenolate, misoprostol, topiramate, phenytoin, carbamazepine, and lithium are contraindicated or avoided in pregnancy.",
      });
    }
    const spiro = on(list, (med) => med.drugId === "spironolactone");
    if (spiro.length) {
      add({
        ruleId: "problem-pregnancy-risk",
        key: "spironolactone",
        category: "DDI",
        severity: "moderate",
        drug: names(spiro),
        title: "Spironolactone in pregnancy",
        why: `${names(spiro)} with pregnancy on the problem list. The label warns of antiandrogenic effects and feminization of a male fetus.`,
        recommendation: "CLARIFY with obstetrics before it continues. Do not invent a replacement dose.",
        basis: "Per labeling — spironolactone can cause antiandrogenic effects and feminization of a male fetus.",
      });
    }
  }

  if (problemOn(patient, "seizure")) {
    const threshold = on(list, (med) => med.drugId === "tramadol" || med.drugId === "bupropion" || med.drugId === "meperidine" || med.drugId === "cefepime" || hasClass(med, "carbapenem") || hasClass(med, "quinolone") || (hasClass(med, "penicillin") && /million\s+units/i.test(med.raw || "")));
    if (threshold.length) {
      add({
        ruleId: "problem-seizure-threshold",
        key: threshold.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "moderate",
        drug: names(threshold),
        title: "Medicine that can lower the seizure threshold",
        why: `${names(threshold)} with a seizure disorder.`,
        recommendation: "CLARIFY whether this drug should stay. Do not invent a replacement dose.",
        basis: "Per labeling — tramadol, bupropion, meperidine, carbapenems, fluoroquinolones, cefepime, and high-dose penicillins (million-unit regimens) can lower the seizure threshold. Oral cephalexin is not flagged here.",
      });
    }
    const dropped = missing(home, list, (med) => AED_IDS.has(med.drugId));
    if (dropped.length) {
      add({
        ruleId: "problem-seizure-omission",
        key: dropped.map((med) => med.drugId).sort().join("+"),
        category: "Omission",
        severity: "high",
        drug: names(dropped),
        title: "Home antiepileptic is missing at discharge",
        why: `${names(dropped)} is on the home list and not on the discharge list, with a seizure disorder.`,
        recommendation: "CLARIFY whether the antiepileptic was stopped on purpose. Do not invent the restart dose.",
        basis: "AAN epilepsy quality measures — an established antiepileptic should not be omitted at discharge without a documented plan. Do not invent the restart dose.",
      });
    }
  }

  if (problemOn(patient, "parkinson")) {
    const blocked = on(list, (med) => HIGH_DOPAMINE_BLOCK.has(med.drugId));
    const blockedModerate = on(list, (med) => ["aripiprazole", "brexpiprazole", "cariprazine", "paliperidone", "loxapine", "lumateperone"].includes(med.drugId));
    if (blocked.length) {
      add({
        ruleId: "problem-parkinson-block",
        key: blocked.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: names(blocked),
        title: "Dopamine blocker in Parkinson disease",
        why: `${names(blocked)} blocks dopamine and can worsen Parkinson symptoms.`,
        recommendation: "Stop the dopamine blocker unless a specialist has documented an exception. Do not invent the replacement dose.",
        basis: "AAN Parkinson guideline and product labeling — metoclopramide, promethazine, typical antipsychotics, droperidol, risperidone, olanzapine, and most other D2 blockers are avoided. Quetiapine, clozapine, and pimavanserin are not flagged here.",
      });
    }
    if (blockedModerate.length) {
      add({
        ruleId: "problem-parkinson-block",
        key: "aripiprazole",
        category: "DDI",
        severity: "moderate",
        drug: names(blockedModerate),
        title: "Dopamine blocker in Parkinson disease",
        why: `${names(blockedModerate)} has dopamine blockade and can worsen Parkinson symptoms. The risk is lower than with strong D2 blockers, and it still needs a reason.`,
        recommendation: "CLARIFY whether this antipsychotic should stay. Do not start it as a Parkinson treatment, and do not invent a replacement dose.",
        basis: "AAN Parkinson guideline — aripiprazole is not a preferred antipsychotic in Parkinson disease.",
      });
    }
    const dropped = missing(home, list, (med) => med.drugId === "carbidopa-levodopa");
    if (dropped.length) {
      add({
        ruleId: "problem-parkinson-omission",
        key: "carbidopa-levodopa",
        category: "Omission",
        severity: "high",
        drug: names(dropped),
        title: "Carbidopa/levodopa is missing at discharge",
        why: "Home carbidopa/levodopa is not on the discharge list.",
        recommendation: "CLARIFY whether it was stopped on purpose. Do not invent the restart dose.",
        basis: "AAN Parkinson guideline — carbidopa/levodopa should not disappear between the home list and the discharge list.",
      });
    }
    const droppedOther = missing(home, list, (med) => PARKINSON_OTHER.has(med.drugId));
    if (droppedOther.length) {
      add({
        ruleId: "problem-parkinson-omission",
        key: droppedOther.map((med) => med.drugId).sort().join("+"),
        category: "Omission",
        severity: "high",
        drug: names(droppedOther),
        title: "Home Parkinson medicine is missing at discharge",
        why: `${names(droppedOther)} is on the home list and not on the discharge list.`,
        recommendation: "CLARIFY whether the dopamine agonist, amantadine, MAO-B inhibitor, entacapone, or benztropine was stopped on purpose. Do not invent the restart dose.",
        basis: "AAN Parkinson guideline — dopamine agonists, amantadine, MAO-B inhibitors, and entacapone should not be omitted at discharge without a documented plan.",
      });
    }
  }

  if (problemOn(patient, "cirrhosis")) {
    const systemicNsaids = nsaids.filter((med) => !med.topical && !["topical", "td", "ophth", "otic"].includes(med.route) && !(med.drugId === "aspirin" && med.strengthValue != null && med.strengthValue <= 100));
    if (systemicNsaids.length) {
      add({
        ruleId: "problem-cirrhosis-nsaid",
        key: systemicNsaids.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: names(systemicNsaids),
        title: "NSAID in cirrhosis",
        why: `${names(systemicNsaids)} in cirrhosis can cause renal failure and bleeding. Topical NSAIDs and aspirin 100 mg or less are not included.`,
        recommendation: "Stop the NSAID. Do not invent a substitute dose.",
        basis: "AASLD guidance — avoid NSAIDs in cirrhosis.",
      });
    }
    const apap = on(list, (med) => med.drugId === "acetaminophen" || med.apapSecond);
    for (const med of apap) {
      const daily = dailyMg(med);
      add({
        ruleId: "problem-cirrhosis-apap",
        key: med.drugId,
        category: "Dose adjustment",
        severity: daily != null && daily > 2000 ? "high" : "moderate",
        drug: lineLabel(med),
        title: daily != null && daily > 2000 ? "Acetaminophen is over 2 g/day in cirrhosis" : "Acetaminophen dose in cirrhosis needs a check",
        why: daily != null ? `${lineLabel(med)} is about ${daily} mg/day of acetaminophen. Cirrhosis is usually kept at or under 2 g/day.` : `${lineLabel(med)} is on the list and the daily acetaminophen amount was not parsed.`,
        recommendation: daily != null && daily > 2000 ? "CLARIFY a lower daily total. Do not invent the new sig." : "CLARIFY the daily acetaminophen total. Do not invent a dose.",
        basis: "AASLD guidance — limit acetaminophen in cirrhosis, commonly to 2 g/day.",
      });
    }
    const sedating = benzos.concat(opioids).concat(on(list, (med) => hasClass(med, "hypnotic") || hasClass(med, "zdrug") || hasClass(med, "gabapentinoid")));
    if (sedating.length) {
      add({
        ruleId: "problem-cirrhosis-cns",
        key: sedating.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "moderate",
        drug: names(sedating),
        title: "Sedative or opioid in cirrhosis",
        why: `${names(sedating)} can precipitate hepatic encephalopathy.`,
        recommendation: "CLARIFY whether it can stop or be reduced. Do not invent a dose.",
        basis: "AASLD guidance — benzodiazepines, opioids, Z-drugs, and gabapentinoids raise encephalopathy and sedation risk in cirrhosis.",
      });
    }
    const indicated = problemOn(patient, "gerd") || problemOn(patient, "gib") || ppis.some((med) => lineMentions(med, /ulcer|reflux|\bgerd\b|bleed|barrett|esophagitis|dyspepsia|h\.?\s*pylori/i)) || /ulcer|reflux|gerd|bleed/i.test(patient.problems || "");
    if (ppis.length && !indicated) {
      add({
        ruleId: "problem-cirrhosis-ppi",
        key: "ppi",
        category: "Optimization",
        severity: "moderate",
        drug: names(ppis),
        title: "PPI in cirrhosis without a documented indication",
        why: `${names(ppis)} has no GERD, ulcer, or bleed indication on the list.`,
        recommendation: "CLARIFY the indication or stop the PPI. Do not invent a dose.",
        basis: "AASLD guidance — use a PPI in cirrhosis only for a documented indication.",
      });
    }
  }

  if (problemOn(patient, "he") && !on(list, (med) => med.drugId === "lactulose").length && !on(list, (med) => med.drugId === "rifaximin").length) {
    add({
      ruleId: "problem-he-treatment",
      key: "he",
      category: "Omission",
      severity: "high",
      drug: "Lactulose or rifaximin",
      title: "No lactulose or rifaximin for hepatic encephalopathy",
      why: "Hepatic encephalopathy is on the problem list and neither lactulose nor rifaximin is on the discharge list.",
      recommendation: "CLARIFY the encephalopathy plan. Do not invent a dose.",
      basis: "AASLD hepatic encephalopathy guidance — lactulose is first-line; rifaximin is add-on prevention.",
    });
  }

  if (problemOn(patient, "gib")) {
    if (nsaids.length) {
      add({
        ruleId: "problem-gib-nsaid",
        key: nsaids.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: names(nsaids),
        title: "NSAID after a GI bleed",
        why: `${names(nsaids)} with a GI bleed history.`,
        recommendation: "Stop the NSAID unless a short monitored course is documented. Do not invent a substitute dose.",
        basis: "Per labeling and standard GI practice — NSAIDs are avoided after a GI bleed.",
      });
    }
    const thin = oralAc.concat(antiplatelets).concat(on(list, (med) => hasClass(med, "parenteral_anticoagulant")));
    if (thin.length && !ppis.length) {
      add({
        ruleId: "problem-gib-ppi",
        key: thin.map((med) => med.drugId).sort().join("+"),
        category: "Optimization",
        severity: "moderate",
        drug: names(thin),
        title: "Antithrombotic after a GI bleed, with no PPI",
        why: `${names(thin)} is on the list after a GI bleed, and no PPI is ordered. This is the bleed-history gap, not the dual-therapy check.`,
        recommendation: "CLARIFY gastroprotection. Do not invent a PPI dose.",
        basis: "ACG/standard GI practice — a PPI is considered when an anticoagulant or antiplatelet continues after a GI bleed.",
      });
    }
  }

  if (problemOn(patient, "qt")) {
    const hits = on(list, (med) => !QT_MODERATE.has(med.drugId) && (QT_HIGH.has(med.drugId) || hasClass(med, "qt_high_risk") || hasClass(med, "macrolide") || hasClass(med, "quinolone") || hasClass(med, "azole")));
    const moderate = on(list, (med) => !hits.includes(med) && (QT_MODERATE.has(med.drugId) || hasClass(med, "qt")));
    for (const med of on(list, (item) => item.drugId === "citalopram")) {
      const daily = dailyMg(med);
      if (patient.age != null && patient.age >= 60 && daily != null && daily > 20 && !hits.includes(med)) hits.push(med);
    }
    if (hits.length) {
      add({
        ruleId: "problem-qt-drug",
        key: hits.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: names(hits),
        title: "QT-prolonging medicine with a QT history",
        why: `${names(hits)} added to a history of QT prolongation.`,
        recommendation: "CLARIFY whether it can be stopped or replaced. Do not invent a dose. Check potassium and magnesium.",
        basis: "CredibleMeds and product labeling — ondansetron, haloperidol, quetiapine, citalopram above 20 mg/day after age 60, macrolides, fluoroquinolones, methadone, azoles, amiodarone, sotalol, dofetilide, escitalopram, hydroxyzine, and trazodone prolong the QT interval.",
      });
    }
    if (moderate.length) {
      add({
        ruleId: "problem-qt-drug",
        key: moderate.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "moderate",
        drug: names(moderate),
        title: "QT-prolonging medicine with a QT history",
        why: `${names(moderate)} can prolong the QT interval. The risk is lower than with the known-risk drugs, and a QT history still matters.`,
        recommendation: "CLARIFY whether it should stay. Do not invent a dose. Check potassium and magnesium.",
        basis: "CredibleMeds — olanzapine and risperidone have a conditional or possible QT risk and are flagged at moderate severity.",
      });
    }
  }

  if (problemOn(patient, "transplant")) {
    const calcineurin = on(list, (med) => med.drugId === "tacrolimus" || med.drugId === "cyclosporine");
    const partners = on(list, (med) => hasClass(med, "azole") || hasClass(med, "macrolide") || hasClass(med, "nondhp_ccb") || hasClass(med, "rifamycin"));
    if (calcineurin.length && partners.length) {
      add({
        ruleId: "problem-transplant-interact",
        key: partners.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: `${names(calcineurin)} + ${names(partners)}`,
        title: "Interacting drug with a calcineurin inhibitor",
        why: `${names(partners)} changes tacrolimus or cyclosporine levels.`,
        recommendation: "CLARIFY a level plan with the transplant team. Do not invent a new milligram dose.",
        basis: "Per labeling — azoles, macrolides, diltiazem, verapamil, and rifampin change calcineurin-inhibitor exposure.",
      });
    }
    const dropped = missing(home, list, (med) => IMMUNOSUPPRESSANTS.has(med.drugId));
    if (dropped.length) {
      add({
        ruleId: "problem-transplant-omission",
        key: dropped.map((med) => med.drugId).sort().join("+"),
        category: "Omission",
        severity: "high",
        drug: names(dropped),
        title: "Home immunosuppressant is missing at discharge",
        why: `${names(dropped)} is on the home list and not on the discharge list.`,
        recommendation: "CLARIFY with the transplant team before it stays off. Do not invent the restart dose.",
        basis: "Transplant labeling and AST practice — tacrolimus, cyclosporine, mycophenolate, azathioprine, sirolimus, everolimus, and chronic prednisone should not disappear at discharge. Do not invent the restart dose.",
      });
    }
  }

  const psychProblem = ["depression", "anxiety", "bipolar", "schizophrenia", "insomnia"].some((id) => problemOn(patient, id));
  if (psychProblem && patient.disposition === "snf") {
    const fresh = on(list, (med) => (hasClass(med, "antidepressant") || hasClass(med, "antipsychotic") || hasClass(med, "benzo") || hasClass(med, "hypnotic")) && !on(home, (item) => item.drugId === med.drugId).length);
    if (fresh.length) {
      add({
        ruleId: "problem-psych-new",
        key: fresh.map((med) => med.drugId).sort().join("+"),
        category: "SNF requirement",
        severity: "moderate",
        drug: names(fresh),
        title: "New psychotropic at a SNF needs an indication",
        why: `${names(fresh)} is new at discharge and a psychiatric problem is listed.`,
        recommendation: "CLARIFY the indication and the SNF consent or diagnosis documentation. Do not invent a dose.",
        basis: "CMS psychotropic requirements cited by the SNF reference: a new psychotropic needs an indication and consent.",
      });
    }
  }
  const serotonergic = on(list, (med) => hasClass(med, "ssri") || hasClass(med, "snri"));
  const psychDenied = ["depression", "anxiety", "bipolar", "schizophrenia", "insomnia"].some((id) => negatedProblemIds(`${patient.problemOther || ""}\n${patient.problemDisplay || ""}`).has(id));
  if (!psychDenied && serotonergic.length && oralAc.length) {
    add({
      ruleId: "problem-ssri-bleed",
      key: serotonergic.map((med) => med.drugId).sort().join("+"),
      category: "DDI",
      severity: "moderate",
      drug: `${names(serotonergic)} + ${names(oralAc)}`,
      title: "SSRI or SNRI with an anticoagulant",
      why: `${names(serotonergic)} plus ${names(oralAc)} raises bleed risk.`,
      recommendation: "CLARIFY whether both should continue. Do not invent a dose.",
      basis: "Per labeling — SSRIs and SNRIs increase bleeding risk, including with anticoagulants.",
    });
  }

  if (problemOn(patient, "myasthenia")) {
    const high = quinolones;
    const other = on(list, (med) => hasClass(med, "aminoglycoside") || hasClass(med, "macrolide") || hasClass(med, "beta_blocker") || hasClass(med, "magnesium"));
    if (high.length) {
      add({
        ruleId: "problem-myasthenia",
        key: high.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: names(high),
        title: "Fluoroquinolone in myasthenia gravis",
        why: `${names(high)} has a boxed warning for worsening myasthenia.`,
        recommendation: "Avoid the fluoroquinolone. Do not invent the replacement dose.",
        basis: "Per labeling — fluoroquinolones carry a boxed warning for myasthenia gravis.",
      });
    }
    if (other.length) {
      add({
        ruleId: "problem-myasthenia-other",
        key: other.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "moderate",
        drug: names(other),
        title: "Drug that can worsen myasthenia gravis",
        why: `${names(other)} can worsen neuromuscular weakness.`,
        recommendation: "CLARIFY whether it should stay. Do not invent a dose.",
        basis: "Per labeling — aminoglycosides, macrolides, magnesium, and beta blockers can worsen myasthenia gravis.",
      });
    }
  }

  const chei = on(list, (med) => ["donepezil", "rivastigmine", "galantamine"].includes(med.drugId));
  const anticholinergic = on(list, (med) => STRONG_ANTICHOLINERGIC.has(med.drugId) || URINARY_ANTICHOLINERGIC.has(med.drugId) || hasClass(med, "anticholinergic") || hasClass(med, "tca"));
  if (chei.length && anticholinergic.length) {
    add({
      ruleId: "ddi-ach-chei",
      key: anticholinergic.map((med) => med.drugId).sort().join("+"),
      category: "DDI",
      severity: "high",
      drug: `${names(anticholinergic)} + ${names(chei)}`,
      title: "Anticholinergic opposes a cholinesterase inhibitor",
      why: `${names(anticholinergic)} blocks the effect of ${names(chei)}. A Beers card on the same medicine does not replace this conflict.`,
      recommendation: "CLARIFY stopping the anticholinergic. Do not invent a replacement dose.",
      basis: "An anticholinergic and a cholinesterase inhibitor (donepezil, rivastigmine, or galantamine) oppose each other. This card is separate from the Beers age check.",
    });
  }

  if (problemOn(patient, "dementia")) {
    const hits = on(list, (med) => STRONG_ANTICHOLINERGIC.has(med.drugId) || URINARY_ANTICHOLINERGIC.has(med.drugId) || hasClass(med, "antipsychotic") || hasClass(med, "anticholinergic") || hasClass(med, "tca"))
      .filter((med) => !(patient.age != null && patient.age >= 65 && hasClass(med, "beers")));
    if (hits.length) {
      add({
        ruleId: "problem-dementia-cns",
        key: hits.map((med) => med.drugId).sort().join("+"),
        category: "Optimization",
        severity: "moderate",
        drug: names(hits),
        title: "Anticholinergic or antipsychotic in dementia",
        why: `${names(hits)} with dementia. This card is the disease-specific check. A generic Beers card is not repeated for the same medicine at age 65 or older.`,
        recommendation: "CLARIFY deprescribing. Do not invent a replacement dose.",
        basis: "AGS Beers Criteria 2023 — avoid strong anticholinergics and use antipsychotics in dementia only for a specific indication.",
      });
    }
  }

  if (problemOn(patient, "falls")) {
    const bp = on(list, (med) => hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "beta_blocker") || hasClass(med, "ccb") || hasClass(med, "thiazide"));
    const changed = bp.filter((med) => {
      const prior = on(home, (item) => item.drugId === med.drugId)[0];
      if (!prior) return true;
      return prior.strengthValue != null && med.strengthValue != null && med.strengthValue > prior.strengthValue;
    });
    if (changed.length) {
      add({
        ruleId: "problem-falls-bp",
        key: changed.map((med) => med.drugId).sort().join("+"),
        category: "Optimization",
        severity: "moderate",
        drug: names(changed),
        title: "New or higher antihypertensive with a falls history",
        why: `${names(changed)} is new or higher than the home dose, and falls are on the problem list. Sedative Beers checks are separate and are not repeated here.`,
        recommendation: "CLARIFY the blood-pressure goal and fall precautions. Do not invent a lower dose.",
        basis: "AGS Beers Criteria 2023 — new or intensified antihypertensives raise fall risk.",
      });
    }
    const sedatives = on(list, (med) => hasClass(med, "opioid") || hasClass(med, "gabapentinoid") || hasClass(med, "benzo") || hasClass(med, "zdrug") || hasClass(med, "hypnotic") || hasClass(med, "muscle_relaxant") || med.drugId === "trazodone" || med.drugId === "mirtazapine")
      .filter((med) => !(patient.age != null && patient.age >= 65 && hasClass(med, "beers")));
    if (sedatives.length) {
      add({
        ruleId: "problem-falls-cns",
        key: sedatives.map((med) => med.drugId).sort().join("+"),
        category: "Optimization",
        severity: "moderate",
        drug: names(sedatives),
        title: "Sedative or CNS-active drug with a falls history",
        why: `${names(sedatives)} adds sedation or CNS effects on top of a falls history. A generic Beers card is not repeated for the same medicine at age 65 or older.`,
        recommendation: "CLARIFY whether it can stop or be reduced. Do not invent a lower dose.",
        basis: "AGS Beers Criteria 2023 — opioids, gabapentinoids, trazodone, mirtazapine, Z-drugs, benzodiazepines, and muscle relaxants raise fall risk.",
      });
    }
  }

  if ((problemOn(patient, "asthma") || problemOn(patient, "copd")) && on(list, (med) => hasClass(med, "nonselective_bb")).length) {
    const hits = on(list, (med) => hasClass(med, "nonselective_bb"));
    add({
      ruleId: "problem-airway-bb",
      key: hits.map((med) => med.drugId).sort().join("+"),
      category: "DDI",
      severity: "high",
      drug: names(hits),
      title: "Nonselective beta blocker in asthma or COPD",
      why: `${names(hits)} can provoke bronchospasm.`,
      recommendation: "CLARIFY a cardioselective alternative if a beta blocker is still required. Do not invent the dose.",
      basis: "Per labeling — propranolol, nadolol, carvedilol, labetalol, and sotalol are nonselective and are avoided in reactive airway disease.",
    });
  }

  const hfText = `${patient.problems || ""} ${patient.problemOther || ""}`;
  const hfEf = patient.ef == null || patient.ef === "" ? null : Number(patient.ef);
  const hfrefByEf = hfEf != null && !Number.isNaN(hfEf) && hfEf <= 40;
  const hfrefNamed = /\bhfref\b/i.test(hfText);
  const hfpefNamed = /\bhfpef\b|preserved ejection fraction/i.test(hfText);
  if (!hfResolvedOnly(patient) && (problemOn(patient, "hf") || patient.chf || hfrefByEf || hfrefNamed || hfpefNamed)) {
    const nondhp = on(list, (med) => hasClass(med, "nondhp_ccb") && !med.topical && !["topical", "pr", "td", "ophth", "otic"].includes(med.route) && !/ointment|rectal|per rectum/i.test(med.raw || ""));
    if (nondhp.length) {
      const ef = hfEf;
      const hfref = hfrefByEf || hfrefNamed;
      const hfpef = !hfref && ((ef != null && ef >= 50) || hfpefNamed);
      if (!hfpef) {
        add({
          ruleId: "problem-hf-nondhp",
          key: nondhp.map((med) => med.drugId).sort().join("+"),
          category: "DDI",
          severity: hfref ? "high" : "moderate",
          drug: names(nondhp),
          title: "Non-dihydropyridine calcium blocker in heart failure",
          why: hfref
            ? `${names(nondhp)} depresses contractility in HFrEF. The NSAID-in-heart-failure check is separate.`
            : `${names(nondhp)} is on the list and heart failure is listed without an ejection fraction. HFpEF is not an automatic stop.`,
          recommendation: hfref
            ? "Stop the non-dihydropyridine calcium blocker. Do not invent a substitute dose."
            : "CLARIFY. Stop diltiazem or verapamil only when this is HFrEF. Enter the EF.",
          basis: "AHA/ACC heart-failure guidance — avoid diltiazem and verapamil in HFrEF (EF 40% or less). HFpEF is not given this stop.",
        });
      }
    }
    const tzd = on(list, (med) => hasClass(med, "tzd"));
    if (tzd.length) {
      add({
        ruleId: "problem-hf-tzd",
        key: tzd.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: names(tzd),
        title: "Thiazolidinedione in heart failure",
        why: `${names(tzd)} causes fluid retention.`,
        recommendation: "CLARIFY stopping it. Do not invent the diabetes replacement dose.",
        basis: "Per labeling — pioglitazone is contraindicated in symptomatic heart failure.",
      });
    }
    const dron = on(list, (med) => med.drugId === "dronedarone");
    if (dron.length) {
      const dText = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;
      const nyha4 = /\bnyha\s*(?:functional\s*)?(?:class\s*)?(?:iv|4)\b|\bclass\s+(?:iv|4)\b/i.test(dText);
      const decomp = /\bdecompensat\w*|\badhf\b|\b(?:recent|current|this)\s+(?:hf|chf|heart failure)\s+(?:admission|exacerbation|hospitali[sz]ation)\b|\b(?:hf|chf|heart failure)\s+exacerbation\b|\bacute\s+(?:on\s+chronic\s+)?(?:systolic\s+|diastolic\s+)?(?:hf|chf|heart failure)\b/i.test(dText);
      const permanentAf = /\bpermanent\s+(?:af|afib|a-?fib|atrial fibrillation)\b/i.test(dText) && !/\b(?:not|non|no longer)\s+permanent\b/i.test(dText);
      const why = [nyha4 ? "NYHA class IV" : "", decomp ? "recent decompensation" : "", permanentAf ? "permanent atrial fibrillation" : ""].filter(Boolean);
      add({
        ruleId: "problem-hf-dronedarone",
        key: dron.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: why.length ? "high" : "moderate",
        drug: names(dron),
        title: "Dronedarone in heart failure",
        why: `${names(dron)} is on the list and heart failure is on the problem list${why.length ? `, with ${why.join(", ")} documented` : ""}. Dronedarone is contraindicated in NYHA class IV or recently decompensated heart failure, and in permanent atrial fibrillation. It can worsen heart failure in other patients too.`,
        recommendation: why.length ? "CLARIFY stopping dronedarone. Do not invent a substitute antiarrhythmic or dose." : "CLARIFY whether dronedarone should stay, and confirm the heart-failure class and recent course. Do not invent a substitute antiarrhythmic or dose.",
        basis: "Per labeling (boxed warning) — dronedarone increases the risk of death, stroke, and heart failure in decompensated heart failure or permanent AF.",
      });
    }
    // v69: avoid-in-HF list additions
    const hfrefHere = hfrefByEf || hfrefNamed;
    const class1 = on(list, (med) => ["flecainide", "propafenone", "disopyramide"].includes(med.drugId));
    if (class1.length) {
      add({
        ruleId: "problem-hf-class1",
        key: class1.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: hfrefHere ? "high" : "moderate",
        drug: names(class1),
        title: hfrefHere ? "Class I antiarrhythmic in HFrEF" : "Class I antiarrhythmic in heart failure",
        why: `${names(class1)} is on the list and heart failure is in this review${hfrefHere ? " with a reduced EF" : ""}. Class IC agents (flecainide, propafenone) and disopyramide are negative inotropes and raise the risk of death and worsening heart failure, especially in HFrEF or structural heart disease.`,
        recommendation: hfrefHere
          ? "CLARIFY stopping it. These agents are harmful in HFrEF. Do not invent a substitute antiarrhythmic or dose."
          : "CLARIFY whether it should stay, and confirm the EF and any structural heart disease. Do not invent a substitute antiarrhythmic or dose.",
        basis: "2022 AHA/ACC/HFSA heart failure guideline — class IC antiarrhythmics and disopyramide are harmful in HFrEF (class 3: Harm). Per labeling (CAST; disopyramide negative inotropy).",
      });
    }
    const dpp4 = on(list, (med) => /^(?:saxagliptin|alogliptin|saxagliptin-metformin|alogliptin-metformin|alogliptin-pioglitazone|dapagliflozin-saxagliptin)$/.test(med.drugId || ""));
    if (dpp4.length) {
      add({
        ruleId: "problem-hf-dpp4",
        key: dpp4.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "moderate",
        drug: names(dpp4),
        title: "Saxagliptin or alogliptin in heart failure",
        why: `${names(dpp4)} is on the list and heart failure is in this review. Saxagliptin and alogliptin carry a label warning for heart-failure hospitalization (SAVOR-TIMI 53, EXAMINE).`,
        recommendation: "CLARIFY a switch. Sitagliptin or linagliptin are DPP-4 options without this signal, and an SGLT2 inhibitor treats both diabetes and heart failure. Do not invent a dose.",
        basis: "Per labeling (FDA 2016 heart-failure warning for saxagliptin and alogliptin). 2022 AHA/ACC/HFSA heart failure guideline.",
      });
    }
    const itra = on(list, (med) => med.drugId === "itraconazole" && !med.topical && !["topical", "td", "ophth", "otic"].includes(med.route));
    if (itra.length) {
      add({
        ruleId: "problem-hf-itraconazole",
        key: "itraconazole",
        category: "DDI",
        severity: "moderate",
        drug: names(itra),
        title: "Itraconazole in heart failure",
        why: `${names(itra)} is on the list and heart failure is in this review. Itraconazole is a negative inotrope; the label warns against use in heart failure or a history of it, especially for onychomycosis. It is also a strong CYP3A4 inhibitor.`,
        recommendation: "CLARIFY whether itraconazole is needed. For onychomycosis it should not be used in heart failure. Check CYP3A4 interactions. Do not invent a substitute or dose.",
        basis: "Per labeling (boxed warning) — itraconazole: congestive heart failure, negative inotropy; do not use for onychomycosis in CHF or a history of CHF.",
      });
    }
  }

  // v69: vericiguat with a nitrate, riociguat, or a PDE5 inhibitor
  {
    const veri = on(list, (med) => med.drugId === "vericiguat");
    const partner = on(list, (med) => hasClass(med, "nitrate") || hasClass(med, "pde5") || med.drugId === "riociguat");
    if (veri.length && partner.length) {
      add({
        ruleId: "ddi-vericiguat",
        key: ["vericiguat", ...partner.map((med) => med.drugId)].sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: `${names(veri)} + ${names(partner)}`,
        title: "Vericiguat with a nitrate, riociguat, or a PDE5 inhibitor",
        why: `${names(veri)} is on the list with ${names(partner)}. Vericiguat with another soluble guanylate cyclase stimulator (riociguat) is contraindicated, and use with a nitrate or a PDE5 inhibitor is not recommended because of hypotension.`,
        recommendation: "CLARIFY which agent stays. Do not combine them. Do not invent a dose.",
        basis: "Per labeling — Verquvo (vericiguat): contraindicated with other sGC stimulators; concomitant PDE5 inhibitors and nitrates not recommended.",
      });
    }
  }

  // dronedarone in permanent AF without heart failure: contraindicated by labeling
  {
    const dronNoHf = on(list, (med) => med.drugId === "dronedarone");
    const hfHere = !hfResolvedOnly(patient) && (problemOn(patient, "hf") || (patient.ef != null && patient.ef !== "" && Number(patient.ef) <= 40) || /\bhfref\b/i.test(`${patient.problems || ""}`) || /\bhfpef\b|preserved ejection fraction/i.test(`${patient.problems || ""}`));
    const pText = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;
    const permAf = /\bpermanent\s+(?:af|afib|a-?fib|atrial fibrillation)\b/i.test(pText) && !/\b(?:not|non|no longer)\s+permanent\b/i.test(pText);
    if (dronNoHf.length && permAf && !hfHere) {
      add({
        ruleId: "problem-af-dronedarone-permanent",
        key: "dronedarone",
        category: "DDI",
        severity: "high",
        drug: names(dronNoHf),
        title: "Dronedarone in permanent atrial fibrillation",
        why: `${names(dronNoHf)} is on the list and permanent atrial fibrillation is documented. Dronedarone is contraindicated in permanent AF (patients who will not or cannot be restored to sinus rhythm).`,
        recommendation: "CLARIFY stopping dronedarone. Do not invent a substitute antiarrhythmic or dose.",
        basis: "Per labeling (boxed warning) — dronedarone doubles the risk of death, stroke, and hospitalization for heart failure in permanent AF.",
      });
    }
  }

  if ((problemOn(patient, "bph") || problemOn(patient, "incontinence")) && on(list, (med) => URINARY_ANTICHOLINERGIC.has(med.drugId) || hasClass(med, "tca") || hasClass(med, "anticholinergic") || hasClass(med, "decongestant") || (problemOn(patient, "incontinence") && hasClass(med, "diuretic"))).length) {
    const hits = on(list, (med) => URINARY_ANTICHOLINERGIC.has(med.drugId) || hasClass(med, "tca") || hasClass(med, "anticholinergic") || hasClass(med, "decongestant") || (problemOn(patient, "incontinence") && hasClass(med, "diuretic")));
    add({
      ruleId: "problem-urinary",
      key: hits.map((med) => med.drugId).sort().join("+"),
      category: "DDI",
      severity: "moderate",
      drug: names(hits),
      title: "Drug that can worsen urinary symptoms",
      why: `${names(hits)} with BPH, retention, or incontinence. Anticholinergics and decongestants worsen retention. Diuretics can worsen incontinence.`,
      recommendation: "CLARIFY whether it should stay. Do not invent a dose.",
      basis: "AGS Beers Criteria 2023 — avoid strong anticholinergics in urinary retention. Decongestants can worsen retention. Diuretics can worsen incontinence.",
    });
  }

  if (problemOn(patient, "osa") && (opioids.length || benzos.length || on(list, (med) => hasClass(med, "hypnotic") || hasClass(med, "gabapentinoid")).length)) {
    const hits = opioids.concat(benzos).concat(on(list, (med) => hasClass(med, "hypnotic") || hasClass(med, "gabapentinoid")));
    add({
      ruleId: "problem-osa-sedative",
      key: [...new Set(hits.map((med) => med.drugId))].sort().join("+"),
      category: "DDI",
      severity: "moderate",
      drug: names(hits),
      title: "Sedative or opioid with sleep apnea",
      why: `${names(hits)} can worsen obstruction and hypoventilation.`,
      recommendation: "CLARIFY whether it can stop. Do not invent a dose.",
        basis: "American Academy of Sleep Medicine caution — opioids, benzodiazepines, sedative-hypnotics, and gabapentinoids can worsen OSA.",
    });
  }

  if (mechanicalValve(patient)) {
    if (doacs.length) {
      add({
        ruleId: "problem-valve-doac",
        key: doacs.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: names(doacs),
        title: "DOAC with a mechanical heart valve",
        why: `${names(doacs)} is not a substitute for warfarin with a mechanical valve.`,
        recommendation: "Stop the DOAC and CLARIFY warfarin. Do not invent the warfarin dose.",
        basis: "AHA/ACC valve guidance and DOAC labeling — DOACs are contraindicated with a mechanical heart valve. Warfarin is required.",
      });
    } else if (!warfarin.length) {
      add({
        ruleId: "problem-valve-warfarin",
        key: "warfarin",
        category: "Omission",
        severity: "high",
        drug: "Mechanical heart valve",
        title: "Mechanical valve without warfarin",
        why: "A mechanical heart valve is listed and warfarin is not on the discharge list.",
        recommendation: "CLARIFY warfarin. Do not invent the dose or the INR goal.",
        basis: "AHA/ACC valve guidance — a mechanical valve requires warfarin.",
      });
    }
  }

  if (problemOn(patient, "tobacco")) {
    const cessation = on(list, (med) => hasClass(med, "nrt") || med.drugId === "varenicline");
    if (!cessation.length) {
    add({
      ruleId: "problem-tobacco",
      key: "cessation",
      category: "Optimization",
      severity: "moderate",
      drug: "Tobacco use",
      title: "Tobacco cessation was not addressed",
      why: "Tobacco use is on the problem list and no nicotine replacement or varenicline is ordered.",
      recommendation: "CLARIFY an offer of cessation therapy. Do not pick the product or the dose.",
      basis: "USPSTF — ask about tobacco and offer cessation treatment. Nicotine replacement or varenicline on the list satisfies this prompt.",
    });
    }
    const affected = on(list, (med) => med.drugId === "clozapine" || med.drugId === "olanzapine");
    if (affected.length) {
      add({
        ruleId: "problem-tobacco-antipsychotic",
        key: affected.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "moderate",
        drug: names(affected),
        title: "Smoking changes clozapine or olanzapine levels",
        why: `${names(affected)} is induced by smoking through CYP1A2. Stopping cigarettes in the hospital raises the level.`,
        recommendation: "CLARIFY a level or a dose review if smoking status changed. Do not invent the new dose.",
        basis: "Per labeling — tobacco smoke induces CYP1A2 and lowers clozapine and olanzapine levels. Abstinence raises them.",
      });
    }
  }

  if (problemOn(patient, "substance")) {
    add({
      ruleId: "problem-substance",
      key: "substance",
      category: "Optimization",
      severity: "moderate",
      drug: "Other substance use",
      title: "Substance use needs a medication review",
      why: "Other substance use is on the problem list. Withdrawal, interactions, and the discharge plan are not checked by a dose rule.",
      recommendation: "CLARIFY the substance, withdrawal treatment, and interactions. Do not invent a dose.",
      basis: "TCP optimize step — substance use changes which sedatives, opioids, and discharge counseling are safe.",
    });
  }

  if (problemOn(patient, "pah")) {
    add({
      ruleId: "problem-pah",
      key: "pah",
      category: "Optimization",
      severity: "moderate",
      drug: "Pulmonary hypertension",
      title: "Pulmonary hypertension regimen needs a check",
      why: "Pulmonary hypertension is on the problem list. Specialty drugs are easy to drop between lists.",
      recommendation: "CLARIFY that the specialty regimen is still intended and that new drugs were reviewed. Do not invent a dose.",
      basis: "CHEST/AHA pulmonary hypertension guidance — specialty PAH therapy is easy to omit at discharge and new drugs need an interaction check. Do not invent a dose.",
    });
  }

  if (problemOn(patient, "sensory")) {
    add({
      ruleId: "problem-sensory",
      key: "counsel",
      category: "Optimization",
      severity: "info",
      drug: "Hearing or vision impairment",
      title: "Counseling needs a hearing or vision plan",
      why: "Hearing or vision impairment is on the problem list.",
      recommendation: "Use large-print or verbal counseling and confirm the patient can read the labels. Do not change doses for this.",
      basis: "TCP education step — discharge labeling has to be usable if hearing or vision is impaired.",
    });
  }
}

/**
 * Guideline gaps are consider-adding suggestions, not orders.
 * They use the discharge list only. No dose is ever proposed.
 * Guideline text is compiled into this file. Nothing is fetched at runtime.
 */


const DOC = "If not started, document the reason (contraindication, intolerance, or deferred to outpatient).";
const NO_DOSE = "No dose is suggested here.";

const HF_BASIS = "2022 AHA/ACC/HFSA guideline for the management of heart failure and the 2024 ACC expert consensus decision pathway for HFrEF. A suggestion, not an order.";
const HTN_BASIS = "2025 AHA/ACC guideline for high blood pressure. A suggestion, not an order.";
const LIPID_BASIS = "2018 AHA/ACC/multisociety cholesterol guideline and the 2022 ACC expert consensus decision pathway on nonstatin therapies. A suggestion, not an order.";
const DM_BASIS = "ADA Standards of Care in Diabetes—2026. A suggestion, not an order.";
const CKD_BASIS = "KDIGO 2024 clinical practice guideline for the evaluation and management of chronic kidney disease. A suggestion, not an order.";
const CAD_BASIS = "2023 AHA/ACC guideline for chronic coronary disease and the 2025 ACC/AHA guideline for acute coronary syndromes. A suggestion, not an order.";
const AF_BASIS = "2023 ACC/AHA/ACCP/HRS guideline for the diagnosis and management of atrial fibrillation. Anticoagulation stays on its own rule. A suggestion, not an order.";
const STROKE_BASIS = "2021 AHA/ASA guideline for the prevention of stroke in patients with stroke and transient ischemic attack. A suggestion, not an order.";
const COPD_BASIS = "GOLD 2025 global strategy for the prevention, diagnosis, and management of COPD. A suggestion, not an order.";
const BONE_BASIS = "2020 AACE/ACE postmenopausal osteoporosis algorithm and the Bone Health and Osteoporosis Foundation clinician's guide. A suggestion, not an order.";

const LONG_AIRWAY = new Set([
  "tiotropium", "umeclidinium", "umeclidinium-vilanterol",
  "fluticasone-salmeterol", "budesonide-formoterol",
  "fluticasone-umeclidinium-vilanterol", "fluticasone-vilanterol",
  "tiotropium-olodaterol", "budesonide-glycopyrrolate-formoterol",
  "mometasone-formoterol", "formoterol", "arformoterol", "salmeterol",
  "indacaterol", "revefenacin",
]);
const SABA = new Set(["albuterol", "albuterol-ipratropium"]);
const STOP_RAS = ["lisinopril", "enalapril", "ramipril", "losartan", "valsartan", "entresto", "sacubitril", "arni", "ace inhibitor", "arb"];

let guideCtx = null;

function ageBand(age) {
  if (age == null) return "age not entered";
  if (age < 40) return "under 40";
  if (age <= 64) return "40–64";
  if (age <= 74) return "65–74";
  return "75 or older";
}

function ignorableUnknown(med) {
  return /\b(multivitamin|multi-vitamin|\bmvi\b|vitamins?|fish oil|omega-3|ensure|boost|glucerna|oxygen|\bo2\b|electrolytes?|probiotics?|supplements?|nutrition|thiamine|folic acid|ascorbic|glucose tabs?|dextrose|coq\s*-?\s*10|coenzyme q|ubiquinol|turmeric|curcumin|melatonin|biotin|collagen|glucosamine|chondroitin|psyllium|cranberry|elderberry|milk thistle|cinnamon|garlic|ginger)\b/i.test(med.raw || "");
}

function unknownHints(med) {
  const text = med.raw || "";
  const hints = [];
  if (/[a-z]statin\b/i.test(text)) hints.push("statin");
  if (/gliflozin\b/i.test(text)) hints.push("sglt2");
  if (/\b[a-z]+pril\b|\b[a-z]+sartan\b/i.test(text)) hints.push("ras");
  if (/[a-z]olol\b/i.test(text)) hints.push("bb");
  if (/glutide\b/i.test(text) || (/[a-z]tide\b/i.test(text) && !/peptide/i.test(text))) hints.push("glp");
  return hints;
}

function hintsForRule(ruleId) {
  if (/statin/.test(ruleId)) return ["statin"];
  if (/sglt|dm-organ/.test(ruleId)) return ["sglt2", "glp"];
  if (/ras|ace|arni|htn-compelling|htn-dual/.test(ruleId)) return ["ras"];
  if (/-bb/.test(ruleId)) return ["bb"];
  if (/mra|finerenone/.test(ruleId)) return ["mra"];
  if (/loop/.test(ruleId)) return ["loop"];
  if (/antiplatelet|p2y12|antithrombotic/.test(ruleId)) return ["antiplatelet"];
  if (/copd/.test(ruleId)) return ["inhaler"];
  return [];
}

function pushGuide(add, spec) {
  let clarify = !!spec.clarify;
  let why = spec.why;
  const wanted = hintsForRule(spec.ruleId);
  const unknownLines = (guideCtx && guideCtx.unknownLines) || [];
  const matched = wanted.length
    ? unknownLines.filter((line) => line.hints.some((hint) => wanted.includes(hint)))
    : [];
  if (spec.missing !== false && wanted.length && guideCtx) guideCtx.sawClassGap = true;
  if (matched.length && spec.missing !== false) {
    clarify = true;
    const n = matched.length;
    why += ` ${n} line${n === 1 ? "" : "s"} not recognized that could be this class.`;
  }
  const recommendation = String(spec.recommendation || "").replace(/^CLARIFY\b/i, "Confirm");
  add({
    ruleId: spec.ruleId,
    key: spec.key || spec.ruleId,
    category: "Guideline gap",
    severity: clarify || spec.moderate ? "moderate" : "info",
    drug: spec.drug,
    title: spec.title,
    why,
    recommendation,
    basis: spec.basis,
    brief: spec.brief || `${spec.title}. ${recommendation}`,
    hideMd: !!spec.hideMd,
    forceMd: !!spec.forceMd,
  });
}

function guideRenalNumber(patient, crcl) {
  if (patient.egfr != null) return patient.egfr;
  if (crcl != null) return crcl;
  return null;
}

function guideRenalLabel(patient, crcl) {
  if (patient.egfr != null) {
    return patient.egfrEstimated ? `eGFR ~${patient.egfr} (stage estimate, not a measured eGFR)` : `eGFR ${patient.egfr}`;
  }
  if (crcl != null) return `CrCl ${crcl} mL/min by Cockcroft-Gault (not an eGFR)`;
  return "eGFR and CrCl not entered";
}

function guideBarrier(patient, crcl) {
  const k = patient.k == null ? "potassium not entered" : "potassium entered";
  const sbp = patient.sbp == null ? "SBP not entered" : "SBP entered";
  const pregnancy = problemOn(patient, "pregnancy") ? "pregnancy checked" : "pregnancy not checked";
  return `Barriers checked: ${k}; ${guideRenalLabel(patient, crcl)}; ${sbp}; heart rate is not a field on this form; allergies reviewed without copying the free text; ${pregnancy}. ${DOC} ${NO_DOSE}`;
}

function guideMention(patient, pattern) {
  const blob = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;
  const re = new RegExp(pattern, "ig");
  let match;
  while ((match = re.exec(blob))) {
    const before = blob.slice(Math.max(0, match.index - 48), match.index);
    const sentence = before.slice(Math.max(before.lastIndexOf("."), before.lastIndexOf("\n")) + 1);
    if (/\b(?:no|not|denies|denied|without|w\/o|ruled out|negative for|no evidence of|no history of|no known|resolved)\b/i.test(sentence)) continue;
    const after = blob.slice(match.index + match[0].length, match.index + match[0].length + 24);
    if (/^\s*(?:resolved|ruled out|negative)\b/i.test(after)) continue;
    return true;
  }
  return false;
}

function userStopped(patient, phrases) {
  const stops = patient.intentionalStops || [];
  if (!stops.length) return false;
  const blob = phrases.join(" ").toLowerCase();
  if (stops.includes("sglt2") && /sglt|flozin|jardiance|farxiga/.test(blob)) return true;
  if (stops.includes("ras") && /lisinopril|entresto|arni|losartan|ace inhibitor|\barb\b/.test(blob)) return true;
  if (stops.includes("bb") && /carvedilol|metoprolol|bisoprolol|beta blocker/.test(blob)) return true;
  if (stops.includes("mra") && /spironolactone|eplerenone|aldactone|\bmra\b/.test(blob)) return true;
  if (stops.includes("loop") && /furosemide|bumetanide|torsemide|\bloop\b/.test(blob)) return true;
  if (stops.includes("statin") && /statin|atorvastatin|rosuvastatin/.test(blob)) return true;
  return false;
}

function guideStopped(patient, pta, phrases) {
  if (userStopped(patient, phrases)) return true;
  const marker = "intentionally\\s+stopped|intentional(?:ly)?\\s+stop|stopped\\s+intentionally|held\\s+for\\s+hyperk\\w*|on purpose|dc\\s+intentional";
  let raw = `${patient.monitoringNotes || ""}\n${(pta || []).map((med) => med.raw || "").join("\n")}`;
  raw = raw
    .replace(/\b(?:was\s+)?not\s+intentionally\s+stopped\b/gi, " ")
    .replace(/\bd\/c\b/gi, "dc")
    .replace(/[()[\]–—:-]+/g, " ");
  raw = raw.replace(new RegExp(`[,;]\\s*(?=${marker})`, "gi"), " ");
  const clauses = raw.split(/\s*[;.]\s*|\s*,\s*|\s+(?=\b(?:plan|start|continue|resume)\b)/i);
  return phrases.some((phrase) => {
    const word = String(phrase).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?:${marker})(?:\\s+\\w+){0,6}\\s+${word}\\b|\\b${word}\\b(?:\\s+\\w+){0,6}\\s+(?:${marker})`, "i");
    return clauses.some((clause) => re.test(clause));
  });
}

function named(meds, pred) {
  return meds.filter(pred).map((med) => med.label).filter(Boolean);
}

function hasAny(meds, pred) {
  return meds.some(pred);
}

function isSystemicBb(med) {
  return hasClass(med, "beta_blocker") && !hasClass(med, "ophthalmic");
}

function isEvidenceBb(med) {
  return hasClass(med, "evidence_bb") && !hasClass(med, "ophthalmic");
}

function isRas(med) {
  return hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "arni");
}

function isHfMra(med) {
  return med.drugId === "spironolactone" || med.drugId === "eplerenone";
}

function isSglt(med) {
  return hasClass(med, "sglt2");
}

function isLoop(med) {
  return hasClass(med, "loop");
}

function isBpMed(med) {
  if (hasClass(med, "ophthalmic")) return false;
  return isRas(med) || hasClass(med, "thiazide") || hasClass(med, "ccb")
    || isSystemicBb(med) || hasClass(med, "antihypertensive") || hasClass(med, "vasodilator");
}

function isRateAgent(med) {
  if (hasClass(med, "ophthalmic")) return false;
  return isSystemicBb(med) || hasClass(med, "nondhp_ccb") || hasClass(med, "antiarrhythmic") || med.drugId === "digoxin";
}

function isP2y12(med) {
  return med.switch === "p2y12";
}

function isAntiplatelet(med) {
  return hasClass(med, "antiplatelet");
}

function isAnticoagulant(med) {
  return hasClass(med, "anticoagulant");
}

function hasT1(patient) {
  if ((patient.problemIds || []).includes("dm1")) return true;
  return /\b(type 1 diabetes|t1dm|dm1)\b/i.test(patient.problems || "");
}

function hasT2(patient) {
  if ((patient.problemIds || []).includes("dm2")) return true;
  const text = patient.problems || "";
  const stripped = text.replace(/\b(?:gestational diabetes|pre-?diabetes|diabetes insipidus|family history of diabetes)\b/gi, " ");
  if (/\b(type 2 diabetes|t2dm|dm2)\b/i.test(stripped)) return true;
  if (hasT1(patient)) return false;
  return /\bdiabetes\b/i.test(stripped);
}

function hasCkd(patient) {
  return ["ckd", "ckd3a", "ckd3b", "ckd4", "ckd5", "esrd"].some((id) => problemOn(patient, id));
}

function hasAscvd(patient) {
  return guideCad(patient) || problemOn(patient, "stroke") || problemOn(patient, "pad");
}

const HF_CONGEST_RE = "\\b(?:edema|oedema|congestion|congested|(?:volume|fluid)\\s+overload(?:ed)?|hypervolemi\\w*|orthopnea|pnd|paroxysmal nocturnal dyspnea|jvd|jugular venous (?:distension|distention)|elevated jvp|rales|crackles|weight gain|decompensated\\s+(?:hf|chf|heart failure)|acute decompensated|adhf|anasarca)\\b";

/* v69: congestion signs for the loop-diuretic prompt at any EF. Negation reaches back across a wrapped
   line ("No\nedema", "Denies orthopnea,\nedema", "resolved:\nedema") and forward ("edema\nresolved"). */
function hfCongested(patient) {
  const blob = `${patient.problemOther || ""}\n${patient.problems || ""}\n${patient.monitoringNotes || ""}`;
  const re = new RegExp(HF_CONGEST_RE, "ig");
  const cue = /\b(?:no|not|denies|denied|without|w\/o|ruled out|negative for|no evidence of|no history of|no known|resolved|resolution of|absent)\b/gi;
  let match;
  while ((match = re.exec(blob))) {
    const pre = blob.slice(Math.max(0, match.index - 90), match.index);
    if (/\b(?:macular|cerebral|corneal|laryngeal|airway|scrotal|bone marrow|vasogenic)\s*$/i.test(pre)) continue;
    // sentence window: back to the last . or ; and back over line breaks only when the earlier line
    // is unfinished (ends with a comma, a cue word, or "and"/"or") or holds nothing but a cue
    let seg = pre.slice(Math.max(pre.lastIndexOf("."), pre.lastIndexOf(";")) + 1);
    const lines = seg.split("\n");
    let keep = lines.pop();
    while (lines.length) {
      const prev = lines.pop();
      if (/(?:,|\b(?:and|or|of|for|no|not|denies|denied|without|resolved|negative)\s*:?)\s*$/i.test(prev) || /^\s*(?:no|denies|denied|resolved|negative|absent|none)\s*:?\s*$/i.test(prev)) keep = `${prev}\n${keep}`;
      else break;
    }
    let negated = false;
    let c;
    cue.lastIndex = 0;
    while ((c = cue.exec(keep))) {
      const between = keep.slice(c.index + c[0].length);
      if (/^(?:resolved|resolution of)$/i.test(c[0])) {
        // "edema resolved, now with orthopnea": the cue belongs to the earlier word
        if (/^\s*:/.test(between)) negated = true;
        else negated = !/[,]|\b(?:now|but|with|new|however)\b/i.test(between);
      } else {
        negated = !/\b(?:but|however|now|with|has|have|had|reports?)\b/i.test(between);
      }
    }
    if (negated) continue;
    const after = blob.slice(match.index + match[0].length, match.index + match[0].length + 30);
    if (/^\s*(?:[:\-\u2013\u2014(]\s*)?(?:(?:has|is|now|fully|completely|been)\s+)*(?:resolved|ruled out|negative|none|absent|gone|denied)\b/i.test(after)) continue;
    return true;
  }
  return false;
}

/* v72: bare "Stage B" counts only beside a heart-failure term (HF, CHF, heart failure, cardiomyopathy, LV dysfunction, ACC/AHA, AHA).
   A "Stage B" line that holds nothing else (or only "asymptomatic" / an EF) still counts when an EF or HF is on the chart.
   "colon cancer, stage B" never counts, even with an EF 40 or less. */
const STAGE_B_OTHER_RE = /\b(?:cancer|carcinoma|ca|lymphoma|leuk[a]?emia|melanoma|myeloma|colon|colorectal|rectal|breast|prostate|lung|ovarian|cervical|bladder|gastric|pancrea\w*|hodgkin|dukes|binet|rai|bclc|ann arbor|tnm|tumou?r|neoplasm|malignan\w*|ckd|kidney|renal|liver|hepatic|hepatitis|cirrhosis|copd|gold|ulcer|pressure|injury|retinopathy|glaucoma|macular|dementia|parkinson\w*)\b/i;
const STAGE_B_HF_RE = /\b(?:hf|chf|heart failure|cardiomyopathy|(?:lv|left ventricular)\s+(?:systolic\s+)?dysfunction|acc\/?aha|aha)\b/i;
function stageBBare(patient, text) {
  const re = /\bstage\s*b\b/gi;
  let m;
  while ((m = re.exec(text))) {
    const end = m.index + m[0].length;
    const segStart = text.lastIndexOf("\n", m.index - 1) + 1;
    let segEnd = text.slice(end).search(/\n/);
    segEnd = segEnd < 0 ? text.length : end + segEnd;
    const line = text.slice(segStart, segEnd);
    const beforeAll = text.slice(Math.max(segStart, m.index - 24), m.index);
    const afterAll = text.slice(end, Math.min(segEnd, end + 24));
    const before = beforeAll.slice(Math.max(beforeAll.lastIndexOf(","), beforeAll.lastIndexOf("."), 0));
    const after = afterAll.split(/[,.]/)[0];
    if (STAGE_B_OTHER_RE.test(before) || STAGE_B_OTHER_RE.test(after)) continue;
    const near = `${beforeAll} ${afterAll}`;
    if (STAGE_B_HF_RE.test(near)) {
      const hb = new RegExp(STAGE_B_HF_RE.source, "gi");
      let close = false;
      let hm;
      while ((hm = hb.exec(beforeAll))) if (beforeAll.length - (hm.index + hm[0].length) <= 6) close = true;
      const ha = afterAll.search(STAGE_B_HF_RE);
      if (ha >= 0 && ha <= 12) close = true;
      if (close || !STAGE_B_OTHER_RE.test(beforeAll)) return true;
      continue;
    }
    const left = line
      .replace(/\bstage\s*b\b/gi, " ")
      .replace(/\basymptomatic\b|\bno (?:hf |heart failure )?symptoms\b|\bwithout (?:hf |heart failure )?symptoms\b/gi, " ")
      .replace(/\b(?:lv\s*ef|lvef|ef|ejection fraction)\b\s*(?:of|is|was|=|:|~|approximately|approx\.?|about)?\s*[<>≤≥]?\s*\d{1,2}(?:\s*(?:-|–|to)\s*\d{1,2})?\s*%?/gi, " ")
      .replace(/\b(?:lv\s*ef|lvef|ef|ejection fraction)\b/gi, " ")
      .replace(/[^A-Za-z]+/g, " ")
      .trim();
    if (!left && (patient.ef != null || problemOn(patient, "hf") || patient.chf)) return true;
  }
  return false;
}

/* v69: Stage B (asymptomatic structural heart disease / LV dysfunction). */
function hfAsymptomatic(patient) {
  const text = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;
  const stageB = /\bstage\s*b[ \t]+(?:congestive[ \t]+)?(?:heart failure|hf|chf)\b|\b(?:heart failure|hf|chf)[ \t]*[,:(-]?[ \t]*stage\s*b\b|\b(?:acc\/)?aha\s+stage\s*b\b|\bacc\/aha\s+stage\s*b\b|\bpre-?\s?heart failure\b|\basymptomatic\s+(?:lv|left ventricular)\s+(?:systolic\s+)?dysfunction\b|\basymptomatic\s+(?:(?:ischemic|ischaemic|nonischemic|non-ischemic|dilated|idiopathic|hypertensive)\s+)?(?:heart failure|hf|cardiomyopathy|reduced ef|low ef)\b|\b(?:lv|left ventricular)\s+(?:systolic\s+)?dysfunction[\s,;(:-]*(?:with\s+)?(?:no|without)\s+(?:hf\s+|heart failure\s+)?symptoms/i.test(text)
    || stageBBare(patient, text)
    || (!problemOn(patient, "hf") && /\basymptomatic\b[\s,;:(-]*(?:with\s+|and\s+)?(?:an?\s+)?(?:lv\s*ef|lvef|ef|ejection fraction)\b|\b(?:lv\s*ef|lvef|ef|ejection fraction)\s*(?:of|is|was|=|:|~)?\s*\d{1,2}\s*%?[\s,;(-]+(?:and\s+)?asymptomatic\b/i.test(text));
  const nyha1 = /\bnyha\s*(?:functional\s*)?(?:class\s*)?(?:i|1)\b(?![\s-]*(?:i|v|\/|-\s*ii))/i.test(text) && /\b(?:asymptomatic|no (?:hf |heart failure )?symptoms|without (?:hf |heart failure )?symptoms)\b/i.test(text);
  if (!stageB && !nyha1) return false;
  if (/\bnyha\s*(?:functional\s*)?(?:class\s*)?(?:ii[ab]?|iii[ab]?|iv|2|3[ab]?|4)\b|\bdecompensat\w*|\badhf\b|\bsymptomatic heart failure\b/i.test(text.replace(/\basymptomatic\b/gi, ""))) return false;
  if (hfCongested(patient)) return false;
  return true;
}

/* v69: heart failure with improved EF (HFimpEF): prior EF 40% or less, now above 40%. */
function hfImproved(patient) {
  if (patient.ef != null && patient.ef <= 40) return false;
  const text = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;
  if (/\bhfimpef\b|\bhfrecef\b|\b(?:hf|heart failure)\s+(?:with|w\/)\s+(?:improved|recovered)\s+(?:ef|ejection fraction)\b|\b(?:improved|recovered)\s+(?:lv\s*)?(?:ef|ejection fraction)\b/i.test(text)) return true;
  // v71: "EF recovered to 55%", "history of HFrEF, EF now 55%", "prior EF 25%, now 55%", "EF 25% improved to 55%".
  if (/\b(?:lv\s*ef|lvef|ef|ejection fraction)\s+(?:has\s+|have\s+)?(?:improved|recovered|normali[sz]ed)\b/i.test(text)) return true;
  const above = patient.ef != null && patient.ef > 40;
  if (above && /\b(?:history of|hx of|h\/o|prior|previous(?:ly)?|former(?:ly)?|known|old)\s+(?:hfref|hf with reduced ef|heart failure with reduced (?:ef|ejection fraction)|systolic (?:hf|heart failure|dysfunction)|reduced ef|cardiomyopathy|lv dysfunction)\b/i.test(text)) return true;
  if (/\bhfref\b[^.\n]{0,25}\b(?:now\s+|currently\s+)?(?:recovered|improved|normali[sz]ed)\b/i.test(text)) return true;
  return above && efParse(text).priorLow;
}

function isHfSglt(med) {
  return isSglt(med) && !/^(?:canagliflozin|ertugliflozin|bexagliflozin)/.test(med.drugId || "");
}

function hfLoopGap(patient, pta, meds) {
  if (!phenotype(patient) || hfAsymptomatic(patient)) return false;
  if ((meds || []).some(isLoop)) return false;
  if (guideStopped(patient, pta, ["furosemide", "bumetanide", "torsemide", "ethacrynic", "loop"])) return false;
  return hfCongested(patient);
}

function hasHf(patient) {
  if (hfResolvedOnly(patient)) return false;
  if (patient.hfGapReview === false) return false;
  return problemOn(patient, "hf") || !!patient.chf;
}

function phenotype(patient) {
  if (!hasHf(patient)) return null;
  const text = `${patient.problems || ""} ${patient.monitoringNotes || ""}`;
  if (patient.ef != null) {
    if (patient.ef <= 40) return "hfref";
    if (patient.ef <= 49) return "hfmref";
    return "hfpef";
  }
  if (/hfref|reduced ejection/i.test(text)) return "hfref";
  if (/hfmref|mildly reduced/i.test(text)) return "hfmref";
  if (/hfpef|preserved ejection/i.test(text)) return "hfpef";
  return "unknown";
}

function statinBand(med) {
  const value = med.strengthValue;
  if (value == null) return "unknown";
  if (med.drugId === "atorvastatin") return value >= 40 ? "high" : value >= 10 ? "moderate" : "low";
  if (med.drugId === "rosuvastatin" || med.drugId === "rosuvastatin-ezetimibe") return value >= 20 ? "high" : value >= 5 ? "moderate" : "low";
  if (med.drugId === "simvastatin") return value >= 20 ? "moderate" : "low";
  if (med.drugId === "pravastatin" || med.drugId === "lovastatin") return value >= 40 ? "moderate" : "low";
  if (med.drugId === "pitavastatin") return value >= 2 ? "moderate" : "low";
  return "unknown";
}

function statinIntolerant(patient) {
  return /statin[\s-]*intoleran|intoleran\w*(?:\s+\w+){0,3}\s+statin|statin[\s-]*myalgia|rhabdomyolysis|\brhabdo\b|myopath|myalgia/i.test(`${patient.allergiesText || ""} ${patient.monitoringNotes || ""} ${patient.problems || ""}`);
}

function onDialysis(patient) {
  return problemOn(patient, "esrd") || guideMention(patient, "\\bdialysis\\b|hemodialysis");
}

function decompensatedLiver(patient) {
  return patient.childPugh === "B" || patient.childPugh === "C" || problemOn(patient, "he") || guideMention(patient, "decompensated|ascites");
}

function statinLiver(patient) {
  if (decompensatedLiver(patient)) return "decompensated";
  if (patient.childPugh === "A" || guideMention(patient, "compensated")) return "";
  if (problemOn(patient, "cirrhosis") || guideMention(patient, "\\bcirrhosis\\b")) return "unknown";
  return "";
}

function pregnant(patient) {
  return problemOn(patient, "pregnancy");
}

function stopApplies(patient, key) {
  const kind = phenotype(patient);
  if (key === "mra" || key === "bb" || key === "loop") return kind === "hfref";
  if (key === "ras") return kind === "hfref" || guideCad(patient) || problemOn(patient, "htn") || hasCkd(patient);
  if (key === "sglt2") return !!kind || (hasT2(patient) && (hasAscvd(patient) || hasCkd(patient))) || (hasCkd(patient) && albuminuriaState(patient) === "yes");
  if (key === "statin") return hasAscvd(patient) || hasT2(patient) || hasCkd(patient);
  return false;
}

function aceAllergy(patient) {
  return (patient.allergyClasses || []).includes("acei");
}

function guideCad(patient) {
  return problemOn(patient, "cad") || (patient.problemIds || []).includes("acs") || guideMention(patient, "\\b(?:nstemi|stemi|acs|stent|pci|cabg|des|drug-eluting|myocardial infarction|\\bmi\\b)\\b");
}

function angioedema(patient) {
  return /angioedema/i.test(patient.allergiesText || "");
}

function clarifyReasons(patient, crcl, opts) {
  const reasons = [];
  const renal = guideRenalNumber(patient, crcl);
  if (opts.k && patient.k == null) reasons.push("potassium was not entered");
  if (opts.kHigh != null && patient.k != null && patient.k > opts.kHigh) reasons.push(`K ${patient.k} is above ${opts.kHigh}`);
  if (opts.renal && renal == null) reasons.push("eGFR and CrCl were not entered");
  if (opts.renalBelow != null && renal != null && renal < opts.renalBelow) reasons.push(`${guideRenalLabel(patient, crcl)} is under ${opts.renalBelow}`);
  if (opts.sbp && patient.sbp == null) reasons.push("SBP was not entered");
  if (opts.sbpBelow != null && patient.sbp != null && patient.sbp < opts.sbpBelow) reasons.push(`SBP ${patient.sbp} is under ${opts.sbpBelow}`);
  if (opts.pregnancy && problemOn(patient, "pregnancy")) reasons.push("pregnancy is checked");
  if (opts.extra) reasons.push(...opts.extra);
  return reasons;
}

function queueSglt(ctx, spec) {
  if (!ctx.sgltQueued) {
    ctx.sgltQueued = spec;
    return;
  }
  if (spec.also) ctx.sgltQueued.why += ` Also indicated: ${spec.also}.`;
  if (spec.clarify) {
    ctx.sgltQueued.clarify = true;
    ctx.sgltQueued.recommendation = spec.recommendation || ctx.sgltQueued.recommendation;
  }
}

function emitSglt(ctx) {
  const spec = ctx.sgltQueued;
  if (!spec) return;
  if (pregnant(ctx.patient)) {
    spec.clarify = true;
    spec.why += " Avoid an SGLT2 inhibitor in pregnancy.";
    spec.recommendation = "Avoid an SGLT2 inhibitor in pregnancy.";
    spec.title = "Avoid an SGLT2 inhibitor in pregnancy";
  }
  pushGuide(ctx.add, spec);
}

function addHeartFailure(ctx) {
  const kind = phenotype(ctx.patient);
  if (!kind) return;
  const { meds, patient, crcl, barriers } = ctx;
  if (patient.efRange && patient.efFromText) {
    pushGuide(ctx.add, {
      ruleId: "guide-hf-ef-range",
      drug: "Ejection fraction",
      title: "EF was typed as a range that crosses 40%: confirm the EF",
      why: `The typed EF range is ${patient.efRange.lo}\u2013${patient.efRange.hi}%, and it crosses 40%. The lower number (${patient.efRange.lo}%) is used, so this reads as HFrEF (EF 40% or less). If the true EF is above 40%, the HFrEF checks may not apply.`,
      recommendation: "CONFIRM the EF. Enter a single EF value in the EF box. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: false,
      missing: false,
    });
  }
  const sgltOn = hasAny(meds, isSglt) || guideStopped(patient, ctx.pta, ["sglt2", "dapagliflozin", "empagliflozin", "sotagliflozin", "jardiance", "farxiga"]);
  if (hfAsymptomatic(patient)) {
    addStageB(ctx, kind);
    return;
  }
  const loopOn = hasAny(meds, isLoop);
  const loopStopped = guideStopped(patient, ctx.pta, ["furosemide", "bumetanide", "torsemide", "ethacrynic", "loop"]);
  const congested = hfCongested(patient);
  if (congested && !loopOn && !loopStopped) {
    const loopReasons = clarifyReasons(patient, crcl, { sbp: true, sbpBelow: 90 });
    pushGuide(ctx.add, {
      ruleId: "guide-hf-loop",
      drug: "Loop diuretic",
      title: "Congestion is noted and no loop diuretic is on the discharge list",
      why: `Signs of congestion are noted (edema, volume overload, orthopnea, JVD, rales, weight gain, or decompensation). A loop diuretic for congestion is recommended at every EF (class 1). Examples: furosemide, bumetanide, torsemide, or ethacrynic acid. ${loopReasons.length ? `Needs clarification: ${loopReasons.join("; ")}.` : "No pressure barrier was found in the entered fields."}`,
      barriers,
      recommendation: loopReasons.length
        ? "CLARIFY volume status and blood pressure before considering a loop diuretic."
        : "Consider a loop diuretic if the patient is still congested. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: loopReasons.length > 0,
      moderate: true,
    });
  }
  if (hasAny(meds, isSglt) && !hasAny(meds, isHfSglt)) {
    pushGuide(ctx.add, {
      ruleId: "guide-hf-sglt2-agent",
      drug: "SGLT2 inhibitor",
      title: "Switch to an SGLT2 inhibitor studied in heart failure",
      why: `${named(meds, isSglt).join(", ")} is on the list. It treats diabetes but is not an SGLT2 inhibitor with heart-failure outcome data, so it does not count as the heart-failure SGLT2 inhibitor.`,
      recommendation: "Consider switching to dapagliflozin, empagliflozin, or sotagliflozin. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: false,
      missing: false,
    });
  }
  if (hfImproved(patient)) {
    addImproved(ctx);
    return;
  }
  if (kind === "unknown") {
    const hfBox = (patient.problemIds || []).includes("hf") || !!patient.chf;
    const hfResolved = !hfBox && hfResolvedOnly(patient) || /\b(?:h\/o|hx of|history of|prior|remote)\b[^.\n]{0,30}\b(?:heart failure|chf|hf)\b|\b(?:heart failure|chf|hf)\b[^.\n]{0,30}\bhistory\b/i.test(`${patient.problems || ""} ${patient.problemOther || ""}`);
    if (!sgltOn && !hfResolved) {
      queueSglt(ctx, {
        ruleId: "guide-hf-sglt2",
        drug: "SGLT2 inhibitor",
        title: "Heart failure with EF not entered: SGLT2 inhibitor not on the discharge list",
        why: "Heart failure is checked and EF was not entered. An SGLT2 inhibitor is recommended across the EF range (HFrEF, HFmrEF, and HFpEF). Examples: dapagliflozin, empagliflozin, or sotagliflozin.",
        recommendation: "CLARIFY the EF and whether an SGLT2 inhibitor should be on the list. Do not start one when eGFR is under 20 or with type 1 diabetes or DKA risk.",
        basis: HF_BASIS,
        clarify: true,
        also: "heart failure",
      });
    }
    return;
  }
  const sgltReasons = clarifyReasons(patient, crcl, {
    renal: true,
    renalBelow: 20,
    sbp: true,
    sbpBelow: 100,
    pregnancy: true,
    extra: [
      ...(hasT1(patient) ? ["type 1 diabetes (DKA risk with an SGLT2 inhibitor)"] : []),
      ...(guideMention(patient, "\\bdka\\b|diabetic ketoacidosis") ? ["DKA is noted"] : []),
    ],
  });
  if ((kind === "hfmref" || kind === "hfpef") && !sgltOn) {
    const label = kind === "hfmref" ? "HFmrEF (EF 41–49%)" : "HFpEF (EF 50% or higher)";
    const dialysis = onDialysis(patient);
    queueSglt(ctx, {
      ruleId: "guide-hf-sglt2",
      drug: "SGLT2 inhibitor",
      title: `${label}: SGLT2 inhibitor not on the discharge list`,
      why: `${label}. An SGLT2 inhibitor is recommended. ${kind === "hfmref" ? "An ARNI or ACE inhibitor or ARB, an evidence-based beta blocker, and an MRA may be considered. They are not required pillars here." : "The other HFrEF pillars are not assumed for HFpEF."} Examples: dapagliflozin, empagliflozin, or sotagliflozin. ${dialysis ? "Dialysis or ESRD is listed, so this is not a routine start." : ""} ${sgltReasons.length ? `Needs clarification: ${sgltReasons.join("; ")}.` : "No renal, pressure, type 1 diabetes, or pregnancy barrier was found in the entered fields."}`,
      recommendation: sgltReasons.length || dialysis
        ? "Confirm kidney function before an SGLT2 inhibitor. Do not start one when eGFR is under 20 or type 1 diabetes or DKA risk is present."
        : "Consider an SGLT2 inhibitor. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: sgltReasons.length > 0 || dialysis,
      also: label,
    });
    return;
  }
  if (kind !== "hfref") return;

  const rasOn = hasAny(meds, isRas);
  const rasStopped = guideStopped(patient, ctx.pta, STOP_RAS);
  const evidence = named(meds, isEvidenceBb);
  const otherBb = meds.filter((med) => isSystemicBb(med) && !isEvidenceBb(med));
  const bbStopped = guideStopped(patient, ctx.pta, ["carvedilol", "metoprolol", "bisoprolol", "beta blocker"]);
  const mraOn = hasAny(meds, isHfMra);
  const mraStopped = guideStopped(patient, ctx.pta, ["spironolactone", "eplerenone", "aldactone", "mra"]);
  const present = [rasOn, evidence.length > 0, mraOn, hasAny(meds, isHfSglt)].filter(Boolean).length;
  const rasNames = named(meds, isRas).join(", ");
  const aceAndArni = hasAny(meds, (med) => hasClass(med, "acei")) && hasAny(meds, (med) => hasClass(med, "arni"));
  const arbAndArni = hasAny(meds, (med) => hasClass(med, "arb") && !hasClass(med, "arni")) && hasAny(meds, (med) => hasClass(med, "arni"));
  const lines = [
    `GDMT summary for HFrEF${patient.ef != null ? ` (EF ${patient.ef}%)` : ""}: ${present}/4 pillars.`,
    rasOn
      ? `RAS blocker present (${rasNames})${aceAndArni || arbAndArni ? ". An ACE inhibitor or ARB is still on the list with an ARNI. An ACE inhibitor needs a 36 hour washout before an ARNI" : ""}${angioedema(patient) ? ". Angioedema is in the allergy text" : ""}.`
      : rasStopped
        ? "RAS blocker not on the discharge list (intentionally not started)."
        : "RAS blocker missing. ARNI is preferred. An ACE inhibitor or ARB is the alternative. An ACE inhibitor needs a 36 hour washout before an ARNI.",
    evidence.length
      ? `Evidence-based beta blocker present (${evidence.join(", ")})${otherBb.length ? `. Another beta blocker is also listed (${named(otherBb, () => true).join(", ")}), and that agent is not evidence-based for HFrEF` : ""}.`
      : otherBb.length
        ? `Evidence-based beta blocker missing. ${named(otherBb, () => true).join(", ")} is on the list and is not evidence-based for HFrEF (carvedilol, metoprolol succinate, or bisoprolol).`
        : bbStopped
          ? "Evidence-based beta blocker not on the discharge list (intentionally not started)."
          : "Evidence-based beta blocker missing (carvedilol, metoprolol succinate, or bisoprolol).",
    mraOn
      ? `MRA present (${named(meds, isHfMra).join(", ")})${patient.k != null && patient.k > 5 ? `. K is ${patient.k}, which is above 5.0` : ""}.`
      : mraStopped
        ? "MRA not on the discharge list (intentionally not started)."
        : "MRA missing (spironolactone or eplerenone).",
    hasAny(meds, isHfSglt)
      ? `SGLT2 inhibitor present (${named(meds, isHfSglt).join(", ")}).`
      : hasAny(meds, isSglt)
        ? `SGLT2 inhibitor on the list (${named(meds, isSglt).join(", ")}) is not one with heart-failure data; dapagliflozin, empagliflozin, or sotagliflozin count.`
      : sgltOn
        ? "SGLT2 inhibitor not on the discharge list (intentionally not started)."
        : "SGLT2 inhibitor missing (dapagliflozin, empagliflozin, or sotagliflozin).",
    loopOn
      ? `Loop diuretic present (${named(meds, isLoop).join(", ")}).`
      : loopStopped
        ? "Loop diuretic not on the discharge list (intentionally not started)."
        : congested
          ? "Loop diuretic missing, and congestion is noted."
          : "Loop diuretic: only if congested.",
    "This is the 4-pillar checklist. A loop diuretic is added only for congestion.",
  ];
  if (present < 4 || (!loopOn && congested)) {
    pushGuide(ctx.add, {
      ruleId: "guide-hf-summary",
      drug: "GDMT summary",
      title: `HFrEF GDMT summary ${present}/4`,
      why: lines.join(" "),
      brief: lines.join(" "),
      recommendation: "Use this as a checklist for the discharging provider. It is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: false,
      missing: false,
      hideMd: true,
    });
  }
  if (angioedema(patient) && hasAny(meds, (med) => hasClass(med, "arni"))) {
    pushGuide(ctx.add, {
      ruleId: "guide-arni-angioedema",
      drug: "ARNI",
      title: "ARNI on the list with an angioedema history",
      why: "An angioedema history is documented and an ARNI is on the discharge list. Do not continue an ARNI or an ACE inhibitor after angioedema.",
      recommendation: "Confirm stopping the ARNI. An ARB is the alternative to review.",
      basis: HF_BASIS,
      clarify: true,
      missing: false,
    });
  }

  const rasReasons = clarifyReasons(patient, crcl, {
    k: true,
    kHigh: 5,
    renal: true,
    sbp: true,
    sbpBelow: 100,
    pregnancy: true,
    extra: [
        ...(angioedema(patient) ? ["angioedema history"] : []),
        ...(aceAllergy(patient) && !angioedema(patient) ? ["ACE inhibitor allergy is checked and the reaction type is not named"] : []),
        ...(problemOn(patient, "aki") ? ["AKI is listed; confirm kidney function is stable"] : []),
      ],
  });
  if (!rasOn && !rasStopped) {
    const blocked = angioedema(patient) || pregnant(patient) || (aceAllergy(patient) && !angioedema(patient));
    pushGuide(ctx.add, {
      ruleId: "guide-hf-ras",
      drug: "ARNI, ACE inhibitor, or ARB",
      title: pregnant(patient) ? "ACE inhibitor, ARB, and ARNI are contraindicated in pregnancy" : "HFrEF is missing an ARNI, ACE inhibitor, or ARB",
      why: pregnant(patient)
        ? "An ACE inhibitor, ARB, or ARNI is contraindicated in pregnancy."
        : `ARNI (sacubitril/valsartan) is preferred. An ACE inhibitor or an ARB is the alternative. Switching from an ACE inhibitor to an ARNI needs a 36 hour washout. ${angioedema(patient) ? "Angioedema is documented: do not start an ACE inhibitor or an ARNI." : aceAllergy(patient) ? "An ACE inhibitor allergy is checked. Confirm the reaction type before an ARNI or an ACE inhibitor." : "Angioedema was not named."} ${rasReasons.length ? `Needs clarification: ${rasReasons.join("; ")}.` : "No potassium, renal, pressure, or pregnancy barrier was found in the entered fields."}`,
      recommendation: pregnant(patient)
        ? "Contraindicated in pregnancy. Do not start an ACE inhibitor, ARB, or ARNI."
        : angioedema(patient)
          ? "Confirm an ARB only. Do not start an ACE inhibitor or an ARNI after angioedema."
          : blocked || rasReasons.length
            ? "Confirm the reaction type, potassium, kidney function, and blood pressure before an ARNI, ACE inhibitor, or ARB."
            : "Consider an ARNI first, or an ACE inhibitor or ARB if an ARNI is not used. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: rasReasons.length > 0 || blocked,
    });
  }

  const unspecified = otherBb.filter((med) => med.drugId === "metoprolol");
  const weak = otherBb.filter((med) => med.drugId === "metoprolol-tartrate" || med.drugId === "atenolol");
  const bbReasons = clarifyReasons(patient, crcl, { sbp: true, sbpBelow: 100, pregnancy: true });
  if (!evidence.length && !bbStopped) {
    const airway = problemOn(patient, "copd") || problemOn(patient, "asthma");
    const examples = airway ? "bisoprolol or metoprolol succinate (carvedilol is nonselective)" : "carvedilol, metoprolol succinate, or bisoprolol";
    pushGuide(ctx.add, {
      ruleId: "guide-hf-bb",
      drug: "Evidence-based beta blocker",
      title: weak.length || unspecified.length
        ? "HFrEF beta blocker is not an evidence-based agent"
        : "HFrEF is missing an evidence-based beta blocker",
      why: `${weak.length ? `${named(weak, () => true).join(", ")} is not evidence-based for HFrEF. ` : ""}${unspecified.length ? "Metoprolol is listed without succinate or tartrate. " : ""}${otherBb.length && !weak.length && !unspecified.length ? `${named(otherBb, () => true).join(", ")} is not evidence-based for HFrEF. ` : ""}Examples: ${examples}. ${bbReasons.length ? `Held as a clarification because ${bbReasons.join("; ")}.` : "No pressure or pregnancy barrier was found in the entered fields."}`,
      barriers,
      recommendation: unspecified.length
        ? "CLARIFY whether metoprolol is succinate. Tartrate and atenolol are not evidence-based for HFrEF."
        : bbReasons.length
          ? "CLARIFY before considering carvedilol, metoprolol succinate, or bisoprolol."
          : "Consider an evidence-based beta blocker. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: bbReasons.length > 0 || unspecified.length > 0,
    });
  }

  const mraReasons = clarifyReasons(patient, crcl, {
    k: true,
    kHigh: 5,
    renal: true,
    renalBelow: 30,
    sbp: true,
    sbpBelow: 100,
    pregnancy: true,
    extra: problemOn(patient, "aki") ? ["AKI is listed; confirm kidney function is stable"] : [],
  });
  if (!mraOn && !mraStopped) {
    pushGuide(ctx.add, {
      ruleId: "guide-hf-mra",
      drug: "Mineralocorticoid receptor antagonist",
      title: "HFrEF is missing an MRA",
      why: `${pregnant(patient) ? "An MRA is contraindicated in pregnancy. " : ""}Examples: spironolactone or eplerenone. A barrier is K above 5.0 or eGFR under 30. ${mraReasons.length ? `Needs clarification: ${mraReasons.join("; ")}.` : "No potassium, renal, pressure, or pregnancy barrier was found in the entered fields."}`,
      barriers,
      recommendation: mraReasons.length
        ? "CLARIFY before considering spironolactone or eplerenone. Do not start an MRA when K is above 5.0 or eGFR is under 30."
        : "Consider spironolactone or eplerenone. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: mraReasons.length > 0,
    });
  }

  if (!hasAny(meds, isSglt) && !guideStopped(patient, ctx.pta, ["sglt2", "dapagliflozin", "empagliflozin", "sotagliflozin", "jardiance", "farxiga"])) {
    const dialysis = onDialysis(patient);
    const aki = problemOn(patient, "aki");
    queueSglt(ctx, {
      ruleId: "guide-hf-sglt2",
      drug: "SGLT2 inhibitor",
      title: "HFrEF is missing an SGLT2 inhibitor",
      why: `Examples: dapagliflozin, empagliflozin, or sotagliflozin. A barrier is eGFR under 20, or type 1 diabetes or DKA risk. ${dialysis ? "Dialysis or ESRD is listed, so this is not a routine start." : ""} ${aki ? "AKI is listed; confirm kidney function is stable." : ""} ${sgltReasons.length ? `Needs clarification: ${sgltReasons.join("; ")}.` : "No renal, pressure, type 1 diabetes, or pregnancy barrier was found in the entered fields."}`,
      recommendation: sgltReasons.length || dialysis || aki
        ? "Confirm kidney function before an SGLT2 inhibitor. Do not start one when eGFR is under 20 or type 1 diabetes or DKA risk is present."
        : "Consider dapagliflozin, empagliflozin, or sotagliflozin. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: sgltReasons.length > 0 || dialysis || aki,
      moderate: true,
      also: "HFrEF",
    });
  }

  const black = guideMention(patient, "african american|self-identified black");
  const rasIntolerant = angioedema(patient) || (patient.allergyClasses || []).includes("acei") || rasStopped;
  const pairOn = hasAny(meds, (med) => med.drugId === "hydralazine") && hasAny(meds, (med) => med.drugId === "isosorbide-dinitrate");
  const hfText = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;
  const nyha34 = /\bnyha\s*(?:functional\s*)?(?:class\s*)?(?:iii[ab]?|iv|3[ab]?|4)\b|\bclass\s+(?:iii[ab]?|iv)\s+(?:hf|heart failure|symptoms)\b/i.test(hfText);
  const hidnQualified = black && nyha34 && rasOn && evidence.length > 0 && mraOn;
  const hidnAlt = !rasOn && rasIntolerant;
  if (hidnQualified || hidnAlt) addHidn();
  addAdvancedHfref(ctx, { rasOn, rasStopped, evidence, mraOn });
  return;

  function addHidn() {
  if (!pairOn && !guideStopped(patient, ctx.pta, ["hydralazine", "isosorbide"])) {
    const hidnReasons = hidnQualified ? clarifyReasons(patient, crcl, { sbp: true, sbpBelow: 100 }) : [];
    pushGuide(ctx.add, {
      ruleId: "guide-hf-hidn",
      drug: "Hydralazine and isosorbide dinitrate",
      title: "HFrEF may need hydralazine plus isosorbide dinitrate",
      why: `${hidnQualified ? "Self-identified African American, NYHA class III–IV, and an ARNI, ACE inhibitor, or ARB, an evidence-based beta blocker, and an MRA are documented. " : ""}${!rasOn && rasIntolerant ? "An ACE inhibitor, ARB, or ARNI is not on the list and intolerance, allergy, or an intentional stop is documented. " : ""}The pair is hydralazine plus isosorbide dinitrate, including after other GDMT is optimized. ${hidnReasons.length ? `Held as a clarification because ${hidnReasons.join("; ")}.` : "No pressure barrier was found in the entered fields."}`,
      barriers,
      recommendation: hidnReasons.length
        ? "CLARIFY blood pressure before considering hydralazine plus isosorbide dinitrate."
        : "Consider hydralazine plus isosorbide dinitrate. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: hidnReasons.length > 0,
    });
  }
  }
}

function addAdvancedHfref(ctx, { rasOn, rasStopped, evidence, mraOn }) {
  const { meds, patient, crcl } = ctx;
  const text = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;
  const arniOn = hasAny(meds, (med) => hasClass(med, "arni"));
  if (rasOn && !arniOn && !rasStopped && !angioedema(patient) && !pregnant(patient) && !guideStopped(patient, ctx.pta, ["entresto", "sacubitril", "arni"])) {
    const aceOn = hasAny(meds, (med) => hasClass(med, "acei"));
    const sbpText = [...text.matchAll(/\b(?:sbp|systolic(?:\s+bp)?|bp|blood pressure)\s*(?:of|is|was|=|:|~)?\s*(\d{2,3})\b/gi)];
    const sbpNow = patient.sbp != null ? patient.sbp : (sbpText.length ? Number(sbpText[sbpText.length - 1][1]) : null);
    const lowBp = sbpNow != null && sbpNow >= 50 && sbpNow < 100;
    pushGuide(ctx.add, {
      ruleId: "guide-hf-arni-switch",
      drug: "ARNI",
      title: "HFrEF on an ACE inhibitor or ARB: consider switching to an ARNI",
      why: `${named(meds, isRas).join(", ")} is on the list and no ARNI is. Replacing an ACE inhibitor or ARB with sacubitril/valsartan is recommended in HFrEF (class 1) to further reduce death and hospitalization. ${aceOn ? "Stop the ACE inhibitor at least 36 hours before the first ARNI dose." : "An ARB can be switched without a washout."}${lowBp ? ` Low blood pressure: SBP is ${sbpNow}. An ARNI lowers blood pressure more than an ACE inhibitor or ARB, and PARADIGM-HF did not enroll SBP under 100.` : ""}`,
      recommendation: lowBp
        ? "CAUTION, SBP is under 100. Check for dizziness or symptomatic low blood pressure before switching. If the switch goes ahead, consider the 24/26 mg twice daily starting dose, with a 36 hour washout after an ACE inhibitor. This is a suggestion, not an order."
        : "Consider switching to an ARNI (class 1), with a 36 hour washout after an ACE inhibitor. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: false,
      missing: false,
    });
  }
  const hrMatches = [...text.matchAll(/\b(?:resting\s+)?(?:hr|heart rate|pulse)\s*(?:of|is|was|=|:|~)?\s*(\d{2,3})\b/gi)];
  const hr = hrMatches.length ? Number(hrMatches[hrMatches.length - 1][1]) : null;
  const af = problemOn(patient, "afib") || /\batrial fibrillation\b|\ba-?fib\b|\baf\b|\batrial flutter\b|\bpaced rhythm\b|\bpacemaker[- ]dependent\b/i.test(text);
  if (patient.ef != null && patient.ef <= 35 && hr != null && hr >= 70 && !af && evidence.length && !hasAny(meds, (med) => med.drugId === "ivabradine") && !guideStopped(patient, ctx.pta, ["ivabradine", "corlanor"])) {
    pushGuide(ctx.add, {
      ruleId: "guide-hf-ivabradine",
      drug: "Ivabradine",
      title: "HFrEF with a resting heart rate of 70 or more on a beta blocker: ivabradine may help",
      why: `EF is ${patient.ef}%, resting heart rate is ${hr}, an evidence-based beta blocker is on the list (${evidence.join(", ")}), and atrial fibrillation is not listed. Ivabradine can reduce HF hospitalization in sinus rhythm with a heart rate of 70 or more on the maximally tolerated beta-blocker dose (class 2a).`,
      recommendation: "Confirm sinus rhythm and that the beta blocker is at the maximally tolerated dose, then consider ivabradine. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: false,
      missing: false,
    });
  }
  const worsening = guideMention(patient, "decompensat\\w*|\\badhf\\b|\\b(?:hf|chf|heart failure)\\s+(?:admission|exacerbation|hospitali[sz]ation|readmission)|hospitali[sz]ed for (?:hf|chf|heart failure)|\\biv (?:diuretics?|furosemide|lasix|bumetanide)|worsening (?:hf|chf|heart failure)|\\bacute (?:on chronic )?(?:systolic )?(?:hf|chf|heart failure)");
  const veriOn = hasAny(meds, (med) => med.drugId === "vericiguat");
  const blocker = hasAny(meds, (med) => hasClass(med, "nitrate") || hasClass(med, "pde5") || med.drugId === "riociguat");
  if (worsening && !veriOn && !blocker && !guideStopped(patient, ctx.pta, ["vericiguat", "verquvo"])) {
    const renal = guideRenalNumber(patient, crcl);
    pushGuide(ctx.add, {
      ruleId: "guide-hf-vericiguat",
      drug: "Vericiguat",
      title: "HFrEF after a recent worsening event: vericiguat may be considered",
      why: `A recent worsening heart-failure event is documented. Vericiguat can reduce HF hospitalization or cardiovascular death in high-risk HFrEF after a worsening event, on top of GDMT (class 2b). It is not used with a nitrate, a PDE5 inhibitor, or riociguat, or in pregnancy.${renal != null && renal < 15 ? " eGFR or CrCl is under 15, where it was not studied." : ""}`,
      recommendation: "Optimize the four pillars first, then consider vericiguat. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: false,
      missing: false,
    });
  }
}

/* v69: Stage B — asymptomatic LV dysfunction. Only ACE inhibitor/ARB, evidence-based beta blocker (EF 40% or less), and a statin after MI. */
function addStageB(ctx, kind) {
  const { meds, patient, crcl, barriers } = ctx;
  pushGuide(ctx.add, {
    ruleId: "guide-hf-stageb",
    drug: "Stage B heart failure",
    title: "Stage B (asymptomatic LV dysfunction): prevention medicines only",
    why: `Asymptomatic LV dysfunction (Stage B) is documented${patient.ef != null ? ` with EF ${patient.ef}%` : " and EF was not entered"}. For EF 40% or less, an ACE inhibitor (an ARB if intolerant) and an evidence-based beta blocker are recommended, and a statin after MI or ACS. The MRA and SGLT2 inhibitor heart-failure pillars are for symptomatic heart failure and are not suggested here.`,
    recommendation: "Reassess if heart-failure symptoms develop. This is a suggestion, not an order.",
    basis: HF_BASIS,
    clarify: false,
    missing: false,
  });
  if (kind !== "hfref") return;
  const rasOn = hasAny(meds, (med) => hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "arni"));
  if (!rasOn && !guideStopped(patient, ctx.pta, STOP_RAS)) {
    const reasons = clarifyReasons(patient, crcl, { k: true, kHigh: 5, renal: true, sbp: true, sbpBelow: 100, pregnancy: true, extra: angioedema(patient) ? ["angioedema history"] : [] });
    pushGuide(ctx.add, {
      ruleId: "guide-hf-ras",
      drug: "ACE inhibitor or ARB",
      title: "Asymptomatic LV dysfunction (EF 40% or less) without an ACE inhibitor or ARB",
      why: `An ACE inhibitor is recommended in Stage B with EF 40% or less to prevent symptomatic heart failure (class 1); an ARB if an ACE inhibitor is not tolerated. ${reasons.length ? `Needs clarification: ${reasons.join("; ")}.` : "No potassium, renal, pressure, or pregnancy barrier was found in the entered fields."}`,
      recommendation: reasons.length ? "CLARIFY before considering an ACE inhibitor or ARB." : "Consider an ACE inhibitor, or an ARB if an ACE inhibitor is not tolerated. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: reasons.length > 0,
    });
  }
  if (!hasAny(meds, isEvidenceBb) && !guideStopped(patient, ctx.pta, ["carvedilol", "metoprolol", "bisoprolol", "beta blocker"])) {
    const reasons = clarifyReasons(patient, crcl, { sbp: true, sbpBelow: 100, pregnancy: true });
    pushGuide(ctx.add, {
      ruleId: "guide-hf-bb",
      drug: "Evidence-based beta blocker",
      title: "Asymptomatic LV dysfunction (EF 40% or less) without an evidence-based beta blocker",
      why: `An evidence-based beta blocker is recommended in Stage B with EF 40% or less (class 1). Examples: carvedilol, metoprolol succinate, or bisoprolol. ${reasons.length ? `Needs clarification: ${reasons.join("; ")}.` : "No pressure or pregnancy barrier was found in the entered fields."}`,
      barriers,
      recommendation: reasons.length ? "CLARIFY before considering an evidence-based beta blocker." : "Consider an evidence-based beta blocker. This is a suggestion, not an order.",
      basis: HF_BASIS,
      clarify: reasons.length > 0,
    });
  }
}

/* v69: HFimpEF — continue GDMT after EF improvement (TRED-HF). */
function addImproved(ctx) {
  const { meds, patient, pta } = ctx;
  pushGuide(ctx.add, {
    ruleId: "guide-hf-impef",
    drug: "GDMT after EF improvement",
    title: "Continue GDMT after EF improvement (class 1; TRED-HF)",
    why: `Heart failure with improved EF is documented${patient.ef != null ? ` (EF now ${patient.ef}%)` : ""}. Stopping GDMT after recovery led to relapse in TRED-HF, so the HFrEF medicines are continued (class 1).`,
    recommendation: "Continue the ARNI, ACE inhibitor, or ARB, the evidence-based beta blocker, the MRA, and the SGLT2 inhibitor. Do not withdraw them because the EF improved.",
    basis: HF_BASIS,
    clarify: false,
    missing: false,
  });
  const pillars = [
    { id: "ras", pred: isRas, stop: STOP_RAS, drug: "ARNI, ACE inhibitor, or ARB", name: "an ARNI, ACE inhibitor, or ARB" },
    { id: "bb", pred: isEvidenceBb, stop: ["carvedilol", "metoprolol", "bisoprolol", "beta blocker"], drug: "Evidence-based beta blocker", name: "an evidence-based beta blocker (carvedilol, metoprolol succinate, or bisoprolol)" },
    { id: "mra", pred: isHfMra, stop: ["spironolactone", "eplerenone", "aldactone", "mra"], drug: "Mineralocorticoid receptor antagonist", name: "an MRA (spironolactone or eplerenone)" },
    { id: "sglt2", pred: isHfSglt, stop: ["sglt2", "dapagliflozin", "empagliflozin", "sotagliflozin", "jardiance", "farxiga"], drug: "SGLT2 inhibitor", name: "an SGLT2 inhibitor (dapagliflozin, empagliflozin, or sotagliflozin)" },
  ];
  for (const pillar of pillars) {
    if (hasAny(meds, pillar.pred)) continue;
    if (pillar.id === "sglt2" && hasAny(meds, isSglt)) continue;
    const stopped = guideStopped(patient, pta, pillar.stop);
    const onHome = (pta || []).some((med) => med && med.drugId && pillar.pred(med));
    if (onHome && !stopped) continue; // the omitted-home-medicine card already covers it
    const spec = {
      ruleId: pillar.id === "sglt2" ? "guide-hf-sglt2" : `guide-impef-${pillar.id}`,
      drug: pillar.drug,
      title: `HFimpEF: ${pillar.name.replace(/ \(.*\)$/, "")} is not on the discharge list`,
      why: `Heart failure with improved EF is documented and ${pillar.name} is not on the discharge list.${stopped ? " An intentional stop is noted; withdrawing GDMT after improvement led to relapse in TRED-HF." : " GDMT is continued after EF improvement."}`,
      recommendation: stopped ? "Confirm the reason for stopping. Withdrawal after EF improvement is not recommended." : `Consider restarting or continuing ${pillar.name}. This is a suggestion, not an order.`,
      basis: HF_BASIS,
      clarify: false,
      moderate: true,
    };
    if (pillar.id === "sglt2") queueSglt(ctx, { ...spec, also: "HFimpEF" });
    else pushGuide(ctx.add, spec);
  }
}

function albuminuriaState(patient) {
  const text = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;
  const re = /\b(?:uacr|acr|(?:urine\s+)?albumin(?:[- ]to[- ]|\s*\/\s*)creatinine(?:\s+ratio)?|microalbumin\w*)\b/gi;
  let match;
  let value = null;
  while ((match = re.exec(text))) {
    let seg = text.slice(match.index + match[0].length).split("\n")[0].slice(0, 70);
    seg = seg.replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(?:\d{1,2}(?:st|nd|rd|th)?,?\s+)?(?:19|20)\d{2}\b/gi, " ")
      .replace(/\b\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?\b/g, " ")
      .replace(/\b\d{1,2}[\/-](?:19|20)\d{2}\b/g, " ")
      .replace(/\b(?:19|20)\d{2}\b(?!\s*(?:mg|mcg|ug))/g, " ");
    const pick = /(\d+(?:\.\d+)?)\s*(?:mg\s*\/\s*g|mcg\s*\/\s*mg|mg\s*\/\s*mmol)/i.exec(seg) || /\b(?:was|=|:|is|of|at)\s*(?:\w+\s+)?(\d+(?:\.\d+)?)/i.exec(seg) || /(\d+(?:\.\d+)?)/.exec(seg);
    if (pick) value = Number(pick[1]);
  }
  if (value != null && Number.isFinite(value)) return value >= 30 ? "yes" : "no";
  if (/\bnormoalbuminuri\w*/i.test(text) && !/\b(?:micro|macro)?albuminuria\b/i.test(text.replace(/normoalbuminuri\w*/gi, ""))) return "no";
  if (guideMention(patient, "(?<!normo)albuminuria|microalbuminuria|macroalbuminuria")) return "yes";
  return "unknown";
}

function addHypertension(ctx, skipRas) {
  if (!problemOn(ctx.patient, "htn")) return;
  const { meds, patient, crcl, barriers } = ctx;
  if (!hasAny(meds, isBpMed) && !guideStopped(patient, ctx.pta, ["antihypertensive", "lisinopril", "amlodipine", "losartan"])) {
    const reasons = clarifyReasons(patient, crcl, { sbp: true, pregnancy: true });
    pushGuide(ctx.add, {
      ruleId: "guide-htn-none",
      drug: "Antihypertensive",
      title: "Hypertension and no antihypertensive on the discharge list",
      why: `Preferred first-line classes are a thiazide, an ACE inhibitor or ARB, and a dihydropyridine calcium blocker. Heart failure uses GDMT instead of a separate first-line pick. ${reasons.length ? `Held as a clarification because ${reasons.join("; ")}.` : "Blood pressure was entered and pregnancy was not checked."}`,
      barriers,
      recommendation: "CLARIFY why no antihypertensive is on the discharge list. This is a suggestion, not an order.",
      basis: HTN_BASIS,
      clarify: true,
    });
  }
  const albState = albuminuriaState(patient);
  const albuminuria = albState === "yes";
  const dmOnly = (hasT2(patient) || hasCkd(patient)) && albState === "unknown";
  const compelling = albuminuria || ((hasT2(patient) || hasCkd(patient)) && albState === "unknown");
  if (compelling && !hasAny(meds, isRas) && !skipRas && !guideStopped(patient, ctx.pta, STOP_RAS)) {
    const reasons = clarifyReasons(patient, crcl, { k: true, kHigh: 5, renal: true, sbp: true, sbpBelow: 100, pregnancy: true, extra: dmOnly ? ["albuminuria is not documented; check UACR"] : [] });
    pushGuide(ctx.add, {
      ruleId: "guide-htn-compelling",
      drug: "ACE inhibitor or ARB",
      title: "Hypertension with a compelling indication and no ACE inhibitor or ARB",
      why: `${hasT2(patient) ? "Diabetes is listed. " : ""}${hasCkd(patient) ? "CKD is listed. " : ""}${albuminuria ? "Albuminuria is noted. " : ""}An ACE inhibitor or ARB is preferred for CKD with albuminuria or for diabetes. ${reasons.length ? `Held as a clarification because ${reasons.join("; ")}.` : "No potassium, renal, pressure, or pregnancy barrier was found in the entered fields."}`,
      barriers,
      recommendation: dmOnly
        ? "CLARIFY: check UACR. With diabetes, an ACE inhibitor or ARB is the first-line choice when UACR is 30 mg/g or more."
        : reasons.length
          ? "CLARIFY before considering an ACE inhibitor or ARB."
          : "Consider an ACE inhibitor or ARB. This is a suggestion, not an order.",
      basis: HTN_BASIS,
      clarify: reasons.length > 0 || albuminuria,
    });
  }
  // CKD plus HTN with a documented UACR under 30 (with or without diabetes): an ACEi or ARB is reasonable, not required.
  const lowAlbText = "No albuminuria (UACR <30). An ACEi or ARB is a reasonable BP agent in CKD (ACC/AHA 2017, stage 3+), but is not required; other first-line agents are acceptable.";
  if (albState === "no" && hasCkd(patient) && !hasAny(meds, isRas) && !skipRas && !guideStopped(patient, ctx.pta, STOP_RAS)) {
    const ciRas = angioedema(patient) || guideMention(patient, "angioedema") || problemOn(patient, "pregnancy")
      || (patient.k != null && patient.k > 5.5) || guideMention(patient, "bilateral (?:renal artery stenosis|ras)\\b|bilateral renal artery");
    if (!ciRas) {
      pushGuide(ctx.add, {
        ruleId: "guide-htn-ckd-lowalb",
        drug: "ACE inhibitor or ARB",
        title: "CKD with hypertension and no albuminuria",
        why: lowAlbText,
        brief: lowAlbText,
        barriers,
        recommendation: "Optional. This is a suggestion, not an order.",
        basis: HTN_BASIS,
      });
    }
  }
}

function addDualRas(ctx) {
  const { meds, barriers } = ctx;
  const kinds = [];
  if (hasAny(meds, (med) => hasClass(med, "acei"))) kinds.push("an ACE inhibitor");
  if (hasAny(meds, (med) => hasClass(med, "arb") && !hasClass(med, "arni"))) kinds.push("an ARB");
  if (hasAny(meds, (med) => hasClass(med, "arni"))) kinds.push("an ARNI");
  if (kinds.length < 2) return;
  pushGuide(ctx.add, {
    ruleId: "guide-htn-dual",
    drug: kinds.map((kind) => kind.replace(/^an? /, "")).join(" plus "),
    title: `${kinds.join(" plus ").replace(/^an? /, (m) => m.charAt(0).toUpperCase() + m.slice(1))}`,
    why: `The discharge list has ${kinds.join(" and ")}. Do not combine an ACE inhibitor with an ARB or with an ARNI. An ACE inhibitor needs a 36 hour washout before an ARNI. ${angioedema(ctx.patient) ? "Angioedema is also in the allergy text." : "No angioedema text was found."}`,
    barriers,
    recommendation: "CLARIFY which single RAS agent should remain. This is a suggestion, not an order.",
    basis: HTN_BASIS,
    clarify: true,
    missing: false,
  });
}

function addLipids(ctx) {
  const { meds, patient, barriers, dc } = ctx;
  const statins = meds.filter((med) => hasClass(med, "statin"));
  const bands = statins.map(statinBand);
  const unparsed = (dc || []).some((med) => med.unparsed && /statin|atorva|rosuva|simva|prava|lova|pitava/i.test(med.raw || ""));
  const stopped = guideStopped(patient, ctx.pta, ["statin", "atorvastatin", "rosuvastatin", "simvastatin"]);
  const intolerant = statinIntolerant(patient);
  let ascvdAdded = false;
  let dmAdded = false;
  const dialysis = onDialysis(patient);
  const liver = statinLiver(patient);
  const older = patient.age != null && patient.age > 75;
  if (hasAscvd(patient) && !stopped && !intolerant && !dialysis) {
    const high = bands.includes("high");
    if (!high || pregnant(patient) || liver) {
      const unknown = bands.includes("unknown") || unparsed;
      ascvdAdded = true;
      {
        pushGuide(ctx.add, {
          ruleId: "guide-statin-ascvd",
          drug: "High-intensity statin",
          title: pregnant(patient)
            ? "Statin is contraindicated in pregnancy"
            : older
              ? "ASCVD after age 75 and statin therapy needs a decision"
              : unknown
                ? "Statin intensity could not be classified"
                : bands.length
                  ? "ASCVD and the statin is not high intensity"
                  : "Clinical ASCVD and no statin on the discharge list",
          why: `Clinical ASCVD usually means high-intensity statin therapy. ${bands.length ? `Parsed intensity: ${bands.join(", ")}.` : "No parsed statin was found."} ${meds.some((med) => hasClass(med, "pcsk9") || hasClass(med, "bempedoic") || hasClass(med, "bile_acid") || med.drugId === "niacin" || med.drugId === "ezetimibe") ? "A lipid add-on (PCSK9 inhibitor, inclisiran, bempedoic acid, ezetimibe, or niacin) is already on the list. It does not replace high-intensity statin therapy." : "Ezetimibe, a PCSK9 inhibitor, inclisiran, or bempedoic acid is an add-on to discuss, not a substitute."} ${unknown ? "The dose was not parsed, so intensity was not guessed." : ""} ${pregnant(patient) ? "A statin is contraindicated in pregnancy." : ""} ${older ? `Age band ${ageBand(patient.age)}: high-intensity therapy is individualized.` : ""} ${liver === "decompensated" ? "Decompensated cirrhosis is listed, so this is not a high-intensity start." : ""} ${liver === "unknown" ? "Cirrhosis is listed and compensation is not documented, so this is a clarification." : ""}`,
          recommendation: pregnant(patient)
            ? "Statins are generally avoided in pregnancy; confirm plan with the team."
            : unknown || older || liver
              ? "Confirm whether a statin should be started or continued. Do not treat this as a high-intensity order."
              : "Consider high-intensity statin therapy unless a reason is already documented. This is a suggestion, not an order.",
          basis: LIPID_BASIS,
          clarify: unknown || pregnant(patient) || older || liver,
        });
      }
    }
  }
  if (hasT2(patient) && !ascvdAdded && !stopped && !intolerant && !dialysis) {
    if (patient.age == null) {
      dmAdded = true;
      pushGuide(ctx.add, {
        ruleId: "guide-statin-dm",
        drug: "Statin",
        title: "Diabetes statin check needs an age",
        why: "Diabetes at age 40–75 usually means at least a moderate-intensity statin. Age was not entered, so the gap was not skipped.",
        barriers,
        recommendation: "CLARIFY age before judging the statin. This is a suggestion, not an order.",
        basis: LIPID_BASIS,
        clarify: true,
      });
    } else if (patient.age >= 40 && patient.age <= 75) {
      const ok = bands.includes("high") || bands.includes("moderate");
      const unknown = (bands.includes("unknown") || unparsed) && !ok;
      if (!ok || pregnant(patient)) {
        dmAdded = true;
        pushGuide(ctx.add, {
          ruleId: "guide-statin-dm",
          drug: "Statin",
          title: pregnant(patient) ? "Statin is contraindicated in pregnancy" : unknown ? "Diabetes statin dose was not parsed" : "Diabetes at age 40–75 and no moderate-intensity statin",
          why: `Age band ${ageBand(patient.age)} is inside 40–75. At least moderate intensity is the usual recommendation. ${unknown ? "The dose was not parsed." : bands.length ? `Parsed intensity: ${bands.join(", ")}.` : "No statin was found."} ${pregnant(patient) ? "A statin is contraindicated in pregnancy." : ""} Ezetimibe or a PCSK9 inhibitor can be an add-on.`,
          recommendation: pregnant(patient)
            ? "Statins are generally avoided in pregnancy; confirm plan with the team."
            : unknown
              ? "Confirm the statin plan. The dose was not parsed, so intensity is not classified."
              : "Consider at least moderate-intensity statin therapy. This is a suggestion, not an order.",
          basis: LIPID_BASIS,
          clarify: unknown || pregnant(patient),
        });
      }
    }
  }
  return { ascvd: ascvdAdded, dm: dmAdded };
}

function addDiabetes(ctx, skipRas) {
  if (!hasT2(ctx.patient)) return;
  const { meds, patient, crcl, barriers } = ctx;
  const ascvd = hasAscvd(patient);
  const hf = hasHf(patient);
  const ckd = hasCkd(patient);
  const organ = ascvd || hf || ckd;
  const sgltOn = hasAny(meds, isSglt);
  const glpOn = hasAny(meds, (med) => hasClass(med, "glp1"));
  const favorSglt = hf || ckd;
  const covered = sgltOn || (glpOn && ascvd && !favorSglt);
  if (organ && !covered && !guideStopped(patient, ctx.pta, ["sglt2", "empagliflozin", "dapagliflozin", "jardiance", "farxiga", "semaglutide", "tirzepatide"])) {
    const reasons = clarifyReasons(patient, crcl, {
      renal: true,
      renalBelow: 20,
      pregnancy: true,
      extra: [
        ...(hasT1(patient) ? ["type 1 diabetes"] : []),
        ...(onDialysis(patient) ? ["dialysis or ESRD"] : []),
      ],
    });
    if (ctx.sgltQueued) {
      ctx.sgltQueued.why += " Also indicated for type 2 diabetes, independent of A1c.";
      if (glpOn && (ckd || hf)) ctx.sgltQueued.why += " GLP-1 RA is listed; SGLT2i still indicated for CKD/HF.";
      if (ascvd && !glpOn) ctx.sgltQueued.why += " A GLP-1 receptor agonist is another ASCVD option.";
      if (reasons.length) ctx.sgltQueued.clarify = true;
    } else if (!(ckd && !ascvd)) {
      const renal = guideRenalNumber(patient, crcl);
      const metforminLine = hasAny(meds, (med) => med.drugId === "metformin" || med.drugId === "empagliflozin-metformin")
        ? "Metformin is already on the list. The renal check still applies."
        : renal != null && renal >= 30
          ? "Metformin is still reasonable when eGFR is 30 or more. The existing renal check covers a metformin dose that is too high. This card does not set a metformin dose."
          : renal != null
            ? "eGFR is under 30, so this card does not suggest metformin."
            : "Confirm eGFR before judging metformin. The existing renal check covers a dose that is too high.";
      pushGuide(ctx.add, {
        ruleId: "guide-dm-organ",
        drug: "SGLT2 inhibitor or GLP-1 receptor agonist",
        title: "Type 2 diabetes with ASCVD, heart failure, or CKD",
        why: `${ascvd ? "ASCVD is listed, so an SGLT2 inhibitor or a GLP-1 receptor agonist with proven benefit applies, independent of A1c. " : ""}${hf ? "Heart failure favors an SGLT2 inhibitor. " : ""}${ckd ? "CKD favors an SGLT2 inhibitor. " : ""}Examples: dapagliflozin, empagliflozin, or sotagliflozin; semaglutide, dulaglutide, or liraglutide. ${metforminLine} ${reasons.length ? `Needs clarification: ${reasons.join("; ")}.` : "No renal or pregnancy barrier was found for this suggestion."}`,
        recommendation: pregnant(patient)
          ? "Avoid an SGLT2 inhibitor or a GLP-1 receptor agonist in pregnancy."
          : reasons.length
            ? "Confirm kidney function before an SGLT2 inhibitor or a GLP-1 receptor agonist."
            : "Consider an SGLT2 inhibitor, a GLP-1 receptor agonist, or both when the comorbidity calls for it. This is a suggestion, not an order.",
        basis: DM_BASIS,
        clarify: reasons.length > 0 || pregnant(patient),
      });
    }
  }
  const albuminuria = albuminuriaState(patient) === "yes";
  if (albuminuria && !hasAny(meds, isRas) && !skipRas && !guideStopped(patient, ctx.pta, STOP_RAS)) {
    const reasons = clarifyReasons(patient, crcl, { k: true, kHigh: 5, pregnancy: true, sbp: true, sbpBelow: 100 });
    pushGuide(ctx.add, {
      ruleId: "guide-dm-ace",
      drug: "ACE inhibitor or ARB",
      title: ckd ? "Diabetes, CKD, and albuminuria without an ACE inhibitor or ARB" : "Diabetes and albuminuria without an ACE inhibitor or ARB",
      why: `An ACE inhibitor or ARB is the usual RAS blocker for diabetes with CKD and albuminuria. ${reasons.length ? `Held as a clarification because ${reasons.join("; ")}.` : "No potassium, pressure, or pregnancy barrier was found in the entered fields."}`,
      barriers,
      recommendation: reasons.length
        ? "CLARIFY before considering an ACE inhibitor or ARB."
        : "Consider an ACE inhibitor or ARB. This is a suggestion, not an order.",
      basis: DM_BASIS,
      clarify: true,
    });
  }
  if (ckd && albuminuria && !hasAny(meds, (med) => med.drugId === "finerenone") && !hasAny(meds, isHfMra) && !guideStopped(patient, ctx.pta, ["finerenone", "kerendia"])) {
    const reasons = clarifyReasons(patient, crcl, { k: true, kHigh: 5, renal: true, renalBelow: 25, pregnancy: true });
    pushGuide(ctx.add, {
      ruleId: "guide-dm-finerenone",
      drug: "Finerenone",
      title: "Diabetes with CKD and albuminuria: finerenone not on the list",
      why: `${pregnant(patient) ? "Finerenone is contraindicated in pregnancy. " : ""}Finerenone is a consider after an ACE inhibitor or ARB, not a required start. ${reasons.length ? `Needs clarification: ${reasons.join("; ")}.` : "No potassium, renal, or pregnancy barrier was found in the entered fields."}`,
      barriers,
      recommendation: reasons.length
        ? "CLARIFY potassium and eGFR before considering finerenone."
        : "Consider finerenone. This is a suggestion, not an order.",
      basis: DM_BASIS,
      clarify: reasons.length > 0,
    });
  }
  const su = meds.filter((med) => hasClass(med, "sulfonylurea"));
  const renalNow = guideRenalNumber(patient, crcl);
  const suOlder = patient.age != null && patient.age >= 65;
  if (!suOlder && su.length && (patient.age == null || hasCkd(patient) || (renalNow != null && renalNow < 60))) {
    const reasons = [];
    if (patient.age == null) reasons.push("age was not entered");
    if (patient.age != null) reasons.push(`age band ${ageBand(patient.age)}`);
    if (hasCkd(patient)) reasons.push("CKD");
    pushGuide(ctx.add, {
      ruleId: "guide-dm-su",
      drug: named(su, () => true).join(", ") || "Sulfonylurea",
      title: "Sulfonylurea with CKD",
      why: `${named(su, () => true).join(", ")} raises hypoglycemia risk in CKD. ${reasons.join("; ")}. At age 65 or older the Beers card covers this and a second card is not added.`,
      recommendation: patient.age == null
        ? "Confirm age. A sulfonylurea in CKD is a hypoglycemia risk."
        : "Confirm whether the sulfonylurea should stay. This is a suggestion, not an order.",
      basis: DM_BASIS,
      clarify: true,
      missing: false,
    });
  }
}

function addCkd(ctx, skipRas, lipidFlags) {
  if (!hasCkd(ctx.patient)) return;
  const { meds, patient, crcl, barriers } = ctx;
  const dm = hasT2(patient);
  const albState = albuminuriaState(patient);
  const albuminuria = albState === "yes";
  const ckdDmOnly = dm && !albuminuria;
  if ((albuminuria || (dm && albState === "unknown")) && !hasAny(meds, isRas) && !skipRas && !guideStopped(patient, ctx.pta, STOP_RAS)) {
    const reasons = clarifyReasons(patient, crcl, { k: true, kHigh: 5, pregnancy: true, sbp: true, sbpBelow: 100, extra: ckdDmOnly ? ["albuminuria is not documented; check UACR"] : [] });
    pushGuide(ctx.add, {
      ruleId: "guide-ckd-ras",
      drug: "ACE inhibitor or ARB",
      title: "CKD with diabetes or albuminuria and no ACE inhibitor or ARB",
      why: `KDIGO suggests a maximally tolerated ACE inhibitor or ARB. ${dm ? "Diabetes is listed. " : ""}${albuminuria ? "Albuminuria is noted. " : ""}${reasons.length ? `Held as a clarification because ${reasons.join("; ")}.` : "No potassium, pressure, or pregnancy barrier was found in the entered fields."}`,
      barriers,
      recommendation: reasons.length
        ? (ckdDmOnly ? "CLARIFY: check UACR. KDIGO recommends an ACE inhibitor or ARB for diabetes and CKD with albuminuria." : "CLARIFY before considering an ACE inhibitor or ARB.")
        : "Consider an ACE inhibitor or ARB, titrated as tolerated. This card does not pick the dose.",
      basis: CKD_BASIS,
      clarify: reasons.length > 0 || albuminuria,
    });
  }
  if ((dm || albuminuria) && !hasAny(meds, isSglt) && !guideStopped(patient, ctx.pta, ["sglt2", "dapagliflozin", "empagliflozin", "jardiance", "farxiga"])) {
    const reasons = clarifyReasons(patient, crcl, {
      renal: true,
      renalBelow: 20,
      extra: [
        ...(hasT1(patient) ? ["type 1 diabetes"] : []),
        ...(onDialysis(patient) ? ["dialysis or ESRD"] : []),
        ...(problemOn(patient, "aki") ? ["AKI is listed; confirm kidney function is stable"] : []),
      ],
    });
    queueSglt(ctx, {
      ruleId: "guide-ckd-sglt2",
      drug: "SGLT2 inhibitor",
      title: "CKD with diabetes or albuminuria and no SGLT2 inhibitor",
      why: `An SGLT2 inhibitor is suggested when eGFR is 20 or more. Examples: dapagliflozin or empagliflozin. ${reasons.length ? `Needs clarification: ${reasons.join("; ")}.` : "eGFR is 20 or more and type 1 diabetes was not listed."}`,
      recommendation: reasons.length
        ? "Confirm eGFR before an SGLT2 inhibitor. Do not start one when eGFR is under 20."
        : "Consider an SGLT2 inhibitor. This is a suggestion, not an order.",
      basis: CKD_BASIS,
      clarify: reasons.length > 0,
      also: "CKD with diabetes or albuminuria",
    });
    if (hasAny(meds, (med) => hasClass(med, "glp1")) && ctx.sgltQueued && !/GLP-1 RA is listed/.test(ctx.sgltQueued.why)) {
      ctx.sgltQueued.why += " GLP-1 RA is listed; SGLT2i still indicated for CKD/HF.";
    }
  }
  if (!dm && !albuminuria && !hasAny(meds, isSglt) && !hasT1(patient) && !onDialysis(patient) && !guideStopped(patient, ctx.pta, ["sglt2", "dapagliflozin", "empagliflozin", "jardiance", "farxiga"])) {
    const renal = guideRenalNumber(patient, crcl);
    if (renal != null && renal >= 20 && renal <= 45) {
      queueSglt(ctx, {
        ruleId: "guide-ckd-sglt2",
        drug: "SGLT2 inhibitor",
        title: "CKD with eGFR 20 to 45 and no SGLT2 inhibitor",
        why: `${guideRenalLabel(patient, crcl)}. KDIGO 2024 suggests an SGLT2 inhibitor for CKD with eGFR 20 to 45 even without diabetes or albuminuria (grade 2B). Albuminuria was not documented; a UACR helps. Examples: dapagliflozin or empagliflozin.`,
        recommendation: "Consider an SGLT2 inhibitor. This is a suggestion, not an order.",
        basis: CKD_BASIS,
        clarify: false,
        also: "CKD with eGFR 20 to 45 (KDIGO 2024, 2B)",
      });
    }
  }
  const statinOn = hasAny(meds, (med) => hasClass(med, "statin"));
  if (!statinOn && !lipidFlags.ascvd && !lipidFlags.dm && !onDialysis(patient) && !guideStopped(patient, ctx.pta, ["statin", "atorvastatin"]) && !statinIntolerant(patient)) {
    if (patient.age == null) {
      pushGuide(ctx.add, {
        ruleId: "guide-ckd-statin",
        drug: "Statin",
        title: "CKD statin check needs an age",
        why: "KDIGO suggests a statin at age 50 or older with CKD. Age was not entered.",
        barriers,
        recommendation: "CLARIFY age before judging a statin. This is a suggestion, not an order.",
        basis: CKD_BASIS,
        clarify: true,
      });
    } else if (patient.age >= 50) {
      pushGuide(ctx.add, {
        ruleId: "guide-ckd-statin",
        drug: "Statin",
        title: "CKD at age 50 or older and no statin",
        why: `Age band ${ageBand(patient.age)}. A statin is suggested unless dialysis has started. ${pregnant(patient) ? "A statin is contraindicated in pregnancy." : "Intensity is not reclassified on this card."}`,
        barriers,
        recommendation: pregnant(patient)
          ? "Contraindicated in pregnancy. Do not start a statin."
          : "Consider a statin. This is a suggestion, not an order.",
        basis: CKD_BASIS,
        clarify: pregnant(patient),
      });
    }
  }
}

let guideNowMs = null;

function nowMs() {
  return guideNowMs != null ? guideNowMs : Date.now();
}

function monthsBetween(then, now) {
  return (now - then) / (1000 * 60 * 60 * 24 * 30.44);
}

const NUMBER_WORDS = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};

function wordNumber(token) {
  if (/^\d+$/.test(token)) return Number(token);
  return NUMBER_WORDS[String(token || "").toLowerCase()] || null;
}

function yearStatus(year, now) {
  const early = Date.UTC(year, 0, 1);
  const late = Date.UTC(year, 11, 15);
  const soonest = monthsBetween(late, now);
  const oldest = monthsBetween(early, now);
  if (oldest < 0) return "future";
  if (soonest > 18) return "old";
  if (oldest <= 12) return "recent";
  if (soonest <= 18 && oldest >= 6) return "uncertain";
  if (soonest > 12) return "old";
  return "recent";
}

function eventTiming(patient) {
  const now = nowMs();
  const text = `${patient.problems || ""} ${patient.problemOther || ""} ${patient.monitoringNotes || ""}`;
  if (!/\b(?:pci|stent|cabg|nstemi|stemi|acs|des|drug-eluting|\bmi\b|myocardial infarction)\b/i.test(text)) return "none";
  const found = [];
  const add = (when, kind) => {
    if (Number.isFinite(when)) found.push({ months: monthsBetween(when, now), kind });
  };
  let match;
  const full = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g;
  while ((match = full.exec(text))) {
    const month = Number(match[1]) - 1;
    const day = Number(match[2]);
    const year = Number(match[3]);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) add(Date.UTC(year, month, day), "precise");
  }
  const monthYear = /(?<!\d\/)\b(\d{1,2})\/(\d{4})\b/g;
  while ((match = monthYear.exec(text))) {
    const month = Number(match[1]) - 1;
    const year = Number(match[2]);
    if (month >= 0 && month <= 11) add(Date.UTC(year, month, 15), "month");
  }
  const months = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
  const named = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{4})\b/ig;
  while ((match = named.exec(text))) {
    const token = match[1].toLowerCase();
    const month = months[token] != null ? months[token] : months[token.slice(0, 3)];
    if (month == null) continue;
    add(Date.UTC(Number(match[2]), month, 15), "month");
  }
  const relative = /\b(a|an|\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(day|week|month|year)s?\s+ago\b/ig;
  while ((match = relative.exec(text))) {
    const count = wordNumber(match[1]);
    if (!count) continue;
    const unit = match[2].toLowerCase();
    const monthsAgo = unit.startsWith("day") ? count / 30.44 : unit.startsWith("week") ? count * 7 / 30.44 : unit.startsWith("year") ? count * 12 : count;
    found.push({ months: monthsAgo, kind: "relative" });
  }
  if (/\blast\s+month\b/i.test(text)) found.push({ months: 1, kind: "relative" });
  if (/\blast\s+week\b/i.test(text)) found.push({ months: 0.25, kind: "relative" });
  if (/\blast\s+year\b/i.test(text)) found.push({ months: 12, kind: "uncertain" });
  const yearOnly = [];
  const afterEvent = /\b(?:pci|stent|cabg|nstemi|stemi|acs|\bmi\b|myocardial infarction)\b[^.\n]{0,40}?\b((?:19|20)\d{2})\b/ig;
  while ((match = afterEvent.exec(text))) yearOnly.push(Number(match[1]));
  const beforeEvent = /\b((?:19|20)\d{2})\b[^.\n]{0,24}\b(?:pci|stent|cabg|nstemi|stemi|acs|\bmi\b|myocardial infarction)\b/ig;
  while ((match = beforeEvent.exec(text))) yearOnly.push(Number(match[1]));
  const precise = found.filter((item) => item.kind !== "uncertain");
  if (!precise.length && !yearOnly.length && !found.length) return "none";
  if (found.some((item) => item.kind === "uncertain") && !precise.length && !yearOnly.length) return "uncertain";
  if (!precise.length && yearOnly.length) {
    const statuses = yearOnly.map((year) => yearStatus(year, now));
    if (statuses.every((status) => status === "future")) return "future";
    if (statuses.every((status) => status === "old")) return "old";
    if (statuses.every((status) => status === "recent")) return "recent";
    return "uncertain";
  }
  const newest = Math.min(...precise.map((item) => item.months));
  if (newest < 0) return "future";
  return newest > 12 ? "old" : "recent";
}

function addCad(ctx, skipRas) {
  if (!guideCad(ctx.patient)) return;
  const { meds, patient, crcl, barriers } = ctx;
  const acsBox = (patient.problemIds || []).includes("acs");
  const typedEvent = guideMention(patient, "\\b(?:acs|nstemi|stemi|stent|pci|des|drug-eluting|recent mi|myocardial infarction|mi)\\b");
  const timing = typedEvent || acsBox ? eventTiming(patient) : "none";
  const indexEvent = typedEvent && /\b(?:acute|this admission|current admission|index|presenting with|admitted with|new|recent|s\/p (?:urgent|emergent))\b[^.\n]{0,40}\b(?:acs|nstemi|stemi|stent|pci|mi|myocardial infarction)\b|\b(?:acs|nstemi|stemi|stent|pci|mi|myocardial infarction)\b[^.\n]{0,30}\b(?:this admission|this hospitali[sz]ation|during this stay)\b/i.test(`${patient.problems || ""} ${patient.problemOther || ""} ${patient.monitoringNotes || ""}`) && timing !== "old";
  const boxContradicts = acsBox && timing === "old";
  const recentConfirmed = (acsBox && !boxContradicts) || (typedEvent && timing === "recent") || indexEvent;
  const dateUnknown = (!acsBox && typedEvent && timing !== "recent" && timing !== "old") || boxContradicts;
  const cadOn = problemOn(patient, "cad") || acsBox;
  const lowEf = cadOn && patient.ef != null && patient.ef <= 40;
  const asaAllergy = (patient.allergyClasses || []).includes("aspirin") || /\baspirin\b/i.test(patient.allergiesText || "");
  const bleedRisk = problemOn(patient, "gib") || problemOn(patient, "thrombocytopenia") || guideMention(patient, "\\bich\\b|\\bic bleed\\b|intracerebral hemorrhage|intracranial hemorrhage|intracranial|hemorrhagic stroke|brain bleed|gastrointestinal bleed|gi bleed");
  const oac = hasAny(meds, isAnticoagulant);
  if (!hasAny(meds, isAntiplatelet) && !guideStopped(patient, ctx.pta, ["aspirin", "antiplatelet", "clopidogrel"]) && !(oac && !bleedRisk)) {
    pushGuide(ctx.add, {
      ruleId: "guide-cad-antiplatelet",
      drug: "Antiplatelet",
      title: oac ? "CAD on an anticoagulant needs a bleeding check" : "CAD and no antiplatelet on the discharge list",
      why: oac
        ? "An oral anticoagulant is on the discharge list. Anticoagulant monotherapy is preferred for chronic CAD, so aspirin is not added from this card. Bleeding risk is also listed, so this stays a clarification."
        : `Aspirin is the usual antiplatelet when no anticoagulant is listed. ${bleedRisk ? "A bleeding risk is listed, so this is not a suggestion to add aspirin." : ""} ${asaAllergy ? "An aspirin allergy is checked." : "No aspirin allergy chip is checked."}`,
      recommendation: bleedRisk || asaAllergy
        ? "Confirm whether any antiplatelet is safe. Do not add aspirin from this card."
        : "Consider aspirin unless a reason is documented. This is a suggestion, not an order.",
      basis: CAD_BASIS,
      clarify: !!(bleedRisk || asaAllergy),
    });
  }
  const p2y12Held = meds.some((med) => isP2y12(med) && (med.held || /\b(?:held|hold|on hold)\b/i.test(med.raw || "")));
  const noP2y12 = (!hasAny(meds, isP2y12) || p2y12Held) && !guideStopped(patient, ctx.pta, ["clopidogrel", "ticagrelor", "prasugrel"]);
  if (recentConfirmed && noP2y12) {
    pushGuide(ctx.add, {
      ruleId: "guide-cad-p2y12",
      drug: "P2Y12 inhibitor",
      title: p2y12Held ? "Recent ACS or stent: the P2Y12 inhibitor is marked held" : oac ? "Recent ACS or stent on an anticoagulant: confirm the antithrombotic plan" : "Recent ACS or stent and no P2Y12 inhibitor",
      why: p2y12Held
        ? "An ACS, MI, PCI, or stent within 12 months is recorded and the P2Y12 inhibitor on the discharge list is marked held. Confirm whether it should be restarted and for how long."
        : oac
        ? "An ACS, MI, PCI, or stent within 12 months is recorded and an oral anticoagulant is on the list. After PCI the usual plan is the anticoagulant plus a P2Y12 inhibitor (clopidogrel) for a limited time, not triple therapy. Confirm the intended antithrombotic plan. Do not add a third agent from this card."
        : `${acsBox ? "The ACS/MI/PCI/stent within 12 months box is checked." : "A dated ACS, MI, PCI, or stent within 12 months is typed."} A P2Y12 inhibitor is usual for up to 12 months after ACS or a stent, on top of aspirin. Examples: clopidogrel, ticagrelor, or prasugrel.`,
      recommendation: p2y12Held
        ? "CLARIFY whether the held P2Y12 inhibitor should be restarted. This is a suggestion, not an order."
        : oac
        ? "CLARIFY the antithrombotic plan with the anticoagulant. Do not add a third agent from this card."
        : "CLARIFY whether a P2Y12 inhibitor is intended and for how long. This is a suggestion, not an order.",
      basis: CAD_BASIS,
      clarify: true,
    });
  } else if (dateUnknown && noP2y12) {
    pushGuide(ctx.add, {
      ruleId: "guide-cad-p2y12",
      drug: "P2Y12 inhibitor",
      title: boxContradicts ? "ACS box is checked, but the typed event date is more than 12 months ago" : timing === "future" ? "ACS or stent date is in the future" : "Confirm the date of the ACS, MI, PCI, or stent",
      why: boxContradicts
        ? "The ACS/MI/PCI/stent within 12 months box is checked, but the typed text gives an event date more than 12 months ago. Confirm which is right. A P2Y12 inhibitor and a post-MI beta blocker matter only within 12 months of the event."
        : timing === "future"
        ? "The event date is in the future. Confirm it."
        : "The problem text names an ACS, MI, PCI, or stent without a date, or only a year. A P2Y12 inhibitor matters only within 12 months of the event. Confirm the date.",
      recommendation: "Confirm the date of the event. This card does not suggest a P2Y12 inhibitor until the event is shown to be within 12 months.",
      basis: CAD_BASIS,
      clarify: false,
    });
  }
  if ((recentConfirmed || lowEf) && !hasAny(meds, isSystemicBb) && !guideStopped(patient, ctx.pta, ["beta blocker", "metoprolol", "carvedilol"])) {
    const asthma = problemOn(patient, "asthma");
    const brady = guideMention(patient, "bradycardi\\w*|\\bhr\\s*(?:of\\s*)?(?:[1-4]\\d)\\b|heart rate\\s*(?:of\\s*)?(?:[1-4]\\d)\\b|heart block|\\bav block\\b|sick sinus");
    const bbAllergy = (patient.allergyClasses || []).some((c) => /beta/i.test(c)) || /\b(?:metoprolol|carvedilol|bisoprolol|atenolol|propranolol|nebivolol|beta[- ]?blocker)\b/i.test(patient.allergiesText || "");
    const reasons = clarifyReasons(patient, crcl, {
      sbp: true,
      sbpBelow: 90,
      extra: [
        ...(patient.ef == null ? ["EF was not entered"] : []),
        ...(asthma ? ["asthma is listed"] : []),
        ...(brady ? ["bradycardia or heart block is noted"] : []),
        ...(bbAllergy ? ["a beta-blocker allergy or angioedema is recorded"] : []),
        ...(guideMention(patient, "\\bshock\\b|cardiogenic shock|\\bpressors?\\b|vasopressors?|\\bnorepinephrine\\b|\\blevophed\\b") ? ["shock or vasopressors are noted; a beta blocker is avoided in acute decompensated heart failure with shock"] : []),
        ...(guideMention(patient, "cocaine") ? ["cocaine-associated MI is noted; beta blockers can worsen coronary vasospasm"] : []),
      ],
    });
    const bbBarriers = [
      ...(guideMention(patient, "\\bshock\\b|cardiogenic shock|\\bpressors?\\b|vasopressors?|\\bnorepinephrine\\b|\\blevophed\\b") ? ["shock or vasopressors are noted"] : []),
      ...(guideMention(patient, "cocaine") ? ["cocaine-associated MI is noted"] : []),
    ];
    pushGuide(ctx.add, {
      ruleId: "guide-cad-bb",
      brief: bbBarriers.length ? `${recentConfirmed ? "Recent MI or ACS and no beta blocker on the discharge list" : "CAD with EF 40% or less and no beta blocker on the discharge list"}. Needs clarification: ${bbBarriers.join("; ")}. Confirm before a beta blocker.` : undefined,
      drug: "Beta blocker",
      title: recentConfirmed ? "Recent MI or ACS and no beta blocker on the discharge list" : "CAD with EF 40% or less and no beta blocker on the discharge list",
      why: `${recentConfirmed ? "A beta blocker is usual after a recent MI or ACS, especially when EF is 40% or less." : "A beta blocker is usual for CAD with reduced EF."} ${patient.ef != null ? `EF is ${patient.ef}%. ` : ""}${asthma ? "Asthma is listed, so this is a clarification. " : ""}${reasons.length ? `Needs clarification: ${reasons.join("; ")}.` : "No pressure barrier was found."} Examples: metoprolol succinate, carvedilol, or bisoprolol.`,
      recommendation: reasons.length
        ? "CLARIFY before a beta blocker: confirm EF, airway disease, heart rate, allergy, and blood pressure."
        : "Consider a beta blocker. This is a suggestion, not an order.",
      basis: CAD_BASIS,
      clarify: reasons.length > 0,
    });
  }
  const rasIndication = (patient.ef != null && patient.ef <= 40) || hasT2(patient) || problemOn(patient, "htn") || hasCkd(patient);
  if (rasIndication && !hasAny(meds, isRas) && !skipRas && !guideStopped(patient, ctx.pta, STOP_RAS)) {
    const reasons = clarifyReasons(patient, crcl, {
      k: true,
      kHigh: 5,
      sbp: true,
      sbpBelow: 100,
      pregnancy: true,
      extra: [
        ...(problemOn(patient, "aki") ? ["AKI is listed; confirm kidney function is stable"] : []),
        ...(pregnant(patient) ? ["contraindicated in pregnancy"] : []),
      ],
    });
    pushGuide(ctx.add, {
      ruleId: "guide-cad-ras",
      drug: "ACE inhibitor or ARB",
      title: pregnant(patient) ? "ACE inhibitor and ARB are contraindicated in pregnancy" : "CAD with a reason for an ACE inhibitor or ARB",
      why: `${pregnant(patient) ? "An ACE inhibitor or ARB is contraindicated in pregnancy. " : ""}An ACE inhibitor or ARB is usual when EF is 40% or less, or when diabetes, hypertension, or CKD is listed. ${reasons.length ? `Needs clarification: ${reasons.join("; ")}.` : "No potassium, pressure, or pregnancy barrier was found."}`,
      barriers,
      recommendation: reasons.length
        ? "CLARIFY before considering an ACE inhibitor or ARB."
        : "Consider an ACE inhibitor or ARB. This is a suggestion, not an order.",
      basis: CAD_BASIS,
      clarify: reasons.length > 0,
    });
  }
  const nitrateAllergy = /nitrate/i.test(patient.allergiesText || "");
  const pde5 = hasAny(meds, (med) => hasClass(med, "pde5") || med.drugId === "riociguat");
  const softPressure = patient.sbp != null && patient.sbp < 90;
  const ntgOn = hasAny(meds, (med) => med.drugId === "nitroglycerin");
  if ((!ntgOn && !guideStopped(patient, ctx.pta, ["nitroglycerin", "nitrostat"])) || (ntgOn && (pde5 || softPressure))) {
    pushGuide(ctx.add, {
      ruleId: "guide-cad-sln",
      drug: "Sublingual nitroglycerin",
      title: pde5 || softPressure ? "Nitroglycerin has a blood-pressure or drug barrier" : "CAD and no sublingual nitroglycerin",
      why: `Sublingual nitroglycerin as needed is the usual symptom treatment. ${pde5 ? "A PDE5 inhibitor or riociguat is on the list." : ""} ${softPressure ? "SBP is under 90." : ""} ${nitrateAllergy ? "A nitrate allergy is recorded." : "No nitrate allergy is recorded."} This card does not set a dose.`,
      recommendation: pde5 || softPressure || nitrateAllergy
        ? "Confirm blood pressure and interacting drugs before nitroglycerin. Do not combine it with a PDE5 inhibitor or riociguat."
        : "Consider sublingual nitroglycerin as needed for chest pain. This is a suggestion, not an order.",
      basis: CAD_BASIS,
      clarify: pde5 || softPressure || nitrateAllergy,
      missing: !ntgOn,
    });
  }
}

function addPad(ctx) {
  const { meds, patient, barriers } = ctx;
  if (!problemOn(patient, "pad") || guideCad(patient)) return;
  if (hasAny(meds, isAntiplatelet) || hasAny(meds, isAnticoagulant)) return;
  if (guideStopped(patient, ctx.pta, ["aspirin", "antiplatelet", "clopidogrel"])) return;
  const asaAllergy = (patient.allergyClasses || []).includes("aspirin") || /\baspirin\b/i.test(patient.allergiesText || "");
  const bleed = problemOn(patient, "gib") || problemOn(patient, "thrombocytopenia") || guideMention(patient, "\\bich\\b|intracranial|intracerebral hemorrhage|gi bleed|gastrointestinal bleed|active bleed");
  const clarify = asaAllergy || bleed;
  pushGuide(ctx.add, {
    ruleId: "guide-pad-antiplatelet",
    drug: "Antiplatelet",
    title: "PAD and no antiplatelet or anticoagulant",
    why: `Symptomatic PAD is treated with a single antiplatelet (aspirin or clopidogrel). Low-dose rivaroxaban 2.5 mg twice daily with aspirin is another labeled option. ${asaAllergy ? "An aspirin allergy is recorded. " : ""}${bleed ? "A bleeding risk is listed. " : ""}Cilostazol treats claudication symptoms and is not an antiplatelet substitute here.`,
    barriers,
    recommendation: clarify
      ? "CLARIFY whether any antiplatelet is safe. Do not add aspirin from this card."
      : "Consider aspirin or clopidogrel. This is a suggestion, not an order.",
    basis: "2024 ACC/AHA multisociety guideline for lower extremity peripheral artery disease.",
    clarify,
  });
}

function addAf(ctx) {
  if (!problemOn(ctx.patient, "afib")) return;
  if (hasAny(ctx.meds, isRateAgent) || guideStopped(ctx.patient, ctx.pta, ["metoprolol", "diltiazem", "beta blocker", "digoxin"])) return;
  const reasons = clarifyReasons(ctx.patient, ctx.crcl, { sbp: true, sbpBelow: 100 });
  pushGuide(ctx.add, {
    ruleId: "guide-af-rate",
    drug: "Rate or rhythm control",
    title: "Atrial fibrillation and no rate or rhythm agent",
    why: `Anticoagulation is checked by its own rule. This card is only rate or rhythm control. Examples: a beta blocker${phenotype(ctx.patient) === "hfref" ? "" : ", diltiazem,"} or digoxin. ${phenotype(ctx.patient) === "hfref" ? "A non-dihydropyridine calcium blocker is left off the examples because EF is 40% or less." : ""} Heart rate is not a field on this form, so the resting rate still has to be confirmed. ${reasons.length ? `Needs clarification: ${reasons.join("; ")}.` : "SBP was entered and was not under 100."}`,
    barriers: ctx.barriers,
    recommendation: reasons.length
      ? "CLARIFY the resting heart rate and blood pressure before considering a rate-control agent."
      : "Consider a rate-control agent if the rate is not already controlled. This is a suggestion, not an order.",
    basis: AF_BASIS,
    clarify: reasons.length > 0,
  });
}

function addStroke(ctx) {
  if (!problemOn(ctx.patient, "stroke")) return;
  const { meds, patient, crcl, barriers } = ctx;
  const hemorrhagic = guideMention(patient, "hemorrhagic|\\bich\\b|\\bsah\\b|subarachnoid|intracerebral");
  const asaAllergy = (patient.allergyClasses || []).includes("aspirin") || /\baspirin\b/i.test(patient.allergiesText || "");
  if (!hemorrhagic && !hasAny(meds, isAntiplatelet) && !hasAny(meds, isAnticoagulant) && !guideStopped(patient, ctx.pta, ["aspirin", "clopidogrel", "anticoagulant"])) {
    pushGuide(ctx.add, {
      ruleId: "guide-stroke-antithrombotic",
      drug: "Antiplatelet or anticoagulant",
      title: "Stroke or TIA and no antiplatelet or anticoagulant",
      why: `Secondary prevention uses an antiplatelet or, when an indication exists, anticoagulation. Examples: aspirin, or the anticoagulant already indicated for another problem. ${asaAllergy ? "Aspirin is in the allergy text." : "No aspirin allergy was listed."}`,
      barriers,
      recommendation: asaAllergy
        ? "CLARIFY the aspirin allergy before considering an antiplatelet."
        : "Consider an antiplatelet unless anticoagulation is the right plan. This is a suggestion, not an order.",
      basis: STROKE_BASIS,
      clarify: asaAllergy,
    });
  }
  if (!hasAny(meds, isBpMed) && !(patient.sbp != null && patient.sbp < 110)) {
    const reasons = clarifyReasons(patient, crcl, { sbp: true });
    pushGuide(ctx.add, {
      ruleId: "guide-stroke-bp",
      drug: "Blood pressure control",
      title: "Stroke or TIA and no blood-pressure medicine",
      why: `Blood-pressure control is part of secondary prevention. Preferred classes match the hypertension note: a thiazide, an ACE inhibitor or ARB, or a dihydropyridine calcium blocker. ${reasons.length ? `Held as a clarification because ${reasons.join("; ")}.` : `SBP is ${patient.sbp}.`}`,
      barriers,
      recommendation: reasons.length
        ? "CLARIFY the blood pressure before considering an antihypertensive."
        : "Consider a blood-pressure plan. This is a suggestion, not an order.",
      basis: STROKE_BASIS,
      clarify: reasons.length > 0,
    });
  }
}

function addCopd(ctx) {
  if (!problemOn(ctx.patient, "copd")) return;
  const airway = ctx.meds.filter((med) => hasClass(med, "respiratory") || LONG_AIRWAY.has(med.drugId) || SABA.has(med.drugId));
  if (airway.some((med) => LONG_AIRWAY.has(med.drugId))) return;
  if (guideStopped(ctx.patient, ctx.pta, ["tiotropium", "lama", "laba", "umeclidinium"])) return;
  const onlySaba = airway.length > 0 && airway.every((med) => SABA.has(med.drugId));
  pushGuide(ctx.add, {
    ruleId: "guide-copd-laba",
    drug: "Long-acting bronchodilator",
    title: onlySaba ? "COPD and only a short-acting bronchodilator" : "COPD and no long-acting bronchodilator",
    why: onlySaba
      ? "A short-acting bronchodilator is on the list and no LAMA or LABA was found. Examples: tiotropium, umeclidinium, or a LABA combination."
      : "COPD is checked and no inhaled bronchodilator was parsed. Confirm whether a maintenance LAMA or LABA was omitted. Examples: tiotropium or umeclidinium.",
    barriers: ctx.barriers,
    recommendation: onlySaba
      ? "Consider a long-acting bronchodilator (LAMA or LABA). This is a suggestion, not an order."
      : "CLARIFY the maintenance inhaler. This is a suggestion, not an order.",
    basis: COPD_BASIS,
    clarify: !onlySaba,
  });
}

function addBone(ctx) {
  const fracture = guideMention(ctx.patient, "fragility fracture|hip fracture|vertebral fracture");
  if (!problemOn(ctx.patient, "osteoporosis") && !fracture) return;
  const calcium = hasAny(ctx.meds, (med) => med.drugId === "calcium-vitamin-d" || med.drugId === "calcium-carbonate" || med.drugId === "vitamin-d");
  if (hasAny(ctx.meds, (med) => hasClass(med, "bone"))) {
    if (!calcium) {
      pushGuide(ctx.add, {
        ruleId: "guide-osteo-calcium",
        drug: "Calcium and vitamin D",
        title: "Osteoporosis treatment without calcium and vitamin D",
        why: "A treatment agent is on the list and calcium with vitamin D is not.",
        recommendation: "Consider calcium with vitamin D. This is a suggestion, not an order.",
        basis: BONE_BASIS,
        clarify: false,
      });
    }
    return;
  }
  if (guideStopped(ctx.patient, ctx.pta, ["alendronate", "bisphosphonate", "denosumab", "prolia"])) return;
  const reasons = clarifyReasons(ctx.patient, ctx.crcl, { renal: true, renalBelow: 35, pregnancy: true });
  pushGuide(ctx.add, {
    ruleId: "guide-osteo",
    drug: "Osteoporosis therapy",
    title: "Osteoporosis or a fragility fracture and no treatment agent",
    why: `${calcium ? "Calcium is already on the list. " : "Calcium with vitamin D is not on the list. "}A bisphosphonate or another osteoporosis agent is not on the list. Example: alendronate. ${reasons.length ? `Needs clarification: ${reasons.join("; ")}.` : "eGFR was entered and was not under 35, and pregnancy was not checked."}`,
    barriers: ctx.barriers,
    recommendation: reasons.length
      ? "CLARIFY kidney function before considering a bisphosphonate. Also consider calcium with vitamin D if it is not listed."
      : "Consider calcium with vitamin D and a bisphosphonate or another agent. This is a suggestion, not an order.",
    basis: BONE_BASIS,
    clarify: reasons.length > 0,
  });
}

function applyGuidelineRules({ add, patient, pta, dc, crcl }) {
  const meds = (dc || []).filter((med) => med && !med.unparsed && med.drug);
  const home = (pta || []).filter((med) => med && !med.unparsed);
  const ctx = {
    add,
    patient,
    pta: home,
    dc: dc || [],
    meds,
    crcl,
    barriers: guideBarrier(patient, crcl),
    unknownLines: (dc || []).filter((med) => med && (med.unparsed || !med.drug) && !ignorableUnknown(med)).map((med) => ({ raw: med.raw || "", hints: unknownHints(med) })),
    sgltQueued: null,
  };
  guideCtx = ctx;
  if (/hospice|comfort care|comfort measures|comfort-focused|end[- ]of[- ]life/i.test(`${patient.problems || ""} ${patient.monitoringNotes || ""}`)) {
    pushGuide(add, {
      ruleId: "guide-comfort",
      drug: "Comfort-focused care",
      title: "Guideline gaps were not listed one by one",
      why: "Hospice or comfort care is documented, so the individual therapy-gap cards were collapsed.",
      recommendation: "Use one comfort-care review instead of a prevention checklist.",
      basis: "Comfort-focused care is not a setting for routine prevention starts.",
      clarify: false,
      missing: false,
    });
    guideCtx = null;
    return;
  }
  addHeartFailure(ctx);
  const hfRas = phenotype(patient) === "hfref" && !hasAny(meds, isRas) && !guideStopped(patient, home, STOP_RAS);
  addHypertension(ctx, hfRas);
  addDualRas(ctx);
  const lipidFlags = addLipids(ctx);
  addDiabetes(ctx, hfRas);
  addCkd(ctx, hfRas, lipidFlags);
  emitSglt(ctx);
  addCad(ctx, hfRas);
  addPad(ctx);
  addAf(ctx);
  addStroke(ctx);
  addCopd(ctx);
  addBone(ctx);
  const ptaAce = home.some((med) => hasClass(med, "acei"));
  const dcArni = meds.some((med) => hasClass(med, "arni"));
  const dcAce = meds.some((med) => hasClass(med, "acei"));
  const STOP_LINES = {
    sglt2: "SGLT2 inhibitor",
    ras: "ACE inhibitor, ARB, or ARNI",
    bb: "Evidence-based beta blocker",
    mra: "MRA",
    loop: "Loop diuretic",
    statin: "Statin",
  };
  for (const key of patient.intentionalStops || []) {
    const label = STOP_LINES[key];
    if (!label || !stopApplies(patient, key)) continue;
    pushGuide(add, {
      ruleId: "guide-not-started",
      key,
      drug: label,
      title: "Intentionally not started",
      why: `${label}: intentionally not started.`,
      recommendation: "Documented as an intentional stop. No dose is suggested.",
      basis: "The reviewer marked this class as intentionally not started.",
      clarify: false,
      missing: false,
      forceMd: false,
    });
  }
  const plainUnknown = (ctx.unknownLines || []).filter((line) => !line.hints.length);
  if (plainUnknown.length && ctx.sawClassGap) {
    const n = plainUnknown.length;
    pushGuide(add, {
      ruleId: "guide-unrecognized",
      drug: "Discharge list",
      title: `${n} line${n === 1 ? "" : "s"} not recognized`,
      why: `${n} line${n === 1 ? "" : "s"} not recognized. Class suggestions were not changed because of ${n === 1 ? "it" : "them"}.`,
      recommendation: "Review the unrecognized lines. No class card was changed from a line that does not look like that class.",
      basis: "An unrecognized line changes a class card only when the line looks like that class.",
      clarify: false,
      missing: false,
    });
  }
  if (ptaAce && dcArni && !dcAce) {
    pushGuide(add, {
      ruleId: "guide-arni-washout",
      drug: "ACE inhibitor to ARNI",
      title: "ACE inhibitor switched to an ARNI",
      why: "An ACE inhibitor was on the home list and an ARNI is on the discharge list without the ACE inhibitor. The switch needs a 36 hour washout.",
      recommendation: "Confirm the last ACE inhibitor dose and a 36 hour gap before the ARNI.",
      basis: HF_BASIS,
      clarify: true,
      missing: false,
    });
  }
  guideCtx = null;
}

/**
 * v58 guideline checks. Safety flags run for every layout.
 * v59: GINA, OUD, type 1 diabetes, VTE and missing-ART checks run for every layout.
 * STOPP/START omissions run on Signal.
 * No dose is invented. Every recommendation is a suggestion, not an order.
 */



const NOT_AN_ORDER = "This is a suggestion, not an order.";
const LIVERPOOL = "Verify with the Liverpool HIV drug interaction checker (hiv-druginteractions.org).";
const HHS_ART = "HHS adult and adolescent antiretroviral guidelines.";
const HHS_OI = "HHS opportunistic infection guidelines.";
const PREP = "CDC 2021 PrEP guideline.";
const CHEST = "CHEST 2021 antithrombotic therapy for VTE guideline. Per labeling.";
const GINA = "GINA 2025 asthma strategy.";
const STOPP = "STOPP/START criteria version 3 (2023).";

const PJP_IDS = new Set(["smx-tmp", "dapsone", "atovaquone", "pentamidine"]);
const CATION_IDS = new Set([
  "calcium-carbonate", "calcium-vitamin-d", "ferrous-sulfate",
  "magnesium-oxide", "magnesium-citrate", "magnesium-sulfate", "magnesium-hydroxide",
]);
const STATIN_AVOID = new Set(["simvastatin", "lovastatin", "ezetimibe-simvastatin"]);

function listed(meds) {
  return (meds || []).filter((med) => med && !med.unparsed);
}

function names(meds) {
  return meds.map((med) => lineLabel(med)).join("; ");
}

function note(text) {
  return /not an order/i.test(text) ? text : `${text} ${NOT_AN_ORDER}`;
}

function addFlag(add, spec) {
  add({
    ruleId: spec.ruleId,
    key: spec.key || spec.ruleId,
    category: spec.category || "DDI",
    severity: spec.severity || "moderate",
    actionType: spec.gap ? undefined : "CLARIFY",
    drug: spec.drug,
    title: spec.title,
    why: spec.why,
    recommendation: note(spec.recommendation),
    basis: spec.basis,
  });
}

function cd4Info(patient) {
  const out = { count: patient.cd4 != null ? patient.cd4 : null, pct: null };
  const text = `${patient.problemOther || ""}\n${patient.problems || ""}\n${patient.monitoringNotes || ""}`;
  const re = /\bcd4\b/gi;
  let match;
  let textCount = null;
  while ((match = re.exec(text))) {
    let seg = text.slice(match.index + match[0].length, match.index + match[0].length + 60);
    const stop = seg.search(/\n|;|\.\s|\bcd8\b|\bviral\b|\bvl\b/i);
    if (stop >= 0) seg = seg.slice(0, stop);
    const num = /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(%|percent)?/g;
    let hit;
    while ((hit = num.exec(seg))) {
      const before = seg.slice(Math.max(0, hit.index - 14), hit.index);
      if (/nadir/i.test(before)) continue;
      const value = Number(hit[1].replace(/,/g, ""));
      if (!Number.isFinite(value)) continue;
      if (hit[2]) { if (value >= 0 && value <= 100) out.pct = value; }
      else if (value >= 0 && value < 5000) textCount = value;
    }
  }
  if (out.count == null && textCount != null) out.count = textCount;
  return out;
}

function hivOn(patient) {
  if ((patient.problemIds || []).includes("hiv")) return true;
  const raw = `${patient.problemOther || ""}\n${(patient.problemIds || []).length ? "" : patient.problems || ""}`;
  const cleaned = raw
    .replace(/\b(?:hiv|human immunodeficiency virus)[\s-]*(?:negative|neg\b|non-?reactive|screen\w*|test\w*|prep|pre-?exposure\w*|prevention|exposure|risk)/gi, " ")
    .replace(/\b(?:negative|neg|non-?reactive) for (?:hiv|human immunodeficiency virus)\b/gi, " ")
    .replace(/\b(?:prep|pre-?exposure prophylaxis|pep|post-?exposure prophylaxis)\s+(?:for|against|to prevent)\s+hiv\b/gi, " ")
    .replace(/\b(?:no|not|denies|without|negative|ruled out)\s+(?:\w+\s+){0,2}(?:hiv|aids)\b/gi, " ");
  return /\b(?:hiv|aids|human immunodeficiency)\b/i.test(cleaned);
}

function hbvOn(patient) {
  return /\b(?:hbv|hepatitis b|hep b|chronic hep(?:atitis)? b)\b/i.test(`${patient.problems || ""} ${patient.problemOther || ""}`);
}

function vteText(patient) {
  return `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`
    .replace(/\b(?:dvt|vte|pe)\s*(?:prophylaxis|ppx|prevention|prophy)\b/gi, " ");
}

function vteOn(patient, meds) {
  if (problemOn(patient, "vte")) return true;
  if (/\b(?:vte|dvt|pulmonary embol\w*|\bpe\b|deep vein thromb\w*)\b/i.test(vteText(patient).replace(/\b(?:no|not|denies|without|negative for|ruled out)\s+(?:\w+\s+){0,2}(?:vte|dvt|pe|pulmonary embol\w*)\b/gi, " "))) return true;
  return (meds || []).some((med) => /\bfor\s+(?:acute\s+|new\s+|provoked\s+|unprovoked\s+)?(?:dvt|pe|vte|pulmonary embol\w*|deep vein thromb\w*)\b(?!\s*(?:prophylaxis|ppx|prevention))/i.test(med.raw || ""));
}

function vteHistoryOnly(patient) {
  const text = vteText(patient);
  if (/\b(?:acute|new|current|active|recurrent)\s+(?:\w+\s+){0,2}(?:vte|dvt|pe|pulmonary embol\w*)\b/i.test(text)) return false;
  return /\b(?:history of|hx of|h\/o|remote|prior|old|previous|past)\s+(?:\w+\s+){0,2}(?:vte|dvt|pe|pulmonary embol\w*|deep vein thromb\w*)\b|\b(?:vte|dvt|pe)\b[^.\n]{0,20}\b(?:19|20)\d{2}\b|\btreatment (?:course )?completed\b|\bcompleted (?:\w+\s+){0,2}(?:treatment|anticoagulation|course)\b/i.test(text);
}

function statedDuration(med) {
  if (med.durationDays != null || med.calendarEnd || med.untilText) return true;
  return /\b(?:for|x|times)\s*\d+\s*(?:days?|d|weeks?|wks?|w|months?|mos?|years?|yrs?)\b|\bindefinite\w*|\blife-?long\b|\blong[- ]term\b|\bextended[- ](?:phase|duration|therapy)\b|\bthrough\s+\d|\buntil\b/i.test(med.raw || "");
}

function clearAntiplateletReason(patient, meds) {
  if (problemOn(patient, "cad") || (patient.problemIds || []).includes("acs") || problemOn(patient, "stroke") || problemOn(patient, "pad")) return true;
  const text = `${patient.problems || ""} ${patient.problemOther || ""} ${patient.monitoringNotes || ""} ${meds.map((med) => med.raw || "").join(" ")}`;
  return /\b(?:stent|stents|pci|cabg|acs|nstemi|stemi|myocardial infarction|\bmi\b|des|bms|tavr|tavi|carotid|cea|endarterectomy|tia)\b/i.test(text);
}

function isIvIron(med) {
  return hasClass(med, "iron_iv") || ((med.route === "iv" || /\b(?:iv|intravenous|infusion)\b/i.test(med.raw || "")) && /\b(?:iron|ferr\w*|venofer|injectafer|feraheme)\b/i.test(med.raw || ""));
}

function isCation(med) {
  if (isIvIron(med)) return false;
  if (CATION_IDS.has(med.drugId) || hasClass(med, "antacid") || hasClass(med, "magnesium")) return true;
  return /\b(?:calcium|ferrous|iron|magnesium|aluminum|aluminium|zinc|antacid|multivitamin|multi-vitamin|\bmvi\b|tums)\b/i.test(med.raw || "");
}

function injectableArt(med) {
  return hasClass(med, "art_lai") || med.route === "im" || /\b(?:im|intramuscular|injection|inject)\b/i.test(med.raw || "");
}

function inhaledSteroid(med) {
  if (med.route === "po") return false;
  if (hasClass(med, "steroid_inhaled")) return true;
  return /\b(?:fluticasone|flonase|budesonide|rhinocort|pulmicort|beclomethasone|mometasone|ciclesonide)\b/i.test(med.raw || "") && /\b(?:inhal|nasal|inh|puffs?)\b/i.test(med.raw || "");
}

const ART_PARTS = {
  "dolutegravir": ["DTG"], "bictegravir": ["BIC"], "raltegravir": ["RAL"], "elvitegravir": ["EVG"],
  "cabotegravir": ["CAB"], "cabotegravir-prep": ["CAB"], "ritonavir": ["RTV"], "cobicistat": ["COBI"],
  "emtricitabine": ["FTC"], "lamivudine": ["3TC"], "lamivudine-hbv": ["3TC"], "abacavir": ["ABC"], "zidovudine": ["AZT"],
  "tenofovir-df": ["TDF"], "tenofovir-af": ["TAF"], "tenofovir-af-hbv": ["TAF"],
  "rilpivirine": ["RPV"], "efavirenz": ["EFV"], "doravirine": ["DOR"], "atazanavir": ["ATV"], "darunavir": ["DRV"],
  "emtricitabine-tenofovir-df": ["FTC", "TDF"], "emtricitabine-tenofovir-af": ["FTC", "TAF"],
  "bictegravir-ftc-taf": ["BIC", "FTC", "TAF"], "dolutegravir-abacavir-lamivudine": ["DTG", "ABC", "3TC"],
  "dolutegravir-lamivudine": ["DTG", "3TC"], "dolutegravir-rilpivirine": ["DTG", "RPV"],
  "cabotegravir-rilpivirine": ["CAB", "RPV"], "darunavir-cobicistat": ["DRV", "COBI"], "atazanavir-cobicistat": ["ATV", "COBI"],
  "darunavir-cobicistat-ftc-taf": ["DRV", "COBI", "FTC", "TAF"], "elvitegravir-cobi-ftc-taf": ["EVG", "COBI", "FTC", "TAF"],
  "elvitegravir-cobi-ftc-tdf": ["EVG", "COBI", "FTC", "TDF"], "rilpivirine-ftc-taf": ["RPV", "FTC", "TAF"],
  "rilpivirine-ftc-tdf": ["RPV", "FTC", "TDF"], "efavirenz-ftc-tdf": ["EFV", "FTC", "TDF"],
  "lopinavir-ritonavir": ["LPV", "RTV"], "abacavir-lamivudine": ["ABC", "3TC"], "zidovudine-lamivudine": ["AZT", "3TC"],
  "lamivudine-tenofovir-df": ["3TC", "TDF"], "abacavir-lamivudine-zidovudine": ["ABC", "3TC", "AZT"],
  "doravirine-3tc-tdf": ["DOR", "3TC", "TDF"], "efavirenz-3tc-tdf": ["EFV", "3TC", "TDF"],
};

function artParts(med) {
  return ART_PARTS[med.drugId] || [med.drugId];
}

function nrtiCount(meds) {
  return meds.reduce((count, med) => {
    if (!hasClass(med, "art_nrti")) return count;
    if (hasClass(med, "art_triple_nrti")) return count + 3;
    if (hasClass(med, "art_dual_nrti") || (/emtricitabine|ftc/.test(med.drugId) && /tdf|taf|tenofovir/.test(med.drugId))) return count + 2;
    return count + 1;
  }, 0);
}

const HBV_CAPABLE = new Set(["tenofovir-df", "tenofovir-af", "tenofovir-af-hbv", "lamivudine", "lamivudine-hbv"]);

function regimenComplete(meds, patient) {
  const hiv = patient ? hivOn(patient) : true;
  if (meds.some((med) => hasClass(med, "art_complete"))) return true;
  if (!hiv) {
    if (meds.length && meds.every((med) => hasClass(med, "art_prep"))) return true;
    if (meds.length && meds.every((med) => hasClass(med, "art_hbv") || (HBV_CAPABLE.has(med.drugId) && hbvOn(patient)))) return true;
  }
  const has = (id) => meds.some((med) => med.drugId === id || artParts(med).includes(id));
  const nrti = nrtiCount(meds);
  const insti = meds.some((med) => hasClass(med, "art_insti"));
  const nnrti = meds.some((med) => hasClass(med, "art_nnrti"));
  const pi = meds.some((med) => hasClass(med, "art_pi"));
  const booster = meds.some((med) => hasClass(med, "art_booster"));
  const other = meds.some((med) => hasClass(med, "art_capsid") || hasClass(med, "art_entry"));
  if (nrti >= 2 && (insti || nnrti || (pi && booster) || other)) return true;
  if (has("DTG") && has("3TC")) return true;
  if (has("DTG") && has("RPV")) return true;
  if (has("CAB") && has("RPV") && meds.some((med) => med.drugId !== "cabotegravir-prep")) return true;
  if (has("DRV") && booster && has("DTG")) return true;
  return false;
}

function bareLaba(med) {
  return hasClass(med, "laba") && !hasClass(med, "steroid_inhaled");
}

function hasIcs(meds) {
  return meds.some((med) => hasClass(med, "steroid_inhaled") || inhaledSteroid(med));
}

function comfortCare(patient) {
  return /hospice|comfort care|comfort measures|comfort-focused|end[- ]of[- ]life/i.test(`${patient.problems || ""} ${patient.problemOther || ""} ${patient.monitoringNotes || ""}`);
}

const LAMA_IDS = new Set(["tiotropium", "umeclidinium", "revefenacin", "ipratropium", "aclidinium", "glycopyrrolate-inhaled"]);
const INHALER_WORDS = /\b(?:inhal\w*|puffs?|hfa|ellipta|diskus|respimat|nebuli[sz]\w*|neb|mdi|dpi|inhaler|redihaler|flexhaler|twisthaler|digihaler|handihaler)\b/i;

function applyV58Rules({ add, patient, pta, dc, crcl, design }) {
  const home = listed(pta);
  const list = listed(dc);
  const unparsedDc = (dc || []).filter((med) => med && (med.unparsed || !med.drugId));
  const signal = design !== "ob";
  const hiv = hivOn(patient);
  const comfort = comfortCare(patient);
  const homeArt = home.filter((med) => hasClass(med, "antiretroviral"));
  const dcArt = list.filter((med) => hasClass(med, "antiretroviral"));
  const dcParts = new Set(dcArt.flatMap(artParts));
  const allText = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;

  const missingArt = homeArt.filter((med) => artParts(med).some((part) => !dcParts.has(part)));
  const dcComplete = dcArt.length > 0 && regimenComplete(dcArt, patient);
  if (missingArt.length) {
    const switched = dcComplete;
    addFlag(add, {
      ruleId: switched ? "hhs-art-changed" : "hhs-art-missing",
      key: missingArt.map((med) => med.drugId).join("+"),
      category: "Omission",
      severity: switched ? "moderate" : "high",
      drug: names(missingArt),
      title: switched ? "Home antiretroviral changed at discharge" : "Antiretroviral on the home list is missing at discharge",
      why: switched
        ? `${names(missingArt)} ${missingArt.length === 1 ? "is" : "are"} on the home list and not fully matched by the discharge regimen (${names(dcArt)}). The discharge regimen looks complete, so this may be a planned switch.`
        : `${names(missingArt)} ${missingArt.length === 1 ? "is" : "are"} on the home list and not on the discharge list, compared by component. ART should not be interrupted.`,
      recommendation: switched
        ? "CLARIFY that the switch was intended and the old agents should stop. Do not drop an antiretroviral from this aid."
        : "CLARIFY that the regimen was continued or intentionally replaced. Do not drop an antiretroviral from this aid.",
      basis: `${HHS_ART} ${LIVERPOOL}`,
    });
  }
  if (hiv && !dcArt.length && !missingArt.length) {
    const excl = /\belite controller\b|\bart\b[^.\n]{0,12}\b(?:declined|refused)\b|\b(?:declin\w*|refus\w*)\s+(?:\w+\s+){0,2}(?:art|antiretroviral\w*)\b|\boff art per id\b|\btreatment interruption per id\b|\bhospice\b|\bcomfort (?:care|measures)\b/i.exec(allText);
    addFlag(add, {
      ruleId: "hhs-art-none",
      key: "hiv-no-art",
      category: "Omission",
      severity: excl ? "moderate" : "high",
      drug: "Antiretroviral therapy",
      title: "HIV listed and no antiretroviral on the discharge list",
      why: `HIV is on the problem list and no antiretroviral regimen is on the discharge list. HHS recommends ART for all people with HIV.${excl ? ` The chart notes "${excl[0]}", so this is lower priority.` : ""}`,
      recommendation: "CLARIFY the regimen (home regimen or ID plan). Do not invent a regimen.",
      basis: `${HHS_ART} ${LIVERPOOL}`,
    });
  }
  if (dcArt.length && !dcComplete) {
    const lai = dcArt.some(injectableArt);
    addFlag(add, {
      ruleId: "hhs-art-incomplete",
      key: dcArt.map((med) => med.drugId).sort().join("+"),
      category: "Omission",
      severity: "high",
      drug: names(dcArt),
      title: "Antiretroviral regimen looks incomplete",
      why: `${names(dcArt)} is on the discharge list and does not form a complete regimen (two nucleosides plus a third agent, or a labeled two-drug or single-tablet regimen).${hiv && dcArt.every((med) => hasClass(med, "art_prep")) ? " A PrEP product alone is not HIV treatment." : ""}${lai ? " An injectable PrEP product is not a treatment regimen." : ""}`,
      recommendation: "CLARIFY the full regimen before discharge. Do not invent the missing agent.",
      basis: `${HHS_ART} ${LIVERPOOL}`,
    });
  }

  const boosters = list.filter((med) => hasClass(med, "art_booster"));
  if (boosters.length) {
    const statins = list.filter((med) => STATIN_AVOID.has(med.drugId));
    if (statins.length) {
      addFlag(add, {
        ruleId: "hhs-art-booster-statin",
        key: statins.map((med) => med.drugId).join("+"),
        severity: "high",
        drug: `${names(boosters)} + ${names(statins)}`,
        title: "Ritonavir or cobicistat with simvastatin or lovastatin",
        why: `${names(boosters)} is combined with ${names(statins)}. That statin is avoided with a pharmacokinetic booster.`,
        recommendation: "CLARIFY stopping the simvastatin or lovastatin. Do not invent a replacement statin dose.",
        basis: `${HHS_ART} ${LIVERPOOL}`,
      });
    }
    const steroids = list.filter((med) => inhaledSteroid(med) && med.drugId !== "beclomethasone" && !/\b(?:beclomethasone|qvar)\b/i.test(med.raw || ""));
    if (steroids.length) {
      addFlag(add, {
        ruleId: "hhs-art-booster-steroid",
        key: steroids.map((med) => med.drugId).join("+"),
        drug: `${names(boosters)} + ${names(steroids)}`,
        title: "Booster with inhaled or intranasal fluticasone or budesonide",
        why: `${names(boosters)} can raise ${names(steroids)} and cause Cushing syndrome or adrenal suppression. Mometasone and ciclesonide also interact; beclomethasone is the preferred inhaled steroid with a booster.`,
        recommendation: "CLARIFY an alternative inhaled steroid. Do not invent a dose.",
        basis: `${HHS_ART} ${LIVERPOOL}`,
      });
    }
    const doacs = list.filter((med) => med.drugId === "rivaroxaban" || med.drugId === "apixaban");
    if (doacs.length) {
      const riva = doacs.some((med) => med.drugId === "rivaroxaban");
      addFlag(add, {
        ruleId: "hhs-art-booster-doac",
        key: doacs.map((med) => med.drugId).join("+"),
        severity: riva ? "high" : "moderate",
        drug: `${names(boosters)} + ${names(doacs)}`,
        title: riva ? "Booster with rivaroxaban: avoid" : "Booster with apixaban",
        why: riva
          ? `${names(boosters)} raises rivaroxaban exposure. HHS recommends avoiding the combination.`
          : `${names(boosters)} can raise ${names(doacs)}. The apixaban label adjusts the dose with strong dual CYP3A and P-gp inhibitors.`,
        recommendation: "CLARIFY whether this DOAC should stay with the booster. Do not invent a DOAC dose.",
        basis: `${HHS_ART} Per labeling. ${LIVERPOOL}`,
      });
    }
    const amio = list.filter((med) => med.drugId === "amiodarone");
    if (amio.length) {
      addFlag(add, {
        ruleId: "hhs-art-booster-amiodarone",
        key: "amiodarone",
        severity: "high",
        drug: `${names(boosters)} + ${names(amio)}`,
        title: "Booster with amiodarone",
        why: `${names(boosters)} with ${names(amio)} is a high-risk interaction.`,
        recommendation: "CLARIFY avoiding the combination. Do not invent a dose.",
        basis: `${HHS_ART} ${LIVERPOOL}`,
      });
    }
    const sildenafil = list.filter((med) => med.drugId === "sildenafil");
    const pahUse = sildenafil.filter((med) => /\b(?:revatio|pulmonary arterial|\bpah\b)\b/i.test(med.raw || "")
      || (problemOn(patient, "pah") && !med.prn && !/\b(?:erectile|\bed\b|prn|as needed|before sex)\b/i.test(med.raw || "") && (med.strengthValue == null || med.strengthValue <= 20)));
    if (pahUse.length) {
      addFlag(add, {
        ruleId: "hhs-art-booster-sildenafil",
        key: "sildenafil-pah",
        severity: "high",
        drug: `${names(boosters)} + ${names(pahUse)}`,
        title: "Booster with sildenafil for pulmonary arterial hypertension",
        why: `${names(pahUse)} is listed for pulmonary arterial hypertension with ${names(boosters)}.`,
        recommendation: "CLARIFY avoiding sildenafil for PAH with a booster. Do not invent a dose.",
        basis: `${HHS_ART} ${LIVERPOOL}`,
      });
    }
  }

  const instis = list.filter((med) => hasClass(med, "art_insti") && !injectableArt(med));
  const cations = list.filter(isCation);
  if (instis.length && cations.length) {
    addFlag(add, {
      ruleId: "hhs-art-insti-cation",
      key: instis.map((med) => med.drugId).join("+"),
      drug: `${names(instis)} + ${names(cations)}`,
      title: "Integrase inhibitor with a polyvalent cation",
      why: `${names(instis)} is listed with ${names(cations)}. Oral calcium, iron, magnesium, aluminum, zinc, antacids, and multivitamins can lower oral integrase inhibitor absorption.`,
      recommendation: "CLARIFY and counsel on timing per the product label (for example, take together with food, or separate by about 2 hours). Do not invent a dose or a schedule.",
      basis: `${HHS_ART} Per labeling. ${LIVERPOOL}`,
    });
  }

  const acidTargets = dcArt.filter((med) => !injectableArt(med) && ((hasClass(med, "art_nnrti") && /rilpivirine/i.test(`${med.drugId} ${med.label}`)) || (hasClass(med, "art_pi") && /atazanavir/i.test(`${med.drugId} ${med.label}`))));
  const ppis = list.filter((med) => hasClass(med, "ppi"));
  const h2s = list.filter((med) => hasClass(med, "h2"));
  if (acidTargets.length && ppis.length) {
    addFlag(add, {
      ruleId: "hhs-art-acid-ppi",
      key: ppis.map((med) => med.drugId).join("+"),
      severity: "high",
      drug: `${names(acidTargets)} + ${names(ppis)}`,
      title: "Oral rilpivirine or atazanavir with a proton pump inhibitor",
      why: `${names(acidTargets)} with ${names(ppis)} is contraindicated or avoided.`,
      recommendation: "CLARIFY stopping the proton pump inhibitor. Do not invent a replacement dose.",
      basis: `${HHS_ART} ${LIVERPOOL}`,
    });
  }
  if (acidTargets.length && h2s.length) {
    addFlag(add, {
      ruleId: "hhs-art-acid-h2",
      key: h2s.map((med) => med.drugId).join("+"),
      drug: `${names(acidTargets)} + ${names(h2s)}`,
      title: "Oral rilpivirine or atazanavir with an H2 blocker",
      why: `${names(acidTargets)} with ${names(h2s)} needs the label's timing. The doses are not chosen here.`,
      recommendation: "CLARIFY the label's timing for the H2 blocker. Do not invent a dose.",
      basis: `${HHS_ART} Per labeling. ${LIVERPOOL}`,
    });
  }

  const cd4 = cd4Info(patient);
  const pjp = list.some((med) => PJP_IDS.has(med.drugId));
  const lowCount = cd4.count != null && cd4.count < 200;
  const lowPct = cd4.pct != null && cd4.pct < 14;
  if (hiv && (lowCount || lowPct) && !pjp) {
    const label = lowCount ? `CD4 ${cd4.count}` : `CD4 ${cd4.pct}%`;
    addFlag(add, {
      ruleId: "hhs-oi-pjp",
      key: lowCount ? `cd4-${cd4.count}` : `cd4pct-${cd4.pct}`,
      category: "Omission",
      drug: "PJP prophylaxis",
      title: `${label} and no PJP prophylaxis listed`,
      why: `${label} is under the HHS threshold (CD4 under 200 cells/mm3 or under 14%), and trimethoprim-sulfamethoxazole, dapsone, atovaquone, or pentamidine is not on the discharge list.`,
      recommendation: "CLARIFY whether PJP prophylaxis is indicated. Do not invent a dose.",
      basis: HHS_OI,
    });
  }

  const homePrep = home.filter((med) => hasClass(med, "art_prep"));
  if (homePrep.length && !dcArt.length) {
    addFlag(add, {
      ruleId: "cdc-prep-missing",
      key: homePrep.map((med) => med.drugId).join("+"),
      category: "Omission",
      drug: names(homePrep),
      title: "PrEP on the home list is missing at discharge",
      why: `${names(homePrep)} is on the home list and no antiretroviral is on the discharge list.`,
      recommendation: "CLARIFY whether PrEP should continue. Do not invent a dose.",
      basis: PREP,
    });
  }
  const TDF_CUTOFF = { "elvitegravir-cobi-ftc-tdf": 70, "efavirenz-ftc-tdf": 50, "rilpivirine-ftc-tdf": 50, "efavirenz-3tc-tdf": 50, "doravirine-3tc-tdf": 50, "lamivudine-tenofovir-df": 50 };
  const tdf = list.filter((med) => hasClass(med, "art_tdf") && crcl != null && crcl < (TDF_CUTOFF[med.drugId] || 60));
  if (tdf.length) {
    const cut = Math.max(...tdf.map((med) => TDF_CUTOFF[med.drugId] || 60));
    const prepUse = !hiv && tdf.every((med) => hasClass(med, "art_prep"));
    addFlag(add, {
      ruleId: "cdc-prep-tdf-crcl",
      key: tdf.map((med) => med.drugId).join("+"),
      category: "Dose adjustment",
      severity: "high",
      drug: names(tdf),
      title: `Tenofovir DF at CrCl ${crcl} mL/min`,
      why: `${names(tdf)} contains tenofovir disoproxil and CrCl is ${crcl} mL/min, under ${cut}${cut === 70 ? " (Stribild is not started under 70 and is stopped under 50)" : cut === 50 ? " (this fixed-dose combination is not recommended under 50)" : ""}. Tenofovir alafenamide is a different product and is not this flag.`,
      recommendation: "CLARIFY whether tenofovir DF should stay. Do not invent a dose.",
      basis: prepUse ? `${PREP} Per labeling.` : `${HHS_ART} Per labeling.`,
    });
  }

  const doacs = list.filter((med) => hasClass(med, "doac"));
  const afib = problemOn(patient, "afib");
  const vte = vteOn(patient, list);
  const history = vteHistoryOnly(patient);
  if (doacs.length && vte) {
    for (const med of doacs) {
      const raw = med.raw || "";
      const thenStep = /\bthen\b/i.test(raw);
      const open = !statedDuration(med) && !thenStep;
      if (med.drugId === "apixaban" && med.strengthValue === 10 && med.frequencyCode === "bid" && open) {
        addFlag(add, {
          ruleId: "chest-vte-apixaban-leadin",
          key: "apixaban-10",
          category: "Duration",
          drug: lineLabel(med),
          title: "Apixaban 10 mg twice daily has no lead-in stop",
          why: "The label's VTE treatment lead-in is 10 mg twice daily for 7 days, then 5 mg twice daily. No end is written for the 10 mg dose.",
          recommendation: "CLARIFY which phase of VTE treatment this is. Do not invent a new dose.",
          basis: CHEST,
        });
        continue;
      }
      if (med.drugId === "rivaroxaban" && med.strengthValue === 15 && med.frequencyCode === "bid" && open) {
        addFlag(add, {
          ruleId: "chest-vte-duration",
          key: "rivaroxaban-15",
          category: "Duration",
          drug: lineLabel(med),
          title: "Rivaroxaban 15 mg twice daily has no day-21 stop",
          why: "The label's VTE treatment lead-in is 15 mg twice daily for 21 days, then 20 mg once daily with food. No end is written for the 15 mg twice-daily dose.",
          recommendation: "CLARIFY the lead-in end date and the next phase. Do not invent a new dose.",
          basis: CHEST,
        });
        continue;
      }
      if (afib || history) continue;
      if (med.drugId === "apixaban" && med.strengthValue === 2.5 && open) {
        addFlag(add, {
          ruleId: "chest-vte-apixaban-phase",
          key: "apixaban-2.5",
          category: "Duration",
          drug: lineLabel(med),
          title: "Apixaban 2.5 mg with a VTE indication",
          why: "2.5 mg twice daily is the label's dose to reduce recurrent VTE after at least 6 months of treatment. It is not the initial treatment dose.",
          recommendation: "CLARIFY whether this is prevention after a completed treatment course. Do not invent a dose.",
          basis: CHEST,
        });
      } else if (med.drugId === "rivaroxaban" && med.strengthValue === 10 && med.frequencyCode === "daily" && open) {
        addFlag(add, {
          ruleId: "chest-vte-rivaroxaban-phase",
          key: "rivaroxaban-10",
          category: "Duration",
          drug: lineLabel(med),
          title: "Rivaroxaban 10 mg daily with a VTE indication",
          why: "10 mg daily is the label's dose to reduce recurrent VTE after at least 6 months, and the orthopedic prophylaxis dose. It is not the initial treatment dose.",
          recommendation: "CLARIFY whether this is prevention after a completed treatment course. Do not invent a dose.",
          basis: CHEST,
        });
      } else if (open && !(med.drugId === "apixaban" && med.strengthValue === 2.5) && !(med.drugId === "rivaroxaban" && med.strengthValue === 10)) {
        addFlag(add, {
          ruleId: "chest-vte-duration",
          key: med.drugId,
          category: "Duration",
          drug: lineLabel(med),
          title: "DOAC for VTE needs an indication and a planned length",
          why: `${lineLabel(med)} is listed with VTE and no duration, stop date, or indefinite plan was parsed.`,
          recommendation: "CLARIFY the VTE indication and how long treatment is planned. Do not assign a stop date from this aid.",
          basis: CHEST,
        });
      }
    }
  }
  if (problemOn(patient, "vte") || (vte && !doacs.length)) {
    const anticoag = list.some((med) => hasClass(med, "anticoagulant") || hasClass(med, "parenteral_anticoagulant"));
    if (!anticoag && !history) {
      const filterCi = /\bivc filter\b/i.test(allText) && /\b(?:contraindicat\w*|active bleed\w*|bleeding)\b/i.test(allText);
      addFlag(add, {
        ruleId: "chest-vte-no-anticoag",
        key: "vte",
        category: "Omission",
        severity: filterCi || comfort ? "info" : "moderate",
        drug: "Anticoagulant",
        title: "VTE listed and no anticoagulant on the discharge list",
        why: `VTE is on the problem list and no oral or parenteral anticoagulant was parsed. Is this an active VTE needing treatment, or history?${filterCi ? " An IVC filter with a contraindication or bleeding is noted." : ""}${comfort ? " Comfort-focused care is documented." : ""}`,
        recommendation: "CLARIFY whether this is an active VTE needing treatment, or history. Do not choose the drug or the dose here.",
        basis: CHEST,
      });
    }
  }
  const antiplatelets = list.filter((med) => hasClass(med, "antiplatelet"));
  if (doacs.length && antiplatelets.length && !clearAntiplateletReason(patient, list)) {
    addFlag(add, {
      ruleId: "chest-doac-antiplatelet",
      key: antiplatelets.map((med) => med.drugId).join("+"),
      drug: `${names(doacs)} + ${names(antiplatelets)}`,
      title: "DOAC plus an antiplatelet without a clear indication",
      why: `${names(doacs)} is combined with ${names(antiplatelets)}. No coronary, stent, ACS, valve, carotid, or stroke indication was found.`,
      recommendation: "CLARIFY why both are needed. Do not stop either from this aid.",
      basis: CHEST,
    });
  }

  const asthma = problemOn(patient, "asthma");
  const unparsedInhaler = unparsedDc.filter((med) => INHALER_WORDS.test(med.raw || ""));
  if (asthma && list.some(bareLaba) && !hasIcs(list)) {
    const labas = list.filter(bareLaba);
    addFlag(add, {
      ruleId: "gina-laba-no-ics",
      key: labas.map((med) => med.drugId).join("+"),
      category: "Omission",
      severity: unparsedInhaler.length ? "moderate" : "high",
      drug: names(labas),
      title: "LABA without an inhaled corticosteroid in asthma",
      why: `${names(labas)} is on the list for asthma and no inhaled corticosteroid was found. A LABA is not used alone in asthma.${unparsedInhaler.length ? ` ${unparsedInhaler.length} inhaler-looking line${unparsedInhaler.length === 1 ? " was" : "s were"} not recognized and may be an inhaled steroid.` : ""}`,
      recommendation: "CLARIFY adding an ICS-containing regimen. Do not invent a dose.",
      basis: GINA,
    });
  }
  if (asthma && !comfort && !hasIcs(list) && !list.some(bareLaba)) {
    const sabas = list.filter((med) => hasClass(med, "saba"));
    const airway = list.filter((med) => hasClass(med, "respiratory") || hasClass(med, "saba"));
    const otherAirway = airway.filter((med) => !hasClass(med, "saba"));
    const lama = otherAirway.filter((med) => LAMA_IDS.has(med.drugId) || med.drugId === "albuterol-ipratropium");
    const ltra = otherAirway.some((med) => med.drugId === "montelukast" || med.drugId === "zafirlukast");
    if (sabas.length && !otherAirway.length) {
      addFlag(add, {
        ruleId: "gina-saba-only",
        key: "saba",
        category: "Guideline gap",
        gap: true,
        drug: names(sabas),
        title: "Asthma treatment is a short-acting beta agonist only",
        why: `${names(sabas)} is the only airway medicine parsed. GINA prefers an ICS-containing reliever rather than a SABA alone.${unparsedInhaler.length ? ` ${unparsedInhaler.length} inhaler-looking line${unparsedInhaler.length === 1 ? " was" : "s were"} not recognized, so confirm it first.` : ""}`,
        recommendation: unparsedInhaler.length
          ? "CLARIFY the unrecognized inhaler line before calling this SABA-only. Do not invent a dose."
          : "Consider an ICS-containing reliever. Do not invent a dose.",
        basis: GINA,
      });
    } else if (!airway.length && !unparsedInhaler.length) {
      addFlag(add, {
        ruleId: "gina-no-ics",
        key: "no-airway",
        category: "Guideline gap",
        gap: true,
        drug: "ICS-containing inhaler",
        title: "Asthma and no controller or reliever parsed",
        why: "Asthma is checked and no controller or reliever inhaler was parsed. GINA recommends an ICS-containing treatment for every adult with asthma.",
        recommendation: "CLARIFY the asthma inhalers. Do not invent a dose.",
        basis: GINA,
      });
    } else if (lama.length && !ltra) {
      addFlag(add, {
        ruleId: "gina-no-ics",
        key: "lama-no-ics",
        category: "Guideline gap",
        gap: true,
        drug: names(lama),
        title: "Asthma on a LAMA with no inhaled corticosteroid",
        why: `${names(lama)} is listed for asthma and no inhaled corticosteroid was found. In asthma a LAMA is an add-on to an ICS, not a replacement.`,
        recommendation: "CLARIFY adding an ICS-containing regimen. Do not invent a dose.",
        basis: GINA,
      });
    }
  }

  const oud = problemOn(patient, "oud");
  if (oud && !comfort) {
    const moud = list.filter((med) => hasClass(med, "moud"));
    const rescue = list.some((med) => med.drugId === "naloxone" || med.drugId === "nalmefene");
    const moudTyped = /\b(?:methadone|buprenorphine|suboxone|zubsolv|sublocade|brixadi|vivitrol|naltrexone|otp|opioid treatment program|moud|mat)\b/i.test(allText);
    const oudRemission = /\b(?:opioid use disorder|oud)\b[^\n]{0,40}\b(?:in (?:sustained |early |stable )?remission|remission|remitted)\b|\bremission\b[^\n]{0,30}\b(?:opioid use disorder|oud)\b/i.test(allText);
    if (!moud.length && !moudTyped && !oudRemission) {
      addFlag(add, {
        ruleId: "oud-moud",
        key: "moud",
        category: "Guideline gap",
        gap: true,
        drug: "Medication for opioid use disorder",
        title: "Opioid use disorder and no medication for OUD",
        why: "Opioid use disorder is listed and buprenorphine, buprenorphine-naloxone, methadone, or extended-release naltrexone was not parsed. Medication for OUD lowers overdose death.",
        recommendation: "CLARIFY whether medication for OUD was offered or is continuing. Do not invent a dose.",
        basis: "ASAM national practice guideline for opioid use disorder (2020 focused update).",
      });
    }
    const opioidsOn = list.filter((med) => hasClass(med, "opioid"));
    const coprescribeCovers = opioidsOn.length && (list.some((med) => hasClass(med, "benzo")) || highMme(opioidsOn));
    if (!rescue && !coprescribeCovers) {
      addFlag(add, {
        ruleId: "oud-naloxone",
        key: "naloxone-rescue",
        category: "Guideline gap",
        gap: true,
        drug: "Naloxone rescue kit",
        title: "Opioid use disorder and no naloxone rescue kit",
        why: `Opioid use disorder is listed and no naloxone or nalmefene rescue product was parsed.${list.some((med) => med.drugId === "buprenorphine-naloxone") ? " The naloxone inside buprenorphine-naloxone is not a rescue dose." : ""}`,
        recommendation: "Consider a naloxone rescue kit. Do not invent the device or dose.",
        basis: "CDC opioid guidance: offer naloxone to people at risk of overdose. ASAM national practice guideline for opioid use disorder.",
      });
    }
  }

  if (hasT1(patient) && !list.some((med) => hasClass(med, "insulin"))) {
    const pump = /\b(?:insulin pump|pump|csii|omnipod|tandem|t:? ?slim|medtronic|780g|minimed|ilet)\b/i.test(`${allText}\n${(dc || []).concat(pta || []).map((med) => (med && med.raw) || "").join("\n")}`);
    addFlag(add, {
      ruleId: "dm1-insulin-missing",
      key: "dm1-insulin",
      category: "Omission",
      severity: pump ? "moderate" : "high",
      drug: "Insulin",
      title: pump ? "Type 1 diabetes on a pump: insulin plan not on the discharge list" : "Type 1 diabetes and no insulin on the discharge list",
      why: pump
        ? "Type 1 diabetes is listed and an insulin pump is mentioned, but no insulin was parsed on the discharge list."
        : "Type 1 diabetes is listed and no insulin was parsed on the discharge list. People with type 1 diabetes need basal insulin to prevent DKA.",
      recommendation: pump
        ? "CLARIFY the pump plan and backup basal insulin. Do not invent a dose."
        : "CLARIFY the insulin regimen before discharge. Do not invent a dose.",
      basis: "ADA Standards of Care in Diabetes.",
    });
  }

  const cilostazol = list.filter((med) => med.drugId === "cilostazol");
  if (cilostazol.length && hasHf(patient)) {
    addFlag(add, {
      ruleId: "label-cilostazol-hf",
      key: "cilostazol",
      category: "Commission",
      severity: "high",
      drug: names(cilostazol),
      title: "Cilostazol with heart failure",
      why: `${names(cilostazol)} is listed and heart failure is checked. The label has a boxed warning: cilostazol is contraindicated in heart failure of any severity.`,
      recommendation: "CLARIFY stopping cilostazol. Do not invent a replacement.",
      basis: "Per labeling (boxed warning).",
    });
  }

  if (signal && patient.age != null && patient.age >= 65) {
    const scheduledOpioid = list.filter((med) => hasClass(med, "opioid") && !med.prn && med.drugId !== "buprenorphine" && med.drugId !== "buprenorphine-naloxone");
    const laxative = list.some((med) => hasClass(med, "bowel"));
    const held = /\bc\.?\s?diff\w*|\bclostridi\w*|\bdiarrh\w*|\blaxatives?\s+(?:held|on hold|stopped)|\bhold(?:ing)?\s+laxatives?/i.test(allText);
    if (scheduledOpioid.length && !laxative && !held) {
      addFlag(add, {
        ruleId: "start-opioid-laxative",
        key: "laxative",
        category: "Guideline gap",
        gap: true,
        drug: "Laxative",
        title: "Regular opioid and no laxative",
        why: `${names(scheduledOpioid)} is scheduled and no laxative was parsed.`,
        recommendation: "Consider a laxative with a regular opioid. Do not invent a dose.",
        basis: STOPP,
      });
    }
    const thiazide = list.filter((med) => hasClass(med, "thiazide"));
    if (thiazide.length && problemOn(patient, "gout")) {
      addFlag(add, {
        ruleId: "stopp-thiazide-gout",
        key: thiazide.map((med) => med.drugId).join("+"),
        category: "Optimization",
        drug: names(thiazide),
        title: "Thiazide with gout",
        why: `${names(thiazide)} can raise uric acid, and gout is listed.`,
        recommendation: "CLARIFY whether the thiazide should stay. Do not invent a replacement dose.",
        basis: STOPP,
      });
    }
    const theo = list.filter((med) => med.drugId === "theophylline");
    const airwayDx = asthma || problemOn(patient, "copd");
    if (theo.length && airwayDx && !hasIcs(list) && !list.some(bareLaba) && !list.some((med) => LAMA_IDS.has(med.drugId))) {
      addFlag(add, {
        ruleId: "stopp-theophylline",
        key: "theophylline",
        category: "Optimization",
        drug: names(theo),
        title: "Theophylline as the only airway medicine",
        why: `${names(theo)} is the only controller parsed for asthma or COPD.`,
        recommendation: "CLARIFY a preferred inhaled regimen. Do not invent a theophylline dose.",
        basis: STOPP,
      });
    }
  }
}

/**
 * Discrepancy checks from the TCP quick guide, the SNF discharge reference,
 * and usual adult product labeling. Every flag says what was found and why.
 */









const SEV = { high: 0, moderate: 1, info: 2 };
const CAT = {
  Allergy: 0,
  DDI: 1,
  "Dose adjustment": 2,
  Omission: 3,
  "Unclear sig": 4,
  Duplication: 5,
  Duration: 6,
  Commission: 7,
  "SNF requirement": 8,
  Optimization: 9,
  Adherence: 10,
  "Guideline gap": 11,
};

function sortFlags(flags) {
  return flags.slice().sort((a, b) => {
    const ds = (SEV[a.severity] ?? 9) - (SEV[b.severity] ?? 9);
    if (ds) return ds;
    const dc = (CAT[a.category] ?? 9) - (CAT[b.category] ?? 9);
    if (dc) return dc;
    return (a.rank ?? 5) - (b.rank ?? 5) || a.title.localeCompare(b.title);
  });
}

function hfrefFromText(text) {
  if (/hfref|reduced ejection/i.test(text)) return true;
  const m = String(text || "").match(/\b(?:ef|ejection fraction)\s*(?:of|is|:)?\s*(<|≤)?\s*(\d{1,2})/i);
  if (!m) return false;
  const n = Number(m[2]);
  if (m[1]) return n <= 40;
  return n < 40;
}

function isHfref(patient) {
  if (patient.ef != null && patient.ef < 40) return true;
  return hfrefFromText(`${patient.problems || ""} ${patient.monitoringNotes || ""}`);
}

function hfResolvedOnly(patient) {
  if (!patient) return false;
  if ((patient.problemIds || []).includes("hf") || patient.chf) return false;
  const lines = [...new Set(`${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`.split("\n").map((line) => line.trim()).filter(Boolean))];
  const text = lines.join("\n");
  const hfWord = "(?:congestive heart failure|heart failure|chf|hf|hfref|hfpef|hfmref|hfrecef|hfimpef)";
  // HF itself must be the subject of "resolved": "h/o heart failure resolved", "HF resolved", "resolved heart failure".
  // "resolved" next to a symptom (edema, congestion, symptoms...) never turns HF off, before or after the symptom word.
  const symptom = "(?:edema|oedema|congestion|symptoms?|swelling|sob|dyspnea|crackles|fluid|volume|overload|pulmonary|orthopnea|effusions?)";
  const gap = "[ \\t,:\\-\u2013(]*(?:(?:has|is|was|now|fully|completely|been)[ \\t]+)*";
  const subject = new RegExp(`\\b${hfWord}\\b${gap}(?:resolved|resolution)\\b(?![ \\t]+(?:\\w+[ \\t]+){0,2}${symptom}\\b)`, "i");
  const before = new RegExp(`\\b(?:resolved|resolution of)[ \\t]+(?:(?!${symptom}\\b)\\w+[ \\t]+){0,1}${hfWord}\\b`, "i");
  if (!(subject.test(text) || before.test(text))) return false;
  // a documented return of HF overrides the resolved wording
  if (/\b(?:exacerbation|recurren\w*|decompensat\w*|readmi\w*|acute|new|adhf)\b/i.test(text)) return false;
  if (/\bnow[ \t]+(?:admitted|with|in|having|presenting|on)\b/i.test(text)) return false;
  return true;
}

function hasChf(patient) {
  if (hfResolvedOnly(patient)) return false;
  if (patient.chf) return true;
  return problemOn(patient, "hf") || /\b(chf|hf|hfref|hfpef|hfmref|hfrecef|hfimpef|heart failure)\b/i.test(patient.problems || "");
}

function listedAllergyText(patient = {}) {
  const seen = new Set();
  const lines = [];
  for (const part of [patient.allergiesText, patient.allergyOther]) {
    for (const line of String(part || "").split(/\n+/)) {
      const trimmed = line.trim();
      const key = trimmed.toLowerCase();
      if (!trimmed || seen.has(key)) continue;
      seen.add(key);
      lines.push(trimmed);
    }
  }
  return lines.join("\n");
}

function realAllergyListed(p = {}) {
  return [p.allergiesText, p.allergyOther, p.allergyNotes].some((part) => String(part || "").split(/\n+/).some((line) => documentedAllergyLine(line)));
}

const HF_WORD_RE = /\b(?:chf|hf|hfref|hfpef|hfmref|hfrecef|hfimpef|heart failure|congestive heart failure)\b/i;
const HF_STAGE_A_RE = /\b(?:(?:acc\/aha\s+)?stage\s*a\s+(?:congestive\s+)?(?:heart failure|hf|chf)|(?:heart failure|hf|chf)\s*[,:(-]?\s*stage\s*a\b\)?|(?:(?:at|high|increased)[\s-]+)?risk(?:\s+factors?)?\s+(?:for|of)\s+(?:developing\s+)?(?:congestive\s+)?(?:heart failure|hf|chf)(?!\s+(?:readmission|re-?admission|hospitali[sz]ation|admission|exacerbation|decompensation|death|mortality|events?))|(?:congestive\s+)?(?:heart failure|hf|chf)\s+risk\s+factors?\b|pre-?\s?(?:hf|chf)\b)/i;

function stripHfStageA(text) {
  return String(text || "").replace(new RegExp(HF_STAGE_A_RE.source, "gi"), "risk state");
}

const HF_TERM_SRC = "(?:congestive\\s+heart\\s+failure|heart\\s+failure|chf|hfref|hfpef|hfmref|hfrecef|hfimpef|hf)";
const HF_NEG_CUE = "(?:no|not|without|w\\/o|denies|denied|denying|negative\\s+for|neg\\s+for|r\\/o|rule\\s+out|rule-out|absence\\s+of|free\\s+of|never\\s+had|never\\s+diagnosed\\s+with)";
const HF_NEG_FILL = "(?:\\s+(?:known|evidence\\s+of|signs?\\s+of|symptoms?\\s+of|history\\s+of|hx\\s+of|h\\/o|diagnosis\\s+of|dx\\s+of|clinical|clinically|prior|previous|any|current|acute|chronic|findings\\s+of|suspicion\\s+of|concern\\s+for|a|an|the|of|in))*";
const HF_NEG_AFTER_STOP = "(?!\\s*(?:exacerbations?|decompensat\\w*|flares?|admissions?|readmissions?|hospitali[sz]\\w*|symptoms?|signs?|episodes?|events?|worsening|sx|meds?|medications?|therapy|regimen|drugs?|clinic|program|protocol|pathway|order\\s*set|education|follow-?up)\\b)";
const HF_NONPATIENT_RES = [
  new RegExp(`\\b${HF_NEG_CUE}${HF_NEG_FILL}\\s+${HF_TERM_SRC}\\b${HF_NEG_AFTER_STOP}`, "gi"),
  new RegExp(`\\b${HF_TERM_SRC}\\b[ \\t(-]*(?:(?:was|is|has\\s+been|been|being|are)[ \\t]+)?(?:ruled[ \\t]+out|excluded|negative|not[ \\t]+present|absent|not[ \\t]+suspected|not[ \\t]+seen|not[ \\t]+found|not[ \\t]+confirmed|unlikely|r\\/o)\\b`, "gi"),
  new RegExp(`\\b(?:mother|father|mom|dad|sister|brother|sibling|parent|grandmother|grandfather|aunt|uncle|maternal|paternal)\\b[^;.\\n,]{0,30}?\\b(?:with|has|had|died\\s+of|dx\\s+with|diagnosed\\s+with|history\\s+of|hx\\s+of|h\\/o)\\s+(?:a\\s+)?${HF_TERM_SRC}\\b`, "gi"),
];
const HF_FAMILY_RE = new RegExp(`\\b(?:family[ \\t]+(?:history|hx)|fam[ \\t]*hx|fhx|fh)\\b[ \\t:\\-–]*(?:of|is|significant[ \\t]+for|positive[ \\t]+for|notable[ \\t]+for)?[ \\t:\\-–]*((?:[A-Za-z0-9/'’-]+(?:[ \\t]+(?:and|or|&)[ \\t]+|[ \\t]+)){0,6}?)${HF_TERM_SRC}\\b`, "gi");
/* v72: strips HF mentions that are not about this patient: negated ("no CHF", "without heart failure", "no history of heart failure",
   "heart failure ruled out"), family history, and risk-factor wording. "no CHF exacerbation" and "family history of CAD; HFrEF" are not stripped. */
function stripHfNonPatient(text) {
  let out = String(text || "");
  for (const re of HF_NONPATIENT_RES) out = out.replace(re, " ");
  out = out.replace(HF_FAMILY_RE, (m, gap) => (/\b(?:patient|pt|he|she|currently|now|has|have|had|present|ef|admitted|on|his|her)\b/i.test(gap || "") ? m : " "));
  return out;
}

/* v71: EF typed in free text. Reads "EF approximately 35%", "EF 35→55%", "EF improved from 25% to 55%",
   "prior EF 25%, now 55%", and a dated series ("EF 25% on 3/2026, 40% on 11/2026": the latest date wins).
   A range uses the LOWER number and records whether it crosses 40 (confirm the EF). */
function efDateKey(text) {
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const str = String(text || "").trim();
  if (/^(?:19|20)\d{2}$/.test(str)) return Number(str) * 12;
  let m = str.match(/^([A-Za-z]{3})[A-Za-z]*\.?\s+(\d{4})$/);
  if (m) {
    const mi = months.indexOf(m[1].toLowerCase());
    return mi < 0 ? null : Number(m[2]) * 12 + mi;
  }
  m = str.match(/^(?:[A-Za-z]{3,9}\.?\s+)?(\d{1,2})[\/.-](?:(\d{1,2})[\/.-])?(\d{2,4})$/);
  if (m) {
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    const mo = Number(m[1]);
    if (mo < 1 || mo > 12) return null;
    return y * 12 + mo - 1;
  }
  return null;
}

const EF_DATE_SRC = "(?:(?:[A-Za-z]{3,9}\\.?\\s+)?\\d{1,2}[\\/.-](?:\\d{1,2}[\\/.-])?\\d{2,4}|[A-Za-z]{3,9}\\.?\\s+\\d{4}|(?:19|20)\\d{2})";
const EF_ARROW_RE = /^\s*%?\s*(?:→|->|=>|➔|>>)\s*(?:ef\s*)?(\d{1,2})(?!\d)\s*%?/i;
const EF_WORD_RE = /^\s*%?\s*[,;(]?\s*(?:(?:has\s+)?(?:improved|increased|recovered|normali[sz]ed|rose|decreased|dropped|fell|declined)\s+(?:up\s+|down\s+)?to|(?:now|currently|today|latest|most recently)(?:\s+(?:is|at))?\s*[=:]?|to)\s*(?:ef\s*)?(\d{1,2})\s*%/i;
const EF_DATED_RE = new RegExp(`^\\s*%?\\s*(?:(?:on|in|at|as of|from)\\s+(${EF_DATE_SRC})|\\((${EF_DATE_SRC})\\))?\\s*[,;]\\s*(?:then\\s+|and\\s+|later\\s+)?(\\d{1,2})\\s*%\\s*(?:(?:on|in|at|as of)\\s+(${EF_DATE_SRC})|\\((${EF_DATE_SRC})\\))`, "i");

function efParse(text) {
  const s = String(text || "");
  const re = /\b(?:lv\s*ef|lvef|ef|ejection fraction)\b\s*(?:(?:of|is|was|now|=|:|~|at|approximately|approx\.?|about|around|roughly|\(?estimated\)?|(?:has\s+)?(?:improved|recovered|increased|normali[sz]ed|rose|decreased|dropped|fell|declined)(?:\s+(?:up\s+|down\s+)?(?:to|from))?)\s*)*(<|>|≤|≥|less than|greater than)?\s*(\d{1,2})(?:\s*(?:-|–|to)\s*(\d{1,2}))?\s*%?/gi;
  let match;
  let value = null;
  let chainLow = false;
  let sawPriorLow = false;
  let range = null;
  while ((match = re.exec(s))) {
    let tail = s.slice(match.index + match[0].length);
    const before = s.slice(Math.max(0, match.index - 24), match.index);
    if (/\b(?:not|no|unknown|pending)\s*$/i.test(before)) continue;
    let n = Number(match[2]);
    let thisRange = null;
    if (match[3]) {
      const hi = Number(match[3]);
      const lo = Math.min(n, hi);
      const top = Math.max(n, hi);
      n = lo;
      thisRange = { lo, hi: top, crosses: lo <= 40 && top > 40 };
    }
    const prior = /\b(?:prior|previous|previously|former|formerly|nadir|baseline|peak|admission|initial)\s+(?:lv\s*)?$/i.test(before) || /\bwas\b/i.test(match[0]);
    const chain = [{ n, key: null }];
    let guard = 0;
    while (guard++ < 6) {
      let m = EF_ARROW_RE.exec(tail) || EF_WORD_RE.exec(tail);
      if (m) {
        chain.push({ n: Number(m[1]), key: null });
        tail = tail.slice(m[0].length);
        thisRange = null;
        continue;
      }
      m = EF_DATED_RE.exec(tail);
      if (m) {
        if (chain.length === 1 && chain[0].key == null) chain[0].key = efDateKey(m[1] || m[2]);
        chain.push({ n: Number(m[3]), key: efDateKey(m[4] || m[5]) });
        tail = tail.slice(m[0].length);
        thisRange = null;
        continue;
      }
      break;
    }
    let pick = chain[chain.length - 1];
    if (chain.length > 1 && chain.every((c) => c.key != null)) pick = chain.reduce((best, c) => (c.key >= best.key ? c : best), chain[0]);
    if (pick.n >= 5 && pick.n <= 85) {
      value = pick.n;
      range = thisRange;
      chainLow = pick.n > 40 && chain.some((c) => c !== pick && c.n <= 40 && c.n >= 5);
    }
    if (prior && n <= 40) sawPriorLow = true;
  }
  return { value, priorLow: chainLow || (sawPriorLow && value != null && value > 40), range: value != null ? range : null };
}

function normPatient(p = {}) {
  const allergyClasses = Array.isArray(p.allergyClasses) ? p.allergyClasses.slice() : [];
  const patient = {
    age: num(p.age),
    sex: p.sex === "m" || p.sex === "f" ? p.sex : "",
    weightKg: num(p.weightKg),
    scr: num(p.scr),
    crclOverride: num(p.crclOverride),
    k: num(p.k),
    mg: num(p.mg),
    egfr: num(p.egfr),
    inr: num(p.inr),
    a1c: num(p.a1c),
    alt: num(p.alt),
    ast: num(p.ast),
    ef: num(p.ef),
    sbp: num(p.sbp),
    dbp: num(p.dbp),
    childPugh: ["A", "B", "C"].includes(p.childPugh) ? p.childPugh : "",
    lfts: p.lfts === "elevated" || p.lfts === "ok" ? p.lfts : "",
    allergiesText: listedAllergyText(p),
    allergyOther: String(p.allergyOther || ""),
    allergyClasses,
    problems: neutralizeNegations(String(p.problems || "")),
    problemDisplay: presentProblems(String(p.problems || "")),
    problemIds: Array.isArray(p.problemIds) ? p.problemIds.map(String) : [],
    problemOther: String(p.problemOther || ""),
    disposition: p.disposition === "snf" ? "snf" : "home",
    chf: !!p.chf,
    hfGapReview: p.hfGapReview === false ? false : undefined,
    dischargeDate: String(p.dischargeDate || ""),
    monitoringNotes: String(p.monitoringNotes || ""),
    cd4: num(p.cd4),
    intentionalStops: Array.isArray(p.intentionalStops) ? p.intentionalStops.map(String) : [],
    workflow: normWorkflow(p.workflow),
    na: num(p.na),
    glucoseLow: num(p.glucoseLow),
    abxStart: String(p.abxStart || ""),
    nkda: realAllergyListed(p) ? false : !!p.nkda,
  };
  if (p.allergyNotes != null) patient.allergyNotes = String(p.allergyNotes);
  // v69: "Stage A heart failure" / "at risk for HF" is a risk state, not heart failure.
  if (HF_STAGE_A_RE.test(`${patient.problems}\n${patient.problemOther}`)) {
    patient.problems = stripHfStageA(patient.problems);
    const rest = `${patient.problems}\n${stripHfStageA(patient.problemOther)}`;
    const efField = patient.ef;
    if (!patient.problemIds.includes("hf") && !HF_WORD_RE.test(rest) && !(efField != null && efField <= 40)) patient.chf = false;
    patient.hfStageA = true;
  }
  // v72: negated / family-history HF ("no CHF", "heart failure ruled out", "family history of heart failure") is not HF.
  {
    const rawHf = `${patient.problems}\n${patient.problemOther}\n${patient.monitoringNotes}`;
    if (HF_WORD_RE.test(rawHf)) {
      patient.problems = stripHfNonPatient(patient.problems);
      const rest = `${patient.problems}\n${stripHfNonPatient(patient.problemOther)}\n${stripHfNonPatient(patient.monitoringNotes)}`;
      if (!HF_WORD_RE.test(stripHfStageA(rest)) && !patient.problemIds.includes("hf") && !(patient.ef != null && patient.ef <= 40)) {
        patient.chf = false;
        patient.hfNotPatient = true;
      }
    }
  }
  // v69: EF typed in free text ("EF 30%", "LVEF 35", "ejection fraction of 25%") when the EF field is blank.
  if (patient.ef == null) {
    const typedParse = efParse(`${patient.problemOther}\n${patient.problems}\n${patient.monitoringNotes}`);
    const typed = typedParse.value;
    if (typed != null) {
      patient.ef = typed;
      patient.efFromText = true;
      if (typedParse.range && typedParse.range.crosses) patient.efRange = typedParse.range;
      if (typed <= 40 && patient.hfGapReview !== false) patient.chf = true;
    }
  }
  return patient;
}

function blob(patient, med) {
  return `${med ? med.raw : ""}\n${patient.monitoringNotes || ""}`;
}

function dailyAmount(med) {
  return totalDailyAmount(med);
}

function isScheduledDaily(med) {
  return med.frequencyCode === "daily" || med.frequencyCode === "qam" || med.frequencyCode === "qpm" || med.frequencyCode === "nightly";
}

function enoxKind(med, weight) {
  const dose = med.strengthValue;
  if (dose == null) return "unknown";
  if (weight && med.frequencyCode === "bid" && dose >= weight * 0.75 && dose <= weight * 1.25) return "treatment";
  if (weight && isScheduledDaily(med) && dose >= weight * 1.3 && dose <= weight * 1.7) return "treatment";
  if (dose >= 60) return "treatment";
  if (dose === 40 || dose === 30) return "prophylaxis";
  return "unknown";
}

function gabapentinLimit(crcl) {
  if (crcl >= 60) return null;
  if (crcl >= 30) return { max: 1400, perDay: 2, regimen: "200–700 mg twice daily (CrCl 30–59 mL/min)" };
  if (crcl >= 15) return { max: 700, perDay: 1, regimen: "200–700 mg once daily (CrCl 15–29 mL/min)" };
  return { max: 300, perDay: 1, regimen: "100–300 mg once daily at CrCl 15 mL/min, then lower if CrCl is under 15" };
}

function apixabanCriteria(patient) {
  const reasons = [];
  if (patient.age != null && patient.age >= 80) reasons.push("age ≥ 80");
  if (patient.weightKg != null && patient.weightKg <= 60) reasons.push("weight ≤ 60 kg");
  if (patient.scr != null && patient.scr >= 1.5) reasons.push("SCr ≥ 1.5 mg/dL");
  return reasons;
}

function physiologicHydrocortisone(med) {
  if (!med || med.drugId !== "hydrocortisone") return false;
  const raw = med.raw || "";
  const split = raw.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if (split) return Number(split[1]) + Number(split[2]) <= 30;
  const listed = [...raw.matchAll(/(\d+(?:\.\d+)?)\s*mg/gi)].map((hit) => Number(hit[1]));
  if (listed.length >= 2) return listed.reduce((sum, value) => sum + value, 0) <= 30;
  if (med.strengthValue == null) return false;
  const per = med.dosesPerDay > 0 ? med.dosesPerDay : 1;
  return med.strengthValue * per <= 30;
}

function hasExplicitTaper(med) {
  const raw = med.raw || "";
  const steps = raw.match(/\d+(?:\.\d+)?\s*mg\s*x\s*\d+\s*d\b/gi) || [];
  if (steps.length >= 2) return true;
  const doses = raw.match(/\d+(?:\.\d+)?\s*mg/gi) || [];
  return doses.length >= 2 && /\bthen\b|day\s*\d/i.test(raw);
}

function infectionWords(text) {
  return /uti|pneumonia|\bcap\b|cellulitis|skin|wound|abscess|copd|bronchitis|sinus|prophylax|sepsis|bacteremia|pyelo|cystitis|osteomyelitis|c\.?\s*diff|intra-abdominal|diverticul|otitis|pharyngitis|\bstrep\b|mrsa|pseudomonas|endocarditis|meningitis|h\.?\s*pylori|dental/i.test(text || "");
}

function weekendWords(text) {
  return /\b(saturday|sunday|weekend)\b/i.test(text || "");
}

function specificOmissionCovers(patient, med) {
  const id = med && med.drugId;
  if (!id) return false;
  if (problemOn(patient, "seizure") && /^(?:levetiracetam|lamotrigine|carbamazepine|phenytoin|valproate|topiramate|phenobarbital|lacosamide|oxcarbazepine|clobazam|gabapentin)$/.test(id)) return true;
  if (problemOn(patient, "parkinson") && (id === "carbidopa-levodopa" || /^(?:pramipexole|ropinirole|rasagiline|selegiline|entacapone|amantadine|benztropine)$/.test(id))) return true;
  if (problemOn(patient, "transplant") && /^(?:tacrolimus|cyclosporine|mycophenolate|azathioprine|sirolimus|everolimus|prednisone)$/.test(id)) return true;
  return false;
}

function fallContext(patient) {
  return /delirium|fall|dementia|cognitive impairment/i.test(patient.problems || "");
}

/* v69: medicines to avoid in heart failure. Each reuses its existing harm card; the Signal row tag reads result.hfAvoid. */
const HF_AVOID_RULES = new Set(["problem-hf-nondhp", "problem-hf-tzd", "problem-hf-dronedarone", "label-cilostazol-hf", "ddi-nsaid-chf", "problem-hf-class1", "problem-hf-dpp4", "problem-hf-itraconazole"]);

/* v81: a specific deprescribing plan for each Beers drug, not only "deprescribe".
   Returns { plan, taper } where plan is the alternative and taper says how to come off. */
const BEERS_SLEEP_ALT = "For sleep, offer CBT-I and sleep hygiene first; if a drug is still needed, melatonin, ramelteon, or low-dose doxepin 3–6 mg are the Beers-acceptable options.";
const BEERS_ANXIETY_ALT = "For anxiety, an SSRI (sertraline, or escitalopram up to 10 mg/day after age 60) or buspirone.";

function beersPlan(med, patient = {}) {
  const sleep = isSleepUse(med) || /\b(sleep|insomnia|hs|qhs|bedtime)\b/i.test(`${med.indication || ""} ${med.raw || ""}`);
  const scheduled = !med.prn;
  const id = med.drugId || "";
  const delirium = /delirium|agitation|confus/i.test(`${med.indication || ""} ${med.raw || ""} ${patient.problems || ""}`);

  if (hasClass(med, "benzo")) {
    return {
      plan: sleep ? BEERS_SLEEP_ALT : BEERS_ANXIETY_ALT,
      taper: scheduled
        ? "If taken daily for more than 2–4 weeks, taper instead of stopping: reduce the total daily dose by about 25% every 2 weeks, slower (10–12.5%) near the end. Abrupt stops risk withdrawal and seizures. If it was started in the hospital and used only a few days, stop it at discharge."
        : "As a PRN that was started in the hospital, stop it at discharge. If the patient took it most nights at home for months, taper rather than stop.",
    };
  }
  if (hasClass(med, "zdrug")) {
    return {
      plan: BEERS_SLEEP_ALT,
      taper: scheduled
        ? "If used nightly for more than 4 weeks, taper by about 25% every 2 weeks, or step down to every other night before stopping, to limit rebound insomnia."
        : "Stop at discharge if it was a hospital PRN.",
    };
  }
  if (hasClass(med, "antihistamine") && hasClass(med, "beers")) {
    const alt = id === "meclizine" || id === "dimenhydrinate"
      ? "For dizziness or vertigo, limit to a few days and refer for vestibular therapy; for nausea, ondansetron (check QTc) is less anticholinergic."
      : id === "promethazine"
        ? "For nausea, ondansetron (check QTc) is less anticholinergic and less sedating."
        : id === "hydroxyzine" && !sleep
          ? `For itch, emollients, a topical steroid, or cetirizine/loratadine. ${BEERS_ANXIETY_ALT}`
          : sleep
            ? BEERS_SLEEP_ALT
            : "For allergy symptoms, loratadine or cetirizine, or an intranasal steroid.";
    return {
      plan: alt,
      taper: "No taper is needed for PRN or short use. After nightly use for months, step down over 1–2 weeks to limit rebound insomnia.",
    };
  }
  if (hasClass(med, "muscle_relaxant")) {
    return {
      plan: "For musculoskeletal pain, scheduled acetaminophen (up to 3 g/day in older adults), topical diclofenac or lidocaine, heat, and physical therapy.",
      taper: id === "carisoprodol"
        ? "Carisoprodol after regular use needs a taper over 1–2 weeks (meprobamate withdrawal)."
        : "Stop it; if it truly must stay, give a stop date of 7 days or less.",
    };
  }
  if (hasClass(med, "antipsychotic")) {
    return {
      plan: delirium
        ? "Delirium or agitation in the hospital: use non-drug measures (sleep, glasses and hearing aids, mobility, family, treat pain and constipation). An antipsychotic started for delirium should not continue after discharge."
        : sleep || /quetiapine/.test(id) && /\b(sleep|hs|qhs|bedtime|nightly)\b/i.test(med.raw || "")
          ? `Quetiapine is not a sleep medicine. ${BEERS_SLEEP_ALT}`
          : "Keep only for schizophrenia, bipolar disorder, or dangerous behavior in dementia after non-drug measures failed, with the diagnosis and behavior written on the order.",
      taper: delirium
        ? "If it was started this admission, stop at discharge, or write a stop date within a few days."
        : "If used long term, reduce gradually (about 25–50% every 1–2 weeks) while watching for return of the target behavior. SNF: gradual dose reduction is a federal expectation.",
    };
  }
  if (hasClass(med, "tca") || id === "paroxetine") {
    return {
      plan: /neuropath|neuralg|pain/i.test(`${med.indication || ""} ${patient.problems || ""}`)
        ? "For neuropathic pain, duloxetine, renally dosed gabapentin, or topical lidocaine."
        : sleep
          ? BEERS_SLEEP_ALT
          : "For depression or anxiety, sertraline or escitalopram (up to 10 mg/day after age 60).",
      taper: "Taper over 2–4 weeks (or cross-taper to the new agent). Abrupt stops cause cholinergic rebound or discontinuation symptoms.",
    };
  }
  if (id === "glyburide" || id === "glyburide-metformin") {
    return {
      plan: "Switch to a shorter-acting option such as glipizide or a DPP-4 inhibitor, and check that the A1c goal fits the patient (often 7.0–8.0% in older adults).",
      taper: "No taper; stop glyburide the day the replacement starts and have glucose checked in the first week.",
    };
  }
  if (id === "ketorolac" || id === "indomethacin" || (hasClass(med, "nsaid") && hasClass(med, "beers"))) {
    return {
      plan: /gout/i.test(`${med.indication || ""} ${patient.problems || ""}`)
        ? "For gout flares, renally dosed colchicine or a short prednisone course."
        : "Scheduled acetaminophen and topical diclofenac. Ketorolac is limited to 5 days total including inpatient doses.",
      taper: "No taper; stop.",
    };
  }
  if (id === "meperidine") {
    return {
      plan: "Switch to another opioid at an equianalgesic dose (for example oxycodone or hydromorphone); avoid morphine if CrCl is low.",
      taper: "No taper needed to switch; write the new opioid with a pain scale and a stop date.",
    };
  }
  if (id === "megestrol") {
    return {
      plan: "Appetite: address the cause (mouth pain, depression, medicines), offer supplements and dietitian review. Megestrol adds clot risk with little weight benefit.",
      taper: "After more than a few weeks, taper over 1–2 weeks; megestrol has glucocorticoid activity and can cause adrenal insufficiency if stopped abruptly.",
    };
  }
  if (id === "oxybutynin" || id === "tolterodine") {
    return {
      plan: "For overactive bladder, bladder training and timed voiding, or mirabegron or vibegron (check blood pressure with mirabegron).",
      taper: "No taper; stop when the replacement starts.",
    };
  }
  if (id === "metoclopramide") {
    return {
      plan: "Stop unless gastroparesis is documented. If it must stay, 5 mg before meals (about 15 mg/day) for no more than 12 weeks.",
      taper: "No taper; stop.",
    };
  }
  if (id === "terazosin" || id === "doxazosin" || id === "prazosin") {
    return {
      plan: "For blood pressure, use a first-line agent (thiazide, ACE inhibitor or ARB, amlodipine). For BPH, tamsulosin or silodosin cause less orthostasis; check orthostatic vitals either way.",
      taper: "Stop or switch directly; recheck blood pressure within 1–2 weeks.",
    };
  }
  if (["dicyclomine", "hyoscyamine", "scopolamine", "trihexyphenidyl", "benztropine"].includes(id)) {
    return {
      plan: id === "trihexyphenidyl" || id === "benztropine"
        ? "For drug-induced EPS, lower or change the antipsychotic first. For Parkinson disease, use carbidopa-levodopa rather than an anticholinergic."
        : id === "scopolamine"
          ? "For nausea, ondansetron (check QTc). For secretions at end of life, scopolamine remains reasonable."
          : "For IBS cramping, peppermint oil, fiber, or a low-FODMAP diet; for bladder spasm, mirabegron.",
      taper: "No taper for PRN or short use; after months of daily use, step down over 1–2 weeks.",
    };
  }
  if (id === "nifedipine") {
    return {
      plan: "Use nifedipine ER (XL) or amlodipine instead of immediate-release nifedipine.",
      taper: "Switch directly; no taper.",
    };
  }
  return {
    plan: "Ask whether the original reason still applies and whether a safer drug in the same class exists.",
    taper: scheduled ? "If it has been taken daily for weeks, ask whether it needs a taper before stopping." : "PRN: stop if it has not been needed.",
  };
}

function analyze(input = {}) {
  const patient = normPatient(input.patient || {});
  const pta = parseMedList(input.ptaText || "");
  const hosp = parseMedList(input.hospText || "");
  const dc = parseMedList(input.dcText || "");
  const crclCalc = cockcroftGault(patient);
  let crcl = patient.crclOverride != null ? patient.crclOverride : (crclCalc ? crclCalc.rounded : null);
  // v114: an SCr over 20 is a µmol/L value or a typo, so it is not used for kidney checks (the page already says so).
  if (patient.scr != null && patient.scr > 20 && patient.crclOverride == null) crcl = null;
  const threeWay = hosp.some((m) => !m.unparsed);
  const splitRows = compareLists(pta, dc, threeWay ? hosp : []);
  const rows = legacyRows(splitRows, pta, threeWay ? hosp : [], dc);
  const chf = hasChf(patient);
  const hfref = isHfref(patient);
  const snf = patient.disposition === "snf";
  const flags = [];
  const seen = new Set();
  let stageNote = "";
  for (const id of contradictionIds(patient.problemIds, patient.problemOther)) {
    const name = problemPhrase(id) || id;
    add({
      ruleId: "problem-contradiction",
      key: id,
      category: "Reconciliation",
      severity: "moderate",
      drug: name,
      title: `Checklist and typed text disagree about ${name}`,
      why: `The ${name} box is checked, and the other-problems text says it is absent or resolved.`,
      recommendation: "Uncheck the box or edit the typed line so they agree.",
      basis: "The checklist and the typed problem list have to describe the same patient.",
    });
  }

  function add(flag) {
    const key = flag.key || "general";
    let id = `${flag.ruleId}|${key}`;
    let n = 2;
    while (seen.has(id)) id = `${flag.ruleId}|${key}|${n++}`;
    seen.add(id);
    const why = stageNote && /^renal-/.test(flag.ruleId) ? `${flag.why} ${stageNote}` : flag.why;
    flags.push({
      id,
      ruleId: flag.ruleId,
      key,
      category: flag.category,
      categories: flag.categories || [flag.category],
      severity: flag.severity,
      drug: flag.drug || "",
      title: flag.title,
      why,
      recommendation: flag.recommendation,
      basis: flag.basis || "",
      calc: flag.calc || null,
      suggestedSig: flag.suggestedSig || "",
      brief: flag.brief || "",
      hideMd: !!flag.hideMd,
      forceMd: !!flag.forceMd,
      stopKey: flag.stopKey || "",
      actionType: flag.actionType || "",
      rank: flag.rank ?? 5,
    });
  }

  const stage = ckdStage(patient);
  if (stage && patient.egfr == null && crcl == null) {
    patient.egfr = stage.egfr;
    patient.egfrEstimated = true;
    patient.egfrStageLabel = stage.label;
    patient.crclEstimated = true;
    crcl = stage.egfr;
    stageNote = `Stage-based estimate only: eGFR ~${stage.egfr} (estimated from ${stage.label}), range ${stage.range} mL/min/1.73 m², because no measured eGFR or CrCl was entered.`;
    add({
      ruleId: "ckd-stage-estimate",
      key: stage.id,
      category: "Dose adjustment",
      severity: "moderate",
      drug: stage.label,
      title: `${stage.label} is standing in for a missing eGFR`,
      why: stageNote,
      recommendation: "Enter a measured eGFR or CrCl before you rely on a renal dose. Do not treat this range as a lab result.",
      basis: "KDIGO CKD staging. The midpoint of the stage range is used so existing CrCl checks can run. It is not a measured eGFR.",
    });
  } else if (stage && stage.max != null && ((patient.egfr != null && patient.egfr > stage.max) || (crcl != null && crcl > stage.max))) {
    const egfrWorse = patient.egfr != null && patient.egfr > stage.max;
    const crclWorse = crcl != null && crcl > stage.max;
    const compared = [
      egfrWorse ? `measured eGFR is ${patient.egfr}` : "",
      crclWorse ? `calculated CrCl is ${crcl} mL/min` : "",
    ].filter(Boolean).join(", and ");
    add({
      ruleId: "ckd-stage-discrepancy",
      key: stage.id,
      category: "Dose adjustment",
      severity: "moderate",
      drug: stage.label,
      title: egfrWorse && !crclWorse ? `${stage.label} is worse than the measured eGFR` : `${stage.label} is worse than the calculated CrCl`,
      why: `${stage.label} implies eGFR ${stage.range}, about ~${stage.egfr} (estimated from ${stage.label}). ${compared}. Renal checks used the measured value, not the stage. Confirm which number is right before a renal dose is changed.`,
      recommendation: "Enter or confirm a measured eGFR. Do not replace it with the stage, and do not invent a dose from the worse number.",
      basis: "KDIGO CKD staging. A stage that is worse than a measured eGFR or Cockcroft-Gault needs that disagreement written down before the dose changes.",
    });
  }

  function egfrPhrase() {
    if (patient.egfr == null) return "";
    if (patient.egfrEstimated) return `~${patient.egfr} (estimated from ${patient.egfrStageLabel})`;
    return String(patient.egfr);
  }

  const dcMeds = dc.filter((m) => !m.unparsed);
  const notes = patient.monitoringNotes || "";
  const allergyIds = new Set(patient.allergyClasses);
  for (const id of allergyIdsFromText(patient.allergiesText)) allergyIds.add(id);
  if (allergyIds.has("morphine") || allergyIds.has("codeine")) allergyIds.add("opioid");
  const severeReaction = reactionIsSevere(patient.allergiesText);
  const rangeHandled = new Set();

  // ----- Allergy -----
  const sulfaNoted = [];
  for (const med of dcMeds) {
    const name = med.label;
    if (allergyIds.has("sulfonamide_abx") && hasClass(med, "sulfonamide_abx")) {
      add({
        ruleId: "allergy-sulfa-abx",
        key: med.drugId,
        category: "Allergy",
        severity: "high",
        drug: name,
        title: "Sulfonamide antibiotic ordered against a listed allergy",
        why: `${name} is a sulfonamide antibiotic. The allergy list says sulfonamide antibiotics (${patient.allergiesText || "class selected"}).`,
        recommendation: "Do not rely on a class label alone. Confirm the reaction and whether a dose was tolerated in the hospital. If it is a true allergy, pick another drug and write the reaction on the discharge instructions.",
        basis: "SNF reference and TCP checklist: a drug or class allergy needs the reaction, severity, and any prior tolerance — or an alternative.",
        rank: 0,
      });
    } else if (allergyIds.has("sulfa_vague") && hasClass(med, "sulfonamide_abx")) {
      add({
        ruleId: "allergy-sulfa-vague",
        key: med.drugId,
        category: "Allergy",
        severity: "high",
        drug: name,
        title: "Sulfonamide antibiotic ordered and the sulfa allergy is not specific",
        why: `${name} is a sulfonamide antibiotic. The allergy is recorded only as sulfa (${patient.allergiesText || "unspecified"}).`,
        recommendation: "Confirm whether this is a sulfonamide antibiotic allergy, the reaction, and any inpatient tolerance. If it is real, change the drug and document that for the next team.",
        basis: "TCP checklist: drug or class allergy with no tolerance documented.",
        rank: 0,
      });
    }
    if ((allergyIds.has("sulfa_vague") || allergyIds.has("sulfonamide_abx")) && (hasClass(med, "loop") || hasClass(med, "thiazide") || hasClass(med, "sulfonamide_nonabx") || hasClass(med, "sulfonylurea"))) {
      sulfaNoted.push(name);
    }
    if (allergyIds.has("penicillin") && hasClass(med, "penicillin")) {
      add({
        ruleId: "allergy-penicillin",
        key: med.drugId,
        category: "Allergy",
        severity: "high",
        drug: name,
        title: "Penicillin ordered against a penicillin allergy",
        why: `${name} is a penicillin. Allergy text: ${patient.allergiesText || "penicillin class selected"}.`,
        recommendation: "Stop this order unless the chart documents that the reaction was not a true allergy or that this exact drug was tolerated. Write that on the discharge instructions.",
        basis: "TCP checklist and med-rec step 1: check the reaction, severity, and prior tolerance before a penicillin is continued.",
        rank: 0,
      });
    }
    if (allergyIds.has("penicillin") && hasClass(med, "cephalosporin")) {
      add({
        ruleId: "allergy-pcn-ceph",
        key: med.drugId,
        category: "Allergy",
        severity: severeReaction ? "high" : "moderate",
        drug: name,
        title: severeReaction
          ? "Cephalosporin ordered after a severe penicillin reaction"
          : "Cephalosporin ordered and a penicillin allergy is on the list",
        why: `${name} is a cephalosporin. Penicillin allergy is documented${severeReaction ? " with a severe-type reaction (hives, swelling, breathing, or anaphylaxis)" : ""}. Cross-reactivity is uncommon but it is not zero, and a severe reaction needs a deliberate decision.`,
        recommendation: severeReaction
          ? "Do not send a cephalosporin on a severe penicillin reaction without an explicit prescriber decision and the tolerance (or the alternative) written on the discharge instructions."
          : "Confirm the penicillin reaction. A non-severe, remote reaction is often not a reason to avoid every cephalosporin — document tolerance or choose another drug.",
        basis: "Med-rec training: if the patient is allergic to penicillin, review penicillin derivatives and cephalosporins before treatment continues.",
        rank: 1,
      });
    }
    if (allergyIds.has("cephalosporin") && hasClass(med, "cephalosporin")) {
      add({
        ruleId: "allergy-ceph",
        key: med.drugId,
        category: "Allergy",
        severity: "high",
        drug: name,
        title: "Cephalosporin ordered against a cephalosporin allergy",
        why: `${name} is a cephalosporin and that class is on the allergy list.`,
        recommendation: "Confirm the reaction and any inpatient tolerance. If it is a true allergy, change the drug and document it.",
        basis: "TCP checklist: class allergy with no tolerance documented.",
      });
    }
    if (allergyIds.has("nsaid") && hasClass(med, "nsaid")) {
      add({
        ruleId: "allergy-nsaid",
        key: med.drugId,
        category: "Allergy",
        severity: "high",
        drug: name,
        title: "NSAID ordered against an NSAID allergy",
        why: `${name} is an NSAID and an NSAID allergy is listed (${patient.allergiesText || "class selected"}).`,
        recommendation: "Stop the NSAID unless tolerance of this exact drug is documented. Offer a non-NSAID pain plan.",
        basis: "TCP checklist: drug or class allergy.",
      });
    }
    if (allergyIds.has("aspirin") && med.drugId === "aspirin") {
      add({
        ruleId: "allergy-asa",
        key: med.drugId,
        category: "Allergy",
        severity: "high",
        drug: name,
        title: "Aspirin ordered against an aspirin allergy",
        why: `Aspirin is on the discharge list and an aspirin allergy is documented (${patient.allergiesText || "class selected"}).`,
        recommendation: "Confirm the reaction (rash versus bronchospasm versus GI upset). Do not continue aspirin if the reaction was respiratory or anaphylactoid.",
        basis: "TCP checklist: drug allergy with no tolerance documented.",
      });
    }
    if (allergyIds.has("quinolone") && hasClass(med, "quinolone")) {
      add({
        ruleId: "allergy-quinolone",
        key: med.drugId,
        category: "Allergy",
        severity: "high",
        drug: name,
        title: "Quinolone ordered against a quinolone allergy",
        why: `${name} is a fluoroquinolone and that allergy is listed.`,
        recommendation: "Change the antibiotic unless this drug was tolerated, and document the reaction.",
        basis: "TCP checklist: class allergy.",
      });
    }
    if (allergyIds.has("steroid") && hasClass(med, "steroid")) {
      add({
        ruleId: "allergy-steroid",
        key: med.drugId,
        category: "Allergy",
        severity: "high",
        drug: name,
        title: `${name} matches a corticosteroid allergy`,
        why: `${name} is a corticosteroid. A corticosteroid allergy is listed (${patient.allergiesText || "selected"}).`,
        recommendation: "Confirm the reaction and any inpatient tolerance before this steroid goes home. Document the decision.",
        basis: "TCP checklist: a drug or class allergy needs the reaction and any prior tolerance, or a different drug.",
      });
    }
    if (allergyIds.has("acei") && (hasClass(med, "acei") || hasClass(med, "arni"))) {
      add({
        ruleId: "allergy-acei",
        key: med.drugId,
        category: "Allergy",
        severity: "high",
        drug: name,
        title: hasClass(med, "arni")
          ? "ARNI ordered after an ACE inhibitor allergy"
          : "ACE inhibitor ordered against an ACE inhibitor allergy",
        why: `${name} is ${hasClass(med, "arni") ? "an ARNI (sacubitril/valsartan)" : "an ACE inhibitor"}. An ACE inhibitor allergy is listed. Sacubitril/valsartan labeling contraindicates use after ACE-inhibitor angioedema.`,
        recommendation: "If the reaction was angioedema, do not give an ACE inhibitor or sacubitril/valsartan. Document the reaction. An ARB is a separate decision for the prescriber.",
        basis: "Per labeling — Entresto is contraindicated with a history of ACE-inhibitor angioedema. TCP checklist: document the reaction.",
      });
    }
    if ((allergyIds.has("opioid") || /opioid|codeine|morphine|hydrocodone|oxycodone|tramadol|fentanyl|hydromorphone/i.test(patient.allergiesText)) && hasClass(med, "opioid")) {
      const named = ["codeine", "morphine", "hydrocodone", "oxycodone", "tramadol", "fentanyl", "hydromorphone"].filter((id) => new RegExp(id, "i").test(patient.allergiesText));
      const hit = named.some((id) => (med.drugId || "").includes(id) || med.label.toLowerCase().includes(id));
      if (hit || !named.length) {
        add({
          ruleId: "allergy-opioid",
          key: med.drugId,
          category: "Allergy",
          severity: hit ? "high" : "moderate",
          drug: name,
          title: hit ? "This opioid matches a named opioid allergy" : "Opioid ordered and an opioid allergy is on the list",
          why: hit
            ? `${name} matches an opioid named in the allergy text (${patient.allergiesText}).`
            : `${name} is an opioid. The allergy list does not name the exact agent (${patient.allergiesText || "opioid class selected"}). Opioid allergy is not automatically every opioid.`,
          recommendation: hit
            ? "Do not discharge this opioid. Confirm the reaction and choose a different analgesic."
            : "Confirm which opioid caused the reaction and whether this one is actually contraindicated. Document it so the facility does not withhold every pain medicine.",
          basis: "TCP checklist: confirm the details of a drug allergy rather than assuming a whole-class ban when the agent is not named.",
        });
      }
    }
    const extraAllergy = [
      ["macrolide", /macrolide|azithromycin|clarithromycin|erythromycin/],
      ["tetracycline", /tetracycline|doxycycline|minocycline/],
      ["vancomycin", /vancomycin/],
      ["clindamycin", /clindamycin/],
      ["heparin", /heparin|enoxaparin/],
      ["statin", /statin|atorvastatin|rosuvastatin|simvastatin|pravastatin/],
      // v88: aromatic anticonvulsants only; levetiracetam and valproate do not cross-react.
      ["anticonvulsant", /carbamazepine|oxcarbazepine|phenytoin|phenobarbital|lamotrigine|primidone/],
      ["contrast", /contrast|iohexol/],
      ["latex", /latex/],
      ["anesthetic", /lidocaine|bupivacaine|anesthetic/],
      ["trimethoprim", /trimethoprim|smx-tmp|bactrim/],
      ["codeine", /codeine/],
      ["morphine", /morphine/],
    ];
    for (const [id, pattern] of extraAllergy) {
      if (!allergyIds.has(id)) continue;
      if (id === "contrast") continue;
      if (!pattern.test(`${med.drugId || ""} ${med.label || ""} ${med.raw || ""}`)) continue;
      add({
        ruleId: `allergy-${id}`,
        key: med.drugId || id,
        category: "Allergy",
        severity: "high",
        drug: name,
        title: `${name} matches a listed ${id.replace(/_/g, " ")} allergy`,
        why: `${name} matches the ${id.replace(/_/g, " ")} allergy on the list (${patient.allergiesText || "selected"}).`,
        recommendation: "Confirm the reaction and any inpatient tolerance before this drug goes home. Document the decision.",
        basis: "TCP checklist: a drug or class allergy needs the reaction and any prior tolerance, or a different drug.",
      });
    }
  }
  if (allergyIds.has("contrast")) {
    const contrastOrder = /\b(iohexol|omnipaque|visipaque|iodinated contrast|contrast dye|contrast)\b/i;
    for (const med of dc) {
      if (!contrastOrder.test(`${med.drugId || ""} ${med.label || ""} ${med.raw || ""}`)) continue;
      add({
        ruleId: "allergy-contrast",
        key: med.drugId || med.raw.slice(0, 40),
        category: "Allergy",
        severity: "high",
        drug: med.label || med.raw,
        title: `${med.label || med.raw} matches a listed contrast allergy`,
        why: `${med.raw} is a contrast order and iodinated contrast is on the allergy list (${patient.allergiesText || "selected"}).`,
        recommendation: "Do not give iodinated contrast unless the reaction and any premedication plan are documented.",
        basis: "TCP checklist: a drug or class allergy needs the reaction and any prior tolerance, or a different drug.",
      });
    }
  }
  if (allergyIds.has("latex") && !dc.some((med) => /\blatex\b/i.test(`${med.drugId || ""} ${med.label || ""} ${med.raw || ""}`))) {
    add({
      ruleId: "allergy-latex-documented",
      key: "latex",
      category: "Allergy",
      severity: "moderate",
      drug: "Latex",
      title: "Latex allergy is documented",
      why: "Latex is on the allergy list. No medication on these lists maps to latex, so the allergy still has to be written on the discharge instructions.",
      recommendation: "Document the latex allergy and the reaction for the next team.",
      basis: "TCP checklist: a documented allergy needs the reaction written down even when no current drug matches it.",
    });
  }
  if (sulfaNoted.length && allergyIds.has("sulfonamide_abx") === false && allergyIds.has("sulfa_vague")) {
    add({
      ruleId: "allergy-sulfa-nonabx",
      key: "nonabx",
      category: "Allergy",
      severity: "info",
      drug: sulfaNoted.join(", "),
      title: "Non-antibiotic sulfonamide is not an automatic cross-reaction",
      why: `${sulfaNoted.join(", ")} can be called a sulfonamide, but the allergy entered is a nonspecific sulfa label. Loop diuretics, thiazides, celecoxib, and sulfonylureas do not automatically cross-react with sulfonamide antibiotics.`,
      recommendation: "Do not stop the diuretic or the other non-antibiotic for a vague sulfa label. Document the original reaction so the next clinician does not 'correct' it later.",
      basis: "Cross-reactivity between sulfonamide antibiotics and non-antibiotic sulfonamides is low. The SNF reference asks you to document a true allergy versus intolerance.",
    });
  } else if (sulfaNoted.length && allergyIds.has("sulfonamide_abx")) {
    add({
      ruleId: "allergy-sulfa-nonabx",
      key: "nonabx",
      category: "Allergy",
      severity: "info",
      drug: sulfaNoted.join(", "),
      title: "Listed sulfonamide-antibiotic allergy does not automatically stop this drug",
      why: `The allergy is to sulfonamide antibiotics. ${sulfaNoted.join(", ")} is not a sulfonamide antibiotic. Routine cross-reaction is not expected.`,
      recommendation: "Leave the non-antibiotic in place unless the patient has a separate allergy to that drug. Document this so someone does not hold the diuretic for 'sulfa.'",
      basis: "Sulfonamide antibiotic allergy is not, by itself, a contraindication to loop diuretics, thiazides, or celecoxib.",
    });
  }

  // ----- Renal / dose adjustment -----
  // v114: any kidney-cleared drug (a kidney note or a kidney dose table) needs a CrCl.
  if (crcl == null && dcMeds.some((m) => RENAL_NOTES[m.drugId] || (MAX_DOSE[m.drugId] && (MAX_DOSE[m.drugId].renal || []).length) || /metformin|cephalexin|enoxaparin|gabapentin|levofloxacin|famotidine|nitrofurantoin|smx-tmp|rivaroxaban|dabigatran|apixaban|pregabalin|oseltamivir|sitagliptin/.test(m.drugId || ""))) {
    add({
      ruleId: "crcl-missing",
      key: "crcl",
      category: "Dose adjustment",
      severity: "moderate",
      drug: "Renal dosing",
      title: "CrCl is blank, so renal doses were not fully checked",
      why: "A renally cleared medicine is on the discharge list and Cockcroft-Gault could not be calculated (age, sex, weight, or SCr is missing) and no CrCl was typed in.",
      recommendation: "Enter age, sex, weight in kilograms, and SCr, or type the CrCl you are using. Then re-check the renal doses. Cockcroft-Gault is not an eGFR.",
      basis: "TCP guide: dose adjustment when renal function was not considered. Per labeling, several of these drugs use creatinine clearance or eGFR cutoffs.",
      rank: 0,
    });
  }

  for (const med of dcMeds) {
    const name = med.label;
    if (med.drugId === "cephalexin" && crcl != null && crcl < 30) {
      const reduced = med.strengthValue != null && med.strengthValue <= 250 && (med.frequencyCode === "bid" || med.frequencyCode === "daily" || med.frequencyCode === "q48h" || med.dosesPerDay != null && med.dosesPerDay <= 2);
      const clearlyHigh = med.strengthValue == null || med.strengthValue >= 500 || (med.dosesPerDay != null && med.dosesPerDay > 2) || !reduced;
      if (clearlyHigh) {
        const band = crcl < 15
          ? "Under CrCl 15 mL/min the usual adjustment is lower still (often 250 mg every 12–24 hours, and dialysis dosing is separate)."
          : "At CrCl 15–29 mL/min a commonly used labeled adjustment is 250 mg every 8–12 hours, taken from the 500 mg every 6 hours adult schedule.";
        add({
          ruleId: "renal-cephalexin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `Cephalexin is not renally adjusted at CrCl ${crcl} mL/min`,
          why: `${lineLabel(med)} is ordered and the CrCl used for this review is ${crcl} mL/min. ${band} ${med.strengthValue >= 500 && med.frequencyCode === "bid" ? "500 mg every 12 hours is higher than that reduced regimen." : "The ordered regimen does not look like the reduced dose."}`,
          recommendation: "Confirm the indication and send one exact dose and interval. Cephalexin does not cover typical community-acquired pneumonia. If this is a skin or urinary infection and CrCl is 15–29 mL/min, a usual adjustment is 250 mg every 8–12 hours. Add a calendar start and stop date.",
          suggestedSig: crcl < 15 ? "250 mg every 12–24 hours" : "250 mg every 8–12 hours",
          basis: "Per labeling — cephalexin should be dosed lower when renal function is markedly impaired. The CrCl 15–29 mL/min adjustment commonly published with the label is 250 mg every 8–12 hours. TCP case finding: 500 mg every 12 hours at CrCl 22 is not adjusted.",
          rank: 0,
        });
      }
    }

    if (hasClass(med, "metformin") || med.drugId === "metformin" || /metformin/.test(med.drugId || "")) {
      const stage = ckdStage(patient);
      const stageAvoid = patient.egfr == null && stage && (stage.id === "ckd4" || stage.id === "ckd5");
      const crclAvoid = patient.egfr == null && crcl != null && crcl < 30;
      const egfrAvoid = patient.egfr != null && patient.egfr < 30;
      if (egfrAvoid || crclAvoid || stageAvoid) {
        const crclBasis = crclAvoid ? `CrCl ${crcl} mL/min is in the contraindicated range (eGFR not entered; based on CrCl)` : "";
        const whyBit = egfrAvoid
          ? `eGFR ${egfrPhrase()} mL/min/1.73 m²`
          : crclAvoid
            ? `CrCl ${crcl} mL/min`
            : `${stage.label} is on the problem list and no eGFR was typed`;
        add({
          ruleId: "renal-metformin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: crclAvoid ? `Stop metformin: ${crclBasis}` : `Stop metformin: ${whyBit} is in the contraindicated range`,
          why: crclAvoid
            ? `${lineLabel(med)}. Stop metformin: ${crclBasis}. Labeling contraindicates metformin when eGFR is under 30. A CrCl under 30, when eGFR was not entered, is treated the same way here.`
            : `${lineLabel(med)} and ${whyBit}. Labeling contraindicates metformin when eGFR is under 30. A CrCl under 30, or CKD stage 4 or 5 when no eGFR was typed, is treated the same way here.`,
          recommendation: "Stop metformin. Do not wait for a typed eGFR when CrCl is under 30 or CKD stage 4 or 5 is already listed.",
          basis: crclAvoid
            ? `Per labeling — metformin is contraindicated at eGFR < 30 mL/min/1.73 m². ${crclBasis}.`
            : "Per labeling — metformin is contraindicated at eGFR < 30 mL/min/1.73 m². This review also stops it at CrCl < 30 or at CKD stage 4–5 when eGFR was not entered.",
          rank: 1,
        });
      } else if (patient.egfr != null && patient.egfr < 45) {
        add({
          ruleId: "renal-metformin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: `Metformin at eGFR ${egfrPhrase()}`,
          why: `${lineLabel(med)} and eGFR ${egfrPhrase()} mL/min/1.73 m². Labeling says not to start metformin in this band and to reassess benefit and risk if it is already in use.`,
          recommendation: "CLARIFY. Do not initiate metformin at eGFR 30–45. If it is already prescribed, reassess benefit and risk and consider a dose reduction per the label.",
          basis: "Per labeling — do not initiate metformin when eGFR is 30–45, reassess benefit if it falls below 45, and stop it when eGFR is under 30.",
        });
      } else if (patient.egfr == null && crcl != null && crcl < 45) {
        const crclBasis = `Metformin at CrCl ${crcl} mL/min (eGFR not entered; based on CrCl)`;
        add({
          ruleId: "renal-metformin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: crclBasis,
          why: `${lineLabel(med)}. ${crclBasis}. Labeling says not to start metformin in this band and to reassess benefit and risk if it is already in use. Consider a dose reduction per the label.`,
          recommendation: "CLARIFY. Do not initiate metformin at CrCl 30–45 when eGFR was not entered. If it is already prescribed, reassess benefit and risk and consider a dose reduction per the label.",
          basis: `Per labeling — do not initiate metformin when eGFR is 30–45, reassess benefit if it falls below 45, and stop it when eGFR is under 30. ${crclBasis}.`,
        });
      } else if (crcl == null && !stageAvoid) {
        add({
          ruleId: "renal-metformin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: "Metformin needs an eGFR before discharge",
          why: `${lineLabel(med)} is on the list and no CrCl or eGFR was available to this review.`,
          recommendation: "Confirm eGFR. Stop metformin if eGFR is under 30. Do not start it if eGFR is 30–45.",
          basis: "Per labeling — metformin renal cutoffs are based on eGFR.",
        });
      }
    }

    if (med.drugId === "enoxaparin") {
      const kind = enoxKind(med, patient.weightKg);
      const issues = [];
      if (crcl != null && crcl < 30 && kind === "treatment" && med.frequencyCode === "bid") {
        issues.push(`treatment dosing at CrCl under 30 mL/min is 1 mg/kg once daily, not twice daily (per labeling).`);
      }
      const bridgeContext = dcMeds.some((item) => item.drugId === "warfarin");
      if (bridgeContext && (kind === "prophylaxis" || kind === "unknown")) {
        issues.push("CLARIFY whether the intent is prophylaxis or treatment. If treatment or a bridge is intended, labeled treatment is 1 mg/kg every 12 hours or 1.5 mg/kg once daily; if CrCl is under 30, treatment is 1 mg/kg once daily.");
      } else if (crcl != null && crcl < 30 && kind === "prophylaxis" && med.strengthValue === 40) {
        issues.push("prophylaxis at CrCl under 30 mL/min is 30 mg once daily, not 40 mg (per labeling).");
      }
      if (!bridgeContext && crcl != null && crcl < 30 && kind === "unknown") {
        issues.push("CrCl is under 30 mL/min. Confirm whether this is treatment (1 mg/kg once daily) or prophylaxis (30 mg once daily).");
      }
      const lowWeight = patient.weightKg != null && kind === "prophylaxis" && (
        patient.weightKg < 50 || (patient.sex === "f" && patient.weightKg < 45) || (patient.sex === "m" && patient.weightKg < 57)
      );
      if (!bridgeContext && lowWeight) {
        issues.push(`weight is ${patient.weightKg} kg on a fixed prophylactic dose. The TCP dose check calls out enoxaparin under 50 kg. Lovenox labeling describes higher exposure in low-weight women (< 45 kg) and men (< 57 kg).`);
      }
      if (issues.length) {
        let suggestedSig = "";
        const bridgeContext = dcMeds.some((item) => item.drugId === "warfarin");
        if (!bridgeContext && crcl != null && crcl < 30 && kind === "treatment" && med.frequencyCode === "bid") suggestedSig = "1 mg/kg subcut once daily";
        else if (!bridgeContext && crcl != null && crcl < 30 && kind === "prophylaxis") suggestedSig = "30 mg subcut once daily";
        else if (!bridgeContext && lowWeight && kind === "prophylaxis") suggestedSig = "30 mg subcut once daily";
        add({
          ruleId: "renal-enoxaparin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: bridgeContext ? "Clarify if enoxaparin is prophylaxis or a treatment bridge" : "Enoxaparin dose needs a renal or weight check",
          suggestedSig,
          why: `${lineLabel(med)}. ${issues.join(" ")}`,
          recommendation: bridgeContext
            ? "CLARIFY whether the intent is prophylaxis or treatment. If treatment or a bridge is intended, labeled treatment is 1 mg/kg every 12 hours or 1.5 mg/kg once daily; if CrCl is under 30, treatment is 1 mg/kg once daily."
            : `${suggestedSig ? `Use ${suggestedSig}. ` : ""}Write one exact dose and interval.`,
          basis: bridgeContext
            ? "Confirm prophylaxis versus treatment before using a treatment regimen. If treatment or a bridge is intended, labeling describes 1 mg/kg every 12 hours or 1.5 mg/kg once daily, and 1 mg/kg once daily when CrCl is under 30."
            : "Per labeling — enoxaparin treatment is 1 mg/kg once daily when CrCl < 30; prophylaxis is 30 mg once daily when CrCl < 30. Exposure is higher in women under 45 kg and men under 57 kg on fixed low doses.",
          rank: 1,
        });
      }
    }

    if (med.drugId === "apixaban" && (med.frequencyCode === "bid" || med.dosesPerDay === 2)) {
      const reasons = apixabanCriteria(patient);
      if (med.strengthValue === 5 && reasons.length >= 2) {
        add({
          ruleId: "apixaban-dose",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: "Apixaban 5 mg BID meets two dose-reduction criteria",
          why: `For nonvalvular atrial fibrillation, labeling reduces apixaban to 2.5 mg BID when at least two of these are true: ${reasons.join("; ")}.`,
          recommendation: "If this is for nonvalvular AFib, change to 2.5 mg BID. Do not reduce the dose for only one criterion. VTE treatment uses a different schedule (10 mg BID for 7 days, then 5 mg BID) and is not reduced for those three criteria.",
          suggestedSig: "2.5 mg PO BID if this is for nonvalvular atrial fibrillation",
          basis: "Per labeling — Eliquis NVAF dose is 2.5 mg BID if ≥2 of: age ≥ 80 years, weight ≤ 60 kg, serum creatinine ≥ 1.5 mg/dL.",
        });
      } else if (med.strengthValue === 2.5 && reasons.length < 2) {
        add({
          ruleId: "apixaban-dose",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "info",
          drug: lineLabel(med),
          title: "Apixaban 2.5 mg BID may be an underdose",
          why: `Only ${reasons.length} NVAF dose-reduction criterion is documented (${reasons.join("; ") || "none of age ≥ 80, weight ≤ 60 kg, SCr ≥ 1.5"}).`,
          recommendation: "Confirm a labeled reason for 2.5 mg (two NVAF criteria, or a strong dual CYP3A4 and P-gp inhibitor). Otherwise the NVAF dose is 5 mg BID.",
          basis: "Per labeling — do not use the 2.5 mg NVAF dose unless two of the three reduction criteria are met, or a labeled drug interaction applies.",
        });
      }
      if (med.strengthValue === 10 && med.durationDays == null && !med.calendarEnd) {
        add({
          ruleId: "doac-load",
          key: med.drugId,
          category: "Duration",
          severity: snf ? "high" : "moderate",
          drug: lineLabel(med),
          title: "Apixaban 10 mg BID needs a 7-day stop",
          why: "The VTE lead-in dose is 10 mg BID for 7 days, then 5 mg BID. No duration or stop date is on the order.",
          recommendation: "Write the calendar start and the day the dose drops to 5 mg BID (day 8), or do not discharge the 10 mg dose.",
          basis: "Per labeling — apixaban VTE treatment starts with 10 mg twice daily for 7 days. TCP guide: anticoagulant loading needs an end date.",
          calc: { days: 7, label: "Apixaban 10 mg BID lead-in" },
        });
      }
    }

    if (med.drugId === "rivaroxaban" && crcl != null) {
      if (crcl < 15) {
        add({
          ruleId: "renal-doac",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `Rivaroxaban at CrCl ${crcl} mL/min`,
          why: "Labeling says to avoid rivaroxaban when CrCl is under 15 mL/min.",
          recommendation: "Do not discharge rivaroxaban at this clearance. Pick another anticoagulant with the prescriber.",
          basis: "Per labeling — Xarelto is not recommended at CrCl < 15 mL/min.",
        });
      } else if (crcl < 30) {
        add({
          ruleId: "renal-doac",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          actionType: "MONITOR",
          drug: lineLabel(med),
          title: `Rivaroxaban at CrCl ${crcl} mL/min`,
          why: "Current Xarelto labeling avoids rivaroxaban only when CrCl is under 15. From 15 to under 30, VTE treatment can stay, with close bleeding monitoring. Nonvalvular AFib in this band is 15 mg daily with the evening meal.",
          recommendation: "Confirm the indication. For VTE treatment at CrCl 15 to under 30, keep close bleeding monitoring rather than an automatic switch. For AFib, the labeled dose is 15 mg daily with the evening meal.",
          basis: "Per labeling (Xarelto, Sep 2026) — VTE treatment: avoid at CrCl < 15; at CrCl 15 to < 30 use with close bleeding monitoring. NVAF: 20 mg daily with the evening meal if CrCl > 50, 15 mg daily with the evening meal if CrCl is 15–50, avoid under 15.",
        });
      } else if (crcl <= 50 && med.strengthValue != null && med.strengthValue >= 20 && isScheduledDaily(med)) {
        add({
          ruleId: "renal-doac",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: `Rivaroxaban ${med.strengthValue} mg daily at CrCl ${crcl} mL/min`,
          why: "If this is nonvalvular AFib, labeling is 15 mg daily with the evening meal when CrCl is 15–50, and 20 mg daily with the evening meal when CrCl is above 50. VTE treatment is not reduced for this clearance.",
          recommendation: "Confirm AFib versus VTE before lowering the dose. Do not cut a VTE treatment dose to 15 mg for renal function alone when CrCl is still 15 or higher.",
          basis: "Per labeling (Xarelto, Sep 2026) — NVAF is 15 mg daily with the evening meal when CrCl is ≤ 50 and ≥ 15. VTE treatment is not avoided in this band.",
        });
      }
    }

    if (med.drugId === "dabigatran" && crcl != null) {
      if (crcl < 15) {
        add({
          ruleId: "renal-doac",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `Dabigatran at CrCl ${crcl} mL/min`,
          why: "Labeling says to avoid dabigatran when CrCl is under 15 mL/min.",
          recommendation: "Choose a different anticoagulant.",
          basis: "Per labeling — Pradaxa is not recommended at CrCl < 15 mL/min.",
        });
      } else if (crcl <= 30 && (med.strengthValue == null || med.strengthValue >= 150)) {
        add({
          ruleId: "renal-doac",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `Dabigatran dose at CrCl ${crcl} mL/min`,
          why: "For nonvalvular AFib, CrCl 15–30 mL/min is 75 mg BID, not 150 mg BID. VTE treatment is not recommended at CrCl ≤ 30.",
          recommendation: "Confirm the indication. Use 75 mg BID only for AFib in this clearance band. Do not use dabigatran for VTE treatment when CrCl is 30 or under.",
          basis: "Per labeling — Pradaxa NVAF dose is 75 mg BID at CrCl 15–30 mL/min; VTE treatment is avoided at CrCl ≤ 30.",
        });
      }
    }

    if (med.drugId === "gabapentin" && !med.held && crcl != null) {
      const limit = gabapentinLimit(crcl);
      const total = dailyAmount(med);
      if (limit && ((total != null && total > limit.max) || (med.dosesPerDay != null && med.dosesPerDay > limit.perDay))) {
        add({
          ruleId: "renal-gabapentin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `Gabapentin regimen is high for CrCl ${crcl} mL/min`,
          why: `${lineLabel(med)} is about ${total != null ? `${Math.round(total)} mg/day if every dose is taken` : "on a schedule that is more frequent than the renal regimen"}. At this clearance the labeled regimen is ${limit.regimen}.`,
          recommendation: `Change to a single clear regimen within ${limit.regimen}. If the dose was already being titrated, write the current dose only — no range.`,
          basis: "Per labeling — Neurontin renal table: CrCl ≥ 60, 300–1200 mg TID; CrCl 30–59, 200–700 mg BID; CrCl 15–29, 200–700 mg once daily; CrCl 15, 100–300 mg once daily.",
        });
      }
    }

    if (med.drugId === "pregabalin" && crcl != null && crcl < 60) {
      const total = dailyAmount(med);
      const overLow = crcl < 30 && total != null && total > 150;
      const worthCheck = total == null || total >= 150 || (crcl < 30 && total >= 75);
      if (overLow || worthCheck) {
        add({
          ruleId: "renal-pregabalin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: overLow ? "high" : "moderate",
          drug: lineLabel(med),
          title: overLow
            ? `Pregabalin is above the CrCl ${crcl} maximum`
            : `Pregabalin at CrCl ${crcl} mL/min needs a renal check`,
          why: overLow
            ? `${lineLabel(med)} is about ${Math.round(total)} mg/day. At CrCl 15–30 the labeled maximum is about 150 mg/day.`
            : "Lyrica labeling reduces the total daily dose when CrCl is under 60. At CrCl 15–30 the maximum is about 150 mg/day.",
          recommendation: overLow
            ? "CLARIFY a regimen that does not exceed about 150 mg/day. This aid does not pick the divided doses."
            : "Confirm the discharge dose matches the labeled reduction and write one dose, not a range.",
          basis: "Per labeling — pregabalin total daily dose is reduced by CrCl band. At CrCl 15–30 the usual maximum is about 150 mg/day.",
        });
      }
    }

    if (med.drugId === "levofloxacin" && crcl != null && crcl < 50 && med.strengthValue != null) {
      const everyOther = med.frequencyCode === "q48h";
      let why = "";
      let rec = "";
      if (med.strengthValue >= 750 && isScheduledDaily(med) && !everyOther) {
        why = crcl < 20
          ? "The 750 mg every 24 hour dose at CrCl under 20 mL/min is an initial 750 mg, then 500 mg every 48 hours."
          : "The 750 mg every 24 hour dose at CrCl 20–49 mL/min is 750 mg every 48 hours.";
        rec = crcl < 20
          ? "Change to 750 mg once, then 500 mg every 48 hours, and put the calendar dates on the order."
          : "Change to 750 mg every 48 hours and put the calendar dates on the order.";
      } else if (med.strengthValue >= 500 && med.strengthValue < 750 && isScheduledDaily(med)) {
        why = crcl < 20
          ? "The 500 mg every 24 hour dose at CrCl under 20 is 500 mg once, then 250 mg every 48 hours."
          : "The 500 mg every 24 hour dose at CrCl 20–49 is 500 mg once, then 250 mg every 24 hours.";
        rec = "Change to the renal regimen and add start and stop dates.";
      } else if (med.strengthValue <= 250 && crcl < 20 && isScheduledDaily(med)) {
        why = "The 250 mg every 24 hour dose at CrCl 10–19 mL/min is 250 mg every 48 hours.";
        rec = "Extend the interval to every 48 hours if CrCl is under 20.";
      }
      if (why) {
        add({
          ruleId: "renal-levofloxacin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `Levofloxacin is not renally adjusted at CrCl ${crcl} mL/min`,
          why: `${lineLabel(med)}. ${why}`,
          recommendation: rec,
          basis: "Per labeling — Levaquin: CrCl 20–49, 750 mg q24h becomes 750 mg q48h and 500 mg q24h becomes 500 mg once then 250 mg q24h; CrCl 10–19, 750 mg once then 500 mg q48h, or 500 mg once then 250 mg q48h.",
        });
      }
    }

    if (med.drugId === "nitrofurantoin" && crcl != null && crcl < 60) {
      add({
        ruleId: "renal-nitrofurantoin",
        key: med.drugId,
        category: "Dose adjustment",
        severity: crcl < 30 ? "high" : "moderate",
        drug: lineLabel(med),
        title: crcl < 30
          ? `Nitrofurantoin at CrCl ${crcl} mL/min`
          : `Nitrofurantoin at CrCl ${crcl} mL/min — label and Beers disagree`,
        why: crcl < 30
          ? `CrCl is ${crcl} mL/min. Macrobid labeling contraindicates use under 60 mL/min, and the Beers Criteria say to avoid nitrofurantoin when CrCl is under 30 because it may not reach the urine and can cause toxicity.`
          : `CrCl is ${crcl} mL/min. Macrobid labeling contraindicates estimated CrCl under 60 mL/min. The Beers Criteria allow use when CrCl is 30 or higher. This band needs a conscious choice, not a default continue.`,
        recommendation: crcl < 30
          ? "Do not discharge nitrofurantoin. Choose another urinary antibiotic that fits the culture and the clearance."
          : "If you continue it, document that CrCl is at least 30 and that you are following Beers rather than the older label cutoff. Otherwise change the drug.",
        basis: "Per labeling — Macrobid is contraindicated when creatinine clearance is under 60 mL/min. AGS Beers Criteria recommend avoiding nitrofurantoin when CrCl is under 30 mL/min.",
      });
    }

    if (med.drugId === "smx-tmp" && crcl != null && crcl <= 30) {
      const fullBid = med.frequencyCode === "bid" && (med.strengthText === "DS" || (med.strengthValue != null && med.strengthValue >= 800));
      if (crcl < 15) {
        add({
          ruleId: "renal-smx",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `SMX-TMP is not recommended at CrCl ${crcl} mL/min`,
          why: "Labeling says sulfamethoxazole/trimethoprim is not recommended when CrCl is under 15 mL/min.",
          recommendation: "Stop SMX-TMP and choose another agent. If a sulfonamide allergy is also listed, that is a separate hard stop.",
          basis: "Per labeling — Bactrim is not recommended at CrCl < 15 mL/min. At CrCl 15–30 the usual dose is reduced by half.",
        });
      } else if (fullBid) {
        add({
          ruleId: "renal-smx",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "high",
          drug: lineLabel(med),
          title: `SMX-TMP full dose at CrCl ${crcl} mL/min`,
          why: "A DS tablet twice daily is a full treatment dose. At CrCl 15–30 mL/min labeling says to use about half the dose.",
          recommendation: "Use one DS tablet once daily, or one SS tablet twice daily, for the same indication — and add start and stop dates. Confirm there is no sulfonamide-antibiotic allergy.",
          basis: "Per labeling — when CrCl is 15–30 mL/min, give about half the usual SMX-TMP dose.",
        });
      }
    }

    // v110: current famotidine labeling caps the dose at 20 mg/day below CrCl 60 (10 mg/day below 30).
    if (med.drugId === "famotidine" && !med.held && crcl != null && crcl <= 60) {
      const total = dailyAmount(med);
      if (total == null || total > (crcl < 30 ? 10 : 20)) {
        const heavy = crcl < 30 && total != null && total >= 40;
        add({
          ruleId: "renal-famotidine",
          key: med.drugId,
          category: "Dose adjustment",
          severity: heavy ? "high" : "moderate",
          drug: lineLabel(med),
          title: `Famotidine dose at CrCl ${crcl} mL/min`,
          why: `CrCl is ${crcl} mL/min${total != null ? ` and the order is about ${Math.round(total)} mg/day` : ""}. Labeling caps famotidine at 20 mg/day when CrCl is 30–60 and 10 mg/day under 30 (for most indications).`,
          recommendation: heavy
            ? `CLARIFY a lower dose: no more than 10 mg/day at this clearance for most indications. Do not leave ${lineLabel(med)} unchanged.`
            : `CLARIFY a dose within ${crcl < 30 ? "10" : "20"} mg/day, for example ${crcl < 30 ? "10 mg once daily" : "20 mg once daily"}, unless the indication's table allows more.`,
          basis: "Per current famotidine labeling — CrCl 30–60 mL/min: maximum 20 mg/day; under 30 mL/min: maximum 10 mg/day for most indications (older labeling used a CrCl 50 cutoff).",
        });
      }
    }
    if (med.drugId === "rosuvastatin" && crcl != null && crcl < 30 && med.strengthValue != null && med.strengthValue > 10) {
      add({
        ruleId: "renal-rosuvastatin",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "high",
        drug: lineLabel(med),
        title: `Rosuvastatin ${med.strengthValue} mg at CrCl ${crcl}`,
        why: `${lineLabel(med)} is above 10 mg and CrCl is under 30.`,
        recommendation: "Do not exceed 10 mg once daily. That is the labeled maximum when creatinine clearance is under 30.",
        suggestedSig: "10 mg once daily",
        basis: "Per labeling — rosuvastatin is started at 5 mg and must not exceed 10 mg once daily when CrCl is under 30 mL/min.",
      });
    }
    if (med.drugId === "colchicine" && crcl != null && crcl < 30) {
      add({
        ruleId: "renal-colchicine",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "high",
        drug: lineLabel(med),
        title: `Colchicine at CrCl ${crcl} needs the indication`,
        why: `${lineLabel(med)} and CrCl under 30. A treatment course must not be repeated more often than every 2 weeks. Prophylaxis is a lower dose. This aid does not assign the milligrams.`,
        recommendation: "CLARIFY the indication. Do not repeat a flare course inside 2 weeks. Confirm the prophylaxis dose on the current label.",
        basis: "Per labeling — colchicine treatment courses are not repeated more often than every 2 weeks when CrCl is under 30. Prophylaxis is reduced. The exact milligrams depend on the indication.",
      });
    }

    if (med.drugId === "ciprofloxacin" && crcl != null && med.strengthValue != null) {
      if (crcl < 30 && med.frequencyCode === "bid" && med.strengthValue >= 250) {
        add({
          ruleId: "renal-cipro",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: `Ciprofloxacin every 12 hours at CrCl ${crcl} mL/min`,
          why: "At CrCl 5–29 mL/min, labeling lengthens the 250–500 mg regimen to every 18 hours.",
          recommendation: "Change the interval (commonly 250–500 mg every 18 hours) and add start and stop dates.",
          basis: "Per labeling — ciprofloxacin at CrCl 5–29 mL/min is given every 18 hours rather than every 12 hours.",
        });
      } else if (crcl <= 50 && med.strengthValue >= 750 && med.frequencyCode === "bid") {
        add({
          ruleId: "renal-cipro",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: `Ciprofloxacin 750 mg at CrCl ${crcl} mL/min`,
          why: "The 750 mg every 12 hour dose should be reduced when CrCl is 50 mL/min or lower.",
          recommendation: "Confirm the indication and write the renal regimen from the label, with start and stop dates.",
          basis: "Per labeling — ciprofloxacin 750 mg every 12 hours is reduced when CrCl is ≤ 50 mL/min.",
        });
      }
    }

    if (med.drugId === "oseltamivir" && crcl != null && crcl <= 60 && med.strengthValue != null && med.strengthValue >= 75) {
      add({
        ruleId: "renal-oseltamivir",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "moderate",
        drug: lineLabel(med),
        title: `Oseltamivir 75 mg at CrCl ${crcl} mL/min`,
        why: "Treatment labeling is 30 mg BID when CrCl is 31–60 and 30 mg once daily when CrCl is 11–30. Prophylaxis doses are lower still.",
        recommendation: "Confirm treatment versus prophylaxis and write the renal dose with a stop date (5 days for treatment).",
        basis: "Per labeling — Tamiflu treatment: 75 mg BID if CrCl > 60, 30 mg BID if CrCl 31–60, 30 mg daily if CrCl 11–30.",
      });
    }

    if (med.drugId === "sitagliptin" && crcl != null && med.strengthValue != null) {
      if (crcl < 30 && med.strengthValue > 25) {
        add({
          ruleId: "renal-sitagliptin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: `Sitagliptin ${med.strengthValue} mg at CrCl ${crcl} mL/min`,
          why: "At eGFR/CrCl under 30 the labeled dose is 25 mg daily.",
          recommendation: "Confirm eGFR. If it is under 30, change to 25 mg daily.",
          basis: "Per labeling — sitagliptin 100 mg if eGFR ≥ 45, 50 mg if eGFR 30–44, 25 mg if eGFR < 30.",
        });
      } else if (crcl < 45 && med.strengthValue >= 100) {
        add({
          ruleId: "renal-sitagliptin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: `Sitagliptin 100 mg at CrCl ${crcl} mL/min`,
          why: "The 100 mg dose is for eGFR 45 or higher. CrCl 30–44 usually maps to 50 mg daily. Confirm with eGFR because this aid calculated Cockcroft-Gault, not eGFR.",
          recommendation: "If eGFR is 30–44, change to 50 mg daily. If eGFR is under 30, change to 25 mg daily.",
          basis: "Per labeling — Januvia dose bands follow eGFR: 100 / 50 / 25 mg.",
        });
      }
    }

    if (med.drugId === "atenolol" && crcl != null && med.strengthValue != null) {
      if ((crcl < 15 && med.strengthValue > 25) || (crcl <= 35 && med.strengthValue > 50)) {
        add({
          ruleId: "renal-atenolol",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: `Atenolol ${med.strengthValue} mg at CrCl ${crcl} mL/min`,
          why: "Labeling caps atenolol at 50 mg daily when CrCl is 15–35 mL/min and at 25 mg daily when CrCl is under 15.",
          recommendation: "Lower the dose to the labeled maximum or change the beta blocker. Atenolol is not an evidence-based HFrEF beta blocker.",
          basis: "Per labeling — atenolol max 50 mg daily at CrCl 15–35 mL/min and 25 mg daily at CrCl < 15.",
        });
      }
    }

    if (med.drugId === "digoxin" && (patient.age != null && patient.age >= 65 || crcl != null && crcl < 50)) {
      const mg = med.strengthUnit === "mcg" && med.strengthValue != null ? med.strengthValue / 1000 : med.strengthValue;
      if (mg != null && mg > 0.125) {
        add({
          ruleId: "dose-digoxin",
          key: med.drugId,
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: "Digoxin dose is above 0.125 mg",
          why: `The dose is above 0.125 mg daily${patient.age >= 65 ? " and age is 65 or older" : ""}${crcl != null && crcl < 50 ? ` and CrCl is ${crcl}` : ""}. Higher doses add toxicity without a better outcome for heart failure.`,
          recommendation: "Use 0.125 mg daily or less unless a specialist has documented a reason, and check a level, potassium, and renal function.",
          basis: "AGS Beers Criteria: avoid digoxin doses above 0.125 mg/day. Clearance also falls when CrCl is low.",
        });
      }
    }

    if (med.drugId === "citalopram" && patient.age != null && patient.age > 60 && med.strengthValue != null && med.strengthValue > 20) {
      add({
        ruleId: "dose-citalopram",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "high",
        drug: lineLabel(med),
        title: "Citalopram dose is above the age limit",
        why: `Age is ${patient.age} and the dose is ${med.strengthValue} mg. Labeling caps citalopram at 20 mg daily after age 60 because of QT prolongation.`,
        recommendation: "Lower to 20 mg daily unless a prescriber has documented why not, and check potassium, magnesium, and QTc if the higher dose must stay.",
        basis: "Per labeling — Celexa maximum is 20 mg daily in adults older than 60 years.",
      });
    }

    if (med.drugId === "metronidazole" && patient.childPugh === "C" && (med.frequencyCode === "tid" || med.frequencyCode === "q8h" || (med.dosesPerDay != null && med.dosesPerDay >= 3))) {
      add({
        ruleId: "hepatic-metronidazole",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "moderate",
        drug: lineLabel(med),
        title: "Metronidazole every 8 hours in Child-Pugh C",
        why: "Child-Pugh class C is selected and metronidazole is still every 8 hours.",
        recommendation: "Reduce 500 mg every 8 hours to 500 mg every 12 hours for Child-Pugh C, unless the prescriber documents a different plan.",
        basis: "SNF reference example: reduce metronidazole 500 mg from every 8 hours to every 12 hours for Child-Pugh class C.",
      });
    }

    if ((med.drugId === "morphine" || (med.drugId === "tramadol" && !med.extendedRelease)) && crcl != null && crcl < 30) {
      add({
        ruleId: "renal-opioid",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "moderate",
        drug: lineLabel(med),
        title: `${name} at CrCl ${crcl} mL/min`,
        why: med.drugId === "morphine"
          ? "Morphine has active metabolites that accumulate when CrCl is under 30. The Beers Criteria say to avoid it in that band."
          : "Tramadol labeling extends the interval to every 12 hours and caps the dose at 200 mg/day when CrCl is under 30.",
        recommendation: med.drugId === "morphine"
          ? "Prefer a different opioid and write a pain scale. If morphine must stay, lengthen the interval and watch sedation."
          : "If tramadol continues, use every 12 hours and do not exceed 200 mg/day. Add a stop date if it is only for acute pain.",
        basis: med.drugId === "morphine"
          ? "Per labeling and AGS Beers Criteria — avoid morphine when CrCl is under 30 mL/min."
          : "Per labeling — tramadol dosing interval is every 12 hours and the maximum is 200 mg/day when CrCl is under 30 mL/min.",
      });
    }
  }

  // Dose / frequency changes on high-risk drugs
  for (const row of rows) {
    if (row.status !== "changed" || !row.dcList[0]) continue;
    const med = row.dcList[0];
    const before = row.ptaList[0];
    if (!before) continue;
    if (med.formRange || med.frequencyRange || med.strengthRange || med.asDirected) continue;
    const highRisk = ["acei", "arb", "arni", "beta_blocker", "loop", "diuretic", "anticoagulant", "insulin", "opioid", "immunosuppressant", "anticonvulsant"].some((c) => hasClass(med, c));
    if (!highRisk) continue;
    // v111: a drug split over several lines is judged by its total for the day, not line by line.
    if (med.drugId && (pta.filter((m) => m.drugId === med.drugId).length > 1 || dc.filter((m) => m.drugId === med.drugId).length > 1)) continue;
    if (!row.diffs.includes("dose") && !row.diffs.includes("frequency")) continue;
    const hospMed = (row.hospList || []).find((m) => !m.held && !m.unparsed);
    const hospDiffers = hospMed && diffMeds(before, hospMed).length > 0;
    add({
      ruleId: "dose-change",
      key: med.drugId || med.label,
      category: "Dose adjustment",
      severity: "moderate",
      drug: med.label,
      title: `${med.label} dose or frequency changed`,
      why: `Prior to admission: ${lineLabel(before)}.${hospMed ? ` Hospital: ${lineLabel(hospMed)}.` : ""} Discharge: ${lineLabel(med)}.${hospDiffers ? ` The dose changed in the hospital. Confirm which dose is intended at discharge${crcl != null ? `, and check it against CrCl ${crcl} mL/min` : ""}.` : " A change in a high-risk medicine needs a reason, not a silent continue."}${med.classes.includes("acei") || med.classes.includes("arb") || med.classes.includes("arni") ? " Check potassium, blood pressure, and renal function before a higher RAS dose." : ""}${patient.k == null && (hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "arni")) ? " Potassium was not entered in this review." : ""}`,
      recommendation: `Confirm the prescriber intended ${lineLabel(before)} to become ${lineLabel(med)}. If yes, say why in the note. If no, restore the home dose.`,
      basis: hospDiffers
        ? "Three-way reconciliation: a dose that changed in the hospital has to be confirmed against the home dose and the current CrCl before it is copied to discharge. Training example: lisinopril 10 mg daily increased to 20 mg daily."
        : "Med-rec comparison: a dose change between the prior list and the discharge list has to be intentional. Training example: lisinopril 10 mg daily increased to 20 mg daily.",
      rank: 4,
    });
  }

  if (patient.k == null && dcMeds.some((m) => hasClass(m, "acei") || hasClass(m, "arb") || hasClass(m, "arni") || hasClass(m, "mra"))) {
    add({
      ruleId: "k-missing",
      key: "k",
      category: "Dose adjustment",
      severity: "moderate",
      drug: "Potassium",
      title: "Potassium is blank and a RAS agent or MRA is ordered",
      why: "ACE inhibitors, ARBs, ARNIs, and mineralocorticoid antagonists can raise potassium. No potassium was entered, so this aid cannot tell a safe value from a hold.",
      recommendation: "Look up the latest potassium and creatinine before you accept a new or higher dose, and say when the next lab is due.",
      basis: "TCP labs step: potassium for ACEi/ARB/ARNI, MRA, and potassium supplements.",
    });
  }

  // ----- DDI and drug-disease -----
  const arni = dcMeds.filter((m) => hasClass(m, "arni"));
  const acei = dcMeds.filter((m) => hasClass(m, "acei"));
  const arb = dcMeds.filter((m) => hasClass(m, "arb"));
  if (arni.length && (acei.length || arb.length)) {
    const others = acei.concat(arb).map((m) => m.label).join(", ");
    const fromAce = acei.length > 0;
    add({
      ruleId: "ddi-arni-ras",
      key: "arni",
      category: "DDI",
      severity: "high",
      drug: `${arni.map((m) => m.label).join(", ")} + ${others}`,
      title: fromAce ? "ARNI and an ACE inhibitor are both ordered" : "ARNI and an ARB are both ordered",
      why: fromAce
        ? `${arni[0].label} and ${others} are both on the discharge list. Sacubitril/valsartan must not be given with an ACE inhibitor. Angioedema risk requires 36 hours after the last ACE-inhibitor dose before the ARNI starts.`
        : `${arni[0].label} and ${others} are both on the discharge list. An ARNI already contains an ARB. Do not overlap them.`,
      recommendation: fromAce
        ? "Escalate now. If the ARNI is the intended drug, stop the ACE inhibitor, wait 36 hours from the last ACE-inhibitor dose, then start sacubitril/valsartan. Write that timeline on the order."
        : "Stop the ARB when sacubitril/valsartan starts. A 36-hour washout is the ACE-inhibitor rule, not the ARB rule, but the two drugs should not be given together.",
      basis: "Per labeling — Entresto is contraindicated with an ACE inhibitor (allow 36 hours after the last dose) and with another ARB. TCP guide: never combine an ARNI with an ACE inhibitor.",
      rank: 0,
    });
  }

  const mras = dcMeds.filter((m) => hasClass(m, "mra"));
  const kcl = dcMeds.filter((m) => hasClass(m, "potassium"));
  if (mras.length && (kcl.length || (patient.k != null && patient.k > 5) || (crcl != null && crcl <= 30))) {
    const highK = patient.k != null && patient.k > 5;
    add({
      ruleId: "ddi-mra-k",
      key: "mra",
      category: "DDI",
      severity: highK || (crcl != null && crcl <= 30) ? "high" : "moderate",
      drug: `${mras.map((m) => m.label).join(", ")}${kcl.length ? " + " + kcl.map((m) => m.label).join(", ") : ""}`,
      title: highK
        ? `MRA with potassium ${patient.k}`
        : "MRA needs a potassium and creatinine plan",
      why: `${mras.map((m) => lineLabel(m)).join("; ")} is ordered${kcl.length ? ` with ${kcl.map((m) => lineLabel(m)).join("; ")}` : ""}. ${patient.k != null ? `Potassium on the panel is ${patient.k} mEq/L.` : "Potassium was not entered."} ${crcl != null ? `CrCl used is ${crcl} mL/min.` : "CrCl was not available."} Spironolactone labeling contraindicates use when potassium is above 5.0 mEq/L, and heart-failure use is avoided when renal function is very low.${patient.k != null && patient.k >= 6 ? " Potassium is 6.0 or higher: treat this as severe hyperkalemia." : patient.k != null && patient.k >= 5.5 ? " Potassium is 5.5 or higher: hold the MRA and any potassium supplement the same day." : ""}`,
      recommendation: highK
        ? "Stop the potassium supplement. Do not start or continue the MRA at this potassium without a same-day prescriber decision. Order follow-up potassium and creatinine, and write hold instructions (for example hold if K is above 5.0 or if creatinine jumps)."
        : "Check a current potassium and creatinine. If the MRA stays, stop routine potassium chloride unless K is low, and name the follow-up lab date.",
      basis: "Per labeling — spironolactone is contraindicated when serum potassium is > 5.0 mEq/L. TCP guide: MRA plus KCl means check K and SCr and arrange follow-up labs.",
      rank: 0,
    });
  }

  const nsaids = dcMeds.filter((m) => hasClass(m, "nsaid"));
  if (nsaids.length && (chf || hfref)) {
    const triple = dcMeds.some((m) => hasClass(m, "acei") || hasClass(m, "arb") || hasClass(m, "arni")) && dcMeds.some((m) => hasClass(m, "diuretic"));
    add({
      ruleId: "ddi-nsaid-chf",
      key: nsaids.map((m) => m.drugId).join("+"),
      category: "DDI",
      severity: "high",
      drug: nsaids.map((m) => m.label).join(", "),
      title: "NSAID in heart failure",
      why: `${nsaids.map((m) => lineLabel(m)).join("; ")} is on the discharge list and heart failure is in this review. NSAIDs cause fluid retention and worsen renal function.${triple ? " An NSAID plus a RAS agent plus a diuretic is the 'triple whammy' and raises acute-kidney-injury risk." : ""}${/\bckd\b|chronic kidney/i.test(patient.problems) ? " CKD is also on the problem list." : ""}`,
      recommendation: "Stop the NSAID. Use acetaminophen or another non-NSAID plan, with a pain scale if it is PRN. Counsel the patient not to buy ibuprofen or naproxen.",
      basis: "TCP guide: no NSAIDs in heart failure. Drug-disease interaction, not a dose tweak.",
      rank: 0,
    });
  } else if (nsaids.length && (crcl != null && crcl < 30 || /\bckd\b|chronic kidney|esrd/i.test(patient.problems))) {
    add({
      ruleId: "ddi-nsaid-ckd",
      key: nsaids.map((m) => m.drugId).join("+"),
      category: "DDI",
      severity: "high",
      drug: nsaids.map((m) => m.label).join(", "),
      title: "NSAID with low kidney function",
      why: `${nsaids.map((m) => lineLabel(m)).join("; ")} and ${crcl != null ? `CrCl ${crcl} mL/min` : "CKD on the problem list"}. NSAIDs can drop GFR further.`,
      recommendation: "Stop the NSAID unless a prescriber documents a short, monitored course. Prefer acetaminophen with a max daily dose.",
      basis: "Per labeling and standard drug-disease caution — NSAIDs are avoided in advanced CKD.",
    });
  }

  const orals = dcMeds.filter((m) => hasClass(m, "anticoagulant") && !hasClass(m, "parenteral_anticoagulant"));
  const parentals = dcMeds.filter((m) => hasClass(m, "parenteral_anticoagulant"));
  // v111: one anticoagulant written as two strengths (warfarin 5 mg MWF + 2.5 mg other days) is not two anticoagulants.
  if (new Set(orals.map((m) => m.drugId || m.label)).size >= 2) {
    add({
      ruleId: "duplicate-anticoagulant",
      key: orals.map((m) => m.drugId).sort().join("+"),
      category: "Duplication",
      severity: "high",
      drug: orals.map((m) => m.label).join(" + "),
      title: "Two oral anticoagulants are ordered",
      why: `${orals.map((m) => lineLabel(m)).join("; ")} would be given together. That is duplicate anticoagulation, not a bridge.`,
      recommendation: "Keep one anticoagulant. If this was meant to be a switch, stop the old drug and write the time of the last dose.",
      basis: "TCP duplication check and anticoagulant safety: do not overlap two full oral anticoagulants.",
    });
  }
  if (orals.length && parentals.length) {
    const warfarin = orals.filter((m) => m.drugId === "warfarin");
    const doacs = orals.filter((m) => m.drugId !== "warfarin");
    const homeDoac = (rows || []).some((row) => (row.ptaList || []).some((m) => hasClass(m, "doac")) && (row.dcList || []).some((m) => m.drugId === "warfarin"));
    if (warfarin.length) {
      add({
        ruleId: "bridge-anticoagulant",
        key: "bridge",
        category: "DDI",
        severity: "high",
        drug: parentals.map((m) => m.label).join(", ") + " + warfarin",
        title: homeDoac
          ? "Possible bridge from a DOAC to warfarin until the INR is therapeutic"
          : "Warfarin is listed with an injectable anticoagulant",
        why: `${parentals.map((m) => lineLabel(m)).join("; ")} is on the list with warfarin.${homeDoac ? " A home DOAC was replaced by warfarin, so the injection may be an intentional bridge." : ""} Prophylaxis doses are not an INR bridge.`,
        recommendation: "If this is a bridge, write the INR goal, who checks the next INR, and the day the injection stops. If the injection is only VTE prophylaxis, stop it rather than overlapping warfarin.",
        basis: "Standard anticoagulation practice: a DOAC-to-warfarin switch may use a short injectable overlap until the INR is therapeutic. The stop has to name the INR plan. A prophylactic dose is not that bridge.",
      });
    }
    if (doacs.length) {
      add({
        ruleId: "ddi-doac-parenteral",
        key: doacs.map((m) => m.drugId).sort().join("+"),
        category: "Duplication",
        severity: "high",
        drug: parentals.map((m) => m.label).join(", ") + " + " + doacs.map((m) => m.label).join(", "),
        title: "Injectable anticoagulant overlapping a DOAC",
        why: `${parentals.map((m) => lineLabel(m)).join("; ")} with ${doacs.map((m) => lineLabel(m)).join("; ")} is two anticoagulants. This is not a warfarin INR bridge.`,
        recommendation: "Keep one anticoagulant. Stop the injectable unless a prescriber documents a short, dated overlap.",
        basis: "Duplication and interaction: enoxaparin plus dabigatran, apixaban, rivaroxaban, or edoxaban is overlapping anticoagulation, not a duration placeholder.",
      });
    }
  }

  // ----- v73 (Signal only): CKD flags per CKD-SPEC.md. Tiers stay separate: renal-ckd-avoid (Avoid / contraindicated),
  // renal-ckd-dose (dose adjustment), renal-ckd-review (review), renal-ckd-caution (caution), renal-ckd-check (CKD listed, no number).
  {
    const ckdListed = ["ckd", "ckd3a", "ckd3b", "ckd4", "ckd5", "esrd"].some((id) => problemOn(patient, id));
    const dialysis = problemOn(patient, "esrd") || /\b(?:dialysis|hemodialysis|esrd|eskd)\b/i.test(`${patient.problems || ""}\n${patient.problemOther || ""}`);
    const crV = crcl != null ? crcl : patient.egfr;
    const egV = patient.egfr != null ? patient.egfr : crcl;
    const crWhat = crcl != null
      ? (patient.crclEstimated ? `CrCl ~${crcl} mL/min (stage estimate, not a measured value)` : `CrCl ${crcl} mL/min (${patient.crclOverride != null ? "entered" : "Cockcroft-Gault"})`)
      : patient.egfr != null ? `eGFR ${egfrPhrase()} mL/min/1.73 m² (CrCl not available, so eGFR was used)` : "";
    const egWhat = patient.egfr != null
      ? `eGFR ${egfrPhrase()} mL/min/1.73 m²${patient.egfrEstimated ? " (stage estimate, not a measured value)" : ""}`
      : crcl != null ? `CrCl ${crcl} mL/min (eGFR not entered)` : "";
    const sglt = (word) => (med) => (med.drugId || "").split("-").includes(word);
    const ids = (...list) => (med) => list.includes(med.drugId);
    const T = [
      { m: ids("eplerenone"), tier: "avoid", on: "cr", hit: (v) => v <= 30, thr: "CrCl ≤30", verb: "contraindicated", src: "Inspra label", note: "For hypertension the label also contraindicates SCr >2.0 (men) or >1.8 (women), or CrCl <50." },
      { m: ids("spironolactone"), tier: "avoid", on: "cr", hit: (v) => v < 30, thr: "CrCl <30", verb: "avoid", src: "2023 Beers Table 6", beers: true, note: "The Aldactone label has no numeric renal cutoff; it warns that impaired renal function raises hyperkalemia risk." },
      { m: ids("amiloride"), tier: "avoid", on: "cr", hit: (v) => v < 30, thr: "CrCl <30", verb: "avoid", src: "2023 Beers Table 6", beers: true },
      { m: ids("triamterene", "triamterene-hctz"), tier: "avoid", on: "cr", hit: (v) => v < 30, thr: "CrCl <30", verb: "avoid", src: "2023 Beers Table 6", beers: true },
      { m: (med) => med.drugId === "tramadol" && med.extendedRelease, label: "Tramadol ER", tier: "avoid", on: "cr", hit: (v) => v < 30, thr: "CrCl <30", verb: "should not be used", src: "tramadol ER label; 2023 Beers Table 6", note: "Beers: avoid ER and reduce the IR dose at CrCl <30." },
      { m: ids("alendronate"), tier: "avoid", on: "cr", hit: (v) => v < 35, thr: "CrCl <35", verb: "not recommended", src: "Fosamax label" },
      { m: ids("risedronate"), tier: "avoid", on: "cr", hit: (v) => v < 30, thr: "CrCl <30", verb: "not recommended", src: "risedronate label" },
      { m: ids("zoledronic-acid"), tier: "avoid", on: "cr", hit: (v) => v < 35, thr: "CrCl <35", verb: "contraindicated", src: "zoledronic acid label (osteoporosis product)" },
      { m: ids("ibandronate"), tier: "avoid", on: "cr", hit: (v) => v < 30, thr: "CrCl <30", verb: "avoid", src: "app cheat sheet (Unverified: label not checked)" },
      { m: ids("lithium"), tier: "avoid", on: "cr", hit: (v) => v < 30, thr: "CrCl <30", verb: "avoid", src: "Lithobid label" },
      { m: ids("exenatide"), tier: "avoid", on: "cr", hit: (v) => v < 30 || dialysis, thr: "CrCl <30 or ESRD", verb: "not recommended", src: "Byetta label" },
      { m: ids("sodium-phosphate-enema"), tier: "avoid", on: "cr", any: true, hit: (v) => v < 60, thr: "kidney disease (CKD listed or kidney number under 60)", verb: "do not use", src: "Fleet sodium phosphates enema OTC label (no number on the label; cutoff 60 is this tool's choice)" },
      { m: ids("rivaroxaban"), tier: "avoid", on: "cr", hit: (v) => v < 15, thr: "CrCl <15", verb: "avoid", src: "Xarelto label; 2023 Beers Table 6" },
      { m: ids("edoxaban"), tier: "avoid", on: "cr", hit: (v) => v < 15, thr: "CrCl <15", verb: "avoid", src: "2023 Beers Table 6; app cheat sheet (Unverified: label lines not checked)" },
      { m: ids("dabigatran"), tier: "avoid", on: "cr", hit: (v) => v < 30, thr: "CrCl <30", verb: "avoid", src: "2023 Beers Table 6; Pradaxa capsule label", beers: true, note: "Label: AFib CrCl 15–30 is 75 mg BID; CrCl <15 or dialysis, recommendations cannot be provided. VTE treatment at CrCl ≤30: recommendations cannot be provided." },
      { m: ids("probenecid"), tier: "avoid", on: "cr", hit: (v) => v < 30, thr: "CrCl <30", verb: "avoid", src: "2023 Beers Table 6", beers: true },
      { m: ids("apixaban"), tier: "review", on: "cr", hit: (v) => v < 15 || dialysis, thr: "CrCl <15 or dialysis", verb: "review", src: "Eliquis label", note: "Trials did not enroll ESRD on dialysis or CrCl <15; dosing rests on PK data. There is no renal contraindication on the label. NVAF: 2.5 mg BID if 2 or more of age ≥80, weight ≤60 kg, SCr ≥1.5." },
      { m: sglt("dapagliflozin"), tier: "review", on: "eg", hit: (v) => v < 25, thr: "eGFR <25", verb: "initiation not recommended", src: "Farxiga label", note: "An SGLT2 inhibitor already started can continue. KDIGO 2022 treats T2D and CKD with an SGLT2 inhibitor at eGFR ≥20, so this is a review of the indication, not an avoid flag." },
      { m: sglt("dapagliflozin"), tier: "review", info: true, on: "eg", hit: (v) => v >= 25 && v < 45, thr: "eGFR <45", verb: "glycemic use not recommended", src: "Farxiga label", note: "Heart failure and CKD indications still apply." },
      { m: sglt("empagliflozin"), tier: "review", on: "eg", hit: (v) => v < 20, thr: "eGFR <20", verb: "trials did not enroll", src: "Jardiance label", note: "Glycemic use is not recommended at eGFR <30." },
      { m: sglt("empagliflozin"), tier: "review", info: true, on: "eg", hit: (v) => v >= 20 && v < 30, thr: "eGFR <30", verb: "glycemic use not recommended", src: "Jardiance label", note: "Heart failure and CKD indications still apply." },
      { m: sglt("canagliflozin"), tier: "review", info: true, on: "eg", hit: (v) => v < 30, thr: "eGFR <30", verb: "glycemic use not recommended", src: "Invokana label" },
      { m: ids("levetiracetam"), tier: "dose", on: "cr", hit: (v) => v <= 80, thr: "CrCl ≤80", verb: "reduce the dose", src: "2023 Beers Table 6", beers: true },
      { m: ids("lithium"), tier: "dose", on: "cr", hit: (v) => v >= 30 && v < 60, hitCkd: (v) => v >= 30 && v < 90, thr: "CrCl 30–89", verb: "start lower", src: "Lithobid label" },
      { m: ids("glipizide"), tier: "dose", on: "cr", hit: (v) => v < 60, thr: "renal impairment", verb: "start 2.5 mg", src: "glipizide ER label" },
      { m: ids("fenofibrate"), tier: "dose", on: "cr", hit: (v) => v < 60, thr: "CrCl <60", verb: "start low; avoid in severe renal impairment", src: "Tricor label (Unverified: exact wording)" },
      { m: ids("cimetidine"), tier: "dose", on: "cr", hit: (v) => v < 50, thr: "CrCl <50", verb: "reduce the dose", src: "2023 Beers Table 6", beers: true },
      { m: ids("glyburide", "glyburide-metformin"), tier: "caution", on: "cr", any: true, hit: (v) => v < 60, thr: "CKD", verb: "caution (hypoglycemia); glipizide preferred", src: "glyburide label (conservative dosing in renal impairment)", note: "Beers avoids glyburide because of age, not kidney function. Not contraindicated." },
      { m: ids("glimepiride"), tier: "caution", on: "cr", any: true, hit: (v) => v < 60, thr: "CKD", verb: "caution (hypoglycemia)", src: "no renal cutoff checked" },
      { m: ids("meperidine"), tier: "caution", on: "cr", any: true, hit: (v) => v < 60, thr: "CKD", verb: "caution: normeperidine accumulates", src: "Demerol label; Beers avoids meperidine at any age" },
      { m: ids("fosfomycin"), tier: "caution", on: "cr", any: true, hit: (v) => v < 60, thr: "CKD", verb: "caution: half-life is longer at low CrCl", src: "Monurol label (PK only, no contraindication)" },
      { m: ids("digoxin"), tier: "caution", on: "cr", any: true, hit: (v) => v < 60, thr: "CKD", verb: "dose by level", src: "Lanoxin label; Beers avoids doses >0.125 mg/day" },
      { m: (med) => hasClass(med, "magnesium") && med.drugId !== "magnesium-sulfate", tier: "caution", on: "cr", any: true, hit: (v) => v < 30, thr: "CKD", verb: "avoid or use with caution", src: "app cheat sheet (Unverified: numeric threshold)" },
      { m: (med) => hasClass(med, "aluminum"), tier: "caution", on: "cr", any: true, hit: (v) => v < 30, thr: "CKD", verb: "use with caution or avoid", src: "Unverified: no label checked" },
    ];
    const TIER = {
      avoid: { ruleId: "renal-ckd-avoid", severity: "high" },
      review: { ruleId: "renal-ckd-review", severity: "moderate" },
      dose: { ruleId: "renal-ckd-dose", severity: "moderate" },
      caution: { ruleId: "renal-ckd-caution", severity: "info" },
    };
    const done = new Set();
    for (const r of T) {
      for (const med of dcMeds) {
        if (!r.m(med)) continue;
        const name = r.label || med.label;
        const v = r.on === "eg" ? egV : crV;
        const what = r.on === "eg" ? egWhat : crWhat;
        const beersNote = r.beers && patient.age != null && patient.age < 65 ? " Beers (age ≥65): this threshold comes from the Beers Criteria, which are written for older adults." : "";
        const note = r.note ? ` ${r.note}` : "";
        let tier = TIER[r.tier];
        let title = "";
        let why = "";
        if (v != null && (r.hit(v) || (ckdListed && r.hitCkd && r.hitCkd(v)))) {
          why = `${lineLabel(med)}: ${r.verb} at ${r.thr} (${r.src}). Patient ${what}.${note}${beersNote}`;
        } else if (v == null && r.any && ckdListed) {
          why = `${lineLabel(med)}: ${r.verb} in ${r.thr === "CKD" ? "CKD" : r.thr} (${r.src}). CKD is on the problem list; eGFR/CrCl not entered.${note}`;
        } else if (v == null && ckdListed && !r.info && (r.tier === "avoid" || r.tier === "review")) {
          tier = { ruleId: "renal-ckd-check", severity: "moderate" };
          title = `CKD on problem list; eGFR/CrCl not entered. Check ${name.toLowerCase()}, ${r.verb} at ${r.thr}.`;
          why = `CKD on problem list; eGFR/CrCl not entered. Check ${name.toLowerCase()}, ${r.verb} at ${r.thr} (${r.src}). This does not claim the threshold is crossed.${note}`;
        } else continue;
        const key = `${tier.ruleId}|${med.drugId}|${r.thr}`;
        if (done.has(key)) continue;
        done.add(key);
        if (!title) {
          if (r.tier === "avoid") title = /contraindicated/.test(r.verb) ? `Renal: contraindicated at ${r.thr}: ${name}` : `Avoid in CKD: ${name}, ${r.thr} (${r.src.split(";")[0].replace(/\s*\(.*$/, "")})`;
          else if (r.tier === "review") title = `Renal review: ${name}, ${r.verb} at ${r.thr}`;
          else if (r.tier === "dose") title = `Renal dose adjustment: ${name}, ${r.verb} at ${r.thr}`;
          else title = `Caution in CKD: ${name}`;
        }
        add({
          ruleId: tier.ruleId,
          key: `${med.drugId}${r.info ? "-note" : ""}`,
          category: "Dose adjustment",
          severity: r.info ? "info" : tier.severity,
          drug: lineLabel(med),
          title,
          why,
          recommendation: tier.ruleId === "renal-ckd-avoid"
            ? "CLARIFY with the prescriber: stop or replace it, or document why it stays. Do not invent a dose."
            : tier.ruleId === "renal-ckd-check"
              ? "Enter eGFR or CrCl (age, sex, weight, SCr), then re-check this medicine against the threshold."
              : tier.ruleId === "renal-ckd-dose"
                ? "Confirm the dose fits the kidney function, or ask the prescriber. Do not invent a dose."
                : "Review the indication and kidney function with the prescriber and document the plan.",
          basis: `${r.src}. Threshold: ${r.thr}.`,
        });
      }
    }
  }

  const qt = dcMeds.filter((m) => hasClass(m, "qt") || hasClass(m, "qt_high_risk"));
  // v73: 2+ distinct CredibleMeds Known Risk drugs on the discharge list -> one high card (each drug once, PRN counts).
  const qtHighIds = [...new Set(dcMeds.filter((m) => hasClass(m, "qt_high_risk")).map((m) => m.drugId))];
  if (qtHighIds.length >= 2) {
    const qtHigh = qtHighIds.map((id) => dcMeds.find((m) => m.drugId === id));
    const qtOther = [...new Set(qt.filter((m) => !hasClass(m, "qt_high_risk")).map((m) => m.drugId))].map((id) => dcMeds.find((m) => m.drugId === id));
    const kBit = patient.k != null ? `Potassium is ${patient.k} mEq/L.` : "Potassium was not entered.";
    const mgBit = patient.mg != null ? `Magnesium is ${patient.mg} mg/dL.` : "Magnesium was not entered.";
    add({
      ruleId: "ddi-qt-highrisk",
      key: qtHighIds.slice().sort().join("+"),
      category: "DDI",
      severity: "high",
      drug: qtHigh.map((m) => m.label).join(" + "),
      title: "Two or more high-risk QT (torsades) medicines",
      why: `${qtHigh.map((m) => lineLabel(m)).join("; ")} are each on the CredibleMeds Known Risk of torsades list.${qtOther.length ? ` ${qtOther.map((m) => m.label).join(", ")} also ${qtOther.length > 1 ? "prolong" : "prolongs"} QT (conditional or possible risk).` : ""} ${kBit} ${mgBit}`,
      recommendation: "Review whether one agent can be stopped or replaced. Check a recent ECG/QTc, serum potassium and magnesium, and correct low K/Mg. Watch for bradycardia and for CYP3A4 inhibitors that raise levels of QT drugs (for example clarithromycin, erythromycin, azole antifungals).",
      basis: "CredibleMeds Known Risk of TdP list; additive QT risk.",
    });
  } else if (qt.length >= 2) {
    add({
      ruleId: "ddi-qt",
      key: qt.map((m) => m.drugId).sort().join("+"),
      category: "DDI",
      severity: "moderate",
      drug: qt.map((m) => m.label).join(" + "),
      title: "More than one QT-prolonging medicine",
      why: `${qt.map((m) => lineLabel(m)).join("; ")} each can prolong the QT interval. Together they raise the chance of torsades.${patient.k != null && patient.k < 3.5 ? ` Potassium is ${patient.k}.` : ""}${patient.mg != null && patient.mg < 1.7 ? ` Magnesium is ${patient.mg} mg/dL.` : patient.mg == null ? " Magnesium was not entered." : ""}`,
      recommendation: "Drop one agent if you can. Check a recent ECG/QTc, potassium, and magnesium, and write that in the note.",
      basis: "TCP labs step: QT-prolonging drugs need K, Mg, and an ECG. Additive QT risk is a drug interaction.",
    });
  }

  const antiplatelets = dcMeds.filter((m) => hasClass(m, "antiplatelet") || m.drugId === "aspirin");
  if (antiplatelets.length && orals.length) {
    const bleed = /bleed|gi bleed|hemorrhage|melena|hematemesis/i.test(patient.problems);
    add({
      ruleId: "ddi-antiplatelet",
      key: "antiplatelet",
      category: "DDI",
      severity: bleed ? "high" : "moderate",
      drug: antiplatelets.map((m) => m.label).join(", ") + " + " + orals.map((m) => m.label).join(", "),
      title: bleed ? "Antiplatelet plus anticoagulant after a bleed" : "Antiplatelet plus anticoagulant",
      why: `${antiplatelets.map((m) => lineLabel(m)).join("; ")} is combined with ${orals.map((m) => m.label).join(", ")}. Bleeding risk goes up.${bleed ? " A bleed is on the problem list." : ""} Aspirin 81 mg is sometimes intentional (stent, recent ACS). It is not automatic.`,
      recommendation: "Confirm a current indication for the antiplatelet (stent, recent ACS, stroke). If there is none, stop it. If there is one, name it on the order and the note.",
      basis: "TCP optimize step: duplicate or no-longer-indicated antithrombotic therapy should come off the list. Practice case: aspirin added without an indication raises bleeding risk.",
    });
  }

  // ----- Duplication -----
  const byId = new Map();
  for (const med of dcMeds) {
    const key = med.drugId || med.label.toLowerCase();
    if (!byId.has(key)) byId.set(key, []);
    byId.get(key).push(med);
  }
  for (const [key, meds] of byId) {
    if (meds.length < 2) continue;
    add({
      ruleId: "duplicate-same",
      key,
      category: "Duplication",
      severity: "high",
      drug: meds[0].label,
      title: `${meds[0].label} is listed more than once`,
      why: `${meds.map((m) => lineLabel(m)).join("; ")} is entered more than once.`,
      recommendation: "Keep one order with one sig. Delete the duplicate so the facility does not give both.",
      basis: "TCP checklist: same drug twice.",
    });
  }

  const sleepers = dcMeds.filter(isSleepUse);
  if (sleepers.length >= 2 && !hasStepLanguage(sleepers)) {
    const replaced = rows.filter((r) => r.status === "switched" && r.dcList.some(isSleepUse)).flatMap((r) => r.ptaList);
    const benzo = sleepers.some((m) => hasClass(m, "benzo") || hasClass(m, "zdrug"));
    add({
      ruleId: "duplicate-sleep",
      key: sleepers.map((m) => m.drugId || m.label).sort().join("+"),
      category: "Duplication",
      severity: benzo || (patient.age != null && patient.age >= 65) ? "high" : "moderate",
      drug: sleepers.map((m) => m.label).join(" + "),
      title: "Duplicate PRN sleep therapy, no 1st or 2nd line",
      why: `${sleepers.map((m) => lineLabel(m)).join("; ")} are all written for sleep and none is labeled 1st or 2nd line.${replaced.length ? ` The home sleep medicine (${replaced.map((m) => lineLabel(m)).join("; ")}) was replaced by these.` : ""}${fallContext(patient) ? " Delirium, falls, or dementia is on the problem list, so two sedatives are especially risky." : ""}`,
      recommendation: "Keep one agent, or label which is 1st line and which is 2nd line and when to give it. Remove the extra. A benzodiazepine or Z-drug is a poor first choice at age 65 or older.",
      basis: "TCP checklist and SNF reference: multiple PRN sleep medicines (example: trazodone, temazepam, melatonin) need one agent or an explicit 1st and 2nd line.",
      rank: 1,
    });
  }

  const bowels = dcMeds.filter((m) => hasClass(m, "bowel"));
  if (bowels.length >= 2 && !hasStepLanguage(bowels)) {
    add({
      ruleId: "duplicate-bowel",
      key: bowels.map((m) => m.drugId).sort().join("+"),
      category: "Duplication",
      severity: "moderate",
      drug: bowels.map((m) => m.label).join(" + "),
      title: "More than one bowel medicine, no order of use",
      why: `${bowels.map((m) => lineLabel(m)).join("; ")} are all on the list without a 1st or 2nd line.`,
      recommendation: "Keep a scheduled softener or stimulant if it is needed, and label the PRN (for example senna if no bowel movement in 48 hours). Remove the extras.",
      basis: "SNF reference: multiple constipation medicines (docusate, senna, lactulose, bisacodyl) need one agent or a stated order of use.",
    });
  }

  const acids = dcMeds.filter((m) => hasClass(m, "acid"));
  if (acids.length >= 2 && !hasStepLanguage(acids)) {
    add({
      ruleId: "duplicate-acid",
      key: acids.map((m) => m.drugId).sort().join("+"),
      category: "Duplication",
      severity: "moderate",
      drug: acids.map((m) => m.label).join(" + "),
      title: "Dual acid suppression",
      why: `${acids.map((m) => lineLabel(m)).join("; ")} cover the same problem and no order says which is first.`,
      recommendation: "Keep one acid medicine unless there is a written reason for both (for example a short H2-blocker add-on). Stop hospital stress-ulcer prophylaxis if the indication is gone.",
      basis: "SNF reference: famotidine plus a PPI is duplicate acid-reflux therapy unless one is clearly 1st line.",
    });
  }

  const painPrn = dcMeds.filter((m) => m.prn && (hasClass(m, "analgesic") || hasClass(m, "opioid") || hasClass(m, "nsaid")));
  if (painPrn.length >= 2 && !hasStepLanguage(painPrn)) {
    add({
      ruleId: "duplicate-pain",
      key: painPrn.map((m) => m.drugId || m.label).sort().join("+"),
      category: "Duplication",
      severity: "moderate",
      drug: painPrn.map((m) => m.label).join(" + "),
      title: "More than one PRN pain medicine, no 1st or 2nd line",
      why: `${painPrn.map((m) => lineLabel(m)).join("; ")} can all be given for pain and none is labeled 1st or 2nd line.`,
      recommendation: "Write the order of use. Example: acetaminophen for mild pain first; the opioid for severe pain only if acetaminophen is not enough. Put a pain score on each PRN.",
      basis: "TCP checklist: multiple PRN pain medicines need one agent or a 1st and 2nd line.",
    });
  }

  const bbs = dcMeds.filter((m) => hasClass(m, "beta_blocker"));
  if (bbs.length >= 2) {
    add({
      ruleId: "duplicate-bb",
      key: bbs.map((m) => m.drugId).sort().join("+"),
      category: "Duplication",
      severity: "high",
      drug: bbs.map((m) => m.label).join(" + "),
      title: "Two beta blockers are ordered",
      why: `${bbs.map((m) => lineLabel(m)).join("; ")}. Two beta blockers are duplicate therapy and stack bradycardia and hypotension.`,
      recommendation: "Keep one. If sotalol replaced a heart-failure beta blocker, stop the old beta blocker and do not count sotalol as GDMT.",
      basis: "TCP checklist: same class twice. Training note: a consult that stops one agent must come off the discharge list.",
    });
  }

  // ----- Omissions and commissions -----
  for (const row of rows) {
    if (row.status === "omitted") {
      const med = row.ptaList[0];
      if (!med || med.unparsed || specificOmissionCovers(patient, med)) continue;
      if (hasClass(med, "antiretroviral")) {
        const dcArtMeds = dcMeds.filter((m) => m && !m.unparsed && hasClass(m, "antiretroviral"));
        if (dcArtMeds.length && regimenComplete(dcArtMeds, patient)) continue;
        const dcPartSet = new Set(dcArtMeds.flatMap(artParts));
        if (dcArtMeds.length && artParts(med).every((part) => dcPartSet.has(part))) continue;
      }
      const critical = ["loop", "diuretic", "anticoagulant", "insulin", "anticonvulsant", "immunosuppressant"].some((c) => hasClass(med, c))
        || (hfref && hasClass(med, "evidence_bb"));
      const stopDocumented = critical && !!documentedStopClause(patient, [med]);
      add({
        ruleId: "omission",
        key: med.drugId || med.label,
        category: "Omission",
        severity: critical && !stopDocumented ? "high" : "moderate",
        drug: lineLabel(med),
        title: critical
          ? `${med.label} is not on the discharge list`
          : `${med.label} from the home list is missing`,
        why: `Prior-to-admission ${lineLabel(med)} has no matching discharge order and it was not recorded as a class switch.${hasClass(med, "diuretic") ? " Diuretics are often held in the hospital and then left off by mistake." : ""}${threeWay ? ((row.hospList || []).some((m) => m.held) ? " The hospital list marks it held." : " It is also absent from the hospital list.") : ""} The aid cannot tell a true stop from an omission.`,
        recommendation: hasClass(med, "diuretic")
          ? "Decide resume, hold, or stop from the volume exam and vitals. Write that decision and the reason on the orders. If the stop is intentional, document it so the medicine is not restarted later."
          : "Decide resume, hold, or stop, and write it down. If the omission is clearly intentional, document that so it is not restarted later. You do not have to call only to repeat an intentional stop.",
        basis: "TCP checklist: a prior medicine missing with no documentation, or a manual hold with no plan. SNF reference example: furosemide held in the hospital must be resumed, held, or stopped on purpose.",
        rank: hasClass(med, "diuretic") ? 0 : 3,
      });
    }
    if (row.status === "new" && hasClass(row.dcList[0], "acid")) {
      const med = row.dcList[0];
      const whyText = `${med.raw} ${patient.problems}`;
      if (!/gerd|reflux|ulcer|gi bleed|barrett|h\.?\s*pylori|esophagitis|dyspepsia|stress/i.test(whyText)) {
        add({
          ruleId: "commission-acid",
          key: med.drugId,
          category: "Commission",
          severity: "moderate",
          drug: lineLabel(med),
          title: `${med.label} is new and has no indication`,
          why: `${lineLabel(med)} was not a home medicine and the order does not say why it was started. New acid suppression is often hospital stress-ulcer prophylaxis.`,
          recommendation: "If the indication ended at discharge, remove it from the list. If it should continue, name the indication and, for a PPI, whether a stop date is planned.",
          basis: "TCP commission check: a hospital-only medicine, including stress-ulcer prophylaxis, should come off the AVS.",
        });
      }
    }
  }

  for (const med of dcMeds) {
    if (/\b(discontinued|do not continue|completed course|course completed|last dose already)\b/i.test(med.raw)) {
      add({
        ruleId: "commission-listed",
        key: med.drugId || med.raw.slice(0, 24),
        category: "Commission",
        severity: "high",
        drug: lineLabel(med),
        title: "Discharge list still contains a medicine marked stopped",
        why: `The line says it should not continue: "${med.raw}".`,
        recommendation: "Remove it from the discharge list and the after-visit summary so it is not restarted.",
        basis: "TCP commission check: a medicine that was discontinued or held is still on the list.",
      });
    }
    if (med.drugId === "heparin" && patient.disposition === "home" && (med.route === "subcut" || med.strengthValue != null && med.strengthValue <= 7500)) {
      add({
        ruleId: "commission-heparin",
        key: "heparin",
        category: "Commission",
        severity: "moderate",
        drug: lineLabel(med),
        title: "Subcutaneous heparin on a home discharge",
        why: "Fixed-dose subcutaneous heparin is usually hospital VTE prophylaxis. It is rarely continued at home.",
        recommendation: "Stop it on the discharge list unless a prescriber has a specific outpatient plan and a stop date.",
        basis: "TCP commission check: hospital-only prophylaxis should not remain on the AVS.",
      });
    }
  }

  // ----- Unclear sig, duration, SNF -----
  for (const med of dc) {
    if (med.unparsed) {
      add({
        ruleId: "unparsed",
        key: med.raw.slice(0, 40),
        category: "Unclear sig",
        severity: "moderate",
        drug: med.raw,
        title: "This line could not be read as a medication",
        why: `"${med.raw}" did not match a drug and a dose. It is still on the list, so it is not being checked for class, renal dose, or duplicates.`,
        recommendation: "Rewrite it as drug, strength, route, frequency, and indication. One medicine per line.",
        basis: "TCP unclear-sig check: an order the next person cannot follow is not a completed reconciliation.",
      });
      continue;
    }

    const steroidTaper = hasClass(med, "steroid") && (med.taper || med.asDirected || (med.strengthValue != null && med.strengthValue >= 20 && !med.durationDays && isScheduledDaily(med)));
    if (steroidTaper && !hasExplicitTaper(med) && !physiologicHydrocortisone(med)) {
      rangeHandled.add(med);
      add({
        ruleId: "steroid-taper",
        key: med.drugId || med.raw.slice(0, 24),
        category: "Unclear sig",
        categories: ["Unclear sig", "Duration"],
        severity: snf || med.asDirected ? "high" : "moderate",
        drug: lineLabel(med),
        title: med.asDirected || med.taper
          ? "Steroid taper is 'as directed' or has no schedule"
          : "Higher-dose steroid has no stop date",
        why: `${med.raw} cannot be followed as a taper. ${med.asDirected ? "'As directed' does not tell anyone the dose for each day or the stop date." : "A steroid burst or taper needs the dose, the days, and the stop date."} ${snf ? "A SNF will transcribe the words that are written and will not guess." : ""}`,
        recommendation: "Write every step (dose, route, frequency, number of days) and the calendar stop date. Example shape: 40 mg daily for 3 days, then 20 mg daily for 3 days, then stop on a named date. Do not leave 'take as directed' on a SNF order.",
        basis: "TCP guide: no start or stop on a steroid taper, and no 'as directed' orders. SNF reference: 'use as directed' is not an acceptable sig. Do not leave 'as directed' on a SNF discharge.",
        rank: 1,
      });
    } else if (med.asDirected && !hasClass(med, "insulin")) {
      add({
        ruleId: "as-directed",
        key: med.drugId || med.raw.slice(0, 24),
        category: "Unclear sig",
        severity: snf ? "high" : "moderate",
        drug: lineLabel(med),
        title: "Directions say 'as directed'",
        why: `"${med.raw}" tells the next clinician to follow instructions that are not in the order.`,
        recommendation: "Replace 'as directed' with a dose, route, frequency, and site or indication.",
        basis: "TCP unclear-sig examples: 'as directed' and 'affected area' are not discharge orders. SNF discharges must not keep 'as directed.'",
      });
    }

    if (hasClass(med, "insulin") && (med.asDirected || med.slidingScale || /sliding scale|\bssi\b|use as directed/i.test(med.raw)) && !explicitInsulinScale(med)) {
      add({
        ruleId: "insulin-scale",
        key: med.drugId || "insulin",
        category: "Unclear sig",
        severity: snf ? "high" : "moderate",
        drug: lineLabel(med),
        title: hasClass(med, "basal_insulin") && !med.slidingScale ? "Basal insulin dose is not written out" : "Insulin scale is not written out",
        why: hasClass(med, "basal_insulin") && !med.slidingScale
          ? `${med.raw} has no units or time of day. "Use as directed" is not an order.${(rows.flatMap((row) => row.ptaList || []).find((item) => item.drugId === med.drugId) || {}).raw ? ` Home dose: ${(rows.flatMap((row) => row.ptaList || []).find((item) => item.drugId === med.drugId)).raw}.` : ""}`
          : `${med.raw} does not list glucose ranges and the units to give. "Use as directed" and "sliding scale" are not orders.`,
        recommendation: "Write the standing dose and, if a correction scale is truly needed, each glucose range and the units. Include timing (with meals, at bedtime) and what to do for hypoglycemia.",
        basis: "SNF reference: an insulin sliding scale must be spelled out in the sig. 'Use as directed by physician' is an unclear sig.",
      });
    }

    if ((med.topical || med.affectedArea) && !["ophth", "otic", "nasal", "inh", "po", "iv", "subcut"].includes(med.route)) {
      if (med.affectedArea || !med.hasSite || !med.frequencyCode) {
        add({
          ruleId: "topical-site",
          key: med.drugId || med.raw.slice(0, 24),
          category: "Unclear sig",
          severity: snf ? "high" : "moderate",
          drug: lineLabel(med),
          title: "Topical order is missing a site or a frequency",
          why: `${med.raw} ${med.affectedArea ? "says 'affected area', which is not a site." : "does not name where to put it or how often."}`,
          recommendation: "Name the body site, how often, how long, and the indication (rash, wound, pain).",
          basis: "SNF reference: topicals must name the area, the frequency, and the duration. 'Affected area' and 'use as directed' are not acceptable.",
        });
      }
    }

    const ranged = med.formRange || med.strengthRange || med.frequencyRange;
    const diureticCovered = (chf || hfref) && hasClass(med, "loop") && (med.formRange || med.frequencyRange || med.prn || med.strengthRange);
    if (ranged && !diureticCovered && !steroidTaper) {
      const bits = [];
      if (med.formRange) bits.push(`${med.formRange.min}–${med.formRange.max} ${med.formRange.unit}s`);
      if (med.strengthRange) bits.push(med.strengthText);
      if (med.frequencyRange) bits.push(med.frequencyText);
      add({
        ruleId: "range-order",
        key: med.drugId || med.raw.slice(0, 32),
        category: "Unclear sig",
        severity: snf ? "high" : "moderate",
        drug: lineLabel(med),
        title: "Range or titratable order",
        why: `${med.raw} contains a range (${bits.join("; ")}). The person giving the dose cannot tell which one you mean.`,
        recommendation: "Replace the range with one dose and one interval. If pain severity changes the dose, write two separate PRN orders (mild versus severe), not '1–2 tablets.' For a titration (nortriptyline, gabapentin), write the current dose only.",
        basis: "SNF reference: range orders such as 1–2 tablets or every 6–8 hours are not acceptable. TCP unclear-sig check names the same examples.",
      });
    }

    if (med.prn && !med.indication) {
      add({
        ruleId: "prn-indication",
        key: `${med.drugId || med.label}|prn`,
        category: "Unclear sig",
        severity: snf ? "high" : "moderate",
        drug: lineLabel(med),
        title: "PRN order has no indication",
        why: `${med.raw} says PRN and does not say what symptom it is for.`,
        recommendation: "Add the indication. For pain, add the severity. For acetaminophen, say fever above a number or mild pain, not a bare PRN.",
        basis: "SNF reference: every PRN needs an indication. Acetaminophen PRN needs fever or pain parameters. TCP unclear-sig check: PRN with no indication.",
      });
    } else if (med.prn && /pain/i.test(`${med.indication} ${med.raw}`) && !/\b(mild|moderate|severe|breakthrough)\b/i.test(`${med.indication} ${med.raw}`) && !/\b[1-9]\s*[-–]\s*(?:10|[0-9])\b/.test(med.raw)) {
      add({
        ruleId: "pain-scale",
        key: `${med.drugId || med.label}|pain`,
        category: "Unclear sig",
        severity: snf ? "high" : "moderate",
        drug: lineLabel(med),
        title: "PRN pain order has no severity",
        why: `${med.raw} says pain but not mild, moderate, severe, or a pain score. Two pain medicines cannot be sequenced if neither has a level.`,
        recommendation: "State the level. Example: mild pain (score 1–3), moderate pain (4–6), or severe pain (7–10). Name which medicine is first.",
        basis: "SNF reference: PRN pain orders need a severity (mild 1–3, moderate 4–6, severe 7–9, or breakthrough). TCP unclear-sig check includes pain severity.",
      });
    }

    if ((hasClass(med, "antibiotic") || hasClass(med, "antifungal") || hasClass(med, "antiviral")) && !infectionWords(med.raw) && !infectionWords(med.indication) && !infectionWords(patient.problems)) {
      add({
        ruleId: "abx-indication",
        key: med.drugId || med.label,
        category: "Unclear sig",
        severity: "moderate",
        drug: lineLabel(med),
        title: "Anti-infective has no indication on the order",
        why: `${lineLabel(med)} does not name the infection. A problem on the hospital list does not travel as the sig.${med.drugId === "cephalexin" && /pneumonia|\bcap\b/i.test(patient.problems) ? " Pneumonia is on the problem list, and cephalexin is not reliable treatment for typical community-acquired pneumonia." : ""}`,
        recommendation: "Write the indication on the order (for example UTI, cellulitis, prophylaxis) or stop the drug if the course is finished or the drug does not fit the infection.",
        basis: hasClass(med, "antiviral")
          ? "An antiviral still needs the indication on the order (for example shingles or genital herpes). It is not an antibiotic."
          : "The order needs the infection or indication written on it. Example: sulfamethoxazole/trimethoprim for 5 days for a UTI.",
      });
    }

    const courseClosed = !!(med.calendarEnd || med.untilText || med.durationDays || med.durationDoses === 1);
    const ptaSame = rows.flatMap((row) => row.ptaList || []).find((item) => item.drugId && item.drugId === med.drugId && (item.strengthValue == null || med.strengthValue == null || item.strengthValue === med.strengthValue) && (item.frequencyCode || "") === (med.frequencyCode || ""));
    const prophylaxis = /prophylax|\bppx\b/i.test(`${med.raw} ${med.indication}`) || (!!ptaSame && !ptaSame.durationDays);
    const calendarClosed = !!(med.calendarEnd || med.untilText || med.durationDoses === 1);
    const timeSensitiveAbx = !calendarClosed && (hasClass(med, "antibiotic") || hasClass(med, "antifungal") || hasClass(med, "antiviral")) && !prophylaxis;
    if (timeSensitiveAbx && !(med.calendarStart && med.calendarEnd)) {
      add({
        ruleId: "duration-abx",
        key: med.drugId || med.label,
        category: "Duration",
        severity: med.durationDays && snf ? "high" : "moderate",
        drug: lineLabel(med),
        title: med.durationDays
          ? `${hasClass(med, "antiviral") ? "Antiviral" : hasClass(med, "antifungal") ? "Antifungal" : "Antibiotic"} duration has no calendar start and stop`
          : `${hasClass(med, "antiviral") ? "Antiviral" : hasClass(med, "antifungal") ? "Antifungal" : "Antibiotic"} has no duration`,
        why: med.durationDays
          ? `${lineLabel(med)} says ${med.durationText}, but not the calendar start and stop. If discharge slipped, the facility will give a full new course or stop too early.`
          : `${lineLabel(med)} has no stop date.`,
        recommendation: med.durationDays
          ? `Add the calendar start and the last dose date. If the course already started, calculate the remaining days (a ${med.durationDays}-day course ends on day ${med.durationDays}, counting the start date as day 1) and do not restart the clock at discharge.`
          : "Add a calendar start and stop, or a day count plus those dates.",
        basis: "TCP guide: antibiotics need an exact end date, and the remaining days must be recalculated if discharge was delayed. SNF reference: 'for 7 days' without a start date shortens or lengthens therapy.",
        calc: med.durationDays ? { days: med.durationDays, label: med.label } : null,
      });
    }

    if (hasClass(med, "steroid") && med.durationDays && !med.calendarEnd && hasExplicitTaper(med)) {
      add({
        ruleId: "duration-steroid-dates",
        key: med.drugId,
        category: "Duration",
        severity: snf ? "high" : "moderate",
        drug: lineLabel(med),
        title: "Steroid course needs calendar dates",
        why: `${lineLabel(med)} has a length but not a calendar stop date.`,
        recommendation: "Write the last dose date. Recount remaining days if the taper started before discharge.",
        basis: "TCP guide: steroid tapers need an exact end date.",
        calc: { days: med.durationDays, label: med.label },
      });
    }

    if (med.drugId === "rivaroxaban" && med.strengthValue === 15 && med.frequencyCode === "bid" && med.durationDays == null && !med.calendarEnd) {
      add({
        ruleId: "doac-load",
        key: "rivaroxaban-load",
        category: "Duration",
        severity: snf ? "high" : "moderate",
        drug: lineLabel(med),
        title: "Rivaroxaban 15 mg BID needs a 21-day stop",
        why: "The VTE lead-in is 15 mg BID for 21 days, then 20 mg daily. No end is written.",
        recommendation: "Add the calendar day the dose changes to 20 mg daily with food.",
        basis: "Per labeling — Xarelto VTE lead-in is 15 mg twice daily for 21 days. TCP guide: anticoagulant loading needs an end date.",
        calc: { days: 21, label: "Rivaroxaban 15 mg BID lead-in" },
      });
    }

    if ((med.drugId === "enoxaparin" || med.drugId === "dalteparin" || med.drugId === "fondaparinux") && !med.durationDays && !med.calendarEnd && !med.untilText) {
      add({
        ruleId: "duration-injectable-ac",
        key: med.drugId,
        category: "Duration",
        severity: snf ? "high" : "moderate",
        drug: lineLabel(med),
        title: `${med.label} has no stop date`,
        why: `${lineLabel(med)} can be prophylaxis, treatment, or a bridge. None of those is open-ended on a discharge list.`,
        recommendation: patient.disposition === "home"
          ? "Add a stop date. Hospital VTE prophylaxis should usually stop at discharge; orthopedic prophylaxis needs a defined length (often 14–35 days) written as dates."
          : "Add a calendar start and stop, or an explicit bridge stop. The facility will keep giving it until the order says to stop.",
        basis: "TCP guide and SNF reference: anticoagulants with a defined course need start and end dates.",
      });
    }

    if (med.drugId === "warfarin") {
      const text = blob(patient, med);
      const missing = [];
      if (!/afib|atrial fib|a\.?\s*fib|vte|\bdvt\b|\bpe\b|pulmonary embol|mechanical|valve|thrombus|embolus|antiphospholipid|hypercoagul/i.test(text)) missing.push("indication");
      if (!/inr\s*(goal|target|range)|target\s*inr|goal\s*(?:inr|range)|inr\s*\d(?:\.\d)?\s*(?:-|to)\s*\d|\b2\s*(?:-|to)\s*3\b|\b2\.5\s*(?:-|to)\s*3\.5\b/i.test(text)) missing.push("INR goal");
      if (!/next\s*(?:pt|inr|draw|lab)|pt\s*\/\s*inr|check\s*inr|inr\s*(?:on|tomorrow|monday|tuesday|wednesday|thursday|friday)|draw\s*(?:on|tomorrow|monday|tuesday|wednesday|thursday|friday)/i.test(text)) missing.push("next PT/INR");
      if (!/anticoag(?:ulation)?\s+clinic|coumadin clinic|warfarin clinic/i.test(text)) missing.push("who manages the dose (anticoagulation clinic or the SNF clinician)");
      const from = rows.filter((r) => r.status === "switched" && r.dcList.includes(med)).flatMap((r) => r.ptaList);
      if (missing.length || weekendWords(text)) {
        add({
          ruleId: "warfarin-plan",
          key: "warfarin",
          category: "Monitor",
          actionType: "MONITOR",
          severity: "high",
          drug: lineLabel(med),
          title: "Warfarin plan is incomplete",
          why: `${from.length ? `Warfarin replaces ${from.map((m) => lineLabel(m)).join("; ")}. ` : ""}${missing.length ? `The order is missing: ${missing.join(", ")}.` : "A draw is aimed at the weekend."} ${patient.inr != null ? `The INR entered in this review is ${patient.inr}.` : "No INR was entered in this review."} ${weekendWords(text) ? "A weekend draw is named, and weekend labs are a poor default." : ""} A problem-list diagnosis does not replace instructions on the order.`,
          recommendation: `Add the indication, the INR goal (often 2–3), the last INR${patient.inr != null ? ` (${patient.inr})` : ""}, the next PT/INR on a weekday, and who adjusts the dose. ${from.length ? "State when the previous anticoagulant was stopped so doses are not overlapped." : ""}`,
          basis: "SNF reference and TCP guide: warfarin needs an indication, INR goal, last INR, next draw, and anticoagulation clinic or a named manager. Avoid weekend lab draws when you can.",
          rank: 0,
        });
      }
    }

    // v119: inhaled or eye aminoglycosides need no levels; vancomycin with no route gets the route question first.
    if ((hasClass(med, "vanco") && vancoLooksIv(med)) || (hasClass(med, "aminoglycoside") && !["inh", "ophth", "otic", "topical"].includes(med.route))) {
      const text = blob(patient, med);
      const hasTarget = /trough|auc|goal\s*\d|15\s*-\s*20|10\s*-\s*15|target\s*(?:level|trough)/i.test(text);
      const hasNext = /next\s*(?:level|trough|draw)|draw\s+on|repeat\s+(?:level|trough)|level\s+on\s+(?:mon|tue|wed|thu|fri)/i.test(text);
      // v119: weekly kidney function and CBC for patients leaving on IV vancomycin or an aminoglycoside (SNF or home infusion).
      const offsite = snf || /\b(?:opat|home infusion|home iv|picc)\b/i.test(text);
      const hasLabs = /\b(?:scr|creatinine|bmp|cmp|chem\s*7|renal (?:function|panel)|cbc)\b/i.test(text);
      const needLabs = offsite && !hasLabs;
      if (!hasTarget || !hasNext || weekendWords(text) || needLabs) {
        add({
          ruleId: "trough-plan",
          key: med.drugId,
          category: "Monitor",
          actionType: "MONITOR",
          categories: snf ? ["Unclear sig", "SNF requirement"] : ["Unclear sig"],
          severity: snf ? "high" : "moderate",
          drug: lineLabel(med),
          title: "Trough target or next level is missing",
          why: `${med.label} is managed to a level. ${!hasTarget ? "No target trough or AUC is written. " : ""}${!hasNext ? "No next draw time is written. " : ""}${needLabs ? "No weekly SCr/BMP and CBC order is written. " : ""}${weekendWords(text) ? "The draw mentions a weekend. " : ""}SNF labs are more reliable Monday through Friday.`,
          recommendation: "Write the target (AUC 400–600 or trough), the next draw date and time on a weekday, weekly SCr/BMP and CBC, and an instruction to call the SNF physician if a result is outside the range.",
          basis: "SNF reference: vancomycin and aminoglycosides need a target and the time of the next draw. Avoid weekend levels when possible. IDSA OPAT guideline: weekly CBC and BMP during IV vancomycin or aminoglycosides.",
        });
      }
    }

    const bucket = cmsBucket(med);
    if (snf && bucket) {
      const text = blob(patient, med);
      const missing = [];
      if (!/consent/i.test(text)) missing.push("informed consent on the discharge file");
      const hasDiagnosis = /depression|mdd|gad|generalized anxiety|bipolar|schizophren|insomnia|delirium|dementia|ptsd|\bocd\b|mania|panic|seizure|epilepsy|neuropath|agitation|psychosis/i.test(text);
      const hasSymptom = med.indication || /agitation|insomnia|anxiety|sleep|yelling|pacing|restless|delusion|hallucin|aggress|sundown|spasm|behavior/i.test(text);
      if (!hasDiagnosis) missing.push("diagnosis on the order");
      if (!hasSymptom) missing.push("target behavior or symptom");
      const prnLimit = med.prn && (med.durationDays == null || med.durationDays > 14) && !med.calendarEnd;
      if (prnLimit) missing.push("a PRN end date within 14 days");
      if (missing.length) {
        const soft = bucket === "cns";
        add({
          ruleId: "snf-psych",
          key: med.drugId || med.label,
          category: prnLimit ? "Duration" : "SNF requirement",
          categories: prnLimit ? ["Duration", "SNF requirement"] : ["SNF requirement"],
          severity: soft ? "moderate" : "high",
          drug: lineLabel(med),
          title: soft
            ? `${med.label} may count as a SNF psychotropic`
            : `${med.label} is a SNF psychotropic and the order is incomplete`,
          why: `${med.label} falls in the CMS psychotropic list as ${cmsLabel(bucket)}. ${soft ? "Category (v) is broader than antipsychotics and antidepressants (anticonvulsants, muscle relaxants, antihistamines, herbals). Confirm it applies. " : ""}Missing: ${missing.join("; ")}.${bucket === "antipsychotic" && med.prn ? " A PRN antipsychotic cannot be renewed unless the prescriber re-evaluates the resident." : ""}`,
          recommendation: `Put ${missing.join("; ")} on the discharge file before the facility gives the drug. ${med.prn ? "PRN psychotropics are limited to 14 days." : "Scheduled psychotropics still need consent, a diagnosis, and the target symptom."} ${soft ? "If this drug is for pain, seizures, or spasticity, write that indication so it is not treated as a behavioral medicine by mistake." : ""}`,
          basis: "CMS §483.45 and the SNF reference: psychotropics need informed consent, a documented diagnosis, and a behavioral symptom. PRN psychotropics stop at 14 days. PRN antipsychotics are not renewed without a new evaluation. Classes: anti-psychotic, anti-depressant, anti-anxiety, hypnotic, and selected CNS-active drugs.",
        });
      }
    }

    const oneTime = med.durationDoses === 1 || /\bx\s*1\b(?!\s*d)|\bsingle dose\b|\bonce\b(?!\s+daily)/i.test(med.raw);
    const supply = /\b(spacers?|holding chambers?|nebulizers?|lancets?|test strips?|glucometers?|syringes?|pen needles?|needles?|wheelchairs?|walkers?|canes?|cpap|bipap|oxygen|cannulas?|dressings?|gauze|gloves|wipes|sharps|dexcom|libre|sensors?|pump supplies|inhaler devices?)\b/i.test(med.raw);
    if (!med.unparsed && med.strengthValue != null && !med.frequencyCode && !med.asDirected && !med.prn && !med.held && !med.slidingScale && !oneTime && !supply) {
      add({
        ruleId: "freq-unparsed",
        key: med.drugId || med.label,
        category: "Unclear sig",
        severity: "moderate",
        drug: lineLabel(med),
        title: "Frequency not recognized: check dose math",
        why: `${lineLabel(med)} has a strength, and no frequency could be read for the dose math.`,
        recommendation: "CLARIFY the frequency before using this line for a daily dose.",
        basis: "A daily-dose check needs a frequency the parser recognizes. A missing frequency is not guessed.",
      });
    }

    // Acetaminophen ceiling
    // v114: grams count as mg, and a tablet range ("1-2 tabs") counts at its top.
    const apapUnits = med.formRange && med.formRange.max ? med.formRange.max : 1;
    const apapBase = med.drugId === "acetaminophen" ? (med.strengthUnit === "g" && med.strengthValue != null ? med.strengthValue * 1000 : med.strengthValue) : med.apapMg;
    const apapPerDose = apapBase != null ? apapBase * apapUnits : null;
    if (apapPerDose && med.dosesPerDay) {
      const max = apapPerDose * med.dosesPerDay;
      const cap = patient.age != null && patient.age >= 65 ? 3000 : 4000;
      if (max > cap) {
        add({
          ruleId: "apap-max",
          key: med.drugId || "apap",
          category: "Dose adjustment",
          severity: "moderate",
          drug: lineLabel(med),
          title: "Acetaminophen can exceed a safe daily maximum",
          why: `${lineLabel(med)} is ${apapPerDose} mg and can be given ${med.dosesPerDay} times in 24 hours if every interval is used (${Math.round(max)} mg). The review cap used here is ${cap} mg/day${patient.age >= 65 ? " because age is 65 or older" : ""}.`,
          recommendation: `Write a maximum daily dose (do not exceed ${cap} mg from every source, including combination opioids) on the order.`,
          basis: "Per labeling — acetaminophen maximum is 4 g/day from all sources; many older-adult regimens cap it at 3 g/day.",
        });
      }
    }

    // Adherence supplies
    const adherenceClass = hasClass(med, "statin") || hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "arni") || hasClass(med, "diabetes_noninsulin");
    const shortCourse = (med.durationDays && med.durationDays < 30) || hasClass(med, "antibiotic") || hasClass(med, "antifungal") || hasClass(med, "steroid");
    if (!snf && adherenceClass && !hasClass(med, "insulin") && !shortCourse && !/\b(90|100)\s*-?\s*day\b/i.test(med.raw)) {
      const kind = hasClass(med, "statin") ? "statin" : hasClass(med, "acei") ? "ACE inhibitor" : hasClass(med, "arb") ? "ARB" : hasClass(med, "arni") ? "ARNI" : "non-insulin diabetes medicine";
      add({
        ruleId: "adherence-100",
        key: med.drugId || med.label,
        category: "Adherence",
        severity: "info",
        drug: med.label,
        title: "Consider a 100-day supply",
        why: `${med.label} is a ${kind}. The order does not already say 90 or 100 days. This note is for home discharge, not a SNF stay.`,
        recommendation: "If the medicine is chronic and the patient's coverage allows it, a 90- or 100-day supply can be sent. Do not use that supply for a short course.",
        basis: "Home-discharge adherence note for a statin, ACE inhibitor, ARB, ARNI, or non-insulin diabetes medicine. Skipped when the disposition is a SNF.",
      });
    }
  }

  // CHF diuretic and GDMT
  if (chf || hfref) {
    const loops = dcMeds.filter((m) => hasClass(m, "loop"));
    const omittedLoop = rows.some((r) => r.status === "omitted" && r.ptaList.some((m) => hasClass(m, "loop")));
    if (!loops.length && !omittedLoop && !hfAsymptomatic(patient) && !hfLoopGap(patient, pta.filter((m) => !m.unparsed), dcMeds)) {
      add({
        ruleId: "chf-no-loop",
        key: "loop",
        category: "Omission",
        severity: "moderate",
        drug: "Loop diuretic",
        title: "Heart failure discharge has no loop diuretic",
        why: "CHF is part of this review and no loop diuretic is on the discharge list.",
        recommendation: "Confirm the patient is euvolemic and that omitting a diuretic is intentional. If they still need one, write one daily dose.",
        basis: "TCP CHF box: the diuretic should be one clear daily dose. Absence may be correct, but it has to be a decision.",
      });
    }
    for (const med of loops) {
      if (med.formRange || med.frequencyRange || med.strengthRange || med.prn) {
        rangeHandled.add(med);
        add({
          ruleId: "chf-diuretic",
          key: med.drugId,
          category: "Unclear sig",
          severity: "high",
          drug: lineLabel(med),
          title: "Diuretic is a range or a PRN, not one daily dose",
          why: `${med.raw} is not one clear daily dose. ${med.formRange ? `The sig gives ${med.formRange.min}–${med.formRange.max} tablets. ` : ""}${med.prn ? "It is PRN. " : ""}Heart-failure diuretics need a standing dose the patient or the facility can follow.`,
          recommendation: "Write one daily dose (for example furosemide 40 mg once daily). If the prescriber wants flexibility, add a separate instruction tied to weight or symptoms — not '1–2 tablets PRN.'",
          suggestedSig: med.strengthText ? `${med.strengthText} once daily` : "one scheduled daily dose",
          basis: "TCP CHF box: one clear daily diuretic dose, not '1–2 tabs PRN.' SNF reference: range orders are not acceptable.",
          rank: 1,
        });
      }
    }

    if (!hfref && chf && patient.ef == null && !hfrefFromText(patient.problems)) {
      add({
        ruleId: "gdmt-need-ef",
        key: "ef",
        category: "Optimization",
        severity: "info",
        drug: "Ejection fraction",
        title: "CHF is on, but EF is blank",
        why: "The four-pillar check applies to HFrEF, which is EF under 40%. This review cannot tell HFrEF from HFpEF without an EF or a problem that states it.",
        recommendation: "Enter the EF from the echo. If EF is under 40%, re-check the four GDMT classes. NSAID and diuretic checks still ran because CHF was selected.",
        basis: "TCP CHF box: HFrEF means EF < 40%.",
      });
    }

    if (patient.sbp != null && patient.sbp <= 100 && (arni.length || acei.length || dcMeds.some((m) => hasClass(m, "evidence_bb")))) {
      add({
        ruleId: "chf-sbp",
        key: "sbp",
        category: "Optimization",
        severity: "moderate",
        drug: `SBP ${patient.sbp}`,
        title: "Blood pressure is soft for new or ongoing GDMT",
        why: `Systolic blood pressure is ${patient.sbp}${patient.dbp != null ? "/" + patient.dbp : ""}. A RAS agent or evidence-based beta blocker is on the list.`,
        recommendation: "Confirm the prescriber still wants the new or higher heart-failure medicine at this blood pressure. Counsel the patient on dizziness and falls, and name the follow-up.",
        basis: "TCP labs and vitals: blood pressure for antihypertensives. Training cases flag a soft blood pressure when GDMT is started.",
      });
    }
  }

  if (patient.age != null && patient.age >= 65) {
    for (const med of dcMeds) {
      if (!hasClass(med, "beers")) continue;
      if (isSleepUse(med) && sleepers.length >= 2 && (hasClass(med, "benzo") || hasClass(med, "zdrug") || hasClass(med, "hypnotic"))) {
        // The duplicate-sleep flag already tells the prescriber to drop the extra sedative.
      }
      let detail = "This medicine is on the AGS Beers list of drugs to avoid or use with caution in adults 65 and older.";
      if (hasClass(med, "benzo")) detail = "Benzodiazepines are on the Beers list because of falls, delirium, and fractures. They are a poor sleep or anxiety plan in older adults.";
      else if (hasClass(med, "zdrug")) detail = "Z-drugs are on the Beers list (falls, delirium, next-day impairment).";
      else if (hasClass(med, "muscle_relaxant")) detail = "Muscle relaxants are on the Beers list in older adults (sedation, falls, anticholinergic effects) and usually need a short stop date.";
      else if (hasClass(med, "antihistamine")) detail = "Strong anticholinergic antihistamines are on the Beers list (confusion, constipation, urinary retention, falls).";
      else if (hasClass(med, "antipsychotic")) detail = "Antipsychotics are on the Beers list in older adults unless a specific diagnosis (schizophrenia, bipolar, or a short course for true harm) justifies them.";
      else if (med.drugId === "terazosin" || med.drugId === "doxazosin" || med.drugId === "prazosin") detail = "Beers lists nonselective alpha-1 blockers as antihypertensives to avoid in older adults (orthostatic hypotension, falls). Fine for BPH if blood pressure and orthostatics are checked.";
      else if (med.drugId === "scopolamine") detail = "Scopolamine is a strong anticholinergic on the Beers list (confusion, urinary retention, constipation).";
      else if (med.drugId === "glyburide") detail = "Glyburide is on the Beers list because hypoglycemia can be prolonged.";
      else if (hasClass(med, "tca")) detail = "This tricyclic is on the Beers list (anticholinergic effects, orthostasis, falls).";
      else if (med.drugId === "nifedipine") detail = "Immediate-release nifedipine is on the Beers list. If this is an extended-release product, the sig should say XL or ER.";
      else if (med.drugId === "metoclopramide") detail = "Beers lists metoclopramide as a drug to avoid in older adults unless gastroparesis is documented. The usual older-adult ceiling is 5 mg three times daily, about 15 mg/day.";
      else if (hasClass(med, "nsaid") && hasClass(med, "beers")) detail = "This NSAID is one the Beers Criteria say to avoid, especially for chronic use.";
      add({
        ruleId: "beers",
        key: med.drugId || med.label,
        category: "Optimization",
        severity: (patient.age >= 75 || fallContext(patient)) && (hasClass(med, "benzo") || hasClass(med, "zdrug") || hasClass(med, "muscle_relaxant") || med.drugId === "diphenhydramine") ? "high" : "moderate",
        drug: lineLabel(med),
        title: `${med.label} is high-risk at age ${patient.age}`,
        why: detail + (fallContext(patient) ? " The problem list also mentions delirium, falls, or dementia." : ""),
        recommendation: (() => {
          const step = beersPlan(med, patient);
          return `Deprescribe unless there is a compelling indication. ${step.plan} ${step.taper} If it stays, write the indication, a stop date for acute use, and fall precautions.`;
        })(),
        brief: `${med.label}: ${beersPlan(med, patient).taper}`,
        basis: "2023 AGS Beers Criteria for potentially inappropriate medication use in older adults; deprescribing.org benzodiazepine and antipsychotic algorithms; CMS F758 gradual dose reduction for SNF psychotropics. TCP optimize step: look for Beers medicines.",
      });
    }
  } else if (patient.age == null && dcMeds.some((m) => hasClass(m, "beers"))) {
    add({
      ruleId: "beers-need-age",
      key: "age",
      category: "Optimization",
      severity: "info",
      drug: "Age",
      title: "Age is blank, so Beers checks did not run",
      why: "A medicine that is often high-risk after age 65 is on the list, and age was not entered.",
      recommendation: "Enter the age. Beers high-risk checks run at 65 and older.",
      basis: "AGS Beers Criteria apply at age 65 and older. TCP optimize step names Beers medicines.",
    });
  }

  if (patient.weightKg != null && (patient.weightKg >= 150 || patient.weightKg < 35)) {
    add({
      ruleId: "crcl-implausible",
      key: "weight",
      category: "Dose adjustment",
      severity: "moderate",
      drug: "Weight",
      title: `Weight ${patient.weightKg} kg looks implausible for this calculator`,
      why: "Cockcroft-Gault uses the weight as entered. Values under 35 kg or 150 kg and above are often a unit error (pounds) or a bad entry.",
      recommendation: "Confirm the weight in kilograms before you trust the CrCl.",
      basis: "A discharge CrCl warning for an entry under 35 kg or 150 kg and above. It does not change the formula.",
    });
  }
  if (patient.scr != null && (patient.scr < 0.3 || patient.scr > 12)) {
    add({
      ruleId: "crcl-implausible",
      key: "scr",
      category: "Dose adjustment",
      severity: "moderate",
      drug: "SCr",
      title: `SCr ${patient.scr} mg/dL looks implausible`,
      why: "A serum creatinine under 0.3 or over 12 mg/dL will distort Cockcroft-Gault. Check the units and the latest lab.",
      recommendation: "Confirm the creatinine before you use the CrCl.",
      basis: "A data check, not a dosing rule. Creatinine outside 0.3–12 mg/dL is treated as an entry to verify.",
    });
  }
  applyExtraRules({ add, patient, dcMeds, crcl, rows });
  applyV58Rules({
    add,
    patient,
    pta,
    dc: dcMeds,
    crcl,
    design: input.design === "ob" || input.design === "sg" ? input.design : "",
  });
  applyProblemRules({ add, patient, pta: pta.filter((med) => !med.unparsed), dc: dcMeds });
  applyGuidelineRules({ add, patient, pta, dc, crcl });
  if (threeWay) addThreeWay(add, { rows, patient, crcl, chf });
  applyV80Rules({ add, patient, pta: pta.filter((med) => !med.unparsed), dc: dcMeds, rows, crcl, snf, flags });
  applyWorkflowRules({ add, patient, pta: pta.filter((med) => !med.unparsed), dc: dcMeds });
  applyV83Rules({ add, patient, pta: pta.filter((med) => !med.unparsed), dc: dcMeds, hosp: hosp.filter((med) => !med.unparsed), rows, crcl, snf, flags });
  applyV84Rules({ add, patient, pta: pta.filter((med) => !med.unparsed), dc: dcMeds, crcl, snf });
  applyV85Rules({ add, patient, pta: pta.filter((med) => !med.unparsed), dc: dcMeds, crcl, snf });
  applyV88DrugRules({ add, patient, pta: pta.filter((med) => !med.unparsed), dc: dcMeds, crcl });
  applyV88Allergy({ add, patient, dc: dcMeds, flags });
  applyV88MaxDose({ add, patient, dc: dcMeds, crcl, flags });
  applyV89Rules({ add, patient, dc: dcMeds, snf, flags });
  applyV112Renal({ add, pta: pta.filter((med) => !med.unparsed), dc: dcMeds, crcl });
  applyV119Abx({ add, patient, dc: dcMeds, crcl });
  applyV120Abx({ add, patient, dc: dcMeds, crcl });
  // v110: when CrCl is under 60, one reminder lists every kidney-cleared discharge medicine that no other flag covers yet.
  if (crcl != null && crcl < 60) {
    const covered = new Set(flags.filter((flag) => /^renal-|apixaban|dose-max|max-dose|metformin|doac/i.test(String(flag.ruleId))).flatMap((flag) => String(flag.key || "").split("+")));
    const seen = new Set();
    const items = dcMeds.filter((med) => {
      const note = RENAL_NOTES[med.drugId];
      // Drugs with their own kidney dose check (rule: true) or a kidney dose table were already checked; list the rest.
      // v114: "checked" means a rule or a max-dose kidney band really runs (a kidney table in the note alone is not applied).
      const checked = note && (note.rule === true || (MAX_DOSE[med.drugId] && (MAX_DOSE[med.drugId].renal || []).length));
      if (!note || checked || covered.has(med.drugId) || seen.has(med.drugId)) return false;
      seen.add(med.drugId);
      return true;
    });
    if (items.length) {
      add({
        ruleId: "renal-review-60",
        key: items.map((med) => med.drugId).join("+"),
        category: "Dose adjustment",
        severity: "moderate",
        drug: items.map((med) => med.label).join(", "),
        title: `CrCl ${crcl}: confirm the dose of ${items.length} kidney-cleared medicine${items.length === 1 ? "" : "s"}`,
        why: `CrCl is under 60 mL/min. These discharge medicines are cleared by the kidney and have no other flag yet: ${items.map((med) => `${lineLabel(med)} (${RENAL_NOTES[med.drugId].note})`).join(" · ")}`,
        recommendation: "Check each dose against its kidney cutoff above. Nothing to change if the dose already fits the CrCl band.",
        basis: "Renal dose check at CrCl under 60 mL/min. Cutoffs are each drug's labeling; the aid lists them here so none is missed.",
        rank: 3,
      });
    }
  }
  // v114: one card per problem. A CKD "avoid" row is dropped when a specific kidney flag already covers that drug,
  // and an omission is dropped when the drug is still on the list at another strength (dose-total-change covers it).
  for (let k = flags.length - 1; k >= 0; k -= 1) {
    const f = flags[k];
    const keys = String(f.key || "").split("+");
    if (f.ruleId === "renal-ckd-avoid" && flags.some((g) => g !== f && /^renal-/.test(g.ruleId) && !/^renal-ckd|renal-review/.test(g.ruleId) && keys.includes(g.key))) flags.splice(k, 1);
    else if (f.ruleId === "omission" && flags.some((g) => g.ruleId === "dose-total-change" && g.key === f.key)) flags.splice(k, 1);
  }
  tidyV80Flags(flags, patient);

  sortFlags(flags);
  const hfAvoid = [...new Set(flags.filter((flag) => HF_AVOID_RULES.has(flag.ruleId)).flatMap((flag) => String(flag.key || "").split("+")).filter(Boolean))];
  return { patient, pta, hosp, dc, threeWay, rows: splitRows, flags, crcl, crclCalc, hfref, chf, snf, hfAvoid };
}

/* ----- v88: allergy expansion -----
   1. Any drug named in the allergy text is matched against the whole drug table (brands too).
   2. Class names in the plural ("NSAIDs", "beta blockers", "carbapenems").
   3. Cross-reactivity: aspirin and NSAIDs, phenanthrene opioids, dopamine-blocking antiemetics and
      antipsychotics, ceftazidime and aztreonam, aromatic anticonvulsants, penicillin and carbapenems. */
const AROMATIC_AEDS = new Set(["carbamazepine", "oxcarbazepine", "eslicarbazepine", "phenytoin", "fosphenytoin", "phenobarbital", "lamotrigine", "primidone"]);
const PHENANTHRENE_OPIOIDS = new Set(["morphine", "codeine", "hydrocodone", "hydrocodone-apap", "hydromorphone", "oxycodone", "oxycodone-apap", "oxymorphone", "apap-codeine", "buprenorphine", "buprenorphine-naloxone", "nalbuphine", "butorphanol", "levorphanol"]);
const DOPAMINE_BLOCKERS = new Set(["haloperidol", "prochlorperazine", "metoclopramide", "promethazine", "chlorpromazine", "droperidol", "perphenazine", "trimethobenzamide"]);
const CARBAPENEMS = new Set(["meropenem", "ertapenem", "imipenem-cilastatin", "imipenem"]);
const ALLERGY_CLASS_WORDS = [
  [/\bnsaids?\b|non-?steroidal/i, (med) => (hasClass(med, "nsaid") || med.drugId === "aspirin") && med.drugId !== "celecoxib", "NSAID"],
  [/\bbeta[- ]?blockers?\b/i, (med) => hasClass(med, "beta_blocker"), "beta blocker"],
  [/\bcarbapenems?\b/i, (med) => CARBAPENEMS.has(med.drugId), "carbapenem"],
  [/\bcephalosporins?\b/i, (med) => hasClass(med, "cephalosporin"), "cephalosporin"],
  [/\b(?:fluoro)?quinolones?\b/i, (med) => hasClass(med, "quinolone"), "fluoroquinolone"],
  [/\bsulfonylureas?\b/i, (med) => hasClass(med, "sulfonylurea"), "sulfonylurea"],
  [/\bbenzodiazepines?\b|\bbenzos\b/i, (med) => hasClass(med, "benzo"), "benzodiazepine"],
  [/\bphenothiazines?\b/i, (med) => ["prochlorperazine", "promethazine", "chlorpromazine", "perphenazine", "fluphenazine", "trifluoperazine", "thioridazine"].includes(med.drugId), "phenothiazine"],
  [/\bantiemetics?\b.*\b(?:eps|dystonia)/i, (med) => DOPAMINE_BLOCKERS.has(med.drugId), "dopamine-blocking antiemetic"],
  [/\b(?:arbs?|angiotensin receptor blockers?)\b/i, (med) => hasClass(med, "arb"), "ARB"],
  [/\bstatins?\b/i, (med) => hasClass(med, "statin"), "statin"],
  [/\b(?:ssris?)\b/i, (med) => hasClass(med, "ssri"), "SSRI"],
];
const SEVERE_REACTION_RE = /anaphyla|angioedema|swelling|throat|stridor|bronchospasm|wheez|shortness of breath|difficulty breathing|\bsob\b|\bsjs\b|stevens|\bten\b|toxic epidermal|\bdress\b|\bagep\b|pustulosis|hemoly|vasculitis|blister|desquam|hives|urticaria|hypotension|seizure|hit\b|thrombocytopenia|agranulocytosis|hepatitis|pancreatitis|nephritis|serum sickness/i;
const INTOLERANCE_RE = /intoleran|nausea|vomit|gi upset|upset stomach|stomach|diarrhea|constipat|dizz|drows|sleepy|headache|cough|myalgia|muscle ache|itch(?:ing)?\s*only|jittery|insomnia|dry mouth|fatigue|side effect/i;

function allergyEntries(text) {
  return String(text || "").split(/\n+|;\s*/).map((line) => line.trim()).filter(Boolean)
    .filter((line) => !/^(?:nkda|nka|no known (?:drug )?allerg)/i.test(line))
    .map((line) => {
      const m = line.match(/^([^:(\-–—]+?)\s*(?:[:(\-–—]\s*(.*?))?\)?$/);
      const allergen = (m ? m[1] : line).trim();
      const reaction = (m && m[2] ? m[2] : "").trim();
      const drug = lookupInText(allergen);
      return { line, allergen, reaction, drugId: drug ? drug.id : "", drugLabel: drug ? drug.label : "", severe: SEVERE_REACTION_RE.test(reaction || line), intolerance: !SEVERE_REACTION_RE.test(reaction || line) && INTOLERANCE_RE.test(reaction || line) };
    });
}

function applyV88Allergy({ add, patient, dc, flags }) {
  const entries = allergyEntries(patient.allergiesText);
  if (!entries.length) return;
  const flagged = (med) => flags.some((flag) => /^allergy-/.test(flag.ruleId) && (flag.key === med.drugId || String(flag.key || "").split("+").includes(med.drugId)));
  const sev = (entry) => (entry.intolerance ? "moderate" : "high");
  const reactionText = (entry) => (entry.reaction ? ` (${entry.reaction})` : " (reaction not recorded)");

  for (const med of dc) {
    if (!med.drugId || flagged(med)) continue;
    // 1. The same drug is named in the allergy list.
    const same = entries.find((entry) => entry.drugId && entry.drugId === med.drugId);
    if (same) {
      add({
        ruleId: "allergy-same-drug",
        key: med.drugId,
        category: "Allergy",
        severity: sev(same),
        drug: lineLabel(med),
        title: same.intolerance ? `${med.label} is on the discharge list and listed as an intolerance` : `${med.label} is on the discharge list and listed as an allergy`,
        why: `Allergy list: "${same.line}"${same.reaction ? "" : " with no reaction recorded"}. ${lineLabel(med)} is the same drug.`,
        recommendation: same.intolerance
          ? "Confirm the patient tolerates it now (an intolerance is not an allergy), and document that so the next team does not stop it."
          : "Do not discharge it unless the reaction is confirmed not to be an allergy or tolerance is documented this admission. Choose another drug and document the reaction.",
        basis: "TCP checklist: a drug allergy needs the reaction, severity, and any prior tolerance, or an alternative.",
        rank: 0,
      });
      continue;
    }
    // 2. A class named in the allergy list.
    for (const [re, test, label] of ALLERGY_CLASS_WORDS) {
      const entry = entries.find((item) => re.test(item.allergen));
      if (!entry || !test(med)) continue;
      add({
        ruleId: "allergy-class",
        key: med.drugId,
        category: "Allergy",
        severity: sev(entry),
        drug: lineLabel(med),
        title: `${med.label} is a ${label}, and ${label}s are listed as an allergy`,
        why: `Allergy list: "${entry.line}"${reactionText(entry)}. ${lineLabel(med)} is in that class.`,
        recommendation: "Confirm which drug caused the reaction and whether this one has been tolerated. Choose another class if it is a true allergy.",
        basis: "TCP checklist: class allergy with no tolerance documented.",
        rank: 0,
      });
      break;
    }
  }

  const cross = (ruleId, med, entry, title, why, recommendation, basis, severity) => {
    if (flagged(med) || flags.some((flag) => flag.ruleId === ruleId && flag.key === med.drugId)) return;
    add({ ruleId, key: med.drugId, category: "Allergy", severity, drug: lineLabel(med), title, why: `Allergy list: "${entry.line}"${reactionText(entry)}. ${why}`, recommendation, basis, rank: 1 });
  };
  const byIds = (set) => entries.find((entry) => set.has(entry.drugId));

  // AAAAI/ACAAI 2022: celecoxib may be used in NSAID hypersensitivity; soften the older class flag.
  for (const flag of flags) {
    if (flag.ruleId === "allergy-nsaid" && String(flag.key || "").split("+").includes("celecoxib")) {
      flag.severity = "moderate";
      flag.recommendation = "Celecoxib is usually tolerated in NSAID hypersensitivity (cross-reactive types). Confirm the reaction; avoid only if celecoxib itself caused it or the reaction was severe (SJS/TEN, DRESS).";
    }
  }
  // 3a. Aspirin allergy and nonselective NSAIDs (aspirin-exacerbated respiratory disease, NSAID urticaria).
  const asa = entries.find((entry) => entry.drugId === "aspirin" || /\baspirin\b|\basa\b/i.test(entry.allergen));
  if (asa && !asa.intolerance) {
    for (const med of dc.filter((item) => hasClass(item, "nsaid") && item.drugId !== "aspirin" && item.drugId !== "celecoxib")) {
      cross("allergy-aspirin-nsaid", med, asa, `${med.label} with an aspirin allergy`,
        `${lineLabel(med)} is a nonselective NSAID. Respiratory and urticarial aspirin reactions usually cross-react with COX-1 inhibiting NSAIDs.`,
        "Avoid nonselective NSAIDs. Acetaminophen is preferred; celecoxib is usually tolerated in aspirin-exacerbated respiratory disease if an NSAID is needed.",
        "AAAAI/ACAAI drug allergy practice parameter (2022): NSAID hypersensitivity cross-reactivity.", "high");
    }
  }
  // 3b. Phenanthrene opioids.
  const opi = byIds(PHENANTHRENE_OPIOIDS) || entries.find((entry) => /\b(?:morphine|codeine|hydrocodone|hydromorphone|oxycodone|norco|vicodin|percocet|dilaudid|tylenol #?3)\b/i.test(entry.allergen));
  if (opi && !opi.intolerance) {
    for (const med of dc.filter((item) => PHENANTHRENE_OPIOIDS.has(item.drugId) && item.drugId !== opi.drugId)) {
      cross("allergy-opioid-cross", med, opi, `${med.label} is related to the listed opioid allergy`,
        `${lineLabel(med)} and ${opi.drugLabel || opi.allergen} are both phenanthrene opioids. Most opioid "allergies" are itching from histamine release; a true allergy can cross-react within this group.`,
        "Confirm the reaction. Itching or nausea alone is not an allergy. If it was a true allergy, a different structural class (fentanyl, methadone) is less likely to cross-react.",
        "Opioid allergy cross-reactivity by chemical class (phenanthrenes vs. phenylpiperidines vs. diphenylheptanes).", opi.severe ? "high" : "moderate");
    }
  }
  // 3c. Dopamine-blocking antiemetics and antipsychotics (dystonia, EPS, NMS).
  const dopa = byIds(DOPAMINE_BLOCKERS);
  if (dopa) {
    for (const med of dc.filter((item) => DOPAMINE_BLOCKERS.has(item.drugId) && item.drugId !== dopa.drugId)) {
      cross("allergy-dopamine-cross", med, dopa, `${med.label} with a listed ${dopa.drugLabel.toLowerCase()} reaction`,
        `${lineLabel(med)} also blocks dopamine. Dystonia, akathisia, or other extrapyramidal reactions recur across this group.`,
        "Prefer ondansetron for nausea, and note the reaction on the order.",
        "Product labeling (extrapyramidal reactions) for haloperidol, prochlorperazine, metoclopramide, and promethazine.", "moderate");
    }
  }
  // 3d. Ceftazidime and aztreonam share an identical side chain.
  const SIDE_CHAIN = new Set(["ceftazidime", "aztreonam", "cefiderocol"]);
  const cfz = entries.find((entry) => SIDE_CHAIN.has(entry.drugId));
  if (cfz) {
    for (const med of dc.filter((item) => SIDE_CHAIN.has(item.drugId) && item.drugId !== cfz.drugId)) {
      cross("allergy-side-chain", med, cfz, `${med.label} shares a side chain with the listed ${cfz.drugLabel.toLowerCase()} allergy`,
        `${lineLabel(med)} and ${cfz.drugLabel} have an identical R1 side chain, the main source of beta-lactam cross-reactivity.`,
        "Choose an agent with a dissimilar side chain, or confirm tolerance.",
        "AAAAI/ACAAI 2022 drug allergy practice parameter: beta-lactam side-chain cross-reactivity.", "high");
    }
  }
  // 3e. Aromatic anticonvulsants.
  const aed = byIds(AROMATIC_AEDS);
  if (aed) {
    for (const med of dc.filter((item) => AROMATIC_AEDS.has(item.drugId) && item.drugId !== aed.drugId)) {
      cross("allergy-aromatic-aed", med, aed, `${med.label} can cross-react with the listed ${aed.drugLabel.toLowerCase()} allergy`,
        `${lineLabel(med)} and ${aed.drugLabel} are aromatic anticonvulsants. Rash, SJS/TEN, and DRESS cross-react in up to 20–60% of patients.`,
        "Use a non-aromatic anticonvulsant (levetiracetam, valproate, gabapentin) unless neurology has documented tolerance.",
        "Aromatic antiepileptic drug hypersensitivity cross-reactivity (AAN/ILAE guidance; product labeling).", aed.severe || !aed.reaction ? "high" : "moderate");
    }
  }
  // 3f. Penicillin and carbapenems: low risk, information only.
  const pcn = entries.find((entry) => /penicillin|\bpcn\b|amoxicillin|ampicillin|augmentin/i.test(entry.allergen));
  if (pcn) {
    for (const med of dc.filter((item) => CARBAPENEMS.has(item.drugId))) {
      cross("allergy-pcn-carbapenem", med, pcn, `${med.label} with a penicillin allergy: low cross-reactivity`,
        `${lineLabel(med)} is a carbapenem. Cross-reactivity with penicillin is under 1%.`,
        "Usually fine to give; document the decision so the next team is not alarmed. Avoid only after a severe non-IgE reaction (SJS/TEN, DRESS).",
        "AAAAI/ACAAI 2022 drug allergy practice parameter.", "info");
    }
  }
}

/* ----- v88: rules for drugs added to the table ----- */
function applyV88DrugRules({ add, patient, pta, dc, crcl }) {
  const age = patient.age;
  const older = age != null && age >= 65;
  const onHome = (med) => pta.some((item) => item.drugId && item.drugId === med.drugId);
  for (const med of dc) {
    const id = med.drugId;
    if (id === "phenazopyridine" && (!med.durationDays || med.durationDays > 2 || (crcl != null && crcl < 50))) {
      add({
        ruleId: "phenazopyridine-limit", key: id, category: "Duration", severity: crcl != null && crcl < 50 ? "high" : "moderate", drug: lineLabel(med),
        title: crcl != null && crcl < 50 ? `Phenazopyridine at CrCl ${crcl} mL/min` : "Phenazopyridine without a 2-day limit",
        why: `${lineLabel(med)}. It is for symptom relief only while an antibiotic works.${crcl != null && crcl < 50 ? " It accumulates with reduced kidney function (methemoglobinemia, hemolysis)." : ""}`,
        recommendation: crcl != null && crcl < 50 ? "Recommend stopping it; use acetaminophen for discomfort." : "Limit to 2 days with a stop date, and warn about orange urine and staining of contact lenses.",
        basis: "Phenazopyridine labeling: use no longer than 2 days with an antibacterial; contraindicated in renal insufficiency.",
        rank: 3,
      });
    }
    if (id === "desmopressin" && ((crcl != null && crcl < 50) || (patient.na != null && patient.na < 135))) {
      add({
        ruleId: "desmopressin-contra", key: id, category: "Dose adjustment", severity: "high", drug: lineLabel(med),
        title: crcl != null && crcl < 50 ? `Desmopressin at CrCl ${crcl} mL/min` : `Desmopressin with sodium ${patient.na}`,
        why: `${lineLabel(med)}. Labeling contraindicates desmopressin at CrCl under 50 mL/min and with hyponatremia or a history of it, at any age.`,
        recommendation: "Recommend stopping it, or confirm the indication (such as central diabetes insipidus) with a sodium check within days.",
        basis: "DDAVP tablets labeling: contraindications.",
        rank: 1,
      });
    } else if (id === "desmopressin" && older) {
      add({
        ruleId: "desmopressin-older", key: id, category: "DDI", severity: patient.na != null && patient.na < 135 ? "high" : "moderate", drug: lineLabel(med),
        title: `Desmopressin at age ${age}: hyponatremia risk`,
        why: `${lineLabel(med)}.${patient.na != null ? ` Sodium ${patient.na}.` : " No sodium entered."} Older adults have a high risk of hyponatremia on desmopressin, especially for nocturia.`,
        recommendation: "Avoid for nocturia. If it is for diabetes insipidus, check sodium within 1 week and after any dose change.",
        basis: "2023 AGS Beers Criteria: avoid desmopressin for nocturia or nocturnal polyuria (high risk of hyponatremia).",
        rank: 2,
      });
    }
    if (id === "tolvaptan") {
      add({
        ruleId: "tolvaptan-monitor", key: id, category: "Monitor", severity: "high", drug: lineLabel(med),
        title: "Tolvaptan needs a sodium and liver plan",
        why: `${lineLabel(med)}. Overly fast sodium correction can cause osmotic demyelination, and tolvaptan can injure the liver; for hyponatremia it is limited to 30 days.`,
        recommendation: "Starts and restarts must happen in the hospital. Confirm a sodium check within 24–48 hours, no fluid restriction in the first 24 hours, a 30-day stop date, no strong CYP3A inhibitors (contraindicated), and avoid in liver disease.",
        basis: "Tolvaptan (Samsca) boxed warning and labeling.",
        rank: 1,
      });
    }
    if (id === "loperamide") {
      const cdiff = problemOn(patient, "cdiff") || /c\.?\s*diff|clostridi/i.test(`${patient.problems || ""} ${patient.monitoringNotes || ""}`);
      const cdTreated = dc.some((item) => ["vancomycin", "vancomycin-oral", "fidaxomicin", "metronidazole"].includes(item.drugId));
      const daily = med.strengthValue != null ? med.strengthValue * (med.dosesPerDay || 1) : null;
      if (cdiff || (daily != null && daily > 16)) {
        add({
          ruleId: "loperamide-caution", key: id, category: cdiff ? "DDI" : "Dose adjustment", severity: cdiff && cdTreated ? "moderate" : "high", drug: lineLabel(med),
          title: cdiff ? "Loperamide with C. difficile" : `Loperamide ${daily} mg/day is above the 16 mg maximum`,
          why: cdiff ? "C. difficile is on the problem list. Antimotility drugs can worsen toxin retention and toxic megacolon." : "High loperamide doses cause QT prolongation, torsades, and cardiac arrest.",
          recommendation: cdiff ? (cdTreated ? "Confirm C. difficile treatment has started and the infection is not fulminant; as-needed use is then acceptable." : "Avoid loperamide in untreated or fulminant C. difficile; confirm whether the infection is current.") : "Limit to 16 mg/day (8 mg/day OTC).",
          basis: cdiff ? "ACG 2021 C. difficile guideline: avoid antimotility agents in untreated or fulminant infection." : "FDA 2016 and 2018 safety communications on high-dose loperamide.",
          rank: 1,
        });
      }
    }
    if (id === "febuxostat" && (problemOn(patient, "cad") || problemOn(patient, "acs") || problemOn(patient, "stroke") || problemOn(patient, "hf"))) {
      add({
        ruleId: "febuxostat-cv", key: id, category: "Optimization", severity: "moderate", drug: lineLabel(med),
        title: "Febuxostat with cardiovascular disease",
        why: `${lineLabel(med)}. Cardiovascular disease is on the problem list. Febuxostat has a boxed warning for higher cardiovascular death than allopurinol.`,
        recommendation: "Confirm allopurinol was not tolerated or failed; otherwise allopurinol is preferred.",
        basis: "Febuxostat boxed warning (FDA 2019); ACR 2020 gout guideline prefers allopurinol.",
        rank: 4,
      });
    }
    if (id === "isoniazid" && !dc.some((item) => item.drugId === "pyridoxine")) {
      add({
        ruleId: "isoniazid-b6", key: id, category: "Omission", severity: "moderate", drug: lineLabel(med),
        title: "Isoniazid without pyridoxine (vitamin B6)",
        why: `${lineLabel(med)} and no pyridoxine. B6 prevents isoniazid neuropathy, especially with diabetes, alcohol use, malnutrition, CKD, HIV, pregnancy, or older age.`,
        recommendation: "Recommend pyridoxine 25–50 mg daily, and liver tests at baseline and with symptoms.",
        basis: "ATS/CDC/IDSA tuberculosis treatment guidelines.",
        rank: 4,
      });
    }
    if (id === "daptomycin" && dc.some((item) => hasClass(item, "statin"))) {
      const statin = dc.find((item) => hasClass(item, "statin"));
      add({
        ruleId: "ddi-daptomycin-statin", key: `${id}+${statin.drugId}`, category: "DDI", severity: "moderate", drug: `${med.label} + ${statin.label}`,
        title: "Daptomycin with a statin: myopathy",
        why: `${lineLabel(med)} with ${lineLabel(statin)}. Both can raise CK and cause myopathy.`,
        recommendation: "Consider holding the statin during daptomycin; if it continues, check CK more often than weekly on the OPAT or SNF orders.",
        basis: "Daptomycin labeling: consider suspending HMG-CoA reductase inhibitors; monitor CK weekly, more often with a statin.",
        rank: 3,
      });
    }
    if (id === "methimazole" && !onHome(med)) {
      add({
        ruleId: "methimazole-counsel", key: id, category: "Monitor", severity: "info", drug: lineLabel(med),
        title: "New methimazole: agranulocytosis counseling",
        why: `${lineLabel(med)} is new. Agranulocytosis is rare but can be fatal.`,
        recommendation: "Confirm a baseline CBC and liver tests, and counsel to stop and get a CBC for fever or sore throat.",
        basis: "2016 ATA hyperthyroidism guideline (baseline CBC with differential and liver profile; written counseling); methimazole labeling.",
        hideMd: true,
        rank: 8,
      });
    }
    if (id === "bethanechol" && (problemOn(patient, "asthma") || problemOn(patient, "copd") || problemOn(patient, "cad") || /brady|coronary|cad\b|hyperthyroid|peptic ulcer|\bpud\b|epilep|seizure|parkinson|obstruct/i.test(`${patient.problems || ""}`))) {
      add({
        ruleId: "bethanechol-caution", key: id, category: "DDI", severity: "high", drug: lineLabel(med),
        title: "Bethanechol with a listed contraindication",
        why: `${lineLabel(med)} is cholinergic. It can cause bronchospasm and slow the heart.`,
        recommendation: "Confirm the indication and that the prescriber accepts the risk, or use an alternative for urinary retention.",
        basis: "Bethanechol labeling: contraindicated in asthma, bradycardia, coronary artery disease, hyperthyroidism, peptic ulcer, epilepsy, parkinsonism, and mechanical GI or bladder-outlet obstruction.",
        rank: 3,
      });
    }
    if (id === "cinacalcet" && !onHome(med)) {
      add({
        ruleId: "cinacalcet-monitor", key: id, category: "Monitor", severity: "info", drug: lineLabel(med),
        title: "New cinacalcet: calcium check",
        why: `${lineLabel(med)} is new. It can lower calcium and prolong the QT.`,
        recommendation: "Confirm a calcium level within 1 week of starting, and avoid starting if calcium is below the lower limit of normal.",
        basis: "Cinacalcet labeling.",
        hideMd: true,
        rank: 8,
      });
    }
  }
}

/* ----- v88: maximum daily dose table -----
   daily: usual adult maximum per day (mg). older: {age, daily} lower ceiling from labeling or Beers.
   renal: [{below: CrCl, daily}] ceilings, lowest matching wins. Sources: product labeling unless noted. */
const MAX_DOSE = {
  citalopram: { daily: 40, older: { age: 61, daily: 20 }, note: "QT prolongation above 20 mg/day after age 60 (FDA 2011/2012)." },
  escitalopram: { daily: 20, older: { age: 65, daily: 10 }, note: "Labeling recommends 10 mg/day in older adults." },
  sertraline: { daily: 200 },
  fluoxetine: { daily: 80 },
  paroxetine: { daily: 60, older: { age: 65, daily: 40 }, renal: [{ below: 30, daily: 40 }] },
  duloxetine: { daily: 120, renal: [{ below: 30, daily: 0 }] },
  venlafaxine: { daily: 375, note: "375 mg is immediate-release for inpatients; ER and outpatient max 225 mg/day. Kidney impairment: reduce total daily dose 25–50% (50% on dialysis). Hepatic impairment: reduce 50%." },
  mirtazapine: { daily: 45 },
  bupropion: { daily: 450, note: "SR max 400 mg/day (200 mg per dose); IR and XL 450 mg. Seizure risk rises with dose. Moderate to severe hepatic impairment: 100 mg/day or 150 mg every other day." },
  buspirone: { daily: 60 },
  quetiapine: { daily: 800 },
  olanzapine: { daily: 20 },
  risperidone: { daily: 16 },
  aripiprazole: { daily: 30 },
  prochlorperazine: { daily: 40 },
  lorazepam: { daily: 10 },
  alprazolam: { daily: 10 },
  clonazepam: { daily: 20 },
  diazepam: { daily: 40 },
  zolpidem: { daily: 10, older: { age: 65, daily: 5 }, note: "FDA recommends 5 mg for women and older adults." },
  gabapentin: { daily: 3600, renal: [{ below: 60, daily: 1400 }, { below: 30, daily: 700 }, { below: 15, daily: 300 }] },
  pregabalin: { daily: 600, renal: [{ below: 60, daily: 300 }, { below: 30, daily: 150 }, { below: 15, daily: 75 }] },
  tramadol: { daily: 400, older: { age: 76, daily: 300 }, renal: [{ below: 30, daily: 200 }] },
  colchicine: { daily: 1.8, renal: [{ below: 30, daily: 0.6 }], note: "Flare: 1.2 mg then 0.6 mg one hour later. Prophylaxis: 0.6 mg once or twice daily; CrCl < 30 start 0.3 mg/day." },
  allopurinol: { daily: 800 },
  febuxostat: { daily: 80, renal: [{ below: 30, daily: 40 }], note: "Boxed warning: cardiovascular death. Use only if allopurinol fails or is not tolerated." },
  metformin: { daily: 2550, renal: [{ below: 45, daily: 1000 }, { below: 30, daily: 0 }] },
  glipizide: { daily: 40 },
  glimepiride: { daily: 8 },
  sitagliptin: { daily: 100, renal: [{ below: 45, daily: 50 }, { below: 30, daily: 25 }] },
  lisinopril: { daily: 80 },
  losartan: { daily: 100 },
  amlodipine: { daily: 10 },
  "metoprolol-tartrate": { daily: 450 },
  "metoprolol-succinate": { daily: 400 },
  metoprolol: { daily: 450 },
  carvedilol: { daily: 100, note: "Hypertension and post-MI: max 50 mg/day. Heart failure: 25 mg twice daily, or up to 50 mg twice daily above 85 kg." },
  atorvastatin: { daily: 80 },
  rosuvastatin: { daily: 40, renal: [{ below: 30, daily: 10 }] },
  simvastatin: { daily: 40, note: "Max 20 mg with amlodipine, amiodarone or ranolazine; max 10 mg with diltiazem, verapamil or dronedarone. Contraindicated with strong CYP3A4 inhibitors, gemfibrozil and cyclosporine. CrCl 15–29: start 5 mg. 80 mg only if on it 12+ months without myopathy (FDA 2011)." },
  pravastatin: { daily: 80 },
  lovastatin: { daily: 80 },
  hydrochlorothiazide: { daily: 50 },
  hydralazine: { daily: 300 },
  "isosorbide-mononitrate": { daily: 240 },
  diltiazem: { daily: 540, note: "Hypertension ER up to 540 mg; angina usually 360–480 mg." },
  verapamil: { daily: 480 },
  clonidine: { daily: 2.4 },
  terazosin: { daily: 20 },
  digoxin: { daily: 0.25, older: { age: 65, daily: 0.125 }, renal: [{ below: 30, daily: 0.125 }], note: "Beers: avoid more than 0.125 mg/day for AF or HF." },
  famotidine: { daily: 80, renal: [{ below: 60, daily: 20 }, { below: 30, daily: 10 }] },
  ondansetron: { daily: 24 },
  metoclopramide: { daily: 40, renal: [{ below: 61, daily: 20 }, { below: 15, daily: 10 }], note: "Older adults: start 5 mg four times daily. Do not use longer than 12 weeks (tardive dyskinesia). Beers: avoid unless gastroparesis." },
  diphenhydramine: { daily: 300 },
  ibuprofen: { daily: 3200 },
  naproxen: { daily: 1500 },
  meloxicam: { daily: 15 },
  celecoxib: { daily: 400 },
  ketorolac: { daily: 40, note: "Oral ketorolac: 40 mg/day, 5 days total including IV doses. Age 65+ or under 50 kg: 10 mg per dose, no loading dose. Contraindicated in advanced renal impairment or volume depletion." },
  diclofenac: { daily: 200, note: "Osteoarthritis 150 mg/day; rheumatoid arthritis up to 200 mg/day. Avoid at CrCl under 30 (Beers)." },
  indomethacin: { daily: 200 },
  cyclobenzaprine: { daily: 30 },
  baclofen: { daily: 80 },
  tizanidine: { daily: 36, note: "Contraindicated with ciprofloxacin or fluvoxamine. CrCl under 25: lower individual doses. Single doses above 16 mg not studied." },
  nitrofurantoin: { daily: 400 },
  ciprofloxacin: { daily: 1500, renal: [{ below: 50, daily: 1000 }, { below: 30, daily: 750 }] },
  levofloxacin: { daily: 750, renal: [{ below: 50, daily: 375 }, { below: 20, daily: 250 }], note: "CrCl 20–49: 750 mg every 48 hours; under 20: 500 mg every 48 hours after the first dose." },
  acyclovir: { daily: 4000, renal: [{ below: 25, daily: 2400 }, { below: 10, daily: 1600 }] },
  valacyclovir: { daily: 4000, renal: [{ below: 50, daily: 2000 }, { below: 30, daily: 1000 }, { below: 10, daily: 500 }] },
  levetiracetam: { daily: 3000, renal: [{ below: 80, daily: 2000 }, { below: 50, daily: 1500 }, { below: 30, daily: 1000 }] },
  donepezil: { daily: 23 },
  memantine: { daily: 20, renal: [{ below: 30, daily: 10 }] },
  tamsulosin: { daily: 0.8 },
  oxybutynin: { daily: 30 },
  benzonatate: { daily: 600 },
  guaifenesin: { daily: 2400 },
  pentoxifylline: { daily: 1200 },
  tolvaptan: { daily: 60, note: "Hyponatremia use: up to 60 mg/day, 30 days maximum." },
  phenazopyridine: { daily: 600, renal: [{ below: 50, daily: 0 }], note: "2 days maximum with an antibiotic for UTI. Contraindicated in renal insufficiency." },
  terbinafine: { daily: 250, renal: [{ below: 51, daily: 0 }], note: "Not recommended at CrCl 50 or under, or in chronic or active liver disease." },
  oseltamivir: { daily: 150, renal: [{ below: 61, daily: 60 }, { below: 31, daily: 30 }], note: "Treatment: 75 mg twice daily; CrCl 30–60: 30 mg twice daily; 10–30: 30 mg once daily." },
  cefdinir: { daily: 600, renal: [{ below: 30, daily: 300 }] },
  cefuroxime: { daily: 1000, renal: [{ below: 30, daily: 500 }] },
  cefpodoxime: { daily: 800, renal: [{ below: 30, daily: 400 }] },
  amoxicillin: { daily: 3000, renal: [{ below: 30, daily: 1000 }, { below: 10, daily: 500 }] },
  fluconazole: { daily: 800, renal: [{ below: 50, daily: 400 }] },
  ranolazine: { daily: 2000, note: "Max 500 mg twice daily with diltiazem, verapamil or erythromycin. Contraindicated with strong CYP3A inhibitors or inducers and in cirrhosis. At CrCl under 60, monitor kidney function; stop if acute renal failure." },
  rivaroxaban: { daily: 30 },
  hydroxychloroquine: { daily: 400, note: "Keep at or below 5 mg/kg/day actual body weight (AAO 2016) for retinal toxicity." },
};

function doseMg(med, value) {
  if (value == null) return null;
  if (med.strengthUnit === "mg") return value;
  if (med.strengthUnit === "mcg") return value / 1000;
  if (med.strengthUnit === "g") return value * 1000;
  return null;
}

function applyV88MaxDose({ add, patient, dc, crcl, flags }) {
  for (const med of dc) {
    const limit = MAX_DOSE[med.drugId];
    if (!limit || med.held || med.taper || med.topical) continue;
    if (/\//.test(med.strengthText || "")) continue;
    const per = doseMg(med, med.strengthHigh != null ? med.strengthHigh : med.strengthValue);
    if (per == null) continue;
    const units = med.formRange && /tab|cap/i.test(med.formRange.unit || "") ? med.formRange.max : 1;
    const perDose = per * units;
    const daily = med.dosesPerDay ? perDose * med.dosesPerDay : perDose;
    let ceiling = limit.daily;
    let why = "the usual adult maximum";
    // v114: memantine ER is labeled to 28 mg once daily (14 mg when CrCl is under 30).
    const memantineEr = med.drugId === "memantine" && /\b(?:er|xr|extended)\b/i.test(med.raw || "");
    if (memantineEr) ceiling = 28;
    if (limit.older && patient.age != null && patient.age >= limit.older.age && limit.older.daily < ceiling) {
      ceiling = limit.older.daily;
      why = `the maximum at age ${patient.age}`;
    }
    for (const band of memantineEr ? [{ below: 30, daily: 14 }] : limit.renal || []) {
      if (crcl != null && crcl < band.below && band.daily < ceiling) {
        ceiling = band.daily;
        why = `the maximum at CrCl ${crcl} mL/min`;
      }
    }
    if (ceiling === 0) continue; // the drug is avoided at this kidney function; the renal rules say so.
    const round = (n) => Math.round(n * 1000) / 1000;
    if (daily <= ceiling * 1.001) continue;
    const covered = flags.some((flag) => String(flag.key || "").split("+").includes(med.drugId) && (flag.category === "Dose adjustment" || /max|dose|renal/.test(flag.ruleId)));
    if (covered) continue;
    const overAbsolute = daily > limit.daily * 1.001;
    const shown = med.dosesPerDay ? `${round(perDose)} mg × ${round(med.dosesPerDay)} doses = ${round(daily)} mg/day` : `${round(perDose)} mg per dose`;
    add({
      ruleId: "max-dose",
      key: med.drugId,
      category: "Dose adjustment",
      severity: overAbsolute ? "high" : "moderate",
      drug: lineLabel(med),
      title: `${med.label} ${round(daily)} mg/day is above ${why} (${round(ceiling)} mg/day)`,
      // v118: when a kidney band set the ceiling, show that drug's kidney dosing note too.
      why: `${lineLabel(med)}: ${shown}${med.prn ? " if every PRN dose is taken" : ""}.${limit.note ? ` ${limit.note}` : ""}${/CrCl/.test(why) && RENAL_NOTES[med.drugId] && RENAL_NOTES[med.drugId].note && RENAL_NOTES[med.drugId].note !== limit.note ? ` ${RENAL_NOTES[med.drugId].note}` : ""}`,
      recommendation: `Confirm the dose with the prescriber, or reduce to ${round(ceiling)} mg/day or less.${med.formRange ? " For a 1–2 tablet range, the maximum counts the larger number." : ""}`,
      basis: `Maximum daily dose: product labeling${limit.older ? "; age-based ceiling from labeling or the 2023 AGS Beers Criteria" : ""}${limit.renal ? "; renal ceilings from labeling" : ""}.`,
      rank: overAbsolute ? 1 : 2,
    });
  }
}

/* ----- v89: stacked interactions, more labs, SNF controlled substances -----
   Where a card already exists for the same problem, it is strengthened rather than duplicated. */
const V89_SEROTONIN_EXTRA = new Set(["fentanyl", "methadone", "meperidine", "tapentadol", "tramadol", "sumatriptan", "rizatriptan", "zolmitriptan", "eletriptan", "naratriptan", "almotriptan", "frovatriptan", "buspirone", "lithium", "cyclobenzaprine", "dextromethorphan"]);
const V89_P2Y12 = new Set(["clopidogrel", "ticagrelor", "prasugrel"]);
const V89_HEPATOTOXIC = {
  statin: "Statins: stop for serious liver injury (symptoms, raised bilirubin or jaundice); an isolated enzyme rise alone is not a reason to stop (current labeling).",
  isoniazid: "Isoniazid: stop if ALT or AST is above 3 times the upper limit with symptoms or 5 times without (ATS/CDC).",
  methotrexate: "Methotrexate: hepatotoxic; hold and recheck liver tests (ACR).",
  valproate: "Valproate: boxed warning for hepatotoxicity.",
  amiodarone: "Amiodarone: stop or reduce if liver enzymes exceed 3 times normal (labeling).",
  ketoconazole: "Ketoconazole: boxed warning for hepatotoxicity.",
  voriconazole: "Voriconazole: monitor and consider stopping with rising liver tests.",
  fluconazole: "Fluconazole: stop if liver injury develops (labeling).",
  terbinafine: "Terbinafine: not for patients with liver disease (labeling).",
  nitrofurantoin: "Nitrofurantoin: can cause hepatitis; stop with rising liver tests.",
  ketorolac: "NSAIDs: stop with persistently abnormal liver tests.",
  naltrexone: "Naltrexone: check liver tests; avoid in acute hepatitis.",
  azathioprine: "Azathioprine: hepatotoxic; check liver tests.",
  leflunomide: "Leflunomide: boxed warning; avoid if ALT is above 2 times normal.",
  febuxostat: "Febuxostat: stop with liver injury (labeling).",
  pioglitazone: "Pioglitazone: stop and evaluate if ALT is above 3 times normal (labeling).",
  "amoxicillin-clavulanate": "Amoxicillin-clavulanate: cholestatic hepatitis, sometimes weeks after the course.",
  rifampin: "Rifampin: hepatotoxic, especially with isoniazid or pyrazinamide.",
  tolvaptan: "Tolvaptan: avoid in liver disease (boxed warning).",
  diclofenac: "Diclofenac: the NSAID most linked to liver injury; check liver tests.",
  duloxetine: "Duloxetine: avoid in chronic liver disease or heavy alcohol use (labeling).",
  labetalol: "Labetalol: rare severe hepatocellular injury (labeling).",
};

function applyV89Rules({ add, patient, dc, snf, flags }) {
  const find = (ruleId) => flags.find((flag) => flag.ruleId === ruleId);
  const unique = (meds) => [...new Map(meds.filter((med) => med.drugId).map((med) => [med.drugId, med])).values()];
  const labels = (meds) => meds.map((med) => lineLabel(med)).join("; ");

  // 1a. Serotonin load: count opioids, triptans, buspirone, lithium and cyclobenzaprine too.
  const sero = unique(dc.filter((med) => hasClass(med, "serotonin") || V89_SEROTONIN_EXTRA.has(med.drugId)));
  const anchor = sero.some((med) => hasClass(med, "serotonin") && !V89_SEROTONIN_EXTRA.has(med.drugId));
  if (anchor && sero.length >= 2 && !find("ddi-linezolid-serotonin")) {
    const existing = find("ddi-serotonin");
    if (existing && sero.length >= 3) {
      existing.severity = "high";
      existing.title = `${sero.length} serotonergic medicines together`;
      existing.why = `${labels(sero)}. Each adds serotonin effect; three or more raises the risk of serotonin syndrome (agitation, fever, tremor, clonus, diarrhea).`;
      existing.recommendation = "Stop at least one if you can, starting with the one with the weakest indication. If all continue, counsel on symptoms and avoid adding more (dextromethorphan, triptans).";
    } else if (!existing) {
      add({
        ruleId: "serotonin-load",
        key: sero.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: sero.length >= 3 ? "high" : "moderate",
        drug: sero.map((med) => med.label).join(" + "),
        title: `${sero.length} serotonergic medicines together`,
        why: `${labels(sero)}. Opioids such as fentanyl, methadone, meperidine and tramadol, triptans, buspirone, lithium and cyclobenzaprine add serotonin effect to antidepressants.`,
        recommendation: sero.length >= 3 ? "Stop at least one if you can. If all continue, counsel on serotonin syndrome symptoms." : "Usually fine to continue together. Counsel on serotonin syndrome symptoms, and avoid adding more serotonergic drugs.",
        basis: "FDA 2016 opioid–serotonin syndrome safety communication; product labeling for triptans, buspirone, lithium and cyclobenzaprine.",
        rank: 3,
      });
    }
  }

  // 1b. QT stacking and low magnesium.
  const qt = unique(dc.filter((med) => hasClass(med, "qt") || hasClass(med, "qt_high_risk")));
  if (qt.length >= 3) {
    const existing = find("ddi-qt-highrisk") || find("ddi-qt");
    if (existing) {
      existing.severity = "high";
      existing.title = `${qt.length} QT-prolonging medicines together`;
      if (!/three or more/i.test(existing.why)) existing.why += ` That is ${qt.length} QT drugs in all; risk rises with each one added.`;
    }
  }
  const mgFlag = find("mg-low");
  if (mgFlag && qt.length) {
    mgFlag.severity = "high";
    mgFlag.title = `Magnesium ${patient.mg} with ${qt.length === 1 ? "a QT-prolonging medicine" : `${qt.length} QT-prolonging medicines`}`;
    mgFlag.why = `Magnesium is ${patient.mg} mg/dL with ${labels(qt)}. Low magnesium adds torsades risk.`;
    mgFlag.recommendation = "Replete magnesium (goal at least 2 mg/dL with QT drugs) and recheck, and confirm a recent QTc.";
  }

  // 1c. Bleeding stacks.
  // Parenteral anticoagulants count only at treatment doses (enoxaparin 1 mg/kg twice daily or 1.5 mg/kg daily, or any twice-daily dose of 60 mg or more).
  const treatmentDose = (med) => {
    if (!hasClass(med, "parenteral_anticoagulant")) return false;
    const mg = med.strengthValue; const per = med.dosesPerDay || 1;
    if (mg == null) return false;
    if (patient.weightKg) return mg * per >= patient.weightKg * 1.4;
    return per >= 2 && mg >= 60;
  };
  const anticoag = dc.filter((med) => hasClass(med, "anticoagulant") && (!hasClass(med, "parenteral_anticoagulant") || treatmentDose(med)));
  const aspirin = dc.filter((med) => med.drugId === "aspirin");
  const p2y12 = dc.filter((med) => V89_P2Y12.has(med.drugId));
  const nsaids = dc.filter((med) => hasClass(med, "nsaid") && med.drugId !== "aspirin");
  const antiplatelets = [...aspirin, ...p2y12];
  if (anticoag.length && aspirin.length && p2y12.length) {
    const existing = find("ddi-antiplatelet");
    const text = {
      severity: "high",
      title: "Triple antithrombotic therapy (anticoagulant + aspirin + P2Y12 inhibitor)",
      why: `${labels([...anticoag, ...aspirin, ...p2y12])}. Triple therapy roughly doubles major bleeding; after PCI, aspirin is usually stopped within 1–4 weeks (at most 30 days).`,
      recommendation: `Confirm the aspirin stop date is written (1–4 weeks after PCI, at most 30 days; aspirin under 100 mg daily), then anticoagulant plus clopidogrel.${p2y12.some((med) => med.drugId !== "clopidogrel") ? " Clopidogrel is the preferred P2Y12 inhibitor with an anticoagulant." : ""} Add a PPI while on more than one antithrombotic.`,
      basis: "2023 ACC/AHA/ACCP/HRS AF guideline (stop aspirin at 1–4 weeks); 2020 ACC Expert Consensus Decision Pathway (triple therapy no more than 30 days); AUGUSTUS trial.",
    };
    if (existing) Object.assign(existing, text);
    else add({ ruleId: "triple-antithrombotic", key: "triple-antithrombotic", category: "DDI", drug: [...anticoag, ...aspirin, ...p2y12].map((med) => med.label).join(" + "), rank: 1, ...text });
  }
  const nsaidAc = find("ddi-nsaid-ac");
  if (nsaidAc && antiplatelets.length) {
    nsaidAc.title = "NSAID with an anticoagulant and an antiplatelet";
    nsaidAc.why += ` ${antiplatelets.map((med) => med.label).join(", ")} is also on the list: three bleeding risks together.`;
  }

  // 3a. Warfarin and the INR.
  const warfarin = dc.find((med) => med.drugId === "warfarin");
  if (warfarin && patient.inr != null && patient.inr > 3.5) {
    add({
      ruleId: "inr-high-warfarin",
      key: "warfarin",
      category: "Monitor",
      severity: patient.inr >= 5 ? "high" : "moderate",
      drug: lineLabel(warfarin),
      title: `INR ${patient.inr} on warfarin`,
      why: `${lineLabel(warfarin)} is going home with an INR of ${patient.inr}.`,
      recommendation: patient.inr > 10 ? "Hold warfarin and give vitamin K 2.5–5 mg by mouth (if not bleeding); recheck INR in 1 day. Any bleeding: urgent evaluation." : patient.inr >= 5 ? "Hold 1–2 doses; vitamin K is not routinely needed without bleeding. Recheck INR in 1–2 days." : "Confirm a held or reduced dose and an INR check within a few days, with a named person who adjusts it.",
      basis: "CHEST antithrombotic guideline: supratherapeutic INR management (hold, recheck, vitamin K by INR and bleeding).",
      rank: 1,
    });
  }

  // 3b. A1c.
  if (patient.a1c != null) {
    const lowRisk = dc.filter((med) => hasClass(med, "sulfonylurea") || hasClass(med, "insulin") || ["repaglinide", "nateglinide"].includes(med.drugId));
    const older = patient.age != null && patient.age >= 65;
    // ADA: under 7.0–7.5% for healthy older adults; under 8.0% with multiple conditions, cognitive impairment, or a SNF stay.
    const complex = older && (patient.disposition === "snf" || /dementia|alzheimer|cognitive|frail|fall|ckd\s*(?:stage\s*)?[45]|esrd|dialysis|heart failure|\bhf\b|copd|cancer|hospice/i.test(patient.problems || ""));
    const goal = complex ? 8 : older ? 7 : 6.5;
    if (lowRisk.length && patient.a1c < goal) {
      add({
        ruleId: "a1c-overtreated",
        key: lowRisk.map((med) => med.drugId).sort().join("+"),
        category: "Optimization",
        severity: (patient.glucoseLow != null && patient.glucoseLow < 70) || older ? "moderate" : "info",
        drug: lowRisk.map((med) => med.label).join(" + "),
        title: `A1c ${patient.a1c}% on ${lowRisk.map((med) => med.label).join(" and ")}`,
        why: `${labels(lowRisk)} with an A1c of ${patient.a1c}%.${older ? ` Age ${patient.age}${complex ? " with multiple conditions or a SNF stay: ADA suggests a goal under 8.0%" : ": ADA suggests a goal under 7.0–7.5% for healthy older adults"}.` : ""} Hospital intake is often lower than at home.`,
        recommendation: "Consider reducing or stopping the sulfonylurea or insulin, especially with any low glucose this stay. Prefer drugs that do not cause hypoglycemia.",
        basis: "ADA Standards of Care 2026, Older Adults: deintensify hypoglycemia-causing agents when A1c is below goal; A1c is less reliable in SNF stays.",
        rank: 4,
      });
    }
    const diabetes = problemOn(patient, "diabetes") || /diabet|\bdm\b|t2dm/i.test(patient.problems || "");
    const intensified = dc.some((med) => hasClass(med, "insulin") || hasClass(med, "glp1") || med.drugId === "tirzepatide");
    if (diabetes && patient.a1c > 10 && !intensified) {
      add({
        ruleId: "a1c-high",
        key: "a1c-high",
        category: "Guideline gap",
        severity: "moderate",
        drug: "Diabetes",
        title: `A1c ${patient.a1c}% with no GLP-1 RA, tirzepatide, or insulin at discharge`,
        why: `A1c is ${patient.a1c}%. Above 10%, oral agents alone rarely reach goal.`,
        recommendation: "Ask whether a GLP-1 RA or tirzepatide (preferred before insulin) or insulin (if catabolic or glucose is very high) should start, or name who will intensify at follow-up.",
        basis: "ADA Standards of Care 2026: consider insulin when A1c is above 10%, glucose is 300 mg/dL or more, or there are signs of catabolism; otherwise a GLP-1 RA is preferred before insulin.",
        rank: 5,
      });
    }
  }

  // 3c. Liver tests (ALT or AST at least 3 times the upper limit, 40 U/L).
  const lft = Math.max(patient.alt || 0, patient.ast || 0);
  if (lft >= 120) {
    const hits = unique(dc.filter((med) => (hasClass(med, "statin") ? V89_HEPATOTOXIC.statin : V89_HEPATOTOXIC[med.drugId])));
    for (const med of hits) {
      add({
        ruleId: "lft-hepatotoxic",
        key: med.drugId,
        category: "Monitor",
        severity: lft >= 200 ? "high" : "moderate",
        drug: lineLabel(med),
        title: `${med.label} with ${patient.alt != null && patient.alt >= patient.ast ? `ALT ${patient.alt}` : `AST ${patient.ast}`}`,
        why: `${lineLabel(med)} with liver enzymes about ${Math.round(lft / 40)} times the upper limit. ${hasClass(med, "statin") ? V89_HEPATOTOXIC.statin : V89_HEPATOTOXIC[med.drugId]}`,
        recommendation: "Confirm the prescriber knows and chose to continue, hold, or stop it, and that liver tests are rechecked at follow-up.",
        basis: "Product labeling for each drug; ULN taken as 40 U/L.",
        rank: 3,
      });
    }
    const apap = dc.filter((med) => med.drugId === "acetaminophen" || med.apapMg);
    const apapDaily = apap.reduce((sum, med) => sum + (med.apapMg || (med.drugId === "acetaminophen" ? med.strengthValue || 0 : 0)) * (med.dosesPerDay || 1), 0);
    if (apapDaily > 2000) {
      add({
        ruleId: "lft-apap",
        key: "acetaminophen",
        category: "Dose adjustment",
        severity: "moderate",
        drug: apap.map((med) => med.label).join(" + "),
        title: `Acetaminophen up to ${apapDaily} mg/day with elevated liver tests`,
        why: `ALT or AST is about ${Math.round(lft / 40)} times normal.`,
        recommendation: "Limit acetaminophen to 2 g/day while liver tests are elevated, and count combination products.",
        basis: "Expert consensus (AASLD-endorsed reviews): 2 g/day is the usual ceiling in liver disease.",
        rank: 3,
      });
    }
  }

  // 4. SNF: controlled substances need a prescription that travels with the patient.
  if (snf) {
    const SCHEDULED = new Set(["pregabalin", "lacosamide", "phenobarbital", "carisoprodol", "methylphenidate", "amphetamine", "dronabinol", "testosterone", "diphenoxylate-atropine", "modafinil", "armodafinil", "tramadol", "buprenorphine", "buprenorphine-naloxone"]);
    const list = dc.filter((med) => (hasClass(med, "opioid") && med.drugId !== "naloxone") || hasClass(med, "benzo") || hasClass(med, "zdrug") || hasClass(med, "stimulant") || SCHEDULED.has(med.drugId));
    if (list.length) {
      add({
        ruleId: "snf-controlled",
        key: "snf-controlled",
        category: "SNF requirement",
        severity: "info",
        drug: list.map((med) => med.label).join(", "),
        title: "Controlled substances going to a SNF",
        why: `${labels(list)}. The SNF's pharmacy needs a valid prescription for each controlled substance before it can dispense; a schedule II opioid cannot be supplied from the discharge order alone.`,
        recommendation: "Confirm a signed prescription (or e-prescription to the SNF pharmacy) with a quantity and stop date goes with the transfer, so doses are not missed on arrival. A faxed schedule II prescription is allowed for long-term care residents (21 CFR 1306.11(f)).",
        basis: "21 CFR 1306.11 and 1306.21 (prescriptions for schedule II–V substances); SNF transfer practice.",
        rank: 6,
      });
    }
  }
}


/* ----- v91: version shown on the site. Bump both with every release. ----- */
const APP_VERSION = "120";
const APP_RELEASED = "2026-12-25T05:00:00Z";

function formatVersionDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

/** "Version 91 · updated Dec 16, 2026, 7:20 AM". `updated` is when this copy was published, if known. */
function versionLabel(updated) {
  const when = formatVersionDate(updated || APP_RELEASED);
  return `Version ${APP_VERSION}${when ? ` · updated ${when}` : ""}`;
}

/* ----- v90: data for the cheat sheets page, built from the same tables the rules use ----- */
const ALLERGY_CROSS = [
  { allergy: "Penicillin", drugs: "Cephalosporins", risk: "About 1–2% overall; mostly from shared side chains. Dissimilar side chains (cefazolin, ceftriaxone, cefepime) are usually safe.", action: "Non-anaphylactic penicillin reaction: any cephalosporin. Penicillin anaphylaxis: a dissimilar side chain only (avoid cephalexin, cefadroxil, cefprozil and cefaclor after amoxicillin or ampicillin). SJS/TEN or DRESS: avoid and consult allergy.", rule: "allergy-pcn-ceph" },
  { allergy: "Penicillin", drugs: "Carbapenems (meropenem, ertapenem, imipenem)", risk: "Under 1%.", action: "Usually fine to give; document the decision. Avoid only after a severe non-IgE reaction.", rule: "allergy-pcn-carbapenem" },
  { allergy: "Penicillin or cephalosporin", drugs: "Aztreonam", risk: "Negligible, except ceftazidime (identical side chain).", action: "Safe with penicillin allergy. Avoid aztreonam with a ceftazidime allergy, and the reverse.", rule: "allergy-side-chain" },
  { allergy: "Aspirin (wheezing, hives, angioedema)", drugs: "Nonselective NSAIDs: ibuprofen, naproxen, ketorolac, diclofenac, meloxicam", risk: "High: COX-1 inhibition triggers aspirin-exacerbated respiratory disease and NSAID urticaria.", action: "Avoid. Acetaminophen is preferred; celecoxib is usually tolerated.", rule: "allergy-aspirin-nsaid" },
  { allergy: "Morphine or codeine (true allergy, not itching)", drugs: "Other phenanthrenes: hydromorphone, oxycodone, hydrocodone, oxymorphone", risk: "Possible within the group. Most reported reactions are itching or nausea from histamine release, which are not allergies.", action: "Confirm the reaction. If true allergy, fentanyl or methadone (different structural class) are less likely to cross-react.", rule: "allergy-opioid-cross" },
  { allergy: "Carbamazepine, phenytoin, lamotrigine, oxcarbazepine, phenobarbital", drugs: "Other aromatic anticonvulsants", risk: "Rash, SJS/TEN and DRESS cross-react in roughly 20–60%.", action: "Use levetiracetam, valproate or gabapentin unless neurology documents tolerance.", rule: "allergy-aromatic-aed" },
  { allergy: "Haloperidol, prochlorperazine, metoclopramide (dystonia, EPS)", drugs: "Other dopamine blockers, including promethazine", risk: "Extrapyramidal reactions recur across the group (not an allergy, but a real risk).", action: "Prefer ondansetron for nausea; note the reaction on the order.", rule: "allergy-dopamine-cross" },
  { allergy: "Sulfonamide antibiotic (SMX-TMP)", drugs: "Non-antibiotic sulfonamides: furosemide, HCTZ, celecoxib, sulfonylureas", risk: "Not meaningfully increased; the antibiotic's arylamine group is what causes the reaction.", action: "Usually fine to give; document it.", rule: "allergy-sulfa-nonabx" },
  { allergy: "ACE inhibitor (angioedema)", drugs: "ARBs, sacubitril/valsartan", risk: "ARB angioedema is uncommon but reported. Sacubitril/valsartan is contraindicated after ACE-inhibitor angioedema.", action: "ARB only with caution and counseling; never sacubitril/valsartan.", rule: "allergy-acei" },
  { allergy: "ACE inhibitor (cough)", drugs: "ARBs", risk: "None: cough is a bradykinin effect, not an allergy.", action: "Switch to an ARB.", rule: "" },
  { allergy: "Fluoroquinolone", drugs: "Other fluoroquinolones", risk: "Cross-reactivity is common.", action: "Avoid the class after an immediate reaction.", rule: "allergy-quinolone" },
  { allergy: "Any drug, reaction intolerance only (nausea, GI upset, headache)", drugs: "The same drug", risk: "Not an allergy.", action: "Document as an intolerance so it is not treated as an allergy later.", rule: "allergy-same-drug" },
];

const DRUG_LABEL = (id) => (DRUGS.find((drug) => drug.id === id) || {}).label || (id.charAt(0).toUpperCase() + id.slice(1));

function cheatsheetData() {
  const maxDose = Object.entries(MAX_DOSE).map(([id, limit]) => ({
    id, label: DRUG_LABEL(id), daily: limit.daily,
    older: limit.older ? `${limit.older.daily} mg at age ${limit.older.age}+` : "",
    renal: (limit.renal || []).map((band) => (band.daily === 0 ? `avoid at CrCl under ${band.below}` : `${band.daily} mg at CrCl under ${band.below}`)).join("; "),
    note: limit.note || "",
  })).sort((a, b) => a.label.localeCompare(b.label));
  const beersGroups = new Map();
  for (const drug of DRUGS.filter((item) => (item.classes || []).includes("beers"))) {
    const med = { drugId: drug.id, label: drug.label, classes: drug.classes, prn: false, raw: "", indication: "" };
    let step;
    try { step = beersPlan(med, {}); } catch (error) { step = null; }
    if (!step) continue;
    const key = `${step.plan}||${step.taper}`;
    if (!beersGroups.has(key)) beersGroups.set(key, { drugs: [], plan: step.plan, taper: step.taper });
    beersGroups.get(key).drugs.push(drug.label);
  }
  const beers = [...beersGroups.values()].map((group) => ({ ...group, drugs: group.drugs.sort() })).sort((a, b) => b.drugs.length - a.drugs.length);
  const mme = Object.entries(MME_FACTOR).filter(([id]) => !/-/.test(id)).map(([id, factor]) => ({ label: DRUG_LABEL(id), factor }));
  const steroid = Object.entries(PRED_EQUIV).map(([id, factor]) => ({ label: DRUG_LABEL(id), factor, equal: Math.round((5 / factor) * 100) / 100 }));
  const abx = Object.values(ABX_GUIDE).map((item) => ({ name: item.name, usual: item.usual, max: item.max, basis: item.basis }));
  return { maxDose, beers, mme, steroid, abx, allergy: ALLERGY_CROSS };
}

/* v90: which cheat-sheet section explains a card. */
function cheatsheetLink(card) {
  if (!card) return null;
  // Folded cards keep the rule ids of what they absorbed; try each, then fall back to the wording.
  const ids = [card.ruleId, ...((card.folded || []).map((item) => (typeof item === "string" ? item : item && item.ruleId)))].filter(Boolean);
  for (const ruleId of ids) {
    const hit = cheatsheetLinkFor({ ...card, ruleId });
    if (hit) return hit;
  }
  const text = `${card.reason || ""} ${card.title || ""}`;
  const fallback = [
    [/allerg/i, "allergy-text"], [/\bQT/i, "qt"], [/sedating|anticholinergic|beers|falls/i, "beers"],
    [/anticoagul|bleed|enoxaparin|warfarin|\bINR\b|antiplatelet/i, "anticoag"], [/naloxone|opioid|MME|morphine/i, "mme"],
    [/antibiotic|antimicrobial/i, "abx"], [/potassium|\bK\b [0-9]/i, "k-high"], [/CrCl|renal|kidney/i, "renal"],
    [/range or titratable|PRN|psychotropic/i, "prn-indication"], [/heart failure|\bHF\b/i, "hf"],
  ].find(([re]) => re.test(text));
  return fallback ? cheatsheetLinkFor({ ...card, ruleId: fallback[1] === "allergy-text" ? "allergy" : fallback[1] }) : null;
}

function cheatsheetLinkFor(card) {
  const id = String((card && card.ruleId) || "");
  const cat = String((card && card.category) || "");
  const drugText = String((card && card.drug) || "").split(" → ").pop();
  const word = (drugText.match(/^[A-Za-z][A-Za-z-]+/) || [""])[0].toLowerCase();
  const pick = (section, q = word) => ({ section, q, href: `cheatsheets.html?q=${encodeURIComponent(q)}#${section}` });
  if (/^allergy/.test(id)) return pick("allergy", "");
  if (id === "max-dose" || /^dose-/.test(id)) return pick("maxdose");
  if (/^guide-(?:hf|impef|arni)|ddi-nsaid-chf|vericiguat/.test(id)) return pick("hf", "");
  if (id === "ras-recheck") return pick("raise");
  if (/ach-chei|su-older/.test(id)) return pick("beers");
  if (/prn-indication|range-order/.test(id)) return pick("snf", "");
  if (/metformin-aki/.test(id)) return pick("renal");
  if (/serotonin|qt/.test(id) && !/^k-|hypok/.test(id)) return pick(/qt/.test(id) ? "qt" : "beers", /qt/.test(id) ? word : "");
  if (/hypok|k-low|low-k|mg-low/.test(id)) return pick("lower");
  if (/hyperk|k-high|^k-|potassium|kcl/.test(id)) return pick("raise");
  if (/beers|anticholinergic|deprescrib|falls|sedat|cns/.test(id)) return pick("beers");
  if (/anticoag|doac|warfarin|inr|antiplatelet|bleed|triple|apixaban|rivaroxaban|enoxaparin/.test(id)) return pick("anticoag");
  if (/abx|antibiotic|duration/.test(id)) return pick("abx", "");
  if (/mme|opioid|steroid|insulin|iv-po|ivpo/.test(id)) return pick("conv", "");
  if (/^snf|psychotrop|gdr/.test(id)) return pick("snf", "");
  if (/weight|obes/.test(id)) return pick("weight");
  if (/^hf|heart|hfref|gdmt|problem-hf/.test(id) || cat === "Heart failure") return pick("hf", "");
  if (/renal|crcl|ckd/.test(id) || cat === "Dose adjustment") return pick("renal");
  return null;
}


/* v118: more kidney dose bands. Each band is the labeled daily maximum below that CrCl (mL/min); doses in mg.
   They run through the same max-dose check as the table above, so a dose over the band is flagged with the band.
   Where the label gives a range by indication, the band uses the highest labeled regimen to avoid false flags. */
const V118_RENAL = {
  clarithromycin: { daily: 1000, renal: [{ below: 30, daily: 500 }], note: "CrCl under 30: half the dose (for example 250 mg BID or 500 mg daily). Per labeling." },
  ertapenem: { daily: 1000, renal: [{ below: 31, daily: 500 }], note: "CrCl 30 or under: 500 mg once daily. Per labeling." },
  meropenem: { daily: 6000, renal: [{ below: 51, daily: 4000 }, { below: 26, daily: 2000 }, { below: 10, daily: 1000 }], note: "For 1 g q8h: CrCl 26–50 1 g q12h; 10–25 500 mg q12h; under 10 500 mg q24h (meningitis doses scale up). Per labeling." },
  "piperacillin-tazobactam": { daily: 18000, renal: [{ below: 41, daily: 13500 }, { below: 20, daily: 9000 }], note: "CrCl 20–40: 2.25 g q6h (3.375 g q6h for nosocomial pneumonia); under 20: 2.25 g q8h (q6h for nosocomial pneumonia). Per labeling." },
  ceftazidime: { daily: 6000, renal: [{ below: 51, daily: 2000 }, { below: 31, daily: 1000 }, { below: 16, daily: 500 }], note: "CrCl 31–50: 1 g q12h; 16–30: 1 g q24h; 6–15: 500 mg q24h; 5 or under: 500 mg q48h. Per labeling." },
  cefadroxil: { daily: 2000, renal: [{ below: 51, daily: 1000 }, { below: 26, daily: 500 }, { below: 11, daily: 334 }], note: "1 g first dose, then CrCl 25–50: 500 mg q12h; 10–25: 500 mg q24h; under 10: 500 mg q36h. Per labeling." },
  famciclovir: { daily: 2000, renal: [{ below: 60, daily: 1000 }, { below: 40, daily: 500 }, { below: 20, daily: 250 }], note: "Zoster 500 mg q8h: CrCl 40–59 500 mg q12h; 20–39 500 mg q24h; under 20 250 mg q24h. Other indications differ. Per labeling." },
  entecavir: { daily: 1, renal: [{ below: 50, daily: 0.5 }, { below: 30, daily: 0.3 }, { below: 10, daily: 0.1 }], note: "0.5 mg daily usual (1 mg if lamivudine-refractory). CrCl 30–49: 0.25 mg daily (0.5); 10–29: 0.15 mg (0.3); under 10: 0.05 mg (0.1), or a longer interval. Per labeling." },
  emtricitabine: { daily: 200, renal: [{ below: 50, daily: 100 }, { below: 30, daily: 67 }, { below: 15, daily: 50 }], note: "Capsule 200 mg: CrCl 30–49 q48h; 15–29 q72h; under 15 q96h. Combination tablets have their own limits. Per labeling." },
  lamivudine: { daily: 300, renal: [{ below: 50, daily: 150 }, { below: 30, daily: 100 }, { below: 15, daily: 50 }, { below: 5, daily: 25 }], note: "HIV 300 mg/day: CrCl 30–49 150 mg daily; 15–29 150 mg then 100 mg daily; 5–14 150 mg then 50 mg daily; under 5 50 mg then 25 mg daily. HBV dosing is lower. Per labeling." },
  "tenofovir-df": { daily: 300, renal: [{ below: 50, daily: 150 }, { below: 30, daily: 86 }], note: "Tenofovir disoproxil 300 mg: CrCl 30–49 every 48 hours; 10–29 every 72–96 hours. Avoid in new kidney injury. Per labeling." },
  alogliptin: { daily: 25, renal: [{ below: 60, daily: 12.5 }, { below: 30, daily: 6.25 }], note: "CrCl 30–59: 12.5 mg daily; under 30: 6.25 mg daily. Per labeling." },
  desvenlafaxine: { daily: 400, renal: [{ below: 51, daily: 50 }, { below: 30, daily: 25 }], note: "CrCl 30–50: maximum 50 mg/day; under 30: 25 mg daily or 50 mg every other day. Per labeling." },
  venlafaxine: { daily: 375, renal: [{ below: 90, daily: 281 }, { below: 30, daily: 187.5 }], note: "Mild or moderate impairment: reduce the total daily dose by 25%; CrCl under 30 or dialysis: by 50% or more. Per labeling." },
  lacosamide: { daily: 400, renal: [{ below: 31, daily: 300 }], note: "CrCl 30 or under: maximum 300 mg/day. Per labeling." },
  solifenacin: { daily: 10, renal: [{ below: 30, daily: 5 }], note: "CrCl under 30: maximum 5 mg daily. Per labeling." },
  trospium: { daily: 40, renal: [{ below: 30, daily: 20 }], note: "CrCl under 30: 20 mg once daily at bedtime; avoid the ER capsule. Per labeling." },
  fesoterodine: { daily: 8, renal: [{ below: 30, daily: 4 }], note: "CrCl under 30: maximum 4 mg daily. Per labeling." },
  pramipexole: { daily: 4.5, renal: [{ below: 60, daily: 3 }, { below: 35, daily: 1.5 }], note: "IR: CrCl 35–59 twice daily, max 1.5 mg BID; 15–34 once daily, max 1.5 mg/day; under 15 not studied. Per labeling." },
  amantadine: { daily: 400, renal: [{ below: 51, daily: 100 }, { below: 30, daily: 50 }, { below: 15, daily: 29 }], note: "CrCl 30–50: 200 mg day 1 then 100 mg daily; 15–29: 200 mg then 100 mg every other day; under 15: 200 mg weekly. Per labeling." },
  cetirizine: { daily: 10, renal: [{ below: 31, daily: 5 }], note: "CrCl 11–31: 5 mg once daily. Per labeling." },
  levocetirizine: { daily: 5, renal: [{ below: 81, daily: 2.5 }, { below: 51, daily: 1.25 }, { below: 31, daily: 0.72 }], note: "CrCl 50–80: 2.5 mg daily; 30–50: 2.5 mg every other day; 10–30: 2.5 mg twice weekly; under 10: contraindicated. Per labeling." },
  paliperidone: { daily: 12, renal: [{ below: 80, daily: 6 }, { below: 50, daily: 3 }], note: "CrCl 50–79: start 3 mg, max 6 mg/day; 10–49: start 1.5 mg, max 3 mg/day; under 10: not recommended. Per labeling." },
  mycophenolate: { daily: 3000, renal: [{ below: 25, daily: 2000 }], note: "Kidney transplant with GFR under 25 after the early period: avoid more than 1 g BID. Per labeling." },
};
for (const [id, v] of Object.entries(V118_RENAL)) {
  MAX_DOSE[id] = Object.assign({}, MAX_DOSE[id] || {}, { daily: MAX_DOSE[id] && MAX_DOSE[id].daily ? MAX_DOSE[id].daily : v.daily, renal: v.renal });
  RENAL_NOTES[id] = Object.assign({}, RENAL_NOTES[id] || {}, { note: v.note });
}
// v118: notes for the drugs that have their own kidney rule in applyV112Renal (rule: true keeps them out of the review list).
Object.assign(RENAL_NOTES, {
  tizanidine: { rule: true, note: "CrCl under 25: lower individual doses, start 2 mg, titrate slowly. Per labeling." },
  methotrexate: { rule: true, note: "Avoid low-dose methotrexate at CrCl under 30; reduce about 50% at 30–59. ACR and labeling." },
  ethambutol: { rule: true, note: "CrCl under 30: 15–25 mg/kg three times weekly. ATS/CDC/IDSA." },
  tapentadol: { rule: true, note: "CrCl under 30: not recommended. Per labeling." },
  gemfibrozil: { rule: true, note: "Severe kidney impairment: contraindicated. Per labeling." },
  hydromorphone: { rule: true, note: "Start at 50% of the usual dose (moderate impairment) or 25% (severe). Per labeling." },
  risperidone: { rule: true, note: "CrCl under 30: start 0.5 mg BID, titrate by 0.5 mg BID or less. Per labeling." },
  oxcarbazepine: { rule: true, note: "CrCl under 30: start 300 mg/day, titrate slowly. Per labeling." },
});
// v118: kidney notes without a fixed band. These show in the CrCl-under-60 review list.
Object.assign(RENAL_NOTES, {
  oxycodone: Object.assign({ note: "Kidney impairment raises levels: start at the low end and titrate. Per labeling." }, RENAL_NOTES.oxycodone || {}),
  hydrocodone: Object.assign({ note: "Start at the low end in kidney impairment and titrate. Per labeling." }, RENAL_NOTES.hydrocodone || {}),
  mirtazapine: Object.assign({ note: "Clearance falls about 30% at CrCl 11–39 and 50% under 10: use with caution, lower doses. Per labeling." }, RENAL_NOTES.mirtazapine || {}),
  bupropion: Object.assign({ note: "Kidney impairment: consider a lower dose or less frequent dosing. Per labeling." }, RENAL_NOTES.bupropion || {}),
  cyclosporine: Object.assign({ note: "Nephrotoxic: dose by levels and monitor SCr. Per labeling." }, RENAL_NOTES.cyclosporine || {}),
});

/* v112: kidney dose checks for drugs that only had a reminder note. Each check uses the drug's labeled CrCl band.
   "New" means the drug is not on the prior-to-admission list, for checks about starting doses. */
/* v119: antibiotic kidney bands (per labeling), using the same max-dose check as v118. */
const V119_RENAL = {
  cefazolin: { daily: 12000, renal: [{ below: 35, daily: 4000 }, { below: 11, daily: 2000 }], note: "CrCl 35–54: full dose, every 8 hours or longer; 11–34: half the usual dose every 12 hours; 10 or under: half the usual dose every 18–24 hours. Per labeling." },
  ampicillin: { daily: 14000, renal: [{ below: 51, daily: 8000 }, { below: 10, daily: 4000 }], note: "IV ampicillin: CrCl 10–50 every 6–12 hours; under 10 every 12–24 hours. Per labeling and Sanford." },
  "ampicillin-sulbactam": { daily: 12000, renal: [{ below: 30, daily: 6000 }, { below: 15, daily: 3000 }], note: "CrCl 30 or more: every 6–8 hours; 15–29: every 12 hours; 5–14: every 24 hours. Per labeling." },
  aztreonam: { daily: 8000, renal: [{ below: 31, daily: 4000 }, { below: 10, daily: 2000 }], note: "After a normal first dose: CrCl 10–30 half the dose; under 10 a quarter of the dose, same interval. Per labeling." },
};
for (const [id, v] of Object.entries(V119_RENAL)) {
  MAX_DOSE[id] = Object.assign({}, MAX_DOSE[id] || {}, { daily: MAX_DOSE[id] && MAX_DOSE[id].daily ? MAX_DOSE[id].daily : v.daily, renal: v.renal });
  RENAL_NOTES[id] = Object.assign({}, RENAL_NOTES[id] || {}, { note: v.note });
}
Object.assign(RENAL_NOTES, {
  vancomycin: { rule: true, note: "IV: dose by AUC (400–600) or level. Usual start 15–20 mg/kg; interval about q8–12h at CrCl 50+, q24h at 30–49, q24–48h at 15–29, by level under 15. Oral vancomycin needs no adjustment." },
  gentamicin: { rule: true, note: "Extended interval 5–7 mg/kg: q24h at CrCl 60+, q36h at 40–59, q48h at 20–39, by level under 20 (Hartford). Traditional dosing: lengthen the interval and dose by levels." },
  tobramycin: { rule: true, note: "Same as gentamicin: extended interval q24h at CrCl 60+, q36h at 40–59, q48h at 20–39 (Hartford). Inhaled tobramycin is not adjusted." },
  amikacin: { rule: true, note: "15 mg/kg extended interval: q24h at CrCl 60+, q36h at 40–59, q48h at 20–39, by level under 20." },
  daptomycin: { rule: true, note: "CrCl under 30 (including dialysis): the same mg/kg dose every 48 hours. Per labeling." },
});

/** v119: an IV vancomycin order (route IV, an infusion word, or a mg/kg dose). */
function vancoLooksIv(m) {
  return m.route === "iv" || /\b(?:infus\w*|ivpb|piggyback|picc)\b|mg\s*\/\s*kg/i.test(m.raw || "");
}

/** v119: antibiotic checks. IV vancomycin dose and interval, oral vancomycin for C. difficile, aminoglycosides, daptomycin, penicillin G. */
function applyV119Abx({ add, patient, dc, crcl }) {
  const meds = dc.filter((m) => m.drugId && !m.unparsed && !m.held);
  const kg = Number(patient && patient.weightKg) > 0 ? Number(patient.weightKg) : null;
  const built = kg ? bodyWeights(patient.heightCm, kg, patient.sex) : null;
  const mgOf = (m) => (m.strengthUnit === "mg" ? m.strengthValue : m.strengthUnit === "g" && m.strengthValue != null ? m.strengthValue * 1000 : null);
  const perKgWritten = (m) => { const x = /(\d+(?:\.\d+)?)\s*mg\s*\/\s*kg/i.exec(m.raw || ""); return x ? Number(x[1]) : null; };
  const round1 = (v) => Math.round(v * 10) / 10;
  const per = (m) => m.dosesPerDay || null;
  const intervalText = (m) => ({ daily: "every 24 hours", bid: "every 12 hours", tid: "every 8 hours", qid: "every 6 hours", q4h: "every 4 hours", q6h: "every 6 hours", q8h: "every 8 hours", q12h: "every 12 hours", q48h: "every 48 hours" }[m.frequencyCode] || (m.frequencyCode ? String(m.frequencyCode) : "this interval"));
  const onLevel = (m) => /\b(?:per|by)\s+(?:level|trough|auc|pharmacy|protocol)\b|\bpharmacy to dose\b|\bper pharmacy\b/i.test(m.raw || "");
  const done = new Set();
  const once = (k) => (done.has(k) ? false : (done.add(k), true));
  const vancoIv = vancoLooksIv;

  for (const med of meds) {
    const id = med.drugId;
    const label = lineLabel(med);
    const mg = mgOf(med);
    const daily = totalDailyAmount(med);

    if (id === "vancomycin") {
      const iv = vancoIv(med);
      // v119: each vancomycin order without a route gets its own question; IV checks run once.
      if (!iv) {
        if (!once(`vanco-route:${med.raw}`)) continue;
        const cdLike = mg != null && (mg === 125 || mg === 500) && med.dosesPerDay === 4;
        add({
          ruleId: "vanco-route", key: id, category: "Unclear sig", severity: "high", drug: label,
          title: "Vancomycin with no route: oral or IV?",
          why: `${label} has no route. Oral vancomycin (C. difficile) and IV vancomycin are different treatments.${cdLike ? ` ${mg} mg four times daily looks like oral C. difficile dosing.` : ""}`,
          recommendation: "CLARIFY the route. Write PO (capsule or oral solution) for C. difficile, or IV with the dose, interval, and level plan.",
          basis: "ISMP: route omissions are a common cause of wrong-route errors. Oral vancomycin is not absorbed.",
          rank: 0,
        });
        continue;
      }
      if (!once("vanco")) continue;
      const written = perKgWritten(med);
      const loading = /\bload\w*/i.test(med.raw || "");
      const doseKg = written != null ? written : mg != null && kg ? round1(mg / kg) : null;
      if (doseKg != null) {
        const hi = loading ? 35 : 22.5;
        if (doseKg > hi || (!loading && doseKg < 10)) {
          add({
            ruleId: "vanco-dose", key: id, category: "Dose adjustment", severity: doseKg > hi ? "moderate" : "low", drug: label,
            title: `Vancomycin ${doseKg} mg/kg per dose${loading ? " (loading)" : ""} is ${doseKg > hi ? "above" : "below"} the usual range`,
            why: `${label}${written == null ? ` at ${kg} kg actual weight` : ""}. Usual ${loading ? "loading dose is 20–35 mg/kg (maximum about 3 g)" : "maintenance dose is 15–20 mg/kg actual body weight per dose"}.`,
            recommendation: "CONFIRM the dose with the pharmacy vancomycin protocol and the AUC or level plan.",
            basis: "ASHP/IDSA/PIDS/SIDP 2020 vancomycin consensus guideline.",
            rank: 2,
          });
        }
      }
      if (mg != null && mg > 3000) {
        add({ ruleId: "vanco-dose-max", key: id, category: "Dose adjustment", severity: "high", drug: label, title: `Vancomycin ${mg} mg in one dose`, why: `${label}. Single doses above about 3 g are not recommended, even for loading.`, recommendation: "CLARIFY the dose.", basis: "ASHP/IDSA/PIDS/SIDP 2020 vancomycin consensus guideline.", rank: 1 });
      } else if (!loading && daily != null && daily > 4000) {
        add({ ruleId: "vanco-daily-4g", key: id, category: "Monitor", severity: "moderate", drug: label, title: `Vancomycin ${daily} mg/day: kidney injury risk`, why: `${label}. Kidney injury is more common above 4 g/day and with AUC above 600.`, recommendation: "CONFIRM an AUC-guided plan and SCr at least twice weekly at first.", basis: "ASHP/IDSA/PIDS/SIDP 2020 vancomycin consensus guideline.", rank: 2 });
      }
      const n = per(med);
      if (crcl != null && n != null && !loading && !onLevel(med)) {
        let msg = "";
        if (crcl < 15 && n >= 1) msg = `At CrCl under 15, vancomycin is usually dosed by level rather than on a fixed schedule.`;
        else if (crcl < 30 && n >= 2) msg = `At CrCl 15–29, the usual interval is every 24–48 hours.`;
        else if (crcl < 50 && n >= 3) msg = `At CrCl 30–49, the usual interval is every 24 hours (sometimes every 12 hours with lower doses).`;
        if (msg) {
          add({
            ruleId: "renal-vancomycin", key: id, category: "Dose adjustment", severity: "moderate", drug: label,
            title: `Vancomycin ${intervalText(med)} at CrCl ${crcl}: interval may be too short`,
            why: `${label}. CrCl is ${crcl} mL/min. ${msg}`,
            recommendation: "CONFIRM the interval with the pharmacy protocol, AUC or trough, and the current SCr trend.",
            basis: "ASHP/IDSA/PIDS/SIDP 2020 vancomycin consensus guideline; typical empiric nomograms.",
            rank: 2,
          });
        }
      }
      const pt = meds.find((m) => m.drugId === "piperacillin-tazobactam");
      if (pt && once("vanco-pt")) {
        add({
          ruleId: "vanco-piptazo", key: "vancomycin+piperacillin-tazobactam", category: "DDI", severity: "moderate", drug: `${label}; ${lineLabel(pt)}`,
          title: "Vancomycin with piperacillin/tazobactam: more kidney injury",
          why: "This pair has higher rates of acute kidney injury than vancomycin with cefepime or meropenem.",
          recommendation: "CONSIDER whether both are still needed or an alternative to piperacillin/tazobactam fits. If continued, check SCr at least twice weekly.",
          basis: "Multiple cohort studies and meta-analyses (for example Luther 2018, Crit Care Med).",
          rank: 2,
        });
      }
    }

    if (id === "vancomycin-oral" && once("vanco-oral")) {
      const text = `${med.raw || ""} ${med.indication || ""}`;
      const taper = /\b(?:taper\w*|pulse\w*|prophyla\w*|recurr\w*|then|every other day|every (?:2|3|two|three) days|q(?:48|72)h?)\b/i.test(text);
      const n = per(med);
      let problem = "";
      if (mg != null && ![125, 250, 500].includes(mg)) problem = `${mg} mg is not a usual oral vancomycin dose.`;
      else if (mg === 250 && n === 4) problem = "250 mg four times daily is above the 125 mg standard dose for a first or recurrent episode.";
      else if (!taper && n != null && n !== 4) problem = `Treatment is four times daily; ${intervalText(med)} fits a taper or prophylaxis only.`;
      if (problem) {
        add({
          ruleId: "vanco-oral-dose", key: id, category: "Dose adjustment", severity: "moderate", drug: label,
          title: "Oral vancomycin dose or schedule is unusual",
          why: `${label}. ${problem}`,
          recommendation: "CONFIRM against C. difficile dosing: 125 mg PO four times daily for 10 days (500 mg four times daily for fulminant disease); for recurrence, a tapered and pulsed course or fidaxomicin. Oral vancomycin needs no levels or kidney adjustment.",
          basis: "IDSA/SHEA 2021 C. difficile focused update.",
          rank: 2,
        });
      }
    }

    if (["gentamicin", "tobramycin", "amikacin"].includes(id) && !["inh", "ophth", "otic", "topical"].includes(med.route) && once(`ag-${id}`)) {
      const ibw = built ? built.ibw : null;
      const dosingKg = kg == null ? null : ibw == null ? kg : kg < ibw ? kg : built.obese ? built.adj : ibw;
      const written = perKgWritten(med);
      const doseKg = written != null ? written : mg != null && dosingKg ? round1(mg / dosingKg) : null;
      const ceiling = id === "amikacin" ? 25 : 7.5;
      const extended = doseKg != null ? doseKg >= (id === "amikacin" ? 12 : 4) : per(med) === 1;
      if (doseKg != null && doseKg > ceiling) {
        add({ ruleId: `ag-dose-${id}`, key: id, category: "Dose adjustment", severity: "high", drug: label, title: `${med.label} ${doseKg} mg/kg per dose is above the usual maximum`, why: `${label}${written == null ? ` at a dosing weight of ${round1(dosingKg)} kg${ibw ? " (IBW, or adjusted weight if obese)" : " (no height, so actual weight)"}` : ""}. Usual extended-interval dose is ${id === "amikacin" ? "15–20" : "5–7"} mg/kg.`, recommendation: "CLARIFY the dose and the dosing weight.", basis: "Hartford extended-interval aminoglycoside protocol; Sanford Guide.", rank: 1 });
      }
      const n = per(med);
      if (crcl != null && n != null && !onLevel(med)) {
        let msg = "";
        if (crcl < 20) msg = "Under CrCl 20, extended-interval dosing is not recommended; use traditional dosing guided by levels.";
        else if (extended && n >= 1 && crcl < 60) msg = `Extended-interval dosing at CrCl ${crcl} is usually every ${crcl < 40 ? "48" : "36"} hours (Hartford).`;
        else if (!extended && n >= 2 && crcl < 60) msg = "Traditional dosing every 8–12 hours accumulates at CrCl under 60; lengthen the interval and dose by levels.";
        if (msg) {
          add({ ruleId: `renal-${id}`, key: id, category: "Dose adjustment", severity: "moderate", drug: label, title: `${med.label} ${intervalText(med)} at CrCl ${crcl}: interval may be too short`, why: `${label}. CrCl is ${crcl} mL/min. ${msg}`, recommendation: "CONFIRM the interval with the pharmacy protocol and a level (random level for extended interval, peak and trough for traditional).", basis: "Hartford extended-interval aminoglycoside nomogram; Sanford Guide.", rank: 2 });
        }
      }
    }

    if (id === "daptomycin" && once("dapto")) {
      const written = perKgWritten(med);
      const doseKg = written != null ? written : mg != null && kg ? round1(mg / kg) : null;
      if (doseKg != null && (doseKg > 12 || doseKg < 4)) {
        add({ ruleId: "dapto-dose", key: id, category: "Dose adjustment", severity: "moderate", drug: label, title: `Daptomycin ${doseKg} mg/kg is outside the usual 4–12 mg/kg`, why: `${label}${written == null ? ` at ${kg} kg actual weight` : ""}. Labeled doses are 4 mg/kg (skin infection) and 6 mg/kg (bacteremia); 8–12 mg/kg is used for severe infections.`, recommendation: "CONFIRM the dose and the weight used.", basis: "Per labeling; IDSA MRSA guideline.", rank: 2 });
      }
      if (crcl != null && crcl < 30 && per(med) != null && per(med) >= 1) {
        add({ ruleId: "renal-daptomycin", key: id, category: "Dose adjustment", severity: "moderate", drug: label, title: `Daptomycin ${intervalText(med)} at CrCl ${crcl}: labeled interval is every 48 hours`, why: `${label}. CrCl is ${crcl} mL/min. Under CrCl 30, including dialysis, the same mg/kg dose is given every 48 hours.`, recommendation: "CLARIFY to every 48 hours (after dialysis on dialysis days).", basis: "Per labeling — daptomycin.", rank: 2 });
      }
      const statin = meds.find((m) => hasClass(m, "statin"));
      if (statin) {
        // The existing daptomycin-statin interaction flag covers this pair.
      } else if (!/\bcpk\b|\bck\b|creatine kinase/i.test(`${med.raw || ""} ${patient.monitoringNotes || ""}`)) {
        add({ ruleId: "dapto-cpk", key: id, category: "Monitor", severity: "low", drug: label, title: "Daptomycin: weekly CPK not ordered", why: `${label}. Daptomycin can cause myopathy.`, recommendation: "Add weekly CPK and ask the patient to report muscle pain or weakness.", basis: "Per labeling — daptomycin.", rank: 3 });
      }
    }

    if (id === "penicillin" && (med.route === "iv" || /penicillin\s*g|units/i.test(med.raw || "")) && crcl != null && crcl < 50 && once("pen-g")) {
      add({ ruleId: "renal-penicillin", key: id, category: "Dose adjustment", severity: "moderate", drug: label, title: `IV penicillin G at CrCl ${crcl}`, why: `${label}. CrCl is ${crcl} mL/min. ${crcl < 10 ? "Under CrCl 10: a full first dose, then 25–50% of the usual dose" : "CrCl 10–50: a full first dose, then about 75% of the usual dose"} at the usual interval. High doses cause seizures in kidney impairment.`, recommendation: "CONFIRM the dose is reduced for kidney function.", basis: "Per labeling — penicillin G potassium; Sanford Guide.", rank: 2 });
    }
  }
}

/* v120: more antibiotic and antiviral kidney bands (per labeling). Daily totals in mg. */
const V120_RENAL = {
  imipenem: { daily: 4000, renal: [{ below: 90, daily: 3000 }, { below: 60, daily: 2000 }, { below: 30, daily: 1000 }], note: "For 500 mg q6h: CrCl 60–89 400 mg q6h; 30–59 300 mg q6h; 15–29 200 mg q6h; under 15 only with dialysis. Seizure risk rises with doses too high for kidney function. Per labeling." },
  trimethoprim: { daily: 200, renal: [{ below: 31, daily: 100 }], note: "CrCl 15–30: half the usual dose; under 15: not recommended. Per labeling." },
  cefiderocol: { daily: 8000, renal: [{ below: 120, daily: 6000 }, { below: 60, daily: 4500 }, { below: 30, daily: 3000 }, { below: 15, daily: 1500 }], note: "CrCl 120+: 2 g q6h; 60–119: 2 g q8h; 30–59: 1.5 g q8h; 15–29: 1 g q8h; under 15: 0.75 g q12h. Per labeling." },
  ceftaroline: { daily: 1800, renal: [{ below: 51, daily: 800 }, { below: 31, daily: 600 }, { below: 15, daily: 400 }], note: "For 600 mg q12h: CrCl 31–50 400 mg q12h; 15–30 300 mg q12h; under 15 200 mg q12h. Per labeling." },
  cefoxitin: { daily: 12000, renal: [{ below: 51, daily: 6000 }, { below: 30, daily: 4000 }, { below: 10, daily: 2000 }], note: "CrCl 30–50: 1–2 g q8–12h; 10–29: 1–2 g q12–24h; 5–9: 0.5–1 g q12–24h. Per labeling." },
  cefotaxime: { daily: 12000, renal: [{ below: 20, daily: 6000 }], note: "CrCl under 20: half the usual dose. Per labeling." },
  cefprozil: { daily: 1000, renal: [{ below: 30, daily: 500 }], note: "CrCl under 30: half the usual dose at the usual interval. Per labeling." },
  cefixime: { daily: 400, renal: [{ below: 61, daily: 300 }, { below: 21, daily: 200 }], note: "CrCl 21–60 or hemodialysis: 75% of the dose (300 mg/day); 20 or under or CAPD: 50% (200 mg/day). Per labeling." },
  "ceftazidime-avibactam": { daily: 7500, renal: [{ below: 51, daily: 3750 }, { below: 31, daily: 1880 }, { below: 16, daily: 940 }, { below: 6, daily: 470 }], note: "2.5 g q8h usual. CrCl 31–50: 1.25 g q8h; 16–30: 0.94 g q12h; 6–15: 0.94 g q24h; 5 or under: 0.94 g q48h. Per labeling." },
  "ceftolozane-tazobactam": { daily: 9000, renal: [{ below: 51, daily: 4500 }, { below: 30, daily: 2250 }, { below: 15, daily: 1125 }], note: "Usual 1.5 g q8h (3 g q8h for pneumonia). CrCl 30–50: 750 mg q8h (1.5 g q8h pneumonia); 15–29: 375 mg q8h (750 mg q8h pneumonia); dialysis: a loading dose then 150 mg q8h (450 mg pneumonia). Per labeling." },
  "meropenem-vaborbactam": { daily: 12000, renal: [{ below: 50, daily: 6000 }, { below: 30, daily: 4000 }, { below: 15, daily: 2000 }], note: "4 g q8h usual. CrCl 30–49: 2 g q8h; 15–29: 2 g q12h; under 15: 1 g q12h. Per labeling." },
  "imipenem-relebactam": { daily: 5000, renal: [{ below: 90, daily: 4000 }, { below: 60, daily: 3000 }, { below: 30, daily: 2000 }], note: "1.25 g q6h usual. CrCl 60–89: 1 g q6h; 30–59: 0.75 g q6h; 15–29: 0.5 g q6h; under 15: only with dialysis. Per labeling." },
  ofloxacin: { daily: 800, renal: [{ below: 51, daily: 400 }, { below: 20, daily: 200 }], note: "CrCl 20–50: the usual dose every 24 hours; under 20: half the dose every 24 hours. Per labeling." },
};
for (const [id, v] of Object.entries(V120_RENAL)) {
  MAX_DOSE[id] = Object.assign({}, MAX_DOSE[id] || {}, { daily: MAX_DOSE[id] && MAX_DOSE[id].daily ? MAX_DOSE[id].daily : v.daily, renal: v.renal });
  RENAL_NOTES[id] = Object.assign({}, RENAL_NOTES[id] || {}, { note: v.note });
}
Object.assign(RENAL_NOTES, {
  "nirmatrelvir-ritonavir": { rule: true, note: "eGFR 30–59: 150 mg nirmatrelvir with 100 mg ritonavir BID (the renal dose pack). Under 30: check current labeling; a reduced once-daily regimen has been added for severe impairment and dialysis. Many drug interactions (ritonavir)." },
  ganciclovir: { rule: true, note: "IV induction 5 mg/kg q12h: CrCl 50–69 2.5 mg/kg q12h; 25–49 2.5 mg/kg q24h; 10–24 1.25 mg/kg q24h; under 10 1.25 mg/kg three times weekly after dialysis. Per labeling." },
  pyrazinamide: { rule: true, note: "CrCl under 30: 25–35 mg/kg three times weekly (after dialysis). ATS/CDC/IDSA." },
  dalbavancin: { rule: true, note: "CrCl under 30, not on dialysis: 1,125 mg once (or 750 mg then 375 mg a week later). Per labeling." },
  telavancin: { rule: true, note: "CrCl 30–50: 7.5 mg/kg q24h; 10–29: 10 mg/kg q48h. Less effective for pneumonia at CrCl 50 or under. Nephrotoxic. Per labeling." },
  flucytosine: { rule: true, note: "25 mg/kg q6h usual. CrCl 20–40: q12h; 10–20: q24h; under 10: by level. Keep peak 30–80 mcg/mL. Per labeling." },
  foscarnet: { note: "Dosed by the labeled CrCl-per-kg table at every dose; nephrotoxic. Hydrate and check SCr, Mg, K, Ca and phosphate. Per labeling." },
  cidofovir: { rule: true, note: "Contraindicated with SCr over 1.5, CrCl 55 or under, or urine protein 100 mg/dL or more. Give with probenecid and hydration. Per labeling." },
  colistimethate: { note: "Dose by the CrCl table (labeling or the 2019 international polymyxin guideline). Nephrotoxic. Polymyxin B needs no kidney adjustment." },
  methenamine: { rule: true, note: "Labeling contraindicates methenamine in renal insufficiency; many avoid it under CrCl 30. Needs acidic urine." },
  // Voriconazole has no note: only the IV form is affected, and applyV120Abx checks it.
});

/** v120: kidney rules for the antimicrobials above that are dosed by weight, by interval, or not at all. */
function applyV120Abx({ add, patient, dc, crcl }) {
  if (crcl == null) return;
  const kg = Number(patient && patient.weightKg) > 0 ? Number(patient.weightKg) : null;
  const mgOf = (m) => (m.strengthUnit === "mg" ? m.strengthValue : m.strengthUnit === "g" && m.strengthValue != null ? m.strengthValue * 1000 : null);
  const perKg = (m) => { const x = /(\d+(?:\.\d+)?)\s*mg\s*\/\s*kg/i.exec(m.raw || ""); if (x) return Number(x[1]); const mg = mgOf(m); return mg != null && kg ? Math.round((mg / kg) * 100) / 100 : null; };
  const seen = new Set();
  const flag = (med, severity, title, why, recommendation, basis) => add({ ruleId: `renal-${med.drugId}`, key: med.drugId, category: "Dose adjustment", severity, drug: lineLabel(med), title, why: `${lineLabel(med)}. CrCl is ${crcl} mL/min. ${why}`, recommendation, basis, rank: 2 });
  for (const med of dc) {
    if (!med.drugId || med.unparsed || med.held || seen.has(med.drugId)) continue;
    seen.add(med.drugId);
    const id = med.drugId;
    const n = med.dosesPerDay || null;
    const mg = mgOf(med);
    const raw = med.raw || "";
    if (id === "nirmatrelvir-ritonavir") {
      const full = /\b300\b/.test(raw) || mg === 300 || /\b(?:2|two)\s*(?:pink\s*)?(?:nirmatrelvir\s*)?tab/i.test(raw);
      const reduced = /\b150\b/.test(raw) || /renal|reduced/i.test(raw);
      if (crcl < 30) flag(med, "moderate", `Paxlovid at CrCl ${crcl}: check the severe-impairment dosing`, "Original labeling did not recommend Paxlovid under eGFR 30; current labeling adds a reduced once-daily regimen for severe impairment and dialysis.", "CONFIRM the regimen against current labeling, and check interactions with ritonavir.", "Per labeling — nirmatrelvir/ritonavir.");
      else if (crcl < 60 && full && !reduced) flag(med, "high", `Paxlovid full dose at CrCl ${crcl}`, "At eGFR 30–59 the dose is 150 mg nirmatrelvir (one tablet) with 100 mg ritonavir twice daily, the renal dose pack.", "CLARIFY to the renal dose pack: nirmatrelvir 150 mg + ritonavir 100 mg BID for 5 days.", "Per labeling — nirmatrelvir/ritonavir.");
    } else if (id === "trimethoprim" && crcl < 15) {
      flag(med, "moderate", `Trimethoprim at CrCl ${crcl}: not recommended`, "Labeling does not recommend trimethoprim under CrCl 15. It also raises potassium.", "CLARIFY an alternative or confirm with the prescriber.", "Per labeling — trimethoprim.");
    } else if (id === "imipenem" && crcl < 15 && !/dialysis|\bhd\b/i.test(`${raw} ${patient.problems || ""}`)) {
      flag(med, "moderate", `Imipenem at CrCl ${crcl}`, "Under CrCl 15, imipenem is used only if dialysis starts within 48 hours; seizure risk rises.", "CLARIFY an alternative or confirm dialysis.", "Per labeling — imipenem/cilastatin.");
    } else if (id === "ganciclovir") {
      const dose = perKg(med);
      const allowed = crcl >= 70 ? 10 : crcl >= 50 ? 5 : crcl >= 25 ? 2.5 : crcl >= 10 ? 1.25 : 0.54;
      if (dose != null && n != null && dose * n > allowed * 1.1) flag(med, "high", `Ganciclovir ${Math.round(dose * n * 100) / 100} mg/kg/day at CrCl ${crcl}`, `The labeled induction maximum at this CrCl is ${allowed} mg/kg/day. Ganciclovir causes marrow suppression when it builds up.`, "CLARIFY the dose from the labeled CrCl table. Check CBC at least weekly.", "Per labeling — ganciclovir.");
    } else if (id === "pyrazinamide" && crcl < 30 && n != null && n >= 1) {
      flag(med, "moderate", `Pyrazinamide daily at CrCl ${crcl}`, "Under CrCl 30, pyrazinamide is given three times weekly (25–35 mg/kg), after dialysis.", "CLARIFY to three times weekly.", "ATS/CDC/IDSA tuberculosis treatment guideline.");
    } else if (id === "dalbavancin" && crcl < 30 && !/dialysis|\bhd\b/i.test(raw) && mg != null && (mg === 1500 || mg === 1000)) {
      flag(med, "moderate", `Dalbavancin ${mg} mg at CrCl ${crcl}`, `Under CrCl 30 (not on dialysis) the dose is ${mg === 1500 ? "1,125 mg once" : "750 mg, then 375 mg one week later"}.`, "CLARIFY the reduced dose.", "Per labeling — dalbavancin.");
    } else if (id === "telavancin" && crcl <= 50) {
      const dose = perKg(med);
      const ok = crcl >= 30 ? dose == null || dose <= 7.6 : n == null || n <= 0.5;
      if (!ok) flag(med, "moderate", `Telavancin at CrCl ${crcl}`, `${crcl >= 30 ? "CrCl 30–50: 7.5 mg/kg every 24 hours." : "CrCl 10–29: 10 mg/kg every 48 hours."} It is less effective for pneumonia at CrCl 50 or under and is nephrotoxic.`, "CLARIFY the dose and consider an alternative.", "Per labeling — telavancin.");
    } else if (id === "flucytosine" && n != null && ((crcl < 40 && n > 2) || (crcl < 20 && n > 1))) {
      flag(med, "moderate", `Flucytosine ${n} times daily at CrCl ${crcl}`, "Usual 25 mg/kg q6h; CrCl 20–40 every 12 hours, 10–20 every 24 hours, under 10 by level.", "CLARIFY the interval and order a flucytosine level (peak 30–80 mcg/mL).", "Per labeling — flucytosine.");
    } else if (id === "cidofovir" && crcl <= 55) {
      flag(med, "high", `Cidofovir at CrCl ${crcl}: contraindicated`, "Labeling contraindicates cidofovir at CrCl 55 or under, SCr over 1.5, or significant proteinuria.", "CLARIFY an alternative with the prescriber.", "Per labeling — cidofovir.");
    } else if (id === "methenamine" && crcl < 30) {
      flag(med, "moderate", `Methenamine at CrCl ${crcl}`, "Labeling contraindicates methenamine in renal insufficiency.", "CONSIDER stopping or confirm the benefit with the prescriber.", "Per labeling — methenamine.");
    } else if (id === "voriconazole" && crcl < 50 && (med.route === "iv" || /\b(?:infus\w*|ivpb)\b/i.test(raw))) {
      flag(med, "moderate", `IV voriconazole at CrCl ${crcl}`, "The IV vehicle (cyclodextrin) accumulates under CrCl 50.", "CONSIDER oral voriconazole (no kidney adjustment), or confirm the IV benefit and monitor SCr.", "Per labeling — voriconazole.");
    }
  }
}

function applyV112Renal({ add, pta, dc, crcl }) {
  if (crcl == null) return;
  const homeHas = (id) => pta.some((m) => m.drugId === id);
  const day = (m) => totalDailyAmount(m);
  const flag = (med, severity, title, why, recommendation, basis) => add({
    ruleId: `renal-${med.drugId}`, key: med.drugId, category: "Dose adjustment", severity, drug: lineLabel(med),
    title, why: `${lineLabel(med)}. CrCl is ${crcl} mL/min. ${why}`, recommendation, basis, rank: 2,
  });
  const seen = new Set();
  for (const med of dc) {
    if (!med.drugId || med.unparsed || med.held || seen.has(med.drugId)) continue;
    seen.add(med.drugId);
    const id = med.drugId;
    const isNew = !homeHas(id);
    const mg = med.strengthUnit === "mg" ? med.strengthValue : med.strengthUnit === "g" && med.strengthValue != null ? med.strengthValue * 1000 : null;
    const total = day(med);
    // Rivaroxaban and dofetilide already have their own kidney checks (renal-doac, renal-dofetilide).
    if (id === "edoxaban") {
      if (crcl < 15) flag(med, "high", `Edoxaban at CrCl ${crcl}: not recommended`, "Labeling does not recommend edoxaban under CrCl 15.", "CLARIFY another anticoagulant.", "Per labeling — edoxaban: not recommended at CrCl under 15 mL/min.");
      else if (crcl <= 50 && mg != null && mg > 30) flag(med, "moderate", `Edoxaban ${mg} mg at CrCl ${crcl}: labeled dose is 30 mg`, "The labeled dose at CrCl 15–50 is 30 mg once daily.", "CLARIFY edoxaban 30 mg once daily.", "Per labeling — edoxaban: 30 mg daily when CrCl is 15–50 mL/min.");
      else if (crcl > 95) flag(med, "moderate", `Edoxaban at CrCl ${crcl}: less effective for AFib above 95`, "For nonvalvular atrial fibrillation, labeling says not to use edoxaban when CrCl is above 95 (more strokes than warfarin).", "CONFIRM the indication. For atrial fibrillation, CLARIFY another anticoagulant.", "Per labeling (boxed warning) — edoxaban: reduced efficacy in NVAF when CrCl > 95 mL/min.");
    } else if (id === "allopurinol" && isNew && crcl < 60 && total != null && total > (crcl < 30 ? 50 : 100)) {
      flag(med, "moderate", `Allopurinol started at ${total} mg/day with CrCl ${crcl}`, `The usual starting dose is no more than 100 mg/day, and ${crcl < 30 ? "50 mg every other day to 50 mg daily" : "50 mg daily"} in this kidney band, then titrate to uric acid.`, `CLARIFY a starting dose of ${crcl < 30 ? "50 mg every other day or 50 mg daily" : "50–100 mg daily"} and a plan to titrate to a urate goal.`, "ACR 2020 gout guideline — start allopurinol at 100 mg/day or less, lower in CKD stage 3 or worse, then titrate.");
    } else if (id === "tizanidine" && crcl < 25) {
      flag(med, "moderate", `Tizanidine at CrCl ${crcl}`, "Clearance falls by more than half when CrCl is under 25.", "CLARIFY a low dose (start 2 mg) and slow titration; raise the dose before the frequency.", "Per labeling — tizanidine: reduce individual doses when CrCl is under 25 mL/min.");
    } else if (id === "methotrexate" && crcl < 60) {
      flag(med, crcl < 30 ? "high" : "moderate", `Methotrexate at CrCl ${crcl}`, crcl < 30 ? "Methotrexate is cleared by the kidney and builds up quickly at this clearance." : "Methotrexate is cleared by the kidney; toxicity rises as CrCl falls.", crcl < 30 ? "CLARIFY stopping methotrexate or a prescriber-documented reduced dose with close CBC and liver monitoring." : "CLARIFY a reduced weekly dose (about 50% at CrCl 30–59) and CBC, SCr, and liver tests.", "ACR guidance and labeling — avoid low-dose methotrexate at CrCl under 30; reduce the dose at CrCl 30–59.");
    } else if (id === "ethambutol" && crcl < 30 && (med.dosesPerDay || 0) >= 1) {
      flag(med, "moderate", `Ethambutol daily at CrCl ${crcl}`, "At CrCl under 30, ethambutol is given three times a week, not daily.", "CLARIFY 15–25 mg/kg three times weekly (after dialysis if on dialysis).", "ATS/CDC/IDSA TB guidelines — ethambutol three times weekly at CrCl under 30.");
    } else if (id === "tapentadol" && crcl < 30) {
      flag(med, "high", `Tapentadol at CrCl ${crcl}: not recommended`, "Tapentadol has not been studied and is not recommended when CrCl is under 30.", "CLARIFY another analgesic.", "Per labeling — tapentadol: not recommended in severe renal impairment.");
    } else if (id === "gemfibrozil" && crcl < 30) {
      flag(med, "high", `Gemfibrozil at CrCl ${crcl}: avoid`, "Labeling contraindicates gemfibrozil in severe kidney impairment.", "CLARIFY stopping gemfibrozil or another lipid therapy.", "Per labeling — gemfibrozil: contraindicated in severe renal dysfunction.");
    } else if (id === "hydromorphone" && isNew && crcl < 60) {
      flag(med, "moderate", `Hydromorphone started at CrCl ${crcl}`, `Labeling starts hydromorphone at ${crcl < 30 ? "one quarter" : "half"} the usual dose in ${crcl < 30 ? "severe" : "moderate"} kidney impairment.`, `CONFIRM the dose was reduced (${crcl < 30 ? "about 25%" : "about 50%"} of usual to start) and the patient is monitored for sedation.`, "Per labeling — hydromorphone: start at 50% (moderate) or 25% (severe) of the usual dose in renal impairment.");
    } else if (id === "risperidone" && isNew && crcl < 30 && total != null && total > 1) {
      flag(med, "moderate", `Risperidone started at ${total} mg/day with CrCl ${crcl}`, "Labeling starts risperidone at 0.5 mg twice daily in severe kidney impairment and titrates slowly.", "CLARIFY 0.5 mg twice daily to start, increasing by no more than 0.5 mg twice daily.", "Per labeling — risperidone: severe renal impairment, start 0.5 mg BID.");
    } else if (id === "oxcarbazepine" && isNew && crcl < 30 && total != null && total > 300) {
      flag(med, "moderate", `Oxcarbazepine started at ${total} mg/day with CrCl ${crcl}`, "Labeling starts at half the usual dose (300 mg/day) when CrCl is under 30 and titrates slowly.", "CLARIFY 300 mg/day to start.", "Per labeling — oxcarbazepine: CrCl under 30, start 300 mg/day.");
    } else if (id === "terbinafine" && crcl <= 50) {
      flag(med, "moderate", `Terbinafine at CrCl ${crcl}: not recommended`, "Labeling does not recommend terbinafine when CrCl is 50 or under (it has not been studied).", "CLARIFY another antifungal, or document why terbinafine is needed and how it will be monitored.", "Per labeling — terbinafine tablets: not recommended at CrCl ≤ 50 mL/min.");
    } else if (id === "nadolol" && crcl <= 50 && (med.dosesPerDay || 0) > 1) {
      flag(med, "moderate", `Nadolol more than once a day at CrCl ${crcl}`, "Labeling lengthens the nadolol interval to every 24–36 hours at CrCl 31–50 and every 24–48 hours at 10–30.", "CLARIFY once daily or a longer interval.", "Per labeling — nadolol dosing interval by creatinine clearance.");
    } else if (id === "bisoprolol" && isNew && crcl < 40 && total != null && total > 2.5) {
      flag(med, "moderate", `Bisoprolol started at ${total} mg/day with CrCl ${crcl}`, "Labeling starts bisoprolol at 2.5 mg daily when CrCl is under 40.", "CLARIFY 2.5 mg daily to start, then titrate.", "Per labeling — bisoprolol: initial 2.5 mg when CrCl is under 40 mL/min.");
    } else if (id === "topiramate" && crcl < 70 && total != null && total > 200) {
      flag(med, "moderate", `Topiramate ${total} mg/day at CrCl ${crcl}`, "Labeling uses half the usual adult dose when CrCl is under 70 (usual maximum 400 mg/day).", "CLARIFY a total of no more than about half the usual dose, or document why the full dose is needed.", "Per labeling — topiramate: half the usual dose when CrCl is under 70 mL/min.");
    } else if (id === "codeine" && crcl < 30) {
      flag(med, "high", `Codeine at CrCl ${crcl}: avoid`, "Codeine's active metabolites build up when CrCl is under 30.", "CLARIFY another analgesic.", "AGS Beers Criteria and labeling — avoid codeine when CrCl is under 30 mL/min.");
    } else if (id === "meperidine" && crcl < 60) {
      flag(med, "high", `Meperidine at CrCl ${crcl}: avoid`, "Normeperidine builds up with low kidney function and can cause seizures.", "CLARIFY another opioid.", "AGS Beers Criteria — avoid meperidine; especially avoid in reduced kidney function.");
    } else if (id === "cefepime" && crcl <= 60 && (med.dosesPerDay || 0) > (crcl < 30 ? 1 : 2)) {
      flag(med, "moderate", `Cefepime every ${Math.round(24 / med.dosesPerDay)} hours at CrCl ${crcl}`, `Labeling lengthens the cefepime interval: every 12–24 hours at CrCl 30–60 and every 24 hours at 11–29.`, `CLARIFY the interval for CrCl ${crcl} (${crcl < 30 ? "every 24 hours" : "every 12–24 hours"}) and the dose for the indication.`, "Per labeling — cefepime dose and interval by creatinine clearance.");
    } else if (id === "amoxicillin-clavulanate" && crcl < 30 && mg != null && mg >= 875) {
      flag(med, "high", `Amoxicillin-clavulanate ${mg} mg at CrCl ${crcl}`, "Labeling says not to use the 875 mg tablet or extended-release tablets when CrCl is under 30.", `CLARIFY 500 mg or 250 mg every ${crcl < 10 ? "24" : "12"} hours.`, "Per labeling — amoxicillin-clavulanate: avoid 875 mg and XR tablets at CrCl under 30 mL/min.");
    } else if (["enalapril", "ramipril", "benazepril", "quinapril", "captopril", "lisinopril"].includes(id) && isNew) {
      // [cutoff, starting dose, cutoff is inclusive]
      const start = { enalapril: [30, 2.5, true], ramipril: [40, 1.25], benazepril: [30, 5], quinapril: [60, crcl < 30 ? 2.5 : 5], captopril: [30, 25], lisinopril: [30, crcl < 10 ? 2.5 : 5, true] }[id];
      if ((start[2] ? crcl <= start[0] : crcl < start[0]) && total != null && total > start[1] * (id === "captopril" ? 3 : 1)) flag(med, "moderate", `${med.label} started at ${total} mg/day with CrCl ${crcl}`, `Labeling starts ${med.label.toLowerCase()} lower when CrCl is under ${start[0]}: ${start[1]} mg${id === "captopril" ? " per dose" : " daily"}.`, `CLARIFY a lower starting dose (${start[1]} mg${id === "captopril" ? " per dose" : " daily"}) and a potassium and creatinine check in 1–2 weeks.`, "Per labeling — ACE inhibitor starting dose in renal impairment.");
    } else if (id === "canagliflozin" && crcl < 60 && mg != null && mg > 100) {
      flag(med, "moderate", `Canagliflozin ${mg} mg at CrCl ${crcl}`, "Labeling limits canagliflozin to 100 mg daily when eGFR is 30–59.", "CLARIFY 100 mg daily. Note this aid's CrCl is not an eGFR; check the lab eGFR.", "Per labeling — canagliflozin: 100 mg daily maximum at eGFR 30–59.");
    } else if (["dapagliflozin", "empagliflozin", "canagliflozin"].includes(id) && isNew && crcl < (id === "dapagliflozin" ? 25 : id === "empagliflozin" ? 20 : 30)) {
      flag(med, "moderate", `${med.label} started at CrCl ${crcl}`, `Labeling does not recommend starting ${med.label.toLowerCase()} below eGFR ${id === "dapagliflozin" ? 25 : id === "empagliflozin" ? 20 : 30}. Glucose lowering is small at low kidney function.`, "CONFIRM the lab eGFR and the indication (heart failure or CKD vs glucose). This aid's CrCl is not an eGFR.", "Per labeling — SGLT2 inhibitor initiation thresholds by eGFR.");
    } else if (id === "saxagliptin" && crcl <= 45 && mg != null && mg > 2.5) {
      flag(med, "moderate", `Saxagliptin ${mg} mg at CrCl ${crcl}`, "Labeling uses 2.5 mg daily when eGFR is 45 or under.", "CLARIFY 2.5 mg daily.", "Per labeling — saxagliptin 2.5 mg daily at eGFR ≤ 45.");
    }
  }
}

/* ----- v80 rules: gaps found by running the TCP 4.0 practice cases ----- */
const V80_SEDATING = (med) => hasClass(med, "benzo") || hasClass(med, "zdrug") || hasClass(med, "hypnotic") || hasClass(med, "opioid")
  || hasClass(med, "muscle_relaxant") || hasClass(med, "antipsychotic") || hasClass(med, "gabapentinoid")
  || (hasClass(med, "antihistamine") && hasClass(med, "beers")) || med.drugId === "trazodone";
const V80_RHABDO_RE = /\brhabdo\w*|\bck\s*(?:elevat|high|>)|elevated\s+ck\b|\bmyopath\w*|\bmyositis\b/i;

function applyV80Rules({ add, patient, pta, dc, rows, crcl, snf, flags }) {
  const has = (ruleId, key) => flags.some((flag) => flag.ruleId === ruleId && (key == null || flag.key === key));
  const problems = `${patient.problems || ""} ${patient.monitoringNotes || ""}`;
  const aki = problemOn(patient, "aki");
  const homeFor = (med) => pta.find((item) => item.drugId && item.drugId === med.drugId);

  // v111: a drug on either list more than once is compared by its total for the day.
  const multi = new Set();
  for (const med of dc) {
    if (!med.drugId || multi.has(med.drugId)) continue;
    const homeLines = pta.filter((m) => m.drugId === med.drugId);
    const dcLines = dc.filter((m) => m.drugId === med.drugId);
    if (!homeLines.length || (homeLines.length < 2 && dcLines.length < 2)) continue;
    multi.add(med.drugId);
    const before = listDailyTotal(pta, med.drugId);
    const after = listDailyTotal(dc, med.drugId);
    const same = before && after && before.unit === after.unit && Math.abs(before.total - after.total) < 1e-6;
    const lineSet = (lines) => lines.map((m) => `${strengthKey(m)}~${m.frequencyCode || ""}~${m.prn ? "prn" : ""}`).sort().join("|");
    if (same || lineSet(homeLines) === lineSet(dcLines)) continue;
    const show = (t, lines) => (t ? `${t.total} ${t.unit}/day` : lines.map((m) => lineLabel(m)).join(" + "));
    add({
      ruleId: "dose-total-change",
      key: med.drugId,
      category: "Dose adjustment",
      severity: ["anticoagulant", "insulin", "opioid", "immunosuppressant", "anticonvulsant"].some((c) => hasClass(med, c)) ? "high" : "moderate",
      drug: med.label,
      title: `${med.label} total daily dose changed${before && after ? `: ${before.total} → ${after.total} ${after.unit}/day` : ""}`,
      why: `Prior to admission (${homeLines.length} line${homeLines.length === 1 ? "" : "s"}): ${homeLines.map((m) => lineLabel(m)).join(" + ")} = ${show(before, homeLines)}. Discharge (${dcLines.length} line${dcLines.length === 1 ? "" : "s"}): ${dcLines.map((m) => lineLabel(m)).join(" + ")} = ${show(after, dcLines)}.`,
      recommendation: `Confirm the new total was intended and every strength is on the discharge list. If a line was dropped by mistake, restore it.`,
      basis: "TCP discrepancy checklist: compare dose, strength, and frequency between the prior list and discharge. A drug given as two strengths is compared by its daily total.",
      rank: 3,
    });
  }

  for (const med of dc) {
    const home = multi.has(med.drugId) || pta.filter((m) => m.drugId === med.drugId).length > 1 || dc.filter((m) => m.drugId === med.drugId).length > 1 ? null : homeFor(med);

    // Same drug, different frequency or dose, outside the high-risk classes already covered by dose-change.
    if (home && !has("dose-change", med.drugId) && !med.held && !home.held
      && !med.frequencyRange && !med.formRange && !med.strengthRange && !med.asDirected
      && ((home.frequencyCode && med.frequencyCode && home.frequencyCode !== med.frequencyCode)
        || (home.strengthValue != null && med.strengthValue != null && home.strengthValue !== med.strengthValue))
      && !hasClass(med, "steroid")) {
      const course = med.durationDays && !home.durationDays && (hasClass(med, "antibiotic") || hasClass(med, "antiviral") || hasClass(med, "antifungal"));
      add({
        ruleId: course ? "course-over-home-dose" : "freq-change",
        key: med.drugId,
        category: "Dose adjustment",
        severity: "moderate",
        drug: med.label,
        title: course
          ? `${med.label} treatment course replaces the home dose, with no plan to go back`
          : `${med.label} dose or frequency changed`,
        why: `Prior to admission: ${lineLabel(home)}. Discharge: ${lineLabel(med)}.${course ? ` The home order looks like ongoing therapy or prophylaxis. When the ${med.durationDays}-day course ends, nothing says to resume it.` : " The change has no reason written on it."}`,
        recommendation: course
          ? `Confirm the treatment dose for the course, then write the date to return to ${lineLabel(home)} so the home therapy is not dropped.`
          : `Confirm ${lineLabel(home)} was meant to become ${lineLabel(med)}, and put the reason in the note. If not, restore the home dose.`,
        basis: "TCP discrepancy checklist: identify changes in dose, strength, frequency, and route between the prior list and discharge.",
        rank: 4,
      });
    }

    // A taper on a patient who takes a steroid every day at home should land on the home dose, not zero.
    if (hasClass(med, "steroid") && (med.taper || med.asDirected || med.durationDays)) {
      const homeSteroid = pta.find((item) => hasClass(item, "steroid") && !item.durationDays && !item.taper && !item.prn && item.route !== "inh" && item.route !== "topical");
      if (homeSteroid) {
        add({
          ruleId: "steroid-taper-home",
          key: med.drugId || "steroid",
          category: "Unclear sig",
          categories: ["Unclear sig", "Omission"],
          severity: "high",
          drug: lineLabel(med),
          title: `Taper should end at the home ${homeSteroid.label.toLowerCase()} dose, not stop`,
          why: `The home list has ${lineLabel(homeSteroid)} every day. A taper written to a stop date would end chronic steroid therapy, which risks adrenal insufficiency and, after a transplant, rejection.`,
          recommendation: `Write each taper step with dates, and make the last step "then resume ${lineLabel(homeSteroid)}" rather than stop.`,
          basis: "Chronic glucocorticoid therapy causes HPA-axis suppression. A short taper on top of a maintenance dose returns to the maintenance dose. TCP guide: steroid tapers need exact steps and dates.",
          rank: 1,
        });
      }
    }

    // Metformin after AKI: hold until renal function is back at baseline.
    if (med.drugId === "metformin" && aki && !med.held && !flags.some((flag) => flag.ruleId === "renal-metformin" && /^Stop/.test(flag.title))) {
      add({
        ruleId: "metformin-aki",
        key: "metformin",
        category: "Dose adjustment",
        severity: "high",
        drug: lineLabel(med),
        title: "Metformin continued at full dose after AKI",
        why: `AKI is on the problem list${patient.scr != null ? ` and SCr is ${patient.scr} mg/dL` : ""}. Metformin is renally cleared and lactic acidosis risk rises while kidney function is unstable.`,
        recommendation: "Recommend holding metformin until creatinine is back to baseline, with a BMP date and who restarts it. If it continues, dose to the current eGFR.",
        basis: "Metformin labeling: hold during acute kidney injury or conditions that may compromise renal function; reassess eGFR before restarting. TCP practice case 3.",
        rank: 1,
      });
    }

    // Enoxaparin bridge with an open-ended "until INR therapeutic".
    if (hasClass(med, "parenteral_anticoagulant") && /\binr\b/i.test(`${med.untilText || ""} ${med.raw}`) && !med.calendarEnd
      && !/\binr\b[^.]{0,30}\b[23](?:\.\d)?\b/i.test(med.raw)) {
      add({
        ruleId: "bridge-stop",
        key: med.drugId,
        category: "Duration",
        severity: "high",
        drug: lineLabel(med),
        title: `${med.label} bridge stops "until INR therapeutic" with no number or lab date`,
        why: `${lineLabel(med)} does not name the INR target, how long the INR must stay there, the minimum overlap, or when the next INR is drawn. At home or at a SNF nobody can tell when to stop.`,
        recommendation: `Write the stop rule as numbers: continue ${med.label.toLowerCase()} for at least 5 days and until INR is at or above the goal (usually 2.0) on two checks 24 hours apart. Name the INR draw dates and who reads them.`,
        basis: "CHEST antithrombotic guidance: overlap parenteral anticoagulation with warfarin for at least 5 days and until INR is in range for 24 hours. TCP practice case 4: define the bridge stop date or explicit INR threshold.",
        rank: 1,
      });
    }
    if (med.drugId === "enoxaparin" && ((med.strengthValue != null && med.strengthValue >= 60) || med.dosesPerDay === 2)
      && (patient.weightKg == null || crcl == null)) {
      add({
        ruleId: "enox-dose-inputs",
        key: "enoxaparin",
        category: "Dose adjustment",
        severity: "moderate",
        drug: lineLabel(med),
        title: "Treatment-dose enoxaparin cannot be checked without weight and CrCl",
        why: `${lineLabel(med)} is a treatment dose. ${patient.weightKg == null ? "No weight was entered. " : ""}${crcl == null ? "No CrCl was entered." : ""}`,
        recommendation: "Enter the current weight and CrCl. Treatment dosing is 1 mg/kg every 12 hours, and once daily when CrCl is under 30 mL/min.",
        basis: "Enoxaparin labeling: treatment dose 1 mg/kg subcutaneously every 12 hours; 1 mg/kg once daily when CrCl < 30 mL/min. SNF reference: enoxaparin dose by weight and renal function.",
        rank: 3,
      });
    }

    // Statin continued after rhabdomyolysis.
    if (hasClass(med, "statin") && V80_RHABDO_RE.test(problems)) {
      add({
        ruleId: "statin-rhabdo",
        key: med.drugId,
        category: "DDI",
        severity: "high",
        drug: lineLabel(med),
        title: `${med.label} continued after rhabdomyolysis`,
        why: `The problem list mentions rhabdomyolysis or a high CK, and ${lineLabel(med)} is on the discharge list${homeFor(med) ? " unchanged" : ""}.`,
        recommendation: "Recommend holding the statin until the cause is clear and CK is normal, then decide with the PCP whether to rechallenge at a lower dose or a different statin.",
        basis: "Statin labeling: discontinue if markedly elevated CK or myopathy is diagnosed or suspected. 2018 AHA/ACC cholesterol guideline: evaluate statin-associated muscle symptoms before rechallenge.",
        rank: 1,
      });
    }
  }

  // Several sedating drugs together in an older adult or a falls patient.
  const sedating = dc.filter(V80_SEDATING);
  const older = patient.age != null && patient.age >= 65;
  const falls = problemOn(patient, "falls") || problemOn(patient, "frailty") || /\bfall|fell\b|hip fracture|delirium/i.test(problems);
  const dupCovered = sedating.every((med) => flags.some((flag) => /^duplicate-/.test(flag.ruleId) && String(flag.key || "").split("+").includes(med.drugId)));
  if (sedating.length >= 2 && (older || falls) && !dupCovered) {
    add({
      ruleId: "sedative-burden",
      key: sedating.map((med) => med.drugId).sort().join("+"),
      category: "Optimization",
      categories: ["Optimization", "Duplication"],
      severity: sedating.length >= 3 || falls ? "high" : "moderate",
      drug: sedating.map((med) => med.label).join(" + "),
      title: `${sedating.length} sedating medicines on one list`,
      why: `${sedating.map((med) => lineLabel(med)).join("; ")}.${older ? ` Age ${patient.age}.` : ""}${falls ? " Falls, fracture, or delirium is on the problem list." : ""} Each one adds to sedation, confusion, and fall risk.`,
      recommendation: "Pick the one that matters most and recommend stopping or tapering the rest. For a benzodiazepine used every night, taper rather than stop abruptly.",
      basis: "2023 AGS Beers Criteria: avoid combining 3 or more CNS-active drugs (benzodiazepines, Z-drugs, opioids, antipsychotics, gabapentinoids, antidepressants) because of fall risk. TCP practice case 6.",
      rank: 2,
    });
  }

  // Bleeding stack: an SSRI/SNRI (on the list or a home med likely to resume) with an anticoagulant plus another bleeding risk.
  const anticoag = dc.filter((med) => hasClass(med, "anticoagulant"));
  const serotonergic = dc.filter((med) => hasClass(med, "ssri") || hasClass(med, "snri"));
  const homeSerotonergic = pta.filter((med) => (hasClass(med, "ssri") || hasClass(med, "snri")) && !dc.some((item) => item.drugId === med.drugId));
  const otherBleed = dc.filter((med) => hasClass(med, "antiplatelet") || hasClass(med, "nsaid"));
  const gib = problemOn(patient, "gib");
  const ser = serotonergic.length ? serotonergic : homeSerotonergic;
  if (anticoag.length && ser.length && (otherBleed.length || gib)) {
    add({
      ruleId: "bleed-stack",
      key: "bleed",
      category: "DDI",
      severity: "high",
      drug: [...anticoag, ...otherBleed, ...ser].map((med) => med.label).join(" + "),
      title: "Several bleeding risks stack up",
      why: `${[...anticoag, ...otherBleed].map((med) => lineLabel(med)).join("; ")}, with ${ser.map((med) => med.label).join(", ")}${serotonergic.length ? "" : " (a home medicine missing from the discharge list, likely to be restarted)"}.${gib ? " A GI bleed is on the problem list." : ""} SSRIs and SNRIs impair platelet function and add to anticoagulant and antiplatelet bleeding risk.`,
      recommendation: "Confirm each antithrombotic has a current indication. If the SSRI or SNRI continues, recommend a PPI for GI protection and say who watches for bleeding.",
      basis: "SSRIs and SNRIs increase GI bleeding risk, more so with anticoagulants, antiplatelets, or NSAIDs (product labeling; 2023 AGS Beers Criteria drug interaction table).",
      rank: 2,
    });
  }
}

/* ----- v83 rules: guideline additions for TCP discharge -----
   Antibiotic total duration, steroid stewardship, opioid discharge rules (CDC 2022),
   diabetes at discharge (ADA hospital standards), anticholinergic burden, long-term PPI,
   vaccines by age, hyponatremia, SNF hold parameters, and alcohol use disorder. */

const PRED_EQUIV = { prednisone: 1, prednisolone: 1, methylprednisolone: 1.25, dexamethasone: 6.67, hydrocortisone: 0.25, cortisone: 0.2 };
const ACB_SCORES = {
  amitriptyline: 3, imipramine: 3, nortriptyline: 3, clomipramine: 3, doxepin: 3, paroxetine: 3,
  diphenhydramine: 3, hydroxyzine: 3, doxylamine: 3, promethazine: 3, meclizine: 3, dimenhydrinate: 3, chlorpheniramine: 3,
  olanzapine: 3, quetiapine: 3, clozapine: 3, chlorpromazine: 3, thioridazine: 3,
  oxybutynin: 3, tolterodine: 3, solifenacin: 3, darifenacin: 3, trospium: 3, fesoterodine: 3,
  benztropine: 3, trihexyphenidyl: 3, dicyclomine: 3, hyoscyamine: 3, scopolamine: 3,
  cyclobenzaprine: 2, carbamazepine: 2, oxcarbazepine: 2, meperidine: 2, amantadine: 2,
};
const ABX_GUIDE = {
  cap: { name: "community-acquired pneumonia", max: 7, usual: "Non-severe: 3–5 days once clinically stable. Severe: at least 5 days once stable. Longer for MRSA, Pseudomonas, empyema or abscess", basis: "ATS 2025 CAP guideline (Am J Respir Crit Care Med, July 2025) and ATS/IDSA 2019: treat to clinical stability, usually 5–7 days total including inpatient days." },
  cuti: { name: "complicated UTI or pyelonephritis", max: 14, usual: "5–7 days of a fluoroquinolone, or 7 days of TMP-SMX or an IV beta-lactam, from the first effective dose; 10–14 days may be needed for oral beta-lactam step-down, a catheter, abscess, obstruction, or immunocompromise", basis: "IDSA 2025 complicated UTI guideline: 5–7 days (fluoroquinolone) or 7 days (non-fluoroquinolone) when improving, counted from the first effective dose." },
  cellulitis: { name: "cellulitis", max: 7, usual: "5 days, longer only if not improving", basis: "IDSA skin and soft tissue infection guideline: 5 days for uncomplicated cellulitis, extended only if not improved." },
};
const ABX_EXCLUDE_RE = /osteomyel|endocarditis|bacteremi|s\.?\s*aureus|abscess|empyema|prostatitis|neutropeni|septic arthritis|meningitis|diabetic foot|necrotizing|mening/i;
const RSV_RISK = ["hf", "copd", "asthma", "ckd", "ckd3a", "ckd3b", "ckd4", "ckd5", "esrd", "dm2", "dm1", "transplant", "hiv", "cirrhosis", "cad", "stroke"];

function predEquivDaily(med) {
  const factor = PRED_EQUIV[med.drugId];
  if (!factor || med.strengthValue == null) return null;
  if (med.route && !["po", "iv"].includes(String(med.route).toLowerCase())) return null;
  return med.strengthValue * (med.dosesPerDay || 1) * factor;
}

function infectionType(med, patient) {
  const text = `${med.indication || ""} ${med.raw || ""} ${patient.problems || ""}`.replace(/\b(?:no|without|negative for|ruled out|r\/o)\s+(?:evidence of\s+)?[a-z. ]{0,20}?(?:bacteremi\w*|abscess|osteomyelitis)/gi, "");
  if (ABX_EXCLUDE_RE.test(text)) return "";
  if (problemOn(patient, "deepinf")) return "";
  const own = `${med.indication || ""} ${med.raw || ""}`;
  const pick = (t) => (/\b(pneumonia|cap)\b/i.test(t) ? "cap" : /pyelo|complicated uti|\bcuti\b|urosepsis|febrile uti/i.test(t) ? "cuti" : /cellulitis|\bssti\b/i.test(t) ? "cellulitis" : "");
  return pick(own) || pick(patient.problems || "") || (problemOn(patient, "uti") && /pyelo|complicated|febrile|urosepsis|cauti/i.test(patient.problems || "") ? "cuti" : problemOn(patient, "cellulitis") ? "cellulitis" : "");
}

function applyV83Rules({ add, patient, pta, dc, hosp, rows, crcl, snf, flags }) {
  const problems = `${patient.problems || ""} ${patient.monitoringNotes || ""}`;
  const age = patient.age;
  const older = age != null && age >= 65;
  const onHome = (med) => pta.some((item) => item.drugId && item.drugId === med.drugId);
  const named = (list) => list.map((med) => med.label).join(", ");
  const discharge = patient.dischargeDate || "";

  // 1. Total antibiotic course, counting inpatient days.
  for (const med of dc) {
    if (!hasClass(med, "antibiotic") || !med.durationDays || med.prn) continue;
    const type = infectionType(med, patient);
    if (!type || problemOn(patient, "transplant") || problemOn(patient, "hiv")) continue;
    const base = ABX_GUIDE[type];
    // Complicated UTI: 7 days for a fluoroquinolone, TMP-SMX or IV beta-lactam; up to 14 for an oral beta-lactam step-down.
    const oralBetaLactam = /amoxicillin|cef|cephalexin|penicillin/.test(med.drugId || "") && !/iv\b|intravenous/i.test(med.raw || "");
    const guide = type === "cuti" ? { ...base, max: oralBetaLactam ? 14 : 7 } : base;
    const hospStarts = (hosp || []).filter((item) => hasClass(item, "antibiotic") && item.calendarStart).map((item) => toIsoDate(item.calendarStart)).filter(Boolean).sort();
    const start = toIsoDate(patient.abxStart) || hospStarts[0] || "";
    if (!start || !discharge) continue;
    const inpatient = Math.max(0, diffDays(start, discharge));
    const total = inpatient + med.durationDays;
    if (total <= guide.max) continue;
    const fits = Math.max(0, guide.max - inpatient);
    add({
      ruleId: "abx-total-duration",
      key: med.drugId,
      category: "Duration",
      severity: "moderate",
      drug: lineLabel(med),
      title: `${med.label} brings the total course to ${total} days for ${guide.name}`,
      why: `Antibiotics started ${formatLong(start)} (${inpatient} day${inpatient === 1 ? "" : "s"} before discharge), and the discharge order adds ${med.durationDays} days: ${total} days in all. The usual course is ${guide.usual}.`,
      recommendation: fits > 0
        ? `If the patient is clinically stable, recommend ${fits} more day${fits === 1 ? "" : "s"} after discharge (total ${guide.max}), with the last dose date written on the order.`
        : `The patient has already had ${inpatient} days. If stable, recommend stopping at discharge, or document why a longer course is needed (for example bacteremia, abscess, or slow response).`,
      basis: `${guide.basis} TCP guide: recalculate remaining days when discharge is delayed.`,
      rank: 3,
    });
  }

  // 2. Steroid stewardship.
  const steroids = dc.filter((med) => predEquivDaily(med) != null && !med.taper);
  for (const med of steroids) {
    const pe = predEquivDaily(med);
    const chronic = onHome(med) || !med.durationDays || med.durationDays >= 28;
    const pjp = dc.some((item) => PJP_IDS.has(item.drugId));
    if (pe >= 20 && chronic && (med.durationDays == null || med.durationDays >= 28) && !pjp) {
      add({
        ruleId: "steroid-pjp",
        key: med.drugId,
        category: "Optimization",
        severity: "moderate",
        drug: lineLabel(med),
        title: `No PJP prophylaxis with about ${Math.round(pe)} mg/day prednisone-equivalent for 4 weeks or more`,
        why: `${lineLabel(med)} is about ${Math.round(pe)} mg/day of prednisone with no stop date inside 4 weeks${problemOn(patient, "transplant") || dc.some((item) => hasClass(item, "immunosuppressant")) ? ", plus another immunosuppressant" : ""}. No sulfamethoxazole/trimethoprim, dapsone, or atovaquone is listed.`,
        recommendation: "Ask whether PJP prophylaxis is intended: sulfamethoxazole/trimethoprim SS daily or DS three times weekly (renally adjusted), or atovaquone or dapsone if sulfa-allergic.",
        basis: "PJP prophylaxis is commonly recommended at prednisone ≥20 mg/day for ≥4 weeks, especially with a second immunosuppressant (ACR and infectious disease society guidance).",
        rank: 4,
      });
    }
    const boneAgent = dc.some((item) => hasClass(item, "bone") || /alendronate|risedronate|zoledron|denosumab|teriparatide|ibandronate/.test(item.drugId || ""));
    const calcium = dc.some((item) => /calcium|vitamin-d|cholecalciferol|ergocalciferol/.test(item.drugId || ""));
    if (pe >= 2.5 && (onHome(med) || !med.durationDays || med.durationDays >= 90) && !boneAgent) {
      add({
        ruleId: "steroid-bone",
        key: med.drugId,
        category: "Optimization",
        severity: "info",
        drug: lineLabel(med),
        title: "Long-term steroid without bone protection",
        why: `${lineLabel(med)} looks like 3 months or more of glucocorticoid. ${calcium ? "Calcium/vitamin D is listed, but no osteoporosis drug." : "No calcium/vitamin D or osteoporosis drug is listed."}`,
        recommendation: "Recommend calcium and vitamin D, and ask the PCP to assess fracture risk (FRAX) for a bisphosphonate.",
        basis: "ACR 2022 glucocorticoid-induced osteoporosis guideline: prednisone ≥2.5 mg/day for ≥3 months needs calcium, vitamin D, and fracture-risk assessment.",
        rank: 7,
      });
    }
    const gi = dc.filter((item) => hasClass(item, "nsaid") || hasClass(item, "anticoagulant"));
    const acid = dc.some((item) => hasClass(item, "ppi") || hasClass(item, "h2"));
    if (gi.length && !acid) {
      add({
        ruleId: "steroid-gi",
        key: med.drugId,
        category: "DDI",
        severity: "moderate",
        drug: `${med.label} + ${named(gi)}`,
        title: "Steroid with an NSAID or anticoagulant and no GI protection",
        why: `${lineLabel(med)} with ${gi.map((item) => lineLabel(item)).join("; ")}. Together they raise upper GI bleeding risk.`,
        recommendation: "Recommend a PPI while the combination continues, or stop the NSAID.",
        basis: "Corticosteroids combined with NSAIDs or anticoagulants increase GI bleeding risk; gastroprotection is recommended (ACG peptic ulcer guidance; AGS Beers 2023).",
        rank: 4,
      });
    }
    const fq = dc.filter((item) => hasClass(item, "quinolone"));
    if (fq.length && age != null && age >= 60) {
      add({
        ruleId: "fq-steroid-tendon",
        key: fq[0].drugId,
        category: "DDI",
        severity: "moderate",
        drug: `${named(fq)} + ${med.label}`,
        title: "Fluoroquinolone with a steroid after age 60: tendon rupture risk",
        why: `${named(fq)} and ${med.label} together at age ${age}. The fluoroquinolone boxed warning names both as risk factors for tendinitis and tendon rupture.`,
        recommendation: "Prefer a non-fluoroquinolone if one fits the infection. If not, counsel to stop and call at the first tendon pain.",
        basis: "FDA boxed warning for fluoroquinolones: risk of tendon rupture is higher over age 60 and with corticosteroids.",
        rank: 4,
      });
    }
  }

  // 3. Opioids at discharge (CDC 2022).
  const homeOpioid = pta.some((item) => hasClass(item, "opioid"));
  for (const med of dc.filter((item) => hasClass(item, "opioid"))) {
    if (homeOpioid || onHome(med) || hasClass(med, "moud") || ["buprenorphine", "methadone", "buprenorphine-naloxone"].includes(med.drugId) || problemOn(patient, "oud") || problemOn(patient, "cancer")) continue;
    if (hasClass(med, "opioid_long") && !hasClass(med, "moud") && med.drugId !== "buprenorphine") {
      add({
        ruleId: "opioid-er-naive",
        key: med.drugId,
        category: "Optimization",
        severity: "high",
        drug: lineLabel(med),
        title: "Extended-release or long-acting opioid started in an opioid-naive patient",
        why: `${lineLabel(med)} is new and no opioid is on the home list.`,
        recommendation: "Recommend an immediate-release opioid at the lowest dose, PRN, for acute pain, with a short supply and a stop date.",
        basis: "CDC 2022 opioid guideline: do not start ER/LA opioids for acute pain or in opioid-naive patients. FDA labeling restricts ER/LA opioids to opioid-tolerant patients.",
        rank: 1,
      });
    } else if (med.durationDays == null ? !med.calendarEnd : med.durationDays > 7) {
      add({
        ruleId: "opioid-acute-days",
        key: med.drugId,
        category: "Duration",
        severity: "moderate",
        drug: lineLabel(med),
        title: med.durationDays ? `${med.label} for ${med.durationDays} days of acute pain` : `New ${med.label.toLowerCase()} for acute pain has no stop date or day supply`,
        why: `${lineLabel(med)} is a new opioid (none on the home list). ${med.durationDays ? "The supply is longer than 7 days." : "Nothing limits how long it continues."}`,
        recommendation: "Recommend a supply for the expected duration of severe pain, often 3 days or less and rarely more than 7, with a stop date and a bowel regimen.",
        basis: "CDC 2022 Clinical Practice Guideline for Prescribing Opioids for Pain: for acute pain prescribe no greater quantity than needed for the expected duration of pain severe enough to require opioids.",
        rank: 4,
      });
    }
  }
  const opioids = dc.filter((item) => hasClass(item, "opioid") && !hasClass(item, "moud"));
  const gabas = dc.filter((item) => hasClass(item, "gabapentinoid"));
  if (opioids.length && gabas.length) {
    add({
      ruleId: "ddi-opioid-gabapentinoid",
      key: "opioid-gabapentinoid",
      category: "DDI",
      severity: older || problemOn(patient, "copd") || problemOn(patient, "osa") ? "high" : "moderate",
      drug: `${named(opioids)} + ${named(gabas)}`,
      title: "Opioid plus gabapentinoid: respiratory depression risk",
      why: `${named(opioids)} with ${named(gabas)}.${older ? ` Age ${age}.` : ""}${problemOn(patient, "copd") ? " COPD." : ""}${problemOn(patient, "osa") ? " Sleep apnea." : ""}`,
      recommendation: "Use the lowest doses, check that the gabapentinoid is renally dosed, and prescribe naloxone.",
      basis: "FDA 2019 warning: serious breathing problems with gabapentin or pregabalin combined with opioids or other CNS depressants, in older adults, or with lung disease.",
      rank: 3,
    });
  }

  // 4. Diabetes at discharge (ADA Standards, Diabetes Care in the Hospital).
  const insulins = dc.filter((item) => hasClass(item, "insulin"));
  const basal = insulins.filter((item) => hasClass(item, "basal_insulin"));
  const correctional = insulins.filter((item) => hasClass(item, "bolus_insulin") && (item.slidingScale || /scale|correction/i.test(item.raw)));
  const otherDm = dc.filter((item) => hasClass(item, "diabetes_noninsulin"));
  const homeInsulin = pta.some((item) => hasClass(item, "insulin"));
  if (correctional.length && !basal.length && !homeInsulin && !problemOn(patient, "dm1")) {
    add({
      ruleId: "dm-ssi-only",
      key: correctional[0].drugId,
      category: "Commission",
      severity: snf ? "high" : "moderate",
      drug: lineLabel(correctional[0]),
      title: "Sliding-scale insulin alone at discharge",
      why: `${lineLabel(correctional[0])} is the only insulin, and there was no insulin at home.${otherDm.length ? ` Other diabetes drugs: ${named(otherDm)}.` : ""}`,
      recommendation: "Recommend stopping correctional-only insulin at discharge and returning to the home regimen, adjusted to the A1c. If insulin is truly needed, use a scheduled basal dose.",
      basis: "ADA Standards of Care, Diabetes Care in the Hospital: sliding-scale insulin alone is discouraged; base the discharge regimen on the admission A1c and the home regimen.",
      rank: 2,
    });
  }
  if (patient.glucoseLow != null && patient.glucoseLow < 70) {
    const culprits = dc.filter((item) => hasClass(item, "insulin") || hasClass(item, "sulfonylurea"));
    if (culprits.length) {
      add({
        ruleId: "dm-hypo-adjust",
        key: "hypoglycemia",
        category: "Dose adjustment",
        severity: "high",
        drug: named(culprits),
        title: `Hypoglycemia (${patient.glucoseLow} mg/dL) this stay, and the doses were not lowered`,
        why: `The lowest glucose entered is ${patient.glucoseLow} mg/dL. ${culprits.map((item) => lineLabel(item)).join("; ")} ${culprits.length === 1 ? "is" : "are"} on the discharge list.`,
        recommendation: `Recommend lowering basal insulin by about 10–20%${culprits.some((item) => hasClass(item, "sulfonylurea")) ? ", and stopping or reducing the sulfonylurea" : ""}, and a glucose check within a few days.${older ? " In older adults an A1c goal near 7.0–8.0% is often safer." : ""}`,
        basis: "ADA Standards of Care: a glucose under 70 mg/dL should prompt a review of the regimen; reduce insulin doses after hypoglycemia.",
        rank: 1,
      });
    }
  }
  const sickDay = dc.filter((item) => item.drugId === "metformin" || hasClass(item, "sglt2") || hasClass(item, "acei") || hasClass(item, "arb") || hasClass(item, "arni") || hasClass(item, "diuretic") || (hasClass(item, "nsaid") && !item.prn));
  if (sickDay.length >= 2 && (problemOn(patient, "aki") || hasCkd(patient) || problemOn(patient, "hf") || older)) {
    add({
      ruleId: "sick-day-rules",
      key: "sick-day",
      category: "Optimization",
      severity: "info",
      drug: "Sick-day counseling",
      title: "Teach sick-day rules before discharge",
      why: `${named(sickDay)}. If the patient is vomiting, has diarrhea, or cannot eat or drink, these raise the risk of AKI, lactic acidosis, or ketoacidosis.`,
      recommendation: "Counsel to pause these during dehydrating illness and restart 24–48 hours after eating and drinking normally, and to call the clinic if unsure. Put it in the AVS.",
      basis: "Sick-day guidance (SADMANS: sulfonylureas, ACEi, diuretics, metformin, ARBs, NSAIDs, SGLT2 inhibitors); SGLT2 inhibitor labeling: hold during acute illness to reduce ketoacidosis risk.",
      hideMd: true,
      rank: 8,
    });
  }

  // 5. Anticholinergic burden (age 65+).
  if (older) {
    const scored = dc.map((med) => ({ med, score: ACB_SCORES[med.drugId] || 0 })).filter((item) => item.score);
    const strong = scored.filter((item) => item.score >= 3);
    const total = scored.reduce((sum, item) => sum + item.score, 0);
    if (strong.length >= 2 || total >= 3 && scored.length >= 2) {
      add({
        ruleId: "acb-burden",
        key: scored.map((item) => item.med.drugId).sort().join("+"),
        category: "Optimization",
        severity: strong.length >= 2 ? "high" : "moderate",
        drug: scored.map((item) => item.med.label).join(" + "),
        title: `Anticholinergic burden score ${total} at age ${age}`,
        why: `${scored.map((item) => `${item.med.label} (${item.score})`).join(", ")}. A total of 3 or more is linked to confusion, falls, constipation, and urinary retention.${problemOn(patient, "dementia") || problemOn(patient, "delirium") ? " Dementia or delirium is on the problem list." : ""}`,
        recommendation: "Recommend stopping or substituting the highest-scoring drug first; see each drug's Beers plan for an alternative.",
        basis: "2023 AGS Beers Criteria: avoid combining two or more strongly anticholinergic drugs. Scores from the Anticholinergic Cognitive Burden scale.",
        rank: 3,
      });
    }
  }

  // 6. Long-term PPI without a continuing indication.
  for (const med of dc.filter((item) => hasClass(item, "ppi"))) {
    if (!onHome(med)) continue;
    const keep = problemOn(patient, "barrett") || /barrett|esophagitis\s*(?:grade\s*)?[cd]\b|severe esophagitis|zollinger|eosinophilic|stricture|h\.?\s*pylori|ulcer/i.test(problems)
      || problemOn(patient, "gib")
      || dc.some((item) => hasClass(item, "antiplatelet") || hasClass(item, "anticoagulant") || (hasClass(item, "nsaid") && !item.prn) || (hasClass(item, "steroid") && !item.taper)) && (older || problemOn(patient, "gib"));
    if (keep || flags.some((flag) => /ppi/.test(flag.ruleId) && flag.key === med.drugId)) continue;
    add({
      ruleId: "ppi-long-term",
      key: med.drugId,
      category: "Optimization",
      severity: "info",
      drug: lineLabel(med),
      title: `${med.label} is long-term with no ongoing indication listed`,
      why: `${lineLabel(med)} was on the home list. No Barrett's esophagus, severe esophagitis, GI bleed, or ongoing high-risk antiplatelet, anticoagulant, NSAID, or steroid use is listed.`,
      recommendation: "Suggest the PCP step down: lower the dose or switch to on-demand use, or stop if the original reason has resolved. Watch for rebound heartburn for 1–2 weeks.",
      basis: "Deprescribing.org PPI guideline (2017) and AGA 2022 clinical practice update on PPI deprescribing: reassess long-term PPIs without a definitive indication.",
      hideMd: true,
      rank: 8,
    });
  }

  // 7. Vaccines by age and risk (only when not already marked reviewed).
  const w = normWorkflow(patient.workflow);
  if (age != null && age >= 50 && !w.vaccinesReviewed) {
    const due = ["Pneumococcal conjugate (PCV20 or PCV21) if never given a PCV", "Recombinant zoster (2 doses) if not completed"];
    const rsvRisk = RSV_RISK.some((id) => problemOn(patient, id)) || snf;
    if (age >= 75 || rsvRisk) due.push(`RSV, single dose${age >= 75 ? "" : " (increased-risk adult 50–74)"}`);
    const month = discharge ? Number(discharge.slice(5, 7)) : new Date().getMonth() + 1;
    if (month >= 9 || month <= 3) due.push("Influenza this season if not given");
    add({
      ruleId: "vaccines-due",
      key: "vaccines",
      category: "Optimization",
      severity: "info",
      drug: "Vaccines",
      title: "Vaccines to check before discharge",
      why: `Age ${age}${rsvRisk && age < 75 ? " with a condition or setting that raises RSV risk" : ""}. Check the immunization record for: ${due.join("; ")}.`,
      recommendation: "Recommend any that are due, or list them for the PCP or SNF. Then tick Vaccines reviewed on the Patient step.",
      basis: "CDC adult immunization schedule (ACIP): routine PCV from age 50; RSV for all adults 75 and older and for adults 50–74 at increased risk; recombinant zoster from age 50; annual influenza. Confirm against the current schedule, which changed several times in 2024–2026.",
      hideMd: true,
      rank: 9,
    });
  }

  // 8. Hyponatremia and drugs that lower sodium.
  if (patient.na != null && patient.na < 135) {
    const lowering = dc.filter((item) => hasClass(item, "ssri") || hasClass(item, "snri") || hasClass(item, "thiazide") || hasClass(item, "tca") || hasClass(item, "antipsychotic")
      || ["carbamazepine", "oxcarbazepine", "mirtazapine", "tramadol", "desmopressin", "chlorpropamide"].includes(item.drugId));
    if (lowering.length) {
      add({
        ruleId: "na-low-drugs",
        key: lowering.map((item) => item.drugId).sort().join("+"),
        category: "DDI",
        severity: patient.na < 130 ? "high" : "moderate",
        drug: named(lowering),
        title: `Sodium ${patient.na} with ${lowering.length === 1 ? "a drug" : "drugs"} that can lower it`,
        why: `${lowering.map((item) => lineLabel(item)).join("; ")}. ${lowering.some((item) => !onHome(item)) ? "At least one is new this admission." : "All were on the home list."}`,
        recommendation: patient.na < 130
          ? "Recommend holding or switching the most likely cause (a thiazide or SSRI first), and a sodium check within a few days of discharge."
          : "Recommend a sodium check within 1–2 weeks, sooner if a thiazide or SSRI was just started.",
        basis: "2023 AGS Beers Criteria (use with caution: SIADH or hyponatremia with antipsychotics, carbamazepine, oxcarbazepine, diuretics, mirtazapine, SNRIs, SSRIs, TCAs, tramadol); check sodium when starting or changing the dose in older adults.",
        rank: 2,
      });
    }
  }

  // 9. SNF hold parameters (local practice; confirm with your site).
  if (snf) {
    const needsHold = dc.filter((item) => !/\bhold\b/i.test(item.raw) && !item.prn && (
      hasClass(item, "beta_blocker") || hasClass(item, "nondhp_ccb") || item.drugId === "digoxin"
      || ((hasClass(item, "acei") || hasClass(item, "arb") || hasClass(item, "arni") || hasClass(item, "ccb") || hasClass(item, "vasodilator") || item.drugId === "clonidine") && (patient.sbp == null || patient.sbp < 120))
      || hasClass(item, "basal_insulin")));
    if (needsHold.length) {
      add({
        ruleId: "snf-hold-parameters",
        key: "hold",
        category: "SNF requirement",
        severity: "info",
        drug: named(needsHold),
        title: "SNF orders have no hold parameters",
        why: `${named(needsHold)} ${needsHold.length === 1 ? "has" : "have"} no "hold if" instruction. SNF nurses give what is written.${patient.sbp != null ? ` Discharge BP ${patient.sbp}${patient.dbp != null ? `/${patient.dbp}` : ""}.` : ""}`,
        recommendation: "If your site uses them, suggest hold parameters, for example: hold for SBP under 100 or HR under 55 (beta blockers, diltiazem, verapamil, digoxin), hold for SBP under 100 (other antihypertensives), and hold basal insulin and call if not eating or glucose under 100.",
        basis: "Local SNF practice standard. Confirm the thresholds your site and SNF partners use.",
        hideMd: true,
        rank: 8,
      });
    }
  }

  // 10. Alcohol use disorder.
  const aud = problemOn(patient, "aud") || /\balcohol(?:ic)?\s+(?:use|withdrawal|abuse|dependence)|\betoh\b|\baud\b|\bdts?\b|delirium tremens|\bciwa\b/i.test(problems);
  if (aud) {
    if (!dc.some((item) => item.drugId === "thiamine" || /thiamine|vitamin b-?1|b1\b/i.test(item.raw))) {
      add({
        ruleId: "aud-thiamine",
        key: "thiamine",
        category: "Omission",
        severity: "moderate",
        drug: "Thiamine",
        title: "Alcohol use disorder and no thiamine at discharge",
        why: "Alcohol use is on the problem list and thiamine is not on the discharge list.",
        recommendation: "Recommend thiamine 100 mg PO daily, with folic acid and a multivitamin if nutrition is poor.",
        basis: "Thiamine supplementation prevents Wernicke encephalopathy in alcohol use disorder (ASAM 2020 alcohol withdrawal guideline).",
        rank: 3,
      });
    }
    for (const med of dc.filter((item) => hasClass(item, "benzo") && !onHome(item))) {
      if (med.durationDays || med.calendarEnd || med.taper) continue;
      add({
        ruleId: "aud-benzo-stop",
        key: med.drugId,
        category: "Duration",
        severity: "high",
        drug: lineLabel(med),
        title: `${med.label} for alcohol withdrawal has no taper or stop date`,
        why: `${lineLabel(med)} is new and open-ended in a patient with alcohol use disorder. Continuing a benzodiazepine after withdrawal adds dependence, falls, and respiratory risk with alcohol.`,
        recommendation: "Recommend stopping at discharge if withdrawal has resolved, or a written taper with daily doses and a stop date within a few days.",
        basis: "ASAM 2020 alcohol withdrawal guideline: limit benzodiazepines to the withdrawal period; avoid open-ended prescriptions at discharge.",
        rank: 1,
      });
    }
    if (!dc.some((item) => hasClass(item, "aud") || item.drugId === "disulfiram" || item.drugId === "topiramate")) {
      const opioidOn = dc.some((item) => hasClass(item, "opioid"));
      const liver = problemOn(patient, "cirrhosis") || /hepatitis|liver failure/i.test(problems);
      const lowCrcl = crcl != null && crcl <= 30;
      add({
        ruleId: "aud-pharmacotherapy",
        key: "aud",
        category: "Guideline gap",
        severity: "moderate",
        drug: "Alcohol use disorder treatment",
        title: "No medication for alcohol use disorder at discharge",
        why: "Alcohol use disorder is on the problem list and no naltrexone or acamprosate is listed.",
        recommendation: `Offer pharmacotherapy. ${opioidOn || liver ? "Naltrexone is not a fit here (opioid on the list or liver disease)." : "Naltrexone 50 mg daily (not with opioids or acute hepatitis/liver failure)."} ${lowCrcl ? "Acamprosate is contraindicated at CrCl 30 or below." : "Acamprosate 666 mg three times daily (dose-reduce for CrCl 30–50, avoid at 30 or below)."} Gabapentin or topiramate are second-line.`,
        basis: "APA 2018 practice guideline for pharmacological treatment of alcohol use disorder: offer naltrexone or acamprosate to patients with moderate to severe AUD.",
        rank: 6,
      });
    }
  }
}

/* v83: info-level discharge checklist items. They do not need a decision card;
   they show in a Review panel and in the note. */
const CHECKLIST_RULES = new Set(["sick-day-rules", "vaccines-due", "snf-hold-parameters", "ppi-long-term", "steroid-bone", "adrenal-sick-day", "snf-controlled"]);
function checklistItems(result) {
  return ((result && result.flags) || []).filter((flag) => CHECKLIST_RULES.has(flag.ruleId));
}
function checklistNoteLines(result) {
  const items = checklistItems(result);
  if (!items.length) return [];
  return ["", "Before discharge (checklist)", ...items.map((flag) => `- ${flag.title}. ${flag.why} ${flag.recommendation}`)];
}

/* ----- v84 rules: gaps found by running the realistic practice patients ----- */
function applyV84Rules({ add, patient, pta, dc, crcl, snf }) {
  const age = patient.age;
  const notes = `${patient.problems || ""} ${patient.monitoringNotes || ""}`;

  // Acetaminophen from every source on the list, not one line at a time.
  const apapLines = dc.map((med) => ({ med, per: med.drugId === "acetaminophen" ? med.strengthValue : med.apapMg }))
    .filter((item) => item.per && item.med.dosesPerDay);
  if (apapLines.length >= 2) {
    const units = (item) => (item.med.formRange ? item.med.formRange.max : 1);
    const total = apapLines.reduce((sum, item) => sum + item.per * units(item) * item.med.dosesPerDay, 0);
    const cirrhosis = problemOn(patient, "cirrhosis") || problemOn(patient, "aud");
    const cap = cirrhosis ? 2000 : age != null && age >= 65 ? 3000 : 4000;
    if (total > cap) {
      add({
        ruleId: "apap-total",
        key: apapLines.map((item) => item.med.drugId).sort().join("+"),
        category: "Duplication",
        categories: ["Duplication", "Dose adjustment"],
        severity: total > 4000 ? "high" : "moderate",
        drug: apapLines.map((item) => item.med.label).join(" + "),
        title: `Acetaminophen from ${apapLines.length} orders could reach ${total.toLocaleString()} mg/day`,
        why: `${apapLines.map((item) => `${lineLabel(item.med)} (up to ${(item.per * units(item) * item.med.dosesPerDay).toLocaleString()} mg/day)`).join("; ")}. The ceiling used here is ${cap.toLocaleString()} mg/day${cirrhosis ? " (liver disease or alcohol use)" : age >= 65 ? " (age 65 or older)" : ""}.`,
        recommendation: "Keep one acetaminophen source, or switch the combination opioid to the plain opioid, and write the daily maximum on the orders.",
        basis: "FDA acetaminophen labeling: maximum 4 g/day from all sources; many references use 3 g/day in older adults and 2 g/day with liver disease or regular alcohol use. Hidden acetaminophen in combination opioids is a common discharge duplication.",
        rank: 1,
      });
    }
  }

  // AV-nodal blockers stacked together.
  const nodal = dc.filter((med) => hasClass(med, "beta_blocker") || hasClass(med, "nondhp_ccb") || med.drugId === "digoxin" || med.drugId === "amiodarone" || med.drugId === "dronedarone");
  if (nodal.length >= 2) {
    const hrMatch = notes.match(/\b(?:heart rate|hr|pulse)\s*(?:of|was|is|=|:)?\s*(\d{2,3})\b/i);
    const hr = hrMatch ? Number(hrMatch[1]) : null;
    const bbAndCcb = nodal.some((med) => hasClass(med, "beta_blocker")) && nodal.some((med) => hasClass(med, "nondhp_ccb"));
    add({
      ruleId: "ddi-av-nodal",
      key: nodal.map((med) => med.drugId).sort().join("+"),
      category: "DDI",
      severity: nodal.length >= 3 || (hr != null && hr < 60) ? "high" : "moderate",
      drug: nodal.map((med) => med.label).join(" + "),
      title: `${nodal.length} drugs that slow the heart rate${hr != null ? `, heart rate ${hr}` : ""}`,
      why: `${nodal.map((med) => lineLabel(med)).join("; ")}.${bbAndCcb ? " A beta blocker with diltiazem or verapamil adds AV-nodal block and lowers blood pressure." : ""}${hr != null ? ` Heart rate ${hr} is noted.` : ""}`,
      recommendation: "Confirm which rate-control drug is intended long term. Usually one of a beta blocker or diltiazem/verapamil, not both, and lower doses while amiodarone is loading. Add hold parameters if the patient goes to a SNF.",
      basis: "2023 ACC/AHA/ACCP/HRS atrial fibrillation guideline (rate control); diltiazem, verapamil, and amiodarone labeling: additive bradycardia and AV block with beta blockers and digoxin.",
      rank: 2,
    });
  }

  // Statin ceilings with amiodarone, diltiazem, or verapamil.
  const amio = dc.some((med) => med.drugId === "amiodarone");
  const ndhp = dc.find((med) => hasClass(med, "nondhp_ccb"));
  for (const statin of dc.filter((med) => med.drugId === "simvastatin" || med.drugId === "lovastatin")) {
    const dose = statin.strengthValue;
    if (dose == null) continue;
    const limits = [];
    if (amio && statin.drugId === "simvastatin" && dose > 20) limits.push("simvastatin 20 mg/day with amiodarone");
    if (amio && statin.drugId === "lovastatin" && dose > 40) limits.push("lovastatin 40 mg/day with amiodarone");
    if (ndhp && statin.drugId === "simvastatin" && dose > 10) limits.push(`simvastatin 10 mg/day with ${ndhp.label.toLowerCase()}`);
    if (ndhp && statin.drugId === "lovastatin" && dose > 20) limits.push(`lovastatin 20 mg/day with ${ndhp.label.toLowerCase()}`);
    if (!limits.length) continue;
    add({
      ruleId: "ddi-statin-antiarrhythmic",
      key: statin.drugId,
      category: "DDI",
      severity: "high",
      drug: lineLabel(statin),
      title: `${statin.label} ${dose} mg is above the labeled limit with ${amio ? "amiodarone" : ndhp.label.toLowerCase()}`,
      why: `Labeled maximum: ${limits.join("; ")}. Higher doses raise the risk of myopathy and rhabdomyolysis.`,
      recommendation: "Recommend lowering to the labeled maximum, or switching to atorvastatin, rosuvastatin, or pravastatin, which are less affected.",
      basis: "Simvastatin and lovastatin labeling (FDA 2011 dose-limitation update) for use with amiodarone, diltiazem, and verapamil.",
      rank: 1,
    });
  }

  // Valganciclovir dose by CrCl.
  for (const med of dc.filter((item) => item.drugId === "valganciclovir")) {
    if (crcl == null || med.strengthValue == null) continue;
    const perDay = med.strengthValue * (med.dosesPerDay || 1);
    const right = crcl >= 60 ? null : crcl >= 40 ? "450 mg daily (prevention) or 450 mg BID (treatment)" : crcl >= 25 ? "450 mg every 2 days (prevention) or 450 mg daily (treatment)" : crcl >= 10 ? "450 mg twice weekly (prevention) or 450 mg every 2 days (treatment)" : "not recommended on hemodialysis in labeling; use ganciclovir";
    const tooHigh = crcl < 40 ? perDay >= 450 && med.frequencyCode !== "every other day" : crcl < 60 ? perDay > 450 : false;
    if (!right || !tooHigh) continue;
    add({
      ruleId: "renal-valganciclovir",
      key: "valganciclovir",
      category: "Dose adjustment",
      severity: "high",
      drug: lineLabel(med),
      title: `Valganciclovir is not adjusted for CrCl ${crcl} mL/min`,
      why: `${lineLabel(med)} at CrCl ${crcl} mL/min. Valganciclovir is renally cleared and causes dose-related neutropenia.`,
      recommendation: `Labeled dose at this CrCl: ${right}. Check a CBC at follow-up.`,
      basis: "Valganciclovir labeling: dose adjustment for CrCl < 60 mL/min (Cockcroft-Gault).",
      rank: 1,
    });
  }

  // Held on the discharge list with no restart date or condition.
  for (const med of dc.filter((item) => item.held)) {
    const restart = /\b(?:resume|restart|until|after|on)\b[^.]{0,30}(?:\d{1,2}\/\d{1,2}|\d{4}-\d{2}-\d{2}|day|week|follow|clinic|pcp|gi|cardiology|cr|creatinine|inr|bp|sbp)/i.test(med.raw);
    if (restart) continue;
    const anticoag = hasClass(med, "anticoagulant");
    const important = anticoag || hasClass(med, "antiplatelet") || hasClass(med, "acei") || hasClass(med, "arb") || hasClass(med, "arni") || hasClass(med, "diuretic") || hasClass(med, "mra") || hasClass(med, "diabetes_noninsulin") || hasClass(med, "insulin") || hasClass(med, "beta_blocker") || hasClass(med, "statin") || hasClass(med, "anticonvulsant") || hasClass(med, "immunosuppressant");
    if (!important) continue;
    const noted = /\b(?:resume|restart)\b/i.test(notes) && new RegExp(String(med.label || "").split(/[\s/]/)[0], "i").test(notes);
    add({
      ruleId: "held-no-restart",
      key: med.drugId,
      category: "Omission",
      severity: anticoag ? "high" : "moderate",
      drug: lineLabel(med),
      title: `${med.label} is on hold with no restart date or condition`,
      why: `${lineLabel(med)} says hold but not until when.${noted ? " The notes mention a restart plan, but it is not on the order the patient or SNF will see." : ""} A held ${anticoag ? "anticoagulant" : "medicine"} without a plan is often never restarted.`,
      recommendation: `Write the restart date or condition on the order (for example "resume on 12/22 if no further bleeding" or "resume when creatinine is back to baseline"), and who decides.`,
      basis: "TCP guide: Manual Hold with no plan is an omission; clarify resume, hold, or stop. SNF reference: medications on hold that will need to be resumed.",
      rank: anticoag ? 0 : 2,
    });
  }

  // Home list says the patient was not taking it, or taking it differently (from an Epic paste).
  for (const home of pta.filter((item) => item.notTaking || item.takingDifferently)) {
    const continued = dc.find((item) => item.drugId && item.drugId === home.drugId);
    add({
      ruleId: home.notTaking ? "pta-not-taking" : "pta-taking-differently",
      key: home.drugId || home.label,
      category: "Reconciliation",
      severity: continued && (hasClass(home, "anticoagulant") || hasClass(home, "insulin") || hasClass(home, "opioid") || hasClass(home, "antiarrhythmic")) ? "high" : "moderate",
      drug: lineLabel(home).replace(/\s*\[[^\]]*\]/g, ""),
      title: home.notTaking
        ? `${home.label} is marked "not taking" at home${continued ? " but is on the discharge list" : ""}`
        : `${home.label} is marked "taking differently" at home`,
      why: home.notTaking
        ? `The home list says the patient was not taking ${home.label}.${continued ? ` The discharge list continues ${lineLabel(continued)} as if it were a current home medicine.` : ""}`
        : `The home list says the patient takes ${home.label} differently from the order (${lineLabel(home).replace(/\s*\[[^\]]*\]/g, "")}). The discharge dose may not match what the patient actually takes.`,
      recommendation: home.notTaking
        ? "Confirm with the patient or fill history why it was stopped. If it should restart, say so and counsel; if not, remove it from the discharge list."
        : "Ask how the patient actually takes it, and write the intended discharge dose clearly.",
      basis: "TCP guide step 4: verify the PTA list, including fills, days' supply, and 'patient not taking'.",
      rank: 2,
    });
  }

  // SNF: day-counted anticoagulant or steroid courses need calendar dates.
  if (snf) {
    for (const med of dc.filter((item) => (hasClass(item, "anticoagulant") || hasClass(item, "steroid")) && item.durationDays && !(item.calendarStart && item.calendarEnd))) {
      add({
        ruleId: "duration-dates-snf",
        key: med.drugId,
        category: "Duration",
        severity: "high",
        drug: lineLabel(med),
        title: `${med.label} "for ${med.durationDays} days" has no start or stop date for the SNF`,
        why: `${lineLabel(med)} gives a day count only. The SNF will count from the day it transcribes the order, which can extend or shorten the course.`,
        recommendation: "Write the start date (including any doses already given in the hospital) and the calendar stop date.",
        basis: "SNF reference tool: specify start and end dates for antibiotics, anticoagulants, and steroid tapers. TCP guide: calculate end dates yourself.",
        rank: 2,
      });
    }
  }
}

/* ----- v85 rules: problems added to the problem list ----- */
const NO_CRUSH_IDS = new Set(["metoprolol-succinate", "tamsulosin", "dabigatran", "pantoprazole", "esomeprazole", "dutasteride", "finasteride", "mirabegron", "divalproex", "bupropion", "isosorbide-mononitrate", "nifedipine", "paliperidone", "carbidopa-levodopa-er", "tacrolimus", "mycophenolate", "mycophenolic-acid", "valganciclovir"]);
const NO_CRUSH_RE = /\b(?:er|xr|xl|sr|cr|la|dr|ec|cd|xt|er\/|extended[\s-]*release|delayed[\s-]*release|enteric[\s-]*coated|sustained|controlled[\s-]*release|24\s*h(?:r|our)|odt)\b/i;
const NO_CRUSH_REASON = {
  "metoprolol-succinate": "extended-release; the tablet can be split on the score but not crushed",
  tamsulosin: "modified-release capsule; do not open or crush",
  dabigatran: "do not open capsules; crushing raises absorption and bleeding",
  pantoprazole: "delayed-release tablet; use pantoprazole granules for a tube or swallowing problem",
  esomeprazole: "delayed-release; open the capsule into water for a tube, or use granules",
  dutasteride: "capsule; do not open (hazardous to caregivers who may become pregnant)",
  finasteride: "hazardous to caregivers who may become pregnant when crushed",
  mycophenolate: "hazardous drug; do not crush tablets or open capsules; use the oral suspension",
  "mycophenolic-acid": "delayed-release and hazardous; do not crush",
  valganciclovir: "hazardous drug; use the oral solution rather than crushing",
  tacrolimus: "use the immediate-release capsule contents or suspension per pharmacy, not the extended-release product",
};
const TUBE_FEED_DDI = {
  levothyroxine: "Hold tube feeds about 1 hour before and after each dose; feeds lower absorption.",
  phenytoin: "Hold continuous feeds 1–2 hours before and after each dose and check a level; feeds bind phenytoin.",
  warfarin: "Enteral formulas with vitamin K and binding can lower the INR; check INR when feeds start, stop, or change.",
  ciprofloxacin: "Calcium and magnesium in feeds chelate it; hold feeds 1–2 hours around doses or choose another drug.",
  levofloxacin: "Divalent cations in feeds lower absorption; hold feeds around doses.",
  moxifloxacin: "Divalent cations in feeds lower absorption; hold feeds around doses.",
  carbamazepine: "The suspension sticks to feeding tubes; dilute and flush, and monitor levels.",
};
const LACTATION_AVOID = {
  codeine: { severity: "high", why: "FDA warns against codeine while breastfeeding (ultra-rapid metabolizers; infant sedation and deaths)." },
  tramadol: { severity: "high", why: "FDA warns against tramadol while breastfeeding (infant respiratory depression)." },
  lithium: { severity: "moderate", why: "Lithium passes into milk at clinically significant levels; infant monitoring is needed if used." },
  amiodarone: { severity: "moderate", why: "Amiodarone and its iodine reach the infant; breastfeeding is generally not recommended." },
  methotrexate: { severity: "high", why: "Methotrexate is generally contraindicated while breastfeeding." },
  valproate: { severity: "moderate", why: "Valproate needs infant monitoring (liver, platelets) if used while breastfeeding." },
  divalproex: { severity: "moderate", why: "Valproate needs infant monitoring (liver, platelets) if used while breastfeeding." },
};

function applyV85Rules({ add, patient, pta, dc, crcl, snf }) {
  const on = (id) => problemOn(patient, id);
  const age = patient.age;

  // Dysphagia or tube feeding: crushing and tube-feed interactions.
  if (on("dysphagia")) {
    const tube = /tube|peg|g-tube|ng\b|j-tube|enteral|dobhoff/i.test(`${patient.problems || ""} ${patient.monitoringNotes || ""}`);
    for (const med of dc) {
      if (med.route && !["po", ""].includes(String(med.route).toLowerCase())) continue;
      const byName = NO_CRUSH_IDS.has(med.drugId);
      const byText = NO_CRUSH_RE.test(med.raw) && !/\b(?:solution|suspension|liquid|syrup|elixir|patch|cream|ointment|inhal|neb|drops?|spray)\b/i.test(med.raw);
      if (!byName && !byText) continue;
      add({
        ruleId: "dysphagia-no-crush",
        key: med.drugId || med.label,
        category: "Unclear sig",
        severity: snf ? "high" : "moderate",
        drug: lineLabel(med),
        title: `${med.label} should not be crushed${tube ? " or put down a feeding tube" : ""}`,
        why: `${tube ? "Tube feeding" : "Dysphagia"} is on the problem list. ${lineLabel(med)}: ${NO_CRUSH_REASON[med.drugId] || "modified-release product; crushing can cause dose dumping or destroy the coating"}.`,
        recommendation: "Recommend an immediate-release, liquid, or crushable alternative at an equivalent daily dose, or write how to give it (for example open capsule into applesauce) if the product allows.",
        basis: "ISMP Do Not Crush list; product labeling for modified-release, enteric-coated, and hazardous drugs.",
        rank: 2,
      });
    }
    if (tube) {
      for (const med of dc.filter((item) => TUBE_FEED_DDI[item.drugId])) {
        add({
          ruleId: "tube-feed-interaction",
          key: med.drugId,
          category: "DDI",
          severity: "moderate",
          drug: lineLabel(med),
          title: `${med.label} interacts with tube feeds`,
          why: `Tube feeding is on the problem list. ${TUBE_FEED_DDI[med.drugId]}`,
          recommendation: "Write the feed-hold instructions on the order and say when to check the level or INR.",
          basis: "ASPEN enteral drug administration guidance; product labeling.",
          rank: 3,
        });
      }
    }
  }

  // Orthostatic hypotension, syncope, or bradycardia.
  if (on("orthostasis")) {
    const culprits = dc.filter((med) => ["doxazosin", "terazosin", "prazosin", "tamsulosin", "alfuzosin", "clonidine", "donepezil", "rivastigmine", "galantamine", "trazodone", "tizanidine"].includes(med.drugId)
      || hasClass(med, "nitrate") || hasClass(med, "tca") || hasClass(med, "beta_blocker") || hasClass(med, "nondhp_ccb") || med.drugId === "digoxin" || hasClass(med, "antipsychotic"));
    if (culprits.length) {
      add({
        ruleId: "orthostasis-drugs",
        key: culprits.map((med) => med.drugId).sort().join("+"),
        category: "Optimization",
        severity: age != null && age >= 65 ? "high" : "moderate",
        drug: culprits.map((med) => med.label).join(" + "),
        title: "Drugs that worsen orthostasis, syncope, or bradycardia",
        why: `Orthostatic hypotension, syncope, or bradycardia is on the problem list. ${culprits.map((med) => lineLabel(med)).join("; ")}.`,
        recommendation: "Ask which ones are essential. Alpha-blockers for BPH, nitrates without angina, and duplicate rate-control drugs are common ones to stop or reduce; cholinesterase inhibitors with bradycardia or syncope need a prescriber decision.",
        basis: "2023 AGS Beers Criteria (syncope: avoid cholinesterase inhibitors, nonselective alpha-1 blockers, tertiary TCAs, antipsychotics); 2017 ACC/AHA/HRS syncope guideline: review vasoactive and AV-nodal drugs.",
        rank: 2,
      });
    }
  }

  // Adrenal insufficiency.
  if (on("adrenal")) {
    const steroid = dc.find((med) => hasClass(med, "steroid") && (!med.route || ["po", "iv", "im"].includes(String(med.route).toLowerCase())));
    if (!steroid) {
      add({
        ruleId: "adrenal-no-steroid",
        key: "adrenal",
        category: "Omission",
        severity: "high",
        drug: "Glucocorticoid replacement",
        title: "Adrenal insufficiency and no glucocorticoid on the discharge list",
        why: "Adrenal insufficiency is on the problem list and no hydrocortisone, prednisone, or dexamethasone is listed. Missing replacement can cause adrenal crisis.",
        recommendation: "Confirm the home replacement dose (often hydrocortisone 15–25 mg/day in 2–3 doses) is on the discharge list.",
        basis: "Endocrine Society 2016 primary adrenal insufficiency guideline: lifelong glucocorticoid replacement.",
        rank: 0,
      });
    } else {
      if (steroid.taper || steroid.durationDays) {
        add({
          ruleId: "adrenal-taper",
          key: steroid.drugId,
          category: "Unclear sig",
          severity: "high",
          drug: lineLabel(steroid),
          title: "Steroid taper in a patient with adrenal insufficiency",
          why: `${lineLabel(steroid)} has a taper or stop date, and adrenal insufficiency is on the problem list. The taper must end at the replacement dose, never zero.`,
          recommendation: "Write the taper so the last step is the usual replacement dose, continued indefinitely.",
          basis: "Endocrine Society 2016 adrenal insufficiency guideline.",
          rank: 0,
        });
      }
      add({
        ruleId: "adrenal-sick-day",
        key: "adrenal",
        category: "Optimization",
        severity: "info",
        drug: "Stress dosing",
        title: "Stress-dose and sick-day steroid instructions for adrenal insufficiency",
        why: `${lineLabel(steroid)} is replacement therapy. Illness, vomiting, or surgery needs a higher dose.`,
        recommendation: "Put sick-day rules in the AVS (double or triple the dose with fever or illness; injectable hydrocortisone and ED if vomiting), and confirm a medical alert ID and emergency injection kit.",
        basis: "Endocrine Society 2016 adrenal insufficiency guideline: stress-dose education and emergency injection kit.",
        hideMd: true,
        rank: 8,
      });
    }
  }

  // Hypoglycemia history.
  if (on("hypoglycemia")) {
    const risky = dc.filter((med) => hasClass(med, "sulfonylurea") || hasClass(med, "insulin"));
    if (risky.length) {
      add({
        ruleId: "hypoglycemia-history",
        key: risky.map((med) => med.drugId).sort().join("+"),
        category: "Dose adjustment",
        severity: risky.some((med) => med.drugId === "glyburide") || (age != null && age >= 65) ? "high" : "moderate",
        drug: risky.map((med) => med.label).join(" + "),
        title: "Hypoglycemia history with insulin or a sulfonylurea",
        why: `Hypoglycemia is on the problem list. ${risky.map((med) => lineLabel(med)).join("; ")}.`,
        recommendation: `Recommend relaxing the glucose target${age != null && age >= 65 ? " (A1c near 7.5–8.0% in older adults)" : ""}, stopping or reducing the sulfonylurea, and a glucagon prescription if on insulin.`,
        basis: "ADA Standards of Care (hypoglycemia and older adults sections): de-intensify regimens after hypoglycemia; prescribe glucagon for patients on insulin at risk.",
        rank: 2,
      });
    }
  }

  // Bariatric surgery and severe obesity.
  if (on("bariatric")) {
    for (const med of dc.filter((item) => hasClass(item, "nsaid") && !(item.drugId === "aspirin" && item.strengthValue != null && item.strengthValue <= 81))) {
      add({
        ruleId: "bariatric-nsaid",
        key: med.drugId,
        category: "DDI",
        severity: "high",
        drug: lineLabel(med),
        title: "NSAID after bariatric surgery",
        why: `${lineLabel(med)}. NSAIDs raise the risk of marginal ulcers and perforation after gastric bypass or sleeve.`,
        recommendation: "Recommend acetaminophen or a non-NSAID plan, or a PPI and the surgeon's approval if an NSAID is unavoidable.",
        basis: "ASMBS perioperative and long-term guidance after bariatric surgery: avoid NSAIDs (marginal ulcer risk).",
        rank: 1,
      });
    }
    const er = dc.filter((med) => NO_CRUSH_RE.test(med.raw) || ["metoprolol-succinate", "nifedipine"].includes(med.drugId));
    if (er.length) {
      add({
        ruleId: "bariatric-er",
        key: er.map((med) => med.drugId).sort().join("+"),
        category: "Optimization",
        severity: "moderate",
        drug: er.map((med) => med.label).join(" + "),
        title: "Extended-release products after bariatric surgery",
        why: `${er.map((med) => lineLabel(med)).join("; ")}. Shortened gut transit after bypass can lower absorption of extended-release products.`,
        recommendation: "Consider immediate-release forms, and check response (BP, glucose, levels) after discharge.",
        basis: "ASMBS guidance and pharmacokinetic reviews on drug absorption after Roux-en-Y gastric bypass.",
        rank: 4,
      });
    }
  }
  if ((on("obesity") || (patient.weightKg != null && patient.weightKg >= 120))) {
    const enox = dc.find((med) => med.drugId === "enoxaparin" && med.strengthValue === 40 && med.dosesPerDay === 1);
    if (enox) {
      add({
        ruleId: "obesity-enoxaparin",
        key: "enoxaparin",
        category: "Dose adjustment",
        severity: "moderate",
        drug: lineLabel(enox),
        title: "Prophylactic enoxaparin 40 mg daily in severe obesity",
        why: `${patient.weightKg != null ? `Weight ${patient.weightKg} kg. ` : ""}Standard 40 mg daily may under-dose prophylaxis in BMI 40 or higher.`,
        recommendation: "Confirm the indication and duration first. If prophylaxis is truly needed after discharge, many protocols use 40 mg every 12 hours (or 0.5 mg/kg daily) at BMI ≥40.",
        basis: "CHEST and ASMBS guidance and institutional protocols for weight-adjusted VTE prophylaxis in severe obesity.",
        rank: 4,
      });
    }
  }

  // Hepatitis B with immunosuppression.
  if (on("hbv")) {
    const suppress = dc.filter((med) => hasClass(med, "immunosuppressant") || (predEquivDaily(med) || 0) >= 20 || ["rituximab", "methotrexate", "azathioprine"].includes(med.drugId));
    const antiviral = dc.some((med) => ["entecavir", "tenofovir-df", "tenofovir-af", "tenofovir"].includes(med.drugId));
    if (suppress.length && !antiviral) {
      add({
        ruleId: "hbv-reactivation",
        key: "hbv",
        category: "Optimization",
        severity: "high",
        drug: suppress.map((med) => med.label).join(" + "),
        title: "Hepatitis B with immunosuppression and no antiviral prophylaxis",
        why: `Hepatitis B is on the problem list. ${suppress.map((med) => lineLabel(med)).join("; ")} can reactivate HBV.`,
        recommendation: "Confirm HBsAg and anti-HBc status and whether entecavir or tenofovir prophylaxis is planned; involve hepatology.",
        basis: "AGA 2014 and AASLD 2018 hepatitis B guidance: antiviral prophylaxis for HBsAg-positive patients starting immunosuppression, including prednisone ≥20 mg/day for ≥4 weeks.",
        rank: 2,
      });
    }
  }

  // Neutropenia with myelosuppressive drugs.
  if (on("neutropenia")) {
    const myelo = dc.filter((med) => ["valganciclovir", "ganciclovir", "mycophenolate", "mycophenolic-acid", "azathioprine", "methotrexate", "clozapine", "smx-tmp", "linezolid", "colchicine"].includes(med.drugId));
    if (myelo.length) {
      add({
        ruleId: "neutropenia-drugs",
        key: myelo.map((med) => med.drugId).sort().join("+"),
        category: "DDI",
        severity: "high",
        drug: myelo.map((med) => med.label).join(" + "),
        title: "Neutropenia with a drug that lowers white counts",
        why: `Neutropenia is on the problem list. ${myelo.map((med) => lineLabel(med)).join("; ")}.`,
        recommendation: "Confirm the prescriber is aware, whether a dose change or hold is intended, and when the next CBC is drawn.",
        basis: "Product labeling (myelosuppression warnings) for valganciclovir, mycophenolate, azathioprine, methotrexate, clozapine, and sulfamethoxazole/trimethoprim.",
        rank: 2,
      });
    }
  }

  // Breastfeeding.
  if (on("breastfeeding")) {
    for (const med of dc.filter((item) => LACTATION_AVOID[item.drugId])) {
      const info = LACTATION_AVOID[med.drugId];
      add({
        ruleId: "lactation-avoid",
        key: med.drugId,
        category: "Optimization",
        severity: info.severity,
        drug: lineLabel(med),
        title: `${med.label} while breastfeeding`,
        why: info.why,
        recommendation: "Recommend a lactation-compatible alternative, and check LactMed for the specific drug.",
        basis: "FDA drug safety communications (codeine and tramadol, 2017); NIH LactMed.",
        rank: 1,
      });
    }
  }
}

/* v86: Epic paste reader.
   Turns text copied from Epic (AVS "Your Medication List", Discharge Navigator / Med Rec
   tables, Medications activity) into one medication per line before parsing.
   - Joins multi-line AVS entries (name line + "Commonly known as" + sig + dates).
   - Keeps START / CHANGE / CONTINUE entries; sets aside STOP entries.
   - Reads tab-separated table rows as one medication (name + sig), flags "Not Taking".
   - Removes Epic's spelled-out numbers: "2 (two) times a day" -> "2 times a day".
   - Uses the "(X mg total)" dose from the sig as the order dose.
   - Drops prescriber names, pharmacy blocks, headers, and last-dose timestamps. */
const EPIC_NUMBER_WORDS = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|twenty|twenty-four|thirty|forty-eight|seventy-two";
const EPIC_SECTION_RE = /^(?:scheduled|prn|continuous|infusions?|as needed)\s*(?:medications?|infusions?)?$|^(start|change|continue|stop)\b.*\bmedications?\b|^(?:stop|start)\s+taking\b|^change how you take\b|^continue taking\b|^(?:your )?(?:current )?medications?(?: list| are)?:?$|^your medication list$|^your current medications are$|^prior to admission medications?$|^discharge medications?$|^home medications?$|^medications? (?:at|on) discharge$|^new medications?$|^changed medications?$|^stopped medications?$|^unchanged medications?$|^(?:discontinued|ceased) (?:medications?|medicines?):?$|^(?:medications?|medicines?) (?:to stop|discontinued|stopped):?$/i;
const EPIC_DROP_RE = /^(?:commonly known as|started by|stopped by|changed by|prescribed by|ordered by|authorized by|what changed|last time this was given|last dose|next dose due|ask your doctor|where to get your medications|these medications were sent|hours:|phone:|fax:|address:|pharmacy:|refills?:|disp(?:ense)?:|quantity:|rfl:|qty:|end date:|patient (?:is )?not taking|taking\??|not taking|taking differently|medication\s*$|sig\s*$|instructions\s*$|details\s*$|reason for (?:change|stopping)|indications?:|notes? to patient|^\d{1,2}\/\d{1,2}\/\d{2,4}(?:\s+(?:at\s+)?\d{1,4}(?::\d{2})?\s*(?:am|pm)?)?$)/i;
const EPIC_ORDER_LINE_RE = /^([\d.,]+(?:\s*-\s*[\d.,]+)?\s*(?:mg|mcg|g|units?|meq|ml(?:\/hr)?|puffs?|drops?|tablets?|capsules?|patch(?:es)?|sprays?|applications?))\s*,\s*([A-Za-z\- ]+?)\s*,\s*(.+)$/i;
const EPIC_ROUTES = { oral: "PO", intravenous: "IV", subcutaneous: "subQ", intramuscular: "IM", inhalation: "inhaled", topical: "topical", rectal: "PR", sublingual: "SL", transdermal: "transdermal", "per g-tube": "per tube", "per ng tube": "per tube", "per tube": "per tube", "per j-tube": "per tube", ophthalmic: "ophthalmic", nasal: "nasal", "both eyes": "ophthalmic", "each nostril": "nasal" };
function epicOrderLine(line, nameLine) {
  const m = String(line || "").match(EPIC_ORDER_LINE_RE);
  if (!m) return "";
  const route = EPIC_ROUTES[m[2].trim().toLowerCase()] || m[2].trim();
  let rest = m[3]
    .replace(/,?\s*first dose (?:on )?(?:[A-Za-z]{3}\s+)?(\d{1,2}\/\d{1,2}\/\d{2,4})(?:\s+at\s+\d{3,4})?/i, " start $1")
    .replace(/\bPRN\s*,\s*/i, "PRN ")
    .replace(/,\s*/g, " ")
    .trim();
  const insulinScale = /insulin/i.test(nameLine || "") && /^\d+\s*-\s*\d+\s*units?/i.test(m[1]);
  return `${m[1].replace(/,(?=\d{3})/g, "")} ${route} ${rest}${insulinScale ? " sliding scale" : ""}`.replace(/\s+/g, " ").trim();
}
const EPIC_SIG_START_RE = /^(?:dosage:\s*)?(?:take|inject|inhale|apply|place|use|instill|give|dissolve|chew|insert|spray|administer|infuse|swish|unwrap|remove|put|mix|drink|nebulize|1 (?:tab|cap)|one (?:tab|cap))\b/i;

// v104: directions on their own line without a leading verb ("1 tablet by mouth daily"), under a product line.
const EPIC_BARE_SIG_RE = /^(?:\d+(?:\.\d+)?|½|¼|one|two|half(?: a)?)\s*(?:tablets?|tabs?|capsules?|caps?|puffs?|drops?|patch(?:es)?|units?|ml|sprays?)\b.*\b(?:by mouth|orally|daily|twice|times|every|at bedtime|nightly|as needed|weekly)\b/i;
const EPIC_STOP_HEADING_RE = /^(?:discontinued|ceased|stopped) (?:medications?|medicines?):?$|^(?:medications?|medicines?) (?:to stop|discontinued|stopped):?$/i;

function epicLooksLike(text) {
  const t = String(text || "");
  // v102: the Prior to Arrival screen, and any list where a product line is followed by its "Take ..." line.
  if (/last dose:\s|received from:|\bdisp-\s*\d|last dispensed?:|note written \d|refills?:\s*\d+ of \d+|prior to arrival/i.test(t)) return true;
  const rows = t.split("\n").map((l) => l.trim()).filter(Boolean);
  // v104: a "Discontinued medications" heading on its own line, so the medicines under it are kept out of the active list.
  if (rows.some((l) => EPIC_STOP_HEADING_RE.test(l))) return true;
  if (rows.some((l, i) => i > 0 && (EPIC_SIG_START_RE.test(l) || EPIC_BARE_SIG_RE.test(l)) && !EPIC_SIG_START_RE.test(rows[i - 1]) && !EPIC_BARE_SIG_RE.test(rows[i - 1])
    && /\d\s*(?:mg|mcg|g|units?|meq|ml|%)\b|\b(?:tablets?|capsules?|caps?|tabs?|solution|inhaler|cream|ointment|patch|suspension|injection)\b/i.test(rows[i - 1]))) return true;
  return EPIC_ORDER_LINE_RE.test(String(text || "").split("\n").map((l) => l.trim()).find((l) => EPIC_ORDER_LINE_RE.test(l)) || "") || /scheduled medications|prn medications|continuous infusions|commonly known as:|discharge instructions\/avs|morning\s+afternoon\s+evening|\bas needed\s*$|\b(?:start|stop|continue) taking these medications|change how you take|\d+\s*\((?:one|two|three|four|six|eight|twelve)\)|\(\d+(?:\.\d+)?\s*(?:mg|mcg|g|units?)\s+total\)|\t/i.test(t);
}

function epicCleanSig(sig) {
  return String(sig || "")
    .replace(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*\\((?:${EPIC_NUMBER_WORDS})\\)`, "gi"), "$1")
    .replace(/^dosage:\s*/i, "")
    .replace(/\s*max(?:imum)? daily (?:amount|dose):?\s*[^.]*\.?/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.$/, "");
}

function epicName(nameLine) {
  // "apixaban (ELIQUIS) 5 MG tablet" -> "apixaban"; keeps combination names intact.
  return String(nameLine || "")
    .replace(/\(([A-Za-z ,\-\/®™'.]+)\)/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(/\s(?=\d)/)[0]
    .trim();
}

function epicEntry(nameLine, sigLines, extras) {
  const nameClean = String(nameLine || "").replace(/\(([A-Za-z ,\-\/®™'.]+)\)/g, " ").replace(/\s+/g, " ").trim();
  const sig = epicCleanSig(sigLines.join(" "));
  if (!sig) return [nameClean, ...extras].filter(Boolean).join(" ");
  const range = /\b\d+(?:\.\d+)?\s*(?:-|to|or)\s*\d+(?:\.\d+)?\s*(?:tabs?|tablets?|caps?|capsules?|puffs?|units?)\b/i.test(sig);
  const total = sig.match(/\(\s*([\d.,]+(?:\s*-\s*[\d.,]+)?\s*(?:mg|mcg|g|units?|mL|mEq))\s+total\s*\)/i);
  const direct = sig.match(/^(?:take|inject|give|inhale|apply|place|use|instill)\s+([\d.]+\s*(?:mg|mcg|g|units?|mL|mEq))\b/i);
  // A volume ("Inject 1 mL") is not the dose when the name gives a concentration ("1,000 mcg/mL").
  const concentration = /\/\s*ml\b/i.test(nameLine || "") && direct && /ml/i.test(direct[1]);
  const dose = !range && !concentration && (total ? total[1] : direct ? direct[1] : "");
  let rest = sig;
  if (dose) {
    rest = rest
      .replace(/^(?:take|inject|give|inhale|apply|place|use|instill|dissolve|chew)\s+[\d.\/]+\s*(?:tablets?|capsules?|tabs?|caps?|puffs?|units?|mg|mcg|g|ml|meq|sprays?|drops?|patch(?:es)?|packets?)?\s*(?:\([^)]*total\))?/i, "")
      .replace(/\(\s*[\d.,]+\s*(?:mg|mcg|g|units?|mL|mEq)\s+total\s*\)/i, "")
      .trim();
    return [epicName(nameLine), dose, rest, ...extras].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  }
  return [nameClean, sig, ...extras].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

/* v98: printed and on-screen AVS layouts (patient medication schedule grid).
   Lines that are never part of a medication: page headers and footers, patient identifiers,
   the Morning/Afternoon/Evening/Bedtime/As Needed grid, its check marks and dose cells, and labels. */
const EPIC_NOISE_RE = new RegExp([
  "foundation hospitals?$", "^[A-Z][A-Z\\- ]+HOSPITAL$", "\\b(?:blvd|boulevard|avenue|ave|street|st|road|rd|drive|dr|way|suite)\\.?$",
  "^[A-Za-z .]+,?\\s+[A-Z]{2}\\s+\\d{5}(?:-\\d{4})?$", "\\bdraft\\b", "\\bpreliminary\\b", "discharge instructions", "after visit summary", "\\bavs$",
  "^printed\\b", "^page \\d+ of \\d+$", "\\bmrn\\b", "\\bdob\\b", "legal sex", "^adm(?:it(?:ted)?)?:", "^d\\/c:", "transcribe", "^to reorder",
  "recycle", "all rights reserved", "^medications?(?:\\s*\\(continued\\))?$", "^taking(?:\\s*\\(continued\\))?$", "\\(continued\\)$",
  "^generic drug:", "^brand(?: name)?:", "^(?:morning|afternoon|evening|bedtime|night|noon|as needed)(?:[\\s\\t]+(?:morning|afternoon|evening|bedtime|night|noon|as needed))*$",
].join("|"), "i");
const EPIC_LABEL_RE = /^(start|new|change|changed|continue|stop|stopped|discontinue|resume)\b[\s:]*/i;
/* v102: Prior to Arrival (PTA) medication screen, pasted as text or read from a screenshot. */
// Screen furniture: toolbar buttons, sort and review headers, the pharmacy line, and rows of Taking / Not taking buttons.
const EPIC_PTA_NOISE_RE = new RegExp([
  "^review prior to arrival", "^reconcile (?:outside|orders)", "^add prior to arrival", "^dispense report", "^check interactions", "^find medications needing review",
  "^sort by\\b", "^(?:not )?reviewed\\b(?:\\s+taking\\??)?$", "^taking\\?$", "^not taking any\\b", "^taking all\\b", "^pta medications\\b", "^order sets\\b", "^mark as reviewed", "^last reviewed\\b",
  "\\bpharmacy\\b.*\\d{3}[-.\\s]\\d{3}[-.\\s]\\d{4}", "^(?:\\(?reordered\\)?|\\(?edit last dose\\)?)(?:\\s+\\(?(?:reordered|edit last dose)\\)?)*$",
  "^(?:taking differently|not taking|taking|last dose:?|last do\\S*|morning|noon|evening|bedtime|[ty])(?:\\s+(?:taking differently|not taking|taking|last dose:?|last do\\S*|morning|noon|evening|bedtime|[ty]))*$",
].join("|"), "i");
// From one of these markers to the end of the line is chart bookkeeping (last dose taken, dispense history, notes), not the order.
const EPIC_TAIL_RE = /[\s,;.]*(?:\blast dose:|\blast dose\s+not recorded\b|\breceived from:|\bnote written\b|\bdisp-\s*\d|\bdisp(?:ense)?:\s|\brefills?:?\s*\d|\blast dispensed?\b:?|\blast filled\b|\(reordered\)|\(edit last dose\)|\bhistorical med\b).*$/i;
const EPIC_ROW_MARK_RE = /\(reordered\)|\(edit last dose\)|\btaking\s+\S*\s*differen/i;
const EPIC_FORM_RE = /\b(?:tablets?|capsules?|caps?|tabs?|solution|suspension|inhaler|cream|ointment|patch|injection|syrup|packet|suppository|spray|drops?|gel|lotion|powder)\b/i;
// Icons in front of each medicine come through as stray marks ("g° ", "° ", "* ").
// Only marks that can never be part of a dose are removed: fractions (½), <, > and digits are left alone.
const EPIC_ICON_RE = /^(?:[A-Za-z]{0,2}[°º˚*•·▪■□●○◦¤§»›|~^©®@&¢€£¥]+|[°º˚*•·▪■□●○◦◆◇►▶¤§»›«‹|~^©®@&¢€£¥{}\\_=!?#✓✔-]{1,3}|[A-Za-z({\[]{0,3}[)\]}|©®°*])\s+(?=\S)/;

function epicCutButtons(text) {
  // Read from a screenshot, the Taking / Taking differently / Not taking buttons land on the medicine's own row.
  const m = text.match(/\s[^\w\s]{0,3}\s?(?:Taking|aking)\b(.*)$/);
  if (!m) return text;
  const rest = m[1];
  return !rest.trim() || /aking|differen|\|\||\bT\s*Y\b/i.test(rest) || /^[\s.|\[\](){}'\u2018\u2019"+-]*$/.test(rest) ? text.slice(0, m.index) : text;
}

function epicTrimLine(line) {
  let text = epicCutButtons(String(line || "").replace(/\s+/g, " ").replace(EPIC_TAIL_RE, "")).trim();
  for (let i = 0; i < 2; i += 1) text = text.replace(EPIC_ICON_RE, "");
  // A piece of the START / CHANGE arrow read as letters in front of the directions ("SE Take half tablet ...").
  text = text.replace(/^[A-Z0-9]{1,3}\s+(?=(?:Take|Inject|Inhale|Apply|Place|Use|Instill|Give|Dissolve|Chew|Insert|Unwrap)\b)/, "");
  // Stray marks left at the end of a row: "tablet |", "tablet , f".
  for (let i = 0; i < 3; i += 1) text = text.replace(/\s+[|¥€¢©®°*•·~^=_{}«»#!?;:,-]{1,3}$/, "").replace(/\s*[,;|]\s*[A-Za-z]?$/, "");
  // Stray short lowercase tokens after the dose form on a name row ("Tab v4", "Gel a f", "tablet ri"), but never a real suffix such as "er" or "dr".
  const stray = text.match(/\b(?:tablets?|capsules?|caps?|tabs?|gel|supp|soln|cream|oint(?:ment)?)((?:\s+\S{1,2}){1,3})$/i);
  if (stray && stray[1].trim().split(/\s+/).every((tok) => /^[a-z][a-z0-9]?$/.test(tok) && !/^(?:er|xr|xl|sr|cr|dr|ec|la|cd|ds|hs|po|pr|sl|im|iv|sq|sc|qd|hr|am|pm|at|in|on|by|or|as|if|to)$/.test(tok))) text = text.slice(0, text.length - stray[1].length);
  return text.trim();
}

function epicResolveName(nameLine) {
  // "epixeben (ELIQUIS) 5 mg tablet": when the generic is misread but the brand in parentheses is known, use the known drug's name.
  // A screenshot can also turn the parentheses into "{ELIQUIS}" or "(ELIQUIS}".
  const line = String(nameLine || "").replace(/[({\[]\s*([A-Za-z][A-Za-z ,\-\/®™'.]*?)\s*[)}\];]/g, "($1) ").replace(/\s+/g, " ").trim();
  if (!/\(/.test(line)) return line;
  const bare = line.replace(/\(([A-Za-z ,\-\/®™'.]+)\)/g, " ").replace(/\s+/g, " ").trim();
  const whole = parseLine(line);
  const plain = parseLine(bare);
  if (whole && whole.drugId && !(plain && plain.drugId)) return `${whole.label} ${line.slice(line.lastIndexOf(")") + 1).trim()}`.trim();
  // v114: a combination product with one half misread ("Iosartan-hydrochlorothiazide (HYZAAR)") must not become the other half alone.
  const brandOnly = parseLine((line.match(/\(([A-Za-z ,\-\/®™'.]+)\)/) || [])[1] || "");
  if (brandOnly && brandOnly.drugId && plain && plain.drugId && brandOnly.drugId !== plain.drugId && /-/.test(brandOnly.drugId)) return `${brandOnly.label} ${line.slice(line.lastIndexOf(")") + 1).trim()}`.trim();
  return line;
}
const EPIC_GRID_CELL_RE = /^[✓✔√☑✗xX\s]*(?:(?:\d+(?:\.\d+)?|half|one|two|1\/2|½)\s*(?:mg|mcg|g|units?|tablets?|tabs?|capsules?|caps?|suppositor(?:y|ies)|drops?|puffs?|sprays?|patch(?:es)?|ml|applications?|packets?|inhalations?)?)?\s*$/i;
const EPIC_STRAY_CELL_RE = /^(?:[\u2190-\u21ff\u27a1\u2794\u279c\u25b6\u25ba\u2713\u2714\u221a\u2611]+|tablets?|capsules?|suppositor(?:y|ies)|drops?|puffs?)$/i;
const EPIC_PATIENT_LINE_RE = /^[A-Z][A-Za-z'\-]+,\s*[A-Z][A-Za-z'\-]+(?:\s+[A-Z]\.?)?(?:(?:\s+\d{6,})?$|\s+\d{6,}\b)/;
// Page footers and headers end the medicine above them: whatever follows, up to the next medicine, is page furniture.
const EPIC_PAGE_BREAK_RE = /^printed\b|^page \d+ of \d+$|transcribe|\bdraft\b|\bmrn\b|discharge instructions|after visit summary/i;
const EPIC_KIT_RE = /["'\u2018\u2019\u201c\u201d`]?\s*hospice\s+c-?\s*kit\s*["'\u2018\u2019\u201c\u201d`]?\s*(?:contact hospice authorizing provider prior to administration of first dose\.?)?/i;

function epicSplitLines(raw) {
  // Tab rows from a medication table stay whole; tab rows from the AVS grid are split into their cells.
  const out = [];
  for (const rawLine of raw.split("\n")) {
    if (!/\t/.test(rawLine)) { out.push(rawLine); continue; }
    const cells = rawLine.split("\t").map((cell) => cell.replace(/\u00a0/g, " ").trim());
    const kept = cells.filter((cell) => cell && !EPIC_GRID_CELL_RE.test(cell) && !EPIC_NOISE_RE.test(cell));
    const first = kept[0] || "";
    const medTable = kept.length >= 2 && !EPIC_LABEL_RE.test(first) && (parseLine(first) || {}).drugId && EPIC_SIG_START_RE.test(kept[1] || "");
    if (medTable || /^(?:medication|name|drug)$/i.test(cells[0] || "")) { out.push(rawLine); continue; }
    for (const cell of kept) out.push(cell);
    if (!kept.length) out.push("");
  }
  return out;
}

function epicDedupeSig(sigLines) {
  // Epic repeats the sig in the grid ("Take 1 tablet daily Take 1 tablet daily for 3 days"): keep the fuller one.
  const lines = [];
  for (const line of sigLines) {
    const norm = line.toLowerCase().replace(/\s+/g, " ").trim();
    if (lines.some((have) => have.toLowerCase().replace(/\s+/g, " ").trim() === norm)) continue;
    lines.push(line);
  }
  let joined = lines.join(" ").replace(/\s+/g, " ").trim();
  const parts = joined.split(/\s+(?=(?:take|inject|inhale|apply|place|use|instill|give|dissolve|chew|insert|unwrap)\b)/i);
  if (parts.length > 1) {
    const keep = parts.filter((part, idx) => !parts.some((other, k) => k !== idx && other.length > part.length && other.toLowerCase().startsWith(part.toLowerCase().replace(/[.\s]+$/, ""))));
    joined = keep.join(" ");
  }
  return joined
    .replace(/\s*\bor use as directed by (?:hospice )?(?:medical )?staff\b\.?/gi, "")
    .replace(/\blast dose:?\s*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/i, "until $1")
    .replace(/[.,;]?\s+until\s+(?=\d)/i, " until ")
    .replace(/\s+\./g, ".")
    .trim();
}

/* v103: text recognition on a photo can return a page's blocks out of order, so a medicine's directions may sit
   under a different medicine. Directions that clearly belong elsewhere are set aside and matched to the medicine
   that was left without directions. Anything matched this way is listed in `check` so the page can ask for a look. */
const EPIC_ROUTE_GROUPS = [
  ["oral", /\b(?:by mouth|orally|under the tongue|on the tongue)\b|^(?:take|chew|dissolve|swallow|drink)\b/i],
  ["inject", /\b(?:intramuscular\w*|subcutaneous\w*|under the skin|into the (?:vein|muscle)|intravenous\w*)\b|^(?:inject|infuse)\b/i],
  ["rectal", /\b(?:rectal\w*|vaginal\w*)\b|^(?:unwrap|insert)\b/i],
  ["inhale", /\b(?:inhal\w*|nebuliz\w*|into the lungs)\b/i],
  ["topical", /\b(?:topical\w*|to (?:the )?(?:skin|affected area))\b|^apply\b/i],
  ["eye-ear-nose", /\b(?:eyes?|ears?|nostrils?|nasal\w*)\b|^instill\b/i],
];
function epicRouteGroup(text) {
  const hits = EPIC_ROUTE_GROUPS.filter(([, re]) => re.test(String(text || "").trim())).map(([id]) => id);
  return hits.length === 1 ? hits[0] : "";
}

/** How well set-aside directions fit a medicine that has none: dose form, and the grid's dose cells ("12.5 mg" for half of a 25 mg tablet). */
function epicFitScore(med, orphan) {
  const name = String(med.name || "");
  const sig = orphan.sig.join(" ");
  const n = "(?:\\d[\\d.,/]*|half|one|two|three|½)\\s+(?:and a half\\s+)?";
  const forms = [
    [/\b(?:tab|tabs|tablet|tablets|tbec|odt)\b/i, new RegExp(`${n}tablets?\\b`, "i")],
    [/\b(?:cap|caps|capsule|capsules|cpdr|cpep)\b/i, new RegExp(`${n}capsules?\\b`, "i")],
    [/\b(?:supp|suppository)\b/i, new RegExp(`${n}suppositor(?:y|ies)\\b`, "i")],
    [/\b(?:drop|drops)\b/i, new RegExp(`${n}drops?\\b`, "i")],
    [/\b(?:soln|solution|inj|injection|syringe|pen|vial)\b|\/\s*ml\b/i, /^inject\b|\b\d[\d.,]*\s*ml\b/i],
    [/\b(?:cream|ointment|oint|gel|lotion)\b/i, /^apply\b|\btopical/i],
    [/\b(?:inhaler|hfa|nebul\w*|aerosol)\b/i, /\b(?:inhale|puffs?|nebuliz\w*)\b/i],
  ];
  let score = 0;
  const nameForm = forms.findIndex(([n]) => n.test(name));
  const sigForm = forms.findIndex(([, d]) => d.test(sig));
  if (nameForm >= 0 && sigForm >= 0) score += nameForm === sigForm ? 2 : -5;
  const parsed = parseLine(name) || {};
  const count = findUnitCount(sig);
  const each = parsed.unitStrength != null ? parsed.unitStrength : parsed.strengthValue;
  if (count && each != null && parsed.strengthUnit) {
    for (const cell of orphan.cells) {
      const m = String(cell).match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|units?|meq)\b/i);
      if (!m || m[2].toLowerCase().replace(/s$/, "") !== parsed.strengthUnit.replace(/s$/, "")) continue;
      score += Math.abs(Number(m[1]) - count * each) < 1e-6 ? 3 : -2;
      break;
    }
  }
  return score;
}

/* v105: a two-column medication table (name | directions | quantity | refills) copied from a phone photo or a PDF
   often arrives one column at a time: every name first, then every set of directions, with the dispense quantities
   mixed in. When the names are bulleted and the directions follow them as one block, pair them in order. */
const EPIC_COL_SIG_RE = /^(?:take|inject|inhale|apply|place|use|instill|give|dissolve|chew|insert|spray|administer|infuse|swish|unwrap|nebulize)\b/i;
const EPIC_COL_QTY_RE = /^\d[\d,]*(?:\.\d+)?\s*(?:ml|tablets?|tabs?|capsules?|caps?|each|pens?|g|grams?|patch(?:es)?|suppositor(?:y|ies)|inhalers?|boxes?|vials?|kits?|packets?|bottles?|syringes?)?$/i;
const EPIC_COL_BULLET_RE = /^[•·▪●◦*\-–]\s+(?=[A-Za-z])/;
/* v106: common misreads in photographed directions. */
function epicFixSigOcr(line) {
  return String(line || "")
    .replace(/^[A-Z]ake\b(?=\s+\d|\s+by\b)/, "Take")
    .replace(/\bdally\b/gi, "daily")
    // "every & (eight) hours": the spelled-out number in parentheses is the reliable one.
    .replace(/\bevery\s+\S{1,2}\s+\((one|two|three|four|six|eight|twelve)\)\s+hours?\b/gi, (all, word) => `every ${({ one: 1, two: 2, three: 3, four: 4, six: 6, eight: 8, twelve: 12 })[word.toLowerCase()]} hours`)
    .replace(/\b(\d+)\s+uni[ts]{1,2}\b/gi, "$1 units")
    .replace(/\bunitm[lL]\b/g, "unit/mL")
    .replace(/\bt[ea]blets?\b/gi, (w) => w.replace(/^t[ea]/i, "ta"))
    .replace(/(^|[^\d.,])(\d{1,3})\.000(?=\s*(?:mg|mcg|units?)?\b(?![.,]\d))/g, "$1$2,000");
}

/* v106: rows pasted from a bulleted table where each medicine's name, directions, and dispense quantity
   arrive together but wrapped onto several lines ("• Tacrolimus (PROGRAF) 0.5 mg" / "Take 1 capsule by" /
   "100 capsule" / "mouth every evening"). Each bullet starts a medicine; lines before its first directions
   line are the name, the rest are directions, quantities and stray single marks are dropped. */
/** v114: a section heading, also when text recognition misreads it ("ST0P taking these medications"). */
function epicIsSection(line) {
  const text = String(line || "").trim();
  return EPIC_SECTION_RE.test(text) || EPIC_SECTION_RE.test(text.replace(/0/g, "O").replace(/[1|](?=[A-Za-z])/g, "I").replace(/5(?=[A-Z])/g, "S"));
}

function epicBulletRows(rows) {
  const blocks = [];
  rows.forEach((l, i) => {
    if (i === 0 || EPIC_COL_BULLET_RE.test(l)) blocks.push([l.replace(EPIC_COL_BULLET_RE, "")]);
    else blocks[blocks.length - 1].push(l);
  });
  const bulletCount = rows.filter((l) => EPIC_COL_BULLET_RE.test(l)).length;
  // v108: one medicine wrapped over several lines with no bullets ("insulin lispro (HumaLOG" / "KwikPen…" / "Inject 16 units" / …).
  // v109: any number of medicines, one included. The real safeguard is the check below: every block must be
  // one medicine's name lines followed by its directions, with no second drug inside it.
  const single = blocks.length === 1;
  if (blocks.length - 1 < bulletCount - (EPIC_COL_BULLET_RE.test(rows[0]) ? 1 : 0)) return null;
  // Each block holds one medicine: after its directions start, no line may name another drug (a different layout).
  // v114: any drug name after the directions start means a second medicine ("… daily" / "Multivitamin" / "Take 1 tablet …").
  const anotherDrug = (l) => !EPIC_COL_SIG_RE.test(l) && !/^(?:and|then|with|or|for|to|by|on|in|at|every|daily|mouth|under|as)\b/i.test(l) && (parseLine(l) || {}).drugId && /^[A-Z]|\d\s*(?:mg|mcg|g|units?|ml|%)|\b(?:tab|tablet|cap|capsule|caps|pen|soln|inj)\b/i.test(l);
  // v114: and only one set of directions per block (a taper's "then" lines or an exact repeat excepted), with no
  // section heading inside: "Warfarin / Take 5 mg… / Amiodarone / Take 200 mg…" is two medicines, not one.
  const norm = (l) => l.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  for (const block of blocks) {
    const k = block.findIndex((l) => EPIC_COL_SIG_RE.test(l));
    if (k < 1 || block.slice(k).some(anotherDrug)) return null;
    if (block.some((l) => epicIsSection(l))) return null;
    const sigs = block.slice(k).filter((l) => EPIC_COL_SIG_RE.test(l));
    const taper = sigs.every((l) => /\b(?:for \d+ days?|then|taper|days? \d|weeks?)\b/i.test(l));
    if (sigs.length > 1 && !taper && new Set(sigs.map(norm)).size > 1 && !sigs.every((l) => sigs.some((o) => o !== l && (norm(o).startsWith(norm(l)) || norm(l).startsWith(norm(o)))))) return null;
  }
  const quantities = [];
  const pairs = [];
  for (const block of blocks) {
    const k = block.findIndex((l) => EPIC_COL_SIG_RE.test(l));
    if (k < 1) return null;
    const sig = [];
    for (const l of block.slice(k)) {
      // v114: "Inject" / "20 units": a number right after a bare verb or "by" is the dose, not a dispense quantity.
      if (EPIC_COL_QTY_RE.test(l) && !(sig.length && /\b(?:take|inject|give|inhale|apply|use|instill|by|of|place|insert)$/i.test(sig[sig.length - 1]))) { quantities.push(l); continue; }
      if (/^\S{1,2}$/.test(l)) continue;
      sig.push(l);
    }
    // v114: "Commonly known as: NORCO" inside a name block becomes the brand in parentheses, so a misread generic can be repaired.
    const nameRows = block.slice(0, k).filter((l) => !EPIC_COL_QTY_RE.test(l));
    const brandRow = nameRows.find((l) => /^commonly known as:/i.test(l));
    let name = nameRows.filter((l) => l !== brandRow).join(" ").replace(/\s+/g, " ").trim();
    if (brandRow && !/\(/.test(name)) name = name.replace(/\s(?=\d)/, ` (${brandRow.replace(/^commonly known as:\s*/i, "").trim()}) `);
    pairs.push({ name, sig: sig.join(" ").replace(/\s+/g, " ").trim() });
  }
  if (pairs.filter((pair) => (parseLine(pair.name) || {}).drugId).length < (single ? 1 : pairs.length - 1)) return null;
  return { text: pairs.map((pair) => `${pair.name}\n${pair.sig}`).join("\n"), check: [], quantities };
}

function epicColumns(raw) {
  const rows = String(raw || "").split("\n").map((l) => l.replace(/\u00a0/g, " ").trim()).filter(Boolean)
    .map(epicFixSigOcr);
  const byRow = epicBulletRows(rows);
  if (byRow) return byRow;
  const first = rows.findIndex((l) => EPIC_COL_SIG_RE.test(l.replace(EPIC_COL_BULLET_RE, "")));
  if (first < 2) return null;
  const nameRows = rows.slice(0, first);
  const sigRows = rows.slice(first);
  const bullets = nameRows.filter((l) => EPIC_COL_BULLET_RE.test(l)).length;
  if (bullets < 2 || sigRows.some((l) => EPIC_COL_BULLET_RE.test(l))) return null;
  const names = [];
  nameRows.filter((l) => !EPIC_COL_QTY_RE.test(l)).forEach((l, i) => {
    if (i === 0 || EPIC_COL_BULLET_RE.test(l)) names.push(l.replace(EPIC_COL_BULLET_RE, ""));
    else names[names.length - 1] += ` ${l}`;
  });
  const quantities = [];
  const gather = (split) => {
    const sigs = [];
    for (const row of sigRows) {
      if (EPIC_COL_QTY_RE.test(row)) { if (split) quantities.push(row); continue; }
      const pieces = split ? row.split(/\s+(?=(?:Take|Inject|Inhale|Apply|Place|Use|Instill|Give|Dissolve|Chew|Insert|Unwrap)\s+(?:\d|by|and|one|two|half|as)\b)/) : [row];
      pieces.forEach((piece, k) => {
        if (EPIC_COL_SIG_RE.test(piece) && (k > 0 || !sigs.length || /^[A-Z]/.test(piece))) sigs.push(piece);
        else if (sigs.length) sigs[sigs.length - 1] += ` ${piece}`;
      });
    }
    return sigs;
  };
  let sigs = gather(true);
  if (sigs.length !== names.length) sigs = gather(false);
  if (sigs.length !== names.length) return null;
  const tidy = (t) => t.replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").trim();
  const pairs = names.map((name, i) => ({ name: tidy(name), sig: tidy(sigs[i]) }));
  // Sanity check: a dose form that contradicts its directions (a capsule given as "tablets") means the order slipped.
  const misfits = pairs.filter((pair) => epicFitScore({ name: pair.name }, { sig: [pair.sig], cells: [] }) < 0).map((pair) => `${pair.name} ${pair.sig}`);
  if (misfits.length > 1) return null;
  // v114: pairing by order is a reconstruction, so every pair is marked for checking.
  return { text: pairs.map((pair) => `${pair.name}\n${pair.sig}`).join("\n"), check: misfits, quantities, byOrder: true };
}

/** @returns {{ epic: boolean, lines: string[], stopped: string[], notTaking: string[], check: string[], dropped: number }} */
function readEpicPaste(text) {
  // v114: non-breaking spaces (common in copied web text) are plain spaces everywhere, including the Epic check.
  const plain = String(text || "").replace(/\r\n?/g, "\n").replace(/[\u00a0\u2007\u202f]/g, " ");
  const columns = epicColumns(plain);
  const raw = columns ? columns.text : plain;
  const out = { epic: !!columns || epicLooksLike(raw), lines: [], stopped: [], notTaking: [], check: [], dropped: 0, leftOut: [] };
  // v104: remember each dropped line for the preview's "lines left out" row. Recording never changes what is read.
  const dropLine = (text) => { if (String(text || "").trim()) out.leftOut.push({ text: String(text).trim(), reason: leftOutReason(text, "epic") }); };
  // v105: dispense quantities removed while pairing a column-by-column paste still show in "lines left out".
  if (columns) for (const qty of columns.quantities) { out.leftOut.push({ text: qty, reason: "Rx detail" }); out.dropped += 1; }
  if (!out.epic) return out;
  let section = "";
  let label = "";
  let current = null;      // the medicine (or set-aside directions) that following lines attach to
  let afterName = false;   // true while the last meaningful line was the current medicine's own name line
  let hint = null;         // drug named by a stray "Commonly known as" line, for the directions that follow it
  let under = null;        // the medicine that misfit directions were found under
  const records = [];
  const detach = () => { current = null; afterName = false; };
  const addRecord = (fields, idx) => {
    const parsed = fields.name ? parseLine(fields.name) || {} : {};
    const record = { name: "", sig: [], extras: [], cells: [], section, label, notTaking: false, orphan: false, moved: false, reanchored: false, idx, drugId: parsed.drugId || null, complete: !!parsed.frequencyCode, ...fields };
    records.push(record);
    return record;
  };
  let nameRun = [];       // v114: names listed one after another with no directions between them
  const attach = (line) => {
    // Directions arriving after several bare names could belong to any of them. If set-aside directions are later
    // matched into that run, the whole run is marked for checking (see give()).
    if (nameRun.length > 1 && nameRun.includes(current)) { const run = nameRun.slice(); for (const record of run) record.run = run; }
    nameRun = [];
    current.sig.push(line);
    if (current.reanchored) current.moved = true;
    afterName = false;
  };
  const sourceLines = epicSplitLines(raw);
  // v114: the same photo misread fixes ("1.000 mg", "dally") on every path, so one paste cannot read two ways.
  const lines = sourceLines.map((l) => (/\t/.test(l) ? l.replace(/\u00a0/g, " ").trim() : epicFixSigOcr(epicTrimLine(l.replace(/\u00a0/g, " ")))));
  out.dropped += lines.filter((l, i) => !l && sourceLines[i].trim()).length;
  const looksLikeName = (line, idx) => {
    if (!line || EPIC_SIG_START_RE.test(line) || EPIC_KIT_RE.test(line)) return false;
    // v100: a known drug starts a new medicine even when the whole order is on one line ("Lisinopril 10 mg daily").
    if ((parseLine(line) || {}).drugId) return true;
    // v104: an unknown product written with its own dose ("Calcium 600 mg daily", "St. John's wort 300 mg daily") is its own medicine, not more directions for the one above.
    if (/^[A-Z][A-Za-z'.-]+(?:\s+[A-Za-z'.-]+){0,3}\s+\d[\d,.]*\s*(?:mg|mcg|g|units?|meq|ml|%)(?![A-Za-z])/.test(line) && !/^(?:max|maximum|total|dose|do|then|start|stop|until|for|take|give|each|every|use|inject|apply|inhale|instill|place|dissolve|chew|hold|if|may|not|no|daily|patient|last|next|after|before|with|on|in|at|change|increase|decrease|reduce|resume|continue)\b/i.test(line)) return true;
    if (line.length > 70 || !/[A-Za-z]{3}/.test(line) || /[.:;]$/.test(line) || /\b(?:by mouth|every|daily|as needed|times a day)\b/i.test(line)) return false;
    // v102: a row the screen marks as a medicine (Reordered, Taking buttons) is kept even when its name cannot be read, so it shows up to be checked.
    if (EPIC_ROW_MARK_RE.test(sourceLines[idx] || "") && EPIC_FORM_RE.test(line) && /^[A-Za-z]/.test(line)) return true;
    // An unknown product counts as a medication when Epic's next line is its "Commonly known as", generic name, kit note, or sig.
    const next = lines.slice(idx + 1).find((l) => l && !EPIC_GRID_CELL_RE.test(l) && !EPIC_STRAY_CELL_RE.test(l));
    return !!next && (/^(?:commonly known as|generic drug):/i.test(next) || EPIC_KIT_RE.test(next) || EPIC_SIG_START_RE.test(next) || EPIC_BARE_SIG_RE.test(next));
  };
  for (let idx = 0; idx < lines.length; idx += 1) {
    let line = lines[idx];
    if (!line) continue;
    if (/\t/.test(line)) {
      // Medication table row: name, sig, and other cells (last dose, taking status).
      const cells = line.split("\t").map((cell) => cell.trim());
      if (/^(?:medication|name|drug)$/i.test(cells[0]) || !cells[0]) { out.dropped += 1; if (cells[0]) dropLine(cells[0]); continue; }
      // v104: "Patient not taking: reported 12/1" and "Not Taking: patient choice" count too; a Discontinued/Stopped status cell sets the row aside.
      const notTaking = cells.slice(2).some((cell) => /^(?:patient\s+)?not taking\b/i.test(cell));
      const discontinued = cells.slice(2).some((cell) => /^(?:discontinued|stopped)\b/i.test(cell));
      const differently = cells.slice(2).some((cell) => /taking differently/i.test(cell));
      addRecord({ name: cells[0], sig: EPIC_SIG_START_RE.test(cells[1] || "") ? [cells[1]] : [], extras: differently ? ["[patient taking differently]"] : [], notTaking, complete: true, ...(discontinued ? { label: "stop" } : {}) }, idx);
      label = "";
      detach();
      continue;
    }
    // A sig that wraps onto a second line ("... by mouth at" / "bedtime") stays with its sig.
    // v114: a line with its own strength and form ("mavacamten (CAMZYOS) 5 mg capsule") is a new medicine, never wrapped directions.
    const ownProduct = /\d\s*(?:mg|mcg|g|units?|meq)\b.*\b(?:tab|tabs|tablet|cap|caps|capsule|soln|solution|inj|injection|pen|patch|cream|drops?)\b|\([A-Z][A-Z -]{2,}\)/.test(line) && !EPIC_SIG_START_RE.test(line);
    if (!ownProduct && current && current.sig.length && /^[a-z]/.test(line) && /[A-Za-z]{3}|\d|\b(?:hs|am|pm)\b/.test(line) && !/[.!?]$/.test(current.sig[current.sig.length - 1]) && !EPIC_SIG_START_RE.test(line) && !EPIC_STRAY_CELL_RE.test(line) && !(parseLine(line) || {}).drugId) { attach(line); continue; }
    if (EPIC_NOISE_RE.test(line) || EPIC_PTA_NOISE_RE.test(line) || EPIC_PATIENT_LINE_RE.test(line) || EPIC_GRID_CELL_RE.test(line) || EPIC_STRAY_CELL_RE.test(line)) {
      if (EPIC_PAGE_BREAK_RE.test(line) || EPIC_PATIENT_LINE_RE.test(line)) detach();
      else if (current && EPIC_GRID_CELL_RE.test(line)) { current.cells.push(line); afterName = false; }
      else dropLine(line);
      out.dropped += 1;
      continue;
    }
    const start = line.match(/^start taking on:\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/i);
    if (start) { if (current) current.extras.push(`start ${start[1]}`); continue; }
    const end = line.match(/^(?:stop|end) taking on:\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/i);
    if (end) { if (current) current.extras.push(`until ${end[1]}`); continue; }
    if (epicIsSection(line)) {
      line = line.replace(/0/g, "O");
      detach();
      hint = null;
      section = /^stop|stopped|^discontinued|^ceased|(?:to stop|discontinued|stopped):?$/i.test(line) ? "stop" : /^start|new/i.test(line) ? "start" : /^change|changed/i.test(line) ? "change" : "continue";
      out.dropped += 1;
      dropLine(line);
      continue;
    }
    // START / CHANGE / STOP labels, alone or in front of the drug name.
    const lab = line.match(EPIC_LABEL_RE);
    if (lab && (line.length === lab[0].length || looksLikeName(line.slice(lab[0].length), idx))) {
      const kind = /^stop|discontinue/i.test(lab[1]) ? "stop" : /^change/i.test(lab[1]) ? "change" : /^start|new/i.test(lab[1]) ? "start" : "";
      // The START or CHANGE arrow printed beside a medicine can be read after its name: it is that medicine's own label.
      if (line.length === lab[0].length && kind !== "stop" && current && !current.orphan && !current.sig.length && !current.complete) { out.dropped += 1; dropLine(line); continue; }
      detach();
      label = kind;
      line = line.slice(lab[0].length).trim();
      out.dropped += line ? 0 : 1;
      if (!line) { dropLine(lines[idx]); continue; }
    }
    // A label the photo garbled ("STARI", "CHAI"): one short all-capitals word that is not a drug or a sig abbreviation.
    if (/^(?=.*[A-Z])[A-Z0-9]{2,6}$/.test(line) && !/^(?:PRN|BID|TID|QID|QHS|QAM|QPM|QD|QOD|HS|AC|PC|PO|IV|IM|SL|PR|NPO)$/.test(line) && !(parseLine(line) || {}).drugId) { out.dropped += 1; dropLine(line); continue; }
    if (EPIC_KIT_RE.test(line)) {
      if (current && !current.extras.includes("[hospice comfort kit]")) current.extras.push("[hospice comfort kit]");
      const restLine = line.replace(EPIC_KIT_RE, "").trim();
      if (!/[A-Za-z0-9]/.test(restLine)) continue;
      line = restLine;
    }
    // "Commonly known as: BRAND". Straight after a name line it is that medicine's own. Anywhere else it tells whose lines come next.
    const known = line.match(/^commonly known as:\s*(.+)$/i);
    if (known) {
      out.dropped += 1;
      const brand = parseLine(known[1]) || {};
      if (current && afterName) {
        // A name the photo misread, with a readable brand: use the known drug's name and keep the strength.
        if (brand.drugId && (!current.drugId || (brand.drugId !== current.drugId && /-/.test(brand.drugId) && brand.drugId.includes(current.drugId.split("-")[0])))) {
          const tail = current.name.match(/\s\d.*$/);
          current.name = `${brand.label}${tail ? tail[0] : ""}`;
          current.drugId = brand.drugId;
        }
        continue;
      }
      if (!brand.drugId || (current && current.drugId === brand.drugId)) continue;
      const owner = [...records].reverse().find((record) => !record.orphan && record.drugId === brand.drugId);
      if (owner) { current = owner; owner.reanchored = true; afterName = false; hint = null; }
      else { detach(); hint = brand.drugId; }
      continue;
    }
    if (EPIC_DROP_RE.test(line) || /^[A-Z][A-Za-z.'-]+,? [A-Z][A-Za-z.'-]+,? (?:MD|DO|NP|PA|PA-C|RN|PharmD|CNP|APRN)\b/.test(line)) { out.dropped += 1; if (!/^commonly known as/i.test(line)) dropLine(line); continue; }
    if (current && !current.orphan && EPIC_ORDER_LINE_RE.test(line)) {
      // Inpatient order format: "25 mg, Oral, 2 times daily". Build the line from the drug name and this.
      const name = epicName(current.name);
      current.name = `${name} ${epicOrderLine(line, current.name)}`;
      current.sig = [];
      current.complete = true;
      afterName = false;
      continue;
    }
    if (EPIC_SIG_START_RE.test(line)) {
      if (current) {
        const norm = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
        const repeat = current.sig.some((have) => norm(have).startsWith(norm(line)) || norm(line).startsWith(norm(have)));
        const had = epicRouteGroup(current.sig.join(" "));
        const now = epicRouteGroup(line);
        // A tablet count under an injectable, or the like: these directions are another medicine's.
        const misfit = !current.orphan && !current.sig.length && epicFitScore(current, { sig: [line], cells: [] }) < 0;
        // v114: a second, different set of directions with its own dose is another medicine's (unless it is a taper step).
        const second = !current.orphan && current.sig.length && !repeat && /\d|\b(?:one|two|half)\b/i.test(line)
          && !/\b(?:then|taper|for \d+ days?|days? \d|weeks?|after|until)\b/i.test(`${current.sig[current.sig.length - 1]} ${line}`);
        if (!misfit && !second && (!current.sig.length || repeat || !had || !now || had === now)) { attach(line); continue; }
        if (misfit || second) under = current;
      }
      // Directions with no medicine above them, or that do not fit the medicine above: set aside.
      current = addRecord({ orphan: true, sig: [line], drugHint: hint, under }, idx);
      under = null;
      hint = null;
      afterName = false;
      continue;
    }
    if (looksLikeName(line, idx)) {
      const bare = current && !current.orphan && !current.sig.length && !current.complete && afterName;
      current = addRecord({ name: epicResolveName(line) }, idx);
      nameRun = bare ? [...(nameRun.length ? nameRun : [records[records.length - 2]]), current] : [current];
      label = "";
      hint = null;
      afterName = true;
      continue;
    }
    if (ownProduct) {
      current = addRecord({ name: epicResolveName(line) }, idx);
      label = "";
      hint = null;
      afterName = true;
      continue;
    }
    if (current && current.sig.length && /[A-Za-z]{3}|\d/.test(line)) { attach(line); continue; }
    // Directions written without a leading verb ("½ tablet by mouth twice daily") still belong to the medicine above them.
    if (current && /\b(?:by mouth|daily|every|times (?:a day|daily)|twice|nightly|bedtime|as needed|weekly|bid|tid|qid|q\d+h|prn)\b/i.test(line)) { attach(line); continue; }
    out.dropped += 1;
    dropLine(line);
  }

  // Match set-aside directions to medicines that ended up with none: best fit first.
  const waiting = (record) => !record.orphan && !record.sig.length && !record.complete && !/\b(?:as directed|as needed|prn)\b/i.test(record.name);
  const give = (orphan, record) => {
    record.sig = orphan.sig;
    for (const extra of orphan.extras) if (!record.extras.includes(extra)) record.extras.push(extra);
    record.moved = true;
    if (record.run) for (const other of record.run) other.moved = true;
    orphan.used = true;
  };
  const loose = () => records.filter((record) => record.orphan && !record.used);
  for (;;) {
    const pairs = [];
    for (const orphan of loose()) {
      for (const record of records.filter(waiting)) {
        const score = orphan.drugHint && orphan.drugHint === record.drugId ? 10 : epicFitScore(record, orphan);
        if (score > 0) pairs.push({ orphan, record, score, gap: Math.abs(record.idx - orphan.idx) });
      }
    }
    if (!pairs.length) break;
    pairs.sort((a, b) => b.score - a.score || a.gap - b.gap);
    give(pairs[0].orphan, pairs[0].record);
  }
  // Directions that looked wrong for the medicine right above them, with nowhere better to go, stay with it (and are marked to check).
  for (const orphan of loose()) if (orphan.under && waiting(orphan.under)) give(orphan, orphan.under);
  // One medicine without directions and one set of directions without a medicine: they belong together.
  if (loose().length === 1 && records.filter(waiting).length === 1 && epicFitScore(records.filter(waiting)[0], loose()[0]) === 0) give(loose()[0], records.filter(waiting)[0]);

  for (const record of records.sort((a, b) => a.idx - b.idx)) {
    if (record.orphan && record.used) continue;
    const sigText = epicDedupeSig(record.sig);
    if (record.orphan) {
      // Directions that fit no medicine are shown on their own line to be sorted out by hand, unless they are only boilerplate.
      if (!(parseLine(sigText) || {}).frequencyCode && !/\d|\bhalf\b/i.test(sigText)) { out.dropped += 1; dropLine(sigText); continue; }
      const loose = [sigText, ...record.extras].filter(Boolean).join(" ");
      if (record.section === "stop" || record.label === "stop") out.stopped.push(loose);
      else { out.lines.push(loose); out.check.push(loose); }
      continue;
    }
    const entry = epicEntry(record.name, sigText ? [sigText] : [], record.extras);
    if (record.section === "stop" || record.label === "stop") { out.stopped.push(entry); continue; }
    const shown = record.notTaking ? `${entry} [patient not taking]` : entry;
    out.lines.push(shown);
    if (record.notTaking) out.notTaking.push(entry);
    if (record.moved || (columns && columns.byOrder)) out.check.push(shown);
  }
  return out;
}

/* TCP workflow fields (v80): discharge status, how the home list was verified,
   consult-note stops, and vaccine review. Empty by default so old saves and examples are unchanged. */
const PTA_SOURCES = { pharmacist: "pharmacist", ed_md: "ED physician", hospitalist: "hospitalist", nurse: "nurse", not_documented: "not documented" };

function normWorkflow(w = {}) {
  w = w || {};
  return {
    dcStatus: w.dcStatus === "discharged" ? "discharged" : w.dcStatus === "admitted" ? "admitted" : "",
    ptaSource: PTA_SOURCES[w.ptaSource] ? w.ptaSource : "",
    fillsChecked: !!w.fillsChecked,
    patientInterviewed: !!w.patientInterviewed,
    consultNotesRead: !!w.consultNotesRead,
    vaccinesReviewed: !!w.vaccinesReviewed,
    vaccinesDue: String(w.vaccinesDue || "").trim(),
    consultStops: String(w.consultStops || "").trim(),
    tsl: ["high", "medium", "low"].includes(w.tsl) ? w.tsl : "",
    readmit30: !!w.readmit30,
    excluded: !!w.excluded,
  };
}

function workflowNoteLines(w) {
  w = normWorkflow(w);
  const lines = [];
  if (w.dcStatus) lines.push(`Discharge status: ${w.dcStatus === "discharged" ? "already discharged; recommendations are for the PCP or SNF physician" : "still admitted; recommendations sent to the discharging hospitalist"}`);
  const checked = [
    w.ptaSource ? `PTA list reconciled by ${PTA_SOURCES[w.ptaSource]}` : "",
    w.fillsChecked ? "fill history checked (last fill, days' supply, outside fills)" : "",
    w.patientInterviewed ? "patient or family interviewed" : "",
    w.consultNotesRead ? "consult notes reviewed" : "",
  ].filter(Boolean);
  if (checked.length) lines.push(`Sources reviewed: ${checked.join("; ")}`);
  if (w.vaccinesReviewed || w.vaccinesDue) lines.push(`Vaccines: ${w.vaccinesDue ? `due or recommended: ${w.vaccinesDue}` : "reviewed, up to date"}`);
  return lines;
}

function applyWorkflowRules({ add, patient, pta, dc }) {
  const w = normWorkflow(patient.workflow);
  for (const line of w.consultStops.split(/\n+/).map((item) => item.trim()).filter(Boolean)) {
    const stopped = parseLine(line);
    if (!stopped || !stopped.drugId) continue;
    const word = (med) => String(med.label || "").toLowerCase().split(/[\s/]/)[0];
    const still = dc.find((med) => med.drugId === stopped.drugId) || dc.find((med) => word(med) && word(med) === word(stopped));
    if (!still) continue;
    add({
      ruleId: "consult-stop",
      key: still.drugId,
      category: "Commission",
      severity: "high",
      drug: lineLabel(still),
      title: `Consult note says stop ${stopped.label.toLowerCase()}, and it is still on the discharge list`,
      why: `You recorded that a consultant stopped ${stopped.label} ("${line}"). ${lineLabel(still)} is still on the discharge list.`,
      recommendation: `Recommend removing ${stopped.label} from the AVS, and cite the consult note in the message.`,
      basis: "TCP guide step 3: read consult notes, not only hospitalist notes; specialists often say what to stop. Commission: a drug a consultant stopped. Training example: cardiology stopped carvedilol when sotalol started.",
      rank: 0,
    });
  }
  const weakSource = ["ed_md", "nurse", "not_documented"].includes(w.ptaSource);
  if (weakSource && pta.length && !w.fillsChecked && !w.patientInterviewed) {
    add({
      ruleId: "pta-unverified",
      key: "pta",
      category: "Reconciliation",
      severity: "moderate",
      drug: "Prior-to-admission list",
      title: "Home list was not reconciled by a pharmacist and has not been verified",
      why: `The PTA list was reconciled by ${PTA_SOURCES[w.ptaSource]}, and neither fill history nor a patient or family interview is marked as checked. Every omission and dose-change flag here depends on that list being right.`,
      recommendation: "Check the last fill, days' supply, and outside fills. If it is still unclear, call the room (try twice) or ask the family, then use dispense reports.",
      basis: "TCP guide step 4: verify the PTA list. Who reconciled it, pharmacist or ED MD? Check fills, days' supply, outside fills, and 'patient not taking'.",
      rank: 2,
    });
  }
}

/* Guideline starts that should wait: AKI this admission, high potassium, or a transplant team managing therapy.
   Also drop guideline cards that repeat a safety flag already raised. */
const V80_RAS_STARTS = new Set(["guide-ckd-ras", "guide-dm-ace", "guide-cad-ras", "guide-hf-ras", "guide-htn-compelling", "guide-htn-ckd-lowalb", "guide-dm-finerenone"]);
const V80_SGLT_STARTS = new Set(["guide-ckd-sglt2", "guide-hf-sglt2", "guide-hf-sglt2-agent"]);
const V80_MRA_STARTS = new Set(["guide-hf-mra", "guide-dm-finerenone"]);

function tidyV80Flags(flags, patient) {
  const aki = problemOn(patient, "aki");
  const kHigh = patient.k != null && patient.k > 5.0;
  const transplant = problemOn(patient, "transplant");
  const deferred = [];
  for (let i = flags.length - 1; i >= 0; i -= 1) {
    const flag = flags[i];
    const ras = V80_RAS_STARTS.has(flag.ruleId);
    const sglt = V80_SGLT_STARTS.has(flag.ruleId);
    const mra = V80_MRA_STARTS.has(flag.ruleId);
    let reason = "";
    if (aki && (ras || sglt || mra)) reason = "AKI this admission";
    else if (kHigh && (ras || mra)) reason = `potassium ${patient.k}`;
    if (reason) {
      deferred.push(`${flag.drug || flag.title} (${reason})`);
      flags.splice(i, 1);
      continue;
    }
    if (transplant && (ras || sglt)) {
      flag.severity = "info";
      flag.recommendation = `${flag.recommendation} Transplant patient: defer the start to the transplant team.`;
    }
    if (flag.ruleId === "guide-htn-dual" && flags.some((other) => other.ruleId === "ddi-arni-ras")) { flags.splice(i, 1); continue; }
    if (flag.ruleId === "omission" && /^(?:ibuprofen|naproxen|meloxicam|diclofenac|celecoxib|indomethacin|ketorolac|nabumetone|etodolac)$/.test(String(flag.key || "")) && (problemOn(patient, "gib") || problemOn(patient, "aki") || problemOn(patient, "hf"))) {
      flag.severity = "info";
      flag.title = `${flag.drug.split(" ")[0]} was stopped; that fits the ${problemOn(patient, "gib") ? "GI bleed" : problemOn(patient, "aki") ? "AKI" : "heart failure"}`;
      flag.recommendation = "Document the stop as intentional so it is not restarted, and give a safer pain plan (acetaminophen, topical NSAID if appropriate).";
      continue;
    }
    if (flag.ruleId === "renal-metformin" && !/^Stop/.test(flag.title) && flags.some((other) => other.ruleId === "metformin-aki")) flags.splice(i, 1);
  }
  if (deferred.length) {
    flags.push({
      id: "guide-deferred|v80",
      ruleId: "guide-deferred",
      key: "v80",
      category: "Guideline gap",
      categories: ["Guideline gap"],
      severity: "info",
      drug: "Deferred guideline starts",
      title: "Some guideline starts were held back",
      why: `Not suggested now: ${[...new Set(deferred)].join("; ")}. Starting these drugs at discharge is unsafe while kidney function or potassium is unstable.`,
      recommendation: "Put them in the note for the PCP to revisit once labs are stable.",
      basis: "KDIGO 2024 and 2022 AHA/ACC/HFSA: start or uptitrate RAS inhibitors, MRAs, and SGLT2 inhibitors once kidney function and potassium are stable.",
      calc: null, suggestedSig: "", brief: "", hideMd: true, forceMd: false, stopKey: "", actionType: "", rank: 9,
    });
  }
}

function activeHospital(row) {
  return (row.hospList || []).filter((m) => !m.held && !m.unparsed);
}

function formularySwitch(row) {
  const meds = (row.ptaList || []).concat(row.hospList || [], row.dcList || []).filter((m) => !m.unparsed);
  const keys = new Set(meds.map((m) => m.switch).filter(Boolean));
  if (keys.size !== 1) return false;
  const key = [...keys][0];
  if (["statin", "ppi", "p2y12", "sglt2", "basal_insulin", "bolus_insulin"].includes(key)) return true;
  if (key === "ras") return !meds.some((m) => hasClass(m, "arni"));
  return false;
}

function commissionBits(med, row) {
  const hospMed = (row.hospList || []).find((m) => m.drugId && m.drugId === med.drugId && !m.held) || null;
  const bits = [];
  if (med.drugId === "heparin" && (med.route === "subcut" || (med.strengthValue != null && med.strengthValue <= 7500))) {
    bits.push("subcutaneous heparin VTE prophylaxis");
  }
  if (["enoxaparin", "dalteparin", "fondaparinux"].includes(med.drugId) && (med.strengthValue === 30 || med.strengthValue === 40)) {
    bits.push("injectable anticoagulant prophylaxis");
  }
  if (med.slidingScale) bits.push("insulin sliding scale");
  if (med.route === "iv") bits.push("still IV, not converted to PO");
  const comfort = ["melatonin", "ondansetron"].includes(med.drugId)
    || (hasClass(med, "opioid") && med.prn && (med.route === "iv" || (hospMed && hospMed.route === "iv")));
  if (comfort) bits.push("inpatient PRN comfort medicine");
  return bits;
}

function addThreeWay(add, ctx) {
  const { rows, patient, crcl, chf } = ctx;
  for (const row of rows) {
    if (row.status === "switched" && formularySwitch(row) && row.ptaList.length && row.dcList.length) {
      const home = row.ptaList.map(lineLabel).join("; ");
      const mid = row.hospList.map(lineLabel).join("; ");
      const now = row.dcList.map(lineLabel).join("; ");
      add({
        ruleId: "three-interchange",
        key: row.dcList.map((m) => m.drugId || m.label).join("+"),
        category: "Commission",
        severity: "moderate",
        drug: now,
        title: "Formulary interchange carried to discharge",
        why: `Home ${home} was replaced${mid ? ` in the hospital by ${mid}` : ""} and ${now} is on the discharge list.`,
        recommendation: `Suggest reverting to the home drug (${row.ptaList.map((m) => m.label).join(", ")}) unless the switch was intended.`,
        basis: "Med-rec navigator: a same-class formulary interchange (losartan to valsartan, pantoprazole to omeprazole, or a home statin to the formulary statin) should return to the home drug at discharge unless a prescriber meant to change it.",
      });
    }

    if ((row.status === "continued" || row.status === "changed") && row.ptaList.length && row.dcList.length && !activeHospital(row).length) {
      const med = row.ptaList[0];
      const held = (row.hospList || []).some((m) => m.held);
      add({
        ruleId: "three-resume-confirm",
        key: med.drugId || med.label,
        category: "Omission",
        severity: "moderate",
        drug: lineLabel(row.dcList[0]),
        title: "Confirm it's intended to resume",
        why: `${lineLabel(med)} is on the discharge list but was ${held ? "held" : "not given"} in the hospital, and the order does not say why it should restart.`,
        recommendation: "Confirm the prescriber wants the home medicine resumed. If the hold should continue, take it off the discharge list and write the reason.",
        basis: "Three-way reconciliation: a home medicine that was absent from the hospital course, with no hold reason, needs an explicit resume.",
      });
    }

    if (!row.ptaList.length && activeHospital(row).length) {
      for (const med of row.dcList.filter((m) => !m.unparsed)) {
        const bits = commissionBits(med, row);
        if (!bits.length) continue;
        const warfarinBridge = med.drugId === "enoxaparin" || med.drugId === "heparin" || med.drugId === "dalteparin";
        const withWarfarin = rows.some((item) => (item.dcList || []).some((medOnDc) => medOnDc.drugId === "warfarin"));
        if (warfarinBridge && withWarfarin) continue;
        add({
          ruleId: "three-commission",
          key: med.drugId || med.label,
          category: "Commission",
          severity: "moderate",
          drug: lineLabel(med),
          title: `Likely commission: ${bits.join("; ")}`,
          why: `${lineLabel(med)} was not a home medicine. It was on the hospital list and it is still on the discharge list (${bits.join("; ")}).`,
          recommendation: "Stop it at discharge unless a prescriber has an outpatient indication and, when the course is finite, a stop date.",
          basis: "Med-rec navigator: inpatient-only therapy carried forward — VTE prophylaxis, insulin sliding scale, IV medicines that were not converted, and PRN comfort medicines — is usually a commission.",
        });
      }
    }

    if (chf && row.status === "new" && !row.ptaList.length && activeHospital(row).length && row.dcList[0]) {
      const med = row.dcList[0];
      const pillar = ["evidence_bb", "sglt2", "mra", "arni", "acei", "arb"].some((name) => hasClass(med, name));
      if (pillar) {
        add({
          ruleId: "three-gdmt",
          key: med.drugId || med.label,
          category: "Optimization",
          severity: "info",
          drug: lineLabel(med),
          title: `${med.label} was started in the hospital`,
          why: `${lineLabel(med)} is new compared with home, it was ordered during the stay, and it is a heart-failure GDMT class.`,
          recommendation: `START ${med.label} and write the heart-failure indication, unless blood pressure, potassium, or renal function says to hold it.`,
          basis: "TCP heart-failure check: hospital-started GDMT (evidence-based beta blocker, ACE inhibitor/ARB/ARNI, MRA, or SGLT2) that is new on discharge should continue with the reason documented.",
        });
      }
    }

    for (const med of row.dcList.filter((m) => !m.unparsed)) {
      if (!hasClass(med, "antibiotic") && !hasClass(med, "steroid")) continue;
      const hospMed = (row.hospList || []).find((m) => m.drugId === med.drugId && !m.held);
      if (!hospMed) continue;
      const start = toIsoDate(hospMed.calendarStart || med.calendarStart);
      if (!start || !patient.dischargeDate) continue;
      const planned = hospMed.durationDays || med.durationDays;
      if (planned) {
        const course = computeCourse({ start, durationDays: planned, discharge: patient.dischargeDate });
        if (!course.ok) continue;
        const given = course.days - (course.remaining == null ? 0 : course.remaining);
        const restarts = med.durationDays && course.remaining != null && med.durationDays !== course.remaining && !med.calendarEnd;
        if (!med.calendarEnd || restarts) {
          add({
            ruleId: "three-course",
            key: med.drugId || med.label,
            category: "Duration",
            severity: "moderate",
            drug: lineLabel(med),
            title: `${med.label} needs a stop date that counts inpatient days`,
            why: `Inpatient start ${course.startDisplay}. ${given} day${given === 1 ? "" : "s"} already given by discharge. A ${course.days}-day course ends ${course.endDisplay}. ${course.remaining} day${course.remaining === 1 ? "" : "s"} remain. ${restarts ? `The discharge line says ${med.durationDays} days, which restarts the clock.` : "No calendar stop date is on the discharge line."}`,
            recommendation: `Write the stop date as ${course.endDisplay}. Do not start a new ${med.durationDays || course.days}-day clock at discharge.`,
            basis: "TCP duration check: antibiotic and steroid courses count the inpatient days already given. Day 1 is the inpatient start date.",
            calc: { days: course.days, remaining: course.remaining, end: course.end, start },
          });
        }
      } else if (!med.calendarEnd) {
        const given = diffDays(start, patient.dischargeDate);
        if (given == null || given < 0) continue;
        add({
          ruleId: "three-course",
          key: med.drugId || med.label,
          category: "Duration",
          severity: "moderate",
          drug: lineLabel(med),
          title: `${med.label} needs a stop date that counts inpatient days`,
          why: `Started in the hospital on ${start}. ${given} inpatient day${given === 1 ? "" : "s"} already given by ${patient.dischargeDate}. The discharge line has no calendar stop date.`,
          recommendation: "Write the remaining duration and the last dose date. Do not restart the clock at discharge.",
          basis: "TCP duration check: antibiotic and steroid courses count the inpatient days already given. Day 1 is the inpatient start date.",
          calc: { given, start },
        });
      }
    }
  }
}

/**
 * Plain-text outputs a pharmacist can paste into a message or a note.
 * Dismissed flags drop out. Custom findings are included.
 */




const ALLERGY_LABELS = {
  penicillin: "Penicillin",
  cephalosporin: "Cephalosporin",
  sulfonamide_abx: "Sulfonamide antibiotic",
  sulfa_vague: "Sulfa, unspecified",
  nsaid: "NSAID",
  aspirin: "Aspirin",
  opioid: "Opioid",
  acei: "ACE inhibitor",
  quinolone: "Quinolone",
  macrolide: "Macrolide",
  tetracycline: "Tetracycline",
  vancomycin: "Vancomycin",
  clindamycin: "Clindamycin",
  codeine: "Codeine",
  morphine: "Morphine",
  contrast: "Iodinated contrast",
  latex: "Latex",
  anticonvulsant: "Anticonvulsant",
  statin: "Statin",
  heparin: "Heparin",
  anesthetic: "Local anesthetic",
  trimethoprim: "Trimethoprim",
};

function cleanAllergyLine(line) {
  return String(line || "")
    .replace(/^(?:nkda|nka|no known drug allergies?|no known allergies?)\b[:\s,.-]*/i, "")
    .replace(/^[\s:;,.–—-]+/, "")
    .trim();
}

function allergyTokens(text) {
  return String(text || "").split(/\n+|[,;·]+/).map((line) => cleanAllergyLine(line)).filter((line) => line && !/^nkda$/i.test(line));
}

function allergenKey(entry) {
  return String(entry || "").split(/\s+-\s+|\s*\(/)[0].trim().toLowerCase();
}

function allergyKeys(entry) {
  const keys = new Set();
  const primary = allergenKey(entry);
  if (primary) keys.add(primary);
  primary.split(",").map((part) => part.trim()).filter(Boolean).forEach((part) => keys.add(part));
  for (const id of allergyIdsFromText(entry)) {
    keys.add(id);
    const label = ALLERGY_LABELS[id];
    if (label) keys.add(label.toLowerCase());
  }
  return keys;
}

function allergyReaction(entry) {
  return /\s-\s|\(/.test(String(entry || ""));
}

function allergyListText(patient = {}, options = {}) {
  const classes = Array.isArray(patient.allergyClasses) ? patient.allergyClasses : [];
  const dropOpioid = classes.includes("opioid") && (classes.includes("codeine") || classes.includes("morphine"));
  const names = classes.filter((id) => !(dropOpioid && id === "opioid")).map((id) => ALLERGY_LABELS[id] || id);
  const noteSource = patient.allergyNotes != null ? patient.allergyNotes : patient.allergiesText;
  const noted = allergyTokens(noteSource).filter((line) => documentedAllergyLine(line) || allergyIdsFromText(line).size > 0);
  const items = [];
  const findKey = (entry) => items.find((item) => [...allergyKeys(entry)].some((key) => item.keys.has(key)));
  const add = (text, fromClass) => {
    const entry = String(text || "").trim();
    if (!entry) return;
    const keys = allergyKeys(entry);
    const reaction = allergyReaction(entry);
    const existing = findKey(entry);
    if (!existing) {
      items.push({ text: entry, keys, reaction, fromClass: !!fromClass && !reaction });
      return;
    }
    if (reaction && !existing.reaction) {
      existing.text = entry;
      existing.reaction = true;
      existing.fromClass = false;
      keys.forEach((key) => existing.keys.add(key));
    } else if (!reaction && !existing.reaction && /[A-Z]/.test(entry) && !/[A-Z]/.test(existing.text)) {
      existing.text = entry;
    }
  };
  names.forEach((name) => add(name, true));
  allergyTokens(patient.allergyOther).forEach((line) => add(line, false));
  noted.forEach((line) => add(line, false));
  const onlyNkda = !items.length && (/^nkda$/i.test(String(noteSource || "").trim()) || patient.nkda);
  if (onlyNkda) return "NKDA";
  const classBits = items.filter((item) => item.fromClass).map((item) => item.text);
  const rest = items.filter((item) => !item.fromClass).map((item) => item.text);
  return [classBits.join(", "), rest.join(" · ")].filter(Boolean).join(" · ");
}

function allergyNoteLine(patient = {}) {
  const text = allergyListText(patient, { includeNotes: false });
  return text ? `Allergies: ${text}` : "Allergies not documented";
}

function heartFailureNoteLine(result) {
  const patient = (result && result.patient) || {};
  if (patient.hfGapReview === false) return "Heart failure: no";
  const on = !!(result && result.chf);
  const reduced = !!(result && result.hfref);
  return `Heart failure: ${on ? "yes" : "no"}${reduced ? " (HFrEF, EF < 40%)" : ""}`;
}

function selectFlags(result, opts = {}) {
  const dismissed = new Set(opts.dismissedIds || []);
  const custom = opts.custom || [];
  let flags = (result.flags || []).filter((f) => !dismissed.has(f.id));
  for (const extra of custom) {
    if (!extra || dismissed.has(extra.id)) continue;
    flags.push({
      id: extra.id || `custom|${extra.title || "finding"}`,
      ruleId: extra.ruleId || "custom",
      category: extra.category || "Unclear sig",
      categories: extra.categories || [extra.category || "Unclear sig"],
      severity: extra.severity || "moderate",
      drug: extra.drug || "",
      title: extra.title || extra.why || "Custom finding",
      why: extra.why || extra.title || "",
      recommendation: extra.recommendation || "",
      basis: extra.basis || "Added by the pharmacist during this review.",
      rank: 4,
    });
  }
  if (!opts.includeInfo) flags = flags.filter((f) => f.severity !== "info");
  return sortFlags(flags);
}

function crclLine(result) {
  const { crcl, crclCalc, patient } = result;
  if (crcl == null && !crclCalc) return "CrCl: not calculated (need age, sex, weight in kg, and SCr, or type a value).";
  const bits = [];
  if (crcl != null) bits.push(`CrCl used for checks: ${crcl} mL/min`);
  if (crclCalc) {
    const edited = patient.crclOverride != null && patient.crclOverride !== crclCalc.rounded;
    bits.push(`${edited ? "Cockcroft-Gault from the entries" : "Cockcroft-Gault"}: ${crclCalc.rounded} mL/min ${crclCalc.formula} = ${crclCalc.exact.toFixed(1)}`);
  }
  bits.push("Not an eGFR. Weight is used as entered.");
  return bits.join(". ") + ".";
}

function labsLine(result) {
  const p = result.patient;
  const parts = [];
  if (p.scr != null) parts.push(`SCr ${p.scr} mg/dL`);
  parts.push(crclLine(result));
  parts.push(p.k != null ? `K ${p.k} mEq/L` : "K not entered");
  parts.push(p.inr != null ? `INR ${p.inr}` : "INR not entered");
  parts.push(p.ef != null ? `EF ${p.ef}%` : "EF not entered");
  if (p.sbp != null) parts.push(`BP ${p.sbp}${p.dbp != null ? "/" + p.dbp : ""}`);
  if (p.childPugh) parts.push(`Child-Pugh ${p.childPugh}`);
  return parts.join("; ");
}

function formatMdMessage(result, opts = {}) {
  const flags = selectFlags(result, { includeInfo: false, ...opts, includeInfo: opts.includeInfo === true });
  const lines = [];
  lines.push("TCP pharmacy review — items to settle before discharge.");
  lines.push("Draft for the discharging provider. The prescriber decides what changes.");
  lines.push("");
  if (!flags.length) {
    lines.push("No open items at moderate or high priority.");
    lines.push("");
    lines.push("Decision-support draft. Not a charted note and not a substitute for judgment.");
    return lines.join("\n");
  }
  flags.forEach((f, i) => {
    const head = f.drug ? `${f.drug} — ${f.title}` : f.title;
    lines.push(`${i + 1}. ${head}`);
    lines.push(`Issue: ${f.why}`);
    lines.push(`Recommendation: ${f.recommendation}`);
    if (f.basis) lines.push(`Basis: ${f.basis}`);
    lines.push("");
  });
  lines.push("Decision-support draft. Not a charted note and not a substitute for judgment.");
  return lines.join("\n");
}

function bulletFlags(flags) {
  if (!flags.length) return "None identified.";
  return flags.map((f) => {
    const head = f.drug ? `${f.drug}: ${f.title}` : f.title;
    const why = /[.!?]$/.test(String(f.why || "").trim()) ? f.why.trim() : `${String(f.why || "").trim()}.`;
    const recommendation = /[.!?]$/.test(String(f.recommendation || "").trim()) ? f.recommendation.trim() : `${String(f.recommendation || "").trim()}.`;
    return `- ${head} — ${why} Recommend: ${recommendation}${f.basis ? ` Basis: ${f.basis}` : ""}`;
  }).join("\n");
}

function formatNote(result, opts = {}) {
  const flags = selectFlags(result, { includeInfo: true, ...opts });
  const p = result.patient;
  const dcCount = (result.dc || []).filter((m) => !m.unparsed).length;
  const ptaCount = (result.pta || []).filter((m) => !m.unparsed).length;
  const hospCount = (result.hosp || []).filter((m) => !m.unparsed).length;
  const lines = [];
  lines.push("TCP DISCHARGE NOTE — medication review draft");
  lines.push("Edit this into the discharge note. This aid does not file the note or mark the patient reviewed.");
  lines.push("");
  lines.push(`Disposition: ${p.disposition === "snf" ? "SNF" : "Home"}`);
  for (const line of workflowNoteLines(p.workflow)) lines.push(line);
  for (const line of tcpScoreNoteLines(p, result)) lines.push(line);
  lines.push(heartFailureNoteLine(result));
  lines.push(`Labs used: ${labsLine(result)}`);
  if (p.allergiesText) lines.push(`Allergies reviewed: ${p.allergiesText}`);
  const problems = p.problemDisplay || displayProblems(p.problems);
  if (problems) lines.push(`Problems reviewed: ${problems.replace(/\s+/g, " ").trim()}`);
  lines.push("");
  lines.push(hospCount
    ? `# meds reviewed: ${dcCount} discharge medication${dcCount === 1 ? "" : "s"} (${ptaCount} prior-to-admission, ${hospCount} hospital)`
    : `# meds reviewed: ${dcCount} discharge medication${dcCount === 1 ? "" : "s"} (${ptaCount} prior-to-admission medication${ptaCount === 1 ? "" : "s"} compared)`);
  lines.push(hospCount
    ? "Review type: Three-way reconciliation (prior-to-admission, hospital course, discharge / AVS)"
    : "Review type: Discharge reconciliation (prior-to-admission list vs discharge / AVS)");
  lines.push("");
  lines.push("Medication Review");
  for (const category of CHECKLIST) {
    const group = flags.filter((f) => (f.categories || [f.category]).includes(category));
    lines.push(`${category}:`);
    lines.push(bulletFlags(group));
    lines.push("");
  }
  const snfFlags = flags.filter((f) => (f.categories || []).includes("SNF requirement") || f.category === "SNF requirement");
  if (p.disposition === "snf" || snfFlags.length) {
    lines.push("SNF order requirements");
    lines.push(snfFlags.length ? bulletFlags(snfFlags) : "Disposition is SNF. No extra SNF-only gaps were flagged beyond the checklist above.");
    lines.push("");
  }
  const opt = flags.filter((f) => f.category === "Optimization" || (f.categories || []).includes("Optimization"));
  lines.push("Therapy optimization");
  lines.push(opt.length ? bulletFlags(opt) : "None identified.");
  lines.push("");
  const gaps = flags.filter((f) => f.category === "Guideline gap");
  const rest = flags.filter((f) => f.category !== "Guideline gap");
  if (gaps.length) {
    lines.push("Guideline gaps (suggestions, not orders)");
    lines.push(bulletFlags(gaps));
    lines.push("");
  }
  lines.push("Recommendations");
  const main = rest.filter((f) => f.severity !== "info");
  const info = rest.filter((f) => f.severity === "info");
  if (!main.length) lines.push("None at moderate or high priority.");
  main.forEach((f, i) => {
    lines.push(`${i + 1}. [${f.category}] ${f.drug ? f.drug + " — " : ""}${f.title}. ${f.recommendation}`);
  });
  if (info.length) {
    lines.push("");
    lines.push("Also noted");
    info.forEach((f) => {
      lines.push(`- ${f.drug ? f.drug + " — " : ""}${f.title}. ${f.recommendation}`);
    });
  }
  lines.push("");
  lines.push("Confirm each discharge medicine still matches a current problem. Vaccines were not checked by this aid.");
  lines.push("Decision-support draft only. Thresholds cited as labeling are usual adult cutoffs — confirm the current label, the indication, and eGFR versus CrCl before you recommend a change.");
  return lines.join("\n");
}

function rowLines(rows) {
  if (!rows.length) return "- None";
  return rows.map((r) => `- ${r.summary || r.ptaList.concat(r.dcList).map(lineLabel).join(" → ")}`).join("\n");
}

function formatSummary(result) {
  const rows = legacyRows(result.rows || [], result.pta, result.threeWay ? result.hosp : [], result.dc);
  const hospCount = (result.hosp || []).filter((m) => !m.unparsed).length;
  const lines = [];
  lines.push("START / CHANGE / CONTINUE / STOP");
  lines.push(hospCount
    ? "Built from the prior-to-admission list, the hospital course, and the discharge list. Confirm before it is used as the patient-facing list."
    : "Built from the prior-to-admission list and the discharge list. Confirm before it is used as the patient-facing list.");
  lines.push("");
  lines.push("START");
  lines.push(rowLines(rows.filter((r) => r.status === "new")));
  lines.push("");
  lines.push("CHANGE");
  const changes = rows.filter((r) => r.status === "changed" || r.status === "switched");
  lines.push(changes.length ? changes.map((r) => `- ${r.status === "switched" ? "Switched. " : ""}${r.summary}`).join("\n") : "- None");
  lines.push("");
  lines.push("CONTINUE");
  lines.push(rowLines(rows.filter((r) => r.status === "continued")));
  lines.push("");
  lines.push("STOP / CLARIFY");
  lines.push("These home medicines are not on the discharge list. This is not an assumed stop.");
  const omitted = rows.filter((r) => r.status === "omitted");
  lines.push(omitted.length ? omitted.map((r) => `- ${r.summary} — confirm resume, hold, or stop`).join("\n") : "- None");
  const inpatient = rows.filter((r) => r.status === "inpatient");
  if (inpatient.length) {
    lines.push("");
    lines.push("HOSPITAL COURSE ONLY");
    lines.push("On the hospital list and not carried to discharge.");
    lines.push(rowLines(inpatient));
  }
  const unread = rows.filter((r) => r.status === "unparsed");
  if (unread.length) {
    lines.push("");
    lines.push("LINES TO REWRITE");
    lines.push(rowLines(unread));
  }
  return lines.join("\n");
}

/** Practice cases. Fully fictional teaching scenarios, not real patients. */

/* v84: realistic, full-length practice patients. All fictional. Each one mixes correct
   continues with the discrepancies the TCP training cases teach. `teaches` is shown in the
   blurb; `expect` lists rules the regression tests require. */
const REAL_CASES = {
  "rc-hf-readmit": {
    id: "rc-hf-readmit",
    real: true,
    title: "Case A: 74M HFrEF readmission (≤30 days), CKD 3b, AF, diabetes, gout",
    blurb: "Readmitted 18 days after the last discharge with volume overload. 15 home medicines. Home list reconciled by the ED physician; the patient also takes OTC naproxen.",
    teaches: ["NSAID in HF and CKD (home OTC)", "Loop diuretic switched and written as a range", "MRA and potassium with K 5.2", "SGLT2 inhibitor dropped", "Metformin dose for eGFR", "Unverified ED-reconciled home list"],
    expect: ["ddi-nsaid-chf", "chf-diuretic", "ddi-mra-k", "k-high-supplement", "omission|dapagliflozin", "pta-unverified"],
    patient: {
      age: 74, sex: "m", weightKg: 84, scr: 2.1, crclOverride: null, k: 5.2, mg: 1.9, egfr: 32, inr: null, na: 133,
      ef: 25, sbp: 108, dbp: 64, childPugh: "", allergiesText: "Lisinopril: angioedema", allergyClasses: ["acei"],
      problems: "Heart failure with reduced EF, EF 25%, readmission within 30 days\nCKD stage 3b\nAtrial fibrillation\nType 2 diabetes\nGout\nHypertension\nOsteoarthritis",
      disposition: "home", chf: true, dischargeDate: "2026-12-15", monitoringNotes: "Weight up 4 kg since last discharge. Patient reports taking Aleve most days for knee pain.",
      workflow: { dcStatus: "admitted", ptaSource: "ed_md" },
    },
    ptaText: [
      "Sacubitril/valsartan 24/26 mg PO BID",
      "Carvedilol 12.5 mg PO BID",
      "Torsemide 20 mg PO daily",
      "Spironolactone 25 mg PO daily",
      "Dapagliflozin 10 mg PO daily",
      "Apixaban 5 mg PO BID",
      "Atorvastatin 40 mg PO nightly",
      "Metformin 1000 mg PO BID",
      "Glipizide 5 mg PO daily",
      "Allopurinol 100 mg PO daily",
      "Colchicine 0.6 mg PO BID",
      "Potassium chloride 10 mEq PO daily",
      "Naproxen 220 mg PO BID PRN knee pain",
      "Acetaminophen 500 mg PO q8h PRN pain",
      "Docusate 100 mg PO BID",
    ].join("\n"),
    hospText: [
      "Furosemide 80 mg IV BID, start 12/10/2026",
      "Sacubitril/valsartan 24/26 mg PO BID",
      "Carvedilol 6.25 mg PO BID",
      "Spironolactone 25 mg PO daily, held",
      "Apixaban 5 mg PO BID",
      "Atorvastatin 40 mg PO nightly",
      "Insulin lispro sliding scale subQ with meals",
      "Allopurinol 100 mg PO daily",
      "Acetaminophen 650 mg PO q6h PRN pain",
      "Heparin 5000 units subQ q8h",
    ].join("\n"),
    dcText: [
      "Sacubitril/valsartan 24/26 mg PO BID",
      "Carvedilol 6.25 mg PO BID",
      "Furosemide 40 mg tabs, take 1 to 2 tablets daily PRN swelling",
      "Spironolactone 25 mg PO daily",
      "Potassium chloride 20 mEq PO daily",
      "Apixaban 5 mg PO BID",
      "Atorvastatin 40 mg PO nightly",
      "Metformin 1000 mg PO BID",
      "Glipizide 5 mg PO daily",
      "Allopurinol 100 mg PO daily",
      "Colchicine 0.6 mg PO BID",
      "Naproxen 220 mg PO BID PRN knee pain",
      "Acetaminophen 650 mg PO q6h PRN pain",
      "Docusate 100 mg PO BID",
    ].join("\n"),
  },

  "rc-copd-snf": {
    id: "rc-copd-snf",
    real: true,
    title: "Case B: 81F COPD exacerbation to SNF, depression, osteoporosis",
    blurb: "COPD exacerbation treated with steroids and antibiotics; steroid-induced hyperglycemia in the hospital. Discharging to a SNF. 14 home medicines.",
    teaches: ["Steroid burst 'as directed' at a SNF", "Antibiotic course longer than needed", "Citalopram dose ceiling over 60 with a QT drug", "Home inhaler omitted", "Sliding-scale insulin continued without diabetes", "Duplicate acid suppression", "New PRN benzodiazepine at a SNF"],
    expect: ["steroid-taper", "abx-total-duration", "dose-citalopram", "omission|tiotropium", "dm-ssi-only", "duplicate-acid", "snf-psych|lorazepam"],
    patient: {
      age: 81, sex: "f", weightKg: 52, scr: 0.9, crclOverride: null, k: 4.0, mg: 2.0, egfr: null, inr: null, na: 136, glucoseLow: null, abxStart: "2026-12-11",
      ef: null, sbp: 132, dbp: 70, childPugh: "", allergiesText: "Codeine: nausea", allergyClasses: [],
      problems: "COPD exacerbation\nCommunity-acquired pneumonia, improving\nDepression\nOsteoporosis\nHypertension\nGERD\nInsomnia",
      disposition: "snf", chf: false, dischargeDate: "2026-12-15", monitoringNotes: "Glucose up to 260 on methylprednisolone; no diabetes history. A1c 5.6%.",
    },
    ptaText: [
      "Fluticasone/salmeterol 250/50 1 puff inhaled BID",
      "Tiotropium 18 mcg inhaled daily",
      "Albuterol HFA 2 puffs inhaled q4h PRN shortness of breath",
      "Citalopram 40 mg PO daily",
      "Alendronate 70 mg PO weekly",
      "Calcium carbonate/vitamin D 600 mg/400 units PO BID",
      "Amlodipine 5 mg PO daily",
      "Hydrochlorothiazide 12.5 mg PO daily",
      "Omeprazole 20 mg PO daily",
      "Melatonin 3 mg PO nightly PRN sleep",
      "Atorvastatin 20 mg PO nightly",
      "Acetaminophen 500 mg PO q6h PRN pain",
      "Polyethylene glycol 17 g PO daily PRN constipation",
      "Multivitamin 1 tab PO daily",
    ].join("\n"),
    hospText: [
      "Methylprednisolone 40 mg IV q12h, start 12/11/2026",
      "Ceftriaxone 1 g IV daily, start 12/11/2026",
      "Azithromycin 500 mg IV daily, start 12/11/2026",
      "Ipratropium/albuterol nebulizer q6h",
      "Fluticasone/salmeterol 250/50 1 puff inhaled BID",
      "Citalopram 40 mg PO daily",
      "Insulin lispro sliding scale subQ with meals",
      "Famotidine 20 mg IV BID",
      "Enoxaparin 40 mg subQ daily",
      "Amlodipine 5 mg PO daily",
      "Lorazepam 0.5 mg IV q6h PRN anxiety",
    ].join("\n"),
    dcText: [
      "Prednisone taper: take as directed",
      "Levofloxacin 750 mg PO daily for 7 days",
      "Fluticasone/salmeterol 250/50 1 puff inhaled BID",
      "Albuterol HFA 2 puffs inhaled q4h PRN shortness of breath",
      "Citalopram 40 mg PO daily",
      "Alendronate 70 mg PO weekly",
      "Calcium carbonate/vitamin D 600 mg/400 units PO BID",
      "Amlodipine 5 mg PO daily",
      "Hydrochlorothiazide 12.5 mg PO daily",
      "Omeprazole 20 mg PO daily",
      "Famotidine 20 mg PO BID",
      "Insulin lispro sliding scale subQ with meals",
      "Lorazepam 0.5 mg PO q6h PRN anxiety",
      "Atorvastatin 20 mg PO nightly",
      "Acetaminophen 500 mg PO q6h PRN pain",
      "Polyethylene glycol 17 g PO daily PRN constipation",
    ].join("\n"),
  },

  "rc-hip-fx-snf": {
    id: "rc-hip-fx-snf",
    real: true,
    title: "Case C: 86F hip fracture after a fall, dementia, to SNF",
    blurb: "Fall at home with a hip fracture, ORIF on hospital day 2, post-op delirium. Discharging to a SNF for rehab. 13 home medicines.",
    teaches: ["Range orders on opioid and laxative", "Two acetaminophen sources over the daily ceiling", "PRN antipsychotic for delirium without SNF requirements", "Donepezil with a bladder anticholinergic", "Enoxaparin with a day count but no dates", "Osteoporosis drug omitted after a fragility fracture", "Low sodium with SSRI and thiazide", "Sedative burden in a falls patient"],
    expect: ["range-order|oxycodone", "range-order|senna", "apap-total", "snf-psych|quetiapine", "ddi-ach-chei", "duration-dates-snf|enoxaparin", "omission|alendronate", "na-low-drugs", "sedative-burden"],
    patient: {
      age: 86, sex: "f", weightKg: 49, scr: 1.0, crclOverride: null, k: 3.8, mg: 1.8, egfr: null, inr: null, na: 129,
      ef: null, sbp: 112, dbp: 58, childPugh: "", allergiesText: "Penicillin: hives", allergyClasses: ["penicillin"],
      problems: "Right hip fracture s/p ORIF\nFall at home\nDementia, Alzheimer type\nPost-operative delirium\nOveractive bladder\nOsteoporosis\nHypertension\nDepression\nHyponatremia",
      disposition: "snf", chf: false, dischargeDate: "2026-12-15", monitoringNotes: "Hemoglobin 9.1 after surgery.",
    },
    ptaText: [
      "Donepezil 10 mg PO nightly",
      "Sertraline 50 mg PO daily",
      "Oxybutynin 5 mg PO BID",
      "Lisinopril/HCTZ 20/12.5 mg PO daily",
      "Alendronate 70 mg PO weekly",
      "Calcium carbonate/vitamin D 600 mg/400 units PO daily",
      "Diphenhydramine 25 mg PO nightly PRN sleep",
      "Acetaminophen 500 mg PO q6h PRN pain",
      "Omeprazole 20 mg PO daily",
      "Simvastatin 20 mg PO nightly",
      "Vitamin B12 1000 mcg PO daily",
      "Docusate 100 mg PO daily",
      "Aspirin 81 mg PO daily",
    ].join("\n"),
    hospText: [
      "Oxycodone 5 mg PO q4h PRN pain",
      "Acetaminophen 1000 mg PO q8h scheduled",
      "Enoxaparin 40 mg subQ daily, start 12/12/2026",
      "Quetiapine 25 mg PO q6h PRN agitation",
      "Donepezil 10 mg PO nightly",
      "Sertraline 50 mg PO daily",
      "Senna 8.6 mg PO nightly",
      "Ondansetron 4 mg IV q6h PRN nausea",
    ].join("\n"),
    dcText: [
      "Oxycodone 5 mg 1-2 tabs PO q4h PRN pain",
      "Acetaminophen 1000 mg PO q8h",
      "Hydrocodone/acetaminophen 5/325 mg 1 tab PO q6h PRN severe pain",
      "Enoxaparin 40 mg subQ daily for 28 days",
      "Quetiapine 25 mg PO q6h PRN agitation",
      "Donepezil 10 mg PO nightly",
      "Sertraline 50 mg PO daily",
      "Oxybutynin 5 mg PO BID",
      "Lisinopril/HCTZ 20/12.5 mg PO daily",
      "Diphenhydramine 25 mg PO nightly PRN sleep",
      "Senna 8.6 mg 1-2 tabs PO nightly PRN constipation",
      "Omeprazole 20 mg PO daily",
      "Simvastatin 20 mg PO nightly",
      "Aspirin 81 mg PO daily",
      "Calcium carbonate/vitamin D 600 mg/400 units PO daily",
    ].join("\n"),
  },

  "rc-cellulitis-dm": {
    id: "rc-cellulitis-dm",
    real: true,
    title: "Case D: 64M leg cellulitis, insulin-treated diabetes, obesity, neuropathy",
    blurb: "Lower-leg cellulitis treated with IV cefazolin for 4 days. One hypoglycemia episode (54 mg/dL) on the home basal dose. Discharging home. 12 home medicines.",
    teaches: ["Total antibiotic course longer than guideline", "Basal insulin 'as directed' after hypoglycemia", "Home SGLT2 inhibitor dropped", "Hospital VTE prophylaxis carried to discharge", "New opioid for 14 days with gabapentin", "Gabapentin dose for CrCl"],
    expect: ["abx-total-duration", "insulin-scale", "dm-hypo-adjust", "omission|empagliflozin", "three-commission|enoxaparin", "opioid-acute-days", "ddi-opioid-gabapentinoid"],
    patient: {
      age: 64, sex: "m", weightKg: 128, scr: 1.6, crclOverride: null, k: 4.4, mg: null, egfr: 47, inr: null, na: 137, glucoseLow: 54, abxStart: "2026-12-11",
      ef: null, sbp: 138, dbp: 82, childPugh: "", allergiesText: "Sulfonamide antibiotics: rash", allergyClasses: ["sulfonamide_abx"],
      problems: "Cellulitis of left lower leg\nType 2 diabetes on insulin\nDiabetic peripheral neuropathy\nObesity, BMI 41\nCKD stage 3a\nHypertension\nHyperlipidemia\nObstructive sleep apnea",
      disposition: "home", chf: false, dischargeDate: "2026-12-15", monitoringNotes: "A1c 8.9%. Hypoglycemia 54 mg/dL on 12/13 on glargine 40 units.",
    },
    ptaText: [
      "Insulin glargine 40 units subQ nightly",
      "Insulin lispro 8 units subQ with meals",
      "Metformin 1000 mg PO BID",
      "Empagliflozin 10 mg PO daily",
      "Gabapentin 600 mg PO TID",
      "Losartan 100 mg PO daily",
      "Amlodipine 10 mg PO daily",
      "Rosuvastatin 20 mg PO daily",
      "Aspirin 81 mg PO daily",
      "Omeprazole 40 mg PO daily",
      "Cetirizine 10 mg PO daily",
      "Ibuprofen 600 mg PO TID PRN pain",
    ].join("\n"),
    hospText: [
      "Cefazolin 2 g IV q8h, start 12/11/2026",
      "Insulin glargine 40 units subQ nightly",
      "Insulin lispro sliding scale subQ with meals",
      "Gabapentin 600 mg PO TID",
      "Losartan 100 mg PO daily",
      "Amlodipine 10 mg PO daily",
      "Rosuvastatin 20 mg PO daily",
      "Enoxaparin 40 mg subQ daily",
      "Oxycodone 5 mg PO q6h PRN pain",
    ].join("\n"),
    dcText: [
      "Cephalexin 500 mg PO QID for 10 days for cellulitis",
      "Insulin glargine use as directed",
      "Insulin lispro 8 units subQ with meals",
      "Metformin 1000 mg PO BID",
      "Gabapentin 600 mg PO TID",
      "Losartan 100 mg PO daily",
      "Amlodipine 10 mg PO daily",
      "Rosuvastatin 20 mg PO daily",
      "Aspirin 81 mg PO daily",
      "Omeprazole 40 mg PO daily",
      "Cetirizine 10 mg PO daily",
      "Enoxaparin 40 mg subQ daily",
      "Oxycodone 5 mg PO q6h PRN pain for 14 days",
    ].join("\n"),
  },

  "rc-gib-af": {
    id: "rc-gib-af",
    real: true,
    title: "Case E: 77M upper GI bleed on apixaban and aspirin, AF, remote stent",
    blurb: "Duodenal ulcer bleed, transfused 2 units. Stent was placed in 2019. Apixaban held; GI says resume in 7 days. 13 home medicines.",
    teaches: ["Aspirin restarted with an anticoagulant after a bleed (stent >12 months)", "Anticoagulant hold with no restart date", "SSRI adds to bleeding risk", "Home NSAID correctly stopped", "Iron and PPI course"],
    expect: ["ddi-antiplatelet", "bleed-stack", "held-no-restart|apixaban", "held-no-restart|lisinopril"],
    patient: {
      age: 77, sex: "m", weightKg: 79, scr: 1.2, crclOverride: null, k: 4.1, mg: null, egfr: null, inr: 1.1, na: 138,
      ef: 50, sbp: 118, dbp: 66, childPugh: "", allergiesText: "NKDA", allergyClasses: [],
      problems: "Upper GI bleed, duodenal ulcer\nAtrial fibrillation\nCAD s/p PCI 2019\nHypertension\nDepression\nOsteoarthritis\nIron deficiency anemia",
      disposition: "home", chf: false, dischargeDate: "2026-12-15", monitoringNotes: "GI: resume apixaban 12/22 if no further bleeding. H. pylori biopsy pending.",
    },
    ptaText: [
      "Apixaban 5 mg PO BID",
      "Aspirin 81 mg PO daily",
      "Metoprolol succinate 50 mg PO daily",
      "Atorvastatin 80 mg PO nightly",
      "Lisinopril 10 mg PO daily",
      "Escitalopram 10 mg PO daily",
      "Meloxicam 15 mg PO daily",
      "Omeprazole 20 mg PO daily",
      "Tamsulosin 0.4 mg PO nightly",
      "Vitamin D3 2000 units PO daily",
      "Fish oil 1000 mg PO daily",
      "Acetaminophen 500 mg PO q6h PRN pain",
      "Docusate 100 mg PO BID",
    ].join("\n"),
    hospText: [
      "Pantoprazole 40 mg IV BID, start 12/12/2026",
      "Metoprolol succinate 25 mg PO daily",
      "Atorvastatin 80 mg PO nightly",
      "Escitalopram 10 mg PO daily",
      "Tamsulosin 0.4 mg PO nightly",
      "Apixaban 5 mg PO BID, held",
      "Aspirin 81 mg PO daily, held",
      "Lisinopril 10 mg PO daily, held",
    ].join("\n"),
    dcText: [
      "Pantoprazole 40 mg PO BID for 8 weeks",
      "Aspirin 81 mg PO daily",
      "Metoprolol succinate 25 mg PO daily",
      "Atorvastatin 80 mg PO nightly",
      "Escitalopram 10 mg PO daily",
      "Tamsulosin 0.4 mg PO nightly",
      "Ferrous sulfate 325 mg PO every other day",
      "Acetaminophen 500 mg PO q6h PRN pain",
      "Docusate 100 mg PO BID",
      "Vitamin D3 2000 units PO daily",
      "Apixaban 5 mg PO BID, on hold",
      "Lisinopril 10 mg PO daily, on hold",
    ].join("\n"),
  },

  "rc-pyelo-pmr": {
    id: "rc-pyelo-pmr",
    real: true,
    title: "Case F: 69F pyelonephritis on chronic prednisone, warfarin, CKD 3a",
    blurb: "Pyelonephritis treated with ceftriaxone for 3 days, switched to levofloxacin. On prednisone for polymyalgia rheumatica and warfarin for a mechanical-valve-free AF. 13 home medicines.",
    teaches: ["Fluoroquinolone total course and renal dose", "Fluoroquinolone with a steroid after 60 (tendon)", "Levofloxacin with warfarin (INR)", "QT: levofloxacin with citalopram", "Low sodium with thiazide", "Chronic steroid without bone protection"],
    expect: ["abx-total-duration", "renal-levofloxacin", "fq-steroid-tendon", "ddi-warfarin-inr", "na-low-drugs", "steroid-bone"],
    patient: {
      age: 69, sex: "f", weightKg: 61, scr: 1.3, crclOverride: null, k: 4.2, mg: 1.7, egfr: 44, inr: 2.6, na: 131, abxStart: "2026-12-12",
      ef: null, sbp: 126, dbp: 72, childPugh: "", allergiesText: "Nitrofurantoin: pulmonary reaction", allergyClasses: [],
      problems: "Acute pyelonephritis, E. coli, no bacteremia\nPolymyalgia rheumatica on chronic prednisone\nAtrial fibrillation\nCKD stage 3a\nHypertension\nAnxiety\nHyponatremia",
      disposition: "home", chf: false, dischargeDate: "2026-12-15", monitoringNotes: "Urine culture: E. coli susceptible to ceftriaxone, levofloxacin, cefpodoxime.",
    },
    ptaText: [
      "Prednisone 7.5 mg PO daily",
      "Warfarin 5 mg PO daily except 2.5 mg Mon and Fri",
      "Diltiazem ER 180 mg PO daily",
      "Hydrochlorothiazide 25 mg PO daily",
      "Losartan 50 mg PO daily",
      "Citalopram 20 mg PO daily",
      "Omeprazole 20 mg PO daily",
      "Atorvastatin 20 mg PO nightly",
      "Levothyroxine 75 mcg PO daily",
      "Calcium carbonate 500 mg PO BID",
      "Acetaminophen 650 mg PO q6h PRN pain",
      "Melatonin 3 mg PO nightly PRN sleep",
      "Loratadine 10 mg PO daily PRN allergies",
    ].join("\n"),
    hospText: [
      "Ceftriaxone 1 g IV daily, start 12/12/2026",
      "Prednisone 7.5 mg PO daily",
      "Warfarin 5 mg PO daily",
      "Diltiazem ER 180 mg PO daily",
      "Citalopram 20 mg PO daily",
      "Levothyroxine 75 mcg PO daily",
      "Atorvastatin 20 mg PO nightly",
      "Hydrochlorothiazide 25 mg PO daily, held",
    ].join("\n"),
    dcText: [
      "Levofloxacin 750 mg PO daily for 10 days",
      "Prednisone 7.5 mg PO daily",
      "Warfarin 5 mg PO daily except 2.5 mg Mon and Fri",
      "Diltiazem ER 180 mg PO daily",
      "Hydrochlorothiazide 25 mg PO daily",
      "Losartan 50 mg PO daily",
      "Citalopram 20 mg PO daily",
      "Omeprazole 20 mg PO daily",
      "Atorvastatin 20 mg PO nightly",
      "Levothyroxine 75 mcg PO daily",
      "Calcium carbonate 500 mg PO BID",
      "Acetaminophen 650 mg PO q6h PRN pain",
      "Melatonin 3 mg PO nightly PRN sleep",
    ].join("\n"),
  },

  "rc-etoh-cirrhosis": {
    id: "rc-etoh-cirrhosis",
    real: true,
    title: "Case G: 58M CAP with alcohol withdrawal, cirrhosis (Child-Pugh B)",
    blurb: "Pneumonia complicated by alcohol withdrawal treated with lorazepam. Known cirrhosis with ascites and prior encephalopathy. 11 home medicines.",
    teaches: ["Open-ended benzodiazepine after alcohol withdrawal", "No thiamine", "AUD pharmacotherapy with liver disease (acamprosate, not naltrexone)", "Acetaminophen dose in cirrhosis", "Antibiotic total course", "Encephalopathy prophylaxis dropped"],
    expect: ["aud-benzo-stop", "aud-thiamine", "aud-pharmacotherapy", "abx-total-duration", "omission|rifaximin"],
    patient: {
      age: 58, sex: "m", weightKg: 70, scr: 1.0, crclOverride: null, k: 3.6, mg: 1.5, egfr: null, inr: 1.6, na: 132, abxStart: "2026-12-10",
      ef: null, sbp: 104, dbp: 62, childPugh: "B", lfts: "elevated", allergiesText: "NKDA", allergyClasses: [],
      problems: "Community-acquired pneumonia\nAlcohol withdrawal, alcohol use disorder\nAlcohol-related cirrhosis with ascites\nHistory of hepatic encephalopathy\nEsophageal varices\nTobacco use\nHypomagnesemia",
      disposition: "home", chf: false, dischargeDate: "2026-12-15", monitoringNotes: "Last drink 12/9. CIWA scores 0 for 48 hours.",
    },
    ptaText: [
      "Lactulose 20 g PO TID, titrate to 2-3 soft stools daily",
      "Rifaximin 550 mg PO BID",
      "Spironolactone 100 mg PO daily",
      "Furosemide 40 mg PO daily",
      "Nadolol 20 mg PO daily",
      "Pantoprazole 40 mg PO daily",
      "Folic acid 1 mg PO daily",
      "Multivitamin 1 tab PO daily",
      "Nicotine patch 21 mg/24 hr transdermal daily",
      "Trazodone 50 mg PO nightly PRN sleep",
      "Acetaminophen 500 mg PO q6h PRN pain",
    ].join("\n"),
    hospText: [
      "Ceftriaxone 1 g IV daily, start 12/10/2026",
      "Azithromycin 500 mg PO daily, start 12/10/2026",
      "Lorazepam 1 mg PO q6h",
      "Thiamine 100 mg IV daily",
      "Lactulose 20 g PO TID",
      "Spironolactone 100 mg PO daily",
      "Furosemide 40 mg PO daily",
      "Nadolol 20 mg PO daily",
      "Magnesium oxide 400 mg PO BID",
    ].join("\n"),
    dcText: [
      "Amoxicillin/clavulanate 875 mg PO BID for 7 days for pneumonia",
      "Lorazepam 1 mg PO q6h",
      "Lactulose 20 g PO TID, titrate to 2-3 soft stools daily",
      "Spironolactone 100 mg PO daily",
      "Furosemide 40 mg PO daily",
      "Nadolol 20 mg PO daily",
      "Pantoprazole 40 mg PO daily",
      "Folic acid 1 mg PO daily",
      "Multivitamin 1 tab PO daily",
      "Magnesium oxide 400 mg PO BID",
      "Nicotine patch 21 mg/24 hr transdermal daily",
      "Acetaminophen 1000 mg PO q6h PRN pain",
    ].join("\n"),
  },

  "rc-tka-naive": {
    id: "rc-tka-naive",
    real: true,
    title: "Case H: 68F total knee replacement, opioid-naive, on 2 serotonergic drugs",
    blurb: "Elective knee replacement, opioid-naive before surgery. Discharging home with a large opioid supply. 10 home medicines.",
    teaches: ["Extended-release opioid in an opioid-naive patient", "Opioid supply longer than 7 days", "Opioid plus new pregabalin", "Two VTE prophylaxis agents", "Tramadol with SSRI (serotonin)", "Range order on docusate", "NSAID with ACE inhibitor and diuretic"],
    expect: ["opioid-er-naive", "opioid-acute-days", "ddi-opioid-gabapentinoid", "ddi-serotonin", "range-order|docusate", "ddi-triple-whammy"],
    patient: {
      age: 68, sex: "f", weightKg: 88, scr: 0.9, crclOverride: null, k: 4.3, mg: null, egfr: null, inr: null, na: 139,
      ef: null, sbp: 128, dbp: 76, childPugh: "", allergiesText: "NKDA", allergyClasses: [],
      problems: "Right total knee arthroplasty\nOsteoarthritis\nHypertension\nType 2 diabetes\nDepression\nMigraine",
      disposition: "home", chf: false, dischargeDate: "2026-12-15", monitoringNotes: "No opioid use before surgery.",
    },
    ptaText: [
      "Lisinopril/HCTZ 20/25 mg PO daily",
      "Metformin 500 mg PO BID",
      "Sertraline 100 mg PO daily",
      "Sumatriptan 50 mg PO PRN migraine, may repeat in 2 hours",
      "Atorvastatin 20 mg PO nightly",
      "Celecoxib 200 mg PO daily",
      "Vitamin D3 1000 units PO daily",
      "Acetaminophen 500 mg PO q6h PRN pain",
      "Fluticasone nasal 2 sprays each nostril daily",
      "Cetirizine 10 mg PO daily",
    ].join("\n"),
    hospText: [
      "Oxycodone 5 mg PO q4h PRN moderate pain",
      "Acetaminophen 1000 mg PO q8h",
      "Celecoxib 200 mg PO BID",
      "Pregabalin 75 mg PO BID",
      "Enoxaparin 40 mg subQ daily, start 12/13/2026",
      "Ondansetron 4 mg IV q6h PRN nausea",
      "Sertraline 100 mg PO daily",
      "Lisinopril/HCTZ 20/25 mg PO daily",
    ].join("\n"),
    dcText: [
      "Oxycodone ER 10 mg PO q12h",
      "Oxycodone 5 mg PO q4h PRN moderate pain for 14 days",
      "Tramadol 50 mg PO q6h PRN breakthrough pain",
      "Pregabalin 75 mg PO BID",
      "Celecoxib 200 mg PO BID",
      "Acetaminophen 1000 mg PO q8h",
      "Aspirin 81 mg PO BID for 35 days",
      "Enoxaparin 40 mg subQ daily for 14 days",
      "Docusate 100 mg 1 or 2 capsules PO daily",
      "Lisinopril/HCTZ 20/25 mg PO daily",
      "Metformin 500 mg PO BID",
      "Sertraline 100 mg PO daily",
      "Sumatriptan 50 mg PO PRN migraine, may repeat in 2 hours",
      "Atorvastatin 20 mg PO nightly",
    ].join("\n"),
  },

  "rc-af-new": {
    id: "rc-af-new",
    real: true,
    title: "Case I: 72F new AF with RVR, small body weight, CKD, on simvastatin",
    blurb: "New atrial fibrillation with rapid rate. Started on apixaban, diltiazem, and amiodarone. Weight 57 kg. 11 home medicines.",
    teaches: ["Apixaban dose criteria (weight and creatinine)", "Two rate-control drugs plus amiodarone (bradycardia)", "Amiodarone with simvastatin 40 mg", "Aspirin with a new anticoagulant and no CAD", "QT: amiodarone plus ondansetron"],
    expect: ["apixaban-dose", "ddi-statin-antiarrhythmic", "ddi-av-nodal", "chest-doac-antiplatelet", "ddi-qt-highrisk"],
    patient: {
      age: 72, sex: "f", weightKg: 57, scr: 1.6, crclOverride: null, k: 4.1, mg: 1.9, egfr: 33, inr: null, na: 138,
      ef: 55, sbp: 112, dbp: 70, childPugh: "", allergiesText: "NKDA", allergyClasses: [],
      problems: "New atrial fibrillation with rapid ventricular response\nHypertension\nHyperlipidemia\nCKD stage 3b\nHypothyroidism\nGERD",
      disposition: "home", chf: false, dischargeDate: "2026-12-15", monitoringNotes: "Heart rate 58 on morning of discharge. CHA2DS2-VASc 4.",
    },
    ptaText: [
      "Metoprolol tartrate 25 mg PO BID",
      "Lisinopril 20 mg PO daily",
      "Simvastatin 40 mg PO nightly",
      "Aspirin 81 mg PO daily",
      "Levothyroxine 88 mcg PO daily",
      "Omeprazole 20 mg PO daily",
      "Ondansetron 4 mg PO q8h PRN nausea",
      "Calcium carbonate 500 mg PO daily",
      "Vitamin D3 1000 units PO daily",
      "Acetaminophen 500 mg PO q6h PRN pain",
      "Docusate 100 mg PO daily PRN constipation",
    ].join("\n"),
    hospText: [
      "Diltiazem 60 mg PO q6h",
      "Metoprolol tartrate 50 mg PO BID",
      "Amiodarone 400 mg PO BID, start 12/13/2026",
      "Apixaban 5 mg PO BID, start 12/13/2026",
      "Lisinopril 20 mg PO daily",
      "Simvastatin 40 mg PO nightly",
      "Levothyroxine 88 mcg PO daily",
    ].join("\n"),
    dcText: [
      "Apixaban 5 mg PO BID",
      "Amiodarone 400 mg PO BID",
      "Diltiazem ER 240 mg PO daily",
      "Metoprolol tartrate 50 mg PO BID",
      "Lisinopril 20 mg PO daily",
      "Simvastatin 40 mg PO nightly",
      "Aspirin 81 mg PO daily",
      "Levothyroxine 88 mcg PO daily",
      "Omeprazole 20 mg PO daily",
      "Ondansetron 4 mg PO q8h PRN nausea",
      "Calcium carbonate 500 mg PO daily",
      "Acetaminophen 500 mg PO q6h PRN pain",
    ].join("\n"),
  },

  "rc-kidney-tx": {
    id: "rc-kidney-tx",
    real: true,
    title: "Case J: 52M kidney transplant with AKI and diarrhea, new fluconazole",
    blurb: "Kidney transplant 3 years ago. Admitted with diarrhea and AKI (SCr 2.4 from 1.4). Treated for esophageal candidiasis with fluconazole. 14 home medicines.",
    teaches: ["Fluconazole raises tacrolimus (level plan)", "Metformin and ARB after AKI", "Sulfamethoxazole/trimethoprim with K 5.4", "Sitagliptin and valganciclovir renal doses", "ARB restarted after AKI", "Guideline starts held back for AKI and transplant"],
    expect: ["metformin-aki", "k-high-tmp", "renal-sitagliptin", "renal-valganciclovir", "problem-transplant-interact"],
    patient: {
      age: 52, sex: "m", weightKg: 76, scr: 2.4, crclOverride: null, k: 5.4, mg: 1.4, egfr: 31, inr: null, na: 135,
      ef: null, sbp: 124, dbp: 78, childPugh: "", allergiesText: "NKDA", allergyClasses: [],
      problems: "Kidney transplant 2023 on immunosuppression\nAcute kidney injury on transplant CKD\nDiarrhea, C. diff negative\nEsophageal candidiasis\nType 2 diabetes\nHypertension\nHyperkalemia\nHypomagnesemia",
      disposition: "home", chf: false, dischargeDate: "2026-12-15", monitoringNotes: "Tacrolimus trough 9.8 on 12/14 (goal 5-8).",
    },
    ptaText: [
      "Tacrolimus 3 mg PO BID",
      "Mycophenolate mofetil 500 mg PO BID",
      "Prednisone 5 mg PO daily",
      "Sulfamethoxazole/trimethoprim SS 1 tab PO daily",
      "Valganciclovir 450 mg PO daily",
      "Metformin 1000 mg PO BID",
      "Sitagliptin 100 mg PO daily",
      "Losartan 50 mg PO daily",
      "Amlodipine 10 mg PO daily",
      "Atorvastatin 20 mg PO nightly",
      "Omeprazole 20 mg PO daily",
      "Magnesium oxide 400 mg PO BID",
      "Calcium carbonate/vitamin D 600 mg/400 units PO daily",
      "Aspirin 81 mg PO daily",
    ].join("\n"),
    hospText: [
      "Tacrolimus 3 mg PO BID",
      "Mycophenolate mofetil 500 mg PO BID",
      "Prednisone 5 mg PO daily",
      "Fluconazole 200 mg PO daily, start 12/12/2026",
      "Sulfamethoxazole/trimethoprim SS 1 tab PO daily",
      "Amlodipine 10 mg PO daily",
      "Insulin lispro sliding scale subQ with meals",
      "Losartan 50 mg PO daily, held",
      "Metformin 1000 mg PO BID, held",
    ].join("\n"),
    dcText: [
      "Tacrolimus 3 mg PO BID",
      "Mycophenolate mofetil 500 mg PO BID",
      "Prednisone 5 mg PO daily",
      "Fluconazole 200 mg PO daily for 14 days",
      "Sulfamethoxazole/trimethoprim SS 1 tab PO daily",
      "Valganciclovir 450 mg PO daily",
      "Metformin 1000 mg PO BID",
      "Sitagliptin 100 mg PO daily",
      "Losartan 50 mg PO daily",
      "Amlodipine 10 mg PO daily",
      "Atorvastatin 20 mg PO nightly",
      "Omeprazole 20 mg PO daily",
      "Magnesium oxide 400 mg PO BID",
      "Aspirin 81 mg PO daily",
    ].join("\n"),
  },
};

/* v86: the eight TCP 4.0 practice cases, with their answer keys, for training mode. */
const TRAINING_CASES = {
  "tcp-c1": {"id": "tcp-c1", "training": true, "title": "TCP 4.0 case 1: 79M pneumonia to SNF, AFib, CKD 4", "blurb": "From the TCP 4.0 Training Cases deck. Answer key from the deck's Discrepancies Identified slide.", "patient": {"age": 79, "sex": "m", "weightKg": 68, "scr": 2.3, "crclOverride": 22, "inr": 1.5, "allergiesText": "Sulfonamide antibiotics: hives and swelling", "allergyClasses": ["sulfonamide_abx"], "problems": "Pneumonia, improving\nAtrial fibrillation\nCKD stage 4\nType 2 diabetes\nOsteoarthritis\nMild delirium", "disposition": "snf", "dischargeDate": "2026-12-15"}, "ptaText": "Apixaban 5 mg PO BID\nMetformin 1000 mg PO BID\nLisinopril 10 mg PO daily\nFurosemide 40 mg PO daily\nAcetaminophen 650 mg PO q6h PRN pain\nOmeprazole 20 mg PO daily\nMelatonin 5 mg PO nightly PRN sleep", "hospText": "", "dcText": "Warfarin 5 mg PO daily\nCephalexin 500 mg PO q12h for 5 days\nPrednisone taper: \"take as directed\"\nMetformin 1000 mg PO BID\nLisinopril 20 mg PO daily\nOmeprazole 20 mg PO daily\nTrazodone 50 mg PO nightly PRN sleep\nTemazepam 15 mg PO nightly PRN sleep\nAcetaminophen 650 mg PO q6h PRN pain", "expect": ["renal-cephalexin", "warfarin-plan", "omission|furosemide", "steroid-taper", "duplicate-sleep", "renal-metformin", "snf-psych|temazepam", "snf-psych|trazodone", "beers|temazepam", "duration-abx|cephalexin"]},
  "tcp-c2": {"id": "tcp-c2", "training": true, "title": "TCP 4.0 case 2: 68F HFrEF, K 5.3", "blurb": "From the TCP 4.0 Training Cases deck. Answer key from the deck's Discrepancies Identified slide.", "patient": {"age": 68, "sex": "f", "scr": 1.7, "k": 5.3, "ef": 30, "sbp": 100, "dbp": 62, "allergiesText": "NKDA", "problems": "HFrEF EF 30%\nCKD stage 3\nType 2 diabetes\nHypertension", "disposition": "snf", "chf": true, "dischargeDate": "2026-12-15"}, "ptaText": "Lisinopril 20 mg PO daily\nMetoprolol succinate 50 mg PO daily\nFurosemide 40 mg PO daily\nMetformin 1000 mg PO BID\nIbuprofen 400 mg PO TID PRN pain", "hospText": "", "dcText": "Sacubitril/valsartan 49/51 mg PO BID, start today\nLisinopril 20 mg PO daily, continue\nMetoprolol succinate 50 mg PO daily, continue\nFurosemide 40 mg tabs, take 1 to 2 tablets daily PRN swelling\nSpironolactone 25 mg PO daily\nMetformin 1000 mg PO BID\nPotassium chloride 20 mEq PO daily\nIbuprofen 400 mg PO TID PRN pain", "expect": ["ddi-arni-ras", "ddi-mra-k", "k-high-supplement", "chf-diuretic", "guide-hf-sglt2", "ddi-nsaid-chf"]},
  "tcp-c3": {"id": "tcp-c3", "training": true, "title": "TCP 4.0 case 3: 56F transplant, cellulitis, AKI", "blurb": "From the TCP 4.0 Training Cases deck. Answer key from the deck's Discrepancies Identified slide.", "patient": {"age": 56, "sex": "f", "scr": 1.9, "k": 5.1, "allergiesText": "Sulfa rash (unclear details)", "allergyClasses": ["sulfa_vague"], "problems": "CKD stage 3\nDiabetes\nChronic pain\nKidney transplant on immunosuppression\nAKI\nCellulitis", "disposition": "home", "dischargeDate": "2026-12-15"}, "ptaText": "Tacrolimus 2 mg PO BID\nMycophenolate 500 mg PO BID\nPrednisone 5 mg PO daily\nTMP/SMX DS 1 tab PO daily (prophylaxis)\nMetformin 1000 mg PO BID\nGabapentin 300 mg PO TID\nOxycodone 5 mg PO q6h PRN pain\nOmeprazole 20 mg PO daily", "hospText": "", "dcText": "Tacrolimus 2 mg PO BID\nMycophenolate 500 mg PO BID\nPrednisone taper \"take as directed\"\nTMP/SMX DS 1 tab PO BID x 7 days\nMetformin 1000 mg PO BID\nGabapentin 300 mg \"1-2 caps\" TID\nOxycodone 5 mg PO q4-6h PRN\nOmeprazole 20 mg PO daily\nFamotidine 20 mg PO nightly", "expect": ["steroid-taper", "steroid-taper-home", "allergy-sulfa-vague", "metformin-aki", "range-order|gabapentin", "duplicate-acid", "course-over-home-dose|smx-tmp"]},
  "tcp-c4": {"id": "tcp-c4", "training": true, "title": "TCP 4.0 case 4: 73M AF after GI bleed, warfarin bridge", "blurb": "From the TCP 4.0 Training Cases deck. Answer key from the deck's Discrepancies Identified slide.", "patient": {"age": 73, "sex": "m", "scr": 1.2, "inr": 1.4, "allergiesText": "NKDA", "problems": "Atrial fibrillation\nGI bleed", "disposition": "home", "dischargeDate": "2026-12-15"}, "ptaText": "Warfarin 5 mg PO daily\nMetoprolol succinate 50 mg PO daily\nPantoprazole 40 mg PO daily\nSertraline 50 mg PO daily", "hospText": "", "dcText": "Warfarin 5 mg PO daily\nEnoxaparin 80 mg subQ q12h \"until INR therapeutic\"\nAspirin 81 mg PO daily\nPantoprazole 40 mg PO daily\nMetoprolol succinate 50 mg PO daily", "expect": ["warfarin-plan", "bridge-stop", "ddi-antiplatelet", "enox-dose-inputs", "bleed-stack", "omission|sertraline"]},
  "tcp-c5": {"id": "tcp-c5", "training": true, "title": "TCP 4.0 case 5: 64F readmission, pillbox confusion", "blurb": "From the TCP 4.0 Training Cases deck. Answer key from the deck's Discrepancies Identified slide.", "patient": {"age": 64, "sex": "f", "scr": 1.4, "k": 4.3, "allergiesText": "NKDA", "problems": "Diabetes\nHypertension\nGeneralized anxiety disorder", "disposition": "home", "dischargeDate": "2026-12-15"}, "ptaText": "Lisinopril 20 mg daily\nAmlodipine 10 mg daily\nHydrochlorothiazide 25 mg daily\nAtorvastatin 40 mg nightly\nMetformin 1000 mg BID\nInsulin glargine 20 units nightly\nSertraline 100 mg daily\nGabapentin 300 mg TID\nOmeprazole 20 mg daily\nAlbuterol inhaler PRN\nAcetaminophen 650 mg PRN", "hospText": "", "dcText": "Lisinopril 40 mg daily\nAmlodipine 10 mg daily\nHydrochlorothiazide 25 mg daily\nAtorvastatin 40 mg nightly\nMetformin 1000 mg BID\nInsulin glargine \"use as directed\"\nSertraline 100 mg daily\nGabapentin 300 mg TID\nOmeprazole 20 mg daily\nFamotidine 20 mg nightly\nLevofloxacin 750 mg daily x 7 days", "expect": ["insulin-scale", "duplicate-acid", "duration-abx|levofloxacin", "dose-change|lisinopril", "omission|albuterol"]},
  "tcp-c6": {"id": "tcp-c6", "training": true, "title": "TCP 4.0 case 6: 82M fall, groggy, rhabdo", "blurb": "From the TCP 4.0 Training Cases deck. Answer key from the deck's Discrepancies Identified slide.", "patient": {"age": 82, "sex": "m", "scr": 1.6, "allergiesText": "Hydrocodone (rash)", "allergyClasses": ["opioid"], "problems": "Hyperlipidemia\nBPH\nHypertension\nFall\nRhabdomyolysis", "disposition": "home", "dischargeDate": "2026-12-15"}, "ptaText": "Diazepam 5 mg nightly\nDiphenhydramine 25 mg nightly PRN sleep\nTamsulosin 0.4 mg nightly\nLisinopril 10 mg daily\nAtorvastatin 40 mg nightly\nAcetaminophen 650 mg PRN pain", "hospText": "", "dcText": "Diazepam 5 mg nightly\nDiphenhydramine 25 mg nightly PRN\nTamsulosin 0.4 mg nightly\nLisinopril 20 mg daily\nAtorvastatin 40 mg nightly\nCyclobenzaprine 5 mg TID PRN muscle spasm\nAcetaminophen 650 mg q6h PRN", "expect": ["sedative-burden", "beers|cyclobenzaprine", "prn-indication|diphenhydramine|prn", "dose-change|lisinopril", "statin-rhabdo"]},
  "tcp-c7": {"id": "tcp-c7", "training": true, "title": "TCP 4.0 case 7: 70F hip fracture to SNF, delirium", "blurb": "From the TCP 4.0 Training Cases deck. Answer key from the deck's Discrepancies Identified slide.", "patient": {"age": 70, "sex": "f", "allergiesText": "Penicillins (shortness of breath)", "allergyClasses": ["penicillin"], "problems": "Hip fracture\nDelirium", "disposition": "snf", "dischargeDate": "2026-12-15"}, "ptaText": "Sertraline 50 mg daily\nAcetaminophen 650 mg PRN\nCalcium/vitamin D daily", "hospText": "", "dcText": "Oxycodone 5 mg \"1-2 tabs\" q4h PRN pain\nEnoxaparin 40 mg daily x 28 days\nQuetiapine 25 mg q6h PRN agitation\nMelatonin 5 mg nightly PRN sleep\nSenna 8.6 mg \"1-2 tabs\" nightly PRN constipation\nSertraline 50 mg daily\nAcetaminophen 650 mg q6h PRN", "expect": ["range-order|oxycodone", "snf-psych|quetiapine", "range-order|senna", "omission|calcium-vitamin-d"]},
  "tcp-c8": {"id": "tcp-c8", "training": true, "title": "TCP 4.0 case 8: 62M HFrEF, K 5.4, BP 98/60", "blurb": "From the TCP 4.0 Training Cases deck. Answer key from the deck's Discrepancies Identified slide.", "patient": {"age": 62, "sex": "m", "scr": 1.8, "k": 5.4, "ef": 35, "sbp": 98, "dbp": 60, "allergiesText": "Aspirin", "allergyClasses": ["aspirin"], "problems": "Heart failure, HFrEF EF 35%", "disposition": "home", "chf": true, "dischargeDate": "2026-12-15"}, "ptaText": "Losartan 50 mg daily\nMetoprolol succinate 25 mg daily\nFurosemide 40 mg daily\nSpironolactone 25 mg daily\nPotassium chloride 20 mEq daily", "hospText": "", "dcText": "Sacubitril/valsartan 49/51 mg BID\nLosartan 50 mg daily\nMetoprolol succinate 25 mg daily\nFurosemide 40 mg \"1-2 tabs daily PRN swelling\"\nSpironolactone 25 mg daily\nPotassium chloride 20 mEq daily", "expect": ["ddi-arni-ras", "ddi-mra-k", "chf-diuretic", "chf-sbp", "ras-recheck"]},
};
const EXAMPLES = {
  ...TRAINING_CASES,
  ...REAL_CASES,
  pneumonia: {
    id: "pneumonia",
    real: true,
    expect: ["renal-cephalexin", "warfarin-plan", "omission|furosemide", "steroid-taper", "duplicate-sleep"],
    title: "SNF pneumonia, 79M",
    blurb: "79-year-old man, CAP, AFib, CKD 4, to a SNF. CrCl used for checks is the case value, 22 mL/min.",
    patient: {
      age: 79,
      sex: "m",
      weightKg: 68,
      scr: 2.3,
      crclOverride: 22,
      k: null,
      inr: 1.5,
      ef: null,
      sbp: null,
      dbp: null,
      childPugh: "",
      allergiesText: "Sulfonamide antibiotics: hives and swelling",
      allergyClasses: ["sulfonamide_abx"],
      problems: "Pneumonia, improving\nAtrial fibrillation\nCKD stage 4\nType 2 diabetes\nOsteoarthritis\nMild delirium during the stay",
      disposition: "snf",
      chf: false,
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [
      "Apixaban 5 mg PO BID",
      "Metformin 1000 mg PO BID",
      "Lisinopril 10 mg PO daily",
      "Furosemide 40 mg PO daily",
      "Acetaminophen 650 mg PO q6h PRN pain",
      "Omeprazole 20 mg PO daily",
      "Atorvastatin 40 mg PO nightly",
      "Melatonin 5 mg PO nightly PRN sleep",
    ].join("\n"),
    hospText: [
      "Ceftriaxone 1 g IV daily, start 12/3/2026",
      "Azithromycin 500 mg IV daily, start 12/3/2026",
      "Enoxaparin 40 mg subQ daily",
      "Insulin lispro sliding scale subQ",
      "Metformin 1000 mg PO BID held",
      "Furosemide 40 mg PO daily, held",
      "Apixaban 5 mg PO BID",
      "Lisinopril 20 mg PO daily",
      "Acetaminophen 650 mg PO q6h PRN pain",
      "Omeprazole 20 mg PO daily",
      "Rosuvastatin 20 mg PO nightly",
      "Cephalexin 500 mg PO q12h for 7 days, start 12/4/2026",
      "Prednisone 40 mg PO daily, start 12/6/2026",
      "Ondansetron 4 mg IV q6h PRN nausea",
    ].join("\n"),
    dcText: [
      "Warfarin 5 mg PO daily",
      "Cephalexin 500 mg PO q12h for 5 days",
      'Prednisone taper: "take as directed"',
      "Metformin 1000 mg PO BID",
      "Lisinopril 20 mg PO daily",
      "Omeprazole 20 mg PO daily",
      "Rosuvastatin 20 mg PO nightly",
      "Enoxaparin 40 mg subQ daily",
      "Insulin lispro sliding scale subQ",
      "Ondansetron 4 mg IV q6h PRN nausea",
      "Trazodone 50 mg PO nightly PRN sleep",
      "Temazepam 15 mg PO nightly PRN sleep",
      "Acetaminophen 650 mg PO q6h PRN pain",
    ].join("\n"),
  },
  hfref: {
    id: "hfref",
    real: true,
    expect: ["ddi-arni-ras", "ddi-mra-k", "chf-diuretic", "guide-hf-sglt2", "ddi-nsaid-chf"],
    title: "HFrEF, 68F",
    blurb: "68-year-old woman, HFrEF EF 30%, potassium 5.3, soft blood pressure, discharging to a SNF in the training case.",
    patient: {
      age: 68,
      sex: "f",
      weightKg: null,
      scr: 1.7,
      crclOverride: null,
      k: 5.3,
      inr: null,
      ef: 30,
      sbp: 100,
      dbp: 62,
      childPugh: "",
      allergiesText: "NKDA",
      allergyClasses: [],
      problems: "HFrEF, EF 30%\nCKD stage 3\nType 2 diabetes\nHypertension",
      disposition: "snf",
      chf: true,
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [
      "Lisinopril 20 mg PO daily",
      "Metoprolol succinate 50 mg PO daily",
      "Furosemide 40 mg PO daily",
      "Metformin 1000 mg PO BID",
      "Ibuprofen 400 mg PO TID PRN pain",
    ].join("\n"),
    hospText: [
      "Lisinopril 20 mg PO daily",
      "Metoprolol succinate 50 mg PO daily",
      "Furosemide 40 mg IV daily",
      "Metformin 1000 mg PO BID",
      "Spironolactone 25 mg PO daily",
      "Ibuprofen 400 mg PO TID PRN pain",
      "Heparin 5000 units subQ q8h",
    ].join("\n"),
    dcText: [
      "Sacubitril/valsartan (Entresto) 49/51 mg PO BID, start today",
      "Lisinopril 20 mg PO daily, continue",
      "Metoprolol succinate 50 mg PO daily, continue",
      "Furosemide 40 mg tabs, take 1 to 2 tablets daily PRN swelling",
      "Spironolactone 25 mg PO daily",
      "Metformin 1000 mg PO BID",
      "Potassium chloride 20 mEq PO daily",
      "Ibuprofen 400 mg PO TID PRN pain",
      "Heparin 5000 units subQ q8h",
    ].join("\n"),
  },
  "af-falls": {
    id: "af-falls",
    real: true,
    title: "Example 4: 82F AF + falls",
    blurb: "Fictional 82-year-old woman. Atrial fibrillation, falls, and dementia. Aspirin only at discharge, a new sleep medicine, an anticholinergic, a higher lisinopril dose, and the home statin left off.",
    patient: {
      age: 82,
      sex: "f",
      weightKg: 62,
      scr: 0.9,
      crclOverride: null,
      k: 4.1,
      mg: 1.9,
      inr: null,
      ef: null,
      sbp: 138,
      dbp: 76,
      childPugh: "",
      lfts: "",
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["afib", "falls", "dementia"],
      problems: "Atrial fibrillation\nFalls\nDementia",
      disposition: "home",
      chf: false,
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [
      "Aspirin 81 mg PO daily",
      "Atorvastatin 40 mg PO nightly",
      "Lisinopril 10 mg PO daily",
      "Metoprolol succinate 25 mg PO daily",
      "Donepezil 5 mg PO daily",
      "Acetaminophen 650 mg PO q6h PRN pain",
    ].join("\n"),
    hospText: [
      "Aspirin 81 mg PO daily",
      "Lisinopril 20 mg PO daily",
      "Metoprolol succinate 25 mg PO daily",
      "Atorvastatin 40 mg PO nightly, held",
      "Zolpidem 5 mg PO nightly",
      "Oxybutynin 5 mg PO BID",
      "Donepezil 5 mg PO daily",
      "Acetaminophen 650 mg PO q6h PRN pain",
    ].join("\n"),
    dcText: [
      "Aspirin 81 mg PO daily",
      "Lisinopril 20 mg PO daily",
      "Metoprolol succinate 25 mg PO daily",
      "Zolpidem 5 mg PO nightly",
      "Oxybutynin 5 mg PO BID",
      "Donepezil 5 mg PO daily",
      "Acetaminophen 650 mg PO q6h PRN pain",
    ].join("\n"),
  },
  cirrhosis: {
    id: "cirrhosis",
    real: true,
    title: "Example 5: 61M cirrhosis + HE",
    blurb: "Fictional 61-year-old man. Cirrhosis, hepatic encephalopathy, and a GI bleed history. Lactulose is missing, acetaminophen is above 2 g/day, and an NSAID, an opioid, and two PPIs are on the discharge list.",
    patient: {
      age: 61,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      crclOverride: null,
      k: 4.0,
      mg: 1.8,
      inr: 1.4,
      ef: null,
      sbp: 112,
      dbp: 68,
      childPugh: "B",
      lfts: "elevated",
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["cirrhosis", "he", "gib"],
      problems: "Cirrhosis\nHepatic encephalopathy\nGI bleed",
      disposition: "home",
      chf: false,
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [
      "Lactulose 20 g PO BID",
      "Furosemide 40 mg PO daily",
      "Spironolactone 50 mg PO daily",
      "Propranolol 20 mg PO BID",
    ].join("\n"),
    hospText: [
      "Lactulose 20 g PO BID",
      "Furosemide 40 mg PO daily",
      "Spironolactone 50 mg PO daily",
      "Propranolol 20 mg PO BID",
      "Pantoprazole 40 mg IV daily",
      "Acetaminophen 1000 mg PO q6h",
      "Oxycodone 5 mg PO q6h PRN pain",
    ].join("\n"),
    dcText: [
      "Ibuprofen 400 mg PO TID PRN pain",
      "Acetaminophen 1000 mg PO q6h",
      "Oxycodone 5 mg PO q6h PRN pain",
      "Pantoprazole 40 mg PO daily",
      "Omeprazole 20 mg PO daily",
      "Furosemide 40 mg PO daily",
      "Spironolactone 50 mg PO daily",
      "Propranolol 20 mg PO BID",
    ].join("\n"),
  },
  transplant: {
    id: "transplant",
    real: true,
    title: "Example 6: 58M transplant + CKD 4",
    blurb: "Fictional 58-year-old man. Kidney transplant and CKD stage 4, with no serum creatinine entered. Tacrolimus plus new fluconazole, mycophenolate left off, gabapentin and metformin against the stage estimate, potassium 5.6.",
    patient: {
      age: 58,
      sex: "m",
      weightKg: 76,
      scr: null,
      crclOverride: null,
      k: 5.6,
      mg: 1.7,
      inr: null,
      ef: null,
      sbp: 128,
      dbp: 74,
      childPugh: "",
      lfts: "",
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["transplant", "ckd4"],
      problems: "Kidney transplant\nCKD stage 4",
      disposition: "home",
      chf: false,
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [
      "Tacrolimus 1 mg PO BID",
      "Mycophenolate 500 mg PO BID",
      "Gabapentin 600 mg PO TID",
      "Metformin 1000 mg PO BID",
      "Lisinopril 5 mg PO daily",
    ].join("\n"),
    hospText: [
      "Tacrolimus 1 mg PO BID",
      "Mycophenolate 500 mg PO BID",
      "Fluconazole 200 mg PO daily",
      "Gabapentin 600 mg PO TID",
      "Metformin 1000 mg PO BID",
      "Lisinopril 5 mg PO daily",
    ].join("\n"),
    dcText: [
      "Tacrolimus 1 mg PO BID",
      "Fluconazole 200 mg PO daily",
      "Gabapentin 600 mg PO TID",
      "Metformin 1000 mg PO BID",
      "Lisinopril 5 mg PO daily",
    ].join("\n"),
  },
  parkinson: {
    id: "parkinson",
    real: true,
    title: "Example 7: 74M Parkinson + QT",
    blurb: "Fictional 74-year-old man. Parkinson disease, a QT history, and a seizure disorder. Carbidopa/levodopa and levetiracetam are missing. Metoclopramide, ondansetron, levofloxacin, and tramadol were added.",
    patient: {
      age: 74,
      sex: "m",
      weightKg: 78,
      scr: 0.9,
      crclOverride: null,
      k: 4.0,
      mg: 2.0,
      inr: null,
      ef: null,
      sbp: 124,
      dbp: 72,
      childPugh: "",
      lfts: "",
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["parkinson", "qt", "seizure"],
      problems: "Parkinson disease\nQT prolongation\nSeizure disorder",
      disposition: "home",
      chf: false,
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [
      "Carbidopa/levodopa 25/100 mg PO TID",
      "Levetiracetam 500 mg PO BID",
      "Amlodipine 5 mg PO daily",
    ].join("\n"),
    hospText: [
      "Amlodipine 5 mg PO daily",
      "Metoclopramide 10 mg PO TID",
      "Ondansetron 4 mg PO q8h PRN nausea",
      "Levofloxacin 750 mg PO daily",
      "Tramadol 50 mg PO q6h PRN pain",
    ].join("\n"),
    dcText: [
      "Amlodipine 5 mg PO daily",
      "Metoclopramide 10 mg PO TID",
      "Ondansetron 4 mg PO q8h PRN nausea",
      "Levofloxacin 750 mg PO daily for 5 days",
      "Tramadol 50 mg PO q6h PRN pain",
    ].join("\n"),
  },
  "hf-valve": {
    id: "hf-valve",
    real: true,
    title: "Example 8: 71M HFrEF + valve",
    blurb: "Fictional 71-year-old man. HFrEF with EF 25%, a mechanical mitral valve, and COPD. Apixaban replaced warfarin. Diltiazem, propranolol, an NSAID, a higher loop dose, spironolactone at potassium 5.4, and lisinopril still on with sacubitril/valsartan.",
    patient: {
      age: 71,
      sex: "m",
      weightKg: 82,
      scr: 1.2,
      crclOverride: null,
      k: 5.4,
      mg: 1.9,
      inr: 2.4,
      ef: 25,
      sbp: 118,
      dbp: 70,
      childPugh: "",
      lfts: "",
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf", "valve", "copd"],
      problems: "HFrEF, EF 25%\nMechanical mitral valve\nCOPD",
      disposition: "home",
      chf: true,
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [
      "Warfarin 5 mg PO daily",
      "Lisinopril 10 mg PO daily",
      "Carvedilol 12.5 mg PO BID",
      "Furosemide 40 mg PO daily",
      "Spironolactone 25 mg PO daily",
      "Atorvastatin 40 mg PO nightly",
    ].join("\n"),
    hospText: [
      "Warfarin 5 mg PO daily, held",
      "Lisinopril 10 mg PO daily",
      "Carvedilol 12.5 mg PO BID",
      "Furosemide 80 mg PO daily",
      "Spironolactone 25 mg PO daily",
      "Diltiazem ER 120 mg PO daily",
      "Apixaban 5 mg PO BID",
      "Atorvastatin 40 mg PO nightly",
    ].join("\n"),
    dcText: [
      "Apixaban 5 mg PO BID",
      "Sacubitril/valsartan 24/26 mg PO BID",
      "Lisinopril 10 mg PO daily",
      "Carvedilol 12.5 mg PO BID",
      "Diltiazem ER 120 mg PO daily",
      "Propranolol 20 mg PO BID",
      "Furosemide 80 mg PO daily",
      "Spironolactone 25 mg PO daily",
      "Ibuprofen 400 mg PO TID PRN pain",
      "Atorvastatin 40 mg PO nightly",
    ].join("\n"),
  },
  "hiv-hf": {
    id: "hiv-hf",
    real: true,
    title: "Example 9: 52M HIV + HFrEF (fictional \u201cRafael Quill\u201d)",
    blurb: "Fictional patient \u201cRafael Quill\u201d, 52-year-old man. HIV on Biktarvy with CD4 160, HFrEF with EF 30%, admitted for volume overload. Teaching points: home TMP-SMX prophylaxis was dropped, calcium carbonate with Biktarvy needs timing counseling (take together with food, or separate by 2 hours), and no SGLT2 inhibitor is on the discharge list.",
    patient: {
      age: 52,
      sex: "m",
      weightKg: 78,
      scr: 1.1,
      crclOverride: null,
      k: 4.4,
      mg: 2.0,
      inr: null,
      ef: 30,
      sbp: 112,
      dbp: 70,
      childPugh: "",
      lfts: "",
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hiv", "hf", "htn"],
      problems: "HIV, CD4 160 (fictional case)\nHFrEF, EF 30%\nHypertension\nGERD",
      disposition: "home",
      chf: true,
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [
      "Biktarvy 1 tab PO daily",
      "Sulfamethoxazole/trimethoprim DS 1 tab PO daily",
      "Sacubitril/valsartan 24/26 mg PO BID",
      "Metoprolol succinate 50 mg PO daily",
      "Spironolactone 12.5 mg PO daily",
      "Furosemide 40 mg PO daily",
      "Calcium carbonate 500 mg PO BID",
    ].join("\n"),
    hospText: [
      "Biktarvy 1 tab PO daily",
      "Furosemide 40 mg IV BID",
      "Metoprolol succinate 25 mg PO daily",
      "Sacubitril/valsartan 24/26 mg PO BID, held",
      "Spironolactone 12.5 mg PO daily",
      "Heparin 5000 units subQ q8h",
      "Calcium carbonate 500 mg PO BID",
    ].join("\n"),
    dcText: [
      "Biktarvy 1 tab PO daily",
      "Calcium carbonate 500 mg PO BID with meals",
      "Sacubitril/valsartan 24/26 mg PO BID",
      "Metoprolol succinate 50 mg PO daily",
      "Spironolactone 12.5 mg PO daily",
      "Furosemide 40 mg PO daily",
    ].join("\n"),
  },
  "tc-hiv-no-art": {
    id: "tc-hiv-no-art",
    signalOnly: true,
    title: "Test case: HIV, no ART at discharge: expect ART gap (high)",
    blurb: "Fictional test case (H1). HIV, no ART at discharge: expect ART gap (high)",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hiv"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: [].join("\n"),
  },
  "tc-hiv-incomplete": {
    id: "tc-hiv-incomplete",
    signalOnly: true,
    title: "Test case: HIV, Truvada alone (or Trizivir / Sunlenca alone): expect incomplete-regimen flag",
    blurb: "Fictional test case (H2,H8,N18). HIV, Truvada alone (or Trizivir / Sunlenca alone): expect incomplete-regimen flag",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hiv"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Truvada 1 tab daily"].join("\n"),
  },
  "tc-hiv-complete": {
    id: "tc-hiv-complete",
    signalOnly: true,
    title: "Test case: HIV, complete ART (Epzicom + Tivicay): expect no ART gap",
    blurb: "Fictional test case (H3,H4,H5,H7). HIV, complete ART (Epzicom + Tivicay): expect no ART gap",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hiv"],
      problems: "CD4 520",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Epzicom 1 tab daily", "Tivicay 50 mg daily"].join("\n"),
  },
  "tc-prep": {
    id: "tc-prep",
    signalOnly: true,
    title: "Test case: PrEP with Apretude, no HIV: expect no ART gap",
    blurb: "Fictional test case (H6). PrEP with Apretude, no HIV: expect no ART gap",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: [],
      problems: "on PrEP",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Apretude 600 mg IM every 2 months"].join("\n"),
  },
  "tc-hiv-switch": {
    id: "tc-hiv-switch",
    signalOnly: true,
    title: "Test case: HIV, home Triumeq changed to Dovato at discharge (planned switch): expect 'changed', not 'missing'",
    blurb: "Fictional test case (H9,N19). HIV, home Triumeq changed to Dovato at discharge (planned switch): expect 'changed', not 'missing'",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hiv"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: ["Triumeq 1 tab daily"].join("\n"),
    dcText: ["Dovato 1 tab daily"].join("\n"),
  },
  "tc-hiv-declined": {
    id: "tc-hiv-declined",
    signalOnly: true,
    title: "Test case: HIV, 'ART declined by patient': expect ART gap allowed but not high",
    blurb: "Fictional test case (H10). HIV, 'ART declined by patient': expect ART gap allowed but not high",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hiv"],
      problems: "ART declined by patient",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: [].join("\n"),
  },
  "tc-hiv-pjp": {
    id: "tc-hiv-pjp",
    signalOnly: true,
    title: "Test case: HIV, CD4 80, Biktarvy, no PJP prophylaxis: expect PJP prophylaxis gap",
    blurb: "Fictional test case (H11). HIV, CD4 80, Biktarvy, no PJP prophylaxis: expect PJP prophylaxis gap",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hiv"],
      problems: "CD4 80",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Biktarvy 1 tab daily"].join("\n"),
  },
  "tc-hiv-dropped": {
    id: "tc-hiv-dropped",
    signalOnly: true,
    title: "Test case: HIV, home Biktarvy dropped, none at discharge: expect ART missing (high)",
    blurb: "Fictional test case (N20). HIV, home Biktarvy dropped, none at discharge: expect ART missing (high)",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hiv"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: ["Biktarvy 1 tab daily"].join("\n"),
    dcText: ["lisinopril 10 mg daily"].join("\n"),
  },
  "tc-dm1-pump-note": {
    id: "tc-dm1-pump-note",
    signalOnly: true,
    title: "Test case: type 1 diabetes, pump mentioned in notes: expect insulin-plan confirm (not high)",
    blurb: "Fictional test case (D1,D3). type 1 diabetes, pump mentioned in notes: expect insulin-plan confirm (not high)",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["dm1"],
      problems: "insulin pump",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["lisinopril 10 mg daily"].join("\n"),
  },
  "tc-dm1-pump-dc": {
    id: "tc-dm1-pump-dc",
    signalOnly: true,
    title: "Test case: type 1 diabetes, insulin pump on discharge list: expect no insulin gap",
    blurb: "Fictional test case (D2,D4). type 1 diabetes, insulin pump on discharge list: expect no insulin gap",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["dm1"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["insulin lispro via pump"].join("\n"),
  },
  "tc-vte-treated": {
    id: "tc-vte-treated",
    signalOnly: true,
    title: "Test case: VTE (acute DVT) on warfarin: expect no 'no anticoagulant' flag",
    blurb: "Fictional test case (V1,V2). VTE (acute DVT) on warfarin: expect no 'no anticoagulant' flag",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["vte"],
      problems: "acute DVT",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["warfarin 5 mg daily"].join("\n"),
  },
  "tc-vte-none": {
    id: "tc-vte-none",
    signalOnly: true,
    title: "Test case: VTE checked, no anticoagulant: expect VTE no-anticoagulant flag",
    blurb: "Fictional test case (V3). VTE checked, no anticoagulant: expect VTE no-anticoagulant flag",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["vte"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["atorvastatin 20 mg daily"].join("\n"),
  },
  "tc-asthma-ics": {
    id: "tc-asthma-ics",
    signalOnly: true,
    title: "Test case: asthma on Breo Ellipta (ICS-containing): expect no GINA gap",
    blurb: "Fictional test case (A1,A2,A3). asthma on Breo Ellipta (ICS-containing): expect no GINA gap",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["asthma"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Breo Ellipta 1 puff daily"].join("\n"),
  },
  "tc-asthma-none": {
    id: "tc-asthma-none",
    signalOnly: true,
    title: "Test case: asthma, no inhalers: expect GINA no-ICS flag",
    blurb: "Fictional test case (A4). asthma, no inhalers: expect GINA no-ICS flag",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["asthma"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["lisinopril 10 mg daily"].join("\n"),
  },
  "tc-oud-moud": {
    id: "tc-oud-moud",
    signalOnly: true,
    title: "Test case: OUD on Sublocade with naloxone: expect no 'no MOUD' flag",
    blurb: "Fictional test case (O1,O2,O3). OUD on Sublocade with naloxone: expect no 'no MOUD' flag",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["oud"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Sublocade 300 mg monthly", "naloxone 4 mg nasal prn"].join("\n"),
  },
  "tc-oud-none": {
    id: "tc-oud-none",
    signalOnly: true,
    title: "Test case: OUD, no MOUD, no naloxone: expect MOUD and naloxone flags",
    blurb: "Fictional test case (O4). OUD, no MOUD, no naloxone: expect MOUD and naloxone flags",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["oud"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["lisinopril 10 mg daily"].join("\n"),
  },
  "tc-af-low": {
    id: "tc-af-low",
    signalOnly: true,
    title: "Test case: AF, 60M, HTN only (CHA2DS2-VASc 1), no anticoagulant: expect moderate, not high",
    blurb: "Fictional test case (F1). AF, 60M, HTN only (CHA2DS2-VASc 1), no anticoagulant: expect moderate, not high",
    patient: {
      age: 60,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["afib", "htn"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["amlodipine 5 mg daily"].join("\n"),
  },
  "tc-af-bleed": {
    id: "tc-af-bleed",
    signalOnly: true,
    title: "Test case: AF, 78M, 'h/o GI bleed, anticoagulation held by cardiology': expect moderate confirm, not high",
    blurb: "Fictional test case (F2,F3,N14,N15,V1,V2,V4,V5). AF, 78M, 'h/o GI bleed, anticoagulation held by cardiology': expect moderate confirm, not high",
    patient: {
      age: 78,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["afib", "htn", "dm2"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "h/o GI bleed, anticoagulation held by cardiology",
    },
    ptaText: [].join("\n"),
    dcText: ["metoprolol succinate 50 mg daily"].join("\n"),
  },
  "tc-af-high": {
    id: "tc-af-high",
    signalOnly: true,
    title: "Test case: AF, 80F, HTN + DM (score 5), no anticoagulant: expect high",
    blurb: "Fictional test case (F4). AF, 80F, HTN + DM (score 5), no anticoagulant: expect high",
    patient: {
      age: 80,
      sex: "f",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["afib", "htn", "dm2"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["metoprolol succinate 50 mg daily"].join("\n"),
  },
  "tc-af-neg": {
    id: "tc-af-neg",
    signalOnly: true,
    title: "Test case (negative control): AF, 'denies melena, hematochezia': expect high",
    blurb: "Fictional test case (V6,V7,V8). AF, 'denies melena, hematochezia': expect high",
    patient: {
      age: 80,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["afib", "htn"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "denies melena, hematochezia",
    },
    ptaText: [].join("\n"),
    dcText: ["metoprolol succinate 50 mg daily"].join("\n"),
  },
  "tc-af-brbpr": {
    id: "tc-af-brbpr",
    signalOnly: true,
    title: "Test case: AF, 'BRBPR' / 'bright red blood per rectum': expect moderate confirm, not high",
    blurb: "Fictional test case (V3,V9). AF, 'BRBPR' / 'bright red blood per rectum': expect moderate confirm, not high",
    patient: {
      age: 76,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["afib"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "BRBPR",
    },
    ptaText: [].join("\n"),
    dcText: ["metoprolol succinate 50 mg daily"].join("\n"),
  },
  "tc-af-dc": {
    id: "tc-af-dc",
    signalOnly: true,
    title: "Test case: AF, 'Xarelto D/C by GI': expect moderate confirm, not high",
    blurb: "Fictional test case (V10). AF, 'Xarelto D/C by GI': expect moderate confirm, not high",
    patient: {
      age: 80,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["afib", "htn"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "Xarelto D/C by GI",
    },
    ptaText: ["Xarelto 20 mg daily"].join("\n"),
    dcText: ["metoprolol succinate 50 mg daily"].join("\n"),
  },
  "tc-pad-compass": {
    id: "tc-pad-compass",
    signalOnly: true,
    title: "Test case: PAD on rivaroxaban 2.5 bid + aspirin: expect no antiplatelet gap",
    blurb: "Fictional test case (P1). PAD on rivaroxaban 2.5 bid + aspirin: expect no antiplatelet gap",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["pad"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Xarelto 2.5 mg bid", "aspirin 81 mg daily", "atorvastatin 80 mg daily"].join("\n"),
  },
  "tc-pad-none": {
    id: "tc-pad-none",
    signalOnly: true,
    title: "Test case: PAD, no antithrombotic: expect antiplatelet gap",
    blurb: "Fictional test case (P2). PAD, no antithrombotic: expect antiplatelet gap",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["pad"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["atorvastatin 80 mg daily"].join("\n"),
  },
  "tc-ckd-uacr-low": {
    id: "tc-ckd-uacr-low",
    signalOnly: true,
    title: "Test case: CKD 3a, UACR 12, no diabetes: expect no SGLT2 flag",
    blurb: "Fictional test case (K1). CKD 3a, UACR 12, no diabetes: expect no SGLT2 flag",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 50,
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["ckd3a"],
      problems: "UACR 12",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["atorvastatin 20 mg daily"].join("\n"),
  },
  "tc-ckd-sglt2": {
    id: "tc-ckd-sglt2",
    signalOnly: true,
    title: "Test case: CKD 3b, UACR unknown, no diabetes: expect SGLT2 consider/clarify",
    blurb: "Fictional test case (K2). CKD 3b, UACR unknown, no diabetes: expect SGLT2 consider/clarify",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 38,
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["ckd3b"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["atorvastatin 20 mg daily"].join("\n"),
  },
  "tc-ckd-ras-clarify": {
    id: "tc-ckd-ras-clarify",
    signalOnly: true,
    title: "Test case: CKD + HTN, UACR 12: expect ACEi/ARB consider (info)",
    blurb: "Fictional test case (K3). CKD + HTN, UACR 12, amlodipine: expect ACEi/ARB consider (info)",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 50,
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["ckd", "htn"],
      problems: "UACR 12",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["amlodipine 5 mg daily", "atorvastatin 40 mg daily"].join("\n"),
  },
  "tc-ckd-dm-lowalb": {
    id: "tc-ckd-dm-lowalb",
    signalOnly: true,
    title: "Test case: CKD + DM + HTN, UACR 12: expect ACEi/ARB consider (info)",
    blurb: "Fictional test case (K3). CKD + DM + HTN, UACR 12, amlodipine: expect ACEi/ARB consider (info)",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 50,
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["ckd", "dm2", "htn"],
      problems: "UACR 12",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["amlodipine 5 mg daily", "atorvastatin 40 mg daily"].join("\n"),
  },
  "tc-ras-merged": {
    id: "tc-ras-merged",
    signalOnly: true,
    title: "Test case: CKD + diabetes + HTN, UACR 300: expect 1 merged ACEi/ARB card + 1 finerenone card",
    blurb: "Fictional test case (N16,V11). CKD + diabetes + HTN, UACR 300: expect 1 merged ACEi/ARB card + 1 finerenone card",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 50,
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["ckd", "dm2", "htn"],
      problems: "UACR 300",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["amlodipine 5 mg daily", "Jardiance 10 mg daily", "atorvastatin 40 mg daily"].join("\n"),
  },
  "tc-ras-normal-uacr": {
    id: "tc-ras-normal-uacr",
    signalOnly: true,
    title: "Test case: CKD + diabetes + HTN, urine albumin/creatinine ratio 8 mg/g: expect only an info ACEi/ARB consider (CKD + HTN without albuminuria), no finerenone",
    blurb: "Fictional test case (N17). CKD + diabetes + HTN, urine albumin/creatinine ratio 8 mg/g: expect only an info ACEi/ARB consider (CKD + HTN without albuminuria), no finerenone",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 50,
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["ckd", "dm2", "htn"],
      problems: "urine albumin/creatinine ratio 8 mg/g",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["amlodipine 5 mg daily", "Jardiance 10 mg daily", "atorvastatin 40 mg daily"].join("\n"),
  },
  "tc-cad-stable": {
    id: "tc-cad-stable",
    signalOnly: true,
    title: "Test case: stable CAD on aspirin + atorvastatin: expect no P2Y12, no post-MI beta-blocker card",
    blurb: "Fictional test case (C1,C2,C3,C6,N1). stable CAD on aspirin + atorvastatin: expect no P2Y12, no post-MI beta-blocker card",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["cad"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["aspirin 81 mg daily", "atorvastatin 80 mg daily", "nitroglycerin 0.4 mg SL prn"].join("\n"),
  },
  "tc-cad-old": {
    id: "tc-cad-old",
    signalOnly: true,
    title: "Test case: 'CAD s/p stent 2015' / 'MI 2019' / 'PCI 2024' (old event): expect no P2Y12 card",
    blurb: "Fictional test case (C4,C7,N4,N12). 'CAD s/p stent 2015' / 'MI 2019' / 'PCI 2024' (old event): expect no P2Y12 card",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: [],
      problems: "CAD s/p stent 2015",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["aspirin 81 mg daily", "atorvastatin 80 mg daily"].join("\n"),
  },
  "tc-cad-recent": {
    id: "tc-cad-recent",
    signalOnly: true,
    title: "Test case: 'NSTEMI s/p PCI 10/2026', aspirin only: expect P2Y12 card (moderate)",
    blurb: "Fictional test case (C5,N3,N11). 'NSTEMI s/p PCI 10/2026', aspirin only: expect P2Y12 card (moderate)",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: [],
      problems: "NSTEMI s/p PCI 10/2026",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["aspirin 81 mg daily", "atorvastatin 80 mg daily"].join("\n"),
  },
  "tc-acs-box": {
    id: "tc-acs-box",
    signalOnly: true,
    title: "Test case: recent ACS box checked, aspirin only: expect P2Y12 moderate + beta-blocker card",
    blurb: "Fictional test case (N2,V19). recent ACS box checked, aspirin only: expect P2Y12 moderate + beta-blocker card",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["acs"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["aspirin 81 mg daily", "atorvastatin 80 mg daily", "nitroglycerin 0.4 mg SL prn"].join("\n"),
  },
  "tc-mi-undated": {
    id: "tc-mi-undated",
    signalOnly: true,
    title: "Test case: 'history of MI', no date: expect P2Y12 info card (confirm date)",
    blurb: "Fictional test case (N5). 'history of MI', no date: expect P2Y12 info card (confirm date)",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: [],
      problems: "history of MI",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["aspirin 81 mg daily", "atorvastatin 80 mg daily", "nitroglycerin 0.4 mg SL prn"].join("\n"),
  },
  "tc-cabg": {
    id: "tc-cabg",
    signalOnly: true,
    title: "Test case: 'CABG 9/2026' only: expect no P2Y12 card",
    blurb: "Fictional test case (N6). 'CABG 9/2026' only: expect no P2Y12 card",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: [],
      problems: "CABG 9/2026",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["aspirin 81 mg daily", "atorvastatin 80 mg daily", "nitroglycerin 0.4 mg SL prn"].join("\n"),
  },
  "tc-pci-oac": {
    id: "tc-pci-oac",
    signalOnly: true,
    title: "Test case: recent PCI 11/2026 on apixaban + aspirin: expect P2Y12 confirm, not high",
    blurb: "Fictional test case (N7). recent PCI 11/2026 on apixaban + aspirin: expect P2Y12 confirm, not high",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["afib"],
      problems: "PCI 11/2026",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Eliquis 5 mg bid", "aspirin 81 mg daily", "atorvastatin 80 mg daily", "nitroglycerin 0.4 mg SL prn"].join("\n"),
  },
  "tc-postmi-hfref": {
    id: "tc-postmi-hfref",
    signalOnly: true,
    title: "Test case: post-MI (recent box) + HFrEF EF 30, no beta blocker: expect 1 merged beta-blocker card",
    blurb: "Fictional test case (N8,V12,V13). post-MI (recent box) + HFrEF EF 30, no beta blocker: expect 1 merged beta-blocker card",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: 30,
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["acs", "hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["aspirin 81 mg daily", "clopidogrel 75 mg daily", "atorvastatin 80 mg daily", "Entresto 24/26 mg bid", "spironolactone 25 mg daily", "Jardiance 10 mg daily"].join("\n"),
  },
  "tc-cad-sapt": {
    id: "tc-cad-sapt",
    signalOnly: true,
    title: "Test case: stable CAD, no antiplatelet: expect single-antiplatelet gap",
    blurb: "Fictional test case (N9). stable CAD, no antiplatelet: expect single-antiplatelet gap",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["cad"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["atorvastatin 80 mg daily"].join("\n"),
  },
  "tc-cad-clopi": {
    id: "tc-cad-clopi",
    signalOnly: true,
    title: "Test case: stable CAD, clopidogrel monotherapy, aspirin allergy: expect no antiplatelet gap",
    blurb: "Fictional test case (N10). stable CAD, clopidogrel monotherapy, aspirin allergy: expect no antiplatelet gap",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "aspirin (hives)",
      allergyClasses: [],
      problemIds: ["cad"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["clopidogrel 75 mg daily", "atorvastatin 80 mg daily"].join("\n"),
  },
  "tc-cad-ef": {
    id: "tc-cad-ef",
    signalOnly: true,
    title: "Test case: stable CAD + EF 35, no beta blocker: expect beta-blocker card (CAD + reduced EF)",
    blurb: "Fictional test case (N13). stable CAD + EF 35, no beta blocker: expect beta-blocker card (CAD + reduced EF)",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: 35,
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["cad"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["aspirin 81 mg daily", "atorvastatin 80 mg daily", "nitroglycerin 0.4 mg SL prn"].join("\n"),
  },
  "tc-hf-pef-edema-loop": {
    id: "tc-hf-pef-edema-loop",
    signalOnly: true,
    title: "Test case: HFpEF EF 60 with leg edema and no loop diuretic: expect a moderate loop-diuretic card",
    blurb: "Fictional test case (v69-1). HFpEF EF 60 with leg edema and no loop diuretic: expect a moderate loop-diuretic card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "60",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "bilateral leg edema",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Jardiance 10 mg daily", "amlodipine 5 mg daily"].join("\n"),
  },
  "tc-hf-edema-resolved-lines": {
    id: "tc-hf-edema-resolved-lines",
    signalOnly: true,
    title: "Test case: HFpEF with \"resolved\" and \"edema\" on separate lines: expect no loop-diuretic card",
    blurb: "Fictional test case (v69-1). HFpEF with \"resolved\" and \"edema\" on separate lines: expect no loop-diuretic card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "60",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "resolved\nedema",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Jardiance 10 mg daily"].join("\n"),
  },
  "tc-hf-euvolemic-summary": {
    id: "tc-hf-euvolemic-summary",
    signalOnly: true,
    title: "Test case: HFrEF EF 30, euvolemic, no MRA, no loop: expect summary \"Loop diuretic: only if congested\", no loop card",
    blurb: "Fictional test case (v69-1). HFrEF EF 30, euvolemic, no MRA, no loop: expect summary \"Loop diuretic: only if congested\", no loop card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "euvolemic on exam",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "Jardiance 10 mg daily"].join("\n"),
  },
  "tc-hf-flecainide-hfref": {
    id: "tc-hf-flecainide-hfref",
    signalOnly: true,
    title: "Test case: HFrEF EF 30 on flecainide: expect a high class I antiarrhythmic card and an Avoid in HF tag",
    blurb: "Fictional test case (v69-2). HFrEF EF 30 on flecainide: expect a high class I antiarrhythmic card and an Avoid in HF tag",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily", "flecainide 50 mg bid"].join("\n"),
  },
  "tc-hf-alogliptin": {
    id: "tc-hf-alogliptin",
    signalOnly: true,
    title: "Test case: HFpEF on Nesina (alogliptin): expect a moderate DPP-4 card (switch to sitagliptin, linagliptin, or an SGLT2i)",
    blurb: "Fictional test case (v69-2). HFpEF on Nesina (alogliptin): expect a moderate DPP-4 card (switch to sitagliptin, linagliptin, or an SGLT2i)",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "55",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf", "dm2"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Nesina 25 mg daily", "Jardiance 10 mg daily", "furosemide 20 mg daily"].join("\n"),
  },
  "tc-hf-itraconazole": {
    id: "tc-hf-itraconazole",
    signalOnly: true,
    title: "Test case: HFrEF on itraconazole for onychomycosis: expect a moderate itraconazole card and an Avoid in HF tag",
    blurb: "Fictional test case (v69-steer). HFrEF on itraconazole for onychomycosis: expect a moderate itraconazole card and an Avoid in HF tag",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily", "itraconazole 200 mg daily x 12 weeks for onychomycosis"].join("\n"),
  },
  "tc-hf-avoid-tags": {
    id: "tc-hf-avoid-tags",
    signalOnly: true,
    title: "Test case: HFrEF on ibuprofen, diltiazem, and pioglitazone: expect one card each and an Avoid in HF tag on each row",
    blurb: "Fictional test case (v69-steer). HFrEF on ibuprofen, diltiazem, and pioglitazone: expect one card each and an Avoid in HF tag on each row",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily", "ibuprofen 400 mg tid", "diltiazem ER 120 mg daily", "pioglitazone 15 mg daily"].join("\n"),
  },
  "tc-hf-stage-a": {
    id: "tc-hf-stage-a",
    signalOnly: true,
    title: "Test case: \"Stage A heart failure\" typed with HTN, on ibuprofen: expect no heart-failure review cards",
    blurb: "Fictional test case (v69-4). \"Stage A heart failure\" typed with HTN, on ibuprofen: expect no heart-failure review cards",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["htn"],
      problems: "Stage A heart failure",
      chf: true,
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["lisinopril 10 mg daily", "ibuprofen 400 mg tid"].join("\n"),
  },
  "tc-hf-stage-b-typed-ef": {
    id: "tc-hf-stage-b-typed-ef",
    signalOnly: true,
    title: "Test case: \"Asymptomatic LV dysfunction, EF 35%\" typed only: expect ACEi/ARB and beta blocker cards, no MRA or SGLT2i",
    blurb: "Fictional test case (v69-4). \"Asymptomatic LV dysfunction, EF 35%\" typed only: expect ACEi/ARB and beta blocker cards, no MRA or SGLT2i",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: [],
      problems: "Asymptomatic LV dysfunction, EF 35%",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["atorvastatin 40 mg daily"].join("\n"),
  },
  "tc-hf-impef-no-gdmt": {
    id: "tc-hf-impef-no-gdmt",
    signalOnly: true,
    title: "Test case: HFimpEF EF 55 discharged on furosemide only: expect continue-GDMT card and moderate pillar cards",
    blurb: "Fictional test case (v69-3). HFimpEF EF 55 discharged on furosemide only: expect continue-GDMT card and moderate pillar cards",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "55",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "HF with improved EF (EF 30% in 2024, now 55%)",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["furosemide 20 mg daily"].join("\n"),
  },
  "tc-hf-arni-switch": {
    id: "tc-hf-arni-switch",
    signalOnly: true,
    title: "Test case: HFrEF EF 30 on lisinopril with the other pillars: expect an info ARNI-switch card (36 h washout)",
    blurb: "Fictional test case (v69-5). HFrEF EF 30 on lisinopril with the other pillars: expect an info ARNI-switch card (36 h washout)",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["lisinopril 10 mg daily", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily"].join("\n"),
  },
  "tc-hf-hidn-criteria": {
    id: "tc-hf-hidn-criteria",
    signalOnly: true,
    title: "Test case: Self-identified Black, NYHA III, HFrEF on all four pillars: expect H-ISDN card",
    blurb: "Fictional test case (v69-5). Self-identified Black, NYHA III, HFrEF on all four pillars: expect H-ISDN card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "self-identified African American, NYHA III",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily"].join("\n"),
  },
  "tc-hf-hidn-not-met": {
    id: "tc-hf-hidn-not-met",
    signalOnly: true,
    title: "Test case: Self-identified Black, HFrEF, no NYHA class and no GDMT yet: expect no H-ISDN card",
    blurb: "Fictional test case (v69-5). Self-identified Black, HFrEF, no NYHA class and no GDMT yet: expect no H-ISDN card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "self-identified African American",
    },
    ptaText: [].join("\n"),
    dcText: ["furosemide 40 mg daily"].join("\n"),
  },
  "tc-hf-ivabradine": {
    id: "tc-hf-ivabradine",
    signalOnly: true,
    title: "Test case: HFrEF EF 30, sinus rhythm, resting HR 82 on carvedilol: expect an info ivabradine card",
    blurb: "Fictional test case (v69-5). HFrEF EF 30, sinus rhythm, resting HR 82 on carvedilol: expect an info ivabradine card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "sinus rhythm, resting HR 82",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "carvedilol 25 mg bid", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily"].join("\n"),
  },
  "tc-hf-vericiguat-nitrate": {
    id: "tc-hf-vericiguat-nitrate",
    signalOnly: true,
    title: "Test case: HFrEF on Verquvo and Imdur: expect a high vericiguat-nitrate card",
    blurb: "Fictional test case (v69-5). HFrEF on Verquvo and Imdur: expect a high vericiguat-nitrate card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily", "Verquvo 2.5 mg daily", "Imdur 30 mg daily"].join("\n"),
  },
  "tc-hf-vericiguat-worsening": {
    id: "tc-hf-vericiguat-worsening",
    signalOnly: true,
    title: "Test case: HFrEF admitted for an HF exacerbation, on all four pillars: expect an info vericiguat card",
    blurb: "Fictional test case (v69-5). HFrEF admitted for an HF exacerbation, on all four pillars: expect an info vericiguat card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "admitted for HF exacerbation, IV diuresis",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily"].join("\n"),
  },
  "tc-hf-canagliflozin": {
    id: "tc-hf-canagliflozin",
    signalOnly: true,
    title: "Test case: HFrEF with canagliflozin as the only SGLT2i: expect an info switch card (dapagliflozin, empagliflozin, or sotagliflozin)",
    blurb: "Fictional test case (v69-5). HFrEF with canagliflozin as the only SGLT2i: expect an info switch card (dapagliflozin, empagliflozin, or sotagliflozin)",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Invokana 100 mg daily", "furosemide 40 mg daily"].join("\n"),
  },
  "tc-hf-impef-history-ef-now": {
    id: "tc-hf-impef-history-ef-now",
    signalOnly: true,
    title: "Test case: HF with \"history of HFrEF, EF now 55%\" discharged on furosemide only: expect the continue-GDMT card and moderate pillar cards",
    blurb: "Fictional test case (v71-1). HF with \"history of HFrEF, EF now 55%\" discharged on furosemide only: expect the continue-GDMT card and moderate pillar cards",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "history of HFrEF, EF now 55%",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["furosemide 20 mg daily"].join("\n"),
  },
  "tc-hf-pre-hf-risk": {
    id: "tc-hf-pre-hf-risk",
    signalOnly: true,
    title: "Test case: \"Pre-HF\" and \"high risk for CHF\" typed with HTN and diabetes: expect no heart-failure review and no heart-failure SGLT2i card",
    blurb: "Fictional test case (v71-2). \"Pre-HF\" and \"high risk for CHF\" typed with HTN and diabetes: expect no heart-failure review and no heart-failure SGLT2i card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["htn", "dm2"],
      problems: "pre-HF; high risk for CHF",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["lisinopril 10 mg daily", "metformin 500 mg bid"].join("\n"),
  },
  "tc-hf-stage-b-bare": {
    id: "tc-hf-stage-b-bare",
    signalOnly: true,
    title: "Test case: \"Stage B, asymptomatic, EF 35%\" typed only: expect the Stage B checks (ACEi/ARB, beta blocker, Stage B note), no MRA or SGLT2i push",
    blurb: "Fictional test case (v71-3). \"Stage B, asymptomatic, EF 35%\" typed only: expect the Stage B checks (ACEi/ARB, beta blocker, Stage B note), no MRA or SGLT2i push",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: [],
      problems: "Stage B, asymptomatic, EF 35%",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["atorvastatin 40 mg daily"].join("\n"),
  },
  "tc-hf-ef-range-lower": {
    id: "tc-hf-ef-range-lower",
    signalOnly: true,
    title: "Test case: HF with \"EF 38-45%\" typed: the lower number (38) is used, so expect HFrEF checks and an info \"confirm the EF\" card",
    blurb: "Fictional test case (v71-a). HF with \"EF 38-45%\" typed: the lower number (38) is used, so expect HFrEF checks and an info \"confirm the EF\" card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "EF 38-45%",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["atorvastatin 20 mg daily"].join("\n"),
  },
  "tc-hf-ef-dated-series": {
    id: "tc-hf-ef-dated-series",
    signalOnly: true,
    title: "Test case: HF with \"EF 25% on 3/2026, 40% on 11/2026\" typed: the latest value (40) is used, so expect HFrEF checks and no HFimpEF card",
    blurb: "Fictional test case (v71-4). HF with \"EF 25% on 3/2026, 40% on 11/2026\" typed: the latest value (40) is used, so expect HFrEF checks and no HFimpEF card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "EF 25% on 3/2026, 40% on 11/2026",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["atorvastatin 20 mg daily"].join("\n"),
  },
  "tc-hf-hidn-nyha-2-3": {
    id: "tc-hf-hidn-nyha-2-3",
    signalOnly: true,
    title: "Test case: Self-identified Black, \"NYHA II-III\", HFrEF on all four pillars: expect no H-ISDN card (needs NYHA III-IV)",
    blurb: "Fictional test case (v71-b). Self-identified Black, \"NYHA II-III\", HFrEF on all four pillars: expect no H-ISDN card (needs NYHA III-IV)",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "self-identified African American, NYHA II-III",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily"].join("\n"),
  },
  "tc-hf-arni-low-bp": {
    id: "tc-hf-arni-low-bp",
    signalOnly: true,
    title: "Test case: HFrEF EF 30 on lisinopril with the other pillars and SBP 88: expect the info ARNI-switch card with a low blood pressure caution",
    blurb: "Fictional test case (v71-c). HFrEF EF 30 on lisinopril with the other pillars and SBP 88: expect the info ARNI-switch card with a low blood pressure caution",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 88,
      dbp: 50,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["lisinopril 20 mg daily", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily"].join("\n"),
  },
  "tc-hf-negated-family": {
    id: "tc-hf-negated-family",
    signalOnly: true,
    title: "Test case: \"no CHF\" and \"family history of heart failure\" typed with hypertension: expect no heart-failure review and no heart-failure SGLT2i card",
    blurb: "Fictional test case (v72-1). \"no CHF\" and \"family history of heart failure\" typed with hypertension: expect no heart-failure review and no heart-failure SGLT2i card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["htn"],
      problems: "no CHF; family history of heart failure",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["lisinopril 10 mg daily"].join("\n"),
  },
  "tc-hf-risk-factors": {
    id: "tc-hf-risk-factors",
    signalOnly: true,
    title: "Test case: \"HF risk factors\" and \"risk factors for heart failure\" typed with hypertension and diabetes: expect no heart-failure review and no heart-failure SGLT2i card",
    blurb: "Fictional test case (v72-2). \"HF risk factors\" and \"risk factors for heart failure\" typed with hypertension and diabetes: expect no heart-failure review and no heart-failure SGLT2i card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["htn", "dm2"],
      problems: "HF risk factors; risk factors for heart failure",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["lisinopril 10 mg daily", "metformin 500 mg bid"].join("\n"),
  },
  "tc-hf-hidn-nyha-3b": {
    id: "tc-hf-hidn-nyha-3b",
    signalOnly: true,
    title: "Test case: Self-identified Black, \"NYHA IIIb\", HFrEF on all four pillars: NYHA IIIb counts as class III, so expect the H-ISDN card",
    blurb: "Fictional test case (v72-3). Self-identified Black, \"NYHA IIIb\", HFrEF on all four pillars: NYHA IIIb counts as class III, so expect the H-ISDN card",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "30",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "self-identified African American, NYHA IIIb",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily"].join("\n"),
  },
  "tc-hf-year-ef-series": {
    id: "tc-hf-year-ef-series",
    signalOnly: true,
    title: "Test case: HF with \"EF 25% in 2025, 45% in 2026\" typed: the latest year (45) is used, so expect the HFimpEF continue-GDMT card and no HFrEF pillar gaps",
    blurb: "Fictional test case (v72-5). HF with \"EF 25% in 2025, 45% in 2026\" typed: the latest year (45) is used, so expect the HFimpEF continue-GDMT card and no HFrEF pillar gaps",
    patient: {
      age: 66,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: 60,
      ef: "",
      sbp: 124,
      dbp: 74,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "EF 25% in 2025, 45% in 2026",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "Toprol XL 25 mg daily", "spironolactone 25 mg daily", "Jardiance 10 mg daily", "furosemide 40 mg daily"].join("\n"),
  },
  "tc-hfref-alone": {
    id: "tc-hfref-alone",
    signalOnly: true,
    title: "Test case: HFrEF EF 30 alone, no beta blocker: expect beta-blocker card present",
    blurb: "Fictional test case (V14). HFrEF EF 30 alone, no beta blocker: expect beta-blocker card present",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: 30,
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["Entresto 24/26 mg bid", "spironolactone 25 mg daily", "Jardiance 10 mg daily"].join("\n"),
  },
  "tc-htn-none": {
    id: "tc-htn-none",
    signalOnly: true,
    title: "Test case: HTN alone, no antihypertensive: expect 'no antihypertensive' card (moderate); no compelling ACEi/ARB card",
    blurb: "Fictional test case (V15). HTN alone, no antihypertensive: expect 'no antihypertensive' card (moderate); no compelling ACEi/ARB card",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["htn"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: [].join("\n"),
  },
  "tc-htn-amlodipine": {
    id: "tc-htn-amlodipine",
    signalOnly: true,
    title: "Test case: HTN alone on amlodipine: expect no compelling ACEi/ARB card",
    blurb: "Fictional test case (V16). HTN alone on amlodipine: expect no compelling ACEi/ARB card",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["htn"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["amlodipine 5 mg daily"].join("\n"),
  },
  "tc-dm-htn-uacr-unknown": {
    id: "tc-dm-htn-uacr-unknown",
    signalOnly: true,
    title: "Test case: diabetes + HTN, UACR unknown, amlodipine: expect 1 ACEi/ARB card (clarify: check UACR)",
    blurb: "Fictional test case (V17). diabetes + HTN, UACR unknown, amlodipine: expect 1 ACEi/ARB card (clarify: check UACR)",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: "",
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["dm2", "htn"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["amlodipine 5 mg daily", "atorvastatin 40 mg daily"].join("\n"),
  },
  "tc-cad-htn-hfref": {
    id: "tc-cad-htn-hfref",
    signalOnly: true,
    title: "Test case: stable CAD + HTN + HFrEF EF 35: expect 1 RAS card and 1 beta-blocker card",
    blurb: "Fictional test case (V18). stable CAD + HTN + HFrEF EF 35: expect 1 RAS card and 1 beta-blocker card",
    patient: {
      age: 62,
      sex: "m",
      weightKg: 80,
      scr: 1.0,
      k: 4.2,
      egfr: "",
      ef: 35,
      sbp: 128,
      dbp: 76,
      allergiesText: "NKDA",
      allergyClasses: [],
      problemIds: ["cad", "htn", "hf"],
      problems: "",
      disposition: "home",
      dischargeDate: "2026-12-08",
      monitoringNotes: "",
    },
    ptaText: [].join("\n"),
    dcText: ["aspirin 81 mg daily", "atorvastatin 80 mg daily", "furosemide 40 mg daily"].join("\n"),
  },
};


function exampleInput(id) {
  const example = EXAMPLES[id];
  if (!example) throw new Error(`Unknown example ${id}`);
  const problemIds = (example.patient.problemIds || []).slice();
  const patient = {
    ...example.patient,
    allergyClasses: (example.patient.allergyClasses || []).slice(),
    problemIds,
  };
  if (problemIds.length) patient.problems = mergeProblems(problemIds, patient.problems || "");
  return {
    patient,
    ptaText: example.ptaText,
    hospText: example.hospText || "",
    dcText: example.dcText,
  };
}

/**
 * Turn raw OCR text into one medication per line.
 * Drops page chrome and merges sig fragments onto the drug line.
 * Does not call a network or keep the image.
 */

const JUNK = [
  /^(medication lists?|med list|medications|prior to admission|pta medication|discharge medications?|discharge medication list|after[- ]visit|avs\b|home medications?|current medications?|active medications?|scheduled medications?)\b/i,
  /^(page \d+|printed|confidential|do not share|epic\b|health ?connect|my ?chart|patient name|name\s*:|dob\b|date of birth|mrn\b|medical record|account number|attending|provider\s*:|allergies\s*:|nkda\b|nka\b|date\s*:|time\s*:)/i,
  /^page\s+\d+\s+of\s+\d+/i,
  /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/,
  /^\d{1,3}$/,
  /^[_\-.= ]{3,}$/,
  /^(start|change|continue|stop|new|changed|omitted)$/i,
];

const CONTINUATION = /^(take|takes|taking|give|administer|by mouth|orally|with food|with meals|with a meal|as directed|until finished|as needed|for \d+\s*(day|days|week|weeks)|x\s*\d+\s*(day|days)|twice (?:a )?day|twice daily|once daily|every \d+\s*hours?|every morning|every evening|at bedtime|by subcutaneous|subcutaneous(?:ly)?)\b/i;

function tidy(line) {
  return String(line || "")
    .replace(/[|]/g, "I")
    .replace(/\bmq\b/gi, "mg")
    .replace(/\bP0\b/g, "PO")
    .replace(/^[\s>*•·\-–—*]+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isJunk(line) {
  if (!line) return true;
  if (JUNK.some((re) => re.test(line))) return true;
  const letters = line.replace(/[^A-Za-z]/g, "");
  if (letters.length < 3 && !/\d/.test(line)) return true;
  return false;
}

function isContinuation(line) {
  if (!CONTINUATION.test(line)) return false;
  const parsed = parseLine(line);
  return !(parsed && parsed.drugId);
}

/**
 * @returns {{ text: string, removed: number, lines: { text: string, unmatched: boolean }[] }}
 */
function cleanOcrText(raw) {
  // v102: a photo or screenshot of an Epic list is read the same way as a pasted Epic list.
  // A photo of the printed grid reads straight across each row, so a dose cell ("2 tablets") lands on the end of the directions line: drop it when it repeats the line's own amount.
  const cell = /^(.*\b(\d+(?:\.\d+)?\s*(?:tablets?|capsules?|suppositor(?:y|ies)|drops?|puffs?))\b.*?)\s+\2\s*$/i;
  const rows = String(raw || "").replace(/\r\n?/g, "\n").split("\n").map((row) => { let text = row; for (let i = 0; i < 4 && cell.test(text); i += 1) text = text.replace(cell, "$1"); return text; });
  const epic = readEpicPaste(rows.join("\n"));
  if (epic.epic && (epic.lines.length || epic.stopped.length)) {
    const lines = epic.lines.map((text) => ({ text, unmatched: !(parseLine(text) || {}).drugId }));
    return { text: lines.map((line) => line.text).join("\n"), removed: epic.dropped, lines, epic: true, stopped: epic.stopped };
  }
  const pieces = String(raw || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map(tidy)
    .filter(Boolean);

  const kept = [];
  let removed = 0;
  for (const line of pieces) {
    if (isJunk(line)) {
      removed += 1;
      continue;
    }
    if (kept.length && isContinuation(line)) {
      kept[kept.length - 1] = `${kept[kept.length - 1]} ${line}`.replace(/\s+/g, " ").trim();
      continue;
    }
    kept.push(line);
  }

  const lines = kept.map((text) => {
    const parsed = parseLine(text);
    return { text, unmatched: !(parsed && parsed.drugId) };
  });
  return { text: lines.map((line) => line.text).join("\n"), removed, lines };
}

/**
 * One suggested action per reconciled medication.
 * Accept and dismiss are applied by the page; this module only proposes them.
 */




const SUGGEST_SEV = { high: 0, moderate: 1, info: 2, none: 3 };

const STOP_RULES = new Set([
  "consult-stop",
  "allergy-sulfa-abx",
  "allergy-sulfa-vague",
  "allergy-penicillin",
  "allergy-ceph",
  "allergy-nsaid",
  "allergy-asa",
  "allergy-quinolone",
  "allergy-acei",
  "allergy-opioid",
  "ddi-nsaid-chf",
  "ddi-nsaid-ckd",
  "renal-nitrofurantoin",
  "commission-listed",
  "commission-heparin",
  "commission-acid",
  "duplicate-anticoagulant",
  "k-high-supplement",
  "renal-duloxetine",
  "problem-valve-doac",
  "problem-hf-nondhp",
  "problem-cirrhosis-nsaid",
  "problem-parkinson-block",
]);

function stripSupply(text) {
  return String(text || "")
    .replace(/Continue\. Consider a 100-day supply if coverage allows\./gi, "Continue, no issues found.")
    .replace(/Consider a 100-day supply[^.]*\./gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function sevRank(value) {
  return SUGGEST_SEV[value] ?? 3;
}

function medsOf(row) {
  return (row.ptaList || []).concat(row.hospList || [], row.dcList || []);
}

function withMtx(text, related) {
  const mtx = related.find((flag) => flag.ruleId === "mtx-daily");
  if (!mtx) return text;
  if (String(text).toLowerCase().includes("written daily")) return text;
  return `${mtx.title}. ${text}`;
}

function withCourse(text, related) {
  const course = related.find((flag) => flag.ruleId === "three-course");
  if (!course) return text;
  if (text.includes("already given")) return text;
  const trimmed = text.trim();
  const glue = /[.!?]$/.test(trimmed) ? " " : ". ";
  return `${trimmed}${glue}${course.why}`;
}

function touches(flag, row) {
  if (!flag || flag.ruleId === "gdmt-gap" || flag.ruleId === "gdmt-need-ef" || flag.ruleId === "bridge-anticoagulant" || flag.ruleId === "ddi-doac-parenteral") return false;
  const ids = [];
  const labels = [];
  for (const med of medsOf(row)) {
    if (med.drugId) ids.push(med.drugId);
    if (med.label) labels.push(med.label.toLowerCase());
  }
  if (flag.key && ids.includes(flag.key)) return true;
  if (flag.key && flag.key.split("+").some((part) => ids.includes(part))) return true;
  const blob = `${flag.drug || ""} ${flag.title || ""}`.toLowerCase();
  return labels.some((label) => label.length > 3 && blob.includes(label));
}

function titleFor(row) {
  if (row.status === "switched" || row.status === "changed") return row.summary || "";
  const med = (row.dcList && row.dcList[0]) || (row.ptaList && row.ptaList[0]);
  return med ? (med.raw || med.label || "Medication") : "Medication";
}

function card(partial) {
  return {
    id: partial.id,
    drug: partial.drug,
    action: partial.action,
    actionLabel: partial.actionLabel,
    suggestedSig: partial.suggestedSig || "",
    reason: partial.reason,
    severity: partial.severity || "moderate",
    basis: partial.basis || "",
    category: partial.category || "",
    hideMd: !!partial.hideMd,
    forceMd: !!partial.forceMd,
    stopKey: partial.stopKey || "",
    ruleId: partial.ruleId || "",
    inTable: partial.inTable !== false,
    manualReview: !!partial.manualReview,
    meds: partial.meds || [],
    secondary: !!partial.secondary,
  };
}

const BRAND_PAIRS = { rivaroxaban: "xarelto", apixaban: "eliquis", dabigatran: "pradaxa", edoxaban: "savaysa", warfarin: "coumadin|jantoven", clopidogrel: "plavix", ticagrelor: "brilinta", prasugrel: "effient", xarelto: "rivaroxaban", eliquis: "apixaban", pradaxa: "dabigatran", savaysa: "edoxaban", coumadin: "warfarin", jantoven: "warfarin", plavix: "clopidogrel", brilinta: "ticagrelor" };

/** A documented stop (D/C, discontinued, stopped, held, off) for this medicine in the problem or note text. */
function documentedStopClause(patient, meds) {
  if (!patient) return "";
  const aliases = new Set();
  for (const med of meds || []) {
    for (const raw of [med.drugId, med.label, String(med.raw || "").split(/\s+/)[0]]) {
      const word = String(raw || "").toLowerCase().replace(/[^a-z-]/g, "");
      if (word.length < 4) continue;
      aliases.add(word);
      if (BRAND_PAIRS[word]) BRAND_PAIRS[word].split("|").forEach((alt) => aliases.add(alt));
    }
  }
  if (!aliases.size) return "";
  const nameRe = new RegExp(`\\b(?:${[...aliases].map(escapeReg).join("|")})\\b`, "i");
  const stopRe = /\b(?:d\/?c(?:'?d)?|dc(?:'?d)?|discontinu\w*|stopp\w*|held|hold|off|withdrawn|ceased)\b/i;
  const notStop = /\b(?:not|never|unintentional\w*|omitted|omission|missed|forgot\w*)\b/i;
  const text = `${patient.problems || ""}\n${patient.problemOther || ""}\n${patient.monitoringNotes || ""}`;
  return text.split(/[.;\n]+/).map((clause) => clause.trim()).find((clause) => clause && nameRe.test(clause) && stopRe.test(clause) && !notStop.test(clause)) || "";
}

function decideRow(row, result) {
  const flags = result.flags || [];
  const meds = medsOf(row);
  const primary = (row.dcList && row.dcList[0]) || (row.ptaList && row.ptaList[0]) || (row.hospList && row.hospList[0]);
  if (!primary) return null;
  const touchRow = isSwitchIn(row) ? (switchedRows(result.rows).find((g) => g.switchGroup === row.switchGroup) || row) : row;
  let related = (isSwitchIn(row) ? switchMemberFlags(row, result) : flags.filter((flag) => touches(flag, touchRow)))
    .slice()
    .sort((a, b) => sevRank(a.severity) - sevRank(b.severity));
  if (related.some((flag) => flag.ruleId !== "course-open" && flag.severity !== "info" && flag.ruleId !== "adherence-100")) {
    related = related.filter((flag) => flag.ruleId !== "course-open");
  }
  const top = related[0];
  const unlisted = meds.some((med) => !med.unparsed && !med.drugId);
  const id = `suggest|${row.status}|${meds.map((med) => med.drugId || (med.raw || "").slice(0, 32)).join("|")}`;
  const base = {
    id,
    drug: titleFor(row),
    inTable: !unlisted,
    manualReview: unlisted,
    meds,
  };

  if (primary.unparsed) {
    return card({
      ...base,
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: "This line could not be read as a medication.",
      severity: "moderate",
      basis: "Rewrite it as drug, strength, route, and frequency before relying on the check.",
      inTable: false,
      manualReview: true,
    });
  }

  if (row.status === "omitted" && row.switchGroup && !(row.dcList || []).length) {
    const peers = (result.rows || [])
      .filter((r) => r !== row && r.switchGroup === row.switchGroup && (r.dcList || []).length)
      .flatMap((r) => r.dcList)
      .map((m) => lineLabel(m));
    return card({
      ...base,
      action: "STOP",
      actionLabel: "STOP",
      reason: `Stopped at discharge and replaced by ${peers.join("; ") || "another drug in the same class"}. Confirm the stop is intended.`,
      severity: "info",
      basis: "A different drug in the same class takes its place. They are separate medicines, so the home drug shows as stopped and the discharge drug as new.",
    });
  }

  if (row.status === "omitted") {
    const heOmitted = meds.some((med) => med.drugId === "lactulose" || med.drugId === "rifaximin") && problemOn(result.patient, "he");
    const high = heOmitted || related.some((flag) => flag.severity === "high");
    const held = (row.hospList || []).some((med) => med.held);
    const activeHosp = (row.hospList || []).some((med) => !med.held && !med.unparsed);
    if (result.threeWay && !activeHosp) {
      return card({
        ...base,
        action: "CLARIFY",
        actionLabel: "CLARIFY WITH MD",
        reason: held
          ? "Clarify — resume home med? Held in the hospital and omitted at discharge."
          : "Clarify — resume home med? Not on the hospital list and omitted at discharge.",
        severity: high ? "high" : "moderate",
        basis: "SNF reference example: a home medicine held in the hospital, such as furosemide, has to be resumed, held, or stopped on purpose.",
      });
    }
    const docStop = heOmitted ? "" : documentedStopClause(result.patient, meds);
    return card({
      ...base,
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: heOmitted ? "Hepatic encephalopathy treatment is missing: lactulose or rifaximin was omitted." : docStop ? `A stop is documented in the notes ("${docStop.slice(0, 90)}"). Confirm the stop is intended and the reason still applies.` : "Omitted without a documented reason.",
      severity: docStop ? "moderate" : high ? "high" : "moderate",
      basis: (top && top.basis) || "TCP checklist: a home medicine missing from the discharge list needs an explicit resume, hold, or stop.",
      ruleId: heOmitted ? "problem-he-treatment" : (top && top.ruleId) || "",
    });
  }

  const dc = row.dcList || [];
  if (related.some((flag) => flag.ruleId === "ddi-arni-ras") && dc.some((med) => hasClass(med, "acei") || hasClass(med, "arb"))) {
    return card({
      ...base,
      action: "STOP",
      actionLabel: "STOP",
      reason: "Do not combine this with the ARNI. An ACE inhibitor needs a 36-hour gap before sacubitril/valsartan.",
      severity: "high",
      basis: related.find((flag) => flag.ruleId === "ddi-arni-ras").basis,
    });
  }
  if (related.some((flag) => flag.ruleId === "ddi-arni-ras") && dc.some((med) => hasClass(med, "arni"))) {
    return card({
      ...base,
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: "ARNI is ordered together with an ACE inhibitor or ARB. Stop the other agent first.",
      severity: "high",
      basis: related.find((flag) => flag.ruleId === "ddi-arni-ras").basis,
    });
  }
  if (related.some((flag) => flag.ruleId === "ddi-mra-k" && flag.severity === "high") && dc.some((med) => hasClass(med, "potassium"))) {
    return card({
      ...base,
      action: "STOP",
      actionLabel: "STOP",
      reason: "Stop the potassium supplement while the potassium is high and an MRA is ordered.",
      severity: "high",
      basis: related.find((flag) => flag.ruleId === "ddi-mra-k").basis,
    });
  }
  if (related.some((flag) => flag.ruleId === "k-high-ksparing" && flag.severity === "high") && dc.some((med) => hasClass(med, "potassium_sparing"))) {
    const flag = related.find((item) => item.ruleId === "k-high-ksparing");
    return card({
      ...base,
      action: "HOLD",
      actionLabel: "HOLD",
      reason: flag.title,
      severity: "high",
      basis: flag.basis,
    });
  }
  const nsaidAc = related.find((flag) => flag.ruleId === "ddi-nsaid-ac");
  if (nsaidAc && dc.some((med) => hasClass(med, "nsaid"))) {
    return card({
      ...base,
      action: "STOP",
      actionLabel: "STOP",
      reason: nsaidAc.title,
      severity: "high",
      basis: nsaidAc.basis,
    });
  }
  if (related.some((flag) => flag.ruleId === "ddi-mra-k" && flag.severity === "high") && dc.some((med) => hasClass(med, "mra"))) {
    return card({
      ...base,
      action: "HOLD",
      actionLabel: "HOLD",
      reason: "Hold the MRA until the potassium is back in range and a follow-up lab is planned.",
      severity: "high",
      basis: related.find((flag) => flag.ruleId === "ddi-mra-k").basis,
    });
  }

  const commission = related.find((flag) => flag.ruleId === "three-commission");
  if (commission && !(row.ptaList || []).length) {
    const dose = related.find((flag) => flag.suggestedSig);
    return card({
      ...base,
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: dose ? `${commission.title} If it must continue, ${dose.title}.` : commission.title,
      severity: commission.severity,
      basis: commission.basis,
    });
  }

  const metformin = related.find((flag) => flag.ruleId === "renal-metformin");
  if (metformin && metformin.severity === "high") {
    return card({
      ...base,
      action: "STOP",
      actionLabel: "STOP",
      reason: metformin.title,
      severity: "high",
      basis: metformin.basis,
      ruleId: metformin.ruleId,
    });
  }

  const stopFlag = related.find((flag) => STOP_RULES.has(flag.ruleId) && flag.severity === "high");
  if (stopFlag && row.status !== "omitted") {
    return card({
      ...base,
      action: "STOP",
      actionLabel: "STOP",
      reason: stopFlag.title,
      severity: "high",
      basis: stopFlag.basis,
      ruleId: stopFlag.ruleId,
    });
  }

  const interchangeEarly = related.find((flag) => flag.ruleId === "three-interchange");
  if (interchangeEarly && isSwitchIn(row)) {
    return card({
      ...base,
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: interchangeEarly.recommendation,
      severity: interchangeEarly.severity,
      basis: interchangeEarly.basis,
    });
  }

  const dofetilideStop = related.find((flag) => flag.ruleId === "renal-dofetilide" && flag.severity === "high" && !flag.suggestedSig);
  if (dofetilideStop) {
    return card({
      ...base,
      action: "STOP",
      actionLabel: "STOP",
      reason: dofetilideStop.title,
      severity: "high",
      basis: dofetilideStop.basis,
    });
  }

  const doseFlag = related.find((flag) => flag.suggestedSig);
  if (doseFlag) {
    return card({
      ...base,
      action: "CHANGE",
      actionLabel: "CHANGE DOSE",
      suggestedSig: doseFlag.suggestedSig,
      reason: withCourse(doseFlag.title, related),
      severity: doseFlag.severity,
      basis: doseFlag.basis,
    });
  }

  const interchange = related.find((flag) => flag.ruleId === "three-interchange");
  if (isSwitchIn(row)) {
    return card({
      ...base,
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: interchange ? interchange.recommendation : (top ? top.title : "The class was switched. Confirm the plan, including monitoring."),
      severity: interchange ? interchange.severity : (top ? top.severity : "moderate"),
      basis: interchange ? interchange.basis : (top ? top.basis : "Same-class swaps, such as a DOAC to warfarin, need an explicit plan."),
    });
  }

  if (row.status === "changed") {
    const route = (row.diffs || []).includes("route");
    let reason = top && top.severity !== "info" ? top.title : "Dose or frequency changed. Confirm which dose is intended at discharge.";
    if (route) reason = `Route changed during the stay. Confirm the discharge route, including an IV-to-PO conversion. ${top && top.severity !== "info" ? top.title : ""}`.trim();
    return card({
      ...base,
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: withCourse(reason, related),
      severity: top && top.severity !== "info" ? top.severity : "moderate",
      basis: top ? top.basis : "A change between the home list, the hospital course, and the discharge list has to be intentional.",
    });
  }

  if (row.status === "new") {
    if (unlisted) {
      const freq = related.find((flag) => flag.ruleId === "freq-unparsed");
      if (freq) {
        return card({
          ...base,
          action: "CLARIFY",
          actionLabel: "CLARIFY WITH MD",
          reason: freq.title,
          severity: "moderate",
          basis: freq.basis,
          ruleId: freq.ruleId,
          inTable: false,
          manualReview: true,
        });
      }
      return card({
        ...base,
        action: "CLARIFY",
        actionLabel: "CLARIFY WITH MD",
        reason: "Not in drug table, review manually.",
        severity: "moderate",
        basis: "Only generic sig checks ran. Class, renal, and interaction checks need a known drug.",
        inTable: false,
        manualReview: true,
      });
    }
    const gdmtStart = related.find((flag) => flag.ruleId === "three-gdmt");
    const blocking = related.some((flag) => flag.severity === "high" || (flag.severity === "moderate" && flag.ruleId !== "three-gdmt" && flag.ruleId !== "adherence-100"));
    if (gdmtStart && !blocking) {
      return card({
        ...base,
        action: "START",
        actionLabel: "START",
        reason: gdmtStart.recommendation,
        severity: "moderate",
        basis: gdmtStart.basis,
      });
    }
    const clinical = related.find((flag) => flag.actionType !== "MONITOR" && flag.severity !== "info" && flag.ruleId !== "adherence-100");
    if (clinical) {
      return card({
        ...base,
        action: "CLARIFY",
        actionLabel: "CLARIFY WITH MD",
        reason: withMtx(withCourse(/indication/i.test(clinical.title) ? "Clarify indication." : clinical.title, related), related),
        severity: clinical.severity,
        basis: clinical.basis,
        ruleId: clinical.ruleId,
      });
    }
    if (top && top.actionType === "MONITOR") {
      return card({
        ...base,
        action: "MONITOR",
        actionLabel: "MONITOR",
        reason: top.title,
        severity: top.severity,
        basis: top.basis,
        category: "Monitor",
        ruleId: top.ruleId,
      });
    }
    if (mechanicalValve(result.patient) && dc.some((med) => hasClass(med, "doac"))) {
      return card({
        ...base,
        action: "CLARIFY",
        actionLabel: "CLARIFY WITH MD",
        reason: "Do not start a DOAC for a mechanical valve.",
        severity: "high",
        basis: "AHA/ACC valve guidance — a mechanical valve needs warfarin, not a DOAC.",
        ruleId: "problem-valve-doac",
      });
    }
    return card({
      ...base,
      action: "START",
      actionLabel: "START",
      reason: "New medicine, and no high-risk flag was found.",
      severity: "info",
      basis: "Still confirm the indication and the stop date if the course is finite.",
    });
  }

  if (unlisted) {
    const freq = related.find((flag) => flag.ruleId === "freq-unparsed");
    if (freq) {
      return card({
        ...base,
        action: "CLARIFY",
        actionLabel: "CLARIFY WITH MD",
        reason: freq.title,
        severity: "moderate",
        basis: freq.basis,
        ruleId: freq.ruleId,
        inTable: false,
        manualReview: true,
      });
    }
    return card({
      ...base,
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: "Not in drug table, review manually.",
      severity: "moderate",
      basis: "Only generic sig checks ran.",
      inTable: false,
      manualReview: true,
    });
  }

  const beside = related.find((flag) => flag.actionType !== "MONITOR" && flag.severity !== "info" && flag.ruleId !== "adherence-100");
  const chosen = beside || top;
  if (chosen && chosen.severity !== "info" && chosen.ruleId !== "adherence-100") {
    if (chosen.actionType === "MONITOR") {
      return card({
        ...base,
        action: "MONITOR",
        actionLabel: "MONITOR",
        reason: chosen.title,
        severity: chosen.severity,
        basis: chosen.basis,
        category: "Monitor",
        ruleId: chosen.ruleId,
      });
    }
    return card({
      ...base,
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: withMtx(chosen.title, related),
      severity: chosen.severity,
      basis: chosen.basis,
      ruleId: chosen.ruleId,
    });
  }

  const adherence = related.find((flag) => flag.ruleId === "adherence-100");
  return card({
    ...base,
    action: "CONTINUE",
    actionLabel: "CONTINUE",
    reason: adherence ? "Continue. Consider a 100-day supply if coverage allows." : "Continue, no issues found.",
    severity: adherence ? "info" : "none",
    basis: adherence ? adherence.basis : "No discrepancy flag on this continued medicine.",
  });
}

// v78a: a swap group with 2+ discharge-side drugs used to hand the whole group's flags to every member row.
// Now each flag goes to exactly one member: the first whose own meds it touches (else the first member).
function switchMemberFlags(row, result) {
  const flags = result.flags || [];
  const merged = switchedRows(result.rows).find((g) => g.switchGroup === row.switchGroup) || row;
  const members = (result.rows || []).filter((r) => r.switchGroup === row.switchGroup && (r.dcList || []).length)
    .sort((a, b) => (a.switchSeq || 0) - (b.switchSeq || 0));
  if (members.length < 2) return flags.filter((flag) => touches(flag, merged));
  const claimed = new Map();
  return flags.filter((flag) => {
    if (!touches(flag, merged)) return false;
    const owner = members.find((member) => touches(flag, member)) || members[0];
    // A rule that fires for several drugs in the group is carded once for the group (as before the split).
    if (flag.ruleId && claimed.has(flag.ruleId) && claimed.get(flag.ruleId) !== owner) return false;
    if (flag.ruleId) claimed.set(flag.ruleId, owner);
    return owner === row;
  });
}

function extraIssueCards(row, result, primary) {
  if (!primary) return [];
  if (row.switchGroup && !(row.dcList || []).length) return [];
  const touchRow = isSwitchIn(row) ? (switchedRows(result.rows).find((g) => g.switchGroup === row.switchGroup) || row) : row;
  const used = new Set(primary.ruleId ? [primary.ruleId] : []);
  const extras = [];
  for (const flag of result.flags || []) {
    if (!flag || !flag.ruleId || used.has(flag.ruleId)) continue;
    if (flag.category === "Guideline gap" || flag.severity === "info" || flag.severity === "none") continue;
    if (flag.ruleId === "adherence-100" || flag.ruleId === "course-open") continue;
    if (flag.ruleId === "omission" && row.status === "omitted") continue;
    if (isSwitchIn(row) ? !switchMemberFlags(row, result).includes(flag) : !touches(flag, touchRow)) continue;
    if (primary.reason && flag.title && String(primary.reason).includes(flag.title)) continue;
    used.add(flag.ruleId);
    const monitor = flag.actionType === "MONITOR";
    extras.push(card({
      id: `${primary.id}|extra|${flag.ruleId}|${flag.key || ""}`,
      drug: primary.drug,
      action: monitor ? "MONITOR" : "CLARIFY",
      actionLabel: monitor ? "MONITOR" : "CLARIFY WITH MD",
      reason: flag.title,
      severity: flag.severity || "moderate",
      basis: flag.basis,
      ruleId: flag.ruleId,
      meds: primary.meds,
      inTable: primary.inTable,
      manualReview: primary.manualReview,
      secondary: true,
    }));
  }
  return foldExtras(primary, extras);
}

/* v86: "fix" = decide before discharge (safety, order defects); "fyi" = optimization to note for later. */
const FYI_CATEGORIES = new Set(["Guideline gap", "Optimization", "Adherence"]);
function cardTier(card) {
  if (!card || card.action === "CONTINUE") return "none";
  if (card.severity === "high") return "fix";
  if (card.severity === "info" || card.action === "CONSIDER") return "fyi";
  if (FYI_CATEGORIES.has(card.category)) return "fyi";
  if (card.action === "MONITOR") return "fyi";
  return "fix";
}

/* v86: TCP 4.0 score from what the app knows. TSL risk and readmission come from the
   Verify and close fields; an excluded disposition means no review is needed. */
function tcpScore(patient = {}, pta = [], dc = []) {
  const w = normWorkflow(patient.workflow);
  if (w.excluded) return { score: 0, qualifies: false, parts: ["Excluded disposition: no TCP review needed"], excluded: true };
  const parts = [];
  const prophylaxisOnly = (med) => med.drugId === "heparin" || (med.drugId === "enoxaparin" && med.strengthValue != null && med.strengthValue <= 40 && med.dosesPerDay === 1);
  const anticoagDc = dc.some((med) => hasClass(med, "anticoagulant") && !med.held && !prophylaxisOnly(med));
  const anticoagHome = pta.some((med) => hasClass(med, "anticoagulant"));
  if (anticoagDc) parts.push("10: anticoagulant discharge order");
  else if (anticoagHome) parts.push("1: anticoagulant at admission only");
  if (patient.chf || problemOn(patient, "hf")) parts.push("10: CHF");
  if (patient.disposition === "snf") parts.push("10: SNF discharge");
  if (w.tsl === "high") parts.push("10: high TSL risk");
  if (w.tsl === "medium" && patient.age != null && patient.age >= 75) parts.push("10: medium TSL risk and age 75+");
  const medCount = new Set(dc.filter((med) => med.drugId).map((med) => med.drugId)).size;
  const readmit = w.readmit30 || /readmi\w*\s+(?:within|≤|<=|in)?\s*30|30[- ]day readmi|readmission within 30/i.test(`${patient.problems || ""} ${patient.monitoringNotes || ""}`);
  if (readmit && medCount >= 10) parts.push(`10: readmitted within 30 days with ${medCount} meds (BPC 4118.5)`);
  const score = parts.reduce((sum, part) => sum + Number(part.split(":")[0]), 0);
  return { score, qualifies: score > 1, parts, excluded: false, tslKnown: !!w.tsl };
}

function tcpScoreNoteLines(patient, result) {
  const t = tcpScore(patient, ((result && result.pta) || []).filter((m) => !m.unparsed), ((result && result.dc) || []).filter((m) => !m.unparsed));
  if (!t.parts.length) return [];
  return [`TCP score: ${t.score}${t.qualifies ? " (meets TCP 4.0 criteria)" : ""}. ${t.parts.join("; ")}${t.tslKnown || t.excluded ? "" : ". TSL risk not entered"}`];
}

function withAlso(reason, lines) {
  const base = String(reason || "").replace(/\s+$/, "");
  if (!lines.length) return base;
  return `${base}${/[.!?]$/.test(base) ? "" : "."} Also — ${lines.join("; ")}.`;
}

/* v94: each card keeps its findings separately (headline, why, plan), so the page can show
   a short Why / Plan instead of one long paragraph. */
function cardParts(item) {
  if (item.parts && item.parts.length) return item.parts;
  return [{ ruleId: item.ruleId || "", reason: String(item.reason || "").split(" Also — ")[0], severity: item.severity, basis: item.basis }];
}

function enrichCard(item, result) {
  const flags = (result && result.flags) || [];
  const ids = new Set((item.meds || []).map((med) => med && med.drugId).filter(Boolean));
  const parts = cardParts(item).map((part) => {
    const head = String(part.reason || "").replace(/\.$/, "").trim().toLowerCase();
    const candidates = part.ruleId ? flags.filter((flag) => flag.ruleId === part.ruleId)
      : flags.filter((flag) => head && String(flag.title || "").replace(/\.$/, "").trim().toLowerCase() === head);
    const flag = candidates.find((f) => String(f.key || "").split("+").some((k) => ids.has(k))) || candidates[0];
    return { ...part, title: (flag && flag.title) || part.reason, why: flag ? flag.why || "" : "", plan: flag ? flag.recommendation || "" : "" };
  });
  const seen = new Set();
  const unique = parts.filter((part) => { const k = `${part.ruleId}|${part.title}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return { ...item, parts: unique, why: unique[0] ? unique[0].why : "", plan: unique[0] ? unique[0].plan : "" };
}

/* v81: a Beers card carries the deprescribing plan into the message and the note. */
function withBeersPlans(cards, result) {
  const flags = ((result && result.flags) || []).filter((flag) => flag.ruleId === "beers");
  for (const flag of flags) {
    const med = ((result && result.dc) || []).find((item) => item.drugId === flag.key);
    if (!med) continue;
    const step = beersPlan(med, (result && result.patient) || {});
    const host = cards.find((item) => (item.meds || []).some((m) => m && m.drugId === flag.key))
      || cards.find((item) => item.ruleId === "beers" && String(item.drug || "").toLowerCase().startsWith(String(med.label || "").toLowerCase()));
    if (!host || /Deprescribing plan/.test(host.reason || "")) continue;
    host.beersPlan = `${step.taper} ${step.plan}`;
    host.reason = `${String(host.reason || "").replace(/\s+$/, "")}${/[.!?]$/.test(String(host.reason || "").trim()) ? "" : "."} Deprescribing plan — ${step.taper} ${step.plan}`;
  }
  return cards;
}

/* Last pass (v80): cards on the same discharge drug merge into the most urgent one,
   so the pharmacist makes one decision per medicine. Guideline gaps and multi-drug
   cards are left alone. */
function foldByDrug(cards) {
  const order = { STOP: 0, HOLD: 1, CHANGE: 2, CLARIFY: 3, MONITOR: 4, START: 5, CONSIDER: 6, CONTINUE: 7 };
  const firstWord = (text) => (String(text || "").toLowerCase().match(/^[a-z]+/) || [""])[0];
  const idsOf = (item) => [...new Set((item.meds || []).map((med) => med && med.drugId).filter(Boolean))];
  const byWord = new Map();
  for (const item of cards) {
    const ids = idsOf(item);
    if (ids.length === 1 && firstWord(item.drug)) byWord.set(firstWord(item.drug), ids[0]);
  }
  const groups = new Map();
  for (const item of cards) {
    if (item.category === "Guideline gap" || /[+;]/.test(String(item.drug || ""))) continue;
    let ids = idsOf(item);
    if (!ids.length && byWord.has(firstWord(item.drug))) ids = [byWord.get(firstWord(item.drug))];
    if (ids.length !== 1) continue;
    if (!groups.has(ids[0])) groups.set(ids[0], []);
    groups.get(ids[0]).push(item);
  }
  const drop = new Set();
  for (const group of groups.values()) {
    const live = group.filter((item) => item.action !== "CONTINUE");
    for (const item of group) if (item.action === "CONTINUE" && live.length) drop.add(item);
    if (live.length < 2) continue;
    live.sort((a, b) => (order[a.action] ?? 9) - (order[b.action] ?? 9) || sevRank(a.severity) - sevRank(b.severity) || (a.secondary ? 1 : 0) - (b.secondary ? 1 : 0));
    const host = live[0];
    const rest = live.slice(1);
    host.parts = [...cardParts(host), ...rest.flatMap(cardParts)];
    const lines = rest.map((item) => String(item.reason || "").replace(/\.$/, "")).filter((line) => line && !String(host.reason || "").includes(line));
    host.reason = withAlso(host.reason, lines);
    host.basis = [host.basis, ...rest.map((item) => item.basis)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" ");
    host.severity = live.reduce((best, item) => (sevRank(item.severity) < sevRank(best) ? item.severity : best), host.severity);
    host.secondary = false;
    host.folded = (host.folded || []).concat(rest.map((item) => item.ruleId).filter(Boolean));
    for (const item of rest) drop.add(item);
  }
  return cards.filter((item) => !drop.has(item));
}

/* One decision per medicine (v80). Extra issues on the same drug are folded into
   the main card as "Also:" lines instead of becoming more cards to decide.
   If the main card has no action of its own (CONTINUE), the first extra becomes the
   main decision and the rest fold into it. */
function foldExtras(primary, extras) {
  if (!extras.length) return extras;
  const host = ["CONTINUE", "CONSIDER"].includes(primary.action) ? extras[0] : primary;
  const rest = extras.filter((item) => item !== host);
  if (!rest.length) return host === primary ? [] : extras;
  host.parts = [...cardParts(host), ...rest.flatMap(cardParts)];
  const lines = rest.map((item) => String(item.reason || "").replace(/\.$/, "")).filter(Boolean);
  host.reason = withAlso(host.reason, lines);
  host.basis = [host.basis, ...rest.map((item) => item.basis)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" ");
  if (rest.some((item) => sevRank(item.severity) < sevRank(host.severity))) {
    host.severity = rest.reduce((best, item) => (sevRank(item.severity) < sevRank(best) ? item.severity : best), host.severity);
  }
  host.folded = (host.folded || []).concat(rest.map((item) => item.ruleId));
  return host === primary ? [] : [host];
}

function looseDrug(value) {
  return String(value || "").toLowerCase().replace(/,/g, "").replace(/\s+/g, "");
}

function buildSuggestions(result) {
  const cards = [];
  for (const row of result.rows || []) {
    if (row.status === "inpatient") continue;
    if (row.status === "unparsed" && !(row.ptaList || []).length && !(row.hospList || []).length && !(row.dcList || []).length) continue;
    const item = decideRow(row, result);
    if (!item) continue;
    cards.push(item);
    cards.push(...extraIssueCards(row, result, item));
  }
  const bridge = (result.flags || []).find((flag) => flag.ruleId === "bridge-anticoagulant");
  const doacOverlap = (result.flags || []).find((flag) => flag.ruleId === "ddi-doac-parenteral");
  const merged = bridge || doacOverlap;
  if (merged) {
    cards.push(card({
      id: "suggest|bridge",
      drug: merged.drug || "Anticoagulant overlap",
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: merged.title,
      severity: merged.severity || "high",
      basis: merged.basis,
      inTable: true,
    }));
  }
  const naloxone = (result.flags || []).find((flag) => flag.ruleId === "naloxone-coprescribe");
  if (naloxone) {
    cards.push(card({
      id: "suggest|naloxone",
      drug: "Naloxone",
      action: "START",
      actionLabel: "START",
      reason: naloxone.title,
      severity: "high",
      basis: naloxone.basis,
      inTable: true,
    }));
  }
  const lowK = (result.flags || []).find((flag) => flag.ruleId === "k-low-diuretic");
  if (lowK) {
    cards.push(card({
      id: "suggest|kcl",
      drug: "Potassium chloride",
      action: "START",
      actionLabel: "START",
      reason: lowK.title,
      severity: lowK.severity || "moderate",
      basis: lowK.basis,
      inTable: true,
    }));
  }
  const gdmt = (result.flags || []).find((flag) => flag.ruleId === "gdmt-gap");
  if (gdmt) {
    // Retired. The guideline summary is the checklist.
  }
  function stopKeyFor(ruleId) {
  if (/sglt|dm-organ/.test(ruleId || "")) return "sglt2";
  if (/statin/.test(ruleId || "")) return "statin";
  if (/hf-ras|cad-ras|ckd-ras|dm-ace|htn-compelling|htn-ckd-lowalb/.test(ruleId || "")) return "ras";
  if (/hf-bb|cad-bb/.test(ruleId || "")) return "bb";
  if (/mra|finerenone/.test(ruleId || "")) return "mra";
  if (/loop/.test(ruleId || "")) return "loop";
  return "";
}

for (const flag of result.flags || []) {
    if (flag.category !== "Guideline gap") continue;
    const clarify = flag.severity !== "info";
    cards.push(card({
      id: `guide|${flag.id}`,
      drug: flag.drug || flag.title,
      action: clarify ? "CLARIFY" : "CONSIDER",
      actionLabel: clarify ? "CLARIFY" : "CONSIDER ADDING",
      reason: flag.brief || flag.why,
      severity: flag.severity,
      basis: flag.basis,
      category: "Guideline gap",
      hideMd: !!flag.hideMd,
      forceMd: !!flag.forceMd,
      stopKey: flag.ruleId === "guide-not-started" ? flag.key : (flag.stopKey || stopKeyFor(flag.ruleId)),
      ruleId: flag.ruleId,
      inTable: true,
      meds: [],
    }));
  }
  // v61: merge duplicate guideline cards (ACEi/ARB consider cards; HF beta blocker + post-MI beta blocker)
  const MERGE_GROUPS = [
    { key: "ras", ids: ["guide-htn-compelling", "guide-dm-ace", "guide-ckd-ras", "guide-cad-ras"] },
    { key: "bb", ids: ["guide-hf-bb", "guide-cad-bb"] },
  ];
  const SEV_RANK = { high: 3, moderate: 2, info: 1 };
  const sentencesOf = (text) => String(text || "").split(/(?<=\.)\s+(?=[A-Z])/).map((t) => t.trim()).filter(Boolean);
  const pat = result.patient || {};
  const albYes = typeof albuminuriaState === "function" && albuminuriaState(pat) === "yes";
  const onId = (id) => typeof problemOn === "function" && problemOn(pat, id);
  const dmOn = onId("dm2") || onId("dm1") || /\bdiabet/i.test(`${pat.problems || ""}`);
  const ckdOn = (typeof hasCkd === "function" && hasCkd(pat)) || onId("ckd");
  const htnOn = onId("htn");
  const reasonFor = (group, item) => {
    const flag = (result.flags || []).find((f) => f.ruleId === item.ruleId);
    const title = String((flag && flag.title) || sentencesOf(item.reason)[0] || "").replace(/\.$/, "");
    if (group.key === "bb") {
      if (item.ruleId === "guide-hf-bb") return /not an evidence-based agent/i.test(title) ? "HFrEF beta blocker is not an evidence-based agent" : "HFrEF with no evidence-based beta blocker";
      if (/EF 40% or less/i.test(title)) return "CAD with EF 40% or less and no beta blocker";
      return "recent MI or ACS with no beta blocker";
    }
    if (item.ruleId === "guide-dm-ace") return "diabetes with albuminuria";
    if (item.ruleId === "guide-ckd-ras") return albYes ? "CKD with albuminuria" : "CKD with diabetes (albuminuria not documented; check UACR)";
    if (item.ruleId === "guide-htn-compelling") {
      if (ckdOn) return "HTN with CKD";
      if (dmOn) return "HTN with diabetes";
      if (albYes) return "HTN with albuminuria";
      return "HTN with a compelling indication";
    }
    if (item.ruleId === "guide-cad-ras") return "CAD with a reason for an ACE inhibitor or ARB";
    return title;
  };
  for (const group of MERGE_GROUPS) {
    const members = cards.filter((item) => item.category === "Guideline gap" && group.ids.includes(item.ruleId));
    if (members.length < 2) continue;
    const keep = members[0];
    const others = members.slice(1);
    const top = members.reduce((best, item) => ((SEV_RANK[item.severity] || 0) > (SEV_RANK[best.severity] || 0) ? item : best), members[0]);
    if (top !== keep) {
      keep.severity = top.severity;
      if (top.action !== keep.action) { keep.action = top.action; keep.actionLabel = top.actionLabel; }
    }
    const tails = [];
    const bases = [];
    for (const item of members) {
      const parts = sentencesOf(item.reason);
      for (const tail of parts.slice(1)) if (!tails.includes(tail)) tails.push(tail);
      for (const b of String(item.basis || "").replace(/\s*A suggestion, not an order\.\s*$/i, "").split(/(?<=\.)\s+(?=[A-Z0-9])/).map((t) => t.trim()).filter(Boolean)) if (!bases.includes(b)) bases.push(b);
    }
    const clarifyTail = tails.find((t) => /^(?:CLARIFY|Confirm)\b/i.test(t));
    const tail = clarifyTail || tails.find((t) => /^Consider\b/i.test(t)) || tails[0] || "";
    const detail = [];
    const memberWhy = (item) => {
      const flag = (result.flags || []).find((f) => f.ruleId === item.ruleId);
      return String((flag && flag.why) || "");
    };
    for (const item of members) {
      const m = /Needs clarification: (.*?)\.(?=\s|$)/.exec(memberWhy(item).replace(/(shock or vasopressors are noted); /,"$1, ").replace(/(cocaine-associated MI is noted); /,"$1, "));
      if (m) for (const part of m[1].split("; ")) if (!detail.includes(part)) detail.push(part);
    }
    const reasons = [];
    for (const item of members) { const r = reasonFor(group, item); if (r && !reasons.includes(r)) reasons.push(r); }
    const headline = group.key === "bb" ? "No beta blocker on the discharge list" : "No ACE inhibitor or ARB on the discharge list";
    const extras = [];
    if (group.key === "ras" && members.some((m) => m.ruleId === "guide-ckd-ras")) extras.push("An ACE inhibitor or ARB should be titrated as tolerated. This card does not pick the dose.");
    if (group.key === "bb" && members.some((m) => /carvedilol is nonselective/.test(memberWhy(m)))) extras.push("Examples: bisoprolol or metoprolol succinate (carvedilol is nonselective).");
    keep.reason = [`${headline}.`, `Reasons: ${reasons.join("; ")}.`, ...(detail.length ? [`Needs clarification: ${detail.join("; ")}.`] : []), ...extras, ...(tail ? [tail] : [])].join(" ");
    keep.basis = bases.join(" ") + " A suggestion, not an order.";
    keep.mergedRuleIds = members.map((item) => item.ruleId);
    for (const item of others) {
      const at = cards.indexOf(item);
      if (at >= 0) cards.splice(at, 1);
    }
  }
  const standalone = ["ddi-ach-chei", "switch-doac-crcl", "arni-sbp", "valve-aspirin", "course-open", "ddi-warfarin-inr", "dose-metoclopramide"];
  for (const flag of result.flags || []) {
    const wanted = flag.actionType === "MONITOR" || standalone.includes(flag.ruleId);
    if (!wanted) continue;
    if (flag.ruleId === "course-open") {
      const host = cards.find((item) => (item.meds || []).some((med) => med.drugId && med.drugId === flag.key) || String(item.drug || "").toLowerCase().includes(String(flag.drug || "").toLowerCase()));
      if (host) {
        if (!/no end date/i.test(host.reason || "")) {
          const prior = String(host.reason || "").trim().replace(/[.!?]+$/, "");
          const next = String(flag.title || "").trim().replace(/[.!?]+$/, "");
          host.reason = `${prior}. ${next}.`.trim();
        }
        continue;
      }
    }
    if (cards.some((item) => item.ruleId === flag.ruleId && looseDrug(item.drug) === looseDrug(flag.drug || flag.title))) continue;
    if (flag.key && cards.some((item) => item.ruleId === flag.ruleId && (item.meds || []).some((med) => med && med.drugId === flag.key))) continue;
    const flagKey = flag.key || "";
    if (cards.some((item) => item.ruleId === flag.ruleId && flagKey && String(item.id).includes(`|extra|${flag.ruleId}|${flagKey}`))) continue;
    cards.push(card({
      id: `flag|${flag.ruleId}|${flag.key || flag.drug}`,
      drug: flag.drug || flag.title,
      action: flag.actionType === "MONITOR" ? "MONITOR" : "CLARIFY",
      actionLabel: flag.actionType === "MONITOR" ? "MONITOR" : "CLARIFY WITH MD",
      reason: flag.title,
      severity: flag.severity || "moderate",
      basis: flag.basis,
      category: flag.actionType === "MONITOR" ? "Monitor" : (flag.category || ""),
      ruleId: flag.ruleId,
      inTable: true,
    }));
  }
  const OWN_CARD = new Set([
    "hhs-art-none", "hhs-art-missing", "hhs-art-changed", "hhs-art-incomplete", "hhs-oi-pjp", "hhs-art-insti-cation", "hhs-art-acid-ppi", "hhs-art-acid-h2",
    "hhs-art-booster-statin", "hhs-art-booster-steroid", "hhs-art-booster-doac", "hhs-art-booster-amiodarone", "hhs-art-booster-sildenafil",
    "cdc-prep-missing", "cdc-prep-tdf-crcl", "chest-vte-apixaban-leadin", "chest-vte-apixaban-phase", "chest-vte-rivaroxaban-phase",
    "chest-vte-duration", "chest-vte-no-anticoag", "chest-doac-antiplatelet", "gina-laba-no-ics", "stopp-thiazide-gout", "stopp-theophylline",
    "pta-unverified", "sedative-burden", "bleed-stack",
    "ddi-opioid-gabapentinoid", "acb-burden", "na-low-drugs", "steroid-gi", "fq-steroid-tendon", "dm-hypo-adjust",
    "aud-thiamine", "aud-pharmacotherapy", "apap-total", "ddi-av-nodal",
    "orthostasis-drugs", "adrenal-no-steroid", "hypoglycemia-history", "bariatric-er", "hbv-reactivation", "neutropenia-drugs",
    "dm1-insulin-missing", "label-cilostazol-hf", "problem-af-dronedarone-permanent", "problem-af-anticoag", "problem-af-anticoag-ci", "problem-af-anticoag-hold",
  ]);
  for (const flag of result.flags || []) {
    if (!OWN_CARD.has(flag.ruleId) || flag.severity === "info" || flag.severity === "none") continue;
    if (flag.title && cards.some((item) => String(item.reason || "").includes(flag.title))) continue;
    const host = cards.find((item) => item.ruleId === flag.ruleId);
    if (host && flag.title) {
      const prior = String(host.reason || "").trim();
      host.reason = prior ? `${flag.title.replace(/[.!?]+$/, "")}. ${prior}` : flag.title;
      continue;
    }
    cards.push(card({
      id: `own|${flag.ruleId}|${flag.key || ""}`,
      drug: flag.drug || flag.title,
      action: "CLARIFY",
      actionLabel: "CLARIFY WITH MD",
      reason: flag.title,
      severity: flag.severity || "moderate",
      basis: flag.basis,
      category: flag.category || "",
      ruleId: flag.ruleId,
      inTable: true,
    }));
  }
  const stoppedIds = new Set();
  const stoppedNames = [];
  for (const item of cards) {
    if (!["STOP", "HOLD", "CLARIFY", "START", "MONITOR"].includes(item.action)) continue;
    for (const med of item.meds || []) if (med.drugId) stoppedIds.add(med.drugId);
    if (item.drug) stoppedNames.push(String(item.drug).toLowerCase());
    item.reason = stripSupply(item.reason);
    item.basis = stripSupply(item.basis);
  }
  for (const med of (result.dc || []).concat(result.pta || [], result.hosp || [])) {
    const short = (med.durationDays && med.durationDays < 30) || hasClass(med, "antibiotic") || hasClass(med, "antifungal") || hasClass(med, "steroid");
    if (short && med.drugId) stoppedIds.add(med.drugId);
  }
  for (const item of cards) {
    const blocked = (item.meds || []).some((med) => stoppedIds.has(med.drugId));
    if (blocked || ["STOP", "HOLD", "START", "MONITOR"].includes(item.action)) {
      item.reason = stripSupply(item.reason);
      item.basis = stripSupply(item.basis);
    }
  }
  if (result && Array.isArray(result.flags)) {
    result.flags = result.flags.filter((flag) => {
      if (flag.ruleId !== "adherence-100") return true;
      const key = String(flag.key || "");
      const name = String(flag.drug || "").toLowerCase();
      if (stoppedIds.has(key)) return false;
      if (stoppedNames.some((label) => label.includes(name) && name.length > 2)) return false;
      return true;
    });
  }
  const seenCards = new Set();
  const uniqueCards = [];
  for (const item of cards) {
    const key = `${item.action}|${item.ruleId}|${looseDrug(item.drug)}`;
    if (seenCards.has(key)) continue;
    seenCards.add(key);
    uniqueCards.push(item);
  }
  let keptRiva21 = false;
  const withoutRivaPair = [];
  for (const item of uniqueCards) {
    const blob = `${item.drug} ${item.reason} ${item.basis}`.toLowerCase().replace(/\bx\s+(\d+)\s+days\b/g, "for $1 days");
    if (item.action === "MONITOR" && /rivaroxaban/.test(blob) && /21\s*days?/.test(blob)) {
      if (keptRiva21) continue;
      keptRiva21 = true;
    }
    withoutRivaPair.push(item);
  }
  cards.splice(0, cards.length, ...foldByDrug(withBeersPlans(withoutRivaPair, result)).map((item) => enrichCard({ ...item, tier: cardTier(item) }, result)));
  const actionOrder = { STOP: 0, HOLD: 1, CHANGE: 2, CLARIFY: 3, MONITOR: 4, START: 5, CONSIDER: 6, CONTINUE: 7 };
  const tierOrder = { fix: 0, fyi: 1, none: 2 };
  cards.sort((a, b) => (tierOrder[a.tier] ?? 1) - (tierOrder[b.tier] ?? 1)
    || (a.category === "Guideline gap" ? 1 : 0) - (b.category === "Guideline gap" ? 1 : 0)
    || (a.secondary ? 1 : 0) - (b.secondary ? 1 : 0)
    || sevRank(a.severity) - sevRank(b.severity)
    || (actionOrder[a.action] ?? 9) - (actionOrder[b.action] ?? 9)
    || a.drug.localeCompare(b.drug));
  return cards;
}

function sortSuggestionCards(cards) {
  const decisionRank = { pending: 0, accepted: 1, dismissed: 2 };
  return cards.slice().sort((a, b) => {
    const dd = (decisionRank[a.decision] ?? 0) - (decisionRank[b.decision] ?? 0);
    if (dd) return dd;
    const gap = (a.category === "Guideline gap" ? 1 : 0) - (b.category === "Guideline gap" ? 1 : 0);
    if (gap) return gap;
    const ds = sevRank(a.severity) - sevRank(b.severity);
    if (ds) return ds;
    const actionOrder = { STOP: 0, HOLD: 1, CHANGE: 2, CLARIFY: 3, MONITOR: 4, START: 5, CONSIDER: 6, CONTINUE: 7 };
    const da = (actionOrder[a.action] ?? 9) - (actionOrder[b.action] ?? 9);
    if (da) return da;
    return a.drug.localeCompare(b.drug);
  });
}

function visible(cards) {
  return (cards || []).filter((card) => card.decision !== "dismissed" && card.decision !== "stopped");
}

function guidelineBanner(patient) {
  const person = patient || {};
  const k = person.k == null ? "potassium not entered" : "potassium entered";
  const renal = person.egfr != null ? "eGFR entered" : "kidney function see the calculator";
  const sbp = person.sbp == null ? "SBP not entered" : "SBP entered";
  const pregnancy = (person.problemIds || []).includes("pregnancy") ? "pregnancy checked" : "pregnancy not checked";
  return `Barriers checked once: ${k}; ${renal}; ${sbp}; no heart-rate field; allergies not copied; ${pregnancy}. If not started, document the reason. No dose is suggested.`;
}

function aiReleased(card) {
  return !card.ai || card.decision === "accepted" || card.includeInMd === true;
}

function aiReviewTag(card) {
  if (!card || !card.ai) return "";
  if (card.decision === "accepted" || card.includeInMd) return "AI-suggested, reviewed by pharmacist.";
  return "AI-suggested, not reviewed.";
}

function shownAction(card) {
  const label = card.actionLabel || card.action || "";
  if (card.ai && card.actionKnown === false) return `${label} (non-standard AI action)`;
  return label;
}

function forNote(cards) {
  return visible(cards).filter((card) => aiReleased(card));
}

function plainProvider(text) {
  return String(text || "")
    .replace(/TCP case finding:?\s*/gi, "")
    .replace(/SNF reference/gi, "discharge-to-facility practice");
}

/* v87: outcome of a decided card. "send" is now "Resolved"; "note" is now "Recommend". */
function cardOutcome(card) {
  if (!card || card.decision === "dismissed" || card.decision === "stopped") return "dismissed";
  if (!card.chosen) return "open";
  return card.includeInMd ? "resolved" : "recommend";
}

/* v87: a short, copyable summary for Epic secure chat. Lists what is still open or recommended,
   one line per medicine. Nothing is sent anywhere by the app. */
function formatSuggestionMd(cards, result) {
  const wf = normWorkflow(result && result.patient && result.patient.workflow);
  const list = (cards || []).filter((card) => card.category !== "Guideline gap" && ["open", "recommend"].includes(cardOutcome(card)) && card.action !== "CONTINUE" && (!card.ai || aiReleased(card)));
  const lines = [];
  lines.push(wf.dcStatus === "discharged" ? "TCP pharmacy: recommendations for follow-up" : "TCP pharmacy: discharge med rec items to review");
  if (!list.length) {
    lines.push("No open items.");
    return lines.join("\n");
  }
  list.forEach((card, index) => {
    const first = plainProvider(card.reason).split(/ Also — /)[0].replace(/\s+/g, " ").trim().replace(/\.$/, "");
    const sig = card.suggestedSig ? ` Suggest: ${card.suggestedSig}.` : "";
    lines.push(`${index + 1}. ${shownAction(card)} ${card.drug}: ${first}.${sig}`);
  });
  return lines.join("\n");
}

function formatSuggestionSummary(cards, result) {
  const list = forNote(cards);
  const hospCount = ((result && result.hosp) || []).filter((med) => !med.unparsed).length;
  const lines = [
    "START / CHANGE / CONTINUE / STOP",
    hospCount
      ? `Built from the home list, ${hospCount} hospital order${hospCount === 1 ? "" : "s"}, and the discharge list. Dismissed cards are left out.`
      : "Built from the suggested reconciliation. Dismissed cards are left out.",
    "",
  ];
  const standard = ["START", "CHANGE", "CONTINUE", "HOLD", "STOP", "CLARIFY", "MONITOR"];
  const extras = [];
  for (const card of list) {
    const action = card.action || "OTHER";
    if (!standard.includes(action) && !extras.includes(action)) extras.push(action);
  }
  const groups = standard.concat(extras);
  for (const action of groups) {
    const group = list.filter((card) => (card.action || "OTHER") === action);
    if (!group.length && !standard.includes(action)) continue;
    const heading = action === "CLARIFY" ? "CLARIFY WITH MD" : action === "CHANGE" ? "CHANGE" : action;
    lines.push(heading);
    if (!group.length) lines.push("- None");
    else {
      const seenLine = new Set();
      for (const card of group) {
        const lineKey = `${card.drug || ""}|${plainProvider(card.reason)}`.replace(/\s+/g, " ").trim().toLowerCase();
        if (seenLine.has(lineKey)) continue;
        seenLine.add(lineKey);
        const extra = card.suggestedSig ? ` Suggested: ${card.suggestedSig}.` : "";
        const state = card.decision === "accepted" ? "" : " (suggested)";
        const verified = card.ai ? ` ${aiReviewTag(card)}` : "";
        lines.push(`- ${card.drug}${state}.${verified}${extra} ${plainProvider(card.reason)}`);
      }
    }
    lines.push("");
  }
  return lines.join("\n").trim() + "\n";
}

function formatSuggestionNote(result, cards) {
  const list = forNote(cards);
  const p = result.patient || {};
  const lines = [];
  lines.push("TCP DISCHARGE NOTE — suggested reconciliation");
  lines.push("Edit this into the discharge note. This aid does not file the note or mark the patient reviewed.");
  lines.push("");
  lines.push(`Disposition: ${p.disposition === "snf" ? "SNF" : "Home"}`);
  for (const line of workflowNoteLines(p.workflow)) lines.push(line);
  for (const line of tcpScoreNoteLines(p, result)) lines.push(line);
  lines.push(allergyNoteLine(p));
  lines.push(heartFailureNoteLine(result));
  const problems = p.problemDisplay || displayProblems(p.problems);
  if (problems) lines.push(`Problems: ${problems.replace(/\s*\n\s*/g, "; ")}`);
  if ((result.hosp || []).some((med) => !med.unparsed)) {
    const n = result.hosp.filter((med) => !med.unparsed).length;
    lines.push(`Hospital course: ${n} inpatient order${n === 1 ? "" : "s"} compared with the home list and the discharge list.`);
  }
  lines.push("");
  const safety = list.filter((card) => card.category !== "Guideline gap");
  const gaps = list.filter((card) => card.category === "Guideline gap");
  const groups = [
    ["resolved", "Interventions resolved before discharge"],
    ["recommend", p.workflow && p.workflow.dcStatus === "admitted" ? "Recommendations not resolved before discharge (for the PCP or SNF physician)" : "Recommendations for the PCP or SNF physician"],
    ["open", "Not yet decided"],
  ];
  let index = 0;
  if (!safety.length) lines.push("Medication review: no discrepancies identified.");
  for (const [outcome, heading] of groups) {
    const items = safety.filter((card) => cardOutcome(card) === outcome);
    if (!items.length) continue;
    lines.push(`${heading}:`);
    for (const card of items) {
      index += 1;
      const dose = card.suggestedSig ? ` Suggested sig: ${card.suggestedSig}.` : "";
      const verified = card.ai ? ` ${aiReviewTag(card)}` : "";
      const reason = plainProvider(card.reason).trim();
      const sentence = /[.!?]$/.test(reason) ? reason : `${reason}.`;
      lines.push(`${index}. [${shownAction(card)}] ${card.drug}.${verified} ${sentence}${dose}`);
      if (card.basis && outcome !== "resolved") lines.push(`   Basis: ${plainProvider(card.basis)}`);
    }
    lines.push("");
  }
  for (const line of checklistNoteLines(result)) lines.push(line);
  if (gaps.length) {
    lines.push("");
    lines.push("Guideline gaps (suggestions, not orders)");
    lines.push(guidelineBanner(p));
    gaps.forEach((card, index) => {
      const verified = card.ai ? ` ${aiReviewTag(card)}` : "";
      const text = plainProvider(card.reason).replace(/This is a suggestion, not an order\.?/gi, "").replace(/\s+/g, " ").trim();
      lines.push(`${safety.length + index + 1}. [${shownAction(card)}] ${text}${verified}${cardOutcome(card) === "resolved" ? " (addressed)" : ""}`);
    });
  }
  lines.push("");
  lines.push("Decision-support draft only. Confirm the label, the indication, and eGFR versus CrCl before you recommend a change.");
  return lines.join("\n");
}




if (typeof module !== "undefined" && module.exports) {
  module.exports = { APP_VERSION, APP_RELEASED, versionLabel, cheatsheetData, cheatsheetLink, readEpicPaste, analyze, buildSuggestions, formatNote, formatMdMessage, formatSummary, parseMedList, parseLine, EXAMPLES, exampleInput };
}
