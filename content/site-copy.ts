import type { Locale } from "./locales";

/**
 * The complete bilingual copy deck.
 *
 * Arabic is authored first and is canonical: `SiteCopy` is derived from the
 * Arabic object, so the English deck fails type-checking the moment it drifts
 * out of sync. Keep prose here, not in JSX.
 *
 * Nothing in this file may state an unverified fact. Hours, prices, awards and
 * per-branch facilities are deliberately absent — see `docs/research.md`.
 */

export const SERVICE_IDS = [
  "bodybuilding",
  "fitness",
  "strength",
  "cross",
  "women",
  "swimming",
  "boxing",
] as const;

export type ServiceId = (typeof SERVICE_IDS)[number];

export const HERO_CHAPTER_IDS = ["one", "two", "three"] as const;
export type HeroChapterId = (typeof HERO_CHAPTER_IDS)[number];

export const DISCIPLINE_CHAPTER_IDS = ["load", "engine", "craft"] as const;
export type DisciplineChapterId = (typeof DISCIPLINE_CHAPTER_IDS)[number];

/**
 * The two facts annotated onto the hero film.
 *
 * Both are traceable: the founding year comes from the gym's own public
 * material, and the branch count describes this directory rather than the
 * business — which is why its label says so out loud. No social-media
 * follower count is stated anywhere on the site.
 */
export const HERO_FACT_IDS = ["founded", "branches"] as const;
export type HeroFactId = (typeof HERO_FACT_IDS)[number];

