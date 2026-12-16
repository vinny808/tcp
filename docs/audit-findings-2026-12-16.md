# Findings — B_drug_cards.js (DRUG_FACTS, 45 drugs)

## Finding 1 — ERROR
- Drug and field: apixaban.discharge[1]
- Current text: "The starter pack ends on day 7: confirm the next fill"
- Problem: The Eliquis DVT/PE starter pack is a 30-day pack (5 mg tablets: 10 mg twice daily on days 1–7, then 5 mg twice daily on days 8–30). Day 7 is the dose step-down, not the end of supply. As written, staff may stop the pack or start a new 5 mg fill early, causing duplicate supply or confusion over the dose. The real gap risk is at day 30.
- Suggested replacement text: "Starter pack covers 30 days: dose drops to 5 mg twice daily on day 8; confirm the next fill before day 30 (count inpatient days already given)"
- Source: https://www.singlecare.com/blog/eliquis-starter-pack-directions/ ; https://www.drugs.com/pro/eliquis.html

## Finding 2 — ERROR
- Drug and field: rivaroxaban.discharge[1]
- Current text: "Starter pack ends on day 21: confirm the next fill"
- Problem: The Xarelto starter pack has 51 tablets (42 × 15 mg plus 9 × 20 mg) and covers 30 days: 15 mg twice daily on days 1–21, then 20 mg daily on days 22–30. Day 21 is the dose change, not the end of supply.
- Suggested replacement text: "Starter pack covers 30 days: switches to 20 mg daily on day 22; confirm the next fill before day 30 (count inpatient days already given)"
- Source: https://healthy.kaiserpermanente.org/health-wellness/drug-encyclopedia/drug.rivaroxaban-15-mg-42-20-mg-9-tablets-in-a-starter-pack.582760 ; https://www.singlecare.com/prescription/xarelto-starter-pack/what-is

## Finding 3 — ERROR
- Drug and field: apixaban.watch[1]
- Current text: "Strong dual CYP3A4/P-gp inhibitors or inducers: avoid"
- Problem: For inhibitors, the apixaban label says to reduce the dose by 50% when the patient takes 5 mg or 10 mg twice daily. It says to avoid the combination only if the patient already takes 2.5 mg twice daily. "Avoid" is correct only for combined P-gp/strong CYP3A4 inducers. The current text could lead to an unnecessary change of anticoagulant or an inappropriate stop.
- Suggested replacement text: "Combined P-gp and strong CYP3A4 inhibitors (e.g., ketoconazole, itraconazole, ritonavir): reduce dose by 50%; avoid if already on 2.5 mg twice daily. Combined inducers (rifampin, carbamazepine, phenytoin, St John's wort): avoid"
- Source: https://www.drugs.com/pro/eliquis.html (FDA label, sections 2.6 and 7)

## Finding 4 — ERROR
- Drug and field: levothyroxine.uses[0]
- Current text: "Dose to TSH; older adults or heart disease start 25–50 mcg daily"
- Problem: US labeling says to start at 12.5–25 mcg/day in elderly patients or those with underlying cardiac disease (Levoxyl section 2.3; the generic label says start below full replacement and titrate slowly). A 50 mcg start can trigger angina or AF in this population.
- Suggested replacement text: "Dose to TSH; older adults or heart disease start 12.5–25 mcg daily and titrate slowly every 6–8 weeks"
- Source: https://labeling.pfizer.com/showlabeling.aspx?id=688 ; https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=65b266af-72a5-4409-ab55-bd14341135aa

## Finding 5 — MISSING CONDITION
- Drug and field: atorvastatin.watch[1]
- Current text: "Clarithromycin, itraconazole: raise levels"
- Problem: The pharmacist needs the action, not just the effect. The label limits atorvastatin to 20 mg daily with clarithromycin or itraconazole. It says to avoid or not recommend use with cyclosporine, gemfibrozil and tipranavir/ritonavir. A patient discharged on 40–80 mg with clarithromycin exceeds the label limit.
- Suggested replacement text: "Clarithromycin, itraconazole: maximum 20 mg daily; cyclosporine, gemfibrozil, tipranavir/ritonavir: avoid"
- Source: https://www.drugs.com/monograph/lipitor.html

## Finding 6 — MISSING CONDITION
- Drug and field: allopurinol.uses[0]
- Current text: "Start 100 mg daily (50 mg in CKD 4), titrate to uric acid under 6"
- Problem: ACR 2020 says to start at 100 mg/day or less, and lower in CKD stage 3 or worse, not only stage 4. The current text implies a full 100 mg start is fine in stage 3. A low starting dose lowers the risk of allopurinol hypersensitivity, which is higher in CKD.
- Suggested replacement text: "Start 100 mg daily or less (lower, e.g., 50 mg, in CKD stage 3 or worse); titrate to uric acid under 6"
- Source: https://www.aafp.org/pubs/afp/issues/2021/0800/p209.html (summary of ACR 2020, PMID 32391934)

## Finding 7 — MISSING CONDITION
- Drug and field: empagliflozin.discharge[0] and dapagliflozin.discharge[0]
- Current text: "Sick-day rule: hold during poor intake, vomiting or before surgery (ketoacidosis)" / "Sick-day rule: hold during poor intake or before surgery"
- Problem: Neither says how long before surgery. FDA labeling says to stop canagliflozin, dapagliflozin and empagliflozin at least 3 days before scheduled surgery, and ertugliflozin at least 4 days before. Older adults discharged to SNF often have procedures already scheduled.
- Suggested replacement text: empagliflozin: "Sick-day rule: hold during poor intake or vomiting; stop at least 3 days before scheduled surgery (ketoacidosis)"; dapagliflozin: "Sick-day rule: hold during poor intake; stop at least 3 days before scheduled surgery"
- Source: https://www.acc.org/Latest-in-Cardiology/Articles/2022/10/07/17/21/Preoperative-Cessation-of-SGLT2i

## Finding 8 — MISSING CONDITION
- Drug and field: rivaroxaban.uses[0] and rivaroxaban.uses[1]
- Current text: "AF: 20 mg daily with the evening meal; 15 mg at CrCl 15–50" / "VTE: 15 mg twice daily × 21 days, then 20 mg daily; extended 10 mg daily"
- Problem: The VTE line gives no renal cutoff. The label says to avoid rivaroxaban for VTE treatment and extended prevention at CrCl under 15. The label also says the 10 mg extended dose starts after at least 6 months of treatment. For AF, the label cutoff is CrCl ≤50 with no lower bound in the dose table, so "15–50" is imprecise.
- Suggested replacement text: "AF: 20 mg daily with the evening meal; 15 mg daily with the evening meal at CrCl 50 or less" / "VTE: 15 mg twice daily × 21 days, then 20 mg daily (with food); extended 10 mg daily after at least 6 months; avoid at CrCl under 15"
- Source: https://www.drugs.com/pro/xarelto.html (FDA label, section 2)

## Finding 9 — IMPRECISE
- Drug and field: apixaban.uses[2]
- Current text: "After hip or knee replacement: 2.5 mg twice daily for 12–35 days"
- Problem: The label gives a fixed duration for each surgery: 35 days after hip replacement and 12 days after knee replacement. The range could lead to a 12-day stop after a hip replacement.
- Suggested replacement text: "After hip replacement: 2.5 mg twice daily for 35 days; after knee replacement: 2.5 mg twice daily for 12 days"
- Source: https://www.drugs.com/pro/eliquis.html

## Finding 10 — IMPRECISE
- Drug and field: metformin.discharge[1]
- Current text: "Hold for contrast, AKI or dehydration"
- Problem: Labeling makes the contrast hold conditional and gives a restart rule. Stop at or before iodinated contrast if eGFR is 30–60, or with liver disease, alcoholism, heart failure, or intra-arterial contrast. Recheck eGFR 48 hours later and restart if stable. Without the restart rule, metformin is often left off at discharge.
- Suggested replacement text: "Hold for AKI or dehydration; for iodinated contrast with eGFR 30–60, liver disease, alcoholism, HF or intra-arterial contrast, hold and restart after eGFR is stable at 48 hours"
- Source: https://www.fda.gov/drugs/drug-safety-and-availability/fda-drug-safety-communication-fda-revises-warnings-regarding-use-diabetes-medicine-metformin-certain

## Finding 11 — IMPRECISE
- Drug and field: gabapentin.uses[0]
- Current text: "Neuropathic pain: titrate to 900–3,600 mg/day in 3 doses"
- Problem: For postherpetic neuralgia (the labeled neuropathic indication), the label titrates to 1,800 mg/day and states that added benefit above 1,800 mg/day was not shown. In older adults, a 3,600 mg/day target adds sedation and fall risk with no proven benefit.
- Suggested replacement text: "Neuropathic pain: titrate to 1,800 mg/day in 3 doses (up to 3,600 mg/day; no added benefit shown above 1,800 for PHN); adjust for CrCl"
- Source: https://labeling.pfizer.com/ShowLabeling.aspx?id=630

## Finding 12 — IMPRECISE
- Drug and field: levothyroxine.watch[0]
- Current text: "Separate from calcium, iron, PPIs and binders by 4 hours"
- Problem: The label's 4-hour separation applies to calcium, iron, antacids, phosphate binders and bile acid sequestrants. For PPIs, the label advises monitoring TSH because they lower absorption through reduced gastric acidity. Separating the doses does not fix that.
- Suggested replacement text: "Separate from calcium, iron, antacids and binders by 4 hours; PPIs reduce absorption: recheck TSH"
- Source: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=65b266af-72a5-4409-ab55-bd14341135aa

