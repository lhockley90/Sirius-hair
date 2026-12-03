// Page content for the Sirius Hair site. Words here are what Google, Gemini and ChatGPT read.

export const FAMILIES = [
  ["all", "All"],
  ["blonde", "Blonde"],
  ["ash", "Ash and mushroom"],
  ["brunette", "Brunette"],
  ["copper", "Copper"],
  ["creative", "Creative colour"],
];

// Gallery: Gemma's own client work from @siriushair. h = image height (all 438px wide).
export const GALLERY = [
  { f: "creamy-blonde-waves", label: "Creamy blonde waves", fam: "blonde" },
  { f: "copper-waves", label: "Rich copper", fam: "copper", h: 430 },
  { f: "pearl-bob", label: "Pearl blonde bob", fam: "blonde" },
  { f: "dark-brunette", label: "Soft black with melted ends", fam: "brunette" },
  { f: "champagne-blonde", label: "Champagne blonde", fam: "blonde" },
  { f: "silver-two-tone", label: "Silver and black two-tone", fam: "creative" },
  { f: "brunette-waves", label: "Glossy brunette waves", fam: "brunette" },
  { f: "platinum-sleek", label: "Sleek platinum", fam: "blonde" },
  { f: "copper-gold", label: "Golden copper waves", fam: "copper" },
  { f: "mushroom-balayage", label: "Mushroom balayage", fam: "ash" },
  { f: "highlighted-sleek", label: "Sleek ribbon highlights", fam: "brunette" },
  { f: "honey-melt", label: "Honey root melt", fam: "blonde" },
  { f: "platinum-underlights", label: "Platinum with black underlights", fam: "creative" },
  { f: "ash-waves", label: "Ash blonde waves", fam: "ash" },
  { f: "brunette-sleek", label: "Sleek bronde", fam: "brunette" },
  { f: "ash-bob", label: "Ash bob with soft layers", fam: "ash" },
  { f: "platinum-waves", label: "Icy platinum waves", fam: "blonde", h: 430 },
  { f: "brunette-melt", label: "Chocolate to caramel melt", fam: "brunette", h: 430 },
  { f: "ash-blonde", label: "Smoky ash blonde", fam: "ash" },
  { f: "golden-waves", label: "Golden beige waves", fam: "blonde" },
];

export const HERO_SWATCHES = ["creamy-blonde-waves", "copper-waves", "pearl-bob", "dark-brunette", "champagne-blonde", "silver-two-tone"];

const PATCH_FAQ = {
  q: "Do I need a patch test before colour?",
  a: "Yes. If you're new, or it's been a while since your last colour with Gemma, you'll need a quick skin test at least 48 hours before any colour service. It takes a couple of minutes, and the online diary only offers new colour clients times from three days ahead to allow for it.",
};

export const HOME_FAQ = [
  { q: "How do I book with Sirius Hair?", a: "Choose a service and a free time in the booking section and you're booked straight into Gemma's diary, with a confirmation by text or email. Hair extensions and colour correction start with a consultation so Gemma can plan the work and give you an exact price." },
  { q: "Do I need a consultation first?", a: "For hair extensions, colour correction and big colour changes, yes. Gemma checks your hair, matches colour and gives you an accurate quote. Add photos of your hair now and the look you want when you book." },
  PATCH_FAQ,
  { q: "What is Airtouch balayage?", a: "Airtouch is a lightening technique where a blow-dryer separates the finer hairs before colour goes on. Those stay as your root shade, so the blonde blends with no harsh line and grows out softly for months." },
  { q: "How does Sirius Stars work?", a: "Every completed visit earns you a star. Collect six and you get a reward on your next appointment. Share your personal code with friends and you get bonus stars when they come in for the first time. Your card link shows your stars and lets you rebook in seconds." },
  { q: "Can I cancel or move my appointment?", a: "Yes. Use the card link in your confirmation to cancel up to 24 hours before, then pick a new time. Inside 24 hours, message Gemma directly." },
  { q: "Where is Sirius Hair?", a: "Sirius Hair is at 9 Arbour View Court, Northampton NN3 8AR, in the east of the town. Clients come from across Northampton including Weston Favell, Abington, Lings, Ecton Brook, Billing and Moulton." },
];