const ar = {
  meta: {
    title: "غيث جم كروب — سلسلة نوادي رياضية في بغداد",
    description:
      "غيث جم كروب: سلسلة نوادي رياضية في بغداد منذ ٢٠٠٢. أجهزة حديثة، مدربون محترفون، تدريب رجالي ونسائي، وفروع في زيونة والكرادة وشارع فلسطين والبنوك.",
    ogAlt: "صالة تدريب معتمة بإضاءة صفراء — غيث جم كروب",
  },

  brand: {
    name: "غيث جم كروب",
    nameLatin: "GHAITH",
    descriptor: "للياقة البدنية وكمال الأجسام",
    wordmarkAria: "غيث جم كروب — الصفحة الرئيسية",
    logoSlotNote: "مساحة محجوزة لشعار النادي الرسمي",
  },

  nav: {
    experience: "التجربة",
    training: "التدريب",
    branches: "الفروع",
    contact: "اتصل بنا",
    openMenu: "افتح القائمة",
    closeMenu: "أغلق القائمة",
    menuLabel: "القائمة الرئيسية",
    primaryNavLabel: "التنقل الرئيسي",
    skipToContent: "تخطَّ إلى المحتوى",
    callNow: "اتصل الآن",
  },

  language: {
    groupLabel: "اللغة",
    ar: "عربي",
    en: "English",
    switchToEn: "Switch to English",
    switchToAr: "التبديل إلى العربية",
    current: "اللغة الحالية",
  },

  hero: {
    eyebrowSince: "منذ ٢٠٠٢",
    eyebrowPlace: "بغداد، العراق",
    chapters: {
      one: "مو بس",
      two: "تتمرّن.",
      three: "تتغيّر.",
    } as Record<HeroChapterId, string>,
    headlineFull: "مو بس تتمرّن. تتغيّر.",
    ctaBranches: "اختار أقرب فرع",
    ctaWhatsapp: "راسلنا على واتساب",
    scrollHint: "انزل",
    sceneLabel: "المشهد الأول — الدخول",
    posterAlt:
      "ممر صالة تدريب معتمة تصطف على جانبيه أجهزة حديدية سوداء، وضوء أصفر هادئ في نهاية الممر.",
    progressLabel: "تقدّم المشهد",
    facts: {
      label: "باختصار",
      items: {
        founded: { value: "٢٠٠٢", label: "سنة التأسيس" },
        branches: { value: "٥", label: "فروع في هذا الدليل" },
      } as Record<HeroFactId, { value: string; label: string }>,
    },
  },

  services: {
    index: "٠١",
    label: "التدريب",
    title: "تدريب لكل هدف",
    lede: "من أول يوم إلى أول بطولة. اختار المسار اللي يناسبك، والمدرب يبني لك البرنامج عليه.",
    availabilityNote: "متوفر في فروع مختارة",
    availabilityExplainer:
      "مو كل خدمة متوفرة بكل فرع. تأكد من الفرع قبل الزيارة.",
    carouselLabel: "مسارات التدريب",
    items: {
      bodybuilding: {
        name: "كمال الأجسام",
        description:
          "بناء الكتلة والتفاصيل، بإشراف مدربين متمرسين على المنافسات.",
      },
      fitness: {
        name: "اللياقة العامة",
        description:
          "برنامج متوازن للوزن والصحة والطاقة اليومية، مناسب للمبتدئين.",
      },
      strength: {
        name: "القوة والتحمّل",
        description: "رفعات أساسية وتحميل تدريجي مدروس لبناء قوة حقيقية.",
      },
      cross: {
        name: "التدريب المتقاطع",
        description:
          "جلسات عالية الشدة تجمع الحمل والحركة والسرعة في تمرين واحد.",
      },
      women: {
        name: "تدريب نسائي",
        description: "قاعات نسائية بخصوصية تامة وبإشراف نسائي.",
      },
      swimming: {
        name: "السباحة",
        description: "تدريب في الماء لمن يريد لياقة أخف على المفاصل.",
      },
      boxing: {
        name: "الملاكمة والفنون القتالية",
        description:
          "أساسيات الضرب والدفاع عن النفس، من الصفر إلى المستوى المتقدم.",
      },
    } as Record<ServiceId, { name: string; description: string }>,
  },

  story: {
    index: "٠٢",
    label: "الحكاية",
    title: "بدينا سنة ٢٠٠٢، وبقينا",
    slogan: "نحن نصنع الفرق في حياتكم",
    sloganTranslation: "We make the difference in your life",
    paragraphs: [
      "غيث جم كروب انطلق في بغداد سنة ٢٠٠٢، بصالة واحدة وفكرة بسيطة: مكان محترم يتدرب بيه الناس بجدية.",
      "أكثر من عقدين بعدها، صار اسم يعرفه اللاعب المحترف والمشترك الجديد على حد سواء — فروع بمناطق مختلفة، أجهزة تتجدد، ومدربون يبقون مع المشترك لحد ما يوصل.",
      "الحضور مو بس داخل الصالة: بطولات، تحولات، ومجتمع كامل يتابع ويشجّع.",
    ],
    pullQuote: "الفرق مو بالأجهزة بس — بالناس اللي تقف وراك.",
  },

  disciplines: {
    index: "٠٣",
    label: "المسار",
    title: "الجهد له تفاصيل",
    lede: "كل تمرين يبدأ بحركة صغيرة: قرص يستقر بمكانه، نفَس ينتظم، خط يُقطع. هذا هو الجزء اللي ما ينعرض بالصور.",
    chapters: {
      load: {
        title: "الحمل",
        body: "قرص يقفل على البار. تكرار محسوب، وزيادة تدريجية ما تكسر الظهر ولا الحماس.",
      },
      engine: {
        title: "النَفَس",
        body: "من الحبل إلى المضمار إلى المسبح — الشغل اللي يبني قلب ورئة قبل ما يبني عضلة.",
      },
      craft: {
        title: "المهارة",
        body: "قفاز، إيقاع، وتوقيت. الملاكمة والفنون القتالية تعلّمك السيطرة قبل القوة.",
      },
    } as Record<DisciplineChapterId, { title: string; body: string }>,
    sceneLabel: "المشهد الثاني — التفاصيل",
    posterAlt:
      "لقطة قريبة لقرص حديد أسود مثبت على بار فولاذي مخشّن، بإضاءة صفراء خافتة.",
    availabilityOverlay: "متوفر في فروع مختارة",
  },

  directory: {
    index: "٠٤",
    label: "الفروع",
    title: "اختار أقرب فرع",
    lede: "خمسة مواقع مؤكدة على الخارطة ضمن هذا المقترح. اضغط على أي فرع لفتحه في خرائط غوغل.",
    filterLabel: "تصفية الفروع",
    filters: {
      all: "الكل",
      mixed: "رجالي / مشترك",
      women: "نسائي فقط",
    },
    resultsLabel: "عدد الفروع المعروضة",
    listing: {
      "google-listing": "صفحة رسمية على غوغل",
      "map-pin": "موقع على الخارطة",
    },
    category: {
      mixed: "مشترك",
      women: "نسائي فقط",
    },
    openInMaps: "افتح في خرائط غوغل",
    openInMapsAria: "افتح موقع فرع {branch} في خرائط غوغل، يفتح في تبويب جديد",
    confirmHours: "تأكد من أوقات الدوام والمرافق",
    confirmHoursAria: "اتصل بنا للتأكد من أوقات دوام فرع {branch}",
    ratingPrefix: "تقييم غوغل",
    ratingSuffix: "مراجعة",
    ratingSnapshot: "لقطة بتاريخ",
    coordinatesLabel: "الإحداثيات",
    phoneLabel: "هاتف الفرع",
    emptyState: "لا توجد فروع ضمن هذا التصنيف.",
    carouselLabel: "فروع غيث جم كروب",
    /* Carries the honesty that used to live under the old facts strip: the
       five below are the branches confirmed for this proposal, which is not
       the same claim as "these are all the branches". */
    scopeNote:
      "الفروع المعروضة هنا هي المؤكدة ضمن هذا المقترح، وليست بالضرورة كل الفروع العاملة.",
    footnote:
      "أوقات الدوام والمرافق والأسعار تختلف حسب الفرع — تأكد قبل الزيارة.",
  },

  closing: {
    index: "٠٥",
    label: "الخطوة الأولى",
    title: "خطوتك الأولى أقرب مما تتوقع",
    lede: "اتصل، أو راسلنا على واتساب، أو تعال مباشرة لأقرب فرع.",
    sceneLabel: "المشهد الثالث — الانتقال",
    posterAlt:
      "أرضية صالة تدريب معتمة يمر عبرها خط أصفر مرسوم، مع غبار طباشير خفيف في الضوء.",
    ctaCall: "اتصل بنا",
    ctaWhatsapp: "واتساب",
    ctaInstagram: "إنستغرام",
    ctaBranches: "الفروع",
  },

  footer: {
    tagline: "نحن نصنع الفرق في حياتكم",
    phoneLabel: "الهاتف الرئيسي",
    followLabel: "تابعنا",
    allLinks: "كل الروابط",
    navLabel: "روابط الموقع",
    disclaimer:
      "المرافق وأوقات الدوام والأسعار تختلف حسب الفرع. يرجى التأكد من الفرع مباشرة قبل الزيارة.",
    proposalNotice: "هذا الموقع مقترح تصميمي غير رسمي، وليس منصة حجز أو دفع.",
    rights: "غيث جم كروب — بغداد",
  },

  common: {
    newTab: "يفتح في تبويب جديد",
    sectionLabel: "قسم",
    decorativeVideo: "فيديو توضيحي بدون صوت",
    reducedMotionNote: "تم تعطيل الحركة حسب إعدادات جهازك.",
    carouselPrevious: "السابق",
    carouselNext: "التالي",
    /* Names the scrollable track itself, which is focusable so it can be
       scrolled with the arrow keys. */
    carouselTrack: "قائمة قابلة للتمرير أفقياً",
  },
};