## Finding 13 — IMPRECISE
- Drug and field: quetiapine.uses[0]
- Current text: "Schizophrenia or bipolar disorder only; not for sleep"
- Problem: Quetiapine XR is also FDA-approved as add-on treatment for major depressive disorder, so "only" is wrong and could prompt stopping a legitimate regimen. The card also omits the boxed warning on increased mortality in older adults with dementia-related psychosis, which is relevant to this population.
- Suggested replacement text: "Schizophrenia, bipolar disorder, or add-on for depression (XR); not for sleep; boxed warning: higher mortality in dementia-related psychosis"
- Source: https://www.drugs.com/newdrugs/fda-approves-seroquel-xr-add-major-depressive-disorder-1798.html ; https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b02324b1-e7f0-4cbc-8778-5f7c4a5d194a

## Checked and correct:
warfarin, enoxaparin, clopidogrel, aspirin, rosuvastatin, metoprolol-succinate, metoprolol-tartrate, carvedilol, lisinopril, losartan, sacubitril-valsartan, spironolactone, furosemide, torsemide, glipizide, insulin-glargine, amiodarone, digoxin, prednisone, pantoprazole, oxycodone, hydrocodone-apap, acetaminophen, tramadol, sertraline, trazodone, donepezil, tamsulosin, nitrofurantoin, cephalexin, amoxicillin-clavulanate, levofloxacin, smx-tmp, potassium-chloride, colchicine.

The other cards were correct apart from the findings above: apixaban (uses[0], uses[1] correct), empagliflozin and dapagliflozin (doses and eGFR initiation cutoffs of 20 and 25 correct), metformin (doses and eGFR cutoffs correct), atorvastatin (intensity doses correct). These were checked from reviewer knowledge of current labels and guidelines and were not re-fetched. Each is a standard, well-established value: the Beers 2023 thresholds for nitrofurantoin and digoxin, tramadol's age and renal maxima, colchicine renal dosing, the levofloxacin renal interval, and the CMS 14-day PRN antipsychotic rule.
# Findings: A_maxdose_mme_steroid_abx_allergy.json and C_anticoag_abx_conversion_tables.js

Reviewed 2026-12-16 against current US labeling (DailyMed / FDA / drugs.com copies of FDA PI) and named guidelines. Most serious first.

## Finding 1 — ERROR
- File and item: A maxDose "colchicine"
- Current text: renal "0.6 mg at CrCl under 30"; daily 1.8; note "...CrCl < 30 start 0.3 mg/day."
- Problem: The label has no "0.6 mg/day at CrCl under 30" cap. In severe renal impairment, prophylaxis starts at 0.3 mg/day. A flare course is not reduced, but it must not be repeated within 14 days. On dialysis a flare gets 0.6 mg once and prophylaxis 0.3 mg twice a week. The row also leaves out the contraindication with P-gp or strong CYP3A4 inhibitors in renal or hepatic impairment, which can cause fatal toxicity. Prophylaxis max is 1.2 mg/day (1.8 mg is the flare total over 1 hour; FMF up to 2.4 mg/day).
- Suggested replacement text: renal: "CrCl under 30: prophylaxis start 0.3 mg/day; flare course not repeated within 14 days. Dialysis: flare 0.6 mg once; prophylaxis 0.3 mg twice weekly." note: "Flare: 1.2 mg then 0.6 mg 1 hour later (1.8 mg max). Prophylaxis max 1.2 mg/day. Contraindicated with P-gp or strong CYP3A4 inhibitors (e.g. clarithromycin, cyclosporine) in renal or hepatic impairment."
- Source: https://www.accessdata.fda.gov/drugsatfda_docs/label/2019/022352s022lbl.pdf

## Finding 2 — ERROR
- File and item: A maxDose "ranolazine"
- Current text: renal "1000 mg at CrCl under 60"
- Problem: The label has no renal dose cap. It says to monitor renal function at CrCl under 60 and warns of acute renal failure at CrCl under 30. The 1000 mg/day (500 mg twice daily) limit applies to moderate CYP3A inhibitors (diltiazem, verapamil, erythromycin), and the row leaves that out. Strong CYP3A inhibitors, CYP3A inducers and cirrhosis are contraindications.
- Suggested replacement text: renal: "No dose cap; monitor renal function at CrCl under 60; stop if acute renal failure." note: "Max 500 mg twice daily with diltiazem, verapamil or erythromycin. Contraindicated with strong CYP3A inhibitors or inducers and in cirrhosis. Metformin max 1700 mg/day with ranolazine 1000 mg twice daily."
- Source: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=90c5a0c2-542c-467e-9c0c-ef320534c560

## Finding 3 — ERROR
- File and item: A maxDose "metoclopramide"
- Current text: daily 40; older "15 mg at age 65+"; renal "20 mg at CrCl under 60"
- Problem: The label has no 15 mg/day ceiling for older adults. It says to start at 5 mg four times daily (20 mg/day) and titrate. In ESRD or dialysis the gastroparesis max is 10 mg/day, and that tier is missing. The 12-week limit from the boxed warning (tardive dyskinesia) is also missing. 40 mg/day is the gastroparesis max; the GERD max is 60 mg/day.
- Suggested replacement text: older: "Start 5 mg four times daily (20 mg/day)"; renal: "20 mg at CrCl 60 or under; 10 mg in ESRD or dialysis (gastroparesis)"; note: "Do not use longer than 12 weeks (tardive dyskinesia). CYP2D6 poor metabolizers: same reduced dose as CrCl 60 or under."
- Source: https://www.drugs.com/pro/metoclopramide-tablets.html ; https://ndclist.com/ndc/62559-165/label

## Finding 4 — MISSING CONDITION
- File and item: A maxDose "famotidine"
- Current text: renal "20 mg at CrCl under 50"
- Problem: The label's renal table starts at CrCl 60, not 50 (Beers 2023 uses CrCl under 50). It reduces further at CrCl under 30 to 10 mg daily or 20 mg every other day. Without the under-30 tier, older adults in renal failure can get double the dose, with a risk of delirium.
- Suggested replacement text: "20 mg at CrCl under 60; 10 mg (or 20 mg every other day) at CrCl under 30"
- Source: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3c32f8e2-f54a-422d-9c25-68692ea09001 ; https://geriatrictoolkit.missouri.edu/drug/Beers-Criteria-AGS-2023.pdf

## Finding 5 — MISSING CONDITION
- File and item: A maxDose "nitrofurantoin"
- Current text: renal ""
- Problem: The renal limit is blank. Beers 2023 says to avoid nitrofurantoin at CrCl under 30 because of toxicity and lack of efficacy, and the US label contraindicates it at CrCl under 60. The 400 mg/day max applies to macrocrystals (Macrodantin); Macrobid is 100 mg twice daily.
- Suggested replacement text: renal: "Avoid at CrCl under 30 (Beers 2023; label contraindicates under 60)"; note: "Macrobid 100 mg twice daily; 400 mg/day applies to macrocrystals only. Avoid long-term use."
- Source: https://drugs.com/pro/macrobid.html ; https://geriatrictoolkit.missouri.edu/drug/Beers-Criteria-AGS-2023.pdf

## Finding 6 — MISSING CONDITION
- File and item: A maxDose "ketorolac"
- Current text: renal ""; older ""; note "Oral ketorolac: 40 mg/day, 5 days total including IV doses."
- Problem: The boxed warning contraindicates ketorolac in advanced renal impairment and in patients at risk of renal failure from volume depletion, and the row leaves both out. For age 65 or older, under 50 kg or raised creatinine, the oral dose is 10 mg every 4–6 hours (no 20 mg loading dose), max 40 mg/day.
- Suggested replacement text: older: "10 mg per dose, no 20 mg loading dose, at age 65+ or under 50 kg"; renal: "Contraindicated in advanced renal impairment or volume depletion"
- Source: https://www.drugs.com/pro/ketorolac-tromethamine-tablets.html

## Finding 7 — MISSING CONDITION
- File and item: A maxDose "tizanidine"
- Current text: renal ""; note ""
- Problem: The row leaves out the contraindication with ciprofloxacin or fluvoxamine (strong CYP1A2 inhibitors), which causes severe hypotension and sedation. Ciprofloxacin is a common discharge antibiotic. It also leaves out the CrCl under 25 adjustment.
- Suggested replacement text: renal: "CrCl under 25: lower individual doses"; note: "Contraindicated with ciprofloxacin or fluvoxamine. Max 36 mg/day; single doses above 16 mg not studied."
- Source: https://www.drugs.com/pro/tizanidine.html

## Finding 8 — MISSING CONDITION
- File and item: A maxDose "simvastatin"
- Current text: daily 40; renal ""; note "80 mg is restricted to patients already on it for 12 months without myopathy (FDA 2011)."
- Problem: The row leaves out the interaction dose caps, which come up often at discharge: max 20 mg with amlodipine, amiodarone or ranolazine, and max 10 mg with diltiazem, verapamil or dronedarone. It also leaves out the contraindications (strong CYP3A4 inhibitors, gemfibrozil, cyclosporine, danazol) and the 5 mg start at CrCl 15–29.
- Suggested replacement text: renal: "CrCl 15–29: start 5 mg"; note: "Max 20 mg with amlodipine, amiodarone or ranolazine; max 10 mg with diltiazem, verapamil or dronedarone. Contraindicated with strong CYP3A4 inhibitors, gemfibrozil, cyclosporine. 80 mg only if on it 12+ months without myopathy."
- Source: https://www.drugs.com/pro/simvastatin.html