export const PAGES = [
  {
    slug: "hair-extensions-northampton",
    service: "extensions-consultation",
    priceSlug: "hair-extensions",
    serviceName: "Hair extensions",
    title: "Hair Extensions in Northampton | Sirius Hair, NN3",
    desc: "Hair extensions in Northampton by Gemma at Sirius Hair. Colour-matched length and volume, the right method for your hair, and maintenance that keeps them looking perfect.",
    h1: "Hair extensions in Northampton",
    lede: "Length, volume and thickness that blend so well nobody can tell where your hair ends. Gemma is a hair extensionist who colour-matches every set and chooses the method that suits your hair, budget and lifestyle.",
    cta: "Book an extensions consultation",
    images: ["platinum-waves", "golden-waves", "brunette-waves"],
    sections: [
      ["Start with a consultation", "<p>Every extensions client starts with a consultation. Gemma checks the condition and density of your own hair, matches colour (often blending two or three shades for a natural finish) and talks you through length, cost and upkeep. You leave with a clear quote and a plan.</p>"],
      ["The right method for your hair", "<p>There's no single best type of extension. Fine hair needs a lighter attachment than thick hair, and how often you can come back for maintenance matters too. Gemma recommends what suits you and explains the pros and cons honestly, including when extensions aren't the right choice.</p>"],
      ["Looking after your extensions", "<ul><li>Brush gently from the ends up, holding the hair near the root.</li><li>Use a sulphate-free shampoo and keep conditioner away from the attachments.</li><li>Dry the roots fully after washing and sleep with your hair in a loose plait.</li><li>Book maintenance when Gemma advises, usually every six to ten weeks.</li></ul>"],
      ["Pair them with colour", "<p>Many clients add a toner, highlights or Airtouch so their own hair and the extensions blend perfectly. Gemma can plan colour and extensions together at your consultation.</p>"],
    ],
    faq: [
      { q: "How much do hair extensions cost in Northampton?", a: "It depends on length, how much hair you need and the method. The price guide shows starting prices, and you get an exact quote at your consultation before anything is booked." },
      { q: "How long do hair extensions last?", a: "The hair can last several months to a year with good care. Most methods need a maintenance appointment every six to ten weeks to move them up as your own hair grows." },
      { q: "Will extensions damage my hair?", a: "Fitted and maintained properly, extensions shouldn't damage your hair. Gemma checks your hair's condition first and will tell you if a method isn't right for you." },
      { q: "Can you match extensions to my colour?", a: "Yes. Gemma colour-matches at your consultation and can blend several shades. If you're changing your colour too, she plans both together." },
    ],
  },
  {
    slug: "colour-correction-northampton",
    service: "consultation",
    priceSlug: "colour-correction",
    serviceName: "Colour correction",
    title: "Colour Correction in Northampton | Sirius Hair",
    desc: "Colour correction in Northampton by Gemma at Sirius Hair. Fixing brassy, patchy, banded or box-dyed hair safely, in planned stages. Send photos and book a consultation.",
    h1: "Colour correction in Northampton",
    lede: "Brassy, patchy, banded, too dark or just not what you asked for? Gemma fixes colour that's gone wrong, safely and honestly, with a plan built around the health of your hair.",
    cta: "Book a colour consultation",
    images: ["mushroom-balayage", "ash-blonde", "honey-melt"],
    sections: [
      ["What colour correction can fix", "<ul><li>Orange or brassy tones after lightening</li><li>Banding and stripes from overlapping colour</li><li>Box dye that's too dark or uneven</li><li>Going from dark to blonde, or from blonde back to brunette</li><li>Patchy roots and lengths that don't match</li></ul>"],
      ["Why it starts with a consultation", "<p>Correcting colour depends on what's already in your hair. Gemma asks about your colour history, strand tests where needed and explains what's achievable in one visit and what needs stages. You get a quote before you commit.</p>"],
      ["Protecting your hair", "<p>Gemma always chooses the healthiest route over the fastest, using bond repair during lightening where it helps. Sometimes that means two appointments instead of one, and she'll tell you upfront.</p>"],
      ["Before you book", "<p>You'll need a skin test at least 48 hours before colour. Be ready to share everything that's been on your hair in the last couple of years, including box dye, henna and keratin treatments. Photos in daylight help a lot, and you can add them when you book.</p>"],
    ],
    faq: [
      { q: "How much does colour correction cost?", a: "Every correction is different, so it's quoted after a consultation. You'll know the price before anything is booked." },
      { q: "Can you fix box dye?", a: "Usually, yes. Box dye can take longer to lift and sometimes needs more than one session. Gemma will explain what's realistic for your hair." },
      { q: "How long does colour correction take?", a: "Most corrections take four hours or more. Bigger changes may be split into two visits to keep your hair healthy." },
      PATCH_FAQ,
    ],
  },
  {
    slug: "airtouch-balayage-northampton",
    service: "airtouch",
    priceSlug: "airtouch",
    serviceName: "Airtouch balayage",
    title: "Airtouch Balayage in Northampton | Sirius Hair",
    desc: "Airtouch balayage in Northampton by Gemma at Sirius Hair: the softest, most blended blonde with a seamless root that grows out beautifully. Book online in seconds.",
    h1: "Airtouch balayage in Northampton",
    lede: "The softest way to go blonde. Airtouch uses a blow-dryer to lift away the finer hairs before lightening, so the colour melts into your root with no stripes and no harsh line as it grows.",
    cta: "Book Airtouch",
    images: ["creamy-blonde-waves", "champagne-blonde", "ash-waves"],
    sections: [
      ["How Airtouch works", "<p>Gemma takes each section of hair and uses a blow-dryer to separate the shorter, finer hairs. Those stay as your natural root shade while the longer hairs are lightened. The result is a diffused, natural-looking blend with brightness exactly where you want it.</p>"],
      ["Who it suits", "<ul><li>You want a brighter blonde without a solid regrowth line</li><li>You'd rather visit every few months than every few weeks</li><li>You're growing out highlights or a solid colour</li><li>You want a lived-in, expensive-looking finish</li></ul>"],
      ["What to expect", "<p>Airtouch is detailed work, so allow around four to five hours. Your appointment includes toning to get the exact shade, and you can add a bond repair treatment to keep lightened hair strong.</p>"],
      ["Keeping it fresh", "<p>Most clients come back for a toner and gloss every six to eight weeks and a full refresh every three to four months. A purple shampoo once a week keeps cool blondes from turning brassy.</p>"],
    ],
    faq: [
      { q: "What's the difference between Airtouch and balayage?", a: "Both create a soft, lived-in blonde. Balayage is hand-painted, while Airtouch uses air to separate the fine hairs before lightening, which gives an even softer, more diffused root." },
      { q: "How long does Airtouch last?", a: "Because the root is so soft, Airtouch grows out well. Many clients go three to four months between full appointments, with a toner in between." },
      { q: "Is Airtouch suitable for dark hair?", a: "Yes. Dark hair can lift to caramel, bronde or blonde with Airtouch. Very dark or previously coloured hair may need a consultation first." },
      PATCH_FAQ,
    ],
  },
  {
    slug: "blonde-specialist-northampton",
    service: "balayage",
    priceSlug: "balayage",
    serviceName: "Blonde hair colour",
    title: "Blonde Hair Specialist in Northampton | Sirius Hair",
    desc: "Blonde specialist in Northampton: balayage, highlights, platinum, toners and bond repair by Gemma at Sirius Hair. Creamy, pearl, champagne or golden, tailored to you.",
    h1: "Blonde specialist in Northampton",
    lede: "Creamy, pearl, champagne, golden or icy platinum. Gemma tailors the shade to your skin tone and keeps your hair in great condition while it gets brighter.",
    cta: "Book blonde colour",
    images: ["platinum-sleek", "golden-waves", "pearl-bob"],
    sections: [
      ["Your blonde options", "<ul><li>Balayage and lived-in blonde: hand-painted brightness with a soft root</li><li>Full or half head highlights for maximum brightness</li><li>Airtouch for the most seamless blend</li><li>Toner and gloss to fix brassiness and boost shine</li><li>Platinum and icy blondes, planned in stages where needed</li></ul>"],
      ["Healthy blonde", "<p>Lightening is where hair health matters most. Gemma uses bond repair during and after lightening where it helps, and tells you honestly how far your hair can go in one session.</p>"],
      ["Finding your shade", "<p>Bring photos of blondes you love, and ones you don't. Gemma looks at your skin tone, eye colour and natural base to find the shade that suits you best.</p>"],
    ],
    faq: [
      { q: "How often should I tone my blonde?", a: "Most blondes benefit from a toner and gloss every six to eight weeks to keep the shade fresh and stop brassiness." },
      { q: "Can I go from dark to blonde in one appointment?", a: "Sometimes, but it's often healthier in stages. Gemma checks your hair and gives you a realistic plan at your consultation." },
      { q: "What's the lowest-maintenance blonde?", a: "Airtouch or a lived-in balayage with a soft root grows out most gracefully, so you can go longer between appointments." },
      PATCH_FAQ,
    ],
  },
];
