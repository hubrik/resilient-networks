# First aid and danger steps, for review

Made from `src/content/aid.ts` by `npm run first-aid-review`. Do not edit it by hand.

**Not yet reviewed by a first aid professional.** These steps were written from the
sources listed under each one, on 2026-12-22, by an AI assistant that read them
through a tool that summarizes pages. Check the wording against the originals. A qualified first aid professional
must review them before anyone relies on them.

## Where sources differ, and what we chose

- **Tourniquets.** HealthLink BC's page on skin wounds says not to use one. The Canadian Red Cross (2025) and the American Heart Association (2024) say to use one on an arm or leg when pressing hard does not stop the bleeding. We follow them.
- **Raising a bleeding limb.** HealthLink BC says to. The Red Cross guide does not mention it. We leave it out.
- **Cooling a burn.** The Red Cross says at least 10 minutes, HealthLink BC 10 to 20 on its general page and 1 minute on its page for young children. We say at least 10, up to 20.
- **Covering a burn.** We follow the Red Cross and HealthLink BC: a clean, dry cloth. The app used to say plastic wrap.
- **Aspirin for chest pain.** The Red Cross says to have the person chew it. HealthLink BC says to take it when the 911 operator says so. We put calling 911 first.
- **Choking.** The Red Cross alternates any two of three methods. The 2025 heart guidelines name 5 back blows, then 5 abdominal thrusts, which fits both.
- **Pushing on a baby's chest.** The Red Cross allows two fingers or two thumbs, the 2025 heart guidelines two thumbs or the heel of one hand. For CPR we use two thumbs, which both accept. For choking we do not name fingers or hand.

## What we could not confirm, and left out or kept general

- When a bystander should lift a heavy object off someone who has been crushed for a while. We say to ask 911, and have no answer for when no call gets through.
- How to pack a deep wound by hand. The Red Cross learner guide does not teach it.
- Canadian guidance for a birth before help arrives. Ours comes from an Australian and a US university.
- Falling through ice comes from a Canadian rescue instructor quoted by CBC, not an official guide.
- Satellite texting. Which phones and plans can text 911 changes often. Rogers and Apple were read on 2026-12-23. The 604 callback note is only shown in BC, and lives in `src/content/callback.ts`.
- Improvising a tourniquet is only mentioned in the Red Cross guide. The twisting method needs a trained eye.

## Screens

### Call 911 now

`danger`, with a large Call 911 button

1. Make sure it is safe for you too.
2. Say where you are first: an address, a crossroad or a landmark.
3. Say what happened and who is hurt. Stay on the line.
4. If it is safe, stay with them until help comes.

Then: First aid steps → What is the problem?; In danger, but not hurt → What is the danger?; Someone is missing → Report it now; The call will not go through → Keep trying for help