## Finding 9 — MISSING CONDITION
- File and item: C "DOAC dosing by indication / Dabigatran (Pradaxa) / Kidney and other adjustments"
- Current text: "AF: avoid with P-gp inhibitors at CrCl under 30. VTE: avoid at CrCl under 30, and with P-gp inhibitors at CrCl under 50. Do not open capsules"
- Problem: The row leaves out the AF dose reduction to 75 mg twice daily at CrCl 30–50 with dronedarone or systemic ketoconazole. It also gives no AF guidance at CrCl under 15 or on dialysis, where the label says no dosing recommendation can be given.
- Suggested replacement text: "AF: CrCl 30–50 with dronedarone or systemic ketoconazole: 75 mg twice daily; avoid P-gp inhibitors at CrCl under 30; no dose for CrCl under 15 or dialysis. VTE: avoid at CrCl 30 or under, and with P-gp inhibitors at CrCl under 50. Swallow capsules whole."
- Source: https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/022512s049lbl.pdf

## Finding 10 — ERROR
- File and item: C "DOAC dosing by indication / Apixaban (Eliquis) / Kidney and other adjustments"
- Current text: "No CrCl cutoff in US labeling; avoid with strong dual CYP3A4/P-gp inhibitors or inducers"
- Problem: With combined strong CYP3A4 and P-gp inhibitors, the label says to reduce the dose by 50% for patients on 5 or 10 mg twice daily, and to avoid the combination only for patients already on 2.5 mg twice daily. As written, the row would lead to an unnecessary switch off apixaban. Avoiding combined inducers is correct.
- Suggested replacement text: "No CrCl cutoff in US labeling (ESRD on dialysis: no adjustment). Strong dual CYP3A4/P-gp inhibitors: cut dose by 50%; avoid if already on 2.5 mg twice daily. Avoid strong dual inducers (rifampin, carbamazepine, phenytoin, St John's wort)."
- Source: https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/202155Orig1s039%2Cs040lbl.pdf

## Finding 11 — MISSING CONDITION
- File and item: A maxDose "baclofen"
- Current text: older ""; renal ""
- Problem: Beers 2023 added baclofen: avoid at eGFR under 60 because of encephalopathy. Baclofen toxicity in CKD is a common cause of readmission in older adults.
- Suggested replacement text: renal: "Avoid at eGFR under 60 (Beers 2023); if used, lowest dose and watch for confusion"
- Source: https://geriatrictoolkit.missouri.edu/drug/Beers-Criteria-AGS-2023.pdf

## Finding 12 — MISSING CONDITION
- File and item: C "Insulin at discharge / Detemir or degludec ↔ glargine U-100"
- Current text: "Unit for unit" / "Glargine U-300 may need 10–18% more units"
- Problem: The row covers switching to U-300 but not switching back. A patient discharged from Toujeo to a SNF formulary that uses glargine U-100 should have the dose cut by about 10–18% (many protocols use 20%). Converting unit for unit risks hypoglycemia.
- Suggested replacement text: Notes: "U-100 → U-300: same units, expect 10–18% more over time. U-300 → U-100: reduce dose about 20%."
- Source: https://products.sanofi.us/toujeo/toujeo.pdf ; https://medsafe.govt.nz/Profs/datasheet/t/toujeoinj.pdf

## Finding 13 — OUTDATED
- File and item: C "Insulin at discharge / Detemir or degludec ↔ glargine U-100"
- Current text: "Detemir or degludec ↔ glargine U-100"
- Problem: Levemir (insulin detemir) was discontinued in the US. Pens were withdrawn in 2024 and vials after Dec 31, 2024, and there is no biosimilar. The row should cover converting a patient off detemir, not switching to it.
- Suggested replacement text: Situation: "Degludec ↔ glargine U-100 (detemir no longer sold in US; convert detemir unit for unit)"
- Source: https://www.goodrx.com/levemir/insulin-discontinued

## Finding 14 — MISSING CONDITION
- File and item: A maxDose "venlafaxine"
- Current text: daily 375; renal ""
- Problem: The renal limit is blank. The label says to reduce the total daily dose by 25–50% in renal impairment (GFR 10–70) and by 50% on hemodialysis, and by 50% in mild to moderate hepatic impairment. 375 mg applies only to IR in severely depressed inpatients; ER and outpatient max is 225 mg.
- Suggested replacement text: renal: "Reduce total daily dose 25–50% (GFR 10–70); 50% on dialysis"; note: "ER and outpatient max 225 mg/day; 375 mg is IR for inpatients only. Hepatic impairment: reduce 50%."
- Source: https://www.drugs.com/pro/venlafaxine-er.html

## Finding 15 — MISSING CONDITION
- File and item: A maxDose "paroxetine"
- Current text: older "40 mg at age 65+"; renal ""
- Problem: The label applies the same 10 mg start and 40 mg max to severe renal and severe hepatic impairment. The renal field is blank.
- Suggested replacement text: renal: "40 mg in severe renal impairment (start 10 mg)"; note: "Severe hepatic impairment: start 10 mg, max 40 mg."
- Source: https://www.drugs.com/pro/paroxetine.html

## Finding 16 — MISSING CONDITION
- File and item: A maxDose "lisinopril"
- Current text: daily 80; renal ""
- Problem: The label says that at CrCl 10–30 the start dose is halved (5 mg for hypertension), at CrCl under 10 or on hemodialysis the start is 2.5 mg, and every renally impaired patient has a max of 40 mg/day. The heart failure max is also 40 mg.
- Suggested replacement text: renal: "40 mg at CrCl 30 or under (start 5 mg; 2.5 mg at CrCl under 10 or dialysis)"; note: "Heart failure max 40 mg/day; above 40 mg adds little in hypertension."
- Source: https://www.drugs.com/pro/lisinopril.html

## Finding 17 — MISSING CONDITION
- File and item: A maxDose "febuxostat"
- Current text: renal ""
- Problem: The label limits the dose to 40 mg daily at CrCl 15–29, and the boxed warning on CV death restricts use to patients for whom allopurinol fails or is not tolerated. Neither appears in the row.
- Suggested replacement text: renal: "40 mg at CrCl under 30"; note: "Boxed warning: CV death. Use only if allopurinol fails or is not tolerated."
- Source: https://www.accessdata.fda.gov/drugsatfda_docs/label/2023/021856s015lbl.pdf

## Finding 18 — MISSING CONDITION
- File and item: A maxDose "allopurinol"
- Current text: renal ""
- Problem: Current labeling gives eGFR-based starting doses for gout: 50 mg daily at eGFR 30–60, 50 mg every other day at 15–30, then lower. Above those starting doses it titrates to target urate, and no renal max is defined. A blank renal field gives no warning when a full dose is started in CKD.
- Suggested replacement text: renal: "Start 50 mg daily at eGFR 30–60, 50 mg every other day at eGFR 15–30; then titrate to urate (no fixed renal max)"
- Source: https://www.drugs.com/pro/allopurinol.html

## Finding 19 — MISSING CONDITION
- File and item: A maxDose "rivaroxaban"
- Current text: daily 30; renal ""
- Problem: The 30 mg/day max applies only to the first 21 days of VTE treatment. For AF the dose is 15 mg at CrCl 50 or under, and VTE use should be avoided at CrCl under 15. File C covers these, but the max-dose check in A will not catch them.
- Suggested replacement text: renal: "AF: 15 mg at CrCl 50 or under. VTE: avoid at CrCl under 15"; note: "30 mg/day only for the first 21 days of VTE treatment; then 20 mg."
- Source: https://www.drugs.com/pro/xarelto.html

## Finding 20 — MISSING CONDITION
- File and item: A maxDose "phenazopyridine"
- Current text: renal ""; note ""
- Problem: The label contraindicates phenazopyridine in renal insufficiency and limits use to 2 days when it is given with an antibacterial for UTI.
- Suggested replacement text: renal: "Contraindicated in renal insufficiency"; note: "2 days maximum with an antibiotic for UTI."
- Source: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c1591037-62f4-469f-8bb2-a82e49dfbecf

## Finding 21 — MISSING CONDITION
- File and item: A maxDose "terbinafine"
- Current text: renal ""
- Problem: Labeling says oral terbinafine is not recommended at CrCl 50 or under or in chronic or active liver disease.
- Suggested replacement text: renal: "Not recommended at CrCl 50 or under"; note: "Not recommended in chronic or active liver disease."
- Source: https://www.drugs.com/monograph/terbinafine.html

## Finding 22 — MISSING CONDITION
- File and item: A maxDose "amoxicillin"
- Current text: renal "1000 mg at CrCl under 30"
- Problem: The row leaves out the GFR under 10 and hemodialysis tier (250–500 mg every 24 hours, so a 500 mg/day max) and the rule that 875 mg tablets must not be used at GFR under 30.
- Suggested replacement text: "1000 mg at CrCl under 30 (no 875 mg tablets); 500 mg at CrCl under 10 or dialysis"
- Source: https://www.drugs.com/pro/amoxicillin.html