/** Structure is derived from the Arabic deck — English must match it exactly. */
export type SiteCopy = typeof ar;

const en: SiteCopy = {
  meta: {
    title: "Ghaith Gym Group — Fitness and bodybuilding across Baghdad",
    description:
      "Ghaith Gym Group: a Baghdad fitness group since 2002. Modern equipment, professional coaching, men's and women's training, with branches in Zayouna, Karrada, Palestine Street and Al-Binouk.",
    ogAlt:
      "A dark training floor lit by a single yellow light — Ghaith Gym Group",
  },

  brand: {
    name: "Ghaith Gym Group",
    nameLatin: "GHAITH",
    descriptor: "for fitness and body building",
    wordmarkAria: "Ghaith Gym Group — home",
    logoSlotNote: "Reserved space for the official gym logo",
  },

  nav: {
    experience: "Experience",
    training: "Training",
    branches: "Branches",
    contact: "Contact",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    menuLabel: "Main menu",
    primaryNavLabel: "Primary navigation",
    skipToContent: "Skip to content",
    callNow: "Call now",
  },

  language: {
    groupLabel: "Language",
    ar: "عربي",
    en: "English",
    switchToEn: "Switch to English",
    switchToAr: "Switch to Arabic",
    current: "Current language",
  },

  hero: {
    eyebrowSince: "SINCE 2002",
    eyebrowPlace: "BAGHDAD, IRAQ",
    chapters: {
      one: "DON'T JUST",
      two: "TRAIN.",
      three: "CHANGE.",
    },
    headlineFull: "DON'T JUST TRAIN. CHANGE.",
    ctaBranches: "Find your nearest branch",
    ctaWhatsapp: "Message us on WhatsApp",
    scrollHint: "Scroll",
    sceneLabel: "Scene 01 — Entering",
    posterAlt:
      "A dark gym aisle lined with black steel equipment, a soft yellow light glowing at the far end.",
    progressLabel: "Scene progress",
    facts: {
      label: "In short",
      items: {
        founded: { value: "2002", label: "Founded" },
        branches: { value: "5", label: "Branches in this directory" },
      },
    },
  },

  services: {
    index: "01",
    label: "Training",
    title: "Training for every goal",
    lede: "From day one to your first competition. Choose the track that fits, and a coach builds the programme around it.",
    availabilityNote: "Available at selected branches",
    availabilityExplainer:
      "Not every service is offered at every branch. Confirm with the branch before you visit.",
    carouselLabel: "Training tracks",
    items: {
      bodybuilding: {
        name: "Bodybuilding",
        description:
          "Mass and detail work, guided by coaches with competition experience.",
      },
      fitness: {
        name: "General fitness",
        description:
          "A balanced programme for weight, health and everyday energy — beginners welcome.",
      },
      strength: {
        name: "Strength & conditioning",
        description:
          "Core lifts and measured progressive loading that builds real strength.",
      },
      cross: {
        name: "Cross-training",
        description:
          "High-intensity sessions combining load, movement and speed in one workout.",
      },
      women: {
        name: "Women-only training",
        description:
          "Women-only halls with full privacy and women-led coaching.",
      },
      swimming: {
        name: "Swimming",
        description:
          "Water-based training for anyone who wants conditioning that spares the joints.",
      },
      boxing: {
        name: "Boxing & martial arts",
        description:
          "Striking fundamentals and self-defence, from beginner to advanced.",
      },
    },
  },

  story: {
    index: "02",
    label: "The story",
    title: "We started in 2002, and we stayed",
    slogan: "نحن نصنع الفرق في حياتكم",
    sloganTranslation: "We make the difference in your life",
    paragraphs: [
      "Ghaith Gym Group opened in Baghdad in 2002 with one hall and a simple idea: a serious place for people to train properly.",
      "Two decades on, the name is known to competitive athletes and first-week beginners alike — branches across different districts, equipment that keeps being renewed, and coaches who stay with a member until they get there.",
      "The presence isn't only inside the hall: competitions, transformations, and a whole community watching and pushing.",
    ],
    pullQuote:
      "The difference isn't the equipment — it's the people standing behind you.",
  },

  disciplines: {
    index: "03",
    label: "The work",
    title: "Effort is made of details",
    lede: "Every session starts with something small: a plate settling into place, breathing finding its rhythm, a lane being crossed. This is the part the photos never show.",
    chapters: {
      load: {
        title: "The load",
        body: "A plate locks onto the bar. Counted reps, and progression measured so it breaks neither your back nor your motivation.",
      },
      engine: {
        title: "The engine",
        body: "From the rope to the lane to the pool — the work that builds heart and lungs before it builds muscle.",
      },
      craft: {
        title: "The craft",
        body: "Glove, rhythm, timing. Boxing and martial arts teach control before they teach power.",
      },
    },
    sceneLabel: "Scene 02 — The detail",
    posterAlt:
      "A close-up of a black iron plate seated against a knurled steel barbell under a dim yellow light.",
    availabilityOverlay: "Available at selected branches",
  },

  directory: {
    index: "04",
    label: "Branches",
    title: "Find your nearest branch",
    lede: "Five locations mapped and confirmed for this proposal. Select any branch to open it in Google Maps.",
    filterLabel: "Filter branches",
    filters: {
      all: "All",
      mixed: "Men's / mixed",
      women: "Women only",
    },
    resultsLabel: "Branches shown",
    listing: {
      "google-listing": "Official Google listing",
      "map-pin": "Map pin",
    },
    category: {
      mixed: "Mixed",
      women: "Women only",
    },
    openInMaps: "Open in Google Maps",
    openInMapsAria:
      "Open the {branch} branch location in Google Maps, opens in a new tab",
    confirmHours: "Confirm hours and facilities",
    confirmHoursAria:
      "Call us to confirm opening hours for the {branch} branch",
    ratingPrefix: "Google rating",
    ratingSuffix: "reviews",
    ratingSnapshot: "snapshot taken",
    coordinatesLabel: "Coordinates",
    phoneLabel: "Branch phone",
    emptyState: "No branches match this filter.",
    carouselLabel: "Ghaith Gym Group branches",
    scopeNote:
      "These are the branches confirmed for this proposal — not necessarily every branch in operation.",
    footnote:
      "Opening hours, facilities and prices vary by branch — confirm before you visit.",
  },

  closing: {
    index: "05",
    label: "First step",
    title: "Your first step is closer than you think",
    lede: "Call us, message us on WhatsApp, or just walk into the nearest branch.",
    sceneLabel: "Scene 03 — The transition",
    posterAlt:
      "A dark gym floor crossed by a painted yellow line, with fine chalk dust drifting through the light.",
    ctaCall: "Call us",
    ctaWhatsapp: "WhatsApp",
    ctaInstagram: "Instagram",
    ctaBranches: "Branches",
  },

  footer: {
    tagline: "We make the difference in your life",
    phoneLabel: "Main phone",
    followLabel: "Follow",
    allLinks: "All links",
    navLabel: "Site links",
    disclaimer:
      "Facilities, opening hours and prices vary by branch. Please confirm directly with the branch before visiting.",
    proposalNotice:
      "This site is an unofficial design proposal. It is not a booking or payment platform.",
    rights: "Ghaith Gym Group — Baghdad",
  },

  common: {
    newTab: "opens in a new tab",
    sectionLabel: "Section",
    decorativeVideo: "Silent illustrative video",
    reducedMotionNote:
      "Motion has been disabled to match your device settings.",
    carouselPrevious: "Previous",
    carouselNext: "Next",
    carouselTrack: "Horizontally scrollable list",
  },
};

