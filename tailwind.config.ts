import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#061224",
          900: "#0B1F3A",
          850: "#0D2545",
          800: "#102B4E",
          700: "#163A66",
          600: "#1E4D82",
          500: "#2A64A3",
        },
        brass: {
          700: "#8E6A2A",
          600: "#B58A3C",
          500: "#D4A853",
          400: "#E3BD72",
          300: "#F0D79D",
          200: "#F7E9C8",
        },
        paper: "#F8FAFD",
        cream: "#F6EFE2",
        ink: "#0E1B2E",
        sea: {
          500: "#2C7DA0",
          400: "#4A9FBF",
          300: "#86C5D8",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "Noto Sans HK",
          "PingFang HK",
          "PingFang TC",
          "Microsoft JhengHei",
          "Segoe UI",
          "system-ui",
          "sans-serif",
        ],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
        serif: ["Georgia", "Noto Serif HK", "Times New Roman", "serif"],
      },
      boxShadow: {
        board: "0 30px 70px -34px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.06)",
        card: "0 18px 44px -26px rgba(3, 12, 28, 0.55)",
        brass: "0 0 0 1px rgba(212,168,83,0.45), 0 20px 40px -24px rgba(212,168,83,0.45)",
        flap: "inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 5px rgba(0,0,0,0.55)",
      },
      keyframes: {
        flapIn: {
          "0%": { transform: "rotateX(-88deg)", opacity: "0.25" },
          "58%": { transform: "rotateX(9deg)", opacity: "1" },
          "100%": { transform: "rotateX(0deg)", opacity: "1" },
        },
        riseIn: {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        pulseDot: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.35", transform: "scale(0.78)" },
        },
        dashFlow: {
          "0%": { strokeDashoffset: "0" },
          "100%": { strokeDashoffset: "-26" },
        },
        sheen: {
          "0%": { transform: "translateX(-120%)" },
          "100%": { transform: "translateX(220%)" },
        },
        softBob: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-3px)" },
        },
      },
      animation: {
        flapIn: "flapIn 320ms cubic-bezier(0.2, 0, 0, 1) both",
        riseIn: "riseIn 460ms cubic-bezier(0.16, 1, 0.3, 1) both",
        fadeIn: "fadeIn 360ms ease-out both",
        pulseDot: "pulseDot 1.8s ease-in-out infinite",
        sheen: "sheen 3.8s cubic-bezier(0.4, 0, 0.2, 1) infinite",
        softBob: "softBob 3.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
