
import mongoose from 'mongoose';
import { TestResult } from './src/models/TestResult';
import { config } from './src/config';

async function migratePaths() {
    try {
        await mongoose.connect(config.mongoUri);
        console.log('Connected to MongoDB');

        const results = await TestResult.find({
            $or: [
                { baselineScreenshot: { $regex: /\\/ } },
                { currentScreenshot: { $regex: /\\/ } },
                { diffImage: { $regex: /\\/ } }
            ]
        });

        console.log(`Found ${results.length} documents to migrate.`);

        let modifiedCount = 0;
        for (const result of results) {
            let modified = false;

            if (result.baselineScreenshot && result.baselineScreenshot.includes('\\')) {
                result.baselineScreenshot = result.baselineScreenshot.replace(/\\/g, '/');
                modified = true;
            }
            if (result.currentScreenshot && result.currentScreenshot.includes('\\')) {
                result.currentScreenshot = result.currentScreenshot.replace(/\\/g, '/');
                modified = true;
            }
            if (result.diffImage && result.diffImage.includes('\\')) {
                result.diffImage = result.diffImage.replace(/\\/g, '/');
                modified = true;
            }

            if (modified) {
                await result.save();
                modifiedCount++;
            }
        }

        console.log(`Successfully migrated ${modifiedCount} documents.`);

    } catch (error) {
        console.error('Error during migration:', error);
    } finally {
        await mongoose.disconnect();
    }
}

migratePaths();
