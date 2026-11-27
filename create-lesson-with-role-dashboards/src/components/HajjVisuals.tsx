"use client";

import { useEffect, useMemo, useState } from "react";
import { formatGregorianDate, formatHijriDate } from "@/lib/format";
import {
  DEFAULT_GRADE,
  DEFAULT_SCHOOL_NAME,
  DEFAULT_SUBJECT,
  HERO_BADGE_TITLE,
  LESSON_TITLE_VOCALIZED,
  VISION_2030_PARAGRAPHS,
  calcPercent,
  calcStars,
} from "@/lib/lesson";

const STAR_COORDS: Array<[number, number, number]> = [
  [70, 65, 1],
  [145, 42, 0.85],
  [235, 82, 0.7],
  [335, 44, 1],
  [465, 52, 0.9],
  [575, 42, 0.8],
  [665, 68, 0.95],
  [735, 52, 0.85],
  [65, 175, 0.65],
  [740, 185, 0.75],
];

function TwinkleStar({
  x,
  y,
  scale,
  delay,
}: {
  x: number;
  y: number;
  scale: number;
  delay: number;
}) {
  const r = 9 * scale;
  const d = `M${x} ${y - r} L${x + 0.3 * r} ${y - 0.3 * r} L${x + r} ${y} L${
    x + 0.3 * r
  } ${y + 0.3 * r} L${x} ${y + r} L${x - 0.3 * r} ${y + 0.3 * r} L${x - r} ${y} L${
    x - 0.3 * r
  } ${y - 0.3 * r} Z`;
  return (
    <path d={d} fill="#d4a017">
      <animate
        attributeName="opacity"
        values="0.35;1;0.35"
        dur="2.6s"
        begin={`${delay}s`}
        repeatCount="indefinite"
      />
    </path>
  );
}