## Finding 23 — MISSING CONDITION
- File and item: A maxDose "memantine"
- Current text: daily 20; renal "10 mg at CrCl under 30"
- Problem: This is correct only for IR. ER (Namenda XR) has a max of 28 mg and a 14 mg max at CrCl 5–29. A 28 mg ER order would raise a false alert, and a 28 mg ER dose in severe renal impairment would not be caught.
- Suggested replacement text: renal: "IR 10 mg / ER 14 mg at CrCl under 30"; note: "ER max 28 mg once daily."
- Source: https://www.drugs.com/pro/namenda-xr.html

## Finding 24 — MISSING CONDITION
- File and item: A maxDose "bupropion"
- Current text: daily 450; note "Seizure risk rises above 450 mg/day."
- Problem: The 450 mg max applies to IR and XL. SR has a max of 400 mg/day, with no single dose above 200 mg. In moderate to severe hepatic impairment the max is 100 mg/day or 150 mg every other day.
- Suggested replacement text: note: "SR max 400 mg/day (200 mg per dose); IR/XL 450 mg. Moderate–severe hepatic impairment: 100 mg/day or 150 mg every other day. Renal impairment: consider lower dose."
- Source: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=339b5567-b327-5890-e054-00144ff88e88

## Finding 25 — MISSING CONDITION
- File and item: A maxDose "carvedilol"
- Current text: daily 100; note "Heart failure: 25 mg twice daily, or 50 mg twice daily above 85 kg."
- Problem: The daily figure of 100 mg applies only to heart failure in patients over 85 kg. For hypertension the label says the total daily dose should not exceed 50 mg, so a 100 mg/day hypertension order would not be flagged.
- Suggested replacement text: daily 50; note: "Hypertension and post-MI: 50 mg/day max. Heart failure over 85 kg: up to 50 mg twice daily."
- Source: https://www.drugs.com/pro/carvedilol.html

## Finding 26 — IMPRECISE
- File and item: A maxDose "levofloxacin"
- Current text: renal "375 mg at CrCl under 50; 250 mg at CrCl under 20"
- Problem: 375 mg/day is an average, not a labeled dose. A correct 750 mg every-48-hour dose would break the "daily" check, and someone could read the row as "give 375 mg daily". The note already gives the correct regimen.
- Suggested replacement text: renal: "CrCl 20–49: 750 mg every 48 h (or 250 mg daily after 500 mg load); CrCl under 20: 500 mg every 48 h after 750 mg load (or 250 mg every 48 h after 500 mg)"
- Source: https://www.drugs.com/pro/levofloxacin.html (label Table 3)

## Finding 27 — IMPRECISE
- File and item: A maxDose "valacyclovir"
- Current text: daily 3000; renal "2000 mg at CrCl under 50; 1000 mg at CrCl under 30; 500 mg at CrCl under 10"
- Problem: The labeled cold sore regimen is 2 g twice daily for 1 day, which is 4000 mg in a day, so a 3000 mg max raises a false alert. The renal tiers are correct for zoster.
- Suggested replacement text: note: "Cold sores: 2 g twice in 1 day (4 g) is labeled. Renal tiers shown are for zoster."
- Source: https://www.drugs.com/pro/valacyclovir.html

## Finding 28 — ERROR
- File and item: A maxDose "diltiazem"
- Current text: daily 480
- Problem: The label max for hypertension with ER products (Cardizem LA, Tiazac) is 540 mg/day. The angina max for Cardizem LA is 360 mg.
- Suggested replacement text: daily 540; note: "Hypertension ER up to 540 mg; angina usually 360–480 mg."
- Source: https://www.drugs.com/pro/cardizem-la.html

## Finding 29 — ERROR
- File and item: A maxDose "diclofenac"
- Current text: daily 150
- Problem: The label allows up to 200 mg/day for rheumatoid arthritis. For osteoarthritis the range is 100–150 mg/day.
- Suggested replacement text: daily 200; note: "OA 150 mg/day; RA up to 200 mg/day. Avoid at CrCl under 30 (Beers)."
- Source: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=47793dca-5e9e-44ee-8e66-5e42e1831b1e

## Finding 30 — MISSING CONDITION
- File and item: C "Enoxaparin / Treatment"
- Current text: "1 mg/kg every 12 hours, or 1.5 mg/kg daily"
- Problem: The label allows 1.5 mg/kg once daily only for inpatient treatment. Outpatient (home) DVT treatment is 1 mg/kg every 12 hours, which is relevant for discharge to home or SNF.
- Suggested replacement text: "1 mg/kg every 12 hours (outpatient); inpatient may use 1.5 mg/kg daily"
- Source: https://www.drugs.com/pro/lovenox.html

## Finding 31 — MISSING CONDITION
- File and item: A abxDurations "complicated UTI or pyelonephritis" (also shown in C short-course table)
- Current text: max 7; "5–7 days of a fluoroquinolone or 7 days of another agent..."
- Problem: The 2025 IDSA guideline notes that oral beta-lactam step-down was mostly studied at 10–14 days. It also says short courses were not studied with indwelling catheters, abscess, obstruction, recent urologic procedures, severe immunocompromise or CKD. A hard 7-day max would wrongly flag these cases.
- Suggested replacement text: usual: "5–7 days fluoroquinolone or 7 days TMP-SMX or IV beta-lactam, from first effective dose; consider 10–14 days for oral beta-lactam step-down, catheter, abscess, obstruction or immunocompromise"
- Source: https://www.the-hospitalist.org/hospitalist/article/40900/critical-care/whats-new-in-the-2025-idsa-updates-for-complicated-utis/

## Finding 32 — IMPRECISE
- File and item: A abxDurations "community-acquired pneumonia"
- Current text: usual "5–7 days total; ATS 2025 allows as few as 3 days when non-severe and stable by day 3"
- Problem: ATS 2025 suggests 3–5 days for inpatient non-severe CAP and outpatients with comorbidities who reach clinical stability, and at least 5 days for severe CAP. "5–7 days" understates how short the guideline now allows. "Stable by day 3" is not the guideline's criterion; the criterion is clinical stability.
- Suggested replacement text: usual: "Non-severe: 3–5 days once clinically stable. Severe: at least 5 days once stable. Longer for MRSA, Pseudomonas, empyema or abscess."
- Source: https://www.contagionlive.com/view/2025-american-thoracic-society-clinical-practice-guideline-updates-for-the-diagnosis-and-management-of-community-acquired-pneumonia ; https://immattersacp.org/weekly/archives/2025/07/29/2.htm

## Finding 33 — IMPRECISE
- File and item: C "Short-course durations / Uncomplicated gram-negative bacteremia, source controlled"
- Current text: "IDSA 2025 and randomized trials (Yahav 2019)"
- Problem: No standalone IDSA 2025 bacteremia guideline exists. The 2025 IDSA cUTI guideline supports 7 days only for urinary-source bacteremia. The main evidence for other sources is the BALANCE trial (2025), which excluded severe immunosuppression and S. aureus.
- Suggested replacement text: "Yahav 2019; BALANCE 2025; IDSA 2025 cUTI (urinary source)"
- Source: https://www.aafp.org/afp/2026/0900/fpin-ci-antibiotic-treatment-gram-negative-bacteremia ; https://www.the-hospitalist.org/hospitalist/article/40900/critical-care/whats-new-in-the-2025-idsa-updates-for-complicated-utis/

## Finding 34 — IMPRECISE
- File and item: A allergyCrossReactivity "Penicillin / Cephalosporins" (action)
- Current text: "Give with a dissimilar side chain unless the reaction was anaphylaxis to a cephalosporin, or SJS/TEN or DRESS."
- Problem: "Anaphylaxis to a cephalosporin" does not belong in a penicillin-allergy row. Current AAAAI/ACAAI guidance has three tiers. After a non-anaphylactic penicillin reaction, any cephalosporin can be given. After penicillin anaphylaxis, give a dissimilar side chain cephalosporin. After a penicillin SCAR, avoid cephalosporins.
- Suggested replacement text: "Non-anaphylactic penicillin reaction: any cephalosporin. Penicillin anaphylaxis: dissimilar side chain only (avoid cephalexin, cefadroxil, cefprozil, cefaclor after amoxicillin/ampicillin). SJS/TEN or DRESS: avoid; consult allergy."
- Source: https://about.ebsco.com/blogs/health-notes/penicillin-and-cephalosporin-allergy-cross-reactivity-current-recommendations

## Finding 35 — ERROR (display logic)
- File and item: A mme "tapentadol" with C MME notes
- Current text: A label "tapentadol"; C test `m.label==='Tapentadol'`
- Problem: Because of the lowercase label, the string comparison fails and the "Also serotonergic or noradrenergic" warning never shows for tapentadol. A "cortisone" is also lowercase. Separately, C reads `data.steroid` and `data.abx`, but A's keys are `steroidEquivalentToPrednisone5mg` and `abxDurations`. Unless something maps them elsewhere, those tables will render empty.
- Suggested replacement text: A label "Tapentadol" (and "Cortisone"); confirm the data key mapping.
- Source: (code inspection of the two files)

## Finding 36 — IMPRECISE
- File and item: C "Opioids: MME" lead
- Current text: "CDC 2022 opioid guideline factors. For rotation, reduce the new opioid by 25–50% for incomplete cross-tolerance."
- Problem: The factors match CDC 2022, but CDC gives no 25–50% figure. It says MME should not be used to choose a new opioid dose and that the new opioid is usually started "substantially lower". The 25–50% figure comes from common practice, not from CDC.
- Suggested replacement text: "CDC 2022 opioid guideline factors (estimates only; do not use to set a new opioid dose). For rotation, common practice is to reduce the calculated dose by 25–50%."
- Source: https://www.cdc.gov/mmwr/volumes/71/rr/rr7103a1.htm

