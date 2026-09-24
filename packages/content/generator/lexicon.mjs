/**
 * The generator's lexicon: every word the templates are allowed to use.
 *
 * Verb forms are authored out in full (completed / progressive / contemplated
 * / infinitive, plus the object-focus set where the verb has a natural one)
 * rather than derived, because -um- infixing, CV reduplication and the -in/-an
 * object forms carry too many exceptions to generate safely.
 *
 * Nouns carry `cat` so verbs can pick sensible objects (you drink a drink and
 * cook food), `mass: true` where English takes no article ("I ate rice"), and
 * `pl` only for irregular English plurals.
 */

const n = (tl, en, theme, cat = "thing", opts = {}) => ({ tl, en, theme, cat, ...opts });

// --------------------------------------------------------------------- nouns

export const NOUNS = [
  // ---- food ----
  n("kanin", "rice", "food", "food", { mass: true }),
  n("tinapay", "bread", "food", "food", { mass: true }),
  n("isda", "fish", "food", "food", { pl: "fish" }),
  n("karne", "meat", "food", "food", { mass: true }),
  n("manok", "chicken", "food", "food", { mass: true }),
  n("baboy", "pork", "food", "food", { mass: true }),
  n("baka", "beef", "food", "food", { mass: true, homograph: true }),
  n("itlog", "egg", "food", "food"),
  n("adobo", "adobo", "food", "food", { mass: true }),
  n("sinigang", "sinigang", "food", "food", { mass: true }),
  n("pansit", "pancit", "food", "food", { mass: true }),
  n("lugaw", "rice porridge", "food", "food", { mass: true }),
  n("sopas", "soup", "food", "food", { mass: true }),
  n("sabaw", "broth", "food", "food", { mass: true }),
  n("gulay", "vegetable", "food", "food"),
  n("prutas", "fruit", "food", "food", { mass: true }),
  n("keso", "cheese", "food", "food", { mass: true }),
  n("asukal", "sugar", "food", "food", { mass: true, ingredient: true }),
  n("asin", "salt", "food", "food", { mass: true, ingredient: true }),
  n("mantika", "cooking oil", "food", "food", { mass: true, ingredient: true }),
  n("sorbetes", "ice cream", "food", "food", { mass: true }),
  n("meryenda", "snack", "food", "food"),

  // ---- breakfast / bakery ----
  n("pandesal", "bread roll", "breakfast", "food"),
  n("sinangag", "fried rice", "breakfast", "food", { mass: true }),
  n("tuyo", "dried fish", "breakfast", "food", { mass: true }),
  n("tapa", "cured beef", "breakfast", "food", { mass: true }),
  n("longganisa", "sausage", "breakfast", "food"),
  n("mantikilya", "butter", "breakfast", "food", { mass: true, ingredient: true }),
  n("palaman", "spread", "breakfast", "food", { mass: true, ingredient: true }),
  n("champorado", "chocolate rice porridge", "breakfast", "food", { mass: true }),
  n("almusal", "breakfast", "breakfast", "food", { mass: true }),
  n("hapunan", "dinner", "breakfast", "food", { mass: true }),
  n("tanghalian", "lunch", "breakfast", "food", { mass: true }),
  n("panaderya", "bakery", "breakfast", "place"),

  // ---- fruits ----
  n("mansanas", "apple", "fruits", "food"),
  n("saging", "banana", "fruits", "food"),
  n("mangga", "mango", "fruits", "food"),
  n("papaya", "papaya", "fruits", "food"),
  n("pinya", "pineapple", "fruits", "food"),
  n("ubas", "grape", "fruits", "food"),
  n("dalandan", "orange", "fruits", "food"),
  n("bayabas", "guava", "fruits", "food"),
  n("pakwan", "watermelon", "fruits", "food"),
  n("buko", "young coconut", "fruits", "food"),
  n("melon", "melon", "fruits", "food"),
  n("kalamansi", "calamansi", "fruits", "food"),
  n("santol", "santol", "fruits", "food"),
  n("lansones", "lanzones", "fruits", "food", { mass: true }),

  // ---- vegetables ----
  n("kamatis", "tomato", "vegetables", "food", { pl: "tomatoes" }),
  n("sibuyas", "onion", "vegetables", "food"),
  n("bawang", "garlic", "vegetables", "food", { mass: true, ingredient: true }),
  n("talong", "eggplant", "vegetables", "food"),
  n("kalabasa", "squash", "vegetables", "food", { pl: "squashes" }),
  n("repolyo", "cabbage", "vegetables", "food"),
  n("karot", "carrot", "vegetables", "food"),
  n("patatas", "potato", "vegetables", "food", { pl: "potatoes" }),
  n("ampalaya", "bitter gourd", "vegetables", "food"),
  n("sitaw", "string bean", "vegetables", "food"),
  n("malunggay", "moringa", "vegetables", "food", { mass: true }),
  n("luya", "ginger", "vegetables", "food", { mass: true, ingredient: true }),
  n("mais", "corn", "vegetables", "food", { mass: true }),
  n("kangkong", "water spinach", "vegetables", "food", { mass: true }),

  // ---- drinks ----
  n("tubig", "water", "drinks", "drink", { mass: true }),
  n("kape", "coffee", "drinks", "drink", { mass: true }),
  n("gatas", "milk", "drinks", "drink", { mass: true }),
  n("tsaa", "tea", "drinks", "drink", { mass: true }),
  n("juice", "juice", "drinks", "drink", { mass: true }),
  n("softdrink", "soda", "drinks", "drink", { mass: true }),
  n("serbesa", "beer", "drinks", "drink", { mass: true }),
  n("tsokolate", "hot chocolate", "drinks", "drink", { mass: true }),
  n("yelo", "ice", "drinks", "thing", { mass: true }),
  n("baso", "glass", "drinks", "thing", { pl: "glasses" }),
  n("tasa", "cup", "drinks", "thing"),
  n("bote", "bottle", "drinks", "thing"),

  // ---- market ----
  n("palengke", "market", "market", "place"),
  n("tindahan", "store", "market", "place"),
  n("tindera", "vendor", "market", "person"),
  n("presyo", "price", "market", "abstract"),
  n("timbangan", "scale", "market", "thing"),
  n("supot", "plastic bag", "market", "thing"),
  n("bayong", "woven basket", "market", "thing"),
  n("listahan", "list", "market", "thing"),
  n("kilo", "kilo", "market", "abstract"),
  n("sako", "sack", "market", "thing"),
  n("puwesto", "stall", "market", "place"),
  n("suki", "regular customer", "market", "person"),

  // ---- restaurant ----
  n("restawran", "restaurant", "restaurant", "place"),
  n("menu", "menu", "restaurant", "thing"),
  n("waiter", "waiter", "restaurant", "person"),
  n("mesa", "table", "restaurant", "thing"),
  n("upuan", "seat", "restaurant", "thing"),
  n("plato", "plate", "restaurant", "thing"),
  n("kutsara", "spoon", "restaurant", "thing"),
  n("tinidor", "fork", "restaurant", "thing"),
  n("kutsilyo", "knife", "restaurant", "thing", { pl: "knives" }),
  n("tisyu", "tissue", "restaurant", "thing"),
  n("resibo", "receipt", "restaurant", "thing"),
  n("order", "order", "restaurant", "thing"),

  // ---- kitchen ----
  n("kusina", "kitchen", "kitchen", "place"),
  n("kaldero", "pot", "kitchen", "thing"),
  n("kawali", "frying pan", "kitchen", "thing"),
  n("sandok", "ladle", "kitchen", "thing"),
  n("kalan", "stove", "kitchen", "thing"),
  n("repridyereytor", "refrigerator", "kitchen", "thing"),
  n("hurno", "oven", "kitchen", "thing"),
  n("lababo", "sink", "kitchen", "thing"),
  n("mangkok", "bowl", "kitchen", "thing"),
  n("takip", "lid", "kitchen", "thing"),
  n("kahoy", "firewood", "kitchen", "thing", { mass: true }),
  n("resipe", "recipe", "kitchen", "thing"),

  // ---- home ----
  n("bahay", "house", "home", "place", { pl: "houses" }),
  n("kuwarto", "room", "home", "place"),
  n("sala", "living room", "home", "place"),
  n("banyo", "bathroom", "home", "place"),
  n("hagdan", "staircase", "home", "thing", { noObj: true }),
  n("pinto", "door", "home", "thing"),
  n("bintana", "window", "home", "thing"),
  n("bubong", "roof", "home", "thing", { noObj: true }),
  n("dingding", "wall", "home", "thing", { noObj: true }),
  n("sahig", "floor", "home", "thing", { noObj: true }),
  n("hardin", "garden", "home", "place"),
  n("bakuran", "yard", "home", "place"),

  // ---- furniture ----
  n("silya", "chair", "furniture", "thing"),
  n("kama", "bed", "furniture", "thing"),
  n("aparador", "cabinet", "furniture", "thing"),
  n("sopa", "sofa", "furniture", "thing"),
  n("istante", "shelf", "furniture", "thing", { pl: "shelves" }),
  n("unan", "pillow", "furniture", "thing"),
  n("kumot", "blanket", "furniture", "thing"),
  n("ilaw", "light", "furniture", "thing"),
  n("kurtina", "curtain", "furniture", "thing"),
  n("orasan", "clock", "furniture", "thing"),
  n("salamin", "mirror", "furniture", "thing"),
  n("alpombra", "rug", "furniture", "thing"),

  // ---- clothes ----
  n("damit", "clothing", "clothes", "thing", { mass: true }),
  n("pantalon", "pair of pants", "clothes", "thing", { pl: "pairs of pants" }),
  n("sapatos", "shoe", "clothes", "thing"),
  n("tsinelas", "slipper", "clothes", "thing"),
  n("medyas", "sock", "clothes", "thing"),
  n("sumbrero", "hat", "clothes", "thing"),
  n("bestida", "dress", "clothes", "thing", { pl: "dresses" }),
  n("palda", "skirt", "clothes", "thing"),
  n("kamiseta", "t-shirt", "clothes", "thing"),
  n("dyaket", "jacket", "clothes", "thing"),
  n("sinturon", "belt", "clothes", "thing"),
  n("relo", "watch", "clothes", "thing", { pl: "watches" }),
  n("kuwintas", "necklace", "clothes", "thing"),
  n("payong", "umbrella", "clothes", "thing"),

  // ---- body ----
  n("ulo", "head", "body", "bodypart"),
  n("mata", "eye", "body", "bodypart"),
  n("ilong", "nose", "body", "bodypart"),
  n("bibig", "mouth", "body", "bodypart"),
  n("tainga", "ear", "body", "bodypart"),
  n("kamay", "hand", "body", "bodypart"),
  n("paa", "foot", "body", "bodypart", { pl: "feet" }),
  n("braso", "arm", "body", "bodypart"),
  n("binti", "leg", "body", "bodypart"),
  n("tiyan", "stomach", "body", "bodypart"),
  n("likod", "back", "body", "bodypart"),
  n("buhok", "hair", "body", "bodypart", { mass: true }),
  n("ngipin", "tooth", "body", "bodypart", { pl: "teeth" }),
  n("puso", "heart", "body", "bodypart"),
  n("mukha", "face", "body", "bodypart"),
  n("leeg", "neck", "body", "bodypart"),

  // ---- health ----
  n("doktor", "doctor", "health", "person"),
  n("ospital", "hospital", "health", "place"),
  n("gamot", "medicine", "health", "thing", { mass: true }),
  n("sakit", "pain", "health", "abstract", { mass: true }),
  n("lagnat", "fever", "health", "abstract", { mass: true }),
  n("ubo", "cough", "health", "abstract"),
  n("sipon", "cold", "health", "abstract", { mass: true }),
  n("sugat", "wound", "health", "abstract"),
  n("nars", "nurse", "health", "person"),
  n("klinika", "clinic", "health", "place"),
  n("bitamina", "vitamin", "health", "thing"),
  n("reseta", "prescription", "health", "thing"),

  // ---- family ----
  n("nanay", "mother", "family", "person", { pl: "mothers" }),
  n("tatay", "father", "family", "person"),
  n("kapatid", "sibling", "family", "person"),
  n("anak", "child", "family", "person", { pl: "children" }),
  n("lolo", "grandfather", "family", "person"),
  n("lola", "grandmother", "family", "person"),
  n("tita", "aunt", "family", "person"),
  n("tito", "uncle", "family", "person"),
  n("pinsan", "cousin", "family", "person"),
  n("asawa", "spouse", "family", "person"),
  n("pamilya", "family", "family", "person", { pl: "families", collective: true }),
  n("apo", "grandchild", "family", "person", { pl: "grandchildren" }),

  // ---- people ----
  n("tao", "person", "people", "person", { pl: "people" }),
  n("bata", "child", "people", "person", { pl: "children" }),
  n("lalaki", "man", "people", "person", { pl: "men" }),
  n("babae", "woman", "people", "person", { pl: "women" }),
  n("matanda", "elder", "people", "person"),
  n("kaibigan", "friend", "people", "person"),
  n("kapitbahay", "neighbor", "people", "person"),
  n("bisita", "guest", "people", "person"),
  n("kasama", "companion", "people", "person"),
  n("dayuhan", "foreigner", "people", "person"),
  n("binata", "young man", "people", "person"),
  n("dalaga", "young woman", "people", "person"),

  // ---- jobs ----
  n("guro", "teacher", "jobs", "person"),
  n("pulis", "police officer", "jobs", "person"),
  n("drayber", "driver", "jobs", "person"),
  n("magsasaka", "farmer", "jobs", "person"),
  n("mangingisda", "fisherman", "jobs", "person", { pl: "fishermen" }),
  n("karpintero", "carpenter", "jobs", "person"),
  n("inhinyero", "engineer", "jobs", "person"),
  n("abogado", "lawyer", "jobs", "person"),
  n("kusinero", "cook", "jobs", "person"),
  n("sundalo", "soldier", "jobs", "person"),
  n("artista", "actor", "jobs", "person"),
  n("sekretarya", "secretary", "jobs", "person", { pl: "secretaries" }),
  n("katulong", "helper", "jobs", "person"),
  n("bumbero", "firefighter", "jobs", "person"),

  // ---- school ----
  n("paaralan", "school", "school", "place"),
  n("estudyante", "student", "school", "person"),
  n("libro", "book", "school", "thing"),
  n("papel", "paper", "school", "thing", { mass: true }),
  n("lapis", "pencil", "school", "thing", { pl: "pencils" }),
  n("bolpen", "pen", "school", "thing"),
  n("pisara", "blackboard", "school", "thing"),
  n("silid-aralan", "classroom", "school", "place"),
  n("aralin", "lesson", "school", "abstract"),
  n("pagsusulit", "exam", "school", "abstract"),
  n("bag", "bag", "school", "thing"),
  n("kuwaderno", "notebook", "school", "thing"),
  n("takdang-aralin", "homework", "school", "abstract", { mass: true }),
  n("guhit", "drawing", "school", "thing"),

  // ---- work ----
  n("opisina", "office", "work", "place"),
  n("trabaho", "job", "work", "abstract"),
  n("kompyuter", "computer", "work", "thing"),
  n("papeles", "paperwork", "work", "thing", { mass: true }),
  n("pulong", "meeting", "work", "abstract"),
  n("amo", "boss", "work", "person", { pl: "bosses" }),
  n("sahod", "salary", "work", "abstract", { pl: "salaries" }),
  n("kliyente", "client", "work", "person"),
  n("ulat", "report", "work", "thing"),
  n("proyekto", "project", "work", "abstract"),
  n("bakasyon", "vacation", "work", "abstract"),
  n("kontrata", "contract", "work", "thing"),

  // ---- technology ----
  n("selpon", "cellphone", "technology", "thing"),
  n("internet", "internet", "technology", "abstract", { mass: true }),
  n("mensahe", "message", "technology", "thing"),
  n("tawag", "call", "technology", "abstract"),
  n("larawan", "photo", "technology", "thing"),
  n("bidyo", "video", "technology", "thing"),
  n("password", "password", "technology", "thing"),
  n("tsarger", "charger", "technology", "thing"),
  n("app", "app", "technology", "thing"),
  n("email", "email", "technology", "thing"),
  n("signal", "signal", "technology", "abstract", { noObj: true }),
  n("baterya", "battery", "technology", "thing", { pl: "batteries" }),

  // ---- transport ----
  n("bus", "bus", "transport", "thing", { pl: "buses", ride: true }),
  n("dyip", "jeepney", "transport", "thing", { ride: true }),
  n("traysikel", "tricycle", "transport", "thing", { ride: true }),
  n("kotse", "car", "transport", "thing", { ride: true }),
  n("motorsiklo", "motorcycle", "transport", "thing", { ride: true }),
  n("bangka", "boat", "transport", "thing", { ride: true }),
  n("eroplano", "airplane", "transport", "thing", { ride: true }),
  n("tren", "train", "transport", "thing", { ride: true }),
  n("bisikleta", "bicycle", "transport", "thing", { ride: true }),
  n("taksi", "taxi", "transport", "thing", { ride: true }),
  n("barko", "ship", "transport", "thing", { ride: true }),
  n("gulong", "tire", "transport", "thing"),

  // ---- travel ----
  n("bagahe", "luggage", "travel", "thing", { mass: true }),
  n("tiket", "ticket", "travel", "thing"),
  n("pasaporte", "passport", "travel", "thing"),
  n("hotel", "hotel", "travel", "place"),
  n("paliparan", "airport", "travel", "place"),
  n("biyahe", "trip", "travel", "abstract"),
  n("mapa", "map", "travel", "thing"),
  n("turista", "tourist", "travel", "person"),
  n("terminal", "terminal", "travel", "place"),
  n("isla", "island", "travel", "place"),
  n("probinsya", "province", "travel", "place"),
  n("gabay", "guide", "travel", "person"),

  // ---- town ----
  n("bayan", "town", "town", "place"),
  n("lungsod", "city", "town", "place", { pl: "cities" }),
  n("simbahan", "church", "town", "place", { pl: "churches" }),
  n("plaza", "plaza", "town", "place"),
  n("bangko", "bank", "town", "place"),
  n("mall", "mall", "town", "place"),
  n("parke", "park", "town", "place"),
  n("munisipyo", "town hall", "town", "place"),
  n("sinehan", "cinema", "town", "place"),
  n("kalye", "street", "town", "place"),
  n("kanto", "corner", "town", "place"),
  n("tulay", "bridge", "town", "place"),

  // ---- nature ----
  n("bundok", "mountain", "nature", "place"),
  n("dagat", "sea", "nature", "place"),
  n("ilog", "river", "nature", "place"),
  n("puno", "tree", "nature", "thing"),
  n("bulaklak", "flower", "nature", "thing"),
  n("ulap", "cloud", "nature", "thing", { noObj: true }),
  n("araw", "sun", "nature", "thing", { noObj: true }),
  n("buwan", "moon", "nature", "thing", { noObj: true }),
  n("bituin", "star", "nature", "thing", { noObj: true }),
  n("dahon", "leaf", "nature", "thing", { pl: "leaves" }),
  n("bato", "stone", "nature", "thing"),
  n("langit", "sky", "nature", "place", { pl: "skies" }),
  n("gubat", "forest", "nature", "place"),
  n("talon", "waterfall", "nature", "place"),

  // ---- weather ----
  n("ulan", "rain", "weather", "abstract", { mass: true }),
  n("init", "heat", "weather", "abstract", { mass: true }),
  n("lamig", "cold", "weather", "abstract", { mass: true }),
  n("bagyo", "typhoon", "weather", "abstract"),
  n("hangin", "wind", "weather", "abstract", { mass: true }),
  n("kidlat", "lightning", "weather", "abstract", { mass: true }),
  n("kulog", "thunder", "weather", "abstract", { mass: true }),
  n("baha", "flood", "weather", "abstract"),
  n("tag-init", "summer", "weather", "abstract", { mass: true }),
  n("tag-ulan", "rainy season", "weather", "abstract", { mass: true }),
  n("panahon", "weather", "weather", "abstract", { mass: true }),
  n("hamog", "dew", "weather", "abstract", { mass: true }),

  // ---- animals ----
  n("aso", "dog", "animals", "animal"),
  n("pusa", "cat", "animals", "animal"),
  n("ibon", "bird", "animals", "animal"),
  n("kalabaw", "water buffalo", "animals", "animal"),
  n("kambing", "goat", "animals", "animal"),
  n("daga", "rat", "animals", "animal"),
  n("ahas", "snake", "animals", "animal"),
  n("kabayo", "horse", "animals", "animal"),
  n("unggoy", "monkey", "animals", "animal", { pl: "monkeys" }),
  n("pagong", "turtle", "animals", "animal"),
  n("palaka", "frog", "animals", "animal"),
  n("butiki", "lizard", "animals", "animal"),

  // ---- sea ----
  n("buhangin", "sand", "sea", "thing", { mass: true }),
  n("alon", "wave", "sea", "thing", { noObj: true }),
  n("hipon", "shrimp", "sea", "food", { pl: "shrimp" }),
  n("alimango", "crab", "sea", "food"),
  n("pusit", "squid", "sea", "food", { pl: "squid" }),
  n("tahong", "mussel", "sea", "food"),
  n("baybayin", "shore", "sea", "place"),
  n("korales", "coral", "sea", "thing", { mass: true , noObj: true }),
  n("lambat", "net", "sea", "thing"),
  n("pating", "shark", "sea", "animal"),
  n("dolphin", "dolphin", "sea", "animal"),
  n("bakawan", "mangrove", "sea", "thing", { noObj: true }),

  // ---- insects ----
  n("langgam", "ant", "insects", "animal"),
  n("lamok", "mosquito", "insects", "animal", { pl: "mosquitoes" }),
  n("ipis", "cockroach", "insects", "animal", { pl: "cockroaches" }),
  n("gagamba", "spider", "insects", "animal"),
  n("paruparo", "butterfly", "insects", "animal", { pl: "butterflies" }),
  n("bubuyog", "bee", "insects", "animal"),
  n("tutubi", "dragonfly", "insects", "animal", { pl: "dragonflies" }),
  n("langaw", "fly", "insects", "animal", { pl: "flies" }),
  n("kuliglig", "cricket", "insects", "animal"),
  n("uod", "worm", "insects", "animal"),
  n("alupihan", "centipede", "insects", "animal"),
  n("anay", "termite", "insects", "animal"),

  // ---- sports ----
  n("basketbol", "basketball", "sports", "abstract", { mass: true }),
  n("bola", "ball", "sports", "thing"),
  n("laro", "game", "sports", "abstract"),
  n("koponan", "team", "sports", "person", { collective: true }),
  n("manlalaro", "player", "sports", "person"),
  n("takbuhan", "race", "sports", "abstract"),
  n("kampeon", "champion", "sports", "person"),
  n("boksing", "boxing", "sports", "abstract", { mass: true }),
  n("badminton", "badminton", "sports", "abstract", { mass: true }),
  n("iskor", "score", "sports", "abstract"),
  n("korte", "court", "sports", "place"),
  n("medalya", "medal", "sports", "thing"),

  // ---- hobbies ----
  n("libangan", "hobby", "hobbies", "abstract", { pl: "hobbies" }),
  n("pelikula", "movie", "hobbies", "thing"),
  n("kanta", "song", "hobbies", "thing"),
  n("sayaw", "dance", "hobbies", "abstract"),
  n("gitara", "guitar", "hobbies", "thing"),
  n("kuwento", "story", "hobbies", "thing", { pl: "stories" }),
  n("tula", "poem", "hobbies", "thing"),
  n("baraha", "playing cards", "hobbies", "thing"),
  n("kamera", "camera", "hobbies", "thing"),
  n("pintura", "paint", "hobbies", "thing", { mass: true }),
  n("koleksiyon", "collection", "hobbies", "abstract"),
  n("hardinero", "gardener", "hobbies", "person"),

  // ---- music ----
  n("musika", "music", "music", "abstract", { mass: true }),
  n("tugtog", "tune", "music", "thing", { noObj: true }),
  n("banda", "band", "music", "person", { collective: true }),
  n("mikropono", "microphone", "music", "thing"),
  n("tambol", "drum", "music", "thing"),
  n("boses", "voice", "music", "abstract", { pl: "voices" }),
  n("konsiyerto", "concert", "music", "abstract"),
  n("mang-aawit", "singer", "music", "person"),
  n("piyano", "piano", "music", "thing"),
  n("plawta", "flute", "music", "thing"),
  n("himig", "melody", "music", "thing", { pl: "melodies", noObj: true }),
  n("koro", "choir", "music", "person", { collective: true }),

  // ---- money ----
  n("pera", "money", "money", "thing", { mass: true }),
  n("piso", "peso", "money", "thing"),
  n("barya", "coin", "money", "thing"),
  n("diskwento", "discount", "money", "abstract"),
  n("pitaka", "wallet", "money", "thing"),
  n("utang", "debt", "money", "abstract"),
  n("sukli", "change", "money", "thing", { mass: true }),
  n("bayad", "payment", "money", "abstract"),
  n("ipon", "savings", "money", "abstract", { mass: true }),
  n("gastos", "expense", "money", "abstract"),
  n("kita", "income", "money", "abstract", { mass: true }),
  n("buwis", "tax", "money", "abstract", { pl: "taxes" }),

  // ---- time ----
  n("oras", "hour", "time", "abstract"),
  n("araw", "day", "time", "abstract"),
  n("linggo", "week", "time", "abstract"),
  n("taon", "year", "time", "abstract"),
  n("umaga", "morning", "time", "abstract"),
  n("tanghali", "noon", "time", "abstract", { mass: true }),
  n("hapon", "afternoon", "time", "abstract"),
  n("gabi", "night", "time", "abstract"),
  n("minuto", "minute", "time", "abstract"),
  n("sandali", "moment", "time", "abstract"),
  n("kalendaryo", "calendar", "time", "thing"),
  n("petsa", "date", "time", "abstract"),

  // ---- celebrations ----
  n("kaarawan", "birthday", "celebrations", "abstract"),
  n("pista", "fiesta", "celebrations", "abstract"),
  n("Pasko", "Christmas", "celebrations", "abstract", { proper: true }),
  n("kasal", "wedding", "celebrations", "abstract"),
  n("handaan", "feast", "celebrations", "abstract"),
  n("regalo", "gift", "celebrations", "thing"),
  n("keyk", "cake", "celebrations", "food"),
  n("parol", "Christmas lantern", "celebrations", "thing"),
  n("kandila", "candle", "celebrations", "thing"),
  n("palamuti", "decoration", "celebrations", "thing"),
  n("imbitasyon", "invitation", "celebrations", "thing"),
  n("prusisyon", "procession", "celebrations", "abstract"),

  // ---- feelings ----
  n("saya", "joy", "feelings", "abstract", { mass: true }),
  n("lungkot", "sadness", "feelings", "abstract", { mass: true }),
  n("galit", "anger", "feelings", "abstract", { mass: true }),
  n("takot", "fear", "feelings", "abstract", { mass: true }),
  n("gutom", "hunger", "feelings", "abstract", { mass: true }),
  n("uhaw", "thirst", "feelings", "abstract", { mass: true }),
  n("pagod", "tiredness", "feelings", "abstract", { mass: true }),
  n("hiya", "shame", "feelings", "abstract", { mass: true }),
  n("pag-asa", "hope", "feelings", "abstract", { mass: true }),
  n("inggit", "envy", "feelings", "abstract", { mass: true }),
  n("tiwala", "trust", "feelings", "abstract", { mass: true }),
  n("damdamin", "feeling", "feelings", "abstract"),

  // ---- relationships ----
  n("nobyo", "boyfriend", "relationships", "person"),
  n("nobya", "girlfriend", "relationships", "person"),
  n("pag-ibig", "love", "relationships", "abstract", { mass: true }),
  n("halik", "kiss", "relationships", "abstract", { pl: "kisses" }),
  n("yakap", "hug", "relationships", "abstract"),
  n("pangako", "promise", "relationships", "abstract"),
  n("away", "quarrel", "relationships", "abstract"),
  n("alaala", "memory", "relationships", "abstract", { pl: "memories" }),
  n("sulat", "letter", "relationships", "thing"),
  n("petsahan", "date", "relationships", "abstract"),
  n("singsing", "ring", "relationships", "thing"),
  n("panganay", "eldest child", "relationships", "person"),

  // ---- phone ----
  n("telepono", "telephone", "phone", "thing"),
  n("numero", "number", "phone", "abstract"),
  n("load", "phone credit", "phone", "abstract", { mass: true }),
  n("sagot", "answer", "phone", "abstract"),
  n("linya", "line", "phone", "abstract"),
  n("boses", "voice", "phone", "abstract", { pl: "voices" }),
  n("miskol", "missed call", "phone", "abstract"),
  n("text", "text", "phone", "thing"),
  n("kausap", "person on the line", "phone", "person", { collective: true }),
  n("ringtone", "ringtone", "phone", "thing"),
  n("headset", "headset", "phone", "thing"),
  n("tono", "tone", "phone", "abstract"),

  // ---- chores ----
  n("labada", "laundry", "chores", "thing", { mass: true, unwanted: true }),
  n("plantsa", "iron", "chores", "thing"),
  n("walis", "broom", "chores", "thing"),
  n("basura", "trash", "chores", "thing", { mass: true, unwanted: true }),
  n("sabon", "soap", "chores", "thing", { mass: true }),
  n("pinggan", "dish", "chores", "thing", { pl: "dishes" }),
  n("timba", "pail", "chores", "thing"),
  n("basahan", "rag", "chores", "thing"),
  n("alikabok", "dust", "chores", "thing", { mass: true, noObj: true }),
  n("gamit", "belongings", "chores", "thing", { mass: true }),
  n("sampayan", "clothesline", "chores", "thing"),

  // ---- faith ----
  n("misa", "mass", "faith", "abstract", { pl: "masses" }),
  n("dasal", "prayer", "faith", "abstract"),
  n("pari", "priest", "faith", "person"),
  n("Diyos", "God", "faith", "person", { proper: true }),
  n("bibliya", "bible", "faith", "thing"),
  n("pananampalataya", "faith", "faith", "abstract", { mass: true }),
  n("awit", "hymn", "faith", "thing"),
  n("santo", "saint", "faith", "person"),
  n("kapilya", "chapel", "faith", "place"),
  n("krus", "cross", "faith", "thing", { pl: "crosses" }),
  n("altar", "altar", "faith", "thing"),
  n("binyag", "baptism", "faith", "abstract"),

  // ---- farm ----
  n("bukid", "farm", "farm", "place"),
  n("palay", "rice plant", "farm", "thing", { mass: true }),
  n("ani", "harvest", "farm", "abstract"),
  n("araro", "plow", "farm", "thing"),
  n("binhi", "seed", "farm", "thing"),
  n("lupa", "soil", "farm", "thing", { mass: true }),
  n("damo", "grass", "farm", "thing", { mass: true }),
  n("kamalig", "barn", "farm", "place"),
  n("itik", "duck", "farm", "animal"),
  n("baka", "cow", "farm", "animal"),
  n("tubo", "sugarcane", "farm", "thing", { mass: true }),
  n("niyog", "coconut", "farm", "food"),

  // ---- neighborhood ----
  n("barangay", "barangay", "neighborhood", "place"),
  n("kapitan", "barangay captain", "neighborhood", "person"),
  n("ingay", "noise", "neighborhood", "abstract", { mass: true }),
  n("eskinita", "alley", "neighborhood", "place"),
  n("poste", "post", "neighborhood", "thing", { noObj: true }),
  n("gate", "gate", "neighborhood", "thing", { noObj: true }),
  n("sari-sari store", "sundry store", "neighborhood", "place"),
  n("bantay", "guard", "neighborhood", "person"),
  n("kapilyahan", "neighborhood chapel", "neighborhood", "place"),
  n("kapistahan", "town fiesta", "neighborhood", "abstract"),
  n("basketbolan", "basketball court", "neighborhood", "place"),
  n("kanal", "canal", "neighborhood", "place"),

  // ---- services ----
  n("susi", "key", "services", "thing"),
  n("resepsiyon", "reception", "services", "place"),
  n("tuwalya", "towel", "services", "thing"),
  n("serbisyo", "service", "services", "abstract"),
  n("reklamo", "complaint", "services", "abstract"),
  n("pila", "queue", "services", "abstract"),
  n("pirma", "signature", "services", "thing"),
  n("porma", "form", "services", "thing"),
  n("koreo", "post office", "services", "place"),
  n("parsela", "parcel", "services", "thing"),
  n("kard", "card", "services", "thing"),
];


