import {
  DEFAULT_CLASSROOMS,
  DEFAULT_GRADE,
  DEFAULT_SCHOOL_NAME,
  DEFAULT_SUBJECT,
} from "./lesson";

export type SoundSettings = {
  effects: boolean;
  tts: boolean;
  volume: number;
  rate: number;
};

export type SchoolSettings = {
  schoolName: string;
  subjectName: string;
  gradeName: string;
  teacherName: string;
  principalName: string;
  classrooms: string[];
};

export type GlobalSettings = {
  sound: SoundSettings;
  competition: {
    seconds: number;
  };
  school: SchoolSettings;
};

export const DEFAULT_SETTINGS: GlobalSettings = {
  sound: {
    effects: true,
    tts: true,
    volume: 0.8,
    rate: 0.9,
  },
  competition: {
    seconds: 20,
  },
  school: {
    schoolName: DEFAULT_SCHOOL_NAME,
    subjectName: DEFAULT_SUBJECT,
    gradeName: DEFAULT_GRADE,
    teacherName: "",
    principalName: "",
    classrooms: [...DEFAULT_CLASSROOMS],
  },
};

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function normalizeSettings(
  raw: unknown,
  fallback: GlobalSettings = DEFAULT_SETTINGS
): GlobalSettings {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const s = obj.sound && typeof obj.sound === "object" ? (obj.sound as Record<string, unknown>) : {};
  const c =
    obj.competition && typeof obj.competition === "object"
      ? (obj.competition as Record<string, unknown>)
      : {};
  const sc =
    obj.school && typeof obj.school === "object"
      ? (obj.school as Record<string, unknown>)
      : {};

  const rawClassrooms = Array.isArray(sc.classrooms)
    ? sc.classrooms
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter((item) => item.length > 0)
    : [];

  return {
    sound: {
      effects: typeof s.effects === "boolean" ? s.effects : fallback.sound.effects,
      tts: typeof s.tts === "boolean" ? s.tts : fallback.sound.tts,
      volume:
        typeof s.volume === "number" && Number.isFinite(s.volume)
          ? clamp(s.volume, 0, 1)
          : fallback.sound.volume,
      rate:
        typeof s.rate === "number" && Number.isFinite(s.rate)
          ? clamp(s.rate, 0.6, 1.3)
          : fallback.sound.rate,
    },
    competition: {
      seconds:
        typeof c.seconds === "number" && Number.isFinite(c.seconds)
          ? clamp(Math.round(c.seconds), 10, 90)
          : fallback.competition.seconds,
    },
    school: {
      schoolName:
        typeof sc.schoolName === "string" && sc.schoolName.trim().length >= 2
          ? sc.schoolName.trim().slice(0, 80)
          : fallback.school.schoolName,
      subjectName:
        typeof sc.subjectName === "string" && sc.subjectName.trim().length >= 2
          ? sc.subjectName.trim().slice(0, 80)
          : fallback.school.subjectName,
      gradeName:
        typeof sc.gradeName === "string" && sc.gradeName.trim().length >= 2
          ? sc.gradeName.trim().slice(0, 80)
          : fallback.school.gradeName,
      teacherName:
        typeof sc.teacherName === "string" ? sc.teacherName.trim().slice(0, 60) : "",
      principalName:
        typeof sc.principalName === "string" ? sc.principalName.trim().slice(0, 60) : "",
      classrooms:
        rawClassrooms.length > 0
          ? Array.from(new Set(rawClassrooms)).slice(0, 12)
          : [...fallback.school.classrooms],
    },
  };
}

export type SoundSlot = {
  key: string;
  group: "effects" | "narration";
  label: string;
  hint: string;
};

export function ttsSlotKey(stationKey: string): string {
  return `tts-${stationKey}`;
}

export const MAX_SOUND_BYTES = 2_621_440; // 2.5 MB

export const SOUND_SLOTS: SoundSlot[] = [
  {
    key: "fx-correct",
    group: "effects",
    label: "صوت الإجابة الصحيحة",
    hint: "يُشغَّل عند كل إجابة صحيحة بدل النغمة الافتراضية",
  },
  {
    key: "fx-wrong",
    group: "effects",
    label: "صوت الإجابة الخاطئة",
    hint: "يُشغَّل عند الإجابة الخاطئة (يُفضَّل صوت لطيف مشجع)",
  },
  {
    key: "fx-complete",
    group: "effects",
    label: "صوت إتمام الرحلة",
    hint: "يُشغَّل عند إنهاء المحطات الاثنتي عشرة وإصدار الشهادة",
  },
  {
    key: ttsSlotKey("hajj-intro"),
    group: "narration",
    label: "مقدمة بيت الله الحرام (المحطة 1)",
    hint: "زر «استمع» في المحطة الأولى",
  },
  {
    key: ttsSlotKey("meaning"),
    group: "narration",
    label: "معنى حج بيت الله الحرام (المحطة 2)",
    hint: "قراءة تعريف الحج",
  },
  {
    key: ttsSlotKey("evidence"),
    group: "narration",
    label: "تلاوة آية وجوب الحج — آل عمران 97 (المحطة 4)",
    hint: "يُفضَّل تلاوة مجوَّدة لقوله تعالى: ﴿ولله على الناس حج البيت...﴾",
  },
  {
    key: ttsSlotKey("virtue"),
    group: "narration",
    label: "حديث فضل الحج المبرور (المحطة 7)",
    hint: "قراءة الحديث الشريف مع ضبط الحركات",
  },
  {
    key: ttsSlotKey("sincerity-and-light"),
    group: "narration",
    label: "الإخلاص والمتابعة + الإضاءة (المحطة 9)",
    hint: "قراءة شرطي قبول العبادة وإضاءة اجتماع المسلمين",
  },
  {
    key: ttsSlotKey("vision-2030-mcq"),
    group: "narration",
    label: "نص برنامج خدمة ضيوف الرحمن — رؤية 2030 (المحطة 11)",
    hint: "قراءة نص نشاط الكتاب ص 38",
  },
];

export const VALID_SOUND_KEYS = new Set(SOUND_SLOTS.map((s) => s.key));

export type SoundMeta = {
  key: string;
  filename: string;
  mimeType: string;
  size: number;
  updatedAt: string;
};

export function soundAssetUrl(meta: { key: string; updatedAt: string }): string {
  return `/api/sounds/${encodeURIComponent(meta.key)}?v=${encodeURIComponent(meta.updatedAt)}`;
}

const CLASSROOM_DELIM = "||";

export function serializeCompetitionClassrooms(classrooms: string[]): string {
  const cleaned = Array.from(
    new Set(
      classrooms
        .map((c) => (typeof c === "string" ? c.trim() : ""))
        .filter((c) => c.length > 0)
    )
  ).slice(0, 12);
  return cleaned.join(CLASSROOM_DELIM);
}

export function parseCompetitionClassrooms(
  stored: string | null | undefined,
  fallbackClassrooms: string[]
): string[] {
  const raw = (stored ?? "").trim();
  if (!raw) {
    return fallbackClassrooms.length > 0 ? [...fallbackClassrooms] : ["شعبة أ"];
  }
  const parts = raw
    .split(CLASSROOM_DELIM)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (parts.length > 0) return Array.from(new Set(parts));
  return fallbackClassrooms.length > 0 ? [...fallbackClassrooms] : ["شعبة أ"];
}