## Finding 37 — OUTDATED
- File and item: C "Antiplatelets with an anticoagulant / AF or VTE after PCI"
- Current text: "...(2020 ACC ECDP)"
- Problem: The advice is still right, but the 2023 ACC/AHA/ACCP/HRS AF guideline now covers this. It gives a Class 1 recommendation to stop aspirin within 1–4 weeks and continue OAC plus a P2Y12 inhibitor. Stopping the P2Y12 inhibitor at 6 months is reasonable for elective PCI at low ischemic risk.
- Suggested replacement text: "Stop aspirin within 1–4 weeks; DOAC + clopidogrel to 12 months (6 months may be reasonable after elective PCI); then DOAC alone (2023 ACC/AHA AF guideline)"
- Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC11095842/table/T57

Checked and correct: acyclovir (zoster renal tiers), aripiprazole, atorvastatin, benzonatate, buspirone, cefdinir, cefpodoxime, cefuroxime, celecoxib, ciprofloxacin (renal approx.; label CrCl 5–29 250–500 mg q18h), citalopram (age over 60: 20 mg), clonazepam, clonidine, cyclobenzaprine, diazepam, digoxin (Beers 0.125 mg), diphenhydramine, donepezil, duloxetine (avoid CrCl under 30), escitalopram, fluconazole (50% at CrCl 50 or under), fluoxetine, gabapentin renal tiers, glimepiride, glipizide (IR; XL max 20 mg), guaifenesin, hydralazine, HCTZ, hydroxychloroquine (5 mg/kg AAO), ibuprofen, indomethacin, isosorbide mononitrate, levetiracetam renal tiers, lorazepam, losartan, lovastatin, meloxicam, metformin (eGFR under 30 contraindicated; 1000 mg at 30–44 per KDIGO), metoprolol tartrate/succinate, mirtazapine, naproxen, olanzapine, ondansetron, oseltamivir renal, oxybutynin (ER 30; IR 20), pentoxifylline, pravastatin, pregabalin renal tiers, prochlorperazine, quetiapine, risperidone, rosuvastatin (10 mg at CrCl under 30), sertraline, sitagliptin (eGFR tiers), tamsulosin, terazosin, tolvaptan (30 days), tramadol (300 mg over 75 y; 200 mg CrCl under 30), verapamil, zolpidem (5 mg older adults/women); all 9 MME factors and fentanyl 2.4 (CDC 2022), methadone caution, 50 MME warning; all steroid equivalents (pred 5, prednisolone 5, methylpred 4, dex 0.75, hydrocortisone 20, cortisone 25) and notes; cellulitis 5 days (IDSA); allergy rows for carbapenem, aztreonam/ceftazidime, aspirin/NSAID, opioid phenanthrene, aromatic AEDs, dopamine blockers, sulfonamide non-antibiotics, ACEi angioedema (sacubitril/valsartan contraindicated), ACEi cough, fluoroquinolone, intolerance; C apixaban AF/VTE doses and dose-reduction criteria, rivaroxaban AF/VTE/extended/CAD-PAD doses and food, dabigatran AF/VTE doses, edoxaban AF/VTE doses and CrCl over 95; warfarin INR rows (CHEST); stable CAD over 12 months DOAC alone, NSAID avoidance, PPI; enoxaparin prophylaxis 40 mg / 30 mg at CrCl under 30, treatment 1 mg/kg daily at CrCl under 30, obesity row; cystitis (nitrofurantoin 5 d, TMP-SMX 3 d, fosfomycin), intra-abdominal 4 days (STOP-IT), HAP/VAP 7 days, COPD 5 days, sinusitis 5–7 days, C. difficile (fidaxomicin or vancomycin 10 days, IDSA/SHEA 2021); IV-to-oral rows (1:1 group, ciprofloxacin 400 IV = 500 oral, levetiracetam/lacosamide, pantoprazole/famotidine, furosemide 1:2, bumetanide/torsemide, metoprolol 1:2.5, levothyroxine IV 50–75%); NPH to glargine 80%, U-300 10–18% more, sliding scale (Beers 2023), basal-bolus reduction.
# Findings D: clinical review of D_rule_text_v88_v89.js

Reviewer: independent clinical pharmacist review. No code was changed.
Scope: allergy cross-reactivity (v88), drug-specific rules (v88), stacked interactions, lab rules and SNF controlled substances (v89).
Note: `hasClass()` membership lives in the drug table, which is not in this file. Where a finding depends on class membership, it says so.

---

## Finding 1: MISSED CASE
- Rule: `snf-controlled`, `controlled = dc.filter((med) => hasClass(med, "opioid") && !/naloxone/i.test(med.drugId || "") && med.drugId !== "buprenorphine-naloxone")` plus `benzos`
- Current: Buprenorphine-naloxone is excluded on purpose, and the regex `/naloxone/` drops any combination product whose ID contains "naloxone". Only opioids and benzodiazepines are counted.
- Problem: Buprenorphine-naloxone is schedule III and needs a valid prescription at the SNF like any other controlled substance. A missed dose of an OUD medicine on arrival risks withdrawal, return to use and overdose, so this is the worst omission in the rule. Other federally controlled drugs that are common at SNF discharge are also missed: zolpidem, eszopiclone and other Z-drugs (C-IV); pregabalin and lacosamide (C-V); phenobarbital (C-IV); methylphenidate and amphetamines (C-II); modafinil and carisoprodol (C-IV); dronabinol and testosterone (C-III); diphenoxylate-atropine (C-V). Tramadol (C-IV) is also missed if the drug table does not give it the "opioid" class.
- Suggested fix: Drive this rule from a DEA schedule field (`med.csa` in 2–5), not from drug class. If that is not possible, exclude only plain naloxone (`med.drugId !== "naloxone"`) and add the classes "z_drug", "gabapentinoid" (pregabalin only; gabapentin is controlled only in some states), "stimulant", "barbiturate" and "muscle_relaxant_controlled" (carisoprodol), plus dronabinol, testosterone, lacosamide and diphenoxylate-atropine. Add to `why`: "Buprenorphine for opioid use disorder must continue without a gap."
- Source: https://www.ecfr.gov/current/title-21/chapter-II/part-1306/subject-group-ECFR1eb5bb3a23fddd0/section-1306.11

## Finding 2: MISSING CONDITION
- Rule: `desmopressin-older`, condition `id === "desmopressin" && older`
- Current: Fires only at age 65 or older. Severity is high only when sodium is below 135. It does not check kidney function.
- Problem: DDAVP tablet labeling makes desmopressin contraindicated at CrCl below 50 mL/min and in current or past hyponatremia, at any age. A 60-year-old with CrCl 35 gets no flag, and a 70-year-old with CrCl 35 and normal sodium gets only "moderate".
- Suggested fix: Fire when `older || (crcl != null && crcl < 50) || (patient.na != null && patient.na < 135)`. Set severity "high" when `crcl < 50` or `na < 135`. Add to `why`: " Contraindicated at CrCl below 50 mL/min and with hyponatremia (labeling)." Change `basis` to: "2023 AGS Beers Criteria: avoid for nocturia or nocturnal polyuria. DDAVP labeling: contraindicated at CrCl < 50 mL/min and with current or prior hyponatremia."
- Source: https://www.drugs.com/pro/ddavp-tablets.html ; https://gwep.usc.edu/wp-content/uploads/2023/11/AGS-2023-BEERS-Pocket-PRINTABLE.pdf

## Finding 3: OUTDATED
- Rule: `V89_HEPATOTOXIC.statin` (used by `lft-hepatotoxic`)
- Current: "Statins: hold if ALT or AST stays above 3 times the upper limit (labeling)."
- Problem: Current statin labeling no longer says to hold for transaminases persistently above 3 times the upper limit. The atorvastatin label (2024) says to consider liver tests before starting and when clinically indicated, and to stop only for serious liver injury with symptoms, hyperbilirubinemia or jaundice. Its only liver contraindication is acute liver failure or decompensated cirrhosis. The current text pushes pharmacists to stop statins in patients who need them, for example after ACS.
- Suggested fix: "Statins: isolated transaminase rises are usually not a reason to stop. Stop for serious liver injury with symptoms, jaundice or high bilirubin. Contraindicated in acute liver failure or decompensated cirrhosis (labeling)." Consider making a statin-only hit "info" severity unless bilirubin is raised.
- Source: https://www.accessdata.fda.gov/drugsatfda_docs/label/2024/020702s081lbl.pdf

## Finding 4: OUTDATED
- Rule: `V89_HEPATOTOXIC.pioglitazone`
- Current: "Pioglitazone: do not start if ALT is above 2.5 times normal (labeling)."
- Problem: The 2.5-times cutoff is from older Actos labeling. Current labeling says to start with caution when liver tests are abnormal, to stop when ALT is above 3 times the upper limit, and not to restart if ALT is above 3 times with bilirubin above 2 times and no other cause.
- Suggested fix: "Pioglitazone: stop if ALT is above 3 times the upper limit; do not restart without another explanation (labeling)."
- Source: https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=f6cad01e-cd65-4c8d-9e49-399404f22005

