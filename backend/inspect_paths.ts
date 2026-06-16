
import mongoose from 'mongoose';
import { TestResult } from './src/models/TestResult';
import { config } from './src/config';

async function inspectResults() {
    try {
        await mongoose.connect(config.mongoUri);
        console.log('Connected to MongoDB');

        const result = await TestResult.findOne({
            $or: [
                { baselineScreenshot: { $regex: /\\/ } },
                { currentScreenshot: { $regex: /\\/ } },
                { diffImage: { $regex: /\\/ } }
            ]
        });

        if (result) {
            console.log('Found result with backslashes:', {
                id: result._id,
                baseline: result.baselineScreenshot,
                current: result.currentScreenshot,
                diff: result.diffImage
            });
        } else {
            console.log('No results with backslashes found.');
            // Show one anyway to be sure
            const anyResult = await TestResult.findOne();
            if (anyResult) {
                console.log('Sample result:', {
                    id: anyResult._id,
                    baseline: anyResult.baselineScreenshot,
                    current: anyResult.currentScreenshot,
                    diff: anyResult.diffImage
                });
            }
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await mongoose.disconnect();
    }
}

inspectResults();