const decks: Record<Locale, SiteCopy> = { ar, en };

export function getCopy(locale: Locale): SiteCopy {
  return decks[locale];
}

/** Fills `{branch}`-style placeholders in accessible label templates. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? values[key] : match,
  );
}

/**
 * The entry layer's strings.
 *
 * Deliberately not part of either locale deck. The language selector is shown
 * *before* a language exists: it addresses someone who has not told us which
 * one they read yet, so it speaks both at once and cannot be resolved through
 * `getCopy`. Everything here is paired rather than translated.
 */
export const ENTRY_COPY = {
  /** Names the dialog for assistive technology, in both languages. */
  dialogLabel: "اختر اللغة — Choose your language",
  heading: { ar: "اختر اللغة", en: "Choose your language" },
  /** Each button is labelled in the language it selects, never translated. */
  language: { ar: "العربية", en: "English" },
  preparing: { ar: "نحضّر التجربة…", en: "Preparing the experience…" },
  /* Shown while the controls exist but their handlers do not yet. */
  oneMoment: { ar: "لحظة واحدة…", en: "One moment…" },
  skip: { ar: "الدخول بدون فيديو", en: "Enter without videos" },
  retry: { ar: "إعادة المحاولة", en: "Retry" },
  failed: { ar: "تعذّر تحميل الفيديو", en: "The videos could not be loaded" },
} as const;