// ------------------------------------------------ noun semantics, in one place

/** animals nobody keeps: no "May pating ako", no "Dalawampung piso ang pating" */
const WILD = ["ahas", "unggoy", "daga", "palaka", "butiki", "pating", "dolphin", "langgam", "lamok", "ipis", "gagamba",
  "paruparo", "bubuyog", "tutubi", "langaw", "kuliglig", "uod", "alupihan", "anay", "buwaya", "agila", "tarsier"];
/** people you cannot call "my …": ang pari ko, ang turista ko (L12) */
const UNOWNED_PEOPLE = ["tao", "lalaki", "babae", "matanda", "binata", "dalaga", "dayuhan", "turista", "pulis", "sundalo",
  "bumbero", "artista", "mang-aawit", "kampeon", "santo", "pari", "magsasaka", "mangingisda", "inhinyero", "kapitan",
  "bantay", "tindera", "waiter", "alkalde", "konsehal", "pangulo", "senador", "kandidato", "botante", "opisyal",
  "konduktor", "pasahero", "kahera", "guwardiya", "tsuper"];
/** places someone can call "my …": ang bahay ko, ang opisina ko — not ang palengke ko */
const OWNED_PLACES = ["bahay", "kuwarto", "sala", "kusina", "banyo", "hardin", "bakuran", "opisina", "paaralan", "silid-aralan",
  "tindahan", "puwesto", "bukid", "kamalig", "probinsya", "bayan", "lungsod", "barangay", "sari-sari store"];