export function HajjHeroIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 560"
      className={className}
      role="img"
      aria-label="رسم توضيحي للكعبة المشرفة والمسجد الحرام بمكة المكرمة وضيوف الرحمن"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="hajj-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffdf7" />
          <stop offset="55%" stopColor="#fff4d4" />
          <stop offset="100%" stopColor="#e6f6f3" />
        </linearGradient>
        <linearGradient id="hajj-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe082" />
          <stop offset="100%" stopColor="#c99312" />
        </linearGradient>
        <linearGradient id="hajj-green" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2ca58d" />
          <stop offset="100%" stopColor="#0f766e" />
        </linearGradient>
        <linearGradient id="hajj-deep" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#136f63" />
          <stop offset="100%" stopColor="#0b4f3f" />
        </linearGradient>
        <linearGradient id="kaaba-black" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#262930" />
          <stop offset="100%" stopColor="#111317" />
        </linearGradient>
        <radialGradient id="mataf-glow" cx="50%" cy="62%" r="48%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#d1fae5" stopOpacity="0.45" />
        </radialGradient>
      </defs>

      <rect width="800" height="560" rx="40" fill="url(#hajj-sky)" />

      {/* Decorative sun/crescent glow */}
      <circle cx="660" cy="115" r="56" fill="#fde68a" opacity="0.45" />
      <path
        d="M652 72 A42 42 0 1 0 652 156 A46 46 0 0 1 652 72 Z"
        fill="url(#hajj-gold)"
      />

      {STAR_COORDS.map(([x, y, s], idx) => (
        <TwinkleStar key={idx} x={x} y={y} scale={s} delay={(idx % 5) * 0.45} />
      ))}

      {/* Distant Makkah hills & Mount Arafat silhouette */}
      <path
        d="M0 370 Q130 295 265 355 T545 345 T800 365 L800 440 L0 440 Z"
        fill="#cbd5e1"
        opacity="0.35"
      />
      <path
        d="M60 390 Q200 320 340 380 T670 360 T800 390 L800 450 L0 450 Z"
        fill="#99f6e4"
        opacity="0.35"
      />

      {/* Al-Masjid Al-Haram Minarets & Arches */}
      {[135, 665].map((mx) => (
        <g key={mx}>
          <rect
            x={mx - 20}
            y="148"
            width="40"
            height="245"
            rx="8"
            fill="url(#hajj-green)"
          />
          <rect
            x={mx - 24}
            y="218"
            width="48"
            height="12"
            rx="4"
            fill="url(#hajj-gold)"
          />
          <rect
            x={mx - 24}
            y="292"
            width="48"
            height="12"
            rx="4"
            fill="url(#hajj-gold)"
          />
          <path
            d={`M${mx - 22} 152 Q${mx} 102 ${mx + 22} 152 Z`}
            fill="url(#hajj-deep)"
          />
          <line
            x1={mx}
            y1="92"
            x2={mx}
            y2="112"
            stroke="#b8860b"
            strokeWidth="3.5"
          />
          <circle cx={mx} cy="88" r="5" fill="#d4a017" />
          <rect
            x={mx - 7}
            y="172"
            width="14"
            height="28"
            rx="7"
            fill="#fef3c7"
          />
          <rect
            x={mx - 7}
            y="246"
            width="14"
            height="28"
            rx="7"
            fill="#fef3c7"
          />
        </g>
      ))}

      {/* Haram Colonnade / Portico */}
      <rect
        x="165"
        y="328"
        width="470"
        height="72"
        rx="12"
        fill="#ffffff"
        stroke="#a7f3d0"
        strokeWidth="2"
      />
      {[195, 250, 305, 495, 550, 605].map((ax) => (
        <g key={ax}>
          <path
            d={`M${ax - 16} 398 V362 A16 16 0 0 1 ${ax + 16} 362 V398 Z`}
            fill="#ecfdf5"
            stroke="#0f766e"
            strokeWidth="2"
          />
          <path
            d={`M${ax - 14} 328 A14 14 0 0 1 ${ax + 14} 328 Z`}
            fill="url(#hajj-gold)"
          />
        </g>
      ))}

      {/* Marble Mataf Courtyard */}
      <ellipse cx="400" cy="458" rx="320" ry="74" fill="url(#mataf-glow)" />
      <ellipse
        cx="400"
        cy="458"
        rx="285"
        ry="58"
        fill="none"
        stroke="#0f766e"
        strokeOpacity="0.22"
        strokeWidth="3"
        strokeDasharray="10 8"
      />
      <ellipse
        cx="400"
        cy="458"
        rx="225"
        ry="42"
        fill="none"
        stroke="#d4a017"
        strokeOpacity="0.38"
        strokeWidth="2.5"
        strokeDasharray="8 6"
      />

      {/* The Sacred Kaaba (الكعبة المشرفة) */}
      <ellipse cx="400" cy="442" rx="115" ry="22" fill="#0b4f3f" opacity="0.16" />

      {/* Kaaba Main Cube */}
      <rect
        x="306"
        y="214"
        width="188"
        height="218"
        rx="8"
        fill="url(#kaaba-black)"
      />
      {/* Subtle 3D shading on left side */}
      <rect
        x="306"
        y="214"
        width="44"
        height="218"
        rx="6"
        fill="#000000"
        opacity="0.26"
      />

      {/* Golden Kiswah Belt (حزام الكعبة الذهبي) */}
      <rect
        x="306"
        y="256"
        width="188"
        height="28"
        fill="url(#hajj-gold)"
      />
      <line
        x1="306"
        y1="262"
        x2="494"
        y2="262"
        stroke="#78350f"
        strokeWidth="1.5"
        opacity="0.5"
      />
      <line
        x1="306"
        y1="278"
        x2="494"
        y2="278"
        stroke="#78350f"
        strokeWidth="1.5"
        opacity="0.5"
      />
      {/* Ornamental calligraphy medallions on Kiswah belt */}
      {[332, 376, 424, 468].map((bx) => (
        <rect
          key={bx}
          x={bx - 14}
          y="261"
          width="28"
          height="18"
          rx="5"
          fill="#fef3c7"
          opacity="0.45"
        />
      ))}

      {/* Golden Qandils / Ornamental Shields on Kiswah */}
      {[338, 388].map((qx) => (
        <rect
          key={qx}
          x={qx - 12}
          y="314"
          width="24"
          height="32"
          rx="6"
          fill="url(#hajj-gold)"
          opacity="0.9"
        />
      ))}

      {/* Kaaba Golden Door (باب الكعبة المشرفة) */}
      <rect
        x="426"
        y="306"
        width="44"
        height="78"
        rx="5"
        fill="url(#hajj-gold)"
      />
      <rect
        x="432"
        y="314"
        width="32"
        height="64"
        rx="3"
        fill="#fef08a"
        opacity="0.55"
      />
      <line
        x1="448"
        y1="314"
        x2="448"
        y2="378"
        stroke="#92400e"
        strokeWidth="2"
      />

      {/* Al-Hajar Al-Aswad Corner Marker */}
      <circle
        cx="490"
        cy="382"
        r="8"
        fill="#374151"
        stroke="#fbbf24"
        strokeWidth="3"
      />

      {/* Maqam Ibrahim (مقام إبراهيم) */}
      <g>
        <rect
          x="525"
          y="404"
          width="20"
          height="32"
          rx="4"
          fill="url(#hajj-gold)"
        />
        <path d="M522 406 Q535 388 548 406 Z" fill="#b8860b" />
        <rect x="529" y="410" width="12" height="14" rx="3" fill="#fef9c3" />
      </g>

      {/* Pilgrims in White Ihram performing Tawaf */}
      {[
        [185, 456],
        [222, 476],
        [268, 492],
        [325, 502],
        [385, 506],
        [448, 502],
        [508, 492],
        [562, 478],
        [608, 458],
        [248, 446],
        [552, 444],
      ].map(([px, py], idx) => (
        <g key={idx}>
          <circle cx={px} cy={py - 15} r="6.5" fill="#d97706" opacity="0.85" />
          <path
            d={`M${px - 10} ${py + 8} Q${px} ${py - 10} ${px + 10} ${py + 8} Z`}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth="1.5"
          />
        </g>
      ))}

      {/* Bottom Banner Ribbon */}
      <rect
        x="215"
        y="516"
        width="370"
        height="30"
        rx="15"
        fill="#0b4f3f"
      />
      <text
        x="400"
        y="536"
        textAnchor="middle"
        fill="#fef3c7"
        fontSize="15"
        fontWeight="800"
        fontFamily="Cairo, sans-serif"
      >
        ﴿وَلِلَّهِ عَلَى النَّاسِ حِجُّ الْبَيْتِ مَنِ اسْتَطَاعَ إِلَيْهِ سَبِيلًا﴾
      </text>
    </svg>
  );
}

