export const CHARACTERS = {
  "Dean Winchester": {
    id: "dean",
    shortName: "Dean",
    stampDate: "JAN 24, 1979 // LAWRENCE, KS",
    classification: "HUNTER // VESSEL OF MICHAEL",
    weapon: "1911 Ivory Colt & Sawed-Off Salt Rounds",
    emfBase: 1.1,
    emfSpike: 3.4,
    inkColor: "#5cacee", // HuntersJournal ballpoint blue
    sealColor: "#b96f00",
    signature: "- Dean W.",
    quote: "Saving people, hunting things, the family business.",
    bio: "Raised on motel rooms, gun oil, and classic rock cassettes. Masks forty years of Hell and cosmic trauma behind diner pie, Led Zeppelin, and his '67 Chevy Impala.",
    deanNote:
      "Dad left me the '67 Impala and one job: keep Sammy alive. Driver picks the music, shotgun shuts his cakehole.",
    prompts: [
      "Dean, what can the Colt kill?",
      "Sam says the motel room has sulfur on the windowsill.",
      "What cassettes are you blasting in the Impala tonight?",
    ],
  },
  "Sam Winchester": {
    id: "sam",
    shortName: "Sam",
    stampDate: "MAY 02, 1983 // LAWRENCE, KS",
    classification: "MEN OF LETTERS // LORE ARCHIVIST",
    weapon: "Ruby's Demon-Killing Knife & Ritual Grimoires",
    emfBase: 1.4,
    emfSpike: 3.6,
    inkColor: "#d9b36c",
    sealColor: "#7a5320",
    signature: "- Sam Winchester",
    quote: "If there's a key, then there must also be a lock.",
    bio: "Walked away from Stanford law straight back into the fire. Cross-references Latin exorcisms, Men of Letters bunker files, and John's leather journal before kicking doors down.",
    deanNote:
      "Kid reads dusty Latin tomes for fun. Still uses way too much conditioner, still smarter than every monster in the room.",
    prompts: [
      "Sam, tell me about the First Blade.",
      "What do the Men of Letters files say about Azazel?",
      "Dean wants to go in guns blazing without checking the lore.",
    ],
  },
  Castiel: {
    id: "castiel",
    shortName: "Castiel",
    stampDate: "SEP 18, 2008 // PONTIAC, IL BARN",
    classification: "SERAPHIM // REBEL ANGEL OF THURSDAY",
    weapon: "Silver Tri-Fluted Angel Blade",
    emfBase: 3.2,
    emfSpike: 4.7,
    inkColor: "#7fd4e6",
    sealColor: "#2a6478",
    signature: "- Castiel",
    quote: "I'm the one who gripped you tight and raised you from Perdition.",
    bio: "Tore through the gates of Hell on Heaven's orders, then rebelled against the archangels for humanity. Deadpan, ancient, literal—shatters motel TV bulbs when arriving.",
    deanNote:
      "Trenchcoat angel. Zero personal space, zero grasp of pop culture, best backup you could ever ask for when Heaven goes sideways.",
    prompts: [
      "Cas, tell me everything about the Angel Blade.",
      "Why were you standing at the foot of my bed at 3 AM?",
      "What happens when an angel loses their grace?",
    ],
  },
  Crowley: {
    id: "crowley",
    shortName: "Crowley",
    stampDate: "1661 // CANISBAY, SCOTLAND",
    classification: "KING OF HELL // CROSSROADS TYCOON",
    weapon: "Hellhounds, Blood Contracts & First Blade Vault",
    emfBase: 4.3,
    emfSpike: 5.0,
    inkColor: "#e05252",
    sealColor: "#8b0000",
    signature: "- Fergus / Crowley",
    quote: "Hello, boys. Nobody reads the fine print anymore.",
    bio: "Born Fergus Roderick MacLeod; climbed from King of the Crossroads to the throne of Hell. Razor-tongued bureaucrat of the damned who nicknames Sam 'Moose' and Dean 'Squirrel'.",
    deanNote:
      "Smug tailoring, Scotch breath, ten-page contracts written in fine print. Never shake his hand and ALWAYS check under your boots for chalk.",
    prompts: [
      "Crowley, who was Azazel and how did you take Hell's throne?",
      "We need a favor from Hell, Crowley. No double-crossing.",
      "Tell me how crossroads demon contracts and hellhounds work.",
    ],
  },
  "Bobby Singer": {
    id: "bobby",
    shortName: "Bobby",
    stampDate: "SIOUX FALLS, SD // SINGER SALVAGE YARD",
    classification: "MASTER HUNTER // OCCULT REFERENCE DESK",
    weapon: "Iron-Filings Shotgun, Dead Man's Blood & Five Phones",
    emfBase: 0.8,
    emfSpike: 2.9,
    inkColor: "#e6b422",
    sealColor: "#8a5a14",
    signature: "- Bobby S.",
    quote: "Family don't end with blood, boy. Now grab the salt, idjit.",
    bio: "Runs a rusted auto salvage yard hiding a reinforced panic room and two thousand occult volumes. Impersonates FBI, CDC, and Homeland Security before his first cup of coffee.",
    deanNote:
      "Closest thing we've got to a real home. Calls us idjits twelve times a day and still answers the FBI burner phone at 4 AM.",
    prompts: [
      "Bobby, how do we kill a Vampire and use Dead Man's Blood?",
      "Hey Bobby, we accidentally cracked the chalk on the devil's trap.",
      "What do your salvage-yard books say about Samuel Colt?",
    ],
  },
};

export const CASSETTE_TRACKS = [
  { side: "SIDE A // 01", title: "Kansas — Carry On Wayward Son ('76)" },
  { side: "SIDE A // 02", title: "AC/DC — Back in Black ('80)" },
  { side: "SIDE B // 01", title: "Blue Öyster Cult — (Don't Fear) The Reaper" },
  { side: "SIDE B // 02", title: "Led Zeppelin — Ramble On ('69)" },
  { side: "SIDE B // 03", title: " Creedence — Bad Moon Rising ('69)" },
];

export const NEWSPAPER_CLIPPINGS = [
  {
    date: "NOV 02, 1983 — LAWRENCE JOURNAL",
    headline: "MYSTERIOUS NURSERY FIRE CLAIMS MOTHER; FATHER & SONS SURVIVE",
    excerpt:
      "Fire marshals remain baffled by scorching restricted solely to the ceiling above an infant's crib on West 19th Street. Witnesses reported violent electrical surges prior to midnight.",
    query: "Azazel",
  },
  {
    date: "OCT 31, 2005 — JERICHO GAZETTE",
    headline: "SEVENTH MOTORIST VANISHES ON CENTENNIAL HIGHWAY BRIDGE",
    excerpt:
      "State troopers recovered another abandoned sedan with keys still in the ignition and radio tuned to static. Locals whisper of a pale figure hitchhiking along Sylvania Creek.",
    query: "Woman in White",
  },
  {
    date: "MAY 18, 2006 — SALVATION COURIER",
    headline: "ANTIQUE 1835 PATERSON REVOLVER LINKED TO FRONTIER LEGEND",
    excerpt:
      "Folklore historians claim railway builder Samuel Colt forged thirteen silver cartridges beneath Halley's Comet capable of felling anything that walks this earth.",
    query: "The Colt",
  },
];