## Finding 5: MISSED CASE
- Rule: `V89_HEPATOTOXIC` keys (list used by `lft-hepatotoxic`)
- Current: statin, isoniazid, methotrexate, valproate, amiodarone, ketoconazole, voriconazole, fluconazole, terbinafine, nitrofurantoin, ketorolac, naltrexone, azathioprine, leflunomide, febuxostat, pioglitazone.
- Problem: Several common or high-risk liver-toxic drugs are missing:
  - amoxicillin-clavulanate, the most common cause of drug-induced liver injury in US series;
  - pyrazinamide and rifampin, which are given alongside isoniazid, which is on the list;
  - tolvaptan (Samsca), whose own v88 card cites liver injury;
  - diclofenac and other NSAIDs. The string says "NSAIDs" but only ketorolac is keyed;
  - dantrolene and bosentan (boxed warnings), duloxetine, labetalol, carbamazepine, phenytoin, sulfamethoxazole-trimethoprim and allopurinol.
  The map is keyed on exact drugId, so `valproate` will also miss `divalproex` and `valproic-acid` if the table uses those IDs.
- Suggested fix: Add these keys:
  - `"amoxicillin-clavulanate"`: "Amoxicillin-clavulanate: leading cause of drug-induced liver injury (often cholestatic, can appear after stopping)."
  - `pyrazinamide`: "Pyrazinamide: most hepatotoxic first-line TB drug; same stop thresholds as isoniazid (ATS/CDC/IDSA)."
  - `rifampin`: "Rifampin: hepatotoxic, especially with isoniazid or pyrazinamide."
  - `tolvaptan`: "Tolvaptan: stop with liver injury; avoid in liver disease (labeling)."
  - `diclofenac`: "Diclofenac: most hepatotoxic NSAID (labeling)."
  - `dantrolene`: "Dantrolene: boxed warning for hepatotoxicity."
  - `bosentan`: "Bosentan: boxed warning; monthly liver tests."
  - `duloxetine`: "Duloxetine: avoid in chronic liver disease (labeling)."
  - `labetalol`: "Labetalol: hepatic injury warning (labeling)."
  - `divalproex` and `"valproic-acid"`: same text as `valproate`.
  Alternatively, apply the NSAID string by class: `hasClass(med, "nsaid")`.
- Source: https://www.accessdata.fda.gov/drugsatfda_docs/label/2021/022275s017lbl.pdf (tolvaptan liver warning); other entries are from their labeling and the ATS/CDC/IDSA TB guideline. Not each was fetched separately.

## Finding 6: FALSE ALARM RISK
- Rule: `serotonin-load` (block 1a), `sero.length >= 2` over `hasClass(med,"serotonin") || V89_SEROTONIN_EXTRA`
- Current: The rule fires for any 2 members. Its `why` says they "add serotonin effect to antidepressants".
- Problem: The rule fires when no antidepressant is present: fentanyl + methadone, fentanyl + cyclobenzaprine, or sumatriptan + buspirone. Opioid rotations and hospice regimens are common at SNF discharge, so this will generate many low-value cards, and the `why` text is then wrong. On the other side, the extra set lists only 2 of the 7 triptans, and it leaves out tramadol even though the `why` names it. Tramadol is missed unless the drug table gives it the "serotonin" class.
- Suggested fix: Require at least one primary serotonergic agent: `sero.length >= 2 && sero.some((m) => hasClass(m, "serotonin"))`, where "serotonin" covers SSRI, SNRI, TCA, MAOI, trazodone, mirtazapine and vortioxetine. Add `"tramadol", "zolmitriptan", "eletriptan", "naratriptan", "almotriptan", "frovatriptan", "methylene-blue", "st-johns-wort"` to `V89_SEROTONIN_EXTRA` (methylene blue belongs with the linezolid/MAOI rule if one exists).
- Source: FDA 2016 opioid–serotonin syndrome safety communication (all opioid labels updated). The class list is from product labeling; no single URL was fetched for this item.

## Finding 7: MISSED CASE / FALSE ALARM RISK
- Rule: `ALLERGY_CLASS_WORDS` NSAID entry, `(med) => hasClass(med, "nsaid") && med.drugId !== "aspirin"`
- Current: An allergy recorded as "NSAIDs" never flags aspirin, and it does flag celecoxib.
- Problem: The 2022 AAAAI/ACAAI parameter says aspirin and every COX-1-inhibiting NSAID cross-react in AERD, NSAID-exacerbated cutaneous disease and NSAID-induced urticaria/angioedema. A patient whose allergy reads "NSAIDs – angioedema" gets no alert for aspirin 81 mg. The same parameter says a selective COX-2 inhibitor may be used in any NSAID hypersensitivity phenotype, so flagging celecoxib at the same level is a false alarm.
- Suggested fix: Remove the aspirin exclusion for this allergy match:
  `(med) => hasClass(med, "nsaid") && !hasClass(med, "cox2_selective")`
  Emit celecoxib as a separate "info" card: "COX-2 selective inhibitors are generally tolerated in NSAID cross-reactive reactions (AAAAI/ACAAI 2022)." For aspirin, use: "Aspirin cross-reacts with NSAIDs in AERD and NSAID-induced urticaria/angioedema; confirm the reaction type, or allergy referral for aspirin challenge if aspirin is essential."
- Source: https://www.aaaai.org/Aaaai/media/Media-Library-PDFs/Allergist%20Resources/Statements%20and%20Practice%20Parameters/Drug-Allergy-PP-9-2022.pdf

## Finding 8: FALSE ALARM RISK
- Rule: The v88 header cross-reactivity "penicillin and carbapenems" (with `CARBAPENEMS`), and "ceftazidime and aztreonam"
- Current: Penicillin allergy is cross-matched to carbapenems. Ceftazidime is paired only with aztreonam.
- Problem: The 2022 parameter suggests carbapenems may be given without testing to patients with penicillin or cephalosporin allergy, whatever the reaction (anaphylaxis included). A penicillin-to-carbapenem card above "info" contradicts the guideline the tool cites and can delay needed therapy. Separately, cefiderocol has the same R1 side chain as ceftazidime and aztreonam, so the side-chain pairing misses it. `CARBAPENEMS` also misses the combination products meropenem-vaborbactam and imipenem-cilastatin-relebactam.
- Suggested fix: Penicillin allergy → carbapenem: severity "info", with the text "Carbapenems may be given without testing in penicillin allergy (AAAAI/ACAAI 2022)." Keep severe delayed reactions (SJS/TEN/DRESS) as the only exception. Make the side-chain group `["ceftazidime", "aztreonam", "cefiderocol", "ceftazidime-avibactam"]`. Add `"meropenem-vaborbactam", "imipenem-cilastatin-relebactam"` to `CARBAPENEMS`.
- Source: https://www.aaaai.org/Aaaai/media/Media-Library-PDFs/Allergist%20Resources/Statements%20and%20Practice%20Parameters/Drug-Allergy-PP-9-2022.pdf ; https://pmc.ncbi.nlm.nih.gov/articles/PMC9989360

## Finding 9: MISSED CASE
- Rule: `PHENANTHRENE_OPIOIDS`
- Current: `["morphine","codeine","hydrocodone","hydrocodone-apap","hydromorphone","oxycodone","oxycodone-apap","oxymorphone","apap-codeine"]`
- Problem: Buprenorphine (and buprenorphine-naloxone), levorphanol, butorphanol and nalbuphine are also phenanthrene or morphinan-derived opioids, and standard opioid-allergy charts list them in that group. A patient with a true morphine anaphylaxis started on buprenorphine is not flagged.
- Suggested fix: Add `"buprenorphine", "buprenorphine-naloxone", "levorphanol", "butorphanol", "nalbuphine"`, plus `"oxycodone-asa"` and `"dihydrocodeine"` combinations if they are in the table. Also, most reported opioid "allergies" are histamine-release pseudoallergy (itching, flushing), so keep these cards at low severity unless `severe` is true.
- Source: https://www.medschool.umaryland.edu/em/cme/umem-educational-pearls/?id=578 ; https://www.pharmacytimes.com/view/opioid-allergy-pseudo-allergy-or-adverse-effect

## Finding 10: FALSE ALARM RISK / MISSED CASE
- Rule: `SEVERE_REACTION_RE`
- Current: `...|sjs|stevens|ten\b|toxic epidermal|dress|...|hit\b|...`
- Problem: `ten\b` has no leading word boundary, so it matches "often", "eaten", "bitten" and "listen". `dress` matches "address". Both cause false "severe" allergies: "nausea, often" is classed as severe and overrides the intolerance logic. The regex also misses several severe reactions:
  - AGEP or pustular eruptions;
  - "difficulty breathing", "trouble breathing" and "airway";
  - hemolytic anemia;
  - vasculitis;
  - neutropenia;
  - "anaphylactoid" (matched only by accident through `anaphyla`; acceptable).
  Hypotension is mostly an expected dose effect (ACE inhibitors, alpha-blockers) and will over-call "severe".
- Suggested fix: `/anaphyla|angioedema|swelling|throat|stridor|bronchospasm|wheez|shortness of breath|\bsob\b|difficulty breathing|trouble breathing|airway|\bsjs\b|stevens|\bten\b|toxic epidermal|\bdress\b|\bagep\b|pustul|blister|desquam|mucos|hives|urticaria|seizure|\bhit\b|thrombocytopenia|agranulocytosis|neutropenia|hemoly|hepatitis|pancreatitis|nephritis|vasculitis|serum sickness/i`. Move `hypotension` to a "reaction needs review" tier, not "severe".
- Source: Clinical classification per the 2022 drug allergy parameter (severe cutaneous adverse reactions: SJS/TEN, DRESS, AGEP): https://www.aaaai.org/Aaaai/media/Media-Library-PDFs/Allergist%20Resources/Statements%20and%20Practice%20Parameters/Drug-Allergy-PP-9-2022.pdf

