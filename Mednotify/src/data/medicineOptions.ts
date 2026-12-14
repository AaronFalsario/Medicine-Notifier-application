const medicineCatalog = [
  'Paracetamol (Biogesic)', 'Ibuprofen (Advil)', 'Mefenamic Acid', 'Naproxen (Flanax)', 'Aspirin',
  'Alaxan FR', 'Celecoxib', 'Diclofenac', 'Etoricoxib (Arcoxia)', 'Tramadol', 'Bioflu', 'Neozep',
  'Decolgen', 'Cetirizine (Allertec)', 'Loratadine (Claritin)', 'Diphenhydramine', 'Carbocisteine (Solmux)',
  'Dextromethorphan', 'Ambroxol', 'Phenylephrine', 'Chlorphenamine maleate', 'Montelukast', 'Levocetirizine',
  'Betamethasone', 'Amlodipine', 'Losartan', 'Atenolol', 'Metoprolol', 'Captopril', 'Enalapril', 'Valsartan',
  'Telmisartan', 'Isosorbide Dinitrate', 'Isosorbide Mononitrate', 'Clonidine', 'Diltiazem', 'Carvedilol',
  'Clopidogrel', 'Methyldopa', 'Tamsulosin', 'Atorvastatin', 'Rosuvastatin', 'Simvastatin', 'Fenofibrate',
  'Metformin', 'Gliclazide', 'Insulin Glargine', 'Insulin 70/30', 'Dapagliflozin', 'Canagliflozin',
  'Empagliflozin', 'Saxagliptin', 'Linagliptin', 'Vildagliptin', 'Alogliptin', 'Gabapentin', 'Orlistat',
  'Brompheniramine', 'Loperamide', 'Bisacodyl', 'Magnesium Hydroxide (Kremil-S)', 'Gaviscon', 'Omeprazole',
  'Pantoprazole', 'Ranitidine', 'Domperidone', 'Metoclopramide', 'Hyoscine butylbromide (Buscopan)',
  'Dicycloverine', 'Simethicone', 'Ketoconazole', 'Mupirocin', 'Hydrocortisone', 'Clotrimazole',
  'Povidone-iodine', 'Hydrogen peroxide', 'Calamine lotion', 'Retinol', 'Salicylic acid', 'Benzoyl peroxide',
  'Silver sulfadiazine', 'Terbinafine', 'Multivitamins (Enervon C)', 'Multivitamins + Minerals (Centrum)',
  'Vitamin C (Ceelin)', 'Vitamin E (Myra E)', 'Cherifer', 'Ferrous sulfate + Folic acid', 'Zinc supplements',
  'Vitamin D3', 'Vitamin B-complex', 'Magnesium supplements', 'Omega-3', 'Calcium + Vitamin D', 'Glucosamine',
  'Melatonin', 'Coenzyme Q10', 'Lagundi', 'Sambong', 'Tawa-tawa',

  'Acetaminophen', 'Paracetamol', 'Ibuprofen', 'Naproxen', 'Metamizole', 'Ketorolac', 'Indomethacin',
  'Meloxicam', 'Piroxicam', 'Ketoprofen', 'Etodolac', 'Colchicine', 'Allopurinol', 'Febuxostat',
  'Probenecid', 'Lidocaine', 'Bupivacaine',

  'Amoxicillin', 'Amoxicillin/clavulanic acid', 'Ampicillin', 'Benzathine benzylpenicillin',
  'Phenoxymethylpenicillin', 'Flucloxacillin', 'Cloxacillin', 'Cefalexin', 'Cefadroxil', 'Cefuroxime',
  'Cefixime', 'Cefpodoxime', 'Ceftriaxone', 'Cefotaxime', 'Cefazolin', 'Cefdinir', 'Ceftazidime', 'Cefepime',
  'Cefoperazone', 'Cefoperazone/sulbactam', 'Piperacillin/tazobactam', 'Meropenem', 'Imipenem/cilastatin',
  'Ertapenem', 'Azithromycin', 'Clarithromycin', 'Erythromycin', 'Clindamycin', 'Doxycycline', 'Tetracycline',
  'Minocycline', 'Ciprofloxacin', 'Levofloxacin', 'Moxifloxacin', 'Ofloxacin', 'Metronidazole', 'Tinidazole',
  'Nitrofurantoin', 'Fosfomycin', 'Trimethoprim', 'Sulfamethoxazole/trimethoprim', 'Chloramphenicol',
  'Linezolid', 'Vancomycin', 'Amikacin', 'Gentamicin', 'Neomycin', 'Rifampicin', 'Isoniazid',
  'Pyrazinamide', 'Ethambutol', 'Dapsone',

  'Fluconazole', 'Itraconazole', 'Voriconazole', 'Miconazole', 'Nystatin', 'Griseofulvin', 'Amphotericin B',
  'Acyclovir', 'Valaciclovir', 'Oseltamivir', 'Zanamivir', 'Remdesivir', 'Nirmatrelvir/ritonavir',
  'Tenofovir disoproxil', 'Lamivudine', 'Entecavir', 'Sofosbuvir', 'Sofosbuvir/velpatasvir',
  'Dolutegravir', 'Efavirenz', 'Zidovudine',

  'Hydrochlorothiazide', 'Chlorthalidone', 'Indapamide', 'Furosemide', 'Torsemide', 'Bumetanide',
  'Spironolactone', 'Eplerenone', 'Lisinopril', 'Ramipril', 'Perindopril', 'Quinapril', 'Irbesartan',
  'Candesartan', 'Olmesartan', 'Nifedipine', 'Verapamil', 'Bisoprolol', 'Propranolol', 'Nebivolol',
  'Labetalol', 'Hydralazine', 'Minoxidil', 'Amiodarone', 'Digoxin', 'Adenosine', 'Ivabradine',
  'Nitroglycerin', 'Enoxaparin', 'Heparin', 'Warfarin', 'Apixaban', 'Rivaroxaban', 'Dabigatran',
  'Edoxaban', 'Ticagrelor', 'Prasugrel', 'Dipyridamole', 'Pravastatin', 'Pitavastatin', 'Fluvastatin',
  'Ezetimibe',

  'Glimepiride', 'Glipizide', 'Pioglitazone', 'Acarbose', 'Sitagliptin', 'Semaglutide', 'Liraglutide',
  'Dulaglutide', 'Tirzepatide', 'Insulin aspart', 'Insulin lispro', 'Insulin detemir', 'Insulin degludec',
  'Regular insulin',

  'Salbutamol', 'Albuterol', 'Terbutaline', 'Formoterol', 'Salmeterol', 'Indacaterol', 'Ipratropium',
  'Tiotropium', 'Budesonide', 'Fluticasone propionate', 'Beclometasone', 'Mometasone', 'Glycopyrronium',
  'Aminophylline', 'Theophylline', 'Fexofenadine', 'Desloratadine', 'Promethazine',

  'Esomeprazole', 'Lansoprazole', 'Rabeprazole', 'Famotidine', 'Cimetidine', 'Ondansetron', 'Granisetron',
  'Lactulose', 'Polyethylene glycol', 'Senna', 'Psyllium', 'Oral rehydration salts', 'Ursodeoxycholic acid',
  'Mesalazine', 'Sulfasalazine',

  'Levetiracetam', 'Sodium valproate', 'Valproic acid', 'Carbamazepine', 'Oxcarbazepine', 'Lamotrigine',
  'Topiramate', 'Pregabalin', 'Clonazepam', 'Diazepam', 'Lorazepam', 'Alprazolam', 'Amitriptyline',
  'Fluoxetine', 'Sertraline', 'Citalopram', 'Escitalopram', 'Paroxetine', 'Venlafaxine', 'Duloxetine',
  'Mirtazapine', 'Bupropion', 'Quetiapine', 'Risperidone', 'Olanzapine', 'Aripiprazole', 'Haloperidol',
  'Lithium carbonate', 'Methylphenidate', 'Atomoxetine',

  'Levothyroxine', 'Methimazole', 'Carbimazole', 'Propylthiouracil', 'Prednisone', 'Prednisolone',
  'Dexamethasone', 'Estradiol', 'Progesterone', 'Ethinylestradiol/levonorgestrel', 'Levonorgestrel',
  'Medroxyprogesterone', 'Testosterone',

  'Adapalene', 'Tretinoin', 'Clobetasol', 'Tacrolimus ointment', 'Fusidic acid', 'Permethrin', 'Ivermectin',
  'Latanoprost', 'Timolol eye drops', 'Brimonidine', 'Dorzolamide', 'Moxifloxacin eye drops',
  'Olopatadine eye drops', 'Ketotifen eye drops', 'Carboxymethylcellulose eye drops', 'Artificial tears',

  'Tadalafil', 'Sildenafil', 'Finasteride', 'Dutasteride', 'Tadalafil', 'Tamsulosin',
  'Oxytocin', 'Tranexamic acid', 'Folic acid', 'Cyanocobalamin', 'Thiamine', 'Pyridoxine',
  'Cholecalciferol', 'Ergocalciferol', 'Potassium chloride', 'Sodium bicarbonate',
];

const seenMedicineNames = new Set<string>();

export const medicineOptions = medicineCatalog.filter((medicine) => {
  const normalizedName = medicine.toLowerCase();
  if (seenMedicineNames.has(normalizedName)) return false;
  seenMedicineNames.add(normalizedName);
  return true;
});