/** people you have one of (or two): no "May limang tatay ako" */
const ONE_OF = ["nanay", "tatay", "asawa", "lolo", "lola", "nobyo", "nobya", "amo", "panganay", "alkalde", "pangulo", "kapitan"];
for (const noun of NOUNS) {
  if (WILD.includes(noun.tl)) noun.wild = true;
  if (ONE_OF.includes(noun.tl)) noun.unique = true;
  if (noun.cat === "person" && UNOWNED_PEOPLE.includes(noun.tl)) noun.unowned = true;
  if (noun.cat === "place" && OWNED_PLACES.includes(noun.tl)) noun.owned = true;
}

/** can this noun follow "ang … ko" / "may … ako"? */
export function possessable(noun) {
  if (noun.proper || noun.noObj || noun.collective) return false;
  if (noun.cat === "animal") return !noun.wild;
  if (noun.cat === "person") return !noun.unowned;
  if (noun.cat === "place") return Boolean(noun.owned);
  return noun.cat === "thing" || noun.cat === "food" || noun.cat === "drink";
}

/** every place-like noun, for "sa <place>" templates */
export const PLACES = NOUNS.filter((x) => x.cat === "place");
/** people, for third-person subjects */
export const PEOPLE = NOUNS.filter((x) => x.cat === "person" && !x.proper);

// ---------------------------------------------------------------------- verbs

const v = (id, f, en, opts = {}) => ({ id, f, en, obj: null, loc: false, ...opts });