## Finding 11: MISSING CONDITION
- Rule: `bethanechol-caution`
- Current: Triggers on asthma, COPD or "brady" only, at severity "moderate". `basis` says "contraindicated in asthma, bradycardia, and coronary artery disease."
- Problem: The rule does not check CAD, although its own basis names it. Labeling also contraindicates bethanechol in hyperthyroidism, peptic ulcer, epilepsy, parkinsonism, hypotension, and mechanical GI or bladder-outlet obstruction. Bladder-outlet obstruction matters most here: retention from BPH is mechanical obstruction, and a cholinergic drug can cause bladder rupture. For a labeled contraindication, "moderate" is too low.
- Suggested fix: Trigger on `asthma || copd || cad || /brady|hypotension|hyperthyroid|peptic ulcer|\bpud\b|epilep|seizure|parkinson|bph|prostat|obstruct/i`. Set severity "high" for asthma, CAD, bradycardia or obstruction. Change `basis` to: "Bethanechol labeling: contraindicated in asthma, pronounced bradycardia or hypotension, coronary artery disease, hyperthyroidism, peptic ulcer, epilepsy, parkinsonism, and mechanical GI or bladder-outlet obstruction."
- Source: https://drugcentral.org/label/cb6a43e9-5663-47e1-8f77-ed4cb806436d/view

## Finding 12: IMPRECISE
- Rule: `ddi-daptomycin-statin`
- Current: recommendation "...confirm weekly CK on the OPAT or SNF orders."; basis "...monitor CK weekly."
- Problem: Labeling says to monitor CK weekly, and more often in patients with recent or current statin therapy. This card fires only when a statin is present, so "weekly" understates what the label asks for.
- Suggested fix: recommendation: "Consider holding the statin during daptomycin. If it continues (or was taken recently), order CK more often than weekly (e.g., twice weekly) on the OPAT or SNF orders, and teach the patient to report muscle pain or weakness." basis: "Daptomycin labeling: consider temporarily suspending HMG-CoA reductase inhibitors; CK weekly, and more frequently with recent or concomitant statin use."
- Source: https://www.accessdata.fda.gov/drugsatfda_docs/label/2023/217415s000lbl.pdf

## Finding 13: MISSING CONDITION
- Rule: `inr-high-warfarin`
- Current: For INR ≥ 5: "Confirm the dose is held, the plan for vitamin K if bleeding risk is high, and an INR check within 1–2 days."
- Problem: CHEST advises against routine vitamin K for INR 4.5–10 without bleeding, and advises oral vitamin K (2.5–5 mg) when INR is above 10 without bleeding. The card gives no INR-above-10 action and does not cover bleeding (4-factor PCC plus IV vitamin K), so a patient going home with INR 11 gets the same text as one with INR 5.2.
- Suggested fix: Add a tier: `patient.inr > 10` → "Hold warfarin and give oral vitamin K 2.5–5 mg (CHEST); recheck INR within 24 hours; reconsider discharge timing." For 5–10: "Hold 1–2 doses, no routine vitamin K unless bleeding risk is high, recheck INR in 1–2 days." Add to all tiers: "Any bleeding: urgent evaluation (4-factor PCC plus IV vitamin K for major bleeding)."
- Source: https://www.aafp.org/pubs/afp/issues/2013/0415/p556.html (summary of CHEST AT9 2012)

## Finding 14: MISSED CASE / OUTDATED
- Rule: `a1c-overtreated`
- Current: `lowRisk = sulfonylurea || insulin`; threshold `a1c < (older ? 7 : 6.5)`; basis "ADA Standards of Care 2025, Older Adults".
- Problem:
  - Meglitinides (repaglinide, nateglinide) are named by ADA as hypoglycemia-causing agents but are not counted.
  - For age 65 and older, the cutoff of 7.0 misses patients with complex health (goal under 8.0%). A1c 7.0–7.9 in a multimorbid adult going to a SNF is overtreatment. ADA says that for very complex or PALTC patients, and for short-term SNF stays, you should not rely on A1c at all and should avoid hypoglycemia.
  - Today is December 2026, and the Standards of Care in Diabetes—2026 (published December 2025) are current.
  - The variable name `lowRisk` holds the high-risk drugs. This is a clarity issue only.
- Suggested fix: `hasClass(med, "sulfonylurea") || hasClass(med, "insulin") || hasClass(med, "meglitinide")`. Threshold for age 65 and older: `< 8.0` when `snf` or there are 2 or more chronic conditions, otherwise `< 7.5`. Severity "moderate" for older adults, "high" if `glucoseLow < 70`. Change `basis` to: "ADA Standards of Care in Diabetes—2026, Section 13 (Older Adults): goals <7.0–7.5% healthy, <8.0% complex; deintensify insulin, sulfonylureas or meglitinides when at high hypoglycemia risk; in SNF short stays avoid reliance on A1c (glucose goal 100–200 mg/dL)."
- Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC12690186

## Finding 15: IMPRECISE
- Rule: `a1c-high`
- Current: `patient.a1c >= 10`; `intensified = insulin || glp1`; basis "consider insulin when A1c is at or above 10%..."
- Problem: ADA wording is A1c above 10% (or glucose ≥ 300 mg/dL, or symptoms or catabolism). ADA also says to consider a GLP-1 RA or a dual GIP/GLP-1 RA (tirzepatide) before insulin in most people. If tirzepatide is not in the "glp1" class, a patient on tirzepatide is falsely flagged. The citation year is also outdated (2026 Standards are current).
- Suggested fix: `patient.a1c > 10`; `intensified = insulin || glp1 || hasClass(med, "gip_glp1") || med.drugId === "tirzepatide"`. basis: "ADA Standards of Care in Diabetes—2026, Section 9: consider a GLP-1 RA or dual GIP/GLP-1 RA before insulin in most people; consider insulin when A1c is above 10%, glucose is at or above 300 mg/dL, or there are symptoms or catabolism."
- Source: https://diabetesed.net/wp-content/uploads/2024/12/ADA-2025-Instensifying-Injectable-Therapy_v2.pdf (ADA algorithm summary)

## Finding 16: IMPRECISE / FALSE ALARM RISK
- Rule: `loperamide-caution` (C. difficile branch)
- Current: Triggered by any C. diff text in the problem list or notes. basis "IDSA/SHEA C. difficile guideline: avoid antimotility agents in active infection." recommendation "Recommend stopping loperamide while C. difficile is being treated."
- Problem: The 2017 and 2021 IDSA/SHEA updates make no antimotility recommendation (the "avoid" statement is from the 2010 SHEA/IDSA guideline). ACG 2021 says to avoid antimotility agents in untreated or fulminant CDI, and that once anti-CDI therapy has started they can be used as needed. The text regex also fires "high" on a remote history ("hx C diff 2019").
- Suggested fix: Treat CDI as active only if oral vancomycin, fidaxomicin or metronidazole is on the discharge list or the problem is flagged active. Severity "high" if active CDI and no CDI antibiotic, or fulminant disease. Otherwise "moderate". recommendation: "Avoid loperamide in untreated or fulminant C. difficile; once treatment has started, limit to as-needed use and stop if abdominal distension develops." basis: "ACG 2021 C. difficile guideline (antimotility agents: avoid in untreated or fulminant CDI); 2010 SHEA/IDSA guideline."
- Source: https://www.darmzentrum-bern.ch/fileadmin/darmzentrum/Education/Bible_Class/2021/Bacterial_GI_Infections/ACG_Guideline_C.diff_Infection.pdf ; https://academic.oup.com/cid/article/66/7/987/4942452

## Finding 17: ERROR (citation)
- Rule: `phenazopyridine-limit` basis
- Current: "AGS Beers (avoid at CrCl < 50 in some references)."
- Problem: Phenazopyridine does not appear anywhere in the 2023 AGS Beers Criteria, including the renal table. The CrCl < 50 cutoff comes from tertiary references, not Beers.
- Suggested fix: "Phenazopyridine labeling: use no longer than 2 days with an antibacterial for UTI; contraindicated in renal insufficiency. CrCl < 50 mL/min cutoff per tertiary references (e.g., Lexicomp)." Optionally add G6PD deficiency (hemolysis) to the `why`.
- Source: https://gwep.usc.edu/wp-content/uploads/2023/11/AGS-2023-BEERS-Pocket-PRINTABLE.pdf

## Finding 18: IMPRECISE / MISSING CONDITION
- Rule: `tolvaptan-monitor`
- Current: recommendation "Confirm the sodium check within 24–48 hours after any start or restart, liver tests, no fluid restriction in the first 24 hours, and a 30-day stop date for hyponatremia use."
- Problem: The Samsca boxed warning requires every start and restart to happen in a hospital with close sodium monitoring. The text implies a restart can be done outside the hospital as long as sodium is checked. The card also leaves out these contraindications or limits:
  - strong CYP3A inhibitors (e.g., clarithromycin, ketoconazole, ritonavir);
  - "avoid in underlying liver disease, including cirrhosis";
  - hypovolemic hyponatremia.
