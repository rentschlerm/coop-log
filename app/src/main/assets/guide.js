/* Care advice. Sources: Virginia Tech, University of Florida IFAS, Mississippi State, Ontario (OMAFRA), extension.org, UC, FAO, and the Hy-Line Brown guide. */
'use strict';
const GUIDE = [
  ['Is 90% possible for your hens?', [
    'Age decides the limit. Modern brown layers can pass 90% from about week 22 to week 45. They fall to about 85% by week 60 and 80% by week 72.',
    'Under 22 weeks: the rate is still climbing. Be patient and keep everything steady.',
    'Local, mixed or free-range breeds may peak lower, often nearer 80%. Ask your supplier for the breed and its peak rate.',
    'Work on the list below in order. Change one thing at a time and give it one to two weeks, so you know what helped.'
  ]],
  ['1. Light: 14 to 16 hours a day', [
    'Hens lay less when the day is under 12 hours, and may stop. Places near the equator get only about 11.5 to 12.5 hours of daylight.',
    'Change: use a warm white LED bulb on a timer. One 4 to 5 watt bulb covers about 9 square metres.',
    'Add 30 minutes a week until the hens have 15 hours, for example 5 AM to 8 PM. Go up to 16 hours only if they still lay under target.',
    'Never shorten the light while they are laying. Keep the same hours every day, and leave at least 8 hours dark for sleep.',
    'Do not add light to young pullets under about 1.35 kg. Laying too early can injure them.'
  ]],
  ['2. Water: never empty', [
    'A few hours without water can already lower egg numbers.',
    'Check the drinkers just before each refill. If any are dry, the hens needed more. Add a container or refill sooner.',
    'Change: give cool water, keep containers in the shade, and refill once more in the early evening on hot days.',
    'Check every cage. One blocked or tilted drinker affects all the hens in that cage.',
    'Drinking less than usual is often the first sign of sickness.'
  ]],
  ['3. Heat: the main stress in warm places', [
    'Hens are comfortable at about 21 to 25 °C. Above 27 °C they eat less. At a constant 35 °C, hens in one trial fell from 87% to 56% laying.',
    'Watch for open beaks, panting, wings held away from the body, and thin shells.',
    'Change: shade the roof and the sunny side, open the walls for wind, and use a fan at hen height.',
    'Feed in the cool hours, early morning and late afternoon. Do not handle, move or vaccinate hens at midday.'
  ]],
  ['4. Feed and nutrients', [
    'Use complete layer feed, not grower feed. On the label, look for about 16 to 18% protein and 3.5 to 4% calcium.',
    '110 g a day is normal, but only for good layer feed. If the feeders are licked clean hours before the next meal, try 115 to 120 g for two weeks and compare the eggs.',
    'Thin, soft or broken shells: offer a little coarse oyster shell or limestone grit in the afternoon. Shells are made at night. Never use dolomite lime.',
    'Reduce: rice bran, corn, kitchen scraps and other extras. They fill the hen without the protein and calcium she needs.',
    'Change brands slowly, over 7 days. Keep sacks dry and off the floor, use them within two weeks of opening, and throw away wet or mouldy feed.'
  ]],
  ['5. Vitamins: when they help', [
    'Good layer feed already contains vitamins. Extra vitamins do not replace light, water or enough feed.',
    'Use vitamins with electrolytes around very hot days (over 30 °C), and after transport, vaccination or sickness. Start up to two days before a hot spell and stop when it cools.',
    'Follow the dose on the packet. Mix a fresh batch each day, and throw away what is left. Never add extra salt, because too much is poisonous.',
    'If it is hot all year, ask a vet how many days on and off to use for your product.'
  ]],
  ['6. Waste and smell', [
    'Clear droppings twice a week, and never leave them longer than 7 days. Flies can grow from egg to adult in about 10 days.',
    'After clearing, spread 3 to 5 cm of dry rice hull, dry sawdust or wood shavings under the cages. Add more on wet spots.',
    'Do not put lime on droppings under live hens. It releases more ammonia, and the dust burns eyes and lungs.',
    'If your eyes or nose sting at cage height, the hens are suffering. Clear the waste the same day and open the sides.',
    'Fix dripping drinkers first. Wet waste brings most of the smell and flies.',
    'Keep the waste covered, far from the coop, water and kitchen. Compost it before using it on vegetables. Wear a mask and wash your hands.'
  ]],
  ['7. Mites, lice and worms', [
    'Look at the skin around the vent of five to ten hens each week. Check cage joints at night with a torch. Look for tiny moving dots, dark dirt on feathers, or clumps of eggs.',
    'Heavy lice can cut laying by up to 20%. Mites also make hens anaemic.',
    'Treat all hens and the cages on the same day, with a product approved for laying hens. Repeat as the label says.',
    'Caged hens get fewer worms. Ask for a droppings test before deworming, and ask how many days the eggs must be thrown away.'
  ]],
  ['8. Hens that do not lay', [
    'A laying hen has a large red comb, a wide moist vent, and a soft belly. The two bones beside the vent are wide apart.',
    'A hen that is not laying has a small dull comb, a small dry vent, and bones close together.',
    'Mark the cages that give few eggs for a week, then check only those hens, at night when they are calm.',
    'Do not remove hens that are too young, moulting, or recovering from sickness. They can start again.'
  ]],
  ['What stresses hens', [
    'Heat, thirst, and hunger or late meals.',
    'Changes in light, feed, people or cage mates. Avoid moving hens between cages.',
    'Dogs, cats, rats, snakes and loud noise near the cages.',
    'Crowding. Each hen needs room to stand, turn, and reach feed and water. About 500 square centimetres is a minimum, and more is better.',
    'Ammonia smell, wet floors, mites, sharp wires and rough handling.',
    'Remedy: same person, same times, same order, slow movements, every day.'
  ]],
  ['Get help the same day', [
    'Several hens dying within a few days, or a sudden fall in eggs.',
    'Twisted neck, paralysis, gasping, swollen face, purple comb, or green or bloody droppings.',
    'Separate sick hens and stop visitors. Do not sell or eat sick hens or their eggs. Call a vet or your local agriculture office. It may be Newcastle disease or bird flu.',
    'Do not give antibiotics by guessing. They leave residues in eggs, and the wrong one wastes time. Ask the vet for a Newcastle booster plan too.'
  ]]
];
