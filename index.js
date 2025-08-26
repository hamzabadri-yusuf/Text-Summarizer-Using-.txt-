require('dotenv').config();
const fs = require('fs').promises;
const path = require('path');
const axios = require('axios');

class TextSummarizer {
    constructor(apiKey, model = 'openai/gpt-4o') {
        this.apiKey = apiKey;
        this.model = model;
        this.baseUrl = 'https://openrouter.ai/api/v1/chat/completions';
        this.headers = {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'http://localhost:3000', // Optional: your site URL
            'X-Title': 'Text Summarizer' // Optional: your app name
        };
    }

    /**
     * Read text from a file
     * @param {string} filePath - Path to the text file
     * @returns {Promise<string>} File content
     */
    async readTextFile(filePath) {
        try {
            console.log(`📄 Reading text file: ${filePath}`);
            const content = await fs.readFile(filePath, 'utf-8');
            
            if (!content || content.trim().length === 0) {
                throw new Error('The file is empty or contains no readable text');
            }
            
            return content.trim();
        } catch (error) {
            throw new Error(`Error reading text file: ${error.message}`);
        }
    }

    /**
     * Split text into chunks to handle API token limits
     * @param {string} text - Input text to chunk
     * @param {number} maxChunkSize - Maximum characters per chunk
     * @returns {Array<string>} Array of text chunks
     */
    chunkText(text, maxChunkSize = 4000) {
        const chunks = [];
        const sentences = text.split('. ');
        let currentChunk = '';

        for (const sentence of sentences) {
            if ((currentChunk + sentence).length < maxChunkSize) {
                currentChunk += sentence + '. ';
            } else {
                if (currentChunk) {
                    chunks.push(currentChunk.trim());
                }
                currentChunk = sentence + '. ';
            }
        }

        if (currentChunk) {
            chunks.push(currentChunk.trim());
        }

        return chunks;
    }

    /**
     * Summarize text using OpenRouter API
     * @param {string} text - Text to summarize
     * @param {string} summaryType - Type of summary
     * @returns {Promise<string>} Summarized text
     */
    async summarizeText(text, summaryType = 'comprehensive') {
        const prompts = {
            brief: 'Please provide a brief summary (2-3 sentences) of the following text:',
            comprehensive: 'Please provide a comprehensive summary of the following text, covering all key points and main ideas:',
            bullet_points: 'Please summarize the following text in bullet points, highlighting the main ideas:',
            key_points: 'Please extract and list the key points from the following text:',
            executive: 'Please provide an executive summary of the following text:'
        };

        const prompt = prompts[summaryType] || prompts.comprehensive;

        const payload = {
            model: this.model,
            messages: [
                {
                    role: 'user',
                    content: `${prompt}\n\n${text}`
                }
            ],
            temperature: 0.3,
            max_tokens: 1000
        };

        try {
            const response = await axios.post(this.baseUrl, payload, {
                headers: this.headers,
                timeout: 60000
            });

            return response.data.choices[0].message.content.trim();
        } catch (error) {
            if (error.response) {
                throw new Error(`API request failed: ${error.response.status} - ${error.response.data.error?.message || error.response.statusText}`);
            } else {
                throw new Error(`API request failed: ${error.message}`);
            }
        }
    }

    /**
     * Summarize text from file
     * @param {string} filePath - Path to text file
     * @param {string} summaryType - Type of summary to generate
     * @param {string} outputFile - Optional path to save summary
     * @returns {Promise<string>} Generated summary
     */
    async summarizeFromFile(filePath, summaryType = 'comprehensive', outputFile = null) {
        try {
            console.log(`🚀 Starting text summarization for: ${filePath}`);

            // Read text from file
            const text = await this.readTextFile(filePath);
            console.log(`📝 Read ${text.length} characters`);

            // Handle large texts by chunking
            const chunks = this.chunkText(text);
            console.log(`📊 Split into ${chunks.length} chunks for processing`);

            const summaries = [];

            // Process each chunk
            for (let i = 0; i < chunks.length; i++) {
                console.log(`🤖 Summarizing chunk ${i + 1}/${chunks.length}...`);
                const summary = await this.summarizeText(chunks[i], summaryType);
                summaries.push(summary);
            }

            let finalSummary;

            // If multiple chunks, create a final consolidated summary
            if (summaries.length > 1) {
                console.log('🔄 Creating final consolidated summary...');
                const combinedSummaries = summaries.join('\n\n');
                finalSummary = await this.summarizeText(
                    `Please create a consolidated summary from these individual summaries:\n\n${combinedSummaries}`,
                    summaryType
                );
            } else {
                finalSummary = summaries[0];
            }

            // Save to file if specified
            if (outputFile) {
                const summaryContent = `Text Summary: ${path.basename(filePath)}\n${'='.repeat(50)}\n\n${finalSummary}`;
                await fs.writeFile(outputFile, summaryContent, 'utf8');
                console.log(`💾 Summary saved to: ${outputFile}`);
            }

            return finalSummary;

        } catch (error) {
            throw new Error(`Text summarization failed: ${error.message}`);
        }
    }

