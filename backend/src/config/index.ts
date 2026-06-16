import dotenv from "dotenv";
dotenv.config();

export const config = {
    port: parseInt(process.env.PORT || "4000", 10),
    mongoUri: process.env.MONGO_URI || "mongodb://localhost:27017/sentinel-qa",
    artifactsDir: process.env.ARTIFACTS_DIR || "./artifacts",
    nodeEnv: process.env.NODE_ENV || "development",

    // Visual diff thresholds
    diff: {
        pixelmatchThreshold: 0.1,
        passBand: 0.5,     // < 0.5% mismatch = pass
        warningBand: 3.0,  // 0.5-3% mismatch = warning
        // > 3% mismatch = fail
    },

    // Default viewports
    viewports: {
        iphoneSE: { width: 375, height: 667, label: "iPhone SE" },
        iphone14: { width: 390, height: 844, label: "iPhone 14" },
        ipad: { width: 768, height: 1024, label: "iPad" },
        desktop: { width: 1440, height: 900, label: "Desktop" },
    },

    // AI Service
    ollama: {
        host: process.env.OLLAMA_HOST || "http://172.168.17.133:11434",
        model: process.env.OLLAMA_MODEL || "qwen3-vl:8b",
        disabled: false // Explicitly enable
    },
    gemini: {
        apiKey: process.env.GEMINI_API_KEY || "AIzaSyAZJHCCuuC50dim4BqEY9CFTBf0BXkaZI8",
        model: "gemini-flash-latest",
        endpoint: "https://generativelanguage.googleapis.com/v1beta/models",
    },
} as const;
