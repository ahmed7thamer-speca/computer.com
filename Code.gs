/**
 * =========================================================================
 * منصة حجز القاعات والجدول الدراسي | كلية علوم الحاسوب — الجامعة التكنولوجية
 * Code.gs — قاعدة بيانات Google Sheets + Web App API ثنائية الاتجاه
 * =========================================================================
 * متوافق 100% مع app.js و data.js (Uotcs_part2_javascript.zip)
 * ومحتوٍ على كامل البيانات المرجعية الموحدة (_canonical_uotcs_data.json):
 *   - 20 قاعة ومختبراً (إجمالي السعة: 1,001 طالب)
 *   - 10 تدريسيين
 *   - 20 محاضرة مجدولة
 *   - 3 حسابات تجريبية
 *   - 4 حجوزات أولية + 4 إشعارات + 6 حصص قياسية + رمز المسؤول
 */

const SHEETS = {
  DASHBOARD: 'لوحة_التحكم',
  ROOMS: 'القاعات',
  TIMETABLE: 'الجدول_الدراسي',
  BOOKINGS: 'الحجوزات',
  TEACHERS: 'التدريسيين',
  USERS: 'المستخدمين',
  NOTIFS: 'الإشعارات',
  REF: 'الحصص_والمرجع'
};

// رمز حماية اختياري لواجهة Web App (طابقه مع حقل API_TOKEN في إعدادات التطبيق الأمامي)
const API_TOKEN = '';

// كامل البيانات المرجعية الموحدة من _canonical_uotcs_data.json
const CANONICAL_DATA = {
  "ADMIN_CODE": "UOTCS-ADMIN-2026",
  "DAYS": [
    "الأحد",
    "الإثنين",
    "الثلاثاء",
    "الأربعاء",
    "الخميس"
  ],
  "PERIODS": [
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
  ],
  "DEPARTMENTS": [
    "هندسة البرمجيات",
    "علوم الحاسوب",
    "الأمن السيبراني",
    "الذكاء الاصطناعي",
    "نظم المعلومات",
    "إدارة الشبكات",
    "الوسائط المتعددة"
  ],
  "STAGES": [
    "المرحلة الأولى",
    "المرحلة الثانية",
    "المرحلة الثالثة",
    "المرحلة الرابعة"
  ],
  "SHIFTS": [
    "صباحي",
    "مسائي"
  ],
  "ROOMS": [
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
  ],
  "TEACHERS": [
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
  ],
  "TIMETABLE": [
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
  ],
  "DEMO_USERS": [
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
  ],
  "INITIAL_BOOKINGS": [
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
  ],
  "INITIAL_NOTIFICATIONS": [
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
  ]
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('منصة القاعات UOTCS')
    .addItem('تهيئة جميع الأوراق + تعبئة البيانات الكاملة', 'setupAllSheets')
    .addItem('إعادة تعبئة البيانات المرجعية (حفظ الموجود)', 'seedCanonicalDataKeepExisting')
    .addItem('إعادة ضبط البيانات المرجعية بالكامل (استبدال)', 'resetCanonicalData')
    .addSeparator()
    .addItem('فحص وتدقيق جميع الحجوزات', 'auditAllBookings')
    .addItem('اعتماد الحجز المحدد', 'approveSelectedBooking')
    .addItem('رفض الحجز المحدد', 'rejectSelectedBooking')
    .addItem('عرض بطاقة QR للحجز المحدد', 'showSelectedBookingQR')
    .addToUi();
}

function getHeaders_() {
  return {
    rooms: ['id', 'name', 'building', 'floor', 'type', 'capacity', 'equipment', 'status'],
    timetable: ['class_name', 'day', 'period', 'subject', 'lesson_type', 'teacher', 'room'],
    bookings: [
      'code', 'room', 'room_id', 'user_name', 'user_email', 'user_role',
      'teacher', 'purpose', 'students', 'date', 'period', 'start_time',
      'end_time', 'status', 'notes', 'created_at', 'validation_check'
    ],
    teachers: ['id', 'name', 'department', 'email', 'specialty'],
    users: ['id', 'name', 'email', 'password', 'role', 'dept', 'stage', 'shift'],
    notifs: ['id', 'title', 'body', 'type', 'read', 'target_email', 'booking_code', 'created_at']
  };
}

