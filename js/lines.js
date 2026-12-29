// Spoken lines for the island. Each entry has a voice:
//   n = narrator (adult male), j = James (adult male), m = Michael (adult male),
//   t = Nathan (adult male), p = Pip (adult male), c = Charlie (boy voice — player).
// tools/tts.py turns every line into audio/<id>.mp3 via ElevenLabs.
export const LINES = {
  // ---- intro & suits ----
  welcome:    { v: 'n', t: "Welcome to Anthrax Island, Charlie! Tap a sealed explorer suit to try it on, then tap play!" },
  pick_suit:  { v: 'n', t: "Pick any suit you want to wear, Charlie!" },
  suit_yellow:{ v: 'n', t: "Yellow sealed suit! Bright and bold, ready for adventure!" },
  suit_blue:  { v: 'n', t: "Blue explorer suit! Super cool and sealed tight!" },
  suit_white: { v: 'n', t: "White scientist suit! Ready to check out the island lab!" },
  suit_red:   { v: 'n', t: "Red puffy suit! Bright and bold, ready for adventure!" },
  suit_green: { v: 'n', t: "Dark green puffy suit! Super cool and sealed tight!" },
  suit_gp5:   { v: 'n', t: "White suit with a gas mask! Ready to explore!" },
  suit_plain: { v: 'n', t: "Plain white suit! Nice and comfy!" },
  dock_intro: { v: 'n', t: "Here we are on the dock, Charlie! Your crew James, Michael, Nathan, and Pip are waiting. Tap anyone to talk!" },
  map_open:   { v: 'n', t: "Here's your island map, Charlie! Tap any picture to zip right there with the crew." },
  sea_edge:   { v: 'n', t: "Whoa, deep water! Hop in the raft at the dock if you want to sail around the island." },

  // ---- sites ----
  at_dock:    { v: 'n', t: "The wooden dock! Your raft is moored right beside the planks, and the ATV is parked on shore." },
  at_camp:    { v: 'n', t: "Welcome to tent camp! Warm campfire, cozy tent, and s'mores ready to roast." },
  at_ruins:   { v: 'n', t: "The old stone ruins! Spooky sheep skulls and ancient walls from long ago." },
  at_charlie: { v: 'n', t: "Charlie pad! An old hillside test marker with a huge view of the sea." },
  at_bunker:  { v: 'n', t: "The hillside bunker! Walk right through the glowing doorway to visit the underground science lab." },
  at_facility:{ v: 'n', t: "The old research station! Concrete blocks and weathered crates from island history." },

  // ---- vehicles ----
  atv_near:      { v: 'n', t: "There's the five-seat ATV! Tap the big button to climb in with James, Michael, Nathan, and Pip." },
  atv_in:        { v: 'n', t: "Everyone's buckled in! Drive anywhere across the island, Charlie!" },
  atv_out:       { v: 'n', t: "Parking the ATV. Everybody out to explore on foot!" },
  boat_near:     { v: 'n', t: "There's your expedition raft! Tap the big button to climb aboard with the whole crew." },
  boat_in:       { v: 'n', t: "All aboard! Steer around the island coast, Charlie, and head back to the dock whenever you want." },
  boat_out:      { v: 'n', t: "Back at the dock! Everybody step onto the planks." },
  boat_dock_hint:{ v: 'n', t: "Steer back toward the wooden dock, or tap the blue home button to zip right back." },
  team_go:       { v: 'n', t: "Alright team, let's roll!" },

  // ---- James (j — olive suit, adult male) ----
  james_g1:      { v: 'j', t: "Hey Charlie! Great to be out here with you today. Where should we head next?" },
  james_g2:      { v: 'j', t: "Good eye, Charlie! This whole island is packed with cool stuff to discover." },
  james_g3:      { v: 'j', t: "Stick with the crew, Charlie. We've got your back on every trail!" },
  james_dock1:   { v: 'j', t: "Hey Charlie! The raft and the ATV are both fueled up and ready whenever you are." },
  james_dock2:   { v: 'j', t: "Smell that sea breeze, Charlie! Perfect day to explore Anthrax Island." },
  james_camp1:   { v: 'j', t: "Campfire's nice and warm, Charlie. Nothing beats roasting s'mores out here!" },
  james_camp2:   { v: 'j', t: "Whenever you get sleepy, Charlie, that big yellow tent is ready for us." },
  james_ruins1:  { v: 'j', t: "Check out those old stone walls, Charlie. They've been standing here for ages!" },
  james_ruins2:  { v: 'j', t: "Spooky sheep skulls over there, Charlie, but nothing we can't handle." },
  james_charlie1:{ v: 'j', t: "Whoa, Charlie pad! Hey, it even shares your name, Charlie!" },
  james_charlie2:{ v: 'j', t: "Look at that ocean view from up here, Charlie. You can see for miles!" },
  james_bunker1: { v: 'j', t: "There's the bunker entrance, Charlie! Want to head down into the lab?" },
  james_bunker2: { v: 'j', t: "I heard the underground lab has glowing beakers and a giant microscope!" },
  james_fac1:    { v: 'j', t: "Look at these old concrete blocks, Charlie. Real island history right here." },
  james_fac2:    { v: 'j', t: "Wonder what the old scientists kept inside those wooden crates?" },
  james_atv1:    { v: 'j', t: "Nice driving, Charlie! This ATV handles these hills like a champ!" },
  james_atv2:    { v: 'j', t: "Hold on tight, crew! Charlie's taking us off-road!" },
  james_boat1:   { v: 'j', t: "Smooth sailing, Captain Charlie! Watch the waves splash!" },
  james_boat2:   { v: 'j', t: "The whole island looks awesome from out here on the water!" },

  // ---- Michael (m — white suit, adult male) ----
  michael_g1:      { v: 'm', t: "Hey Charlie! Everything's looking clear on the meters. Ready for an adventure?" },
  michael_g2:      { v: 'm', t: "You're doing awesome, Charlie! Let me know what you want to check out." },
  michael_g3:      { v: 'm', t: "Best crew on the island, right Charlie? Let's see what else we can find." },
  michael_dock1:   { v: 'm', t: "Welcome to the dock, Charlie! Should we take the ATV inland or sail the raft?" },
  michael_dock2:   { v: 'm', t: "All suits are sealed tight and ready to roll, Charlie!" },
  michael_camp1:   { v: 'm', t: "Camp looks super cozy, Charlie. I'll help keep the campfire crackling!" },
  michael_camp2:   { v: 'm', t: "Hey Charlie, grab a marshmallow stick whenever you're ready for s'mores!" },
  michael_ruins1:  { v: 'm', t: "These stone ruins are wild, Charlie. Watch your step around the old rocks." },
  michael_ruins2:  { v: 'm', t: "I bet there are hidden relics buried near these ruins, Charlie!" },
  michael_charlie1:{ v: 'm', t: "Made it all the way up to Charlie pad! Great hike, Charlie!" },
  michael_charlie2:{ v: 'm', t: "The wind really blows up here on the ridge. Hold onto your helmet!" },
  michael_bunker1: { v: 'm', t: "The bunker doors are wide open, Charlie! Let's go run some science tests!" },
  michael_bunker2: { v: 'm', t: "Wait till you see the color mixer down in the lab, Charlie!" },
  michael_fac1:    { v: 'm', t: "This old research site is fascinating, Charlie. Lots of stories in these walls." },
  michael_fac2:    { v: 'm', t: "Keep an eye out for glowing dig spots around the crates, Charlie!" },
  michael_atv1:    { v: 'm', t: "Woohoo! Great steering, Charlie! Take us up the big hill!" },
  michael_atv2:    { v: 'm', t: "Room for all five of us in this ATV! Keep it rolling, Charlie!" },
  michael_boat1:   { v: 'm', t: "Look at the wake behind our raft, Charlie! You're a natural captain!" },
  michael_boat2:   { v: 'm', t: "Keep an eye out for seals or dolphins out on the waves, Charlie!" },

  // ---- Nathan (t — orange suit, adult male) ----
  nathan_g1:      { v: 't', t: "Hey there, Charlie! Good to be exploring with you. What's the plan?" },
  nathan_g2:      { v: 't', t: "You lead the way, Charlie. James, Michael, Pip, and I are right behind you!" },
  nathan_g3:      { v: 't', t: "Nothing beats exploring a mystery island with the whole team, Charlie!" },
  nathan_dock1:   { v: 't', t: "Dock's all clear, Charlie! Ready to hop in the ATV or head out on the water?" },
  nathan_dock2:   { v: 't', t: "Love this orange suit, Charlie! You can spot me from across the whole island." },
  nathan_camp1:   { v: 't', t: "That campfire smells amazing, Charlie. Best hangout spot on the island!" },
  nathan_camp2:   { v: 't', t: "Good spot to catch our breath, Charlie, and plan our next expedition." },
  nathan_ruins1:  { v: 't', t: "Whoa, look at those weathered stones, Charlie. Real mystery vibes here!" },
  nathan_ruins2:  { v: 't', t: "Keep your eyes peeled for treasure around the ruins, Charlie!" },
  nathan_charlie1:{ v: 't', t: "Top of the hill, Charlie! Best view of the entire coast from right here." },
  nathan_charlie2:{ v: 't', t: "You can even see the dock way down by the water from Charlie pad!" },
  nathan_bunker1: { v: 't', t: "Look at that glowing bunker doorway, Charlie. Let's walk right in!" },
  nathan_bunker2: { v: 't', t: "The underground lab is stocked with awesome gear. Let's check it out!" },
  nathan_fac1:    { v: 't', t: "Check out the heavy concrete out here, Charlie. Built tough to last!" },
  nathan_fac2:    { v: 't', t: "Let's scan around these old barrels and see if anything's hidden nearby." },
  nathan_atv1:    { v: 't', t: "Best seat in the house back here, Charlie! Hit the gas!" },
  nathan_atv2:    { v: 't', t: "Awesome ride, Charlie! Let's cruise over to the bunker or camp!" },
  nathan_boat1:   { v: 't', t: "Front lookout reporting in, Captain Charlie! Clear water ahead!" },
  nathan_boat2:   { v: 't', t: "What a breeze out here on the bow! Steer us around the cliffs, Charlie!" },

  // ---- Pip (p — blue suit, adult male) ----
  pip_g1:      { v: 'p', t: "Hey Charlie! Ready for some fun? Tell me what you want to do next!" },
  pip_g2:      { v: 'p', t: "Haha, this island is awesome, Charlie! I'm glad you brought the whole crew!" },
  pip_g3:      { v: 'p', t: "Whenever you want to chat or pick an adventure, Charlie, just tap me!" },
  pip_dock1:   { v: 'p', t: "Hey Charlie! The raft is bobbing right by the dock. Want to go for a spin?" },
  pip_dock2:   { v: 'p', t: "Let's pack our gear and explore every corner of the island, Charlie!" },
  pip_camp1:   { v: 'p', t: "Camp time! Who's ready for giant gooey s'mores, Charlie?" },
  pip_camp2:   { v: 'p', t: "This tent is super cozy when the stars come out at night, Charlie." },
  pip_ruins1:  { v: 'p', t: "Whoa, check out the sheep skulls in the ruins, Charlie! Spooky and cool!" },
  pip_ruins2:  { v: 'p', t: "I wonder who built these stone walls so long ago, Charlie?" },
  pip_charlie1:{ v: 'p', t: "We made it to Charlie pad! High five for making it up the hill, Charlie!" },
  pip_charlie2:{ v: 'p', t: "Look how tiny the dock looks from up here! Awesome view!" },
  pip_bunker1: { v: 'p', t: "The bunker lab is open, Charlie! Let's head down the stairs and play with the microscope!" },
  pip_bunker2: { v: 'p', t: "I love the glowing flasks down in the lab. Come on, Charlie!" },
  pip_fac1:    { v: 'p', t: "Look at all these old crates at the research station, Charlie!" },
  pip_fac2:    { v: 'p', t: "Let's check around the corners for any shiny collectibles!" },
  pip_atv1:    { v: 'p', t: "Woo-hoo! Shotgun seat! Drive us all over the island, Charlie!" },
  pip_atv2:    { v: 'p', t: "Bumpy trail! Awesome driving, Charlie!" },
  pip_boat1:   { v: 'p', t: "Splash! Man, this raft is fast! Take us around the cove, Charlie!" },
  pip_boat2:   { v: 'p', t: "Look at those waves sparkling in the sun, Charlie!" },

  // ---- ambient crew banter (all 4 adult male friends) ----
  ban_1a: { v: 'p', t: "James, do you think we'll see lots of stars tonight?" },
  ban_1b: { v: 'j', t: "You bet, Pip! Clear sky out here on the island." },
  ban_2a: { v: 'm', t: "Nathan, how's the trail looking up ahead?" },
  ban_2b: { v: 't', t: "Wide open, Michael! Charlie's leading a great expedition." },
  ban_3a: { v: 'j', t: "Pip, are you having fun out here?" },
  ban_3b: { v: 'p', t: "The best time ever, James!" },
  ban_4a: { v: 't', t: "This island breeze feels great today!" },
  ban_4b: { v: 'm', t: "Sure does, Nathan! Good thing our suits are sealed tight." },
  ban_5a: { v: 'm', t: "I wonder what experiments Charlie will try in the bunker lab." },
  ban_5b: { v: 'j', t: "Probably the bubbling color mixer first, Michael!" },
  ban_6a: { v: 'p', t: "Did you see those sheep skulls at the ruins, Nathan?" },
  ban_6b: { v: 't', t: "Sure did, Pip! Spooky and super cool." },

  // ---- v0.3 day/night & sleep ----
  night_falls: { v: 'n', t: "The sun is setting over the sea, Charlie, and the stars are coming out!" },
  tired_1:     { v: 'p', t: "Yawn! I'm getting sleepy, Charlie. Let's head back to camp and sleep in the tent." },
  tired_2:     { v: 'm', t: "Getting late, Charlie. Tap camp on the map, or follow the glowing tent!" },
  sleep_go:    { v: 'n', t: "Goodnight, Charlie. Sleep tight in the cozy tent with your crew." },
  morning_1:   { v: 'j', t: "Good morning, Charlie! The sun is coming up, and I feel great!" },
  morning_2:   { v: 't', t: "Rise and shine, Charlie! Look at that sunrise. Let's go explore!" },

  // ---- v0.4 finds, points and gifts ----
  dig_found_spore: { v: 'n', t: "Whoa, Charlie! You dug up a sealed spore sample! Twenty-five points!" },
  dig_found_mask:  { v: 'p', t: "Awesome, Charlie! You found a vintage gas mask!" },
  dig_found_item:  { v: 'm', t: "Cool find, Charlie! I'll put that right in your backpack!" },
  gift_thanks_1:   { v: 'p', t: "Whoa, for me, Charlie? Thank you so much!" },
  gift_thanks_2:   { v: 'j', t: "Best gift ever, Charlie! Let's keep exploring!" },
  gift_thanks_3:   { v: 'm', t: "Thank you, Charlie! You're an awesome friend." },
  gift_thanks_4:   { v: 't', t: "Hey, thanks a ton, Charlie! I'll treasure this!" },

  // ---- v0.5 multiplayer ----
  mp_code:     { v: 'n', t: "Punch in your four-digit secret code to play together!" },
  mp_joined:   { v: 'p', t: "Awesome! Your friend just joined the island!" },
  mp_gift_got: { v: 'm', t: "Whoa, your friend sent you a gift! Check your backpack!" },
  mp_ride:     { v: 'n', t: "Hop in! Let's ride together!" },

  // ---- underground bunker lab ----
  lab_enter:  { v: 'n', t: "Whoa! Welcome to the underground lab, Charlie! Look at all those glowing flasks, microscopes, and test stations!" },
  lab_soil:   { v: 't', t: "Soil scan complete, Charlie! Sparkling island spores detected. Twenty-five points!" },
  lab_scope:  { v: 'p', t: "Whoa, look through the microscope, Charlie! The tiny soil spores look like glowing stars!" },
  lab_mix:    { v: 'm', t: "Awesome color mix, Charlie! That beaker is bubbling like magic! Thirty points!" },
  lab_exit:   { v: 'j', t: "Back up to the sunshine, Charlie! We can come back to the lab anytime." },

  // =========================================================================
  // ---- Talk-Back System: Narrator reads options aloud, Charlie (c, boy) replies, crew responds ----
  // =========================================================================
  tb_prompt:  { v: 'n', t: "What do you want to say, Charlie?" },

  // Option read-outs (narrator, adult male)
  tb_o_atv:   { v: 'n', t: "One: Let's go drive the ATV!" },
  tb_o_dig:   { v: 'n', t: "Two: Let's dig for treasure!" },
  tb_o_hi5:   { v: 'n', t: "Three: High five, buddy!" },

  tb_o_lab:   { v: 'n', t: "One: Let's check out the underground lab!" },
  tb_o_sci:   { v: 'n', t: "Two: What experiments are we doing?" },
  tb_o_cool:  { v: 'n', t: "Three: That is so cool!" },

  tb_o_smore: { v: 'n', t: "One: Let's make s'mores at camp!" },
  tb_o_boat:  { v: 'n', t: "Two: Let's take the boat out!" },
  tb_o_team:  { v: 'n', t: "Three: We make the best team!" },

  tb_o_race:  { v: 'n', t: "One: Race you to the hill!" },
  tb_o_spook: { v: 'n', t: "Two: Is anything spooky here?" },
  tb_o_thx:   { v: 'n', t: "Three: Thanks for exploring with me!" },

  // Charlie's spoken replies (boy voice 'c')
  tb_c_atv:   { v: 'c', t: "Hey, let's go drive the ATV together!" },
  tb_c_dig:   { v: 'c', t: "Want to go dig for treasure?" },
  tb_c_hi5:   { v: 'c', t: "High five! You're the best!" },

  tb_c_lab:   { v: 'c', t: "Let's go check out the underground lab!" },
  tb_c_sci:   { v: 'c', t: "What cool experiments are we doing today?" },
  tb_c_cool:  { v: 'c', t: "Whoa, that is so cool!" },

  tb_c_smore: { v: 'c', t: "Let's go make s'mores by the campfire!" },
  tb_c_boat:  { v: 'c', t: "Can we take the boat out on the water?" },
  tb_c_team:  { v: 'c', t: "We make the best explorer team ever!" },

  tb_c_race:  { v: 'c', t: "Bet I can beat you in a race!" },
  tb_c_spook: { v: 'c', t: "Do you think there's anything spooky on this island?" },
  tb_c_thx:   { v: 'c', t: "Thanks for exploring the island with me!" },

  // Crew responses to Charlie (adult male voices j, m, t, p)
  tb_r_atv_j:   { v: 'j', t: "You got it, Charlie! Hop in the driver's seat and let's roll!" },
  tb_r_atv_m:   { v: 'm', t: "Awesome idea, Charlie! All five of us fit right in!" },
  tb_r_atv_t:   { v: 't', t: "Count me in, Charlie! I call the back safari seat!" },
  tb_r_atv_p:   { v: 'p', t: "Woo-hoo, Charlie! I'll ride shotgun!" },

  tb_r_dig_j:   { v: 'j', t: "Let's do it, Charlie! Keep an eye out for glowing dig spots!" },
  tb_r_dig_m:   { v: 'm', t: "Great call, Charlie! I bet we'll find a rare relic!" },
  tb_r_dig_t:   { v: 't', t: "Shovels ready, Charlie! Let's hunt for buried treasure!" },
  tb_r_dig_p:   { v: 'p', t: "Yes! Treasure hunting is my favorite, Charlie!" },

  tb_r_hi5_j:   { v: 'j', t: "Slap it here, Charlie! Awesome high five!" },
  tb_r_hi5_m:   { v: 'm', t: "Boom! Best high five on the whole island, Charlie!" },
  tb_r_hi5_t:   { v: 't', t: "Up high, Charlie! You rock!" },
  tb_r_hi5_p:   { v: 'p', t: "Yeah! Mega high five, Charlie!" },

  tb_r_lab_j:   { v: 'j', t: "Lead the way, Charlie! Those glowing flasks are waiting!" },
  tb_r_lab_m:   { v: 'm', t: "Love that idea, Charlie! Let's head straight for the bunker!" },
  tb_r_lab_t:   { v: 't', t: "Science time, Charlie! Let's scan some island soil!" },
  tb_r_lab_p:   { v: 'p', t: "Awesome, Charlie! I can't wait to look through the microscope!" },

  tb_r_sci_j:   { v: 'j', t: "We're scanning soil samples and mixing glowing potions, Charlie!" },
  tb_r_sci_m:   { v: 'm', t: "We've got the microscope, soil scanner, and color mixer ready for you, Charlie!" },
  tb_r_sci_t:   { v: 't', t: "Top-secret island science, Charlie! Tap any lab station to try it!" },
  tb_r_sci_p:   { v: 'p', t: "Bubbling beakers and glowing spores, Charlie! It's super fun!" },

  tb_r_cool_j:  { v: 'j', t: "Right? This island is full of surprises, Charlie!" },
  tb_r_cool_m:  { v: 'm', t: "I know, Charlie! Just wait till you see what we find next!" },
  tb_r_cool_t:  { v: 't', t: "Totally, Charlie! Best adventure ever!" },
  tb_r_cool_p:  { v: 'p', t: "Haha, I knew you'd love it, Charlie!" },

  tb_r_smore_j: { v: 'j', t: "Now you're talking, Charlie! Extra marshmallow on mine!" },
  tb_r_smore_m: { v: 'm', t: "Yum! Let's head over to tent camp and fire it up, Charlie!" },
  tb_r_smore_t: { v: 't', t: "Best snack on the island, Charlie! Let's go!" },
  tb_r_smore_p: { v: 'p', t: "Ooh, gooey chocolate s'mores! Lead the way, Charlie!" },

  tb_r_boat_j:  { v: 'j', t: "Aye aye, Captain Charlie! Down to the dock we go!" },
  tb_r_boat_m:  { v: 'm', t: "Sounds awesome, Charlie! Let's go cruise the waves!" },
  tb_r_boat_t:  { v: 't', t: "All hands on deck, Charlie! I'll keep lookout in the bow!" },
  tb_r_boat_p:  { v: 'p', t: "Woohoo, boat ride! Let's splash through the bay, Charlie!" },

  tb_r_team_j:  { v: 'j', t: "We sure do, Charlie! Nobody explores better than our crew!" },
  tb_r_team_m:  { v: 'm', t: "Hundred percent, Charlie! Five unstoppable explorers!" },
  tb_r_team_t:  { v: 't', t: "Best team on earth, Charlie! Always got your back!" },
  tb_r_team_p:  { v: 'p', t: "Go team Charlie! James, Michael, Nathan, Pip, and you!" },

  tb_r_race_j:  { v: 'j', t: "Oh, you're on, Charlie! Hold that run button and go!" },
  tb_r_race_m:  { v: 'm', t: "Haha, you're super fast, Charlie! Ready, set, go!" },
  tb_r_race_t:  { v: 't', t: "Challenge accepted, Charlie! See you at the top!" },
  tb_r_race_p:  { v: 'p', t: "No fair, Charlie, you're way faster than me! Let's race!" },

  tb_r_spook_j: { v: 'j', t: "Just those old sheep skulls at the ruins, Charlie, nothing to be scared of!" },
  tb_r_spook_m: { v: 'm', t: "Only friendly mysteries out here, Charlie. And you've got four big buddies with you!" },
  tb_r_spook_t: { v: 't', t: "A little spooky at the ruins, Charlie, but totally safe with our crew!" },
  tb_r_spook_p: { v: 'p', t: "Only the cool kind of spooky, Charlie! Like an adventure movie!" },

  tb_r_thx_j:   { v: 'j', t: "Anytime, Charlie! Exploring with you is the best part of my day." },
  tb_r_thx_m:   { v: 'm', t: "You're welcome, Charlie! Thanks for being such a great captain!" },
  tb_r_thx_t:   { v: 't', t: "Always happy to explore with you, Charlie!" },
  tb_r_thx_p:   { v: 'p', t: "Thanks for bringing us along, Charlie! Let's keep having fun!" },

  // ---- wet-metal bunker facility / secret sample vaults ----
  lab_facility:   { v: 'n', t: "Whoa, Charlie! This whole underground bunker is a wet metal science facility! Follow the glowing arrows to find secret sample vaults!" },
  lab_vault_find: { v: 'j', t: "Secret sample vault ahead, Charlie! Tap the big glowing button to open it!" },
  lab_vault_open: { v: 'n', t: "Vault open! Look at all those sealed glowing spore jars from the island. Top-secret sealed anthrax samples for the research lab!" },
  lab_vault_lock: { v: 't', t: "This vault is locked, Charlie! Tap the matching biohazard picture to unlock the top-secret sample archive!" },
  lab_vault_cold: { v: 'm', t: "Cold storage unlocked! These freezers hold sealed spore jars ready for science tests. Awesome find, Charlie!" },
  lab_jar_scan:   { v: 'p', t: "Scan the sealed jars, Charlie! Tap every glowing spore jar you see!" },
  lab_jar_done:   { v: 'n', t: "Jar scan complete! Those sealed anthrax samples are safe and glowing. Twenty-five points!" },
  lab_decon:      { v: 'j', t: "Wash station! Drippy pipes and wet floors — just like a real bunker lab." },
};