export const VERBS = [
  v("kain", { inf: "kumain", comp: "kumain", prog: "kumakain", cont: "kakain", imp: "kumain" },
    { base: "eat", s: "eats", ing: "eating", past: "ate" },
    { obj: ["food"], o: { inf: "kainin", comp: "kinain", prog: "kinakain", cont: "kakainin" } }),
  v("inom", { inf: "uminom", comp: "uminom", prog: "umiinom", cont: "iinom", imp: "uminom" },
    { base: "drink", s: "drinks", ing: "drinking", past: "drank" },
    { obj: ["drink"], o: { inf: "inumin", comp: "ininom", prog: "iniinom", cont: "iinumin" } }),
  v("bili", { inf: "bumili", comp: "bumili", prog: "bumibili", cont: "bibili", imp: "bumili" },
    { base: "buy", s: "buys", ing: "buying", past: "bought" },
    { obj: ["food", "drink", "thing"], o: { inf: "bilhin", comp: "binili", prog: "binibili", cont: "bibilhin" }, loc: true }),
  v("luto", { inf: "magluto", comp: "nagluto", prog: "nagluluto", cont: "magluluto", imp: "magluto" },
    { base: "cook", s: "cooks", ing: "cooking", past: "cooked" },
    { obj: ["food"], o: { inf: "lutuin", comp: "niluto", prog: "niluluto", cont: "lulutuin" } }),
  v("punta", { inf: "pumunta", comp: "pumunta", prog: "pumupunta", cont: "pupunta", imp: "pumunta" },
    { base: "go", s: "goes", ing: "going", past: "went" }, { loc: true, locOnly: true }),
  v("alis", { inf: "umalis", comp: "umalis", prog: "umaalis", cont: "aalis", imp: "umalis" },
    { base: "leave", s: "leaves", ing: "leaving", past: "left" }),
  v("uwi", { inf: "umuwi", comp: "umuwi", prog: "umuuwi", cont: "uuwi", imp: "umuwi" },
    { base: "go home", s: "goes home", ing: "going home", past: "went home" }),
  v("dating", { inf: "dumating", comp: "dumating", prog: "dumarating", cont: "darating", imp: "dumating" },
    { base: "arrive", s: "arrives", ing: "arriving", past: "arrived" }),
  v("tulog", { inf: "matulog", comp: "natulog", prog: "natutulog", cont: "matutulog", imp: "matulog" },
    { base: "sleep", s: "sleeps", ing: "sleeping", past: "slept" }),
  v("gising", { inf: "gumising", comp: "gumising", prog: "gumigising", cont: "gigising", imp: "gumising" },
    { base: "wake up", s: "wakes up", ing: "waking up", past: "woke up" }),
  v("takbo", { inf: "tumakbo", comp: "tumakbo", prog: "tumatakbo", cont: "tatakbo", imp: "tumakbo" },
    { base: "run", s: "runs", ing: "running", past: "ran" }),
  v("lakad", { inf: "lumakad", comp: "lumakad", prog: "lumalakad", cont: "lalakad", imp: "lumakad" },
    { base: "walk", s: "walks", ing: "walking", past: "walked" }),
  v("upo", { inf: "umupo", comp: "umupo", prog: "umuupo", cont: "uupo", imp: "umupo" },
    { base: "sit", s: "sits", ing: "sitting", past: "sat" }),
  v("tayo", { inf: "tumayo", comp: "tumayo", prog: "tumatayo", cont: "tatayo", imp: "tumayo" },
    { base: "stand", s: "stands", ing: "standing", past: "stood" }),
  v("basa", { inf: "bumasa", comp: "bumasa", prog: "bumabasa", cont: "babasa", imp: "bumasa" },
    { base: "read", s: "reads", ing: "reading", past: "read" },
    { obj: ["thing"], o: { inf: "basahin", comp: "binasa", prog: "binabasa", cont: "babasahin" } , objIds: ["libro","sulat","kuwento","tula","ulat","mensahe","email","bibliya","menu","listahan","kuwaderno","aralin","resipe","imbitasyon","teksto","text"] }),  v("sulat", { inf: "sumulat", comp: "sumulat", prog: "sumusulat", cont: "susulat", imp: "sumulat" },
    { base: "write", s: "writes", ing: "writing", past: "wrote" },
    { obj: ["thing"], o: { inf: "sulatin", comp: "sinulat", prog: "sinusulat", cont: "susulatin" } , objIds: ["sulat","kuwento","tula","ulat","mensahe","email","listahan","imbitasyon","aralin","takdang-aralin"] }),  v("kanta", { inf: "kumanta", comp: "kumanta", prog: "kumakanta", cont: "kakanta", imp: "kumanta" },
    { base: "sing", s: "sings", ing: "singing", past: "sang" }),
  v("sayaw", { inf: "sumayaw", comp: "sumayaw", prog: "sumasayaw", cont: "sasayaw", imp: "sumayaw" },
    { base: "dance", s: "dances", ing: "dancing", past: "danced" }),
  v("tawa", { inf: "tumawa", comp: "tumawa", prog: "tumatawa", cont: "tatawa", imp: "tumawa" },
    { base: "laugh", s: "laughs", ing: "laughing", past: "laughed" }),
  v("iyak", { inf: "umiyak", comp: "umiyak", prog: "umiiyak", cont: "iiyak", imp: "umiyak" },
    { base: "cry", s: "cries", ing: "crying", past: "cried" }),
  v("ligo", { inf: "maligo", comp: "naligo", prog: "naliligo", cont: "maliligo", imp: "maligo" },
    { base: "take a bath", s: "takes a bath", ing: "taking a bath", past: "took a bath" }),
  v("laba", { inf: "maglaba", comp: "naglaba", prog: "naglalaba", cont: "maglalaba", imp: "maglaba" },
    { base: "do the laundry", s: "does the laundry", ing: "doing the laundry", past: "did the laundry" }),
  v("linis", { inf: "maglinis", comp: "naglinis", prog: "naglilinis", cont: "maglilinis", imp: "maglinis" },
    { base: "clean", s: "cleans", ing: "cleaning", past: "cleaned" },
    { o: { inf: "linisin", comp: "nilinis", prog: "nililinis", cont: "lilinisin" }, obj: ["place", "thing"] }),
  v("aral", { inf: "mag-aral", comp: "nag-aral", prog: "nag-aaral", cont: "mag-aaral", imp: "mag-aral" },
    { base: "study", s: "studies", ing: "studying", past: "studied" }),
  v("trabaho", { inf: "magtrabaho", comp: "nagtrabaho", prog: "nagtatrabaho", cont: "magtatrabaho", imp: "magtrabaho" },
    { base: "work", s: "works", ing: "working", past: "worked" }),
  v("laro", { inf: "maglaro", comp: "naglaro", prog: "naglalaro", cont: "maglalaro", imp: "maglaro" },
    { base: "play", s: "plays", ing: "playing", past: "played" }),
  v("bayad", { inf: "magbayad", comp: "nagbayad", prog: "nagbabayad", cont: "magbabayad", imp: "magbayad" },
    { base: "pay", s: "pays", ing: "paying", past: "paid" }),
  v("salita", { inf: "magsalita", comp: "nagsalita", prog: "nagsasalita", cont: "magsasalita", imp: "magsalita" },
    { base: "speak", s: "speaks", ing: "speaking", past: "spoke" }),
  v("hintay", { inf: "maghintay", comp: "naghintay", prog: "naghihintay", cont: "maghihintay", imp: "maghintay" },
    { base: "wait", s: "waits", ing: "waiting", past: "waited" }),
  v("dala", { inf: "magdala", comp: "nagdala", prog: "nagdadala", cont: "magdadala", imp: "magdala" },
    { base: "bring", s: "brings", ing: "bringing", past: "brought" },
    { obj: ["thing", "food", "drink"], o: { inf: "dalhin", comp: "dinala", prog: "dinadala", cont: "dadalhin" } , objIds: ["payong","bag","libro","tubig","regalo","gamot","kamera","susi","pitaka","tiket","bagahe","keyk","pera","selpon","tsarger","kape","meryenda","tinapay","tuwalya","bibliya","kuwaderno","bolpen"] }),  v("bigay", { inf: "magbigay", comp: "nagbigay", prog: "nagbibigay", cont: "magbibigay", imp: "magbigay" },
    { base: "give", s: "gives", ing: "giving", past: "gave" }, { obj: ["thing", "food"] , objIds: ["regalo","pera","tinapay","bulaklak","sulat","gamot","keyk","libro","kape","meryenda","prutas","tiket","kard","singsing","kuwintas","imbitasyon","tsokolate","bitamina","sorbetes","medalya"] }),  v("kuha", { inf: "kumuha", comp: "kumuha", prog: "kumukuha", cont: "kukuha", imp: "kumuha" },
    { base: "get", s: "gets", ing: "getting", past: "got" },
    { obj: ["thing", "food", "drink"], o: { inf: "kunin", comp: "kinuha", prog: "kinukuha", cont: "kukunin" } }),
  v("hanap", { inf: "maghanap", comp: "naghanap", prog: "naghahanap", cont: "maghahanap", imp: "maghanap" },
    { base: "look for", s: "looks for", ing: "looking for", past: "looked for" },
    { obj: ["thing", "person"], o: { inf: "hanapin", comp: "hinanap", prog: "hinahanap", cont: "hahanapin" } }),
  v("tanong", { inf: "magtanong", comp: "nagtanong", prog: "nagtatanong", cont: "magtatanong", imp: "magtanong" },
    { base: "ask", s: "asks", ing: "asking", past: "asked" }),
  v("sagot", { inf: "sumagot", comp: "sumagot", prog: "sumasagot", cont: "sasagot", imp: "sumagot" },
    { base: "answer", s: "answers", ing: "answering", past: "answered" }),
  v("tawag", { inf: "tumawag", comp: "tumawag", prog: "tumatawag", cont: "tatawag", imp: "tumawag" },
    { base: "call", s: "calls", ing: "calling", past: "called" }),
  v("panood", { inf: "manood", comp: "nanood", prog: "nanonood", cont: "manonood", imp: "manood" },
    { base: "watch", s: "watches", ing: "watching", past: "watched" }, { obj: ["thing"] , objIds: ["pelikula","bidyo","laro","sayaw","konsiyerto","basketbol","boksing","badminton","tugtog","prusisyon","misa","palaro"] }),  v("kinig", { inf: "makinig", comp: "nakinig", prog: "nakikinig", cont: "makikinig", imp: "makinig" },
    { base: "listen", s: "listens", ing: "listening", past: "listened" }),
  v("gawa", { inf: "gumawa", comp: "gumawa", prog: "gumagawa", cont: "gagawa", imp: "gumawa" },
    { base: "make", s: "makes", ing: "making", past: "made" },
    { obj: ["thing", "food"], o: { inf: "gawin", comp: "ginawa", prog: "ginagawa", cont: "gagawin" } , objIds: ["keyk","kape","tinapay","sopas","ulat","listahan","palamuti","resipe","guhit","tula","kuwento","adobo","sinigang","pansit","proyekto","imbitasyon","parol","kandila","lugaw"] }),  v("bukas", { inf: "magbukas", comp: "nagbukas", prog: "nagbubukas", cont: "magbubukas", imp: "magbukas" },
    { base: "open", s: "opens", ing: "opening", past: "opened" },
    { obj: ["thing"], o: { inf: "buksan", comp: "binuksan", prog: "binubuksan", cont: "bubuksan" } , objIds: ["pinto","bintana","bote","aparador","ilaw","kompyuter","selpon","libro","kurtina","gate","takip","susi"] }),  v("sara", { inf: "magsara", comp: "nagsara", prog: "nagsasara", cont: "magsasara", imp: "magsara" },
    { base: "close", s: "closes", ing: "closing", past: "closed" },
    { obj: ["thing"], o: { inf: "isara", comp: "isinara", prog: "isinasara", cont: "isasara" } , objIds: ["pinto","bintana","bote","aparador","ilaw","kompyuter","selpon","libro","kurtina","gate","takip"] }),  v("sakay", { inf: "sumakay", comp: "sumakay", prog: "sumasakay", cont: "sasakay", imp: "sumakay" },
    { base: "ride", s: "rides", ing: "riding", past: "rode" }),
  v("baba", { inf: "bumaba", comp: "bumaba", prog: "bumababa", cont: "bababa", imp: "bumaba" },
    { base: "go down", s: "goes down", ing: "going down", past: "went down" }),
  v("akyat", { inf: "umakyat", comp: "umakyat", prog: "umaakyat", cont: "aakyat", imp: "umakyat" },
    { base: "climb", s: "climbs", ing: "climbing", past: "climbed" }),
  v("pasok", { inf: "pumasok", comp: "pumasok", prog: "pumapasok", cont: "papasok", imp: "pumasok" },
    { base: "go in", s: "goes in", ing: "going in", past: "went in" }, { loc: true }),
  v("labas", { inf: "lumabas", comp: "lumabas", prog: "lumalabas", cont: "lalabas", imp: "lumabas" },
    { base: "go out", s: "goes out", ing: "going out", past: "went out" }),
  v("balik", { inf: "bumalik", comp: "bumalik", prog: "bumabalik", cont: "babalik", imp: "bumalik" },
    { base: "come back", s: "comes back", ing: "coming back", past: "came back" }, { loc: true }),
  v("hiram", { inf: "humiram", comp: "humiram", prog: "humihiram", cont: "hihiram", imp: "humiram" },
    { base: "borrow", s: "borrows", ing: "borrowing", past: "borrowed" },
    { obj: ["thing"], o: { inf: "hiramin", comp: "hiniram", prog: "hinihiram", cont: "hihiramin" } , objIds: ["libro","bolpen","payong","kotse","gitara","lapis","kuwaderno","bisikleta","kamera","susi","pitaka"] }),  v("tulong", { inf: "tumulong", comp: "tumulong", prog: "tumutulong", cont: "tutulong", imp: "tumulong" },
    { base: "help", s: "helps", ing: "helping", past: "helped" }),
  v("turo", { inf: "magturo", comp: "nagturo", prog: "nagtuturo", cont: "magtuturo", imp: "magturo" },
    { base: "teach", s: "teaches", ing: "teaching", past: "taught" }),
  v("bilang", { inf: "magbilang", comp: "nagbilang", prog: "nagbibilang", cont: "magbibilang", imp: "magbilang" },
    { base: "count", s: "counts", ing: "counting", past: "counted" }),
  v("ayos", { inf: "mag-ayos", comp: "nag-ayos", prog: "nag-aayos", cont: "mag-aayos", imp: "mag-ayos" },
    { base: "tidy up", s: "tidies up", ing: "tidying up", past: "tidied up" }),
  v("hugas", { inf: "maghugas", comp: "naghugas", prog: "naghuhugas", cont: "maghuhugas", imp: "maghugas" },
    { base: "wash", s: "washes", ing: "washing", past: "washed" },
    { obj: ["thing"], o: { inf: "hugasan", comp: "hinugasan", prog: "hinuhugasan", cont: "huhugasan" } , objIds: ["pinggan","plato","baso","kamay","damit","gulay","prutas","kutsara","tinidor","mangkok","kaldero","kawali","basahan"] }),  v("walis", { inf: "magwalis", comp: "nagwalis", prog: "nagwawalis", cont: "magwawalis", imp: "magwalis" },
    { base: "sweep", s: "sweeps", ing: "sweeping", past: "swept" }),
  v("plantsa", { inf: "magplantsa", comp: "nagplantsa", prog: "nagpaplantsa", cont: "magpaplantsa", imp: "magplantsa" },
    { base: "iron clothes", s: "irons clothes", ing: "ironing clothes", past: "ironed clothes" }),
  v("tapon", { inf: "magtapon", comp: "nagtapon", prog: "nagtatapon", cont: "magtatapon", imp: "magtapon" },
    { base: "throw away", s: "throws away", ing: "throwing away", past: "threw away" },
    { obj: ["thing"], o: { inf: "itapon", comp: "itinapon", prog: "itinatapon", cont: "itatapon" } , objIds: ["basura","alikabok","supot","bote","papel","gamit","tisyu","balat","damo"] }),  v("simula", { inf: "magsimula", comp: "nagsimula", prog: "nagsisimula", cont: "magsisimula", imp: "magsimula" },
    { base: "start", s: "starts", ing: "starting", past: "started" }),
  v("ngiti", { inf: "ngumiti", comp: "ngumiti", prog: "ngumingiti", cont: "ngingiti", imp: "ngumiti" },
    { base: "smile", s: "smiles", ing: "smiling", past: "smiled" }),
  v("yakap", { inf: "yumakap", comp: "yumakap", prog: "yumayakap", cont: "yayakap", imp: "yumakap" },
    { base: "hug", s: "hugs", ing: "hugging", past: "hugged" }),
  v("bisita", { inf: "bumisita", comp: "bumisita", prog: "bumibisita", cont: "bibisita", imp: "bumisita" },
    { base: "visit", s: "visits", ing: "visiting", past: "visited" }, { loc: true }),
  v("pili", { inf: "pumili", comp: "pumili", prog: "pumipili", cont: "pipili", imp: "pumili" },
    { base: "choose", s: "chooses", ing: "choosing", past: "chose" },
    { obj: ["thing", "food"], o: { inf: "piliin", comp: "pinili", prog: "pinipili", cont: "pipiliin" } }),
  v("tira", { inf: "tumira", comp: "tumira", prog: "tumitira", cont: "titira", imp: "tumira" },
    { base: "live", s: "lives", ing: "living", past: "lived" }, { loc: true, locOnly: true }),
  v("higa", { inf: "humiga", comp: "humiga", prog: "humihiga", cont: "hihiga", imp: "humiga" },
    { base: "lie down", s: "lies down", ing: "lying down", past: "lay down" }),
  v("sundo", { inf: "sumundo", comp: "sumundo", prog: "sumusundo", cont: "susundo", imp: "sumundo" },
    { base: "pick up", s: "picks up", ing: "picking up", past: "picked up" }),
  v("hatid", { inf: "maghatid", comp: "naghatid", prog: "naghahatid", cont: "maghahatid", imp: "maghatid" },
    { base: "deliver", s: "delivers", ing: "delivering", past: "delivered" }, { obj: ["thing", "food"] , objIds: ["parsela","sulat","order","tinapay","gamot","mensahe","pagkain","keyk","regalo","meryenda","kard"] }),  v("lagay", { inf: "maglagay", comp: "naglagay", prog: "naglalagay", cont: "maglalagay", imp: "maglagay" },
    { base: "put", s: "puts", ing: "putting", past: "put" },
    { obj: ["thing", "food"], o: { inf: "ilagay", comp: "inilagay", prog: "inilalagay", cont: "ilalagay" } , objIds: ["asin","asukal","yelo","gamot","pera","libro","damit","plato","sabon","mantika","palaman","unan","kumot","bulaklak","kandila","keso","mantikilya","luya","bawang","pintura"] }),  v("isip", { inf: "mag-isip", comp: "nag-isip", prog: "nag-iisip", cont: "mag-iisip", imp: "mag-isip" },
    { base: "think", s: "thinks", ing: "thinking", past: "thought" }),
  v("dasal", { inf: "magdasal", comp: "nagdasal", prog: "nagdarasal", cont: "magdarasal", imp: "magdasal" },
    { base: "pray", s: "prays", ing: "praying", past: "prayed" }),
  v("tanim", { inf: "magtanim", comp: "nagtanim", prog: "nagtatanim", cont: "magtatanim", imp: "magtanim" },
    { base: "plant", s: "plants", ing: "planting", past: "planted" }, { obj: ["thing", "food"] , objIds: ["binhi","palay","gulay","bulaklak","puno","mais","kamatis","talong","sitaw","luya","tubo","niyog","damo"] }),  v("ani", { inf: "mag-ani", comp: "nag-ani", prog: "nag-aani", cont: "mag-aani", imp: "mag-ani" },
    { base: "harvest", s: "harvests", ing: "harvesting", past: "harvested" }, { obj: ["food"] , objIds: ["palay","mais","gulay","prutas","niyog","tubo","saging","mangga","kalabasa","kamatis"] }),  v("benta", { inf: "magbenta", comp: "nagbenta", prog: "nagbebenta", cont: "magbebenta", imp: "magbenta" },
    { base: "sell", s: "sells", ing: "selling", past: "sold" }, { obj: ["food", "thing", "drink"] , objIds: ["isda","gulay","prutas","tinapay","kape","damit","sapatos","bulaklak","keyk","meryenda","sorbetes","manok","itlog","bigas","mangga","saging","pansit","juice","softdrink","gatas"] }),  v("langoy", { inf: "lumangoy", comp: "lumangoy", prog: "lumalangoy", cont: "lalangoy", imp: "lumangoy" },
    { base: "swim", s: "swims", ing: "swimming", past: "swam" }),
  v("sakit", { inf: "magkasakit", comp: "nagkasakit", prog: "nagkakasakit", cont: "magkakasakit", imp: "magkasakit" },
    { base: "get sick", s: "gets sick", ing: "getting sick", past: "got sick" }),
  v("bihis", { inf: "magbihis", comp: "nagbihis", prog: "nagbibihis", cont: "magbibihis", imp: "magbihis" },
    { base: "get dressed", s: "gets dressed", ing: "getting dressed", past: "got dressed" }),
  v("kuwento", { inf: "magkuwento", comp: "nagkuwento", prog: "nagkukuwento", cont: "magkukuwento", imp: "magkuwento" },
    { base: "tell a story", s: "tells a story", ing: "telling a story", past: "told a story" }),
  v("sayang", { inf: "magsaya", comp: "nagsaya", prog: "nagsasaya", cont: "magsasaya", imp: "magsaya" },
    { base: "have fun", s: "has fun", ing: "having fun", past: "had fun" }),
  v("handa", { inf: "maghanda", comp: "naghanda", prog: "naghahanda", cont: "maghahanda", imp: "maghanda" },
    { base: "prepare", s: "prepares", ing: "preparing", past: "prepared" }, { obj: ["food", "thing"] , objIds: ["pagkain","almusal","hapunan","tanghalian","keyk","handaan","mesa","kape","sopas","adobo","meryenda","ulat","pulong","sinigang","pansit","biyahe","bagahe","order"] }),  v("sukat", { inf: "magsukat", comp: "nagsukat", prog: "nagsusukat", cont: "magsusukat", imp: "magsukat" },
    { base: "try on", s: "tries on", ing: "trying on", past: "tried on" }, { obj: ["thing"] , objIds: ["damit","sapatos","bestida","palda","pantalon","sumbrero","tsinelas","medyas","dyaket","kamiseta","singsing","relo"] }),  v("ipon", { inf: "mag-ipon", comp: "nag-ipon", prog: "nag-iipon", cont: "mag-iipon", imp: "mag-ipon" },
    { base: "save up", s: "saves up", ing: "saving up", past: "saved up" }, { obj: ["thing"] , objIds: ["pera","barya","piso","sukli","ipon","gastos","buwis","kita"] }),];


