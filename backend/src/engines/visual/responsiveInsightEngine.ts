import { analyzeResponsiveViewport, GeminiIssue } from "../../services/ai/geminiService.js";

/**
 * Uses Gemini to perform a holistic responsive audit of a screenshot.
 */
export async function generateResponsiveAIInsight(
    imageBase64: string,
    breakpointName: string,
    viewportWidth: number
): Promise<GeminiIssue[] | null> {
    try {
        const result = await analyzeResponsiveViewport(
            imageBase64,
            breakpointName,
            viewportWidth
        );
        
        if (!result.issues || result.issues.length === 0) {
            return null;
        }

        return result.issues;
    } catch (error) {
        console.error(`AI Responsive Audit failed for ${breakpointName}:`, error);
        return null;
    }
}