Sources: [RCMP, Tips for calling emergency services](https://rcmp.ca/en/bc/safety-tips/emergency-services/tips-calling-emergency-services); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Keep trying for help

`nocall`

1. Wait 10 seconds, then try again. Try even with no bars: another network may carry it. **[Call 911]**
2. Shout for help. Try another phone or a landline, or send someone to find one.
3. iPhone 14 or newer: go outside, call 911, then tap Emergency Text via Satellite.
4. Have Rogers Satellite? Go outside and text 911: there is a message to copy below. An ordinary text to 911 does not arrive.
5. Start first aid while you wait. **[First aid steps]**
6. No ambulance can come? If it is safe to move them, have someone drive them to hospital.

Sources: [Rogers, 9-1-1 on your phone](https://www.rogers.com/911); [Text with 9-1-1, Questions and answers](https://www.textwith911.ca/en/faqs/); [Apple, Emergency SOS via satellite](https://support.apple.com/en-euro/101573); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, Heart attack and unstable angina](https://www.healthlinkbc.ca/healthwise/heart-attack-and-unstable-angina)

### What is the problem?

`aid`

- Not awake, or not breathing → Are they breathing normally?
- Heavy bleeding → Stop the bleeding
- Choking, or trouble breathing → Which is closest?
- Something else → What kind of problem is it?

### Are they breathing normally?

`wake`

> Tap them and shout. Tilt the head back, lift the chin, and watch the chest for up to 10 seconds. Gasping now and then is not breathing.

- No, or I'm not sure → Start CPR
- Yes → Keep them breathing

### Start CPR

`cpr`, with a large Call 911 button

> For adults, and children over 1.

1. Call 911 on speaker. Send someone for a defibrillator (AED).
2. Put two hands in the centre of the chest. For a small child, use one.
3. Push hard and fast: 5 cm deep, about 2 pushes a second. Let the chest rise each time.
4. After 30 pushes, tilt the head back, pinch the nose and give 2 breaths. If you cannot, just keep pushing.
5. Keep going until help takes over or they start to move.

Then: It is a baby → CPR for a baby; We have a defibrillator → Use the defibrillator; It may be a drug overdose → Give naloxone

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Heart and Stroke, 2025 CPR guidelines at a glance](https://cpr.heartandstroke.ca/resource/GuidelinesHighlightsGlance2025EN); [HealthLink BC, CPR basics](https://www.healthlinkbc.ca/healthwise/cpr-basics)

### CPR for a baby

`cprBaby`, with a large Call 911 button

> For a baby under 1 year.

1. Call 911 on speaker. No phone and alone? Do CPR for 2 minutes, then go for help.
2. Wrap your hands around the chest, with both thumbs in the centre.
3. Push down a third of the depth of the chest, 30 times, about 2 pushes a second.
4. Tip the head back gently. Cover the mouth and nose with your mouth and give 2 small breaths, just enough to lift the chest.
5. Repeat 30 pushes and 2 breaths until help takes over or the baby moves.

Then: We have a defibrillator → Use the defibrillator

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Heart and Stroke, 2025 CPR guidelines at a glance](https://cpr.heartandstroke.ca/resource/GuidelinesHighlightsGlance2025EN)

### Use the defibrillator

`aed`, with a large Call 911 button

> Move them out of water first. Snow and ice are fine.

1. Keep CPR going while someone sets it up. Anyone can use it.
2. Turn it on and do what it says.
3. Bare the chest and dry it. Stick on the pads so they do not touch each other.
4. If it says to shock, make sure nobody is touching them, then press the button.
5. Go straight back to pushing on the chest. **[Start CPR]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Canadian Red Cross, First aid facts over myths](https://www.redcross.ca/training-and-certification/first-aid-tips-and-resources/first-aid-tips/first-aid-safety/facts-over-myths)

### Keep them breathing

`recovery`, with a large Call 911 button

1. Check from head to toe for heavy bleeding. **[Stop bleeding]**
2. Roll them onto their side, moving head, back and legs together. Hold the head as you roll.
3. Make sure they will stay on their side.
4. Keep watching their breathing. If it stops, start CPR. **[Start CPR]**
5. Keep them warm.

Then: It may be a drug overdose → Give naloxone; They may be very cold → Handle them very gently

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, Shock in adults and older children](https://www.healthlinkbc.ca/healthwise/shock-adults-and-older-children)

### Stop the bleeding

`bleed`, with a large Call 911 button

1. Press hard, right on the wound, with the cleanest cloth you have.
2. Keep pressing. Do not lift it to check.
3. If blood soaks through, add more cloth on top.
4. When it slows, bandage the cloth firmly in place.
5. Arm or leg, and pressing is not enough? Use a tourniquet. **[Use a tourniquet]**
6. Lay them down and keep them warm. **[Treat for shock]**

Then: Something is stuck in it → Leave it in; A finger or limb is cut off → Stop the bleeding first

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, How to stop bleeding from a skin wound](https://www.healthlinkbc.ca/healthwise/how-stop-bleeding-skin-wound); [HealthLink BC, Shock in adults and older children](https://www.healthlinkbc.ca/healthwise/shock-adults-and-older-children)

### Use a tourniquet

`tourniquet`, with a large Call 911 button

> Only for an arm or leg, when pressing hard does not stop the bleeding.

1. Wrap it 5 to 10 cm above the wound, towards the body. Never on a joint.
2. No tourniquet? Tie on a folded scarf or bandage, and twist it with a strong stick or pen.
3. Tighten it until the bleeding stops, even if it hurts.
4. Fasten it so it cannot come loose.
5. Write down the time and show the responders.
6. Do not loosen it or take it off. Only medical staff should.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [American Red Cross, How to apply a tourniquet](https://www.redcross.org/take-a-class/resources/articles/how-to-apply-a-tourniquet)

### Leave it in

`object`, with a large Call 911 button

1. Do not pull it out.
2. Press around it, not on it, to slow the bleeding.
3. Pack cloth around it so it cannot move.
4. Bandage the cloth in place without pushing on the object.
5. If it is in or near the eye, do not touch or press on the eye.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, How to stop bleeding from a skin wound](https://www.healthlinkbc.ca/healthwise/how-stop-bleeding-skin-wound)

### Stop the bleeding first

`part`, with a large Call 911 button

1. Press hard on the wound with a clean cloth. **[Stop bleeding]**
2. Lay them down and keep them warm. **[Treat for shock]**
3. Find the part. Rinse off dirt gently, without scrubbing.
4. Wrap it in clean, dry cloth and put it in a plastic bag.
5. Set the bag on ice. Never put the part right on ice or in water.
6. Send it to hospital with them. If it is still partly attached, leave it and keep it still.

Sources: [HealthLink BC, Emergency care for an accidental amputation](https://www.healthlinkbc.ca/healthwise/emergency-care-accidental-amputation); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Which is closest?

`breathe`

- Choking on something → Who is choking?
- Allergy: swelling or a rash → Use an EpiPen now
- Asthma, wheezing or out of breath → Help them breathe
- Breathed in smoke, gas or fumes → Get to fresh air

### Who is choking?

`choke`

> If they can cough or speak, let them cough and stay close. If they cannot, act now.

- An adult or child → Get it out
- A baby under 1 → Help a choking baby
- Me, and I am alone → Help yourself

### Get it out

`chokeAdult`, with a large Call 911 button

1. Put one arm across their chest and bend them forward.
2. Give 5 firm blows between the shoulder blades.
3. Then 5 thrusts: put a fist just above the belly button and pull in and up, fast.
4. Late in pregnancy, or too big to reach around? Pull straight back on the middle of the chest instead.
5. Repeat 5 and 5 until it comes out.
6. If they pass out, start CPR. Before each breath, take out anything you can see. **[Start CPR]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Heart and Stroke, 2025 CPR guidelines at a glance](https://cpr.heartandstroke.ca/resource/GuidelinesHighlightsGlance2025EN); [American Heart Association, Adult choking algorithm, 2025](https://cpr.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Accessible/Algorithm-BLS-Adult-FBAO-LngDscrp-250618-Ed.pdf?sc_lang=en)

### Help a choking baby

`chokeBaby`, with a large Call 911 button

1. Lay the baby face down along your forearm. Hold the jaw and keep the mouth clear.
2. Give 5 firm blows between the shoulder blades.
3. Turn the baby face up, holding the head.
4. Give 5 firm pushes in the middle of the chest. Do not push on the belly.
5. Repeat 5 and 5 until it comes out or the baby cries.
6. If the baby passes out, start CPR. **[CPR for a baby]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Heart and Stroke, 2025 CPR guidelines at a glance](https://cpr.heartandstroke.ca/resource/GuidelinesHighlightsGlance2025EN)

### Help yourself

`chokeSelf`, with a large Call 911 button

1. Call 911, even if you cannot speak. Leave the line open.
2. Go where someone will see you.
3. Put a fist just above your belly button and thrust in and up.
4. Or lean over the back of a chair and push down hard.
5. Keep going until it comes out.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, Choking rescue procedure](https://www.healthlinkbc.ca/healthwise/choking-rescue-procedure-heimlich-manoeuvre); [RCMP, Police emergency alerts: what to do](https://rcmp.ca/en/bc/police-services/police-emergency-alert)

### Use an EpiPen now

`allergy`, with a large Call 911 button

> For trouble breathing, swelling, a rash, dizziness or vomiting after a sting, food or medicine.

1. Look for their epinephrine injector, such as an EpiPen. Help them use it.
2. Take off the safety cap. Press the tip firmly into the outer thigh until it clicks.
3. Hold it there for 10 seconds, then take it out.
4. Have them rest and stay still.
5. No better after 5 minutes? Use a second one if you have it.
6. If they stop breathing, start CPR. **[Start CPR]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines)

### Help them breathe

`asthma`, with a large Call 911 button

1. Help them sit in the position that feels easiest.
2. Move them away from smoke, dust or whatever set it off.
3. Help them use their own quick-relief inhaler. Shake it first.
4. Breathe out, press once while breathing in slowly, then hold it.
5. Struggling to talk, or no better after the inhaler? Call 911 if you have not yet.
6. If they stop breathing, start CPR. **[Start CPR]**

Then: They have chest pain too → It may be a heart attack

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Canadian Red Cross, First aid facts over myths](https://www.redcross.ca/training-and-certification/first-aid-tips-and-resources/first-aid-tips/first-aid-safety/facts-over-myths)

### Get to fresh air

`fumes`, with a large Call 911 button

1. Move them outside, but do not go into smoke or gas yourself.
2. Get everyone else out too, and stay out.
3. If they are not awake, check their breathing. **[Check breathing]**
4. Headache, dizziness, confusion or feeling sick can be carbon monoxide. Tell 911.
5. Ask the poison centre what to do next. **[Call poison centre]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Government of BC, Carbon monoxide safety](https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/public-safety/fire-safety/fire-prevention-and-education/carbon_monoxide_safety-brochure.pdf)

### What kind of problem is it?

`hurt`

- An injury → What is hurt?
- Suddenly ill → What do you see?
- Too hot, or too cold → Which is it?
- Something else → Which is closest?

### Which is closest?

`hurt2`

- Poison, drugs, a bite or a sting → Which is closest?
- A baby is coming → Help the baby arrive
- Very upset, or thinking of suicide → Stay and listen
- Something else → Keep them safe

### Keep them safe

`unsure`

1. If you are worried, call 911. You do not have to be certain. **[Call 911]**
2. For health advice that can wait a little, call 8-1-1. **[Call 8-1-1]**
3. Help them rest in the position that feels easiest.
4. Keep them warm, or cool if it is hot.
5. Check on them often. If they will not wake, check their breathing. **[Check breathing]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, Shock in adults and older children](https://www.healthlinkbc.ca/healthwise/shock-adults-and-older-children)

### What is hurt?

`injury`

- Arm, leg or joint → Keep it still
- Head, neck or back → Keep them still
- A burn → What caused the burn?
- Something else → What is hurt?

### What is hurt?

`injury2`

- Chest → Keep them still and calm
- Belly → Keep them still and warm
- Eye → Protect the eye
- Something else → Which is closest?

### Which is closest?

`injury3`

- A small cut or scrape → Clean and cover it
- A nosebleed → Lean forward and pinch
- Crushed by something heavy → Help someone crushed
- Something else → Keep them safe

### Keep it still

`limb`

> You do not need to know if it is a break or a sprain. The care is the same.

1. Leave it in the position you found it.
2. Hold it still with something firm, such as rolled newspaper or a pillow, tied above and below.
3. Take off rings and anything tight below the injury.
4. Cool it for 20 minutes each hour, with cloth between ice and skin.
5. Raise it if that does not hurt more.
6. Call 911 if bone shows, it is the thigh or hip, or the hand or foot is cold, pale or numb. **[Call 911]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Canadian Red Cross, First aid facts over myths](https://www.redcross.ca/training-and-certification/first-aid-tips-and-resources/first-aid-tips/first-aid-safety/facts-over-myths)

### Keep them still

`spine`, with a large Call 911 button

1. Tell them not to move. Leave them as you found them.
2. Hold their head still with your hands, in the position you found it.
3. Move them only if they are in danger where they are.
4. Bleeding from the head? Press around any dip or soft spot, not on it.
5. If they will not wake, check their breathing. **[Check breathing]**

Then: A bump on the head, but awake → Rest, and watch closely

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Manitoba Public Insurance, Driver's handbook: at the scene](https://apps.mpi.mb.ca/comms/drivershandbook/scene-collision.html)

### Rest, and watch closely

`concussion`

1. Stop all activity now.
2. Call 911 if they pass out, keep vomiting, have a seizure or a worsening headache. **[Call 911]**
3. Call 911 if they are confused, weak or numb, or their speech or sight changes. **[Call 911]**
4. Have someone stay and watch for changes.
5. See a doctor or nurse as soon as you can.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### What caused the burn?

`burn`

- Heat, fire or hot liquid → Cool the burn
- A chemical → Rinse it off
- Electricity → Turn off the power first

### Cool the burn

`burnHeat`

1. Clothes on fire? Stop, drop and roll.
2. Run cool water over it for at least 10 minutes, or up to 20 if it still hurts. No ice, butter or oil.
3. Take off rings and clothing near it. Leave anything stuck to the skin.
4. Cover it loosely with a clean, dry cloth. Do not break blisters.
5. If the burn is large, keep the rest of the body warm.
6. Call 911 for a large or deep burn, one on the face, neck, hands or genitals, or trouble breathing. **[Call 911]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, Burns and electric shock](https://www.healthlinkbc.ca/healthwise/burns-and-electric-shock); [HealthLink BC, Home treatment for second-degree burns](https://www.healthlinkbc.ca/healthwise/home-treatment-second-degree-burns); [Canadian Red Cross, First aid facts over myths](https://www.redcross.ca/training-and-certification/first-aid-tips-and-resources/first-aid-tips/first-aid-safety/facts-over-myths)

### Rinse it off

`burnChem`, with a large Call 911 button

1. Protect your own hands and eyes.
2. Brush off any dry powder before using water.
3. Take off clothing and jewellery with the chemical on it.
4. Rinse with lots of gently running water for at least 20 minutes.
5. Ask the poison centre what else to do. Have the container with you. **[Call poison centre]**

Then: It is in the eye → Protect the eye

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, First aid for chemical burns](https://www.healthlinkbc.ca/healthwise/first-aid-chemical-burns)

### Turn off the power first

`burnShock`, with a large Call 911 button

1. Do not touch them while they may still be touching the power.
2. Turn off the main switch or unplug it.
3. If it is a power line, stay 10 metres back. **[Power line down]**
4. Then check their breathing. **[Check breathing]**
5. Keep them still. Look for two burns: where it went in and where it came out.

Sources: [HealthLink BC, First aid for electrical burns](https://www.healthlinkbc.ca/healthwise/first-aid-electrical-burns); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [BC Hydro, Drive safe around downed lines](https://www.bchydro.com/news/press_centre/news_releases/2017/drive-safe-around-downed-lines.html)

### Keep them still and calm

`chest`, with a large Call 911 button

1. Help them rest in the position that feels easiest.
2. An open wound that bubbles or sucks air? Leave it uncovered.
3. Only if it is bleeding heavily, press on it with a clean cloth. Change the cloth if it soaks through.
4. No open wound? Let them hug a pillow or towel to the chest.
5. If they stop breathing, start CPR. **[Start CPR]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines)

### Keep them still and warm

`belly`, with a large Call 911 button

> After a hard hit, pain or a hard, swollen belly can mean bleeding inside.

1. Help them lie still. Nothing to eat or drink, even if they are thirsty.
2. If anything is showing from inside, do not press on it or push it back.
3. Cover it with clean, damp cloth, then loosely with plastic.
4. Keep them warm with a blanket.
5. Pale, cold, weak or confused? Treat for shock. **[Treat for shock]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Protect the eye

`eye`

1. Do not rub or press on it.
2. Chemical in it? Rinse with gently running water for at least 15 minutes, away from the other eye.
3. Call 911 for a chemical, something stuck in it, or a badly hurt eye. **[Call 911]**
4. Just dust or grit? Blink several times, then rinse gently.
5. If it is still there, get medical help.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Clean and cover it

`cut`

1. Press on it with a clean cloth until the bleeding stops.
2. Rinse it under clean running water for 5 minutes.
3. Cover it with a clean bandage.
4. Watch it over the next days. If it gets red, swollen or oozes, see a doctor or nurse.

Then: The bleeding will not stop → Stop the bleeding

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Lean forward and pinch

`nose`

1. Sit up and lean the head slightly forward, not back.
2. Pinch the soft part of the nose shut. Breathe through the mouth.
3. Hold for 10 to 15 minutes without checking.
4. Still bleeding after 15 minutes? Call 911. **[Call 911]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, How to stop a nosebleed](https://www.healthlinkbc.ca/healthwise/how-stop-nosebleed); [Canadian Red Cross, First aid facts over myths](https://www.redcross.ca/training-and-certification/first-aid-tips-and-resources/first-aid-tips/first-aid-safety/facts-over-myths)

### Help someone crushed

`crush`, with a large Call 911 button

1. Make sure nothing else can fall on you or them.
2. Tell 911 what is on them and for how long. Ask if you should move it.
3. Press on any heavy bleeding you can reach. **[Stop bleeding]**
4. Keep their head, neck and back still.
5. Keep them warm and talk to them. **[Treat for shock]**

Sources: [MedlinePlus, Crush injury](https://medlineplus.gov/ency/article/000024.htm); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, Shock in adults and older children](https://www.healthlinkbc.ca/healthwise/shock-adults-and-older-children)

### What do you see?

`ill`

- Chest pain or pressure → It may be a heart attack
- Face drooping, weak arm, odd speech → It may be a stroke
- Shaking or a seizure → Keep them from getting hurt
- Something else → Which is closest?

### Which is closest?

`ill2`

- They have diabetes → Give them sugar
- Pale, faint or very weak → Lay them down
- Vomiting, diarrhea or no water → Replace the water
- Something else → Keep them safe

### It may be a heart attack

`heart`, with a large Call 911 button

> Pain can also be in the arm, back, neck, jaw or belly. They may sweat, feel sick or be short of breath.

1. Have them stop and rest. Sitting up is often easiest.
2. Not allergic to aspirin, and never told to avoid it? Have them chew 1 regular or 2 low-dose tablets.
3. Do not use Tylenol or Advil instead.
4. Send someone for a defibrillator (AED).
5. No ambulance? Have someone else drive them to hospital right away.
6. If they pass out and stop breathing, start CPR. **[Start CPR]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [HealthLink BC, Heart attack and unstable angina](https://www.healthlinkbc.ca/healthwise/heart-attack-and-unstable-angina); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines); [Canadian Red Cross, First aid facts over myths](https://www.redcross.ca/training-and-certification/first-aid-tips-and-resources/first-aid-tips/first-aid-safety/facts-over-myths)

### It may be a stroke

`stroke`, with a large Call 911 button

1. Face: ask them to smile. Does one side droop?
2. Arms: ask them to hold both arms out. Does one drift down?
3. Speech: is it slurred or strange?
4. Any one of these? Call 911 right away.
5. Write down when it started, or when they were last well.
6. Help them rest in a comfortable position.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines)

### Keep them from getting hurt

`seizure`

1. Move hard things away and put something soft under the head.
2. Do not hold them down. Put nothing in the mouth.
3. Time it.
4. When it stops, roll them onto their side. **[Roll them over]**
5. Call 911 if it lasts 5 minutes, comes back, or is their first. Always call for a baby or young child. **[Call 911]**
6. Stay with them. They may be sleepy and confused for 20 minutes.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Canadian Red Cross, First aid facts over myths](https://www.redcross.ca/training-and-certification/first-aid-tips-and-resources/first-aid-tips/first-aid-safety/facts-over-myths); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines)

### Give them sugar

`sugar`

> Someone with diabetes who is shaky, confused, angry or seems drunk may have low blood sugar.

1. Only if they are awake and can swallow, give sugar: glucose tablets, candy or juice.
2. Do not give insulin.
3. Wait 10 minutes. No better? Call 911 and give more.
4. Not fully awake, or having a seizure? Give nothing by mouth. Call 911. **[Call 911]**
5. If they pass out but are breathing, roll them onto their side. **[Roll them over]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines)

### Lay them down

`shock`, with a large Call 911 button

> Pale, cold, sweaty, weak or confused after an injury or illness can be shock. If they only fainted and feel fine soon after, let them rest and see a doctor.

1. Lay them flat.
2. Raise the legs about 30 cm, unless they are injured.
3. Stop any bleeding. **[Stop bleeding]**
4. Put a blanket under and over them. Keep them warm, not hot.
5. If they vomit, roll them onto their side. **[Roll them over]**

Sources: [HealthLink BC, Shock in adults and older children](https://www.healthlinkbc.ca/healthwise/shock-adults-and-older-children); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines); [HealthLink BC, Fainting](https://www.healthlinkbc.ca/healthwise/fainting)

### Replace the water

`dry`

1. Give them more to drink.
2. Watch babies, small children and older people closely. They get worse faster.
3. Call 911 if they are confused, too weak to stand or pass out. **[Call 911]**
4. Call 911 if they have passed almost no urine for 12 hours. **[Call 911]**
5. For advice, call 8-1-1. **[Call 8-1-1]**

Sources: [HealthLink BC, Dehydration](https://www.healthlinkbc.ca/healthwise/dehydration-0)

### Which is it?

`temp`

- Too hot → Are they confused, acting oddly or passing out?
- Too cold → Are they awake and moving well enough to talk and drink?
- Frozen skin → Protect frozen skin

### Are they confused, acting oddly or passing out?

`hot`

- Yes → Cool them down fast
- No → Cool them down

### Cool them down fast

`heatstroke`, with a large Call 911 button

> This is heat stroke. It can kill quickly.

1. Move them out of the heat and loosen their clothing.
2. Use every way you have to cool them. Do not wait for help.
3. Put their forearms in cool water. Pour water over their clothes and fan hard.
4. Put ice or cold packs in the armpits and on the chest.
5. Give a cool drink only if they are fully awake.
6. If they will not wake, check their breathing. **[Check breathing]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Cool them down

`heat`

1. Move them somewhere cool and loosen their clothing.
2. Wet their clothes or put wet cloths on the chest, and fan them.
3. Give them a cool drink.
4. Call 911 if they vomit, or feel sick, dizzy or anxious. **[Call 911]**
5. Stay with them until they feel well.

Then: They are getting confused → Cool them down fast

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Are they awake and moving well enough to talk and drink?

`cold`

- Yes, but cold or shivering → Warm them gently
- No, or they stopped shivering → Handle them very gently

### Warm them gently

`coldMild`

1. Get them out of the wind and wet. Change wet clothes for dry ones.
2. Lay them down. No standing or walking for 30 minutes.
3. Wrap them up well, with something under them and over the head.
4. Put something warm on the chest, with cloth between it and the skin.
5. Give a sweet drink and high-energy food.
6. No better after 30 minutes? Call 911. **[Call 911]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines)

### Handle them very gently

`coldBad`, with a large Call 911 button

1. Keep them lying flat. Do not let them stand or walk.
2. Not awake? Watch for breathing for a full 60 seconds. If there is none, start CPR. **[Start CPR]**
3. Wrap them up, with something under them and over the head.
4. Put something warm on the chest, with cloth between it and the skin.
5. Do not rub arms or legs. Nothing to eat or drink.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines)

### Protect frozen skin

`frostbite`

1. Take off rings and anything tight.
2. If it could freeze again, do not thaw it yet.
3. Warm it in warm water, not hot (37 to 40 °C), or against warm skin. Do not rub it.
4. Cover it loosely with dry cloth, with gauze between fingers or toes. Leave blisters alone.
5. Do not walk on frozen feet if you can avoid it.
6. Get medical help as soon as you can.

Then: They are very cold all over → Are they awake and moving well enough to talk and drink?

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines)

### Which is closest?

`toxin`

- Swallowed or touched a poison → Call the poison centre
- A drug overdose → Give naloxone
- A sting → Treat a sting
- A bite → What bit them?

### Call the poison centre

`poison`

1. Call 1-844-764-7669, any time, from anywhere in Canada. **[Call poison centre]**
2. Hard to wake, or trouble breathing? Call 911. **[Call 911]**
3. Find the container. Read it to them, and take it with you to hospital.
4. Do not make them vomit unless you are told to.
5. On the skin? Take off the clothing and rinse for at least 15 minutes.

Then: It burned the skin or eyes → Rinse it off

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Health Canada, 1-844-POISON-X](https://www.canada.ca/en/health-canada/news/2023/03/canada-launches-new-toll-free-1-844-poison-x-number-for-poison-centres.html)

### Give naloxone

`opioid`, with a large Call 911 button

> Slow or no breathing, will not wake, very small pupils. No naloxone? Do the other steps.

1. Not breathing normally? Start CPR. Give naloxone as soon as you have it. **[Start CPR]**
2. Nasal spray: tilt the head back, put the tip fully into one nostril and press hard. Do not test it first.
3. No better after 2 to 5 minutes? Give a second dose.
4. Breathing normally? Roll them onto their side. **[Roll them over]**
5. Stay with them. They may wake up upset or confused, or stop breathing again.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [Heart and Stroke, 2025 CPR guidelines at a glance](https://cpr.heartandstroke.ca/resource/GuidelinesHighlightsGlance2025EN)

### Treat a sting

`sting`

1. If the stinger is in the skin, scrape it off sideways.
2. Put a cold pack on it, wrapped in cloth.
3. Watch for swelling, a rash or trouble breathing. **[Severe allergy]**
4. In the sea? Rinse a jellyfish sting with vinegar, others with sea water. Then soak in hot water for 20 minutes.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### What bit them?

`bite`

- A snake → Keep them still
- A dog, bat or other animal → Wash it well
- A tick → Pull it straight out

### Keep them still

`snake`, with a large Call 911 button

1. Move away from the snake. Remember what it looked like.
2. Keep them still, with the bite level with the heart.
3. Take off rings and tight clothing near the bite.
4. Rinse it with water and cover it with a clean, dry cloth.
5. Do not use ice, suck it or tie the limb.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [American Heart Association, First aid guidelines with the American Red Cross, 2024](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines)

### Wash it well

`animalBite`

1. Bleeding heavily? Stop that first. **[Stop bleeding]**
2. Wash it with soap and warm water for at least 15 minutes.
3. Cover it with a clean cloth.
4. A bat, or an animal that is sick or unknown? Get medical care right away, before any signs of rabies.
5. Not sure? Call 8-1-1. **[Call 8-1-1]**

Sources: [HealthLink BC, Rabies](https://www.healthlinkbc.ca/healthlinkbc-files/rabies); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Pull it straight out

`tick`

1. Grip its head with tweezers, as close to the skin as you can.
2. Pull straight up without twisting until it lets go.
3. Wash the skin with clean water.
4. Keep the tick in a sealed bag, so it can be tested.
5. See a doctor if part of it stays in, or you get a fever or a rash.

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Help the baby arrive

`birth`, with a large Call 911 button

1. Help them kneel or lie down, with towels underneath. Not on the toilet.
2. Warm the room and get dry towels. Only push when you cannot hold back.
3. Put the baby on their bare chest. Dry the baby and cover both, with the head covered.
4. Not crying? Rub the back firmly with a towel and wipe the nose and mouth.
5. Still not breathing? Start CPR for a baby. **[CPR for a baby]**
6. Do not cut or pull the cord. Let the afterbirth come by itself.

Then: The parent is dizzy or bleeding a lot → Lay them down

Sources: [Western Sydney University, When the baby is born before you get to hospital](https://theconversation.com/what-to-do-when-the-baby-is-born-before-you-get-to-hospital-84281); [Ohio State University, When baby comes before you can reach the hospital](https://health.osu.edu/health/womens-health/when-baby-is-coming-before-you-reach-the-hospital)

### Stay and listen

`crisis`

1. In danger now, or a danger to others? Call 911. **[Call 911]**
2. Stay with them somewhere calm and quiet.
3. Listen without judging. Tell them you care and they are not alone.
4. Ask plainly: "Are you thinking about suicide?" Asking does not make it more likely.
5. Call or text 9-8-8 together, day or night. You can also call for yourself. **[Call 9-8-8]**
6. Bring in someone they trust.

Sources: [Government of Canada, Preventing suicide: when and how to help](https://www.canada.ca/en/public-health/services/suicide-prevention/warning-signs.html); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### What is the danger?

`peril`

- Fire, gas or fumes → Which is it?
- Water or ice → Which is it?
- A crash, or someone trapped → Which is it?
- Something else → What is the danger?

### What is the danger?

`peril2`

- Someone violent or threatening → Where is the danger?
- Someone lost or missing → Who is lost?
- A power line is down → Stay 10 metres back
- Something else → What is the danger?

### What is the danger?

`peril3`

- A landslide or avalanche → Which is it?
- A bear, cougar or wolf → Which animal?
- Wildfire, flood or earthquake → What is happening?
- Something else → Get away from the danger

### Get away from the danger

`away`

1. Move away, and bring others with you if you can.
2. Call 911 as soon as you are safe. Say where you are first. **[Call 911]**
3. Warn people nearby. Keep them back.
4. Do not go back in for things.
5. Check if anyone is hurt. **[First aid steps]**

Sources: [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf); [RCMP, Tips for calling emergency services](https://rcmp.ca/en/bc/safety-tips/emergency-services/tips-calling-emergency-services)

### Which is it?

`burning`

- A building is on fire → Get out and stay out
- I smell gas → Go outside now
- Carbon monoxide alarm → Get to fresh air
- A wildfire → Which is true right now?

### Get out and stay out

`house`

1. Leave now. Take nothing with you.
2. Stay low, under the smoke.
3. If a door or handle is warm, use another way out. Close doors behind you.
4. Meet outside, then call 911. Count everyone. Never go back in. **[Call 911]**
5. Cannot get out? Close the door and put a wet towel under it. Call 911.
6. Then open a window, and wave a bright cloth or a flashlight.

Then: It is not my building → A home nearby is on fire

Sources: [Canadian Red Cross, Home fires](https://redcross.ca/how-we-help/emergencies-and-disasters-in-canada/types-of-emergencies/home-fires); [Government of BC, Home fire escape planning](https://www2.gov.bc.ca/gov/content/safety/public-safety/fire-safety/fire-safety-education/fire-safety-toolkits/home-fire-escape-planning-toolkit)

### Go outside now

`gas`

> Gas smells like rotten eggs. You may also hear hissing.

1. Stop. No flames, no light switches, and no phone inside.
2. Get everyone out. Leave the doors open behind you.
3. From outside, call 911 and your gas company. **[Call 911]**
4. Stay out until an official says it is safe.

Sources: [Government of BC, Natural gas safety](https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/public-safety/fire-safety/fire-prevention-and-education/natural_gas_safety-brochure.pdf)

### Get to fresh air

`co`

> You cannot see or smell carbon monoxide.

1. Get everyone outside now.
2. Call 911 from outside. **[Call 911]**
3. Headache, dizzy, sick or confused? Tell 911. **[Breathed in fumes]**
4. Stay out until responders say it is safe.

Sources: [Government of BC, Carbon monoxide safety](https://www2.gov.bc.ca/assets/gov/public-safety-and-emergency-services/public-safety/fire-safety/fire-prevention-and-education/carbon_monoxide_safety-brochure.pdf); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Which is it?

`wet`

- Someone is in the water → Help from the shore
- Someone fell through ice → Get off the ice
- A vehicle is sinking → Get out in the first minute
- Water is rising → Get to higher ground

### Help from the shore

`drown`, with a large Call 911 button

1. Stay out of the water. Keep your eyes on them.
2. Throw anything that floats, or a rope.
3. Reach with a branch, pole or paddle.
4. Tell them the closest way out.
5. Out, but not breathing? Give 2 breaths first, then start CPR. **[Start CPR]**
6. Get them dry and warm. **[Too cold]**

Sources: [Lifesaving Society, Drowning chain of survival](https://lifesaving.bc.ca/wp-content/uploads/2024/09/Drowning-Chain-of-Survival-Position-Statement.pdf); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Get off the ice

`ice`, with a large Call 911 button

1. In the water? Slow your breathing first. You have about 10 minutes of strength.
2. Turn back to where you fell in. Put your arms on the ice.
3. Kick until you are flat, then pull and kick yourself out.
4. Do not stand. Roll away from the hole.
5. Helping someone? Stay on shore or solid ice. Throw a rope or long branch and tell them to kick.
6. Get dry and warm. **[Too cold]**

Sources: [Boreal River Rescue, If you fall through ice (CBC)](https://amp.cbc.ca/lite/story/1.7074714); [Canadian Red Cross, First Aid & CPR learner guide, 2025](https://cdn.redcross.ca/prodmedia/crc/azure/documents/first-aid-program-2025/fa_cpr_learner_guide_en.pdf)

### Get out in the first minute

`sinking`

1. Do not call first. Get out first.
2. Seatbelts off.
3. Open a side window now. If it will not open, break it at a corner.
4. Push children out first, then follow through the window.
5. Once you are out, call 911.

Sources: [Injury Epidemiology, Escape from a sinking vehicle, 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6545703)

### Which is it?

`stuck`

- A vehicle crash → Make the crash safe
- I am trapped → Help them find you
- Someone else is trapped → Help someone crushed

### Make the crash safe

`crash`, with a large Call 911 button

1. Park well off the road with your flashers on.
2. Look for power lines. If one is touching a vehicle, stay 10 metres back. **[Power line down]**
3. Turn off the engines. Warn other traffic from off the road.
4. Do not move anyone who is hurt, unless there is fire. If you must, hold the head and back steady.
5. Check who is hurt, and start with the worst. **[First aid steps]**

Sources: [Manitoba Public Insurance, Driver's handbook: at the scene](https://apps.mpi.mb.ca/comms/drivershandbook/scene-collision.html); [BC Hydro, Drive safe around downed lines](https://www.bchydro.com/news/press_centre/news_releases/2017/drive-safe-around-downed-lines.html)

### Help them find you

`trapped`

1. Call 911, or text someone where you are. **[Call 911]**
2. Cover your mouth, nose and eyes from dust.
3. Bang on a pipe or wall, or use a whistle.
4. Press on any wound that is bleeding. **[Stop bleeding]**

Sources: [US CDC, Stay safe after an earthquake](https://www.cdc.gov/earthquakes/safety/stay-safe-after-an-earthquake.html)

### Where is the danger?

`threat`

- An attack is happening here → Run, hide, or fight
- Someone I know is hurting me → Get to safety

### Run, hide, or fight

`attack`, with a large Call 911 button

1. Run if there is a safe way out. Leave your things behind.
2. Cannot run? Hide. Lock and block the door, silence your phone and stay quiet.
3. Call 911 when it is safe. If you cannot talk, leave the line open.
4. Only if you have no other choice, fight with everything you have.
5. When police come, keep your hands where they can see them.

Sources: [RCMP, Police emergency alerts: what to do](https://rcmp.ca/en/bc/police-services/police-emergency-alert)

### Get to safety

`home`, with a large Call 911 button

1. Call 911 if you or your children are in danger now.
2. If you cannot talk, leave the line open.
3. If you can leave safely, go to a relative or friend.
4. Ask police about a safe house and victim services. They can take you there.

Sources: [Government of BC, If you're in immediate danger](https://www2.gov.bc.ca/gov/content/life-events/keeping-your-family-safe/immediate-danger); [RCMP, Police emergency alerts: what to do](https://rcmp.ca/en/bc/police-services/police-emergency-alert)

### Who is lost?

`lost`

- I am lost → Stay where you are
- Someone is missing → Report it now

### Stay where you are

`lostMe`

1. Call 911. Say what you can see around you. **[Call 911]**
2. No signal? On an iPhone 14 or newer, go into the open and use satellite text.
3. Stay in one place, so searchers can find you.
4. Keep dry and warm. Before dark, build a small shelter from branches.
5. Answer when searchers call. If you can make a safe fire, it helps them see you.

Sources: [RCMP, Hiking safety](https://rcmp.ca/en/bc/safety-tips/seasonal-tips/hiking-safety); [Apple, Emergency SOS via satellite](https://support.apple.com/en-euro/101573)

### Report it now

`missing`

1. Call 911 for a child, an older or vulnerable person, or anyone in danger. You do not have to wait. **[Call 911]**
2. Say where and when they were last seen, and what they were wearing.
3. Tell police about health needs, medicine and anything worrying.
4. Find a clear, recent photo.
5. Ask your people if they have seen them. **[See my people]**

Then: It is someone else’s child → You hear about it

Sources: [RCMP, Report missing persons](https://rcmp.ca/en/bc/contact/report-missing-persons)

### Stay 10 metres back

`lines`, with a large Call 911 button

1. Stay at least a bus length away, and keep others back. Treat every line as live.
2. Do not touch anything the line is touching, such as a fence, tree or puddle.
3. In a vehicle touching a line? Stay inside and wait for the power crew.
4. Only if it catches fire: jump clear with feet together. Never touch the vehicle and the ground at once.
5. Then shuffle 10 metres away, keeping your feet together and on the ground.

Sources: [BC Hydro, Drive safe around downed lines](https://www.bchydro.com/news/press_centre/news_releases/2017/drive-safe-around-downed-lines.html); [Manitoba Hydro, Downed power lines](https://www.hydro.mb.ca/safety/downed_power_lines)

### Which is it?

`slide`

- Mud, rock or a landslide → Move out of its path
- I am caught in an avalanche → Fight to stay on top
- Someone is buried in snow → Search now

### Move out of its path

`landslide`

1. Outside: move quickly out of its path, away from trees, poles and banks.
2. Inside: leave if you can do it safely.
3. Cannot leave? Go to the side farthest from the slide. Get under a strong table and hold on.
4. No way out? Curl up tight and protect your head and neck.
5. Once you are safe, call 911. **[Call 911]**
6. Stay away afterwards. More slides or flooding may follow.

Sources: [PreparedBC, Get prepared for a landslide](https://www2.gov.bc.ca/gov/content/safety/emergency-management/preparedbc/know-your-hazards/landslides)

### Fight to stay on top

`avalancheMe`

1. Let go of skis, board and poles. Push a snowmobile away from you.
2. Swim hard to stay near the surface.
3. As it slows, push one hand up and keep the other by your face to make space for air.
4. If you can, dig yourself out.
5. If you cannot move, breathe slowly and wait for your group.

Sources: [Government of Canada, Avalanches](https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/avalanches/how-prepare.html)

### Search now

`buried`, with a large Call 911 button

1. Pick one leader. Check that no more snow can come down on you.
2. Count who is missing. Look below where they were last seen.
3. Use transceivers and probes. Look for gear or a hand on the surface.
4. Dig fast. The first 10 minutes matter most.
5. Not breathing? Start CPR. **[Start CPR]**
6. Get them warm. **[Too cold]**

Sources: [Government of Canada, Avalanches](https://www.canada.ca/en/services/policing/emergencies/preparedness/get-prepared/hazards-emergencies/avalanches/how-prepare.html); [Avalanche Canada, Companion rescue](https://avysavvy.avalanche.ca/en-ca/companion-rescue)

### Which animal?

`animal`

- A bear → Do not run
- A cougar → Face it and look big
- A wolf → Scare it off

### Do not run

`bear`

1. Stay calm. Talk softly and back away slowly. Get your bear spray ready.
2. Keep children close. Leave the bear a way out.
3. If it charges, stand your ground and spray when it is in range.
4. If it knocks you down, lie on your stomach, protect the back of your head and spread your feet.
5. If it keeps attacking, or was hunting you, fight back. Aim for the eyes and nose.
6. Call 911 if anyone is hurt or in danger. **[Call 911]**

Sources: [BC Parks, Wildlife safety](https://bcparks.ca/plan-your-trip/visit-responsibly/wildlife-safety/)

### Face it and look big

`cougar`

1. Pick up children right away.
2. Do not run or turn your back.
3. Look as big as you can and back away slowly. Leave it a way out.
4. If it follows, stare, show your teeth, shout and pick up rocks or sticks.
5. If it attacks, fight back. Aim for the face and eyes.
6. Call 911 if anyone is hurt or in danger. **[Call 911]**

Sources: [BC Parks, Wildlife safety](https://bcparks.ca/plan-your-trip/visit-responsibly/wildlife-safety/)

### Scare it off

`wolf`

1. Pick up children and pets.
2. Do not run or turn your back.
3. Wave your arms, shout, and throw sticks and rocks.
4. If it keeps coming, back away slowly and keep making noise.
5. Use bear spray if it is in range.
6. Call 911 if anyone is hurt or in danger. **[Call 911]**

Sources: [BC Parks, Wildlife safety](https://bcparks.ca/plan-your-trip/visit-responsibly/wildlife-safety/)