// ------------------------------------------------------- verb semantics (L14–L17)

/**
 * Where each verb can sensibly happen. "any" means every theme place; a list
 * names the only places the verb takes (you sleep in a room or a hotel, not at
 * the market); a verb missing here takes no place adjunct. The context
 * intersects this with the unit's theme places, so a sentence only gets a
 * place when the pairing is one a speaker would say (L16).
 */
const SHOPS = ["palengke", "tindahan", "puwesto", "panaderya", "mall", "sari-sari store", "botika", "karinderya"];
const EATERIES = ["restawran", "karinderya", "kapihan", "panaderya", "handaan"];
const ARRIVALS = [
  "bahay", "opisina", "paaralan", "aklatan", "ospital", "klinika", "munisipyo", "bangko", "koreo", "terminal",
  "estasyon", "paliparan", "hotel", "simbahan", "kapilya", "sinehan", "pulong", "plaza", "parke", "bayan",
  "lungsod", "probinsya", "isla", "baybayin", "bukid", "barangay", "kanto", "handaan", "presinto",
  ...SHOPS, "restawran", "kapihan",
];
export const VERB_PLACES = {
  punta: "any",
  balik: ARRIVALS,
  dating: ARRIVALS,
  bisita: ARRIVALS.filter((p) => !["terminal", "estasyon", "paliparan", "koreo", "bangko", "pulong", "kanto"].includes(p)),
  uwi: ["probinsya"],
  pasok: ["bahay", "kuwarto", "sala", "kusina", "banyo", "opisina", "paaralan", "silid-aralan", "aklatan", "ospital",
    "klinika", "munisipyo", "bangko", "koreo", "simbahan", "kapilya", "sinehan", "mall", "tindahan", "botika",
    "panaderya", "restawran", "karinderya", "kapihan", "hotel", "presinto"],
  tulog: ["bahay", "kuwarto", "sala", "hotel", "probinsya"],
  higa: ["kuwarto", "sala", "baybayin"],
  ligo: ["banyo", "ilog"],
  bihis: ["kuwarto", "banyo"],
  laba: ["bahay", "bakuran", "ilog", "banyo"],
  walis: ["bahay", "bakuran", "sala", "kusina", "kuwarto", "kalye", "plaza", "opisina", "silid-aralan", "simbahan", "kapilya"],
  plantsa: ["bahay", "kuwarto", "sala"],
  ayos: ["kuwarto", "sala", "bahay", "opisina", "kusina"],
  takbo: ["parke", "plaza", "kalye", "baybayin", "bukid", "bundok", "basketbolan", "korte", "palaruan", "paaralan", "barangay"],
  lakad: ["parke", "plaza", "kalye", "baybayin", "bukid", "bundok", "mall", "palengke", "bayan", "lungsod", "barangay", "eskinita", "tulay", "gubat"],
  upo: ["sala", "simbahan", "kapilya", "parke", "plaza", "restawran", "kapihan", "karinderya", "baybayin", "silid-aralan", "terminal", "estasyon", "sinehan"],
  tayo: ["kanto", "entablado", "plaza", "kalye", "terminal", "estasyon", "silid-aralan", "korte"],
  kanta: ["entablado", "simbahan", "kapilya", "handaan", "plaza", "bahay", "sala", "banyo", "paaralan", "kapihan"],
  sayaw: ["entablado", "plaza", "handaan", "bahay", "sala", "basketbolan", "paaralan", "parke", "korte"],
  aral: ["paaralan", "silid-aralan", "aklatan", "bahay", "kuwarto", "lungsod", "probinsya", "kapihan", "sala"],
  trabaho: ["opisina", "bukid", "palengke", "tindahan", "restawran", "hotel", "lungsod", "mall", "bangko", "ospital", "klinika",
    "paaralan", "munisipyo", "terminal", "paliparan", "karinderya", "panaderya", "botika", "koreo", "bayan", "probinsya",
    "kamalig", "puwesto", "kapihan", "sari-sari store", "presinto"],
  laro: ["parke", "plaza", "bakuran", "palaruan", "basketbolan", "korte", "paaralan", "bahay", "sala", "kalye", "baybayin", "eskinita", "bukid"],
  bayad: [...SHOPS, "restawran", "kapihan", "bangko", "munisipyo", "koreo", "ospital", "klinika", "hotel", "terminal", "estasyon", "paliparan", "resepsiyon"],
  salita: ["entablado", "pulong", "simbahan", "plaza", "munisipyo", "paaralan", "silid-aralan"],
  hintay: ["terminal", "estasyon", "paliparan", "kanto", "kalye", "bahay", "ospital", "klinika", "bangko", "munisipyo", "koreo", "plaza",
    "parke", "simbahan", "restawran", "kapihan", "mall", "paaralan", "opisina", "botika", "resepsiyon", "sala", "presinto"],
  tanong: ["munisipyo", "bangko", "koreo", "resepsiyon", "terminal", "estasyon", "paliparan", "hotel", "tindahan", "botika", "klinika",
    "ospital", "opisina", "paaralan", "barangay", "aklatan", "presinto"],
  tulong: ["kusina", "bukid", "simbahan", "kapilya", "palengke", "tindahan", "opisina", "ospital", "klinika", "paaralan", "handaan",
    "bahay", "restawran", "karinderya", "barangay", "munisipyo", "puwesto"],
  turo: ["paaralan", "silid-aralan", "probinsya", "lungsod", "bayan", "aklatan", "simbahan", "barangay"],
  dasal: ["simbahan", "kapilya", "kapilyahan", "bahay", "kuwarto"],
  langoy: ["dagat", "ilog", "talon", "lawa"],
  sayang: ["handaan", "plaza", "parke", "baybayin", "mall", "probinsya", "isla", "dagat", "bayan"],
  akyat: ["bundok", "bulkan"],
  // transitive verbs: where the action on the object happens
  kain: [...EATERIES, "bahay", "sala", "kusina", "hardin", "bakuran", "parke", "plaza", "baybayin", "probinsya", "isla", "mall",
    "bayan", "paaralan", "opisina", "bukid", "hotel", "terminal", "paliparan"],
  inom: [...EATERIES, "bahay", "sala", "kusina", "hardin", "bakuran", "parke", "plaza", "baybayin", "probinsya", "mall",
    "opisina", "hotel", "tindahan", "kanto", "sari-sari store"],
  bili: [...SHOPS, "restawran", "kapihan", "bayan", "lungsod", "terminal", "estasyon", "paliparan", "hotel", "probinsya", "isla", "plaza", "kanto"],
  luto: ["kusina", "bahay", "karinderya", "restawran", "handaan", "bakuran", "bukid", "baybayin"],
  basa: ["aklatan", "bahay", "kuwarto", "sala", "silid-aralan", "paaralan", "opisina", "parke", "kapihan", "simbahan", "kapilya", "terminal", "hardin"],
  sulat: ["aklatan", "bahay", "kuwarto", "silid-aralan", "paaralan", "opisina", "kapihan", "sala"],
  kuha: ["kusina", "tindahan", "bangko", "aklatan", "botika", "opisina", "bahay", "kuwarto", "palengke", "koreo", "munisipyo", "klinika"],
  hanap: "any",
  panood: ["sinehan", "bahay", "sala", "plaza", "korte", "basketbolan", "palaruan", "kapihan", "mall", "parke", "simbahan"],
  gawa: ["kusina", "bahay", "opisina", "paaralan", "silid-aralan", "aklatan", "sala", "kuwarto"],
  bukas: ["bahay", "kuwarto", "sala", "kusina", "opisina", "tindahan", "silid-aralan", "banyo"],
  sara: ["bahay", "kuwarto", "sala", "kusina", "opisina", "tindahan", "silid-aralan", "banyo"],
  hiram: ["aklatan", "opisina", "paaralan", "bangko", "barangay"],
  hugas: ["kusina", "banyo", "ilog", "bahay"],
  pili: [...SHOPS, "restawran", "kapihan"],
  tanim: ["bukid", "hardin", "bakuran", "bundok", "probinsya"],
  ani: ["bukid", "hardin", "bakuran", "probinsya"],
  benta: [...SHOPS, "kanto", "kalye", "plaza", "terminal", "estasyon", "baybayin", "paaralan", "bayan"],
  handa: ["kusina", "bahay", "opisina", "restawran", "karinderya", "sala", "handaan"],
  sukat: ["tindahan", "mall", "kuwarto", "bahay", "palengke"],
  ipon: ["bangko"],
  linis: ["bahay", "kuwarto", "sala", "kusina", "banyo", "bakuran", "opisina", "paaralan", "silid-aralan", "simbahan", "kapilya",
    "restawran", "tindahan", "klinika", "ospital", "kalye", "plaza", "hardin"],
  dala: ["bahay", "opisina", "paaralan", "ospital", "klinika", "munisipyo", "koreo", "tindahan", "restawran", "hotel", "simbahan",
    "bangko", "barangay", "terminal", "handaan", "probinsya", "presinto"],
  hatid: ["bahay", "opisina", "paaralan", "ospital", "klinika", "munisipyo", "koreo", "tindahan", "restawran", "hotel", "simbahan",
    "bangko", "barangay", "terminal", "karinderya", "panaderya", "palengke", "presinto"],
};

