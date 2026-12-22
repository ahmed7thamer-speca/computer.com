/**
 * =========================================================================
 * كلية علوم الحاسوب | الجامعة التكنولوجية
 * منصة حجز القاعات والجدول الدراسي — data.js
 * =========================================================================
 * يحتوي على البيانات الأساسية والقيم الافتراضية وشعار الكلية بصيغة SVG
 * وإعدادات المزامنة المحلية ومع Google Sheets.
 */
(function (global) {
  'use strict';

  const COLLEGE_LOGO_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\" class=\"w-full h-full\" role=\"img\" aria-label=\"شعار كلية علوم الحاسوب\">\n  <defs>\n    <linearGradient id=\"uotcsNavy\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#04568a\"/>\n      <stop offset=\"100%\" stop-color=\"#033f66\"/>\n    </linearGradient>\n    <linearGradient id=\"uotcsOrange\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#f5a349\"/>\n      <stop offset=\"100%\" stop-color=\"#d9770f\"/>\n    </linearGradient>\n  </defs>\n  <circle cx=\"60\" cy=\"60\" r=\"56\" fill=\"url(#uotcsNavy)\"/>\n  <circle cx=\"60\" cy=\"60\" r=\"51\" fill=\"none\" stroke=\"url(#uotcsOrange)\" stroke-width=\"3.5\"/>\n  <circle cx=\"60\" cy=\"60\" r=\"45\" fill=\"#ffffff\" fill-opacity=\"0.06\"/>\n  <!-- Stylized Monitor + Code Brackets + Microchip Nodes -->\n  <rect x=\"28\" y=\"34\" width=\"64\" height=\"42\" rx=\"7\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\"4\"/>\n  <path d=\"M47 84h26M60 76v8\" stroke=\"#f08b22\" stroke-width=\"4\" stroke-linecap=\"round\"/>\n  <path d=\"M47 47l-9 8 9 8M73 47l9 8-9 8M64 44l-8 22\" fill=\"none\" stroke=\"#f5a349\" stroke-width=\"3.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n  <circle cx=\"60\" cy=\"18\" r=\"3\" fill=\"#f08b22\"/>\n  <text x=\"60\" y=\"100\" text-anchor=\"middle\" fill=\"#ffffff\" font-family=\"Cairo, Arial, sans-serif\" font-size=\"11\" font-weight=\"800\" letter-spacing=\"1.2\">UOTCS</text>\n</svg>";

  const CONFIG = {
    APP_NAME: 'كلية علوم الحاسوب — منصة حجز القاعات',
    UNIVERSITY: 'الجامعة التكنولوجية',
    COLLEGE: 'كلية علوم الحاسوب',
    ADMIN_CODE: "UOTCS-ADMIN-2026",
    DEFAULT_SHEETS_URL: '',
    TIMEZONE: 'Asia/Baghdad',
    BOOKING_PREFIX: 'UOT-2026-',
    AUTO_CONFIRM_ROLES: ['admin', 'teacher'],
    STORAGE_KEYS: {
      SESSION: 'uotcs_session_v1',
      USERS: 'uotcs_users_v1',
      ROOMS: 'uotcs_rooms_v1',
      TEACHERS: 'uotcs_teachers_v1',
      TIMETABLE: 'uotcs_timetable_v1',
      BOOKINGS: 'uotcs_bookings_v1',
      NOTIFS: 'uotcs_notifications_v1',
      THEME: 'uotcs_theme_v1',
      SETTINGS: 'uotcs_settings_v1',
      LAST_SYNC: 'uotcs_last_sync_v1'
    }
  };

  const ROLE_LABELS = {
    student: 'طالب',
    teacher: 'تدريسي',
    admin: 'مسؤول'
  };

  const STATUS_META = {
    'مؤكد': { cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800', badge: 'bg-emerald-500 text-white' },
    'قيد الانتظار': { cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800', badge: 'bg-amber-500 text-white' },
    'مرفوض': { cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800', badge: 'bg-rose-600 text-white' },
    'ملغي': { cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700', badge: 'bg-slate-500 text-white' },
    'مكتمل': { cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800', badge: 'bg-navy text-white' }
  };

  const DAYS = [
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس"
];

  const PERIODS = [
  {
    "period": 1,
    "label": "الحصة 1",
    "start": "08:30",
    "end": "10:00",
    "shift": "صباحي"
  },
  {
    "period": 2,
    "label": "الحصة 2",
    "start": "10:15",
    "end": "11:45",
    "shift": "صباحي"
  },
  {
    "period": 3,
    "label": "الحصة 3",
    "start": "12:00",
    "end": "13:30",
    "shift": "صباحي"
  },
  {
    "period": 4,
    "label": "الحصة 4",
    "start": "13:45",
    "end": "15:15",
    "shift": "مسائي"
  },
  {
    "period": 5,
    "label": "الحصة 5",
    "start": "15:30",
    "end": "17:00",
    "shift": "مسائي"
  },
  {
    "period": 6,
    "label": "الحصة 6",
    "start": "17:15",
    "end": "18:45",
    "shift": "مسائي"
  }
];

  const DEPARTMENTS = [
  "هندسة البرمجيات",
  "علوم الحاسوب",
  "الأمن السيبراني",
  "الذكاء الاصطناعي",
  "نظم المعلومات",
  "إدارة الشبكات",
  "الوسائط المتعددة"
];

  const STAGES = [
  "المرحلة الأولى",
  "المرحلة الثانية",
  "المرحلة الثالثة",
  "المرحلة الرابعة"
];

  const SHIFTS = [
  "صباحي",
  "مسائي"
];

  const ROOMS = [
  {
    "id": "R01",
    "name": "ق 1",
    "building": "المبنى الرئيسي",
    "floor": "الأرضي",
    "type": "قاعة دراسية",
    "capacity": 60,
    "equipment": "بروجكتر، سبورة ذكية، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R02",
    "name": "ق 2",
    "building": "المبنى الرئيسي",
    "floor": "الأرضي",
    "type": "قاعة دراسية",
    "capacity": 55,
    "equipment": "بروجكتر، سبورة بيضاء، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R03",
    "name": "ق 4",
    "building": "المبنى الرئيسي",
    "floor": "الأول",
    "type": "قاعة دراسية",
    "capacity": 50,
    "equipment": "بروجكتر، نظام صوت، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R04",
    "name": "ق 6",
    "building": "المبنى الرئيسي",
    "floor": "الأول",
    "type": "قاعة دراسية",
    "capacity": 45,
    "equipment": "بروجكتر، سبورة ذكية، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R05",
    "name": "ق 8",
    "building": "المبنى الرئيسي",
    "floor": "الثاني",
    "type": "قاعة دراسية",
    "capacity": 65,
    "equipment": "بروجكتر، ميكروفون، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R06",
    "name": "ق 10",
    "building": "مبنى البرامجيات",
    "floor": "الأرضي",
    "type": "قاعة دراسية",
    "capacity": 50,
    "equipment": "شاشة ذكية، تكييف، إنترنت",
    "status": "متاحة"
  },
  {
    "id": "R07",
    "name": "ق 12",
    "building": "مبنى البرامجيات",
    "floor": "الأول",
    "type": "قاعة دراسية",
    "capacity": 40,
    "equipment": "بروجكتر، سبورة، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R08",
    "name": "ق 14",
    "building": "مبنى البرامجيات",
    "floor": "الثاني",
    "type": "قاعة دراسية",
    "capacity": 55,
    "equipment": "بروجكتر، سبورة ذكية، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R09",
    "name": "ق 16",
    "building": "مبنى البرامجيات",
    "floor": "الثاني",
    "type": "قاعة دراسية",
    "capacity": 70,
    "equipment": "بروجكتر مزدوج، نظام صوت، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R10",
    "name": "ق 18",
    "building": "مبنى النظم والشبكات",
    "floor": "الأول",
    "type": "قاعة دراسية",
    "capacity": 45,
    "equipment": "بروجكتر، تكييف، سبورة بيضاء",
    "status": "متاحة"
  },
  {
    "id": "R11",
    "name": "ق 20",
    "building": "مبنى النظم والشبكات",
    "floor": "الثاني",
    "type": "قاعة دراسية",
    "capacity": 60,
    "equipment": "شاشة عرض 85 بوصة، نظام صوت، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R12",
    "name": "مدرج الكلية",
    "building": "المبنى الرئيسي",
    "floor": "الأرضي",
    "type": "مدرج",
    "capacity": 180,
    "equipment": "نظام صوت احترافي، شاشتان، منصة، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R13",
    "name": "قاعة المناقشات",
    "building": "المبنى الرئيسي",
    "floor": "الثاني",
    "type": "قاعة مناقشات",
    "capacity": 35,
    "equipment": "شاشة ذكية، طاولة اجتماعات، كاميرا",
    "status": "متاحة"
  },
  {
    "id": "R14",
    "name": "مختبر البرمجيات 1",
    "building": "مبنى المختبرات",
    "floor": "الأرضي",
    "type": "مختبر حاسوب",
    "capacity": 30,
    "equipment": "30 حاسبة، بروجكتر، شبكة داخلية",
    "status": "متاحة"
  },
  {
    "id": "R15",
    "name": "مختبر البرمجيات 2",
    "building": "مبنى المختبرات",
    "floor": "الأرضي",
    "type": "مختبر حاسوب",
    "capacity": 30,
    "equipment": "30 حاسبة، شاشة ذكية، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R16",
    "name": "مختبر الشبكات",
    "building": "مبنى النظم والشبكات",
    "floor": "الأول",
    "type": "مختبر متخصص",
    "capacity": 28,
    "equipment": "28 حاسبة، راوترات سيسكو، سويتشات",
    "status": "متاحة"
  },
  {
    "id": "R17",
    "name": "مختبر الأمن السيبراني",
    "building": "مبنى النظم والشبكات",
    "floor": "الثاني",
    "type": "مختبر متخصص",
    "capacity": 25,
    "equipment": "25 محطة عمل، سيرفر تدريب، شبكة معزولة",
    "status": "متاحة"
  },
  {
    "id": "R18",
    "name": "مختبر الذكاء الاصطناعي",
    "building": "مبنى المختبرات",
    "floor": "الثاني",
    "type": "مختبر متخصص",
    "capacity": 24,
    "equipment": "24 حاسبة GPU، شاشة ذكية، تكييف",
    "status": "متاحة"
  },
  {
    "id": "R19",
    "name": "مختبر قواعد البيانات",
    "building": "مبنى المختبرات",
    "floor": "الأول",
    "type": "مختبر حاسوب",
    "capacity": 32,
    "equipment": "32 حاسبة، بروجكتر، خادم SQL",
    "status": "متاحة"
  },
  {
    "id": "R20",
    "name": "مختبر الوسائط المتعددة",
    "building": "مبنى المختبرات",
    "floor": "الأول",
    "type": "مختبر متخصص",
    "capacity": 22,
    "equipment": "22 حاسبة رسوميات، كاميرا، شاشة 4K",
    "status": "صيانة"
  }
];

  const TEACHERS = [
  {
    "id": "T01",
    "name": "أ.م.د. مهند عبد الرضا الجبوري",
    "department": "هندسة البرمجيات",
    "email": "muhanad.aljubouri@uotcs.edu.iq",
    "specialty": "هندسة المتطلبات وجودة البرمجيات"
  },
  {
    "id": "T02",
    "name": "أ.د. سرمد كامل العاني",
    "department": "علوم الحاسوب",
    "email": "sarmad.alani@uotcs.edu.iq",
    "specialty": "الخوارزميات وهياكل البيانات"
  },
  {
    "id": "T03",
    "name": "أ.م.د. زينب حميد الموسوي",
    "department": "الذكاء الاصطناعي",
    "email": "zainab.almousawi@uotcs.edu.iq",
    "specialty": "تعلم الآلة والرؤية الحاسوبية"
  },
  {
    "id": "T04",
    "name": "د. علي جاسم التميمي",
    "department": "الأمن السيبراني",
    "email": "ali.altamimi@uotcs.edu.iq",
    "specialty": "أمن الشبكات والتشفير"
  },
  {
    "id": "T05",
    "name": "م.د. هدى صلاح الدليمي",
    "department": "نظم المعلومات",
    "email": "huda.aldulaimi@uotcs.edu.iq",
    "specialty": "قواعد البيانات المتقدمة"
  },
  {
    "id": "T06",
    "name": "أ.م. خالد إبراهيم الكرخي",
    "department": "إدارة الشبكات",
    "email": "khalid.alkarkhi@uotcs.edu.iq",
    "specialty": "بروتوكولات الشبكات والسحابة"
  },
  {
    "id": "T07",
    "name": "م. مصطفى نوري العبيدي",
    "department": "هندسة البرمجيات",
    "email": "mustafa.alobaidi@uotcs.edu.iq",
    "specialty": "تطوير تطبيقات الويب والموبايل"
  },
  {
    "id": "T08",
    "name": "د. نور الهدى قاسم",
    "department": "الوسائط المتعددة",
    "email": "noor.qasim@uotcs.edu.iq",
    "specialty": "معالجة الصور والرسوميات"
  },
  {
    "id": "T09",
    "name": "أ.م.د. حسام فاضل الربيعي",
    "department": "علوم الحاسوب",
    "email": "hussam.alrubaie@uotcs.edu.iq",
    "specialty": "نظم التشغيل والمعماريات"
  },
  {
    "id": "T10",
    "name": "م.د. رنا عبد الكريم",
    "department": "الذكاء الاصطناعي",
    "email": "rana.abdulkarim@uotcs.edu.iq",
    "specialty": "معالجة اللغات الطبيعية"
  }
];

  const TIMETABLE = [
  {
    "class_name": "أول البرمجيات صباحي",
    "day": "الأحد",
    "period": 1,
    "subject": "أساسيات البرمجة",
    "lesson_type": "نظري",
    "teacher": "م. مصطفى نوري العبيدي",
    "room": "ق 16"
  },
  {
    "class_name": "أول البرمجيات صباحي",
    "day": "الأحد",
    "period": 2,
    "subject": "مختبر البرمجة",
    "lesson_type": "عملي",
    "teacher": "م. مصطفى نوري العبيدي",
    "room": "مختبر البرمجيات 1"
  },
  {
    "class_name": "أول البرمجيات صباحي",
    "day": "الإثنين",
    "period": 1,
    "subject": "هياكل متقطعة",
    "lesson_type": "نظري",
    "teacher": "أ.د. سرمد كامل العاني",
    "room": "ق 10"
  },
  {
    "class_name": "أول البرمجيات صباحي",
    "day": "الثلاثاء",
    "period": 2,
    "subject": "مقدمة في هندسة البرمجيات",
    "lesson_type": "نظري",
    "teacher": "أ.م.د. مهند عبد الرضا الجبوري",
    "room": "ق 14"
  },
  {
    "class_name": "ثاني البرمجيات صباحي",
    "day": "الأحد",
    "period": 1,
    "subject": "هياكل البيانات",
    "lesson_type": "نظري",
    "teacher": "أ.د. سرمد كامل العاني",
    "room": "ق 1"
  },
  {
    "class_name": "ثاني البرمجيات صباحي",
    "day": "الإثنين",
    "period": 2,
    "subject": "البرمجة الكائنية",
    "lesson_type": "نظري",
    "teacher": "أ.م.د. مهند عبد الرضا الجبوري",
    "room": "ق 16"
  },
  {
    "class_name": "ثاني البرمجيات صباحي",
    "day": "الإثنين",
    "period": 3,
    "subject": "مختبر قواعد البيانات",
    "lesson_type": "عملي",
    "teacher": "م.د. هدى صلاح الدليمي",
    "room": "مختبر قواعد البيانات"
  },
  {
    "class_name": "ثاني البرمجيات صباحي",
    "day": "الأربعاء",
    "period": 1,
    "subject": "قواعد البيانات",
    "lesson_type": "نظري",
    "teacher": "م.د. هدى صلاح الدليمي",
    "room": "ق 4"
  },
  {
    "class_name": "ثالث الأمن السيبراني صباحي",
    "day": "الأحد",
    "period": 2,
    "subject": "التشفير التطبيقي",
    "lesson_type": "نظري",
    "teacher": "د. علي جاسم التميمي",
    "room": "ق 18"
  },
  {
    "class_name": "ثالث الأمن السيبراني صباحي",
    "day": "الثلاثاء",
    "period": 1,
    "subject": "اختبار الاختراق",
    "lesson_type": "عملي",
    "teacher": "د. علي جاسم التميمي",
    "room": "مختبر الأمن السيبراني"
  },
  {
    "class_name": "ثالث الأمن السيبراني صباحي",
    "day": "الخميس",
    "period": 2,
    "subject": "أمن الشبكات",
    "lesson_type": "نظري",
    "teacher": "أ.م. خالد إبراهيم الكرخي",
    "room": "ق 20"
  },
  {
    "class_name": "رابع الذكاء الاصطناعي صباحي",
    "day": "الأحد",
    "period": 1,
    "subject": "تعلم الآلة",
    "lesson_type": "نظري",
    "teacher": "أ.م.د. زينب حميد الموسوي",
    "room": "ق 8"
  },
  {
    "class_name": "رابع الذكاء الاصطناعي صباحي",
    "day": "الإثنين",
    "period": 2,
    "subject": "مختبر التعلم العميق",
    "lesson_type": "عملي",
    "teacher": "أ.م.د. زينب حميد الموسوي",
    "room": "مختبر الذكاء الاصطناعي"
  },
  {
    "class_name": "رابع الذكاء الاصطناعي صباحي",
    "day": "الأربعاء",
    "period": 2,
    "subject": "معالجة اللغات الطبيعية",
    "lesson_type": "نظري",
    "teacher": "م.د. رنا عبد الكريم",
    "room": "ق 6"
  },
  {
    "class_name": "ثاني علوم الحاسوب مسائي",
    "day": "الأحد",
    "period": 4,
    "subject": "نظم التشغيل",
    "lesson_type": "نظري",
    "teacher": "أ.م.د. حسام فاضل الربيعي",
    "room": "ق 2"
  },
  {
    "class_name": "ثاني علوم الحاسوب مسائي",
    "day": "الثلاثاء",
    "period": 4,
    "subject": "معمارية الحاسوب",
    "lesson_type": "نظري",
    "teacher": "أ.م.د. حسام فاضل الربيعي",
    "room": "ق 12"
  },
  {
    "class_name": "ثالث إدارة الشبكات مسائي",
    "day": "الإثنين",
    "period": 5,
    "subject": "إدارة الشبكات المتقدمة",
    "lesson_type": "عملي",
    "teacher": "أ.م. خالد إبراهيم الكرخي",
    "room": "مختبر الشبكات"
  },
  {
    "class_name": "رابع الوسائط المتعددة صباحي",
    "day": "الأربعاء",
    "period": 3,
    "subject": "معالجة الصور الرقمية",
    "lesson_type": "نظري",
    "teacher": "د. نور الهدى قاسم",
    "room": "ق 10"
  },
  {
    "class_name": "أول البرمجيات مسائي",
    "day": "الثلاثاء",
    "period": 5,
    "subject": "مختبر البرمجة المسائي",
    "lesson_type": "عملي",
    "teacher": "م. مصطفى نوري العبيدي",
    "room": "مختبر البرمجيات 2"
  },
  {
    "class_name": "ثالث نظم المعلومات صباحي",
    "day": "الخميس",
    "period": 1,
    "subject": "تحليل وتصميم النظم",
    "lesson_type": "نظري",
    "teacher": "م.د. هدى صلاح الدليمي",
    "room": "ق 8"
  }
];

  const DEMO_USERS = [
  {
    "id": "U01",
    "name": "سارة محمد الخالدي",
    "email": "student@uotcs.edu.iq",
    "password": "123456",
    "role": "student",
    "dept": "هندسة البرمجيات",
    "stage": "المرحلة الثانية",
    "shift": "صباحي"
  },
  {
    "id": "U02",
    "name": "أ.م.د. مهند عبد الرضا الجبوري",
    "email": "teacher@uotcs.edu.iq",
    "password": "123456",
    "role": "teacher",
    "dept": "هندسة البرمجيات",
    "stage": "",
    "shift": ""
  },
  {
    "id": "U03",
    "name": "مسؤول القاعات",
    "email": "admin@uotcs.edu.iq",
    "password": "admin123",
    "role": "admin",
    "dept": "إدارة الكلية",
    "stage": "",
    "shift": ""
  }
];

  const INITIAL_BOOKINGS = [
  {
    "code": "UOT-2026-1001",
    "room": "قاعة المناقشات",
    "room_id": "R13",
    "user_name": "أ.م.د. مهند عبد الرضا الجبوري",
    "user_email": "teacher@uotcs.edu.iq",
    "user_role": "teacher",
    "teacher": "أ.م.د. مهند عبد الرضا الجبوري",
    "purpose": "مناقشة مشروع تخرج - هندسة البرمجيات",
    "students": 22,
    "date": "2026-12-22",
    "period": 2,
    "start_time": "10:15",
    "end_time": "11:45",
    "status": "مؤكد",
    "notes": "تم التحقق من السعة وعدم وجود تعارض",
    "created_at": "2026-12-21T09:15:00"
  },
  {
    "code": "UOT-2026-1002",
    "room": "مختبر البرمجيات 2",
    "room_id": "R15",
    "user_name": "سارة محمد الخالدي",
    "user_email": "student@uotcs.edu.iq",
    "user_role": "student",
    "teacher": "م. مصطفى نوري العبيدي",
    "purpose": "ورشة عمل تدريبية على تطبيقات الويب",
    "students": 24,
    "date": "2026-12-23",
    "period": 3,
    "start_time": "12:00",
    "end_time": "13:30",
    "status": "قيد الانتظار",
    "notes": "بانتظار موافقة مسؤول القاعات",
    "created_at": "2026-12-21T11:30:00"
  },
  {
    "code": "UOT-2026-1003",
    "room": "مدرج الكلية",
    "room_id": "R12",
    "user_name": "مسؤول القاعات",
    "user_email": "admin@uotcs.edu.iq",
    "user_role": "admin",
    "teacher": "أ.م.د. زينب حميد الموسوي",
    "purpose": "ندوة الذكاء الاصطناعي وتطبيقاته الجامعية",
    "students": 120,
    "date": "2026-12-24",
    "period": 2,
    "start_time": "10:15",
    "end_time": "11:45",
    "status": "مؤكد",
    "notes": "حجز رسمي معتمد من العمادة",
    "created_at": "2026-12-21T14:00:00"
  },
  {
    "code": "UOT-2026-1004",
    "room": "ق 12",
    "room_id": "R07",
    "user_name": "سارة محمد الخالدي",
    "user_email": "student@uotcs.edu.iq",
    "user_role": "student",
    "teacher": "د. علي جاسم التميمي",
    "purpose": "حلقة دراسية إضافية",
    "students": 48,
    "date": "2026-12-22",
    "period": 4,
    "start_time": "13:45",
    "end_time": "15:15",
    "status": "مرفوض",
    "notes": "العدد (48) يتجاوز سعة القاعة (40)",
    "created_at": "2026-12-20T16:20:00"
  }
];

  const INITIAL_NOTIFICATIONS = [
  {
    "id": "N01",
    "title": "مرحباً بك في منصة حجز القاعات",
    "body": "يمكنك التحقق من القاعات الشاغرة وتقديم طلبات الحجز والحصول على بطاقة QR فورية.",
    "type": "info",
    "read": false,
    "target_email": "all",
    "booking_code": "",
    "created_at": "2026-12-21T08:00:00"
  },
  {
    "id": "N02",
    "title": "تم تأكيد الحجز UOT-2026-1001",
    "body": "تم تأكيد حجز قاعة المناقشات ليوم 2026-12-22 (10:15 - 11:45).",
    "type": "success",
    "read": false,
    "target_email": "teacher@uotcs.edu.iq",
    "booking_code": "UOT-2026-1001",
    "created_at": "2026-12-21T09:16:00"
  },
  {
    "id": "N03",
    "title": "طلب حجز جديد قيد المراجعة",
    "body": "الطالبة سارة محمد الخالدي طلبت مختبر البرمجيات 2 ليوم 2026-12-23.",
    "type": "warning",
    "read": false,
    "target_email": "admin@uotcs.edu.iq",
    "booking_code": "UOT-2026-1002",
    "created_at": "2026-12-21T11:31:00"
  },
  {
    "id": "N04",
    "title": "تم رفض الحجز UOT-2026-1004",
    "body": "السبب: عدد الطلاب (48) يتجاوز سعة ق 12 القصوى (40).",
    "type": "error",
    "read": false,
    "target_email": "student@uotcs.edu.iq",
    "booking_code": "UOT-2026-1004",
    "created_at": "2026-12-20T16:45:00"
  }
];

  // أدوات مساعدة عامة للوقت والتواريخ
  function getArabicDayName(dateStr) {
    if (!dateStr) return 'الأحد';
    const parts = String(dateStr).split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return 'الأحد';
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const map = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    return map[d.getDay()];
  }

  function timeToMinutes(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return NaN;
    const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return NaN;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }

  function timesOverlap(s1, e1, s2, e2) {
    const a1 = timeToMinutes(s1), b1 = timeToMinutes(e1);
    const a2 = timeToMinutes(s2), b2 = timeToMinutes(e2);
    if ([a1, b1, a2, b2].some(isNaN)) return false;
    return a1 < b2 && a2 < b1;
  }

  function todayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  global.UOTCS_DATA = {
    COLLEGE_LOGO_SVG,
    CONFIG,
    ROLE_LABELS,
    STATUS_META,
    DAYS,
    PERIODS,
    DEPARTMENTS,
    STAGES,
    SHIFTS,
    ROOMS,
    TEACHERS,
    TIMETABLE,
    DEMO_USERS,
    INITIAL_BOOKINGS,
    INITIAL_NOTIFICATIONS,
    getArabicDayName,
    timeToMinutes,
    timesOverlap,
    todayISO,
    clone
  };
})(window);
