import { motion } from "framer-motion";

function getColor(score) {
  if (score <= 30) return "#22c55e";
  if (score <= 60) return "#eab308";
  if (score <= 80) return "#f97316";
  return "#ef4444";
}

function getLabel(score) {
  if (score <= 30) return "Low Intent";
  if (score <= 60) return "Medium Intent";
  if (score <= 80) return "High Intent";
  return "Very High Intent";
}

export default function ProbabilityGauge({ score = 0, size = "lg" }) {
  const color = getColor(score);
  const label = getLabel(score);
  const isLarge = size === "lg";
  const radius = isLarge ? 80 : 40;
  const stroke = isLarge ? 10 : 6;
  const circumference = Math.PI * radius;
  const progress = (score / 100) * circumference;
  const center = radius + stroke;
  const svgSize = (radius + stroke) * 2;

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={svgSize} height={center + stroke} viewBox={`0 0 ${svgSize} ${center + stroke}`}>
        <path
          d={`M ${stroke} ${center} A ${radius} ${radius} 0 0 1 ${svgSize - stroke} ${center}`}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        <motion.path
          d={`M ${stroke} ${center} A ${radius} ${radius} 0 0 1 ${svgSize - stroke} ${center}`}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - progress }}
          transition={{ duration: 1.5, ease: "easeOut" }}
        />
        <text
          x={center}
          y={center - (isLarge ? 16 : 6)}
          textAnchor="middle"
          className={`${isLarge ? "text-3xl" : "text-lg"} font-display font-bold fill-foreground`}
        >
          {score}%
        </text>
        {isLarge && (
          <text
            x={center}
            y={center + 4}
            textAnchor="middle"
            className="text-xs fill-muted-foreground"
          >
            Seller Probability
          </text>
        )}
      </svg>
      <span
        className={`${isLarge ? "text-sm" : "text-xs"} font-medium px-3 py-1 rounded-full`}
        style={{ color, backgroundColor: `${color}15` }}
      >
        {label}
      </span>
    </div>
  );
}