/** English that changes when a place is attached (L17): "went into the office", not "went in into" */
const VERB_EXTRAS = {
  pasok: { enLoc: { base: "go into", s: "goes into", ing: "going into", past: "went into" } },
  // "Naghahanap ako ng lababo tuwing Lunes" is not a habit anyone has
  hanap: { habit: false },
  pili: { habit: false },
  sukat: { habit: false },
  sakit: { habit: false },
  hiram: { habit: false },
  // cook food that gets cooked, clean things that get cleaned (L15)
  luto: {
    objIds: ["kanin", "isda", "karne", "manok", "baboy", "baka", "itlog", "adobo", "sinigang", "pansit", "lugaw", "sopas", "sabaw",
      "gulay", "sinangag", "tuyo", "tapa", "longganisa", "champorado", "almusal", "hapunan", "tanghalian", "meryenda", "talong",
      "kalabasa", "repolyo", "sitaw", "ampalaya", "malunggay", "mais", "kangkong", "patatas", "karot", "hipon", "alimango",
      "pusit", "tahong", "puto", "bibingka", "kakanin", "tinola", "kare-kare", "nilaga", "turon", "bigas"],
  },
  linis: {
    objIds: ["mesa", "silya", "kama", "aparador", "sopa", "istante", "bintana", "pinto", "kotse", "bisikleta", "motorsiklo",
      "plato", "pinggan", "baso", "tasa", "kaldero", "kawali", "kalan", "lababo", "mangkok", "salamin", "sapatos", "bag",
      "altar", "pisara", "kompyuter", "selpon", "bangka", "isda", "hurno", "repridyereytor", "timba", "alpombra", "kurtina",
      "tsinelas", "bentilador", "aircon", "laptop", "hawla"],
  },
  ipon: { objIds: ["pera", "barya", "piso", "sukli"] },
};

for (const verb of VERBS) {
  verb.loc = VERB_PLACES[verb.id] ?? false;
  Object.assign(verb, VERB_EXTRAS[verb.id] ?? {});
}

/**
 * Verb sets for frames with their own semantics: what someone "knows how" to
 * do is a skill (marunong magluto, not marunong kumain); what someone "can"
 * do is an ability or means (kaya kong tumakbo, kaya kong bumili ng kotse);
 * nobody wants to get sick, and nobody is ordered to arrive (L23 family).
 */
export const VERB_SETS = {
  skill: ["luto", "langoy", "sayaw", "kanta", "basa", "sulat", "laro", "gawa", "ayos", "plantsa", "tanim", "bilang", "turo", "laba", "maneho", "bisikleta"],
  ability: ["takbo", "lakad", "langoy", "akyat", "luto", "gawa", "ayos", "basa", "sulat", "dala", "bili", "bayad", "hintay",
    "laba", "linis", "plantsa", "hugas", "tanim", "ani", "kanta", "sayaw", "turo", "tulong", "maneho", "trabaho"],
  notWanted: ["sakit", "iyak", "dating", "simula"],
  notCommanded: ["dating", "simula", "sakit", "iyak", "gising", "tira", "yakap", "baba"],
  notForbidden: ["dating", "simula", "gising", "tira", "yakap", "baba", "ngiti", "tulong"],
};

export const VERB = Object.fromEntries(VERBS.map((x) => [x.id, x]));
/** verbs that can take a direct object of some category */
export const TRANSITIVE = VERBS.filter((x) => x.obj);
/** verbs with a full object-focus paradigm */
export const OBJECT_FOCUS = VERBS.filter((x) => x.o);
/** verbs that read naturally with "sa <place>" */
export const MOTION = VERBS.filter((x) => x.loc);

// ----------------------------------------------------------------- adjectives

const a = (tl, en, opts = {}) => ({ tl, en, fits: ["thing"], ...opts });