    /**
     * Directly summarize provided text (no file reading)
     * @param {string} inputText - Text to summarize
     * @param {string} summaryType - Type of summary to generate
     * @param {string} outputFile - Optional path to save summary
     * @returns {Promise<string>} Generated summary
     */
    async summarizeDirectText(inputText, summaryType = 'comprehensive', outputFile = null) {
        try {
            console.log(`🚀 Starting direct text summarization...`);
            console.log(`📝 Processing ${inputText.length} characters`);

            if (!inputText || inputText.trim().length === 0) {
                throw new Error('Input text is empty');
            }

            // Handle large texts by chunking
            const chunks = this.chunkText(inputText);
            console.log(`📊 Split into ${chunks.length} chunks for processing`);

            const summaries = [];

            // Process each chunk
            for (let i = 0; i < chunks.length; i++) {
                console.log(`🤖 Summarizing chunk ${i + 1}/${chunks.length}...`);
                const summary = await this.summarizeText(chunks[i], summaryType);
                summaries.push(summary);
            }

            let finalSummary;

            // If multiple chunks, create a final consolidated summary
            if (summaries.length > 1) {
                console.log('🔄 Creating final consolidated summary...');
                const combinedSummaries = summaries.join('\n\n');
                finalSummary = await this.summarizeText(
                    `Please create a consolidated summary from these individual summaries:\n\n${combinedSummaries}`,
                    summaryType
                );
            } else {
                finalSummary = summaries[0];
            }

            // Save to file if specified
            if (outputFile) {
                const summaryContent = `Direct Text Summary\n${'='.repeat(50)}\n\n${finalSummary}`;
                await fs.writeFile(outputFile, summaryContent, 'utf8');
                console.log(`💾 Summary saved to: ${outputFile}`);
            }

            return finalSummary;

        } catch (error) {
            throw new Error(`Direct text summarization failed: ${error.message}`);
        }
    }

    /**
     * Process multiple text files in batch
     * @param {Array<string>} filePaths - Array of text file paths
     * @param {string} summaryType - Type of summary to generate
     * @returns {Promise<Array<Object>>} Array of results
     */
    async batchSummarize(filePaths, summaryType = 'comprehensive') {
        const results = [];

        for (const filePath of filePaths) {
            try {
                console.log(`\n📄 Processing: ${filePath}`);
                const summary = await this.summarizeFromFile(
                    filePath,
                    summaryType,
                    `${path.parse(filePath).name}_${summaryType}_summary.txt`
                );

                results.push({
                    file: filePath,
                    success: true,
                    summary: summary
                });

                console.log(`✅ Successfully processed: ${filePath}`);

            } catch (error) {
                console.error(`❌ Error processing ${filePath}: ${error.message}`);
                results.push({
                    file: filePath,
                    success: false,
                    error: error.message
                });
            }
        }

        return results;
    }
}

// Example 1: Summarize from text file
async function example1_TextFile() {
    // Method 2: From environment variable (RECOMMENDED)
    const summarizer = new TextSummarizer(process.env.OPENROUTER_API_KEY);
    
    // Available models:
    // 'anthropic/claude-3-haiku' (fast, cost-effective)
    // 'anthropic/claude-3-sonnet' (balanced)
    // 'openai/gpt-4-turbo' (high quality)
    // 'openai/gpt-3.5-turbo' (fast, cheap)

    try {
        // Example: Summarize a text file
        const textFile = 'document.txt'; // Replace with your text file path
        
        console.log('🚀 Starting Text File Summarization...');
        
        const summary = await summarizer.summarizeFromFile(
            textFile,
            'comprehensive',
            'summary.txt'
        );

        console.log('\n' + '='.repeat(60));
        console.log('📋 SUMMARY:');
        console.log('='.repeat(60));
        console.log(summary);

    } catch (error) {
        console.error(`❌ Error: ${error.message}`);
    }
}

// Example 2: Summarize direct text (no file needed)
async function example2_DirectText() {
    const summarizer = new TextSummarizer(process.env.OPENROUTER_API_KEY);

    try {
        // Example text to summarize
        const longText = `
        Artificial Intelligence (AI) has become one of the most transformative technologies of the 21st century. 
        From machine learning algorithms that power recommendation systems to natural language processing models 
        that enable chatbots and virtual assistants, AI is reshaping how we interact with technology and process information.
        
        The field of AI encompasses various subdomains including machine learning, deep learning, computer vision, 
        natural language processing, and robotics. Machine learning, in particular, has seen tremendous growth due to 
        the availability of large datasets and increased computational power.
        
        Companies across industries are leveraging AI to automate processes, gain insights from data, and create 
        new products and services. However, the rapid advancement of AI also raises important questions about ethics, 
        privacy, job displacement, and the need for responsible AI development.
        
        Looking ahead, AI is expected to continue evolving with developments in areas like quantum computing, 
        neuromorphic computing, and more sophisticated neural network architectures. The integration of AI into 
        everyday life will likely become even more seamless and ubiquitous.
        `;
        
        console.log('🚀 Starting Direct Text Summarization...');
        
        const summary = await summarizer.summarizeDirectText(
            longText,
            'bullet_points',
            'direct_summary.txt'
        );

        console.log('\n' + '='.repeat(60));
        console.log('📋 SUMMARY:');
        console.log('='.repeat(60));
        console.log(summary);

    } catch (error) {
        console.error(`❌ Error: ${error.message}`);
    }
}