function buildValidationFormula_(r) {
  const dateExpr = `IF(ISNUMBER(J${r}),J${r},DATE(VALUE(LEFT(J${r},4)),VALUE(MID(J${r},6,2)),VALUE(RIGHT(J${r},2))))`;
  const dayExpr = `IFERROR(CHOOSE(WEEKDAY(${dateExpr},1),"الأحد","الإثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"),"")`;
  return `=IF(B${r}="","",IF(COUNTIF('القاعات'!$B$2:$B$100,B${r})=0,"خطأ: القاعة غير موجودة",IF(INDEX('القاعات'!$H$2:$H$100,MATCH(B${r},'القاعات'!$B$2:$B$100,0))="صيانة","خطأ: القاعة قيد الصيانة",IF(I${r}>INDEX('القاعات'!$F$2:$F$100,MATCH(B${r},'القاعات'!$B$2:$B$100,0)),"خطأ: تجاوز السعة",IF(M${r}<=L${r},"خطأ: وقت غير صالح",IF(AND(N${r}<>"مرفوض",N${r}<>"ملغي",SUMPRODUCT(($B$2:$B$100=B${r})*($J$2:$J$100=J${r})*($A$2:$A$100<>A${r})*($N$2:$N$100<>"مرفوض")*($N$2:$N$100<>"ملغي")*($L$2:$L$100<>"")*($M$2:$M$100<>"")*($L$2:$L$100<M${r})*($M$2:$M$100>L${r}))>0),"خطأ: تعارض مع حجز آخر",IF(AND(K${r}>0,COUNTIFS('الجدول_الدراسي'!$G$2:$G$500,B${r},'الجدول_الدراسي'!$B$2:$B$500,${dayExpr},'الجدول_الدراسي'!$C$2:$C$500,K${r})>0),"خطأ: تعارض مع الجدول الدراسي","سليم")))))))`;
}

function ensureSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  sh.setRightToLeft(true);
  if (headers && sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setBackground('#04568A')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold')
      .setHorizontalAlignment('center');
    sh.setFrozenRows(1);
  }
  return sh;
}

function writeObjects_(sh, headers, items, overwrite) {
  if (!overwrite && sh.getLastRow() > 1) return 0;
  if (overwrite && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).clearContent();
  }
  if (!items || !items.length) return 0;
  const rows = items.map(obj => headers.map(k => (obj[k] === undefined ? '' : obj[k])));
  sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
  return rows.length;
}

function populateRefSheet_(sh, overwrite) {
  if (!overwrite && sh.getLastRow() > 0) return;
  sh.clear();
  sh.setRightToLeft(true);
  const roomTypes = Array.from(new Set(CANONICAL_DATA.ROOMS.map(r => r.type))).sort();
  const buildings = Array.from(new Set(CANONICAL_DATA.ROOMS.map(r => r.building))).sort();
  const cols = [
    { title: 'الأيام', vals: CANONICAL_DATA.DAYS },
    { title: 'الأقسام', vals: CANONICAL_DATA.DEPARTMENTS },
    { title: 'المراحل', vals: CANONICAL_DATA.STAGES },
    { title: 'الدراسة', vals: CANONICAL_DATA.SHIFTS },
    { title: 'أنواع_القاعات', vals: roomTypes },
    { title: 'المباني', vals: buildings },
    { title: 'حالات_القاعات', vals: ['متاحة', 'صيانة'] },
    { title: 'حالات_الحجوزات', vals: ['مؤكد', 'قيد الانتظار', 'مرفوض', 'ملغي', 'مكتمل'] },
    { title: 'نوع_المحاضرة', vals: ['نظري', 'عملي'] },
    { title: 'الأدوار', vals: ['student', 'teacher', 'admin'] }
  ];
  sh.getRange(1, 1, 1, cols.length).setValues([cols.map(c => c.title)])
    .setBackground('#04568A').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
  cols.forEach((col, i) => {
    if (col.vals.length) {
      sh.getRange(2, i + 1, col.vals.length, 1).setValues(col.vals.map(v => [v])).setHorizontalAlignment('center');
    }
  });
  sh.getRange('A11:E11').merge().setValue('الحصص الدراسية الرسمية (الأوقات القياسية)').setFontWeight('bold').setFontColor('#04568A');
  sh.getRange(12, 1, 1, 5).setValues([['period', 'label', 'start', 'end', 'shift']])
    .setBackground('#033F66').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
  sh.getRange('C13:D18').setNumberFormat('@');
  sh.getRange(13, 1, CANONICAL_DATA.PERIODS.length, 5).setValues(
    CANONICAL_DATA.PERIODS.map(p => [p.period, p.label, p.start, p.end, p.shift])
  ).setHorizontalAlignment('center');
  sh.getRange('A20:B20').merge().setValue('رمز تسجيل المسؤول (ADMIN_CODE)')
    .setBackground('#E07E1E').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
  sh.getRange('C20:E20').merge().setValue(CANONICAL_DATA.ADMIN_CODE)
    .setBackground('#FEF3E6').setFontColor('#04568A').setFontWeight('bold').setHorizontalAlignment('center');
}