function CertificateBackgroundPattern() {
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern
          id="cert-geo-hajj"
          width="64"
          height="64"
          patternUnits="userSpaceOnUse"
        >
          <g fill="none" stroke="#d4a017" strokeOpacity="0.26" strokeWidth="1.2">
            <rect x="16" y="16" width="32" height="32" />
            <rect
              x="16"
              y="16"
              width="32"
              height="32"
              transform="rotate(45 32 32)"
            />
            <circle cx="32" cy="32" r="6" />
            <circle cx="0" cy="0" r="4" />
            <circle cx="64" cy="0" r="4" />
            <circle cx="0" cy="64" r="4" />
            <circle cx="64" cy="64" r="4" />
          </g>
        </pattern>
        <radialGradient id="cert-glow-hajj" cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#fff3d1" stopOpacity="0.25" />
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#cert-geo-hajj)" />
      <rect width="100%" height="100%" fill="url(#cert-glow-hajj)" />
    </svg>
  );
}

export function CertificateCard({
  name,
  classroom,
  score,
  maxScore,
  date,
  schoolName = DEFAULT_SCHOOL_NAME,
  subjectName = DEFAULT_SUBJECT,
  gradeName = DEFAULT_GRADE,
  teacherName = "",
  principalName = "",
}: {
  name: string;
  classroom?: string;
  score: number;
  maxScore: number;
  date: Date;
  schoolName?: string;
  subjectName?: string;
  gradeName?: string;
  teacherName?: string;
  principalName?: string;
}) {
  const percent = calcPercent(score, maxScore);
  const stars = calcStars(score, maxScore);
  const hijri = formatHijriDate(date);
  const gregorian = formatGregorianDate(date);

  return (
    <div id="certificate-wrap" className="@container w-full">
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 8mm; }
          #certificate-wrap { width: 272mm !important; max-width: 272mm !important; margin: 0 auto !important; }
          #certificate { box-shadow: none !important; }
        }
      `}</style>
      <div
        id="certificate"
        dir="rtl"
        className="relative mx-auto aspect-[1.414/1] w-full overflow-hidden rounded-[2cqw] border-[0.9cqw] border-[#d4a017] bg-[#fffaf0] text-[#0b4f3f] shadow-2xl"
        style={{
          printColorAdjust: "exact",
          WebkitPrintColorAdjust: "exact",
          fontFamily: "Cairo, Tahoma, sans-serif",
        }}
      >
        <CertificateBackgroundPattern />
        <div className="absolute inset-[1.2cqw] rounded-[1.4cqw] border-[0.28cqw] border-[#d4a017]" />
        <div className="absolute inset-[2cqw] rounded-[1cqw] border-[0.12cqw] border-[#0f766e]/40" />

        <span className="absolute right-[3cqw] top-[2.6cqw] text-[4cqw]">🕋</span>
        <span className="absolute left-[3cqw] top-[2.6cqw] text-[4cqw]">🇸🇦</span>
        <span className="absolute bottom-[2.6cqw] right-[3cqw] text-[3.4cqw]">⭐</span>
        <span className="absolute bottom-[2.6cqw] left-[3cqw] text-[3.4cqw]">✨</span>

        <div className="relative z-10 flex h-full flex-col items-center justify-between px-[7cqw] py-[3.2cqw] text-center">
          <div>
            <p className="text-[2.1cqw] font-black leading-tight text-[#0f766e]">
              🕌 {schoolName}
            </p>
            <p className="text-[1.4cqw] font-bold text-[#6b7280]">
              {subjectName} • {gradeName}
            </p>
          </div>

          <h2 className="font-amiri text-[6cqw] font-bold leading-none text-[#b8860b]">
            شَهَادَةُ تَقْدِيرٍ
          </h2>

          <p className="text-[1.85cqw] font-bold text-[#0b4f3f]">
            تَشْهَدُ إِدَارَةُ المَدْرَسَةِ بِأَنَّ الطَّالِبَ/ـةَ
          </p>

          <p className="min-w-[42cqw] border-b-[0.3cqw] border-dashed border-[#d4a017] px-[3cqw] pb-[0.4cqw] font-amiri text-[4.6cqw] font-bold leading-tight text-[#0f766e]">
            {name.trim() || "……………………"}
          </p>

          <p className="max-w-[84cqw] text-[1.65cqw] font-bold leading-[1.85] text-[#0b4f3f]">
            {classroom ? `(${classroom}) ` : ""}
            قَدْ أَتَمَّ بِنَجَاحٍ رِحْلَةَ دَرْسِ «{LESSON_TITLE_VOCALIZED}» بِمَحَطَّاتِهَا
            الاِثْنَتَيْ عَشْرَةَ، وَحَصَلَ عَلَى {score} مِنْ {maxScore} نُقْطَةً ({percent}
            %)، وَنَالَ بِجَدَارَةٍ لَقَبَ
          </p>

          <p className="text-[3.3cqw] font-black leading-tight text-[#0b4f3f]">
            🏆 {HERO_BADGE_TITLE} 🏆
          </p>

          <p className="text-[2.5cqw] leading-none">
            {"⭐".repeat(Math.max(1, stars))}
          </p>

          <div className="flex w-full items-end justify-between text-[1.3cqw] font-bold text-[#0b4f3f]">
            <div className="text-center">
              <p>مُعَلِّمُ/ـةُ الْمَادَّةِ</p>
              {teacherName ? (
                <p className="mt-[0.8cqw] text-[1.45cqw] font-black text-[#0f766e]">
                  {teacherName}
                </p>
              ) : (
                <div className="mt-[2.2cqw] w-[18cqw] border-t-[0.18cqw] border-[#0b4f3f]" />
              )}
            </div>

            <div className="text-center text-[#6b7280]">
              {hijri && <p>{hijri}</p>}
              <p>{gregorian}</p>
            </div>

            <div className="text-center">
              <p>مُدِيرُ/ـةُ الْمَدْرَسَةِ</p>
              {principalName ? (
                <p className="mt-[0.8cqw] text-[1.45cqw] font-black text-[#0f766e]">
                  {principalName}
                </p>
              ) : (
                <div className="mt-[2.2cqw] w-[18cqw] border-t-[0.18cqw] border-[#0b4f3f]" />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const CONFETTI_COLORS = [
  "#d4a017",
  "#0f766e",
  "#f59e0b",
  "#10b981",
  "#f43f5e",
  "#3b82f6",
];

export function ConfettiOverlay() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 58 }, (_, idx) => ({
        left: (idx * 17.3) % 100,
        delay: ((idx * 7) % 25) / 10,
        duration: 2.6 + ((idx * 3) % 20) / 10,
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
        size: 8 + (idx % 7),
      })),
    []
  );

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {pieces.map((p, idx) => (
        <span
          key={idx}
          className="absolute -top-4 block animate-confetti rounded-sm"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.6,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

const PROVIDER_LABELS: Record<string, string> = {
  neon: "Neon (سحابية)",
  local: "PostgreSQL متصلة",
  postgres: "PostgreSQL",
  none: "غير مضبوطة",
};

export function DatabaseStatusBadge({ light = false }: { light?: boolean }) {
  const [health, setHealth] = useState<{
    ok?: boolean;
    database?: {
      connected?: boolean;
      provider?: string;
      host?: string;
      error?: string;
    };
  } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/health", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled) setHealth(json);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cls = `inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-black ${
    light ? "bg-white/15 text-white" : "bg-slate-100 text-slate-700"
  }`;

  if (failed) {
    return <span className={cls}>🔴 تعذر فحص قاعدة البيانات</span>;
  }
  if (!health) {
    return <span className={cls}>⏳ فحص قاعدة البيانات...</span>;
  }

  const dbInfo = health.database;
  const connected = Boolean(health.ok && dbInfo?.connected);
  const label =
    PROVIDER_LABELS[dbInfo?.provider ?? "none"] ?? dbInfo?.provider ?? "PostgreSQL";

  return (
    <span className={cls}>
      {connected ? "🟢" : "🔴"} قاعدة البيانات: {label}
      {!connected && dbInfo?.error ? ` • ${dbInfo.error.slice(0, 50)}` : ""}
    </span>
  );
}

export function BookPagesModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<37 | 38 | 39>(37);
  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="card max-h-[90vh] w-full max-w-3xl animate-pop overflow-y-auto p-5 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 pb-4">
          <div>
            <p className="text-xs font-black text-ramadan-green">
              📘 المحتوى المدرسي المعتمد — الدرس الثامن
            </p>
            <h3 className="text-2xl font-black text-ramadan-deep">
              حَجُّ بَيْتِ اللهِ الحَرَامِ (ص ٣٧ – ٣٩)
            </h3>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost px-3 py-1.5 text-sm">
            ✕ إغلاق
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {([37, 38, 39] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setTab(p)}
              className={`rounded-xl border-2 px-4 py-2 text-sm font-black transition ${
                tab === p
                  ? "border-ramadan-green bg-ramadan-green text-white"
                  : "border-emerald-200 bg-white text-ramadan-deep hover:bg-ramadan-mint"
              }`}
            >
              📄 صفحة {p}
            </button>
          ))}
        </div>

        {tab === 37 && (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/50 p-4">
              <p className="font-black text-rose-700">مَعْنَى حَجِّ بَيْتِ اللهِ الحَرَامِ:</p>
              <p className="mt-1 text-lg font-extrabold text-slate-800">
                • التَّوَجُّهُ إِلَى مَكَّةَ المُكَرَّمَةِ فِي أَشْهُرِ الحَجِّ لأَدَاءِ المَنَاسِكِ تَقَرُّبًا إِلَى اللهِ.
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="font-black text-rose-700">الدَّلِيلُ عَلَى وُجُوبِ الحَجِّ:</p>
              <p className="mt-1 text-lg font-bold text-slate-800">
                قَوْلُ اللهِ تَعَالَى:{" "}
                <span className="quran-text text-2xl font-bold text-ramadan-deep">
                  ﴿وَلِلَّهِ عَلَى النَّاسِ حِجُّ الْبَيْتِ مَنِ اسْتَطَاعَ إِلَيْهِ سَبِيلًا﴾
                </span>{" "}
                <span className="text-xs text-slate-500">(سورة آل عمران، آية: ٩٧)</span>
              </p>
            </div>

            <div className="rounded-full bg-amber-800 px-6 py-3 text-center font-extrabold text-white shadow">
              الحَجُّ عِبَادَةٌ يَجِبُ فِيهَا الإِخْلَاصُ لِلَّهِ تَعَالَى، وَالمُتَابَعَةُ لِسُنَّةِ النَّبِيِّ ﷺ.
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="font-black text-rose-700">فَضْلُ الْحَجِّ:</p>
              <p className="mt-1 text-lg font-bold text-slate-800">
                الحَجُّ المَبْرُورُ جَزَاؤُهُ دُخُولُ الجَنَّةِ، وَالدَّلِيلُ قَوْلُ الرَّسُولِ ﷺ:{" "}
                <span className="quran-text text-2xl font-bold text-ramadan-deep">
                  «وَالحَجُّ المَبْرُورُ لَيْسَ لَهُ جَزَاءٌ إِلَّا الجَنَّةُ»
                </span>{" "}
                <span className="text-xs text-slate-500">
                  (أخرجه البخاري ١٦٨٣، ومسلم ١٣٤٩)
                </span>
              </p>
            </div>

            <div className="rounded-2xl border-2 border-ramadan-gold bg-ramadan-sand p-4">
              <p className="font-black text-ramadan-gold-dark">💡 إِضَاءَة:</p>
              <p className="mt-1 text-lg font-extrabold text-ramadan-deep">
                الْحَجُّ فِيهِ اجْتِمَاعُ الْمُسْلِمِينَ مِنْ كُلِّ مَكَانٍ وَتَعَارُفُهُمْ وَتَعَاوُنُهُمْ وَتَوَادُّهُمْ.
              </p>
            </div>
          </div>
        )}

        {tab === 38 && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-ramadan-mint p-4">
              <span className="rounded-full bg-ramadan-green px-4 py-1 text-sm font-black text-white">
                نشاط
              </span>
              <span className="text-sm font-black text-ramadan-deep">
                🇸🇦 رؤية السعودية ٢٠٣٠ • برنامج خدمة ضيوف الرحمن
              </span>
            </div>
            <div className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5 leading-loose text-slate-800">
              {VISION_2030_PARAGRAPHS.map((p, idx) => (
                <p key={idx} className="text-base font-bold leading-loose sm:text-lg">
                  {p}
                </p>
              ))}
            </div>
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/50 p-4">
              <p className="font-black text-amber-900">
                (أ) أَخْتَارُ الإِجَابَةَ الصَّحِيحَةَ مِمَّا يَأْتِي:
              </p>
              <p className="mt-2 font-extrabold text-slate-800">
                ١- الْبَرْنَامَجُ الَّذِي يُعْنَى بِحُجَّاجِ بَيْتِ اللهِ الْحَرَامِ:
              </p>
              <p className="mt-1 text-sm font-bold text-slate-600">
                ○ برنامج التحول الوطني • ○ برنامج تنمية القدرات البشرية • ● برنامج خدمة ضيوف الرحمن • ○ برنامج جودة الحياة
              </p>
            </div>
          </div>
        )}

        {tab === 39 && (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/50 p-4 space-y-3">
              <div>
                <p className="font-extrabold text-slate-800">
                  ٢- مِنْ أَفْكَارِ النَّصِّ الْفَرْعِيَّةِ:
                </p>
                <p className="mt-1 text-sm font-bold text-slate-600">
                  ○ توسعة المسجد الحرام • ○ وسائل النقل بين المشاعر المقدسة • ● اهتمام المملكة بخدمة ضيوف الرحمن • ○ خدمة تصاريح الحج
                </p>
              </div>
              <div>
                <p className="font-black text-amber-900">
                  (ب) أُعَدِّدُ -بِالتَّعَاوُنِ مَعَ مَجْمُوعَتِي- بَعْضَ جُهُودِ الْمَمْلَكَةِ الْعَرَبِيَّةِ السُّعُودِيَّةِ فِي خِدْمَةِ ضُيُوفِ الرَّحْمَنِ.
                </p>
              </div>
              <div>
                <p className="font-black text-amber-900">
                  (ج) يَهْدِفُ بَرْنَامَجُ خِدْمَةِ ضُيُوفِ الرَّحْمَنِ إِلَى إِثْرَاءِ تَجْرِبَةِ الْمُسْلِمِينَ الْقَادِمِينَ لأَدَاءِ النُّسُكِ وَالزِّيَارَةِ — أَدْعَمُ الرَّأْيَ السَّابِقَ بِبَعْضِ الشَّوَاهِدِ مِنَ النَّصِّ.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 p-4 space-y-2">
              <span className="inline-block rounded-xl bg-amber-800 px-4 py-1 text-sm font-black text-white">
                التقويم (ص ٣٩)
              </span>
              <p className="font-extrabold text-slate-800">
                ١- مَا مَعْنَى حَجِّ بَيْتِ اللهِ الحَرَامِ؟
              </p>
              <p className="font-extrabold text-slate-800">
                ٢- أَذْكُرُ الدَّلِيلَ عَلَى وُجُوبِ الحَجِّ.
              </p>
              <p className="font-extrabold text-slate-800">
                ٣- الحَجُّ لَهُ فَضَائِلُ كَثِيرَةٌ، أَذْكُرُ وَاحِدَةً مِنْهَا.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
