import { analyzeVisualRegression, VisualRegressionResult } from "../../services/ai/geminiService.js";

/**
 * Generates an AI insight for a visual difference.
 * Uses the baseline and current images to provide a comprehensive analysis.
 */
export async function generateVisualInsight(
    diffImageBase64: string, // Not used by Gemini but kept for interface compatibility
    baselineImageBase64: string,
    currentImageBase64: string,
    mismatchCount: number
): Promise<VisualRegressionResult> {
    try {
        return await analyzeVisualRegression(
            baselineImageBase64,
            currentImageBase64,
            mismatchCount
        );
    } catch (error) {
        console.error("Failed to generate visual insight with Gemini:", error);
        return { 
            summary: "AI Analysis Unavailable", 
            issues: [] 
        };
    }
}