function populateDashboardSummary_(sh) {
  sh.clear();
  sh.setRightToLeft(true);
  sh.setHiddenGridlines(true);
  sh.getRange('A1:F1').merge()
    .setValue('منصة حجز القاعات والجدول الدراسي | كلية علوم الحاسوب — الجامعة التكنولوجية')
    .setBackground('#04568A').setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(13).setHorizontalAlignment('right');
  const kpis = [
    ['المؤشر', 'القيمة'],
    ['إجمالي القاعات والمختبرات', "=COUNTA('القاعات'!A2:A100)"],
    ['القاعات المتاحة حالياً', '=COUNTIF(\'القاعات\'!H2:H100,"متاحة")'],
    ['قاعات قيد الصيانة', '=COUNTIF(\'القاعات\'!H2:H100,"صيانة")'],
    ['إجمالي السعة الاستيعابية', "=SUM('القاعات'!F2:F100)"],
    ['الحجوزات المؤكدة', '=COUNTIF(\'الحجوزات\'!N2:N500,"مؤكد")'],
    ['حجوزات قيد الانتظار', '=COUNTIF(\'الحجوزات\'!N2:N500,"قيد الانتظار")'],
    ['مرفوضة / أخطاء تدقيق', '=COUNTIF(\'الحجوزات\'!Q2:Q100,"خطأ*")'],
    ['المحاضرات المجدولة أسبوعياً', "=COUNTA('الجدول_الدراسي'!A2:A500)"]
  ];
  sh.getRange(3, 1, kpis.length, 2).setValues(kpis);
  sh.getRange(3, 1, 1, 2).setBackground('#033F66').setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
  sh.getRange(4, 2, kpis.length - 1, 1).setHorizontalAlignment('center').setFontWeight('bold');
  sh.setColumnWidth(1, 240);
  sh.setColumnWidth(2, 120);
}

function seedCanonicalData(overwrite) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const h = getHeaders_();

  const dashSh = ensureSheet_(ss, SHEETS.DASHBOARD);
  const roomsSh = ensureSheet_(ss, SHEETS.ROOMS, h.rooms);
  const ttSh = ensureSheet_(ss, SHEETS.TIMETABLE, h.timetable);
  const bkSh = ensureSheet_(ss, SHEETS.BOOKINGS, h.bookings);
  const teachSh = ensureSheet_(ss, SHEETS.TEACHERS, h.teachers);
  const usersSh = ensureSheet_(ss, SHEETS.USERS, h.users);
  const notifsSh = ensureSheet_(ss, SHEETS.NOTIFS, h.notifs);
  const refSh = ensureSheet_(ss, SHEETS.REF);

  // تنسيق أعمدة النصوص الحساسة قبل الكتابة لمنع التحويل التلقائي للتواريخ والأوقات
  bkSh.getRange('J2:J500').setNumberFormat('@');
  bkSh.getRange('L2:M500').setNumberFormat('@');
  bkSh.getRange('P2:P500').setNumberFormat('@');
  notifsSh.getRange('H2:H500').setNumberFormat('@');

  writeObjects_(roomsSh, h.rooms, CANONICAL_DATA.ROOMS, overwrite);
  writeObjects_(ttSh, h.timetable, CANONICAL_DATA.TIMETABLE, overwrite);
  writeObjects_(bkSh, h.bookings.slice(0, 16), CANONICAL_DATA.INITIAL_BOOKINGS, overwrite);
  writeObjects_(teachSh, h.teachers, CANONICAL_DATA.TEACHERS, overwrite);
  writeObjects_(usersSh, h.users, CANONICAL_DATA.DEMO_USERS, overwrite);
  writeObjects_(notifsSh, h.notifs, CANONICAL_DATA.INITIAL_NOTIFICATIONS, overwrite);
  populateRefSheet_(refSh, overwrite);
  if (overwrite || dashSh.getLastRow() === 0) populateDashboardSummary_(dashSh);

  // حقن معادلة التدقيق الآلي على صفوف الحجوزات (2..100)
  const formulas = [];
  for (let r = 2; r <= 100; r++) formulas.push([buildValidationFormula_(r)]);
  bkSh.getRange(2, 17, formulas.length, 1).setFormulas(formulas);
}