// Example 3: Different summary types
async function example3_DifferentTypes() {
    const summarizer = new TextSummarizer(process.env.OPENROUTER_API_KEY, 'anthropic/claude-3-sonnet');

    const sampleText = `
    Climate change refers to long-term shifts in global temperatures and weather patterns. While climate 
    variations are natural, scientific evidence shows that human activities have been the main driver of 
    climate change since the 1800s. The burning of fossil fuels generates greenhouse gas emissions that 
    act like a blanket wrapped around Earth, trapping the sun's heat and raising temperatures.
    
    The consequences of climate change include rising sea levels, extreme weather events, droughts, 
    flooding, and disruptions to food and water supplies. These changes affect human health, agriculture, 
    water and food security, and economic development.
    
    Addressing climate change requires both mitigation (reducing greenhouse gas emissions) and adaptation 
    (adjusting to current and expected climate change effects). Solutions include transitioning to renewable 
    energy, improving energy efficiency, protecting and restoring forests, and developing climate-resilient 
    infrastructure.
    `;

    const summaryTypes = ['brief', 'comprehensive', 'bullet_points', 'key_points', 'executive'];

    for (const type of summaryTypes) {
        try {
            console.log(`\n🤖 Creating ${type} summary...`);
            const summary = await summarizer.summarizeDirectText(sampleText, type);
            
            console.log(`\n📋 ${type.toUpperCase()} SUMMARY:`);
            console.log('-'.repeat(40));
            console.log(summary);
            
        } catch (error) {
            console.error(`❌ Error with ${type} summary: ${error.message}`);
        }
    }
}

// Interactive CLI example
async function interactiveCLI() {
    const readline = require('readline');
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const question = (prompt) => new Promise(resolve => rl.question(prompt, resolve));

    try {
        console.log('📄 Text Summarizer CLI');
        console.log('=====================\n');

        const apiKey = await question('Enter your OpenRouter API key (or press Enter to use .env): ') || process.env.OPENROUTER_API_KEY;
        
        if (!apiKey) {
            console.log('❌ No API key provided!');
            rl.close();
            return;
        }

        const choice = await question('Choose input type:\n1. Text file\n2. Direct text input\nEnter choice (1 or 2): ');

        let textContent = '';

        if (choice === '1') {
            const filePath = await question('Enter text file path: ');
            if (!(await fileExists(filePath))) {
                console.log('❌ Text file not found!');
                rl.close();
                return;
            }
            const summarizer = new TextSummarizer(apiKey);
            textContent = await summarizer.readTextFile(filePath);
        } else if (choice === '2') {
            textContent = await question('Enter or paste your text to summarize:\n');
        } else {
            console.log('❌ Invalid choice!');
            rl.close();
            return;
        }

        const summaryType = await question('Summary type (brief/comprehensive/bullet_points/key_points/executive) [comprehensive]: ') || 'comprehensive';

        const summarizer = new TextSummarizer(apiKey);
        const summary = await summarizer.summarizeDirectText(textContent, summaryType, 'cli_output_summary.txt');

        console.log('\n' + '='.repeat(60));
        console.log('📋 SUMMARY:');
        console.log('='.repeat(60));
        console.log(summary);

    } catch (error) {
        console.error(`❌ Error: ${error.message}`);
    } finally {
        rl.close();
    }
}

// Utility function to check if file exists
async function fileExists(filePath) {
    try {
        await fs.access(filePath);
        return true;
    } catch {
        return false;
    }
}

// Export the class for use in other modules
module.exports = { 
    TextSummarizer, 
    example1_TextFile, 
    example2_DirectText, 
    example3_DifferentTypes, 
    interactiveCLI 
};

// Main execution
async function main() {
    console.log('🚀 Choose an example to run:\n');
    console.log('1. example1_TextFile() - Summarize from .txt file');
    console.log('2. example2_DirectText() - Summarize direct text input');
    console.log('3. example3_DifferentTypes() - Try different summary types');
    console.log('4. interactiveCLI() - Interactive command line interface');
    
    // Run example 2 by default (no file dependencies)
    await example2_DirectText();
}

// Run main function if this file is executed directly
if (require.main === module) {
    main().catch(console.error);
}
/* Duplicate OpenAI import and initialization removed to fix redeclaration error. */

