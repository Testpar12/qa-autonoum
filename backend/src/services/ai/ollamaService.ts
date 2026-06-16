import axios from 'axios';

interface OllamaResponse {
    model: string;
    created_at: string;
    response: string;
    done: boolean;
}

import { config } from "../../config/index.js";

export class OllamaService {
    private baseUrl: string;
    private model: string;

    constructor() {
        this.baseUrl = config.ollama.host;
        this.model = config.ollama.model;
    }

    /**
     * Generate a description for one or more images using a VLM.
     * @param prompt The question or instruction for the model.
     * @param base64Images Single image string or array of image strings (base64 encoded).
     */
    async generateVisionDescription(prompt: string, base64Images: string | string[]): Promise<string> {
        if (config.ollama.disabled) {
            console.log("🤖 AI Insight generation is disabled by configuration.");
            return "AI Analysis Disabled by configuration.";
        }
        try {
            const images = Array.isArray(base64Images) ? base64Images : [base64Images];
            // Ensure no data URI prefix
            const cleanImages = images.map(img => img.replace(/^data:image\/\w+;base64,/, ""));

            console.log(`🤖 Sending request to Ollama (${this.baseUrl}) with model ${this.model} and ${cleanImages.length} images...`);

            const response = await axios.post<OllamaResponse>(`${this.baseUrl}/api/generate`, {
                model: this.model,
                prompt: prompt,
                images: cleanImages,
                stream: false,
                options: {
                    num_ctx: 8192, // Increase context window to fit images
                    temperature: 0.2 // Lower temperature for more factual analysis
                }
            }, {
                timeout: 600000 // 10 minutes timeout for large models / long responses
            });

            console.log("🔍 Ollama Full Response:", JSON.stringify(response.data, null, 2));

            if (!response.data.response) {
                console.warn("⚠️ Warning: Ollama returned empty response string.");
            }

            return response.data.response || "";
        } catch (error) {
            if (axios.isAxiosError(error)) {
                console.error("❌ Ollama Service Error:", error.message, error.code);
                if (error.code === 'ECONNREFUSED') {
                    return "Error: Could not connect to AI server. Please check if Ollama is running.";
                } else if (error.code === 'ECONNABORTED') {
                    return "Error: Request to AI server timed out. Generation took too long.";
                }
            } else {
                console.error("❌ Ollama Service Error:", error);
            }
            return "Error: Failed to generate AI insight.";
        }
    }
}

export const ollamaService = new OllamaService();