export const ADJECTIVES = [
  a("masarap", "delicious", { fits: ["food", "drink"] }),
  a("matamis", "sweet", { fits: ["food", "drink"] }),
  a("maalat", "salty", { fits: ["food"] }),
  a("maasim", "sour", { fits: ["food"] }),
  a("maanghang", "spicy", { fits: ["food"] }),
  a("mapait", "bitter", { fits: ["food", "drink"] }),
  a("sariwa", "fresh", { fits: ["food"] }),
  a("mainit", "hot", { fits: ["food", "drink", "thing", "place", "abstract"] }),
  a("malamig", "cold", { fits: ["food", "drink", "thing", "place", "abstract"] }),
  a("malaki", "big", { fits: ["thing", "place", "animal", "person", "food"] }),
  a("maliit", "small", { fits: ["thing", "place", "animal", "person", "food"] }),
  a("mahaba", "long", { fits: ["thing", "bodypart"] }),
  a("maikli", "short", { fits: ["thing", "bodypart"] }),
  a("mataas", "tall", { fits: ["thing", "place", "person"] }),
  a("mababa", "low", { fits: ["thing", "place"] }),
  a("mabigat", "heavy", { fits: ["thing"] }),
  a("magaan", "light", { fits: ["thing"] }),
  a("maganda", "beautiful", { fits: ["thing", "place", "person", "abstract"] }),
  a("pangit", "ugly", { fits: ["thing", "place"] }),
  a("mabait", "kind", { fits: ["person", "animal"] }),
  a("masama", "bad", { fits: ["abstract", "person"] }),
  a("mabuti", "good", { fits: ["abstract", "person"] }),
  a("masaya", "happy", { fits: ["person", "abstract"] }),
  a("malungkot", "sad", { fits: ["person", "abstract"] }),
  a("mahal", "expensive", { fits: ["thing", "food", "drink"], root: "mahal" }),
  a("mura", "cheap", { fits: ["thing", "food", "drink"] }),
  a("bago", "new", { fits: ["thing", "place"] }),
  a("luma", "old", { fits: ["thing", "place"] }),
  a("matanda", "old", { fits: ["person", "animal"] }),
  a("bata", "young", { fits: ["person", "animal"] }),
  a("mabilis", "fast", { fits: ["thing", "person", "animal"] }),
  a("mabagal", "slow", { fits: ["thing", "person", "animal"] }),
  a("malinis", "clean", { fits: ["thing", "place"] }),
  a("marumi", "dirty", { fits: ["thing", "place"], root: "dumi" }),
  a("maingay", "noisy", { fits: ["place", "person", "animal"] }),
  a("tahimik", "quiet", { fits: ["place", "person"] }),
  a("madali", "easy", { fits: ["abstract"] }),
  a("mahirap", "difficult", { fits: ["abstract"] }),
  a("mayaman", "rich", { fits: ["person"] }),
  a("matalino", "smart", { fits: ["person", "animal"] }),
  a("tamad", "lazy", { fits: ["person"] }),
  a("masipag", "hardworking", { fits: ["person"] }),
  a("malapit", "near", { fits: ["place"] }),
  a("malayo", "far", { fits: ["place"] }),
  a("maputi", "white", { fits: ["thing", "animal"] }),
  a("maitim", "dark", { fits: ["thing", "animal"] }),
  a("makulay", "colorful", { fits: ["thing", "place"], exclaim: false }),
  a("matigas", "hard", { fits: ["thing", "food"] }),
  a("malambot", "soft", { fits: ["thing", "food"] }),
  a("basa", "wet", { fits: ["thing", "place"] }),
  a("tuyo", "dry", { fits: ["thing", "place"] }),
  a("sira", "broken", { fits: ["thing"], exclaim: false, compare: false }),
  a("mahangin", "windy", { fits: ["place", "abstract"], exclaim: false }),
  a("maulan", "rainy", { fits: ["abstract"], exclaim: false }),
  a("maaraw", "sunny", { fits: ["abstract"], exclaim: false }),
  a("malakas", "strong", { fits: ["person", "animal", "abstract"] }),
  a("mahina", "weak", { fits: ["person", "animal", "abstract"] }),
  a("matapang", "brave", { fits: ["person", "animal"] }),
  a("maingat", "careful", { fits: ["person"] }),
  a("magulo", "messy", { fits: ["place", "thing"] }),
  a("maayos", "orderly", { fits: ["place", "thing"] }),
  a("sikat", "famous", { fits: ["person", "place"] }),
  a("abala", "busy", { fits: ["person", "place"] }),
  a("libre", "free", { fits: ["thing", "abstract"], exclaim: false, compare: false }),
  a("makapal", "thick", { fits: ["thing"] }),
  a("manipis", "thin", { fits: ["thing"] }),
  a("malusog", "healthy", { fits: ["person", "animal"] }),
  a("masustansiya", "nutritious", { fits: ["food"], exclaim: false }),
  a("magulang", "mature", { fits: ["food"], nounIds: ["niyog", "mais"], exclaim: false }),
  a("hinog", "ripe", { fits: ["food"], nounIds: ["mangga", "saging", "papaya", "pakwan", "bayabas", "pinya", "lansones", "atis", "abokado", "kamatis"] }),
];


/**
 * Which "thing" nouns a physical adjective can describe. The `fits`
 * categories alone paired "soft scale", "long medal", "tall ball" and "cold
 * list"; for things, these adjectives now take only nouns they are true of.
 */
const THINGS_FOR = {
  mainit: ["kalan", "hurno", "plantsa", "kawali", "kaldero", "tasa", "mangkok", "kumot", "dyaket", "buhangin", "bubong", "sahig", "kape", "sabaw"],
  malamig: ["yelo", "repridyereytor", "baso", "bote", "tubig", "sahig", "bato", "aircon", "bentilador", "mangkok"],
  mahaba: ["listahan", "lapis", "kurtina", "pantalon", "palda", "bestida", "sinturon", "kuwintas", "hagdan", "mesa", "sopa", "lambat",
    "kuwento", "tula", "pelikula", "kanta", "ulat", "kontrata", "sulat", "mensahe", "bus", "tren", "barko", "kable", "pila", "bangka"],
  maikli: ["listahan", "lapis", "kurtina", "pantalon", "palda", "bestida", "sinturon", "kuwintas", "hagdan", "mesa", "sopa",
    "kuwento", "tula", "pelikula", "kanta", "ulat", "sulat", "mensahe", "kable", "pila", "bidyo"],
  mataas: ["istante", "aparador", "puno", "hagdan", "mesa", "silya", "upuan", "bubong", "poste", "gate", "bintana", "presyo", "kabinet"],
  mababa: ["istante", "aparador", "hagdan", "mesa", "silya", "upuan", "bubong", "gate", "bintana", "presyo", "kama", "sopa"],
  mabigat: ["bag", "sako", "bayong", "supot", "libro", "kama", "sopa", "mesa", "silya", "aparador", "istante", "kaldero", "kawali",
    "timba", "bagahe", "kompyuter", "laptop", "telepono", "gitara", "piyano", "tambol", "bisikleta", "motorsiklo", "bato", "kahoy",
    "dyaket", "plantsa", "kamera", "regalo", "parsela", "hurno", "repridyereytor", "kalan", "bote", "lambat", "araro", "baterya"],
  magaan: ["bag", "supot", "bayong", "libro", "silya", "unan", "kumot", "dyaket", "sapatos", "tsinelas", "payong", "bola", "kamera",
    "regalo", "parsela", "laptop", "selpon", "bisikleta", "kuwaderno", "papel", "bentilador", "kahon", "sumbrero", "tuwalya"],
  malambot: ["unan", "kama", "kumot", "sopa", "alpombra", "tuwalya", "sapatos", "tsinelas", "upuan", "damit", "kamiseta", "medyas", "bola", "tinapay", "keso", "mantikilya"],
  matigas: ["kama", "upuan", "silya", "bato", "kahoy", "mesa", "lupa", "sapatos", "unan", "bola", "tinapay", "keso"],
  makapal: ["libro", "papel", "kumot", "damit", "dyaket", "medyas", "kurtina", "tuwalya", "kuwaderno", "unan", "alpombra", "pader", "lambat", "kahoy", "buhok"],
  manipis: ["libro", "papel", "kumot", "damit", "dyaket", "medyas", "kurtina", "tuwalya", "kuwaderno", "unan", "alpombra", "kamiseta", "buhok"],
  maputi: ["damit", "kamiseta", "sapatos", "medyas", "kurtina", "pinto", "plato", "tasa", "bag", "kotse", "tuwalya", "unan", "kumot",
    "papel", "sumbrero", "buhangin", "ulap", "bestida", "palda", "pader", "dyaket"],
  maitim: ["damit", "kamiseta", "sapatos", "medyas", "kurtina", "bag", "kotse", "sumbrero", "payong", "bato", "lupa", "pisara", "ulap", "dyaket", "pantalon", "palda"],
  basa: ["damit", "tuwalya", "basahan", "sahig", "payong", "sapatos", "medyas", "papel", "lupa", "buhangin", "kahoy", "dahon",
    "labada", "kamiseta", "pantalon", "unan", "kumot", "tsinelas", "upuan", "silya", "mesa"],
  tuyo: ["damit", "tuwalya", "basahan", "sahig", "payong", "sapatos", "medyas", "papel", "lupa", "buhangin", "kahoy", "dahon",
    "labada", "kamiseta", "pantalon", "unan", "kumot", "tsinelas", "damo", "palay"],
  magulo: ["mesa", "aparador", "istante", "bag", "buhok", "papeles", "gamit", "kama"],
  maayos: ["mesa", "aparador", "istante", "bag", "buhok", "papeles", "gamit", "kama"],
  mabilis: ["bus", "dyip", "traysikel", "kotse", "motorsiklo", "bangka", "eroplano", "tren", "bisikleta", "taksi", "barko",
    "kompyuter", "laptop", "selpon", "relo", "orasan", "bentilador", "printer"],
  mabagal: ["bus", "dyip", "traysikel", "kotse", "motorsiklo", "bangka", "eroplano", "tren", "bisikleta", "taksi", "barko",
    "kompyuter", "laptop", "selpon", "relo", "orasan", "printer"],
};
/** documents, digital things and nature cannot be bought, pretty or clean in the ordinary sense */
/** which places a weather/height/wetness adjective can describe: no "windy bank" */
const OUTDOORS = ["bundok", "baybayin", "dagat", "bukid", "isla", "plaza", "parke", "kalye", "probinsya", "bayan", "lungsod",
  "tulay", "kanto", "bakuran", "hardin", "gubat", "ilog", "talon", "eskinita", "palaruan", "basketbolan", "kalsada", "bulkan", "lawa"];
const PLACES_FOR = {
  mahangin: OUTDOORS,
  basa: [...OUTDOORS, "banyo", "kusina", "sahig"],
  tuyo: [...OUTDOORS, "banyo", "kusina"],
  mataas: ["bundok", "tulay", "talon", "bulkan", "simbahan", "hotel", "ospital", "mall", "gusali"],
  mababa: ["bundok", "tulay", "bayan", "bukid", "kisame"],
};
const NOT_PHYSICAL_GOODS = ["bato", "dahon", "buhangin", "damo", "mensahe", "email", "password", "text", "sulat", "listahan",
  "resibo", "ulat", "papeles", "porma", "pirma", "imbitasyon", "kuwento", "tula", "awit", "kanta", "tugtog", "himig", "alon",
  "ulap", "basura", "alikabok", "labada", "guhit", "menu", "order", "kilo", "basahan", "tisyu", "ringtone", "app", "bidyo",
  "larawan", "puno", "bulaklak", "bituin", "araw", "buwan", "korales", "bakawan", "lupa", "palay", "binhi", "kahoy"];
