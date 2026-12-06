import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0b0d12",
        panel: "#12151c",
        line: "#282d38",
        accent: "#6b91ff"
      }
    }
  },
  plugins: []
};

export default config;