- Suggested fix: "Confirm tolvaptan was started in hospital with close sodium monitoring (correction no more than 12 mEq/L in 24 h), that any restart after an interruption is done in hospital, a sodium check within 24–48 hours of discharge, liver tests, no strong CYP3A inhibitor on the list, no liver disease or cirrhosis, and a stop date no later than 30 days after starting (hyponatremia use)." Add a cross-check: `dc.some((m) => hasClass(m, "strong_cyp3a_inhibitor"))` → severity "high". If the drug table maps Jynarque (ADPKD) to the same drugId, suppress the 30-day text for it.
- Source: https://www.accessdata.fda.gov/drugsatfda_docs/label/2021/022275s017lbl.pdf

## Finding 19: MISSED CASE
- Rule: `triple-antithrombotic`, `anticoag = ... && !hasClass(med, "parenteral_anticoagulant")`
- Current: Leaves out parenteral anticoagulants.
- Problem: Enoxaparin (VTE treatment, or bridging to warfarin) plus aspirin plus a P2Y12 inhibitor is triple therapy, with the same bleeding risk, and it is common at SNF discharge after PCI.
- Suggested fix: Count parenteral anticoagulants at treatment doses: `hasClass(med, "anticoagulant") && (!hasClass(med, "parenteral_anticoagulant") || med.treatmentDose)`, or exclude only prophylactic-dose enoxaparin/heparin.
- Source: 2020 ACC ECDP on antithrombotic therapy in AF or VTE after PCI (J Am Coll Cardiol 2021;77:629–658). Not fetched in this session; the concept is not dose-form specific.

## Finding 20: MISSED CASE
- Rule: Block 1b (QT stacking and low magnesium)
- Current: Raises `mg-low` to "high" when there is a QT drug. No equivalent for potassium.
- Problem: Hypokalemia is at least as strong a torsades risk factor as hypomagnesemia, and loop diuretics are often discharged together with QT drugs (ondansetron, antipsychotics, fluoroquinolones, methadone).
- Suggested fix: Mirror the magnesium block for `k-low` (or `patient.k < 3.5`) with a QT drug: "Potassium X with [QT drugs]. Low potassium adds torsades risk. Replete to at least 4.0 mEq/L and confirm a recent QTc."
- Source: General QT-risk practice (AHA/ACCF scientific statement on drug-induced torsades). No URL was fetched for this item.

## Finding 21: IMPRECISE / FALSE ALARM RISK
- Rule: `ALLERGY_CLASS_WORDS` phenothiazine entry → `DOPAMINE_BLOCKERS`
- Current: `/\bphenothiazines?\b|.../` matches `["haloperidol","prochlorperazine","metoclopramide","promethazine","chlorpromazine","droperidol","perphenazine","trimethobenzamide"]`
- Problem: Allergy text naming "phenothiazines" flags haloperidol (a butyrophenone), droperidol, metoclopramide and trimethobenzamide (benzamides). Those are not phenothiazines and have no structural cross-reactivity for true hypersensitivity. Meanwhile the phenothiazines fluphenazine, trifluoperazine and thioridazine are missing. Shared dopamine blockade matters only for dystonia or EPS history, which is an adverse effect, not an allergy.
- Suggested fix: Split into two sets. `PHENOTHIAZINES = ["prochlorperazine","promethazine","chlorpromazine","perphenazine","fluphenazine","trifluoperazine","thioridazine"]` for the "phenothiazine" word. Keep `DOPAMINE_BLOCKERS` (adding fluphenazine and the antipsychotics) only for reactions matching `/eps|dystonia|extrapyramidal|akathisia|nms|neuroleptic malignant/`, with text that calls it a "prior dopamine-blocker adverse reaction", not an allergy.
- Source: Structural classification, no external fetch.

## Finding 22: MISSED CASE
- Rule: `AROMATIC_AEDS`
- Current: `["carbamazepine","oxcarbazepine","phenytoin","fosphenytoin","phenobarbital","lamotrigine","primidone"]`
- Problem: Eslicarbazepine is an oxcarbazepine analog with the same SJS/TEN and DRESS risk (labeling warns about HLA-B*1502 and cross-reactivity with oxcarbazepine). Rufinamide is also often grouped with these drugs.
- Suggested fix: Add `"eslicarbazepine"` (and optionally `"rufinamide"`).
- Source: Eslicarbazepine (Aptiom) labeling (SJS/TEN, DRESS, HLA-B*1502). Not fetched in this session.

## Finding 23: IMPRECISE
- Rule: `methimazole-counsel` recommendation
- Current: "Counsel to stop and get a CBC for fever or sore throat; check liver tests and a CBC at follow-up."
- Problem: The 2016 ATA guideline recommends a baseline CBC with differential and liver profile before starting, and does not recommend routine CBC monitoring.
- Suggested fix: "Confirm a baseline CBC with differential and liver tests were done before starting. Counsel in writing to stop methimazole and get an urgent CBC for fever, sore throat or mouth ulcers, and to report jaundice, dark urine or pruritus."
- Source: 2016 ATA Hyperthyroidism Guidelines (Thyroid 2016;26:1343). Not fetched in this session.

## Finding 24: IMPRECISE
- Rule: `snf-controlled` why/recommendation
- Current: "...a schedule II opioid cannot be supplied from the discharge order alone." / "Confirm a signed prescription (or e-prescription to the SNF pharmacy)..."
- Problem: The text is correct but incomplete. Under 21 CFR 1306.11(f), a faxed schedule II prescription for a long-term care facility resident serves as the original, which is the usual practical route. Pharmacists need this option to avoid delays.
- Suggested fix: Change the recommendation to: "Confirm a signed prescription (EPCS to the SNF's pharmacy, or a faxed signed prescription, which counts as the original for LTCF residents under 21 CFR 1306.11(f)) with a quantity and stop date goes with the transfer."
- Source: https://www.ecfr.gov/current/title-21/chapter-II/part-1306/subject-group-ECFR1eb5bb3a23fddd0/section-1306.11

## Finding 25: IMPRECISE (citation)
- Rule: `lft-apap` basis
- Current: "AASLD and FDA guidance: 2 g/day is the usual ceiling in liver disease."
- Problem: FDA labeling does not set a 2 g/day ceiling for liver disease. OTC labeling says "ask a doctor before use" with liver disease. The 2 g/day figure is expert and hepatology practice. Also, when ALT is at least 3 times the upper limit without a known cause, acetaminophen itself may be the cause.
- Suggested fix: basis: "Hepatology expert guidance (e.g., AASLD): 2 g/day is the usual ceiling in liver disease; FDA OTC labeling advises asking a doctor with liver disease." Add to recommendation: "If the cause of the liver injury is unknown, consider holding acetaminophen until it is clarified."
- Source: No single URL was fetched; flagged for citation accuracy.

---

## Checked and correct:
- `desmopressin-older`: Beers 2023 statement (avoid for nocturia or nocturnal polyuria; hyponatremia) is accurate. The kidney-function and age gaps are covered in Finding 2.
- `tolvaptan-monitor`: osmotic demyelination risk, liver injury, 30-day limit and "no fluid restriction in the first 24 hours" match Samsca labeling. Gaps are in Finding 18.
- `loperamide-caution` dose branch: 16 mg/day Rx maximum, 8 mg/day OTC, QT/torsades/cardiac arrest, and the FDA 2016/2018 communications are correct.
- `febuxostat-cv`: 2019 boxed warning (higher CV death than allopurinol in CARES) and ACR 2020 preference for allopurinol are correct.
- `isoniazid-b6`: pyridoxine 25–50 mg/day and the risk groups (diabetes, alcohol, malnutrition, CKD, HIV, pregnancy, advanced age) are consistent with ATS/CDC/IDSA.
- `V89_HEPATOTOXIC.isoniazid`: stop at 3 times the upper limit with symptoms or 5 times without, per ATS/CDC.
- `cinacalcet-monitor`: calcium within 1 week of starting, and do not start if calcium is below the lower limit of normal (labeling); QT link through hypocalcemia.
- `methimazole-counsel`: agranulocytosis counseling content (wording refinement in Finding 23).
- `phenazopyridine-limit`: 2-day limit with an antibacterial, renal contraindication, and orange discoloration and contact-lens staining (citation fixed in Finding 17).
- `triple-antithrombotic`: hospital-only or up to 30 days of triple therapy, clopidogrel as the preferred P2Y12 inhibitor, PPI with combination therapy, and roughly double major bleeding (AUGUSTUS) are consistent with the 2020 ACC ECDP.
- QT stacking escalation at 3 or more drugs, and magnesium repletion to at least 2 mg/dL with QT drugs (standard practice).
- `inr-high-warfarin`: the >3.5 moderate and ≥5 high tiers and the "hold and recheck" logic (vitamin K tiering in Finding 13).
- `V89_HEPATOTOXIC` entries for amiodarone (stop or reduce above 3 times normal), leflunomide (boxed warning; do not start above 2 times the upper limit), valproate and ketoconazole (boxed warnings), terbinafine (not for chronic or active liver disease), voriconazole, fluconazole, nitrofurantoin, naltrexone, azathioprine, methotrexate and febuxostat.
- `a1c-overtreated` `why` text: older-adult goals of <7.0–7.5% (healthy) and <8.0% (complex) match ADA Section 13.
- 21 CFR 1306.11 (schedule II) and 1306.21 (schedules III–V) are the correct citations for the SNF item.
- Aztreonam/ceftazidime side-chain pairing (AAAAI/ACAAI 2022: aztreonam is safe in penicillin and cephalosporin allergy except ceftazidime allergy). Cefiderocol addition is in Finding 8.
- `INTOLERANCE_RE` separation of intolerance from allergy (myalgia, GI upset, and similar) is a sound approach.