function setupAllSheets() {
  seedCanonicalData(false);
  SpreadsheetApp.getUi().alert('تمت تهيئة جميع الأوراق وتعبئة البيانات المرجعية الكاملة بنجاح.');
}

function seedCanonicalDataKeepExisting() {
  seedCanonicalData(false);
  SpreadsheetApp.getUi().alert('تم التحقق من الأوراق وتعبئة أي ورقة فارغة بالبيانات المرجعية.');
}

function resetCanonicalData() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.alert(
    'تأكيد إعادة الضبط',
    'سيتم استبدال جميع البيانات الحالية بالبيانات المرجعية الأصلية (_canonical_uotcs_data.json). هل تريد المتابعة؟',
    ui.ButtonSet.YES_NO
  );
  if (res !== ui.Button.YES) return;
  seedCanonicalData(true);
  ui.alert('تمت إعادة ضبط جميع الأوراق بنجاح.');
}

function formatCellValue_(key, val, tz) {
  if (val instanceof Date) {
    if (key === 'date') return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
    if (key === 'start_time' || key === 'end_time') return Utilities.formatDate(val, tz, 'HH:mm');
    if (key === 'created_at') return val.toISOString();
    return Utilities.formatDate(val, tz, 'yyyy-MM-dd');
  }
  return val;
}

function sheetToObjects_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'Asia/Baghdad';
  const data = sheet.getDataRange().getValues();
  const headers = data[0].map(String);
  return data.slice(1).filter(r => r.some(c => c !== '')).map(row => {
    const obj = {};
    headers.forEach((k, idx) => {
      if (k !== 'validation_check') obj[k] = formatCellValue_(k, row[idx], tz);
    });
    return obj;
  });
}

function toMinutes_(hhmm) {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : NaN;
}

function getArabicDayName_(dateStr) {
  const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 'الأحد';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const map = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  return map[d.getDay()];
}

function verifyToken_(token) {
  return !API_TOKEN || String(token || '') === API_TOKEN;
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ---------- GET API: متوافق مع syncFromSheets في app.js ----------
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (!verifyToken_(params.token)) return jsonOut_({ ok: false, error: 'رمز API غير صالح' });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    return jsonOut_({
      ok: true,
      rooms: sheetToObjects_(ss.getSheetByName(SHEETS.ROOMS)),
      timetable: sheetToObjects_(ss.getSheetByName(SHEETS.TIMETABLE)),
      bookings: sheetToObjects_(ss.getSheetByName(SHEETS.BOOKINGS)),
      teachers: sheetToObjects_(ss.getSheetByName(SHEETS.TEACHERS)),
      periods: CANONICAL_DATA.PERIODS,
      days: CANONICAL_DATA.DAYS
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message });
  }
}