const NOT_FOR = {
  mahal: NOT_PHYSICAL_GOODS, mura: NOT_PHYSICAL_GOODS, libre: NOT_PHYSICAL_GOODS.filter((x) => !["app", "kuwento"].includes(x)),
  malinis: NOT_PHYSICAL_GOODS.filter((x) => !["basahan", "lupa", "labada"].includes(x)),
  marumi: NOT_PHYSICAL_GOODS.filter((x) => !["basahan", "labada", "lupa"].includes(x)),
  sira: NOT_PHYSICAL_GOODS,
  bago: ["bato", "dahon", "buhangin", "damo", "alon", "ulap", "bituin", "araw", "buwan", "korales", "bakawan", "lupa", "alikabok", "basura"],
  luma: ["bato", "dahon", "buhangin", "damo", "alon", "ulap", "bituin", "araw", "buwan", "korales", "bakawan", "lupa", "alikabok", "basura", "mensahe", "text", "email"],
  malaki: ["mensahe", "email", "password", "text", "ringtone", "app"],
  maliit: ["mensahe", "email", "password", "text", "ringtone", "app"],
  maganda: ["alikabok", "basura", "password", "kilo", "resibo", "porma", "tisyu"],
  pangit: ["alikabok", "basura", "password", "kilo", "resibo", "porma", "tisyu"],
  makulay: ["alikabok", "basura", "password", "kilo", "resibo", "porma", "tisyu", "text", "mensahe", "email", "bato", "buhangin"],
};
for (const adj of ADJECTIVES) {
  if (THINGS_FOR[adj.tl]) adj.things = THINGS_FOR[adj.tl];
  if (NOT_FOR[adj.tl]) adj.notFor = NOT_FOR[adj.tl];
  if (PLACES_FOR[adj.tl]) adj.places = PLACES_FOR[adj.tl];
}

/** may this adjective describe this noun? (category, then the per-noun limits) */
export function adjectiveFits(adj, noun) {
  const cat = noun.cat ?? noun;
  if (!adj.fits.includes(cat)) return false;
  if (typeof noun === "string") return !adj.nounIds;
  if (adj.nounIds && !adj.nounIds.includes(noun.tl)) return false;
  if (adj.notFor && adj.notFor.includes(noun.tl)) return false;
  if (adj.things && cat === "thing" && !adj.things.includes(noun.tl)) return false;
  if (adj.places && cat === "place" && !adj.places.includes(noun.tl)) return false;
  // salt, oil and garlic are cheap or dear, not delicious or soft
  if (noun.ingredient && !["mahal", "mura", "sariwa"].includes(adj.tl)) return false;
  return true;
}

/** the root of an adjective: masarap -> sarap, marumi -> dumi, mura -> mura */
export function adjectiveRoot(adj) {
  const entry = typeof adj === "string" ? ADJECTIVES.find((x) => x.tl === adj) ?? { tl: adj } : adj;
  if (entry.root) return entry.root;
  return entry.tl.startsWith("ma") ? entry.tl.slice(2) : entry.tl;
}

/** feelings that describe a person and take no ma- prefix rules */
export const STATES = [
  { tl: "gutom", en: "hungry" },
  { tl: "busog", en: "full" },
  { tl: "uhaw", en: "thirsty" },
  { tl: "pagod", en: "tired" },
  { tl: "antok", en: "sleepy" },
  { tl: "galit", en: "angry" },
  { tl: "masaya", en: "happy" },
  { tl: "malungkot", en: "sad" },
  { tl: "takot", en: "scared" },
  { tl: "abala", en: "busy" },
  { tl: "handa", en: "ready" },
  { tl: "excited", en: "excited" },
];

export const COLORS = [
  { tl: "pula", en: "red" },
  { tl: "asul", en: "blue" },
  { tl: "dilaw", en: "yellow" },
  { tl: "berde", en: "green" },
  { tl: "itim", en: "black" },
  { tl: "puti", en: "white" },
  { tl: "kayumanggi", en: "brown" },
  { tl: "kahel", en: "orange" },
  { tl: "lila", en: "purple" },
  { tl: "rosas", en: "pink" },
  { tl: "abo", en: "gray" },
  { tl: "ginto", en: "gold" },
];

// -------------------------------------------------------------------- numbers

export const NUMBERS = [
  { tl: "isa", en: "one", value: 1 },
  { tl: "dalawa", en: "two", value: 2 },
  { tl: "tatlo", en: "three", value: 3 },
  { tl: "apat", en: "four", value: 4 },
  { tl: "lima", en: "five", value: 5 },
  { tl: "anim", en: "six", value: 6 },
  { tl: "pito", en: "seven", value: 7 },
  { tl: "walo", en: "eight", value: 8 },
  { tl: "siyam", en: "nine", value: 9 },
  { tl: "sampu", en: "ten", value: 10 },
  { tl: "labing-isa", en: "eleven", value: 11 },
  { tl: "labindalawa", en: "twelve", value: 12 },
  { tl: "labintatlo", en: "thirteen", value: 13 },
  { tl: "labinlima", en: "fifteen", value: 15 },
  { tl: "dalawampu", en: "twenty", value: 20 },
  { tl: "tatlumpu", en: "thirty", value: 30 },
  { tl: "apatnapu", en: "forty", value: 40 },
  { tl: "limampu", en: "fifty", value: 50 },
  { tl: "isang daan", en: "one hundred", value: 100 },
];

// ---------------------------------------------------------------- time words

/**
 * `aspect` is the verb aspect the phrase forces; `pos` is where it may sit
 * ("final" = after the predicate, "initial" = fronted, which drags the
 * pronoun into a linked form: "Palagi akong ...").
 */
export const TIMES = [
  { tl: "kahapon", en: "yesterday", aspect: "comp", pos: "final" },
  { tl: "kanina", en: "earlier", aspect: "comp", pos: "final" },
  { tl: "kagabi", en: "last night", aspect: "comp", pos: "final" },
  { tl: "noong Lunes", en: "last Monday", aspect: "comp", pos: "final" },
  { tl: "noong isang linggo", en: "last week", aspect: "comp", pos: "final" },
  { tl: "noong isang taon", en: "last year", aspect: "comp", pos: "final", rare: true },
  { tl: "kaninang umaga", en: "this morning", aspect: "comp", pos: "final" },
  { tl: "ngayon", en: "now", aspect: "prog", pos: "final" },
  { tl: "araw-araw", en: "every day", aspect: "prog", pos: "final", habitual: true },
  { tl: "tuwing Lunes", en: "every Monday", aspect: "prog", pos: "final", habitual: true },
  { tl: "tuwing umaga", en: "every morning", aspect: "prog", pos: "final", habitual: true },
  { tl: "tuwing gabi", en: "every night", aspect: "prog", pos: "final", habitual: true },
  { tl: "palagi", en: "always", aspect: "prog", pos: "initial", habitual: true },
  { tl: "madalas", en: "often", aspect: "prog", pos: "initial", habitual: true },
  { tl: "minsan", en: "sometimes", aspect: "prog", pos: "initial", habitual: true },
  { tl: "bukas", en: "tomorrow", aspect: "cont", pos: "final" },
  { tl: "mamaya", en: "later", aspect: "cont", pos: "final" },
  { tl: "mamayang gabi", en: "tonight", aspect: "cont", pos: "final" },
  { tl: "sa Lunes", en: "on Monday", aspect: "cont", pos: "final" },
  { tl: "sa susunod na linggo", en: "next week", aspect: "cont", pos: "final" },
  { tl: "sa isang taon", en: "in a year", aspect: "cont", pos: "final", rare: true },
];

export const DAYS = [
  { tl: "Lunes", en: "Monday" },
  { tl: "Martes", en: "Tuesday" },
  { tl: "Miyerkules", en: "Wednesday" },
  { tl: "Huwebes", en: "Thursday" },
  { tl: "Biyernes", en: "Friday" },
  { tl: "Sabado", en: "Saturday" },
  { tl: "Linggo", en: "Sunday" },
];

/** first names used as dialogue speakers and sentence subjects */
export const NAMES = [
  "Ana", "Ben", "Maria", "Jose", "Lito", "Rosa", "Nena", "Carlo",
  "Divina", "Jun", "Tess", "Rico", "Mila", "Dado", "Luz", "Ramon",
];

// ------------------------------------------------------------------- indexes

export const NOUNS_BY_THEME = NOUNS.reduce((acc, x) => {
  (acc[x.theme] ||= []).push(x);
  return acc;
}, {});

export function nounsFor(theme, cats = null) {
  const pool = NOUNS_BY_THEME[theme] ?? [];
  return cats ? pool.filter((x) => cats.includes(x.cat)) : pool;
}

export function adjectivesFor(cat) {
  return ADJECTIVES.filter((x) => x.fits.includes(cat));
}

/** Semantic restrictions for intangible nouns and fixed furnishings. */
export const NOUN_ACTIONS = {
  "kilo": [],
  // money is counted, carried, saved and handed over — never bought (L15)
  "pera": ["dala", "bigay", "kuha", "hanap", "ipon", "bilang", "lagay", "hiram"],
  "sukli": ["kuha", "bilang", "bigay", "hanap", "ipon"],
  "barya": ["kuha", "bilang", "bigay", "hanap", "ipon", "dala", "lagay"],
  "piso": ["kuha", "bilang", "bigay", "hanap", "ipon", "dala"],
  "basura": ["tapon", "kuha", "dala"],
  "alikabok": [],
  "labada": ["dala", "kuha", "hatid"],
  "resibo": ["kuha", "hanap", "bigay", "dala", "basa"],
  "ulat": ["basa", "sulat", "gawa", "handa", "hanap", "dala", "bigay", "hatid", "kuha"],
  "kontrata": ["basa", "sulat", "gawa", "hanap", "dala", "bigay", "kuha"],
  "pasaporte": ["dala", "hanap", "kuha", "bigay", "lagay"],
  "sulat": ["basa", "sulat", "hanap", "dala", "bigay", "hatid", "kuha"],
  "listahan": ["basa", "sulat", "gawa", "hanap", "dala", "bigay", "kuha"],
  "parsela": ["dala", "hatid", "kuha", "hanap", "bukas", "bigay"],
  "imbitasyon": ["basa", "sulat", "gawa", "dala", "bigay", "hatid", "kuha", "hanap"],
  "medalya": ["kuha", "bigay", "hanap", "dala"],
  "porma": ["kuha", "hanap", "dala", "bigay"],
  "papeles": ["dala", "hanap", "kuha", "bigay", "handa", "basa", "hatid"],
  "menu": ["basa", "hanap", "kuha", "dala", "bigay"],
  "guhit": ["gawa", "hanap", "bigay", "dala"],
  "larawan": ["kuha", "hanap", "dala", "bigay", "pili"],
  "gamit": ["dala", "hanap", "kuha", "tapon", "lagay"],
  "yelo": ["bili", "kuha", "lagay", "dala", "benta"],
  "bato": ["kuha", "hanap", "dala", "tapon"],
  "dahon": ["kuha", "tapon", "hanap"],
  "buhangin": ["kuha", "dala"],
  "damo": ["tapon", "tanim"],
  "kalamansi": ["bili", "kuha", "dala", "benta", "pili", "hanap", "lagay"],
  // seasonings and fats go into food; nobody eats a plate of salt (L15)
  "asin": ["bili", "dala", "lagay", "kuha", "hanap", "benta"],
  "asukal": ["bili", "dala", "lagay", "kuha", "hanap", "benta"],
  "mantika": ["bili", "dala", "lagay", "kuha", "hanap", "benta"],
  "mantikilya": ["bili", "dala", "lagay", "kuha", "hanap", "benta"],
  "palaman": ["bili", "dala", "lagay", "kuha", "hanap", "benta", "gawa"],
  "bawang": ["bili", "dala", "lagay", "kuha", "hanap", "benta", "tanim"],
  "luya": ["bili", "dala", "lagay", "kuha", "hanap", "benta", "tanim"],
  "altar": [
    "linis"
  ],
  "awit": [
    "basa",
    "hanap",
    "pili"
  ],
  "kanta": [
    "hanap",
    "pili"
  ],
  "kuwento": [
    "basa",
    "sulat",
    "hanap",
    "pili"
  ],
  "tula": [
    "basa",
    "sulat",
    "hanap",
    "pili"
  ],
  "password": [
    "hanap",
    "pili",
    "kuha"
  ],
  "email": [
    "basa",
    "sulat",
    "hanap"
  ],
  "mensahe": [
    "basa",
    "sulat",
    "hanap"
  ],
  "text": [
    "basa",
    "sulat",
    "hanap"
  ],
  "pirma": [
    "hanap",
    "kuha"
  ],
  "resipe": [
    "basa",
    "sulat",
    "hanap",
    "pili"
  ],
  "order": [
    "kuha",
    "hanap",
    "handa",
    "hatid"
  ],
  "ringtone": [
    "hanap",
    "pili",
    "bili"
  ]
};