// ---------- POST API: متوافق مع pushToSheets في app.js ----------
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!verifyToken_(body.token)) return jsonOut_({ ok: false, error: 'رمز API غير صالح' });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = body.action;

    if (action === 'createBooking' && body.booking) {
      const b = body.booking;
      const rooms = sheetToObjects_(ss.getSheetByName(SHEETS.ROOMS));
      const room = rooms.find(r => String(r.name) === String(b.room));
      if (!room) return jsonOut_({ ok: false, error: 'القاعة غير موجودة' });
      if (room.status === 'صيانة') return jsonOut_({ ok: false, error: 'القاعة قيد الصيانة حالياً' });
      if (Number(b.students) > Number(room.capacity)) {
        return jsonOut_({ ok: false, error: `عدد الطلاب (${b.students}) يتجاوز السعة القصوى (${room.capacity})` });
      }
      const sMin = toMinutes_(b.start_time), eMin = toMinutes_(b.end_time);
      if (isNaN(sMin) || isNaN(eMin) || eMin <= sMin) {
        return jsonOut_({ ok: false, error: 'فترة الوقت غير صالحة' });
      }

      // 1) فحص التعارض مع الجدول الدراسي الثابت (يعمل حتى لو كان period = 0)
      const dayName = getArabicDayName_(b.date);
      const timetable = sheetToObjects_(ss.getSheetByName(SHEETS.TIMETABLE));
      for (const tt of timetable) {
        if (String(tt.room) !== String(b.room) || String(tt.day) !== dayName) continue;
        const pInfo = CANONICAL_DATA.PERIODS.find(p => Number(p.period) === Number(tt.period));
        if (!pInfo) continue;
        const ps = toMinutes_(pInfo.start), pe = toMinutes_(pInfo.end);
        if (sMin < pe && ps < eMin) {
          return jsonOut_({ ok: false, error: `تعارض زمني مع محاضرة: ${tt.subject} (${tt.class_name})` });
        }
      }

      // 2) فحص التعارض مع الحجوزات النشطة الأخرى
      const existingBookings = sheetToObjects_(ss.getSheetByName(SHEETS.BOOKINGS));
      for (const ex of existingBookings) {
        if (String(ex.code) === String(b.code)) return jsonOut_({ ok: false, error: 'رمز الحجز مكرر' });
        if (String(ex.room) !== String(b.room) || String(ex.date) !== String(b.date)) continue;
        if (ex.status === 'مرفوض' || ex.status === 'ملغي') continue;
        const xs = toMinutes_(ex.start_time), xe = toMinutes_(ex.end_time);
        if (sMin < xe && xs < eMin) {
          return jsonOut_({ ok: false, error: `تعارض زمني مع الحجز ${ex.code}` });
        }
      }

      const sh = ss.getSheetByName(SHEETS.BOOKINGS);
      const nextRow = Math.max(2, sh.getLastRow() + 1);
      sh.getRange(nextRow, 10).setNumberFormat('@');
      sh.getRange(nextRow, 12, 1, 2).setNumberFormat('@');
      sh.getRange(nextRow, 16).setNumberFormat('@');
      sh.getRange(nextRow, 1, 1, 16).setValues([[
        b.code, b.room, b.room_id || room.id, b.user_name, b.user_email, b.user_role,
        b.teacher, b.purpose, Number(b.students), String(b.date), Number(b.period || 0),
        String(b.start_time), String(b.end_time), b.status, b.notes || '',
        b.created_at || new Date().toISOString()
      ]]);
      sh.getRange(nextRow, 17).setFormula(buildValidationFormula_(nextRow));
      return jsonOut_({ ok: true, code: b.code });
    }

    if (action === 'updateBookingStatus' && body.code) {
      const sh = ss.getSheetByName(SHEETS.BOOKINGS);
      const vals = sh.getDataRange().getValues();
      for (let i = 1; i < vals.length; i++) {
        if (String(vals[i][0]) === String(body.code)) {
          sh.getRange(i + 1, 14).setValue(body.status);
          if (body.notes != null) sh.getRange(i + 1, 15).setValue(body.notes);
          return jsonOut_({ ok: true });
        }
      }
      return jsonOut_({ ok: false, error: 'الحجز غير موجود' });
    }

    if (action === 'updateRoomStatus' && body.id) {
      const sh = ss.getSheetByName(SHEETS.ROOMS);
      const vals = sh.getDataRange().getValues();
      for (let i = 1; i < vals.length; i++) {
        if (String(vals[i][0]) === String(body.id)) {
          sh.getRange(i + 1, 8).setValue(body.status);
          return jsonOut_({ ok: true });
        }
      }
      return jsonOut_({ ok: false, error: 'القاعة غير موجودة' });
    }

    if (action === 'importTimetable' && Array.isArray(body.timetable)) {
      const sh = ss.getSheetByName(SHEETS.TIMETABLE);
      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 7).clearContent();
      const rows = body.timetable.map(t => [t.class_name, t.day, Number(t.period), t.subject, t.lesson_type, t.teacher, t.room]);
      if (rows.length) sh.getRange(2, 1, rows.length, 7).setValues(rows);
      return jsonOut_({ ok: true, count: rows.length });
    }

    if (action === 'registerUser' && body.user) {
      const sh = ss.getSheetByName(SHEETS.USERS);
      const users = sheetToObjects_(sh);
      const u = body.user;
      if (users.some(x => String(x.email).toLowerCase() === String(u.email).toLowerCase())) {
        return jsonOut_({ ok: false, error: 'البريد الإلكتروني مسجل مسبقاً' });
      }
      sh.appendRow([u.id, u.name, u.email, u.password, u.role, u.dept || '', u.stage || '', u.shift || '']);
      return jsonOut_({ ok: true });
    }

    return jsonOut_({ ok: false, error: 'إجراء غير مدعوم: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

// ---------- أدوات الإدارة والتدقيق داخل Google Sheets ----------
function auditAllBookings() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.BOOKINGS);
  if (!sh || sh.getLastRow() < 2) return SpreadsheetApp.getUi().alert('لا توجد حجوزات للفحص.');
  const vals = sh.getRange(2, 17, sh.getLastRow() - 1, 1).getDisplayValues().filter(r => r[0] !== '');
  const errors = vals.filter(r => String(r[0]).startsWith('خطأ')).length;
  SpreadsheetApp.getUi().alert(`تم فحص ${vals.length} حجز(اً) مسجلاً. عدد الأخطاء المكتشفة: ${errors}.`);
}

function setSelectedStatus_(newStatus, note) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sh.getName() !== SHEETS.BOOKINGS) return SpreadsheetApp.getUi().alert('انتقل أولاً إلى ورقة الحجوزات.');
  const row = sh.getActiveCell().getRow();
  if (row < 2) return SpreadsheetApp.getUi().alert('حدد صف حجز صالحاً.');
  sh.getRange(row, 14).setValue(newStatus);
  sh.getRange(row, 15).setValue(note);
}

function approveSelectedBooking() { setSelectedStatus_('مؤكد', 'تم الاعتماد من لوحة Google Sheets'); }
function rejectSelectedBooking() { setSelectedStatus_('مرفوض', 'تم الرفض من لوحة Google Sheets'); }

function showSelectedBookingQR() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sh.getName() !== SHEETS.BOOKINGS) return SpreadsheetApp.getUi().alert('انتقل إلى ورقة الحجوزات أولاً.');
  const row = sh.getActiveCell().getRow();
  if (row < 2) return SpreadsheetApp.getUi().alert('حدد صف حجز.');
  const b = sh.getRange(row, 1, 1, 14).getDisplayValues()[0];
  const payload = encodeURIComponent(`${b[0]}|${b[1]}|${b[9]}|${b[11]}-${b[12]}|${b[13]}`);
  const html = HtmlService.createHtmlOutput(`
    <div dir="rtl" style="font-family:sans-serif;text-align:center;padding:12px;">
      <h3 style="color:#04568A;margin:0 0 6px;">${b[0]}</h3>
      <p style="margin:0 0 10px;font-size:12px;">${b[1]} • ${b[9]} (${b[11]} - ${b[12]})</p>
      <img src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${payload}" alt="QR" style="border:1px solid #cbd5e1;padding:6px;border-radius:10px;"/>
      <p style="font-size:12px;margin:10px 0;"><strong>الحالة:</strong> ${b[13]}</p>
      <button onclick="window.print()" style="background:#04568A;color:#fff;border:none;padding:8px 18px;border-radius:8px;cursor:pointer;">طباعة</button>
    </div>
  `).setWidth(300).setHeight(360);
  SpreadsheetApp.getUi().showModalDialog(html, 'بطاقة QR للحجز');
}